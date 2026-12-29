package feature_test

import (
	"encoding/json"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/process"
	"go.laravel.com/processtest"

	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
	"app/tests"
)

func TestPlaylistCheckIsExplicitAndUsesOnlyTheSavedID(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"MUSIGO_BRAVE_COOKIES": "true"}))
	operations := services.From(client.Context()).MediaOperations
	processes := processtest.New(client).PreventStrayProcesses().Respond("yt-dlp *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		if active := operations.Active(); active.Kind != media.Check || active.PlaylistID == 0 {
			t.Errorf("expected the background check to hold the media lock, got %+v", active)
		}
		return playlistResult(t, playlistID)
	}))

	page := client.Post("/playlists", url.Values{"url": {"https://music.youtube.com/watch?list=" + playlistID + "&v=12345678901"}}).
		AssertInertia("Playlists/Index")
	playlist := client.Find[models.Playlist](page.Prop[int64]("playlists.0.id"))
	client.Post("/playlists", url.Values{"url": {"https://youtube.com/playlist?list=" + playlistID}}).AssertRedirect("/")
	client.Get("/").AssertOK()
	client.GetRoute("library.index").AssertOK()
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("sync.up_to_date", false).AssertProp("sync.can_sync", false).
		ReloadOnly("playlist", "memberships", "sync").AssertProp("sync.checking", false)
	client.GetRoute("playlists.checks.store", &playlist).AssertMethodNotAllowed()
	client.Post("/playlists/99999/checks", nil).AssertNotFound()
	processes.AssertNothingRan()

	client.Post(client.Route("playlists.checks.store", &playlist), url.Values{"url": {"https://example.invalid/ignore-me"}}).
		AssertRedirectToRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("playlist.title", "Source title").AssertProp("sync.up_to_date", true).AssertProp("sync.checking", false)
	commands := processes.Ran()
	if len(commands) != 1 {
		t.Fatalf("yt-dlp ran %d times, want one explicit check", len(commands))
	}
	cmd := commands[0]
	want := []string{"--ignore-config", "--no-plugin-dirs", "--no-cache-dir", "--no-js-runtimes", "--js-runtimes", "node",
		"--cookies-from-browser", "brave", "--flat-playlist", "--dump-single-json", "--simulate", "--abort-on-error",
		"--socket-timeout", "10", "--extractor-retries", "1", "--extractor-args", "youtube:raise_incomplete_data;lang=en",
		"--playlist-items", "1:5001", "--", "https://www.youtube.com/playlist?list=" + playlistID}
	if cmd.Program != "yt-dlp" || cmd.Script != "" || cmd.Timeout != time.Minute || !slices.Equal(cmd.Args, want) {
		t.Fatalf("unexpected media command: %+v", cmd)
	}

	invalid := client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID = new("--invalid?id=two") })
	client.Post(client.Route("playlists.checks.store", &invalid), nil).AssertInertia("Playlists/Show").
		AssertProp("playlist.check_error", "The saved YouTube playlist ID is invalid.")
	if len(processes.Ran()) != 1 {
		t.Fatal("the invalid saved ID launched a process")
	}
}

func TestPlaylistCheckSharesTheAppMediaLock(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client).PreventStrayProcesses()
	playlist := client.Create(factories.Playlist)
	other := client.Create(factories.Playlist)
	operations := services.From(client.Context()).MediaOperations
	release, _ := operations.TryStart(media.Operation{Kind: media.Check, PlaylistID: playlist.ID})
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("sync.checking", true).AssertProp("sync.media_busy", true).AssertProp("sync.can_sync", false)
	client.GetRoute("playlists.show", &other).AssertInertia("Playlists/Show").
		AssertProp("sync.checking", false).AssertProp("sync.media_busy", true)
	client.Post(client.Route("playlists.checks.store", &other), nil).AssertInertia("Playlists/Show").
		AssertFlash("media_notice", "A media operation is already running. Try again when it finishes.")
	release()

	release, _ = operations.TryStart(media.Operation{Kind: "download", PlaylistID: other.ID})
	client.Post(client.Route("playlists.checks.store", &playlist), nil).AssertInertia("Playlists/Show").
		AssertProp("sync.checking", false).AssertProp("sync.media_busy", true)
	release()
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		ReloadOnly("playlist", "memberships", "sync").AssertProp("sync.media_busy", false)
	processes.AssertNothingRan()
}

