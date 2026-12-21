package feature_test

import (
	"errors"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"go.laravel.com/date"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/laraveltest"

	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
	"app/tests"
)

func TestEditSourcePreservesDownloadsAndResetsOnlyChangedPlaylist(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	http := httpclienttest.New(client).PreventStrayRequests()
	playlist := client.Create(factories.Playlist, func(p *models.Playlist) {
		p.CheckError = new("failed check")
		p.LastCheckedAt = new(date.Now(client.Context()))
		p.ArtworkURL = new("/old-cover")
	})
	other := client.Create(factories.Playlist)
	track := downloadedTrack(client)
	path := writeLocalMP3(t, library, track.YouTubeVideoID, "music")
	addMembership(client, playlist, track, 1)
	addMembership(client, other, track, 1)
	route := client.Route("playlists.update", &playlist)
	form := func(id string) url.Values { return url.Values{"url": {"https://music.youtube.com/watch?list=" + id}} }
	client.From(route).Patch(route, url.Values{"url": {"https://other.example/playlist?list=" + playlistID}}).AssertInvalid("url")
	client.From(route).Patch(route, form(other.YouTubePlaylistID)).AssertInvalidMessage("url", "already uses")
	client.Patch(route, form(playlist.YouTubePlaylistID)).AssertInertia("Playlists/Show").
		AssertProp("playlist.title", playlist.Title).AssertProp("playlist.check_error", playlist.CheckError).
		AssertProp("playlist.artwork_url", playlist.ArtworkURL).AssertPropCount("memberships", 1)
	client.Patch(route, form(playlistID)).AssertInertia("Playlists/Show").
		AssertProp("playlist.youtube_playlist_id", playlistID).AssertProp("playlist.title", "YouTube playlist · "+playlistID).
		AssertProp("playlist.last_checked_at", nil).AssertProp("playlist.artwork_url", nil).AssertProp("playlist.check_error", nil).
		AssertPropCount("memberships", 0).AssertProp("sync.can_sync", false)
	client.GetRoute("playlists.show", &other).AssertInertia("Playlists/Show").AssertPropCount("memberships", 1)
	client.Get("/library").AssertInertia("Library/Index").AssertProp("tracks.0.id", track.ID)
	assertFixture(t, path, "music")
	processes.AssertNothingRan()
	http.AssertNothingSent()
}

func TestPlaylistManagementSharesMediaLock(t *testing.T) {
	client := tests.New(t)
	playlist := client.Create(factories.Playlist)
	other := client.Create(factories.Playlist)
	route := client.Route("playlists.show", &playlist)
	confirmation := deletionConfirmation(client, playlist)
	for _, kind := range []media.OperationKind{media.Check, media.Download} {
		release, _ := services.From(client.Context()).MediaOperations.TryStart(media.Operation{Kind: kind, PlaylistID: other.ID})
		client.From(route).Patch(route, url.Values{"url": {"https://youtube.com/playlist?list=" + playlistID}}).AssertInvalidMessage("url", "Wait")
		client.DeleteJSON(route, confirmation).AssertInvalidMessage("confirmation", "Wait")
		release()
	}
	client.Get(route).AssertInertia("Playlists/Show").AssertProp("playlist.youtube_playlist_id", playlist.YouTubePlaylistID)
	client.DeleteJSON(route, confirmation).AssertRedirectToRoute("playlists.index")
	client.AssertModelMissing(&playlist)
}

func TestDeletePlaylistMovesOnlyConfirmedExclusiveFilesOnce(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	playlist, other := client.Create(factories.Playlist), client.Create(factories.Playlist)
	exclusive, shared, missing, unrelated := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	for i, track := range []models.Track{exclusive, shared, exclusive, missing, client.Create(factories.Track)} {
		addMembership(client, playlist, track, int64(i+1))
	}
	addMembership(client, other, shared, 1)
	path := writeLocalMP3(t, library, exclusive.YouTubeVideoID, "exclusive")
	sharedPath := writeLocalMP3(t, library, shared.YouTubeVideoID, "shared")
	unrelatedPath := writeLocalMP3(t, library, unrelated.YouTubeVideoID, "unrelated")
	bin := t.TempDir()
	svc := services.From(client.Context())
	var calls []string
	svc.Trash = func(file string) error {
		if svc.MediaOperations.Active().Kind != media.Manage {
			t.Error("Trash invoked outside the media lock")
		}
		calls = append(calls, file)
		return os.Rename(file, filepath.Join(bin, filepath.Base(file)))
	}
	route := client.Route("playlists.show", &playlist)
	page := client.Get(route).AssertInertia("Playlists/Show").AssertPropMissing("deletion").ReloadOnly("deletion").
		AssertProp("deletion.title", playlist.Title).AssertPropCount("deletion.files", 1).
		AssertProp("deletion.files.0.title", exclusive.Title).AssertProp("deletion.files.0.name", filepath.Base(path)).
		AssertPropMissing("deletion.files.0.snapshot")
	client.DeleteJSON(route).AssertInvalid("confirmation")
	client.DeleteJSON(route, map[string]string{"confirmation": "invalid"}).AssertInvalid("confirmation")
	client.AssertModelExists(&playlist)
	assertFixture(t, path, "exclusive")
	client.DeleteJSON(route, map[string]string{"confirmation": page.Prop[string]("deletion.confirmation")}).AssertRedirectToRoute("playlists.index")
	if !slices.Equal(calls, []string{path}) {
		t.Fatalf("unexpected Trash calls: %v", calls)
	}
	client.AssertModelMissing(&playlist)
	client.AssertModelMissing(&exclusive)
	client.AssertModelExists(&shared)
	client.AssertModelExists(&unrelated)
	client.AssertModelExists(&missing)
	client.AssertDatabaseCount("playlist_memberships", 1)
	assertFixture(t, sharedPath, "shared")
	assertFixture(t, unrelatedPath, "unrelated")
	assertFixture(t, filepath.Join(bin, filepath.Base(path)), "exclusive")
}

