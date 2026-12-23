package feature_test

import (
	"fmt"
	"net/url"
	"strconv"
	"testing"

	"go.laravel.com/db"

	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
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
	addMembership(client, youtube, client.Create(factories.Track), 2)
	client.GetRoute("playlists.show", &youtube).AssertInertia("Playlists/Show").AssertPropMissing("libraryTracks")
	client.From("/").Post("/playlists/local", url.Values{"title": {"   "}}).
		AssertRedirectBackWithErrors("title").AssertInertia("Playlists/Index").
		AssertProp("errors.title", "Enter a playlist name.")
	page := client.Post("/playlists/local", url.Values{"title": {"  Favorites  "}}).
		AssertRedirect("/").AssertInertia("Playlists/Index").
		AssertFlash("playlist_notice", "Local playlist created.").
		AssertProp("playlists.0.title", "Favorites").AssertProp("playlists.0.youtube_playlist_id", nil).
		AssertProp("playlists.0.track_count", 0)
	local := client.Find[models.Playlist](page.Prop[int64]("playlists.0.id"))
	client.GetRoute("playlists.show", &local).AssertInertia("Playlists/Show").
		AssertPropMissing("sync").AssertPropCount("memberships", 0).
		AssertPropCount("libraryTracks", 3).
		AssertProp("libraryTracks.0.id", missing.ID).AssertProp("libraryTracks.0.playable", false).
		AssertProp("libraryTracks.1.id", second.ID).AssertProp("libraryTracks.1.playable", true).
		AssertProp("libraryTracks.2.id", first.ID)
	client.Post("/playlists/local", url.Values{"title": {"More"}}).AssertInertia("Playlists/Index")
	client.Get("/").AssertInertia("Playlists/Index").AssertPropCount("playlists", 3).
		AssertProp("playlists.1.track_count", 0).AssertProp("playlists.2.track_count", 2)

	add := func(track models.Track) string { return client.Route("library.playlists.store", &track) }
	form := func(id int64) url.Values { return url.Values{"playlist_id": {strconv.FormatInt(id, 10)}} }
	client.From("/library").Post(add(first), nil).AssertInvalid("playlist_id")
	client.Post(add(first), form(youtube.ID)).AssertNotFound()
	client.From("/library").Post(add(missing), form(local.ID)).AssertInvalidMessage("playlist_id", "playable")
	client.Post(add(first), form(local.ID)).AssertRedirectToRoute("library.index")
	for _, track := range []models.Track{second, first} {
		client.Post(add(track), form(local.ID)).AssertRedirectToRoute("library.index")
	}
	client.GetRoute("playlists.show", &local).AssertInertia("Playlists/Show").AssertPropCount("memberships", 2).
		AssertPropCount("libraryTracks", 3).
		AssertProp("memberships.0.track.id", first.ID).AssertProp("memberships.0.track.playable", true).
		AssertProp("memberships.1.track.id", second.ID).AssertProp("memberships.1.track.playable", true)

	client.Get("/").AssertInertia("Playlists/Index").AssertProp("playlists.1.track_count", 2)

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
	client.Get("/").AssertInertia("Playlists/Index").AssertProp("playlists.1.track_count", 1)
	client.AssertDatabaseHas("playlist_memberships", db.Values{"playlist_id": youtube.ID, "track_id": first.ID})
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertPropCount("tracks", 3).AssertPropCount("localPlaylists", 2)
	assertFixture(t, path, "first")
	processes.AssertNothingRan()
}

func TestAddTracksUsesSelectionOrderAndRejectsUnavailableTracksWithoutPartialAdds(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	local := client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID = nil })
	youtube := checkedPlaylist(client)
	a, b, c, unavailable := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	for _, track := range []models.Track{b, c} {
		writeLocalMP3(t, library, track.YouTubeVideoID, "playable")
	}
	// A different tab may have added A, even if its audio is now missing.
	addMembership(client, local, a, 3)
	addMembership(client, youtube, b, 1)

	page := client.Route("playlists.show", &local)
	url := client.Route("playlists.tracks.store", &local)
	post := client.From(page)
	body := func(ids ...int64) map[string][]int64 { return map[string][]int64{"track_ids": ids} }
	post.PostJSON(url, body()).AssertInvalid("track_ids")
	post.PostJSON(url, body(0)).AssertInvalid("track_ids.0")
	post.PostJSON(client.Route("playlists.tracks.store", &youtube), body(c.ID)).AssertNotFound()
	post.PostJSON(url, body(c.ID, unavailable.ID)).AssertInvalidMessage("track_ids", "no longer playable")
	post.PostJSON(url, body(c.ID, unavailable.ID+1)).AssertInvalidMessage("track_ids", "no longer in the Library")
	operations := services.From(client.Context()).MediaOperations
	release, started := operations.TryStart(media.Operation{Kind: media.Check, PlaylistID: youtube.ID})
	if !started {
		t.Fatal("could not start test media operation")
	}
	post.PostJSON(url, body(c.ID)).AssertInvalidMessage("track_ids", "current media operation")
	release()
	client.Get(page).AssertInertia("Playlists/Show").AssertPropCount("memberships", 1)

	for range 2 {
		post.PostJSON(url, body(c.ID, a.ID, b.ID, c.ID)).AssertRedirectToRoute("playlists.show", &local)
	}
	client.Get(page).AssertInertia("Playlists/Show").AssertPropCount("memberships", 3).
		AssertProp("memberships.0.track.id", a.ID).AssertProp("memberships.0.position", 3).
		AssertProp("memberships.1.track.id", c.ID).AssertProp("memberships.1.position", 4).
		AssertProp("memberships.2.track.id", b.ID).AssertProp("memberships.2.position", 5)
	client.GetRoute("playlists.show", &youtube).AssertInertia("Playlists/Show").AssertPropCount("memberships", 1)
	client.Get("/").AssertInertia("Playlists/Index").AssertProp("playlists.1.track_count", 3)
	processes.AssertNothingRan()
}