func TestPlaylistCheckReconcilesOrderedMembershipsWithoutDeletingTracks(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	checkedAt := time.Date(2026, 12, 20, 12, 0, 0, 0, time.UTC)
	client.TravelTo(checkedAt)
	playlist := client.Create(factories.Playlist, func(p *models.Playlist) { p.ArtworkURL = new("/cover/playlist") })
	other := client.Create(factories.Playlist)
	local := func(track *models.Track) {
		track.DownloadedAt = &checkedAt
		track.ArtworkURL = new("/cover/track")
	}
	kept := client.Create(factories.Track, local)
	removed := client.Create(factories.Track, local)
	failed := client.Create(factories.Track, func(track *models.Track) { track.DownloadError = new("Download failed.") })
	shared := client.Create(factories.PlaylistMembership.For(other).For(removed))
	writeLocalMP3(t, library, kept.YouTubeVideoID, "kept audio fixture")
	file := writeLocalMP3(t, library, removed.YouTubeVideoID, "removed audio fixture")

	const newID, unavailableID = "NewVideo_01", "Unavailable"
	first := playlistResult(t, *playlist.YouTubePlaylistID,
		video(kept.YouTubeVideoID, kept.Title), video(removed.YouTubeVideoID, removed.Title))
	next := playlistResult(t, *playlist.YouTubePlaylistID,
		video(newID, "Same title"), video(kept.YouTubeVideoID, "Updated title"), video(newID, "Same title"),
		video(unavailableID, "[Deleted video]"), video(failed.YouTubeVideoID, "Same title"))
	unavailableOnly := playlistResult(t, *playlist.YouTubePlaylistID, video(unavailableID, "[Deleted video]"))
	failedOnly := playlistResult(t, *playlist.YouTubePlaylistID, video(failed.YouTubeVideoID, "Same title"))
	processes.Respond("yt-dlp *", processtest.NewSequence(first, first, next, processtest.Result{ExitCode: 1}, unavailableOnly, failedOnly))
	checkURL := client.Route("playlists.checks.store", &playlist)

	for i := range 2 {
		client.Post(checkURL, nil).AssertInertia("Playlists/Show").
			AssertProp("playlist.last_checked_at", checkedAt.Add(time.Duration(i)*time.Minute)).
			AssertProp("memberships.0.track.id", kept.ID).AssertProp("memberships.1.track.id", removed.ID).
			AssertProp("sync.downloaded_count", 2).AssertProp("sync.pending_count", 0).
			AssertProp("sync.up_to_date", true).AssertProp("sync.can_sync", false)
		client.Travel(time.Minute)
	}
	page := client.Post(checkURL, nil).AssertInertia("Playlists/Show").
		AssertProp("playlist.artwork_url", playlist.ArtworkURL).AssertPropCount("memberships", 5).
		AssertProp("sync.available_count", 3).AssertProp("sync.pending_count", 1).AssertProp("sync.downloaded_count", 1).
		AssertProp("sync.unavailable_count", 1).AssertProp("sync.failed_count", 1).
		AssertProp("sync.up_to_date", false).AssertProp("sync.can_sync", true)
	for i, id := range []string{newID, kept.YouTubeVideoID, newID, unavailableID, failed.YouTubeVideoID} {
		prefix := "memberships." + strconv.Itoa(i)
		page.AssertProp(prefix+".position", i+1).AssertProp(prefix+".track.youtube_video_id", id)
	}
	page.AssertProp("memberships.2.track.id", page.Prop[int64]("memberships.0.track.id")).
		AssertProp("memberships.0.track.artwork_url", nil).
		AssertProp("memberships.1.track.id", kept.ID).AssertProp("memberships.1.track.title", "Updated title").
		AssertProp("memberships.1.track.downloaded_at", checkedAt).AssertProp("memberships.1.track.artwork_url", kept.ArtworkURL).
		AssertProp("memberships.3.source_unavailable", true).AssertProp("memberships.4.track.download_error", failed.DownloadError)
	client.AssertDatabaseMissing("playlist_memberships", db.Values{"playlist_id": playlist.ID, "track_id": removed.ID})
	client.AssertModelExists(&shared)
	client.AssertDatabaseCount("tracks", 5)
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertProp("tracks.0.id", removed.ID)
	assertFixture(t, file, "removed audio fixture")
	client.Post(checkURL, nil).AssertInertia("Playlists/Show").
		AssertPropCount("memberships", 5).AssertProp("sync.pending_count", 1).AssertProp("sync.can_sync", false)
	client.Get("/").AssertInertia("Playlists/Index").AssertProp("playlists.1.track_count", 5).
		AssertPropMissing("playlists.1.memberships")
	for _, status := range []string{"sync.unavailable_count", "sync.failed_count"} {
		client.Post(checkURL, nil).AssertInertia("Playlists/Show").
			AssertPropCount("memberships", 1).AssertProp(status, 1).AssertProp("sync.pending_count", 0).
			AssertProp("sync.can_sync", false).AssertProp("sync.up_to_date", false)
	}
	client.Get("/").AssertInertia("Playlists/Index").AssertProp("playlists.1.track_count", 1)
	for _, cmd := range processes.Ran() {
		if slices.Contains(cmd.Args, "--cookies-from-browser") {
			t.Fatal("the default check accessed cookies")
		}
	}
}

