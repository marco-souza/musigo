package feature_test

import (
	"fmt"
	"image"
	"image/jpeg"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/process"
	"go.laravel.com/processtest"

	"app/actions"
	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
	"app/tests"
)

func TestSyncDownloadsSharedIDsOnceAndKeepsFilesAfterMembershipRemoval(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"MUSIGO_BRAVE_COOKIES": "true"}))
	library, processes := installDownloadFixtures(t, client)
	one, two := client.Create(factories.Playlist), client.Create(factories.Playlist)
	const shared, caseVariant = "SharedID_01", "sharedID_01"
	processes.Respond("yt-dlp * --flat-playlist *", processtest.NewSequence(
		playlistResult(t, *one.YouTubePlaylistID, video(shared, "Title"), video(shared, "Duplicate"), video(caseVariant, "Title")),
		playlistResult(t, *two.YouTubePlaylistID, video(shared, "Renamed")),
		playlistResult(t, *one.YouTubePlaylistID),
	)).Respond("yt-dlp *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		videoID := checkDownloadCommand(t, cmd, true)
		if slices.Contains(cmd.Args, "--write-thumbnail") {
			writeJPEG(t, filepath.Join(cmd.Dir, "cover.jpg"))
		} else {
			writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), videoID)
		}
		return processtest.Result{}
	})).Respond("ffmpeg *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		if cmd.Script != "" || !slices.Contains(cmd.Args, "attached_pic") || !slices.Contains(cmd.Args, "-map_metadata") {
			t.Errorf("missing direct FFmpeg artwork or metadata arguments: %v", cmd.Args)
		}
		plain := cmd.Args[slices.Index(cmd.Args, "-i")+1]
		data, err := os.ReadFile(plain)
		if err != nil {
			t.Error(err)
		}
		writeFixture(t, cmd.Args[len(cmd.Args)-1], "covered:"+string(data))
		return processtest.Result{}
	}))

	checkOne := client.Route("playlists.checks.store", &one)
	syncOne := client.Route("playlists.downloads.store", &one)
	client.Post(syncOne, nil).AssertInertia("Playlists/Show").AssertProp("sync.can_sync", false)
	processes.AssertNothingRan()
	client.Post(checkOne, nil).AssertInertia("Playlists/Show").AssertProp("sync.can_sync", true).AssertProp("sync.pending_count", 2)
	page := client.Post(syncOne, url.Values{"url": {"https://example.invalid/not-used"}}).
		AssertInertia("Playlists/Show").AssertProp("sync.downloaded_count", 2).AssertProp("sync.up_to_date", true)
	sharedID := page.Prop[int64]("memberships.0.track.id")
	coverURL := fmt.Sprintf("/tracks/%d/cover", sharedID)
	page.AssertProp("memberships.0.track.artwork_url", coverURL).AssertProp("memberships.1.track.id", sharedID)
	client.Get(coverURL).AssertOK().AssertHeader("Content-Type", "image/jpeg")
	path, _ := library.MP3Path(shared)
	variantPath, _ := library.MP3Path(caseVariant)
	if strings.EqualFold(path, variantPath) {
		t.Fatal("case-sensitive YouTube IDs map to the same path")
	}
	assertFixture(t, path, "covered:"+shared)
	assertFixture(t, variantPath, "covered:"+caseVariant)

	client.Post(client.Route("playlists.checks.store", &two), nil).AssertInertia("Playlists/Show").
		AssertProp("memberships.0.track.id", sharedID).AssertProp("sync.can_sync", false)
	before := len(processes.Ran())
	client.Post(client.Route("playlists.downloads.store", &two), nil).AssertInertia("Playlists/Show").AssertProp("sync.up_to_date", true)
	if len(processes.Ran()) != before {
		t.Fatal("sync re-downloaded a shared video")
	}
	client.Post(checkOne, nil).AssertInertia("Playlists/Show").AssertPropCount("memberships", 0)
	client.AssertDatabaseHas("playlist_memberships", db.Values{"playlist_id": two.ID, "track_id": sharedID})
	client.AssertDatabaseCount("tracks", 2)
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertPropCount("tracks", 2)
	assertFixture(t, path, "covered:"+shared)
	assertFixture(t, variantPath, "covered:"+caseVariant)
	assertFileCount(t, filepath.Dir(path), 2)
	assertFileCount(t, library.CoverDirectory, 2)
}

