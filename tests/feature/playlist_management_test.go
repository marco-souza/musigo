package feature_test

import (
	"net/url"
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
	client.From(route).Patch(route, form(*other.YouTubePlaylistID)).AssertInvalidMessage("url", "already uses")
	client.Patch(route, form(*playlist.YouTubePlaylistID)).AssertInertia("Playlists/Show").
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

func TestDeleteEitherPlaylistTypeLeavesAllDownloadsInLibrary(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	svc := services.From(client.Context())
	svc.Trash = func(string) error { t.Fatal("playlist deletion called Trash"); return nil }
	local := client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID = nil })
	youtube := client.Create(factories.Playlist)
	for _, playlist := range []models.Playlist{youtube, local} {
		track := downloadedTrack(client)
		path := writeLocalMP3(t, library, track.YouTubeVideoID, "exclusive")
		addMembership(client, playlist, track, 1)
		route := client.Route("playlists.destroy", &playlist)
		client.DeleteJSON(route).AssertInvalid("confirmation")
		client.AssertModelExists(&playlist)
		release, _ := svc.MediaOperations.TryStart(media.Operation{Kind: media.Check})
		client.DeleteJSON(route, map[string]bool{"confirmation": true}).AssertInvalidMessage("confirmation", "Wait")
		release()
		client.DeleteJSON(route, map[string]bool{"confirmation": true}).AssertRedirectToRoute("playlists.index")
		client.AssertModelMissing(&playlist)
		client.AssertModelExists(&track)
		assertFixture(t, path, "exclusive")
	}
	client.AssertDatabaseEmpty("playlist_memberships")
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertPropCount("tracks", 2)
}

func downloadedTrack(client *laraveltest.Client) models.Track {
	return client.Create(factories.Track, func(track *models.Track) { track.DownloadedAt = new(date.Now(client.Context())) })
}
