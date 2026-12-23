package feature_test

import (
	"net/url"
	"path/filepath"
	"slices"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/process"
	"go.laravel.com/processtest"

	"app/database/factories"
	"app/services"
	"app/support/media"
	"app/tests"
)

func TestLibraryDownloadRejectsInvalidAndBusyRequestsBeforeMediaTools(t *testing.T) {
	client := tests.New(t)
	_, processes := installDownloadFixtures(t, client)
	for _, link := range []string{
		"", "https://youtube.com/playlist?list=PLabcdefghij", "https://youtube.com/watch?list=PLabcdefghij",
		"https://youtube.com/watch?v=short", "https://youtube.com/watch?v=abcdefghijk&v=abcdefghijk",
		"https://youtu.be/abcdefghijk/more", "https://youtu.be/abcdefghij!", "https://youtu.be/abcdefghijk?bad=%zz",
		"https://youtube.com.example.com/watch?v=abcdefghijk", "https://example.org@youtube.com/watch?v=abcdefghijk",
		"https://youtu.be:444/abcdefghijk", "ftp://youtu.be/abcdefghijk", "https://youtube.com/watch?v=abcdefghijk%0a",
	} {
		client.From("/library").Post("/library", url.Values{"url": {link}}).AssertInvalid("url")
	}
	operations := services.From(client.Context()).MediaOperations
	release, _ := operations.TryStart(media.Operation{Kind: media.Check})
	client.From("/library").Post("/library", url.Values{"url": {"https://youtu.be/abcdefghijk"}}).
		AssertInvalidMessage("url", "already running")
	release()
	release, _ = operations.TryStart(media.Operation{Kind: media.Download, VideoID: "abcdefghijk"})
	defer release()
	client.Get("/").AssertOK()
	client.Get("/library").AssertInertia("Library/Index").AssertProp("mediaBusy", true).
		AssertProp("downloadingVideo", "abcdefghijk").AssertPropCount("tracks", 0)
	client.AssertDatabaseCount("tracks", 0)
	processes.AssertNothingRan()
}

func TestLibraryDownloadsOneVideoWithoutPlaylistAndSkipsPlayableDuplicates(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	const id = "Abc_DEF-123"
	processes.Respond("yt-dlp * --print *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		if cmd.Script != "" || !slices.Contains(cmd.Args, "--no-playlist") || !slices.Contains(cmd.Args, "--simulate") ||
			cmd.Args[len(cmd.Args)-1] != "https://www.youtube.com/watch?v="+id {
			t.Errorf("unexpected title lookup: %v", cmd.Args)
		}
		return processtest.Result{Output: id + "\nA new song\n"}
	})).Respond("yt-dlp *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		if checkDownloadCommand(t, cmd, false) != id {
			t.Errorf("wrong download URL: %v", cmd.Args)
		}
		if slices.Contains(cmd.Args, "--write-thumbnail") {
			return processtest.Result{ExitCode: 1}
		}
		writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "one song")
		return processtest.Result{}
	}))
	client.Post("/library", url.Values{"url": {"https://www.youtube.com/watch?v=" + id + "&list=PLabcdefghij"}}).
		AssertInertia("Library/Index").AssertPropCount("tracks", 1).AssertProp("tracks.0.title", "A new song").
		AssertProp("tracks.0.playable", true).AssertProp("tracks.0.artwork_url", nil).AssertProp("mediaBusy", false)
	before := len(processes.Ran())
	client.Post("/library", url.Values{"url": {"https://youtu.be/" + id + "?si=test"}}).
		AssertInertia("Library/Index").AssertFlash("media_notice", "Already in library").AssertPropCount("tracks", 1)
	if len(processes.Ran()) != before {
		t.Fatal("a playable duplicate invoked media tools")
	}
	path, _ := library.MP3Path(id)
	assertFixture(t, path, "one song")
	assertFileCount(t, filepath.Dir(path), 1)
	client.AssertDatabaseCount("tracks", 1)
	client.AssertDatabaseCount("playlists", 0)
	client.AssertDatabaseCount("playlist_memberships", 0)
}

func TestLibraryRetryReusesPlaylistTrackWithoutChangingOccurrences(t *testing.T) {
	client := tests.New(t)
	_, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	track, other := client.Create(factories.Track), client.Create(factories.Track)
	addMembership(client, playlist, track, 1)
	addMembership(client, playlist, other, 2)
	addMembership(client, playlist, track, 3)
	id := track.YouTubeVideoID
	processes.Respond("yt-dlp * --print *", processtest.NewSequence(
		processtest.Result{Output: "wrongID_123\nWrong video\n", ErrorOutput: "private diagnostics"},
		processtest.Result{Output: id + "\nUpdated title\n"},
		processtest.Result{Output: id + "\nUpdated title\n"},
	)).Respond("yt-dlp * --extract-audio *", processtest.NewSequence(
		processtest.Result{ExitCode: 1, ErrorOutput: "private diagnostics"},
		processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
			writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "retry")
			return processtest.Result{}
		}),
	)).Respond("yt-dlp * --write-thumbnail *", processtest.Result{ExitCode: 1})
	form := url.Values{"url": {"youtu.be/" + id}}
	client.Post("/library", form).AssertInertia("Library/Index").AssertPropCount("tracks", 0)
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").AssertProp("sync.pending_count", 2)
	client.Get("/library").AssertInertia("Library/Index").AssertProp("downloadFailures."+id,
		"Could not read the video title. Check that the video is accessible and retry.")
	client.Post("/library", form).AssertInertia("Library/Index").AssertProp("downloadFailures."+id,
		"Could not download a playable MP3. Check that the video is accessible and the media tools are installed, then retry.")
	client.Post("/library", form).AssertInertia("Library/Index").AssertPropMissing("downloadFailures."+id).
		AssertPropCount("tracks", 1).AssertProp("tracks.0.id", track.ID).AssertProp("tracks.0.title", "Updated title")
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").AssertProp("sync.pending_count", 1).
		AssertProp("memberships.0.track.playable", true).AssertProp("memberships.2.track.playable", true)
	client.AssertDatabaseCount("tracks", 2)
	client.AssertDatabaseCount("playlist_memberships", 3)
	client.AssertDatabaseHas("playlist_memberships", db.Values{"playlist_id": playlist.ID, "position": 2, "track_id": other.ID})
}