func TestPlaylistCheckAcceptsHiddenVideosOnlyWhenRecoveredByID(t *testing.T) {
	client := tests.New(t)
	playlist := client.Create(factories.Playlist)
	one := video("Hidden___01", "")
	one["title"] = nil
	recovered := playlistResult(t, *playlist.YouTubePlaylistID, one, video("Example__01", "Available"), video("Hidden___02", "[Deleted video]"))
	recovered.ErrorOutput = "WARNING: [youtube:tab] YouTube said: INFO - 2 unavailable videos are hidden"
	partial := playlistResult(t, *playlist.YouTubePlaylistID, one, video("Example__01", "Available"))
	partial.ErrorOutput = recovered.ErrorOutput
	processtest.New(client).PreventStrayProcesses().
		Respond("yt-dlp * --compat-options no-youtube-unavailable-videos *", processtest.Result{ExitCode: 1}).
		Respond("yt-dlp *", processtest.NewSequence(recovered, partial))

	check := client.Route("playlists.checks.store", &playlist)
	client.Post(check, nil).AssertInertia("Playlists/Show").AssertProp("playlist.check_error", nil).
		AssertProp("memberships.0.source_unavailable", true).AssertProp("memberships.1.track.title", "Available").
		AssertProp("memberships.2.source_unavailable", true).AssertProp("sync.unavailable_count", 2).
		AssertProp("sync.pending_count", 1).AssertProp("sync.can_sync", true)
	client.Post(check, nil).AssertInertia("Playlists/Show").AssertProp("sync.can_sync", false).
		AssertProp("playlist.check_error", "YouTube did not return a complete playlist. Retry the check.").
		AssertPropCount("memberships", 3).AssertProp("memberships.2.track.youtube_video_id", "Hidden___02")
}

func TestPlaylistCheckVerifiesHiddenVideosThatStillHaveTitles(t *testing.T) {
	client := tests.New(t)
	playlist := client.Create(factories.Playlist)
	id := *playlist.YouTubePlaylistID
	first := video("Example__01", "First")
	last := video("Example__02", "Last")
	blocked := video("Blocked__01", "Blocked but still titled")
	full := playlistResult(t, id, first, video("Hidden___01", ""), blocked, last, first)
	full.ErrorOutput = "WARNING: [youtube:tab] YouTube said: INFO - 2 unavailable videos are hidden"
	visible := playlistResult(t, id, first, last, first)
	visible.Output = strings.Replace(visible.Output, `"playlist_count":3`, `"playlist_count":5,"requested_entries":[1,2,3]`, 1)
	reordered := playlistResult(t, id, first, first, last)
	reordered.Output = strings.Replace(reordered.Output, `"playlist_count":3`, `"playlist_count":5,"requested_entries":[1,2,3]`, 1)
	processes := processtest.New(client).PreventStrayProcesses().
		Respond("yt-dlp * --compat-options no-youtube-unavailable-videos *", processtest.NewSequence(visible, reordered)).
		Respond("yt-dlp *", full)

	check := client.Route("playlists.checks.store", &playlist)
	client.Post(check, nil).AssertInertia("Playlists/Show").AssertProp("playlist.check_error", nil).
		AssertPropCount("memberships", 5).AssertProp("memberships.1.source_unavailable", true).
		AssertProp("memberships.2.source_unavailable", true).AssertProp("memberships.2.track.title", blocked["title"]).
		AssertProp("memberships.3.track.title", last["title"]).AssertProp("memberships.4.track.title", first["title"]).
		AssertProp("sync.unavailable_count", 2).AssertProp("sync.pending_count", 2).AssertProp("sync.can_sync", true)
	client.Post(check, nil).AssertInertia("Playlists/Show").AssertProp("sync.can_sync", false).
		AssertProp("playlist.check_error", "YouTube did not return a complete playlist. Retry the check.").
		AssertPropCount("memberships", 5).AssertProp("memberships.2.source_unavailable", true)
	if len(processes.Ran()) != 4 {
		t.Fatal("expected one full and one visible-only fetch per check")
	}
}