func TestSyncContinuesAfterFailureAndRetryOnlyDownloadsRequestedTrack(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	failed := client.Create(factories.Track)
	plain := client.Create(factories.Track)
	alreadyFailed := client.Create(factories.Track, func(track *models.Track) { track.DownloadError = new("Other failure.") })
	addMembership(client, playlist, failed, 1)
	addMembership(client, playlist, plain, 2)
	addMembership(client, playlist, alreadyFailed, 3)

	attempts := map[string]int{}
	const privateDiagnostic = "raw output never shown or persisted"
	processes.Respond("yt-dlp *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		videoID := checkDownloadCommand(t, cmd, false)
		if slices.Contains(cmd.Args, "--write-thumbnail") {
			if videoID == failed.YouTubeVideoID {
				writeJPEG(t, filepath.Join(cmd.Dir, "cover.jpg"))
				return processtest.Result{}
			}
			return processtest.Result{ExitCode: 1, ErrorOutput: privateDiagnostic}
		}
		attempts[videoID]++
		path, _ := library.MP3Path(videoID)
		if _, err := os.Stat(path); !os.IsNotExist(err) {
			t.Errorf("published a file before the download completed: %v", err)
		}
		if videoID == failed.YouTubeVideoID && attempts[videoID] == 1 {
			writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "partial")
			return processtest.Result{ExitCode: 1, ErrorOutput: privateDiagnostic, Output: privateDiagnostic}
		}
		writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "unembedded audio")
		return processtest.Result{}
	})).Respond("ffmpeg *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		writeFixture(t, cmd.Args[len(cmd.Args)-1], "broken embedding output")
		return processtest.Result{ExitCode: 1, Output: privateDiagnostic}
	}))

	client.Post(client.Route("playlists.downloads.store", &playlist), nil).AssertInertia("Playlists/Show").
		AssertProp("sync.failed_count", 2).AssertProp("sync.downloaded_count", 1).AssertProp("sync.can_sync", false).
		AssertProp("memberships.0.track.download_error", "Could not download a playable MP3. Check that the video is accessible and the media tools are installed, then retry.").
		AssertProp("memberships.1.track.artwork_url", nil)
	failedPath, _ := library.MP3Path(failed.YouTubeVideoID)
	if _, err := os.Stat(failedPath); !os.IsNotExist(err) {
		t.Fatalf("a failed file reached its final path: %v", err)
	}
	coverURL := fmt.Sprintf("/tracks/%d/cover", failed.ID)
	client.Get(coverURL).AssertNotFound()
	client.Post(retryURL(playlist, failed), nil).AssertInertia("Playlists/Show").
		AssertProp("sync.failed_count", 1).AssertProp("sync.downloaded_count", 2).
		AssertProp("memberships.0.track.download_error", nil).AssertProp("memberships.0.track.artwork_url", coverURL)
	client.Get(coverURL).AssertOK()
	plainPath, _ := library.MP3Path(plain.YouTubeVideoID)
	assertFixture(t, plainPath, "unembedded audio")
	assertFixture(t, failedPath, "unembedded audio")
	assertFileCount(t, filepath.Dir(failedPath), 2)
	if attempts[failed.YouTubeVideoID] != 2 || attempts[plain.YouTubeVideoID] != 1 || attempts[alreadyFailed.YouTubeVideoID] != 0 {
		t.Fatalf("unexpected audio attempts: %v", attempts)
	}
}

func TestSyncRecoversPublishedFileAfterDatabaseWriteFailure(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	track := client.Create(factories.Track)
	addMembership(client, playlist, track, 1)
	processes.Respond("yt-dlp * --extract-audio *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "completed before database save")
		return processtest.Result{}
	})).Respond("yt-dlp * --write-thumbnail *", processtest.Result{ExitCode: 1})

	ctx := client.Context()
	if _, err := db.Exec(ctx, `CREATE TRIGGER fail_download BEFORE UPDATE OF downloaded_at ON tracks
		BEGIN SELECT RAISE(ABORT, 'simulated lost database write'); END`); err != nil {
		t.Fatal(err)
	}
	syncURL := client.Route("playlists.downloads.store", &playlist)
	client.Post(syncURL, nil).AssertInertia("Playlists/Show").AssertProp("sync.can_sync", true).
		AssertProp("memberships.0.track.downloaded_at", nil).AssertProp("sync.media_busy", false)
	path, _ := library.MP3Path(track.YouTubeVideoID)
	assertFixture(t, path, "completed before database save")
	if _, err := db.Exec(ctx, "DROP TRIGGER fail_download"); err != nil {
		t.Fatal(err)
	}
	before := len(processes.Ran())
	client.Post(syncURL, nil).AssertInertia("Playlists/Show").AssertProp("sync.up_to_date", true)
	after := processes.Ran()[before:]
	if len(after) != 1 || after[0].Program != "ffprobe" {
		t.Fatalf("recovery should only inspect the existing audio, ran %v", after)
	}
	assertFixture(t, path, "completed before database save")
}

