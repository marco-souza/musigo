package feature_test

import (
	"mime"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"

	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
	"app/tests"
)

const exportRoute = "playlists.exports.rekordbox.show"

func TestRekordboxExportsSavedOrderDuringSyncWithoutMediaActivity(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	requests := httpclienttest.New(client).PreventStrayRequests()
	root, _ := library.MusicDirectory()
	library.MusicDirectory = func() (string, error) { return filepath.Join(root, "Café 東京"), nil }
	svc := services.From(client.Context())
	svc.Library = library

	playlist := client.Create(factories.Playlist, func(p *models.Playlist) {
		p.Title = "Mix/\n: 東京"
		p.LastCheckedAt = new(date.Now(client.Context()))
	})
	a, c, d, unsafe, removed := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	b := client.Create(factories.Track)
	pathA := writeLocalMP3(t, library, a.YouTubeVideoID, "A")
	pathC := writeLocalMP3(t, library, c.YouTubeVideoID, "C")
	pathD := writeLocalMP3(t, library, d.YouTubeVideoID, "D")
	outside := writeLocalMP3(t, library, removed.YouTubeVideoID, "outside this playlist")
	unsafePath, err := library.MP3Path(unsafe.YouTubeVideoID)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, unsafePath); err != nil {
		t.Fatal(err)
	}
	writeLocalMP3(t, library, b.YouTubeVideoID, "published but not yet recorded")

	addMembership(client, playlist, c, 1)
	addMembership(client, playlist, b, 2)
	unavailable := client.Create(factories.PlaylistMembership.For(playlist).For(a), func(entry *models.PlaylistMembership) {
		entry.Position, entry.SourceUnavailable = 4, true
	})
	addMembership(client, playlist, c, 5)
	addMembership(client, playlist, d, 6)
	addMembership(client, playlist, unsafe, 7)

	release, ok := svc.MediaOperations.TryStart(media.Operation{Kind: media.Download, PlaylistID: playlist.ID, TrackID: b.ID})
	if !ok {
		t.Fatal("could not hold the Sync slot")
	}
	defer release()
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
		AssertProp("memberships.2.track.playable", true).AssertProp("memberships.4.track.playable", true)
	if err := os.Remove(pathD); err != nil {
		t.Fatal(err)
	}

	query := url.Values{"path": {outside}, "order": {"6,7,5"}}
	response := client.Get(client.Route(exportRoute, &playlist)+"?"+query.Encode()).AssertOK().
		AssertHeader("Content-Type", "application/vnd.apple.mpegurl").AssertHeader("Cache-Control", "no-store").
		AssertHeader("X-Exported-Track-Count", "3").AssertHeaderMissing("Set-Cookie")
	kind, params, err := mime.ParseMediaType(response.Header.Get("Content-Disposition"))
	if err != nil || kind != "attachment" || params["filename"] != "Mix-- 東京.m3u8" {
		t.Fatalf("unexpected attachment header: %q (%v)", response.Header.Get("Content-Disposition"), err)
	}
	if want := strings.Join([]string{"#EXTM3U", pathC, pathA, pathC, ""}, "\r\n"); response.Body != want {
		t.Errorf("M3U8 body = %q; want %q", response.Body, want)
	}
	if active := svc.MediaOperations.Active(); active.TrackID != b.ID || active.Kind != media.Download {
		t.Errorf("export changed the running transfer: %+v", active)
	}
	client.AssertDatabaseCount("playlist_memberships", 6)
	client.AssertDatabaseHas("playlist_memberships", db.Values{"id": unavailable.ID, "position": 4, "source_unavailable": true})
	assertFixture(t, pathA, "A")
	assertFixture(t, pathC, "C")
	processes.AssertNothingRan()
	requests.AssertNothingSent()
}

func TestRekordboxExportsLocalPlaylistsAndRejectsEmptyAndUnknownPlaylists(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	playlist := client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID = nil })
	a, b := downloadedTrack(client), downloadedTrack(client)
	pathA := writeLocalMP3(t, library, a.YouTubeVideoID, "A")
	pathB := writeLocalMP3(t, library, b.YouTubeVideoID, "B")
	addMembership(client, playlist, a, 5)
	addMembership(client, playlist, b, 1)
	response := client.GetRoute(exportRoute, &playlist).AssertOK().AssertHeader("X-Exported-Track-Count", "2")
	if want := strings.Join([]string{"#EXTM3U", pathB, pathA, ""}, "\r\n"); response.Body != want {
		t.Errorf("M3U8 body = %q; want %q", response.Body, want)
	}

	for _, path := range []string{pathA, pathB} {
		if err := os.Remove(path); err != nil {
			t.Fatal(err)
		}
	}
	client.GetRoute(exportRoute, &playlist).AssertStatus(http.StatusUnprocessableEntity).
		AssertHeaderMissing("Content-Disposition").AssertSee("No tracks can be exported")
	for _, id := range []any{"not-a-number", playlist.ID + 1000} {
		client.GetRoute(exportRoute, id).AssertNotFound().AssertHeaderMissing("Content-Disposition")
	}
	processes.AssertNothingRan()
}

func TestRekordboxPreviewAndExportRejectUnsupportedPathsWithoutBlockingPlayback(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	root, _ := library.MusicDirectory()
	playlist := checkedPlaylist(client)
	track := downloadedTrack(client)
	addMembership(client, playlist, track, 1)
	for _, dir := range []string{"Music # Archive", "Music\nArchive"} {
		library.MusicDirectory = func() (string, error) { return filepath.Join(root, dir), nil }
		services.From(client.Context()).Library = library
		writeLocalMP3(t, library, track.YouTubeVideoID, "playable but not exportable")
		client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").
			AssertProp("memberships.0.track.playable", true).AssertProp("memberships.0.export_path_unsupported", true)
		client.GetRoute(exportRoute, &playlist).AssertStatus(http.StatusUnprocessableEntity).
			AssertHeaderMissing("Content-Disposition")
	}
	processes.AssertNothingRan()
}
