package feature_test

import (
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"testing"

	"go.laravel.com/date"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTrackAudioServesFinishedLocalFilesWithRanges(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	track := client.Create(factories.Track, func(track *models.Track) {
		track.DownloadedAt = new(date.Now(client.Context()))
	})
	const fixture = "ID3test-mp3"
	path := writeLocalMP3(t, library, track.YouTubeVideoID, fixture)

	playlist := client.Create(factories.Playlist)
	client.Create(factories.PlaylistMembership.For(playlist).For(track), func(entry *models.PlaylistMembership) {
		entry.SourceUnavailable = true
	})
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("memberships.0.source_unavailable", true).AssertProp("memberships.0.track.playable", true)
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertProp("tracks.0.playable", true)

	url := client.Route("tracks.audio.show", &track)
	full := client.Get(url+"?path=../.env").AssertOK().AssertHeader("Content-Type", "audio/mpeg").
		AssertHeader("X-Content-Type-Options", "nosniff").AssertHeader("Accept-Ranges", "bytes")
	if full.Body != fixture {
		t.Fatalf("full body = %q, want %q", full.Body, fixture)
	}
	partial := client.WithHeader("Range", "bytes=3-6").Get(url).AssertStatus(http.StatusPartialContent).
		AssertHeader("Content-Type", "audio/mpeg").AssertHeader("Content-Range", "bytes 3-6/11")
	if partial.Body != "test" {
		t.Fatalf("range body = %q, want test", partial.Body)
	}
	client.Head(url).AssertOK().AssertHeader("Content-Length", "11")
	client.WithHeader("Range", "bytes=99-").Get(url).AssertStatus(http.StatusRequestedRangeNotSatisfiable)
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	client.Get(url).AssertNotFound()
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertProp("tracks.0.playable", false)
	processes.AssertNothingRan()
}

func TestTrackAudioRejectsUnavailableAndUntrustedPaths(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	downloaded := func(track *models.Track) { track.DownloadedAt = new(date.Now(client.Context())) }
	pending := client.Create(factories.Track)
	finished := client.Create(factories.Track, downloaded)
	invalid := client.Create(factories.Track, downloaded, func(track *models.Track) { track.YouTubeVideoID = "../.env" })
	pendingPath, _ := library.MP3Path(pending.YouTubeVideoID)
	path, _ := library.MP3Path(finished.YouTubeVideoID)
	if err := os.MkdirAll(path, 0o700); err != nil {
		t.Fatal(err)
	}
	writeFixture(t, pendingPath, "published but not recorded as finished")
	for _, id := range []any{"not-a-number", finished.YouTubeVideoID, finished.ID + 1000, pending.ID, invalid.ID, finished.ID} {
		client.GetRoute("tracks.audio.show", id).AssertNotFound()
	}
	client.Get("/tracks/audio").AssertNotFound()
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	writeFixture(t, path, "")
	client.GetRoute("tracks.audio.show", &finished).AssertNotFound()

	t.Run("symlinks", func(t *testing.T) {
		outside := t.TempDir()
		secret := filepath.Join(outside, filepath.Base(path))
		writeFixture(t, secret, "private fixture")
		if err := os.Remove(path); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(secret, path); err != nil {
			if runtime.GOOS == "windows" {
				t.Skipf("cannot create symlinks: %v", err)
			}
			t.Fatal(err)
		}
		client.GetRoute("tracks.audio.show", &finished).AssertNotFound().AssertDontSee("private fixture")
		if err := os.RemoveAll(filepath.Dir(path)); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(outside, filepath.Dir(path)); err != nil {
			t.Fatal(err)
		}
		client.GetRoute("tracks.audio.show", &finished).AssertNotFound().AssertDontSee("private fixture")
	})
}