func TestFailedPlaylistCheckPreservesLastSuccessAndCanRetry(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	previous := time.Date(2026, 12, 20, 12, 0, 0, 0, time.UTC)
	client.TravelTo(previous.Add(time.Hour))
	playlist := client.Create(factories.Playlist, func(p *models.Playlist) { p.LastCheckedAt = &previous })
	track := client.Create(factories.Track, func(t *models.Track) { t.DownloadedAt = &previous })
	writeLocalMP3(t, library, track.YouTubeVideoID, "local audio fixture")
	membership := client.Create(factories.PlaylistMembership.For(playlist).For(track))
	empty := playlistResult(t, *playlist.YouTubePlaylistID)
	const rawOutput = "never surface this process diagnostic"
	processes.Respond("yt-dlp *", processtest.NewSequence(
		processtest.Result{ExitCode: 1, Output: empty.Output, ErrorOutput: rawOutput},
		processtest.TimedOut(processtest.Result{Output: empty.Output, ErrorOutput: rawOutput}),
		processtest.Result{Output: strings.Replace(empty.Output, `"playlist_count":0`, `"playlist_count":4`, 1)},
		processtest.Result{Output: empty.Output, ErrorOutput: "WARNING: YouTube said: INFO - 1 unavailable video is hidden"},
		empty,
	))

	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").AssertProp("sync.up_to_date", true)
	checkURL := client.Route("playlists.checks.store", &playlist)
	for _, message := range []string{
		"Could not check YouTube. Verify the playlist is accessible and retry.",
		"The YouTube check timed out. Retry the check.",
		"YouTube did not return a complete playlist. Retry the check.",
		"YouTube did not return a complete playlist. Retry the check.",
	} {
		client.Post(checkURL, nil).AssertInertia("Playlists/Show").
			AssertProp("playlist.title", playlist.Title).AssertProp("playlist.check_error", message).
			AssertProp("playlist.last_checked_at", previous).AssertProp("memberships.0.id", membership.ID).
			AssertProp("sync.checking", false).AssertProp("sync.up_to_date", false).AssertProp("sync.can_sync", false)
	}
	if len(processes.Ran()) != 4 {
		t.Fatal("expected only one process per explicit request")
	}
	client.Post(checkURL, nil).AssertInertia("Playlists/Show").
		AssertProp("playlist.check_error", nil).AssertProp("playlist.last_checked_at", previous.Add(time.Hour)).
		AssertPropCount("memberships", 0).AssertProp("sync.up_to_date", true).AssertProp("sync.can_sync", false)
	client.AssertModelExists(&track)
}

func TestPlaylistCheckRollsBackIfSavingTheUpdateFails(t *testing.T) {
	client := tests.New(t)
	playlist := client.Create(factories.Playlist)
	track := client.Create(factories.Track)
	membership := client.Create(factories.PlaylistMembership.For(playlist).For(track))
	const addedID = "Example__01"
	processtest.New(client).PreventStrayProcesses().Respond("yt-dlp *", playlistResult(t, *playlist.YouTubePlaylistID,
		video(addedID, "New track"), video(track.YouTubeVideoID, "Changed title")))
	if _, err := db.Exec(client.Context(), `CREATE TRIGGER reject_playlist_title BEFORE UPDATE OF title ON playlists
		BEGIN SELECT RAISE(ABORT, 'fixture write failure'); END`); err != nil {
		t.Fatal(err)
	}

	client.Post(client.Route("playlists.checks.store", &playlist), nil).AssertInertia("Playlists/Show").
		AssertProp("playlist.title", playlist.Title).AssertProp("playlist.last_checked_at", nil).
		AssertProp("playlist.check_error", "Could not save the playlist update. Retry the check.").
		AssertPropCount("memberships", 1).AssertProp("memberships.0.id", membership.ID).
		AssertProp("memberships.0.track.id", track.ID).AssertProp("memberships.0.track.title", track.Title)
	client.AssertDatabaseMissing("tracks", db.Values{"youtube_video_id": addedID})
}

func playlistResult(t *testing.T, id string, entries ...map[string]any) processtest.Result {
	t.Helper()
	if entries == nil {
		entries = []map[string]any{}
	}
	data, err := json.Marshal(map[string]any{
		"_type": "playlist", "id": id, "title": "Source title", "playlist_count": len(entries), "entries": entries,
		"thumbnails": []map[string]string{{"url": "https://i.ytimg.com/example.jpg"}},
	})
	if err != nil {
		t.Fatal(err)
	}
	return processtest.Result{Output: string(data)}
}

func video(id, title string) map[string]any {
	return map[string]any{"_type": "url", "ie_key": "Youtube", "id": id, "title": title,
		"thumbnails": []map[string]string{{"url": "https://i.ytimg.com/example.jpg"}}}
}