func TestDownloadHandlersGateMembershipAndShowProgressWithoutBlockingOtherPages(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client).PreventStrayProcesses()
	playlist := checkedPlaylist(client)
	other := client.Create(factories.Playlist, func(p *models.Playlist) {
		p.LastCheckedAt, p.CheckError = playlist.LastCheckedAt, new("Failed recheck.")
	})
	pending := client.Create(factories.Track)
	failed := client.Create(factories.Track, func(track *models.Track) { track.DownloadError = new("Track failed.") })
	addMembership(client, playlist, pending, 1)
	addMembership(client, other, pending, 1)
	client.Create(factories.PlaylistMembership.For(playlist).For(failed), func(entry *models.PlaylistMembership) {
		entry.Position, entry.SourceUnavailable = 2, true
	})
	syncURL := client.Route("playlists.downloads.store", &playlist)
	client.Get(syncURL).AssertMethodNotAllowed()
	client.Post(client.Route("playlists.downloads.store", &other), nil).AssertInertia("Playlists/Show").AssertProp("sync.can_sync", false)
	client.Post(retryURL(other, failed), nil).AssertNotFound()
	for _, track := range []models.Track{pending, failed} {
		client.Post(retryURL(playlist, track), nil).AssertInertia("Playlists/Show").
			AssertFlash("media_notice", "This track is not eligible for retry.")
	}

	operations := services.From(client.Context()).MediaOperations
	release, _ := operations.TryStart(media.Operation{Kind: media.Check, PlaylistID: other.ID})
	client.Post(syncURL, nil).AssertInertia("Playlists/Show").
		AssertFlash("media_notice", "A media operation is already running. Try again when it finishes.")
	release()
	release, _ = operations.TryStart(media.Operation{Kind: media.Download, PlaylistID: playlist.ID, Total: 3})
	defer release()
	operations.DownloadProgress(pending.ID, 1)
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").ReloadOnly("playlist", "memberships", "sync").
		AssertProp("sync.downloading", true).AssertProp("sync.current_track_id", pending.ID).
		AssertProp("sync.download_total", 3).AssertProp("sync.download_processed", 1).AssertProp("sync.can_sync", false)
	client.GetRoute("playlists.show", &other).AssertInertia("Playlists/Show").
		AssertProp("sync.media_busy", true).AssertProp("sync.downloading", false).AssertProp("sync.current_track_id", 0)
	client.Post(client.Route("playlists.checks.store", &other), nil).AssertInertia("Playlists/Show").
		AssertFlash("media_notice", "A media operation is already running. Try again when it finishes.")
	client.Get("/").AssertOK()
	client.Get("/library").AssertOK()
	processes.AssertNothingRan()
}