func TestDeletePlaylistRejectsStaleFileMembershipAndSharingBeforeAnyMove(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	services.From(client.Context()).Trash = func(string) error { t.Fatal("stale confirmation moved audio"); return nil }
	playlist := client.Create(factories.Playlist)
	first, second := downloadedTrack(client), downloadedTrack(client)
	addMembership(client, playlist, first, 1)
	addMembership(client, playlist, second, 2)
	firstPath := writeLocalMP3(t, library, first.YouTubeVideoID, "first")
	route := client.Route("playlists.destroy", &playlist)
	stale := deletionConfirmation(client, playlist)
	secondPath := writeLocalMP3(t, library, second.YouTubeVideoID, "second")
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", "changed")
	stale = deletionConfirmation(client, playlist)
	writeFixture(t, secondPath, "changed audio")
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", "changed")
	stale = deletionConfirmation(client, playlist)
	addMembership(client, playlist, first, 3)
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", "changed")
	stale = deletionConfirmation(client, playlist)
	addMembership(client, client.Create(factories.Playlist), second, 1)
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", "changed")
	client.Get(route).AssertInertia("Playlists/Show").ReloadOnly("deletion").AssertPropCount("deletion.files", 1)
	assertFixture(t, firstPath, "first")
	assertFixture(t, secondPath, "changed audio")
}

func TestDeletePlaylistRefusesUnsafeFile(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	playlist := client.Create(factories.Playlist)
	track := downloadedTrack(client)
	addMembership(client, playlist, track, 1)
	path := writeLocalMP3(t, library, track.YouTubeVideoID, "music")
	stale := deletionConfirmation(client, playlist)
	if err := os.Rename(path, path+".original"); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(path, 0o700); err != nil {
		t.Fatal(err)
	}
	services.From(client.Context()).Trash = func(string) error { t.Fatal("unsafe path reached Trash"); return nil }
	route := client.Route("playlists.destroy", &playlist)
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", track.Title)
	client.Get(route).AssertInertia("Playlists/Show").ReloadOnly("deletion").AssertProp("deletion.confirmation", "")
	client.AssertModelExists(&playlist)
	client.AssertModelExists(&track)
}

func TestDeletePlaylistRetriesOnlyRemainingFilesAfterTrashFailure(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	playlist := client.Create(factories.Playlist)
	first, second := downloadedTrack(client), downloadedTrack(client)
	addMembership(client, playlist, first, 1)
	addMembership(client, playlist, second, 2)
	one := writeLocalMP3(t, library, first.YouTubeVideoID, "first")
	two := writeLocalMP3(t, library, second.YouTubeVideoID, "second")
	bin := t.TempDir()
	var calls []string
	services.From(client.Context()).Trash = func(path string) error {
		calls = append(calls, path)
		if len(calls) == 2 {
			return errors.New("Trash unavailable")
		}
		return os.Rename(path, filepath.Join(bin, filepath.Base(path)))
	}
	route := client.Route("playlists.destroy", &playlist)
	old := deletionConfirmation(client, playlist)
	client.DeleteJSON(route, old).AssertInvalidMessage("confirmation", second.Title).AssertInvalidMessage("confirmation", first.Title)
	client.AssertModelExists(&playlist)
	client.AssertModelMissing(&first)
	client.AssertModelExists(&second)
	assertFixture(t, two, "second")
	client.DeleteJSON(route, old).AssertInvalidMessage("confirmation", "changed")
	client.DeleteJSON(route, deletionConfirmation(client, playlist)).AssertRedirectToRoute("playlists.index")
	client.AssertModelMissing(&playlist)
	client.AssertDatabaseEmpty("tracks")
	if !slices.Equal(calls, []string{one, two, two}) {
		t.Fatalf("unexpected Trash calls: %v", calls)
	}
}

func downloadedTrack(client *laraveltest.Client) models.Track {
	return client.Create(factories.Track, func(track *models.Track) { track.DownloadedAt = new(date.Now(client.Context())) })
}

func deletionConfirmation(client *laraveltest.Client, playlist models.Playlist) map[string]string {
	page := client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").ReloadOnly("deletion")
	return map[string]string{"confirmation": page.Prop[string]("deletion.confirmation")}
}
