package feature_test

import (
	"fmt"
	"net/url"
	"strconv"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/tests"
)

func TestLocalPlaylistBuildsAnOrderedUniqueQueueFromPlayableLibraryTracks(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	youtube := checkedPlaylist(client)
	first, second, missing := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	path := writeLocalMP3(t, library, first.YouTubeVideoID, "first")
	writeLocalMP3(t, library, second.YouTubeVideoID, "second")
	addMembership(client, youtube, first, 1)
	client.GetRoute("playlists.local.create").AssertInertia("Playlists/Create").AssertProp("local", true)
	client.From("/playlists/local/create").Post("/playlists/local", url.Values{"title": {"   "}}).AssertInvalid("title")
	page := client.Post("/playlists/local", url.Values{"title": {"  Favorites  "}}).AssertInertia("Playlists/Show").
		AssertProp("playlist.title", "Favorites").AssertProp("playlist.youtube_playlist_id", nil).
		AssertPropMissing("sync").AssertPropCount("memberships", 0)
	local, err := model.Find[models.Playlist](client.Context(), page.Prop[int64]("playlist.id"))
	if err != nil {
		t.Fatal(err)
	}
	client.Post("/playlists/local", url.Values{"title": {"More"}}).AssertInertia("Playlists/Show")
	client.Get("/").AssertInertia("Playlists/Index").AssertPropCount("playlists", 3)

	add := func(track models.Track) string { return client.Route("library.playlists.store", &track) }
	form := func(id int64) url.Values { return url.Values{"playlist_id": {strconv.FormatInt(id, 10)}} }
	client.From("/library").Post(add(first), nil).AssertInvalid("playlist_id")
	client.Post(add(first), form(youtube.ID)).AssertNotFound()
	client.From("/library").Post(add(missing), form(local.ID)).AssertInvalidMessage("playlist_id", "playable")
	for _, track := range []models.Track{first, second, first} {
		client.Post(add(track), form(local.ID)).AssertRedirectToRoute("library.index")
	}
	client.GetRoute("playlists.show", &local).AssertInertia("Playlists/Show").AssertPropCount("memberships", 2).
		AssertProp("memberships.0.track.id", first.ID).AssertProp("memberships.0.track.playable", true).
		AssertProp("memberships.1.track.id", second.ID).AssertProp("memberships.1.track.playable", true)

	client.Patch(client.Route("playlists.update", &local), url.Values{"url": {"https://youtube.com/playlist?list=" + playlistID}}).AssertNotFound()
	client.Post(client.Route("playlists.checks.store", &local), nil).AssertNotFound()
	client.Post(client.Route("playlists.downloads.store", &local), nil).AssertNotFound()
	client.Post(retryURL(local, first), nil).AssertNotFound()
	membership := func(playlist models.Playlist) string {
		return fmt.Sprintf("/playlists/%d/tracks/%d", playlist.ID, first.ID)
	}
	client.Delete(membership(youtube)).AssertNotFound()
	client.Delete(membership(local)).AssertInertia("Playlists/Show").
		AssertPropCount("memberships", 1).AssertProp("memberships.0.track.id", second.ID)
	client.AssertDatabaseHas("playlist_memberships", db.Values{"playlist_id": youtube.ID, "track_id": first.ID})
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertPropCount("tracks", 3).AssertPropCount("localPlaylists", 2)
	assertFixture(t, path, "first")
	processes.AssertNothingRan()
}