func TestDownloadRechecksMembershipAndStateBeforeRunningProcesses(t *testing.T) {
	client := tests.New(t)
	_, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	removed, changed := client.Create(factories.Track), client.Create(factories.Track)
	addMembership(client, playlist, removed, 1)
	addMembership(client, playlist, changed, 2)
	ctx := client.Context()
	ids, err := actions.PendingDownloads(ctx, playlist)
	if err != nil || !slices.Equal(ids, []int64{removed.ID, changed.ID}) {
		t.Fatalf("unexpected selection: %v, %v", ids, err)
	}
	if _, err := db.Table("playlist_memberships").WhereEq("track_id", removed.ID).Delete(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Table("tracks").WhereEq("id", changed.ID).Update(ctx, db.Values{"download_error": "Not new anymore"}); err != nil {
		t.Fatal(err)
	}
	operations := services.From(ctx).MediaOperations
	release, _ := operations.TryStart(media.Operation{Kind: media.Download, PlaylistID: playlist.ID, Total: 2})
	defer release()
	if err := actions.DownloadTracks(ctx, playlist.ID, ids, false); err != nil {
		t.Fatal(err)
	}
	if err := actions.DownloadTracks(ctx, playlist.ID, []int64{removed.ID}, true); err != nil {
		t.Fatal(err)
	}
	processes.AssertNothingRan()
	client.AssertModelExists(&removed)
}

func TestSyncRejectsAnInvalidSavedVideoIDWithoutStartingMediaTools(t *testing.T) {
	client := tests.New(t)
	_, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	track := client.Create(factories.Track, func(track *models.Track) { track.YouTubeVideoID = "../bad.mp3" })
	addMembership(client, playlist, track, 1)
	client.Post(client.Route("playlists.downloads.store", &playlist), nil).AssertInertia("Playlists/Show").
		AssertProp("memberships.0.track.download_error", "The saved YouTube video ID is invalid.").
		AssertProp("memberships.0.track.downloaded_at", nil)
	processes.AssertNothingRan()
}

func TestSyncRejectsLinkedMusigoFolderAndAllowsRedirectedMusicFolder(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	existing, pending := client.Create(factories.Track), client.Create(factories.Track)
	addMembership(client, playlist, existing, 1)
	addMembership(client, playlist, pending, 2)

	path, err := library.MP3Path(existing.YouTubeVideoID)
	if err != nil {
		t.Fatal(err)
	}
	dir := filepath.Dir(path)
	music := filepath.Dir(dir)
	if err := os.MkdirAll(music, 0o700); err != nil {
		t.Fatal(err)
	}
	outside := t.TempDir()
	outsideMP3 := filepath.Join(outside, filepath.Base(path))
	writeFixture(t, outsideMP3, "existing audio")
	if err := os.Symlink(outside, dir); err != nil {
		if runtime.GOOS == "windows" {
			t.Skipf("cannot create symlinks: %v", err)
		}
		t.Fatal(err)
	}

	const message = "The Musigo folder in Music must be a real directory, not a link. Fix the folder and retry."
	client.Post(client.Route("playlists.downloads.store", &playlist), nil).AssertInertia("Playlists/Show").
		AssertProp("sync.failed_count", 2).AssertProp("sync.downloaded_count", 0).
		AssertProp("memberships.0.track.download_error", message).AssertProp("memberships.1.track.download_error", message)
	processes.AssertNothingRan()
	assertFileCount(t, outside, 1)
	assertFixture(t, outsideMP3, "existing audio")
	if _, err := os.Lstat(library.CoverDirectory); !os.IsNotExist(err) {
		t.Fatalf("sync touched the cover directory: %v", err)
	}

	// The OS Music folder may itself be a link. Only its Musigo child has to be real.
	if err := os.Remove(dir); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(music); err != nil {
		t.Fatal(err)
	}
	redirect := t.TempDir()
	if err := os.Symlink(redirect, music); err != nil {
		t.Fatal(err)
	}
	processes.Respond("yt-dlp * --extract-audio *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "new audio")
		return processtest.Result{}
	})).Respond("yt-dlp * --write-thumbnail *", processtest.Result{ExitCode: 1})
	client.Post(retryURL(playlist, existing), nil).AssertInertia("Playlists/Show").
		AssertProp("sync.failed_count", 1).AssertProp("sync.downloaded_count", 1).
		AssertProp("memberships.0.track.playable", true)
	client.GetRoute("tracks.audio.show", &existing).AssertOK().AssertSee("new audio")
	assertFixture(t, filepath.Join(redirect, "Musigo", filepath.Base(path)), "new audio")
	assertFixture(t, outsideMP3, "existing audio")
}

func TestMissingLocalTracksDoNotCountAsDownloadedOrSyncAgain(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	playlist := checkedPlaylist(client)
	local := func(track *models.Track) { track.DownloadedAt = playlist.LastCheckedAt }
	removed, kept := client.Create(factories.Track, local), client.Create(factories.Track, local)
	addMembership(client, playlist, removed, 1)
	addMembership(client, playlist, kept, 2)
	addMembership(client, playlist, removed, 3)
	path := writeLocalMP3(t, library, removed.YouTubeVideoID, "removed audio")
	writeLocalMP3(t, library, kept.YouTubeVideoID, "kept audio")
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("sync.downloaded_count", 2).AssertProp("sync.missing_local_count", 0).AssertProp("sync.up_to_date", true)
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}

	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("sync.downloaded_count", 1).AssertProp("sync.missing_local_count", 1).
		AssertProp("sync.pending_count", 0).AssertProp("sync.failed_count", 0).AssertProp("sync.unavailable_count", 0).
		AssertProp("sync.can_sync", false).AssertProp("sync.up_to_date", false).
		AssertProp("memberships.0.track.downloaded_at", removed.DownloadedAt).AssertProp("memberships.0.track.playable", false)
	syncURL := client.Route("playlists.downloads.store", &playlist)
	client.Post(syncURL, nil).AssertInertia("Playlists/Show").AssertProp("sync.missing_local_count", 1)
	client.Post(retryURL(playlist, removed), nil).AssertInertia("Playlists/Show").
		AssertFlash("media_notice", "This track is not eligible for retry.")
	processes.AssertNothingRan()

	pending := client.Create(factories.Track)
	addMembership(client, playlist, pending, 4)
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("sync.pending_count", 1).AssertProp("sync.can_sync", true)
	processes.Respond("yt-dlp * --extract-audio *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		if got := checkDownloadCommand(t, cmd, false); got != pending.YouTubeVideoID {
			t.Errorf("downloaded %q, want only the new track %q", got, pending.YouTubeVideoID)
		}
		writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "new audio")
		return processtest.Result{}
	})).Respond("yt-dlp * --write-thumbnail *", processtest.Result{ExitCode: 1})
	client.Post(syncURL, nil).AssertInertia("Playlists/Show").
		AssertProp("sync.missing_local_count", 1).AssertProp("sync.downloaded_count", 2).
		AssertProp("sync.can_sync", false).AssertProp("sync.up_to_date", false)
	if _, err := os.Lstat(path); !os.IsNotExist(err) {
		t.Fatalf("sync touched the missing file: %v", err)
	}
	writeFixture(t, path, "removed audio")
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("sync.missing_local_count", 0).AssertProp("sync.downloaded_count", 3).AssertProp("sync.up_to_date", true)
}

func checkedPlaylist(client *laraveltest.Client) models.Playlist {
	return client.Create(factories.Playlist, func(p *models.Playlist) { p.LastCheckedAt = new(date.Now(client.Context())) })
}

func addMembership(client *laraveltest.Client, playlist models.Playlist, track models.Track, position int64) {
	client.Create(factories.PlaylistMembership.For(playlist).For(track), func(entry *models.PlaylistMembership) { entry.Position = position })
}

func retryURL(playlist models.Playlist, track models.Track) string {
	return fmt.Sprintf("/playlists/%d/tracks/%d/retries", playlist.ID, track.ID)
}

func installDownloadFixtures(t *testing.T, client *laraveltest.Client) (media.Library, *processtest.Fake) {
	t.Helper()
	root := t.TempDir()
	library := media.Library{MusicDirectory: func() (string, error) { return filepath.Join(root, "system Music"), nil }, CoverDirectory: filepath.Join(root, "covers")}
	services.From(client.Context()).Library = library
	processes := processtest.New(client).PreventStrayProcesses().Respond("ffprobe *", processtest.Result{Output: "mp3\nmp3\n"})
	return library, processes
}

func checkDownloadCommand(t *testing.T, cmd *process.Command, brave bool) string {
	t.Helper()
	index := slices.Index(cmd.Args, "--")
	if cmd.Program != "yt-dlp" || cmd.Script != "" || index != len(cmd.Args)-2 || index < 0 || !filepath.IsAbs(cmd.Dir) ||
		!slices.Contains(cmd.Args, "--no-playlist") || slices.Contains(cmd.Args, "--cookies") || slices.Contains(cmd.Args, "--cookies-from-browser") != brave {
		t.Errorf("unexpected download arguments: %v", cmd.Args)
		return ""
	}
	if slices.Contains(cmd.Args, "--extract-audio") && !slices.Contains(cmd.Args, "--embed-metadata") {
		t.Error("new MP3 downloads must embed title metadata")
	}
	videoID, found := strings.CutPrefix(cmd.Args[index+1], "https://www.youtube.com/watch?v=")
	if !found || !media.ValidVideoID(videoID) {
		t.Errorf("unexpected YouTube URL: %q", cmd.Args[index+1])
	}
	return videoID
}

func writeLocalMP3(t *testing.T, library media.Library, videoID, data string) string {
	t.Helper()
	path, err := library.MP3Path(videoID)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	writeFixture(t, path, data)
	return path
}

func writeFixture(t *testing.T, path, data string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(data), 0o600); err != nil {
		t.Error(err)
	}
}

func writeJPEG(t *testing.T, path string) {
	t.Helper()
	file, err := os.Create(path)
	if err != nil {
		t.Error(err)
		return
	}
	defer file.Close()
	if err := jpeg.Encode(file, image.NewRGBA(image.Rect(0, 0, 2, 2)), nil); err != nil {
		t.Error(err)
	}
}

func assertFixture(t *testing.T, path, want string) {
	t.Helper()
	got, err := os.ReadFile(path)
	if err != nil || string(got) != want {
		t.Fatalf("%s contains %q, wanted %q: %v", path, got, want, err)
	}
}

func assertFileCount(t *testing.T, directory string, count int) {
	t.Helper()
	files, err := os.ReadDir(directory)
	if err != nil || len(files) != count {
		t.Fatalf("expected %d files in %s, found %v: %v", count, directory, files, err)
	}
}
