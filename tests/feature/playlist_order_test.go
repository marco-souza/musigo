package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/processtest"

	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
	"app/tests"
)

func moveTrack(entry models.PlaylistMembership, to int64) url.Values {
	return url.Values{
		"membership_id": {fmt.Sprint(entry.ID)}, "track_id": {fmt.Sprint(entry.TrackID)},
		"from": {fmt.Sprint(entry.Position)}, "to": {fmt.Sprint(to)},
	}
}

func TestLocalPlaylistMovesPreserveMembershipsAcrossGapsAndRejectStaleMoves(t *testing.T) {
	client := tests.New(t)
	_, processes := installDownloadFixtures(t, client)
	playlist := client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID = nil })
	other := checkedPlaylist(client)
	first := client.Create(factories.PlaylistMembership.For(playlist).For(downloadedTrack(client)))
	second, third := downloadedTrack(client), downloadedTrack(client)
	addMembership(client, playlist, second, 3)
	addMembership(client, playlist, third, 4)
	foreign := client.Create(factories.PlaylistMembership.For(other).For(second))
	route := client.Route("playlists.order.update", &playlist)
	client.From(client.Route("playlists.show", &playlist)).Patch(route, moveTrack(first, 0)).AssertInvalid("to")
	client.Patch(route, moveTrack(foreign, 3)).AssertInvalid("order")
	client.Patch(route, moveTrack(first, 2)).AssertInvalid("order")
	release, _ := services.From(client.Context()).MediaOperations.TryStart(media.Operation{Kind: media.Check})
	client.Patch(route, moveTrack(first, 4)).AssertInvalid("order")
	release()
	client.Patch(route, moveTrack(first, 4)).AssertRedirectToRoute("playlists.show", &playlist).
		AssertInertia("Playlists/Show").AssertProp("memberships.0.track.id", second.ID).
		AssertProp("memberships.1.track.id", third.ID).AssertProp("memberships.2.id", first.ID)
	client.Patch(route, moveTrack(first, 3)).AssertInvalid("order")
	client.Refresh(&first)
	client.Patch(route, moveTrack(first, 2)).AssertInertia("Playlists/Show").
		AssertProp("memberships.0.id", first.ID).AssertProp("memberships.1.track.id", second.ID).
		AssertProp("memberships.2.track.id", third.ID)
	client.AssertDatabaseHas("playlist_memberships", db.Values{"id": foreign.ID, "position": 1})
	client.AssertDatabaseCount("playlist_memberships", 4)
	processes.AssertNothingRan()
}

func TestYouTubeManualOrderSurvivesChecksAndResetsOnSourceReplacement(t *testing.T) {
	client := tests.New(t)
	playlist := checkedPlaylist(client)
	a, b, c := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	addMembership(client, playlist, a, 1)
	addMembership(client, playlist, b, 2)
	repeat := client.Create(factories.PlaylistMembership.For(playlist).For(a), func(m *models.PlaylistMembership) { m.Position = 3 })
	addMembership(client, playlist, c, 4)
	order := client.Route("playlists.order.update", &playlist)
	client.Patch(order, moveTrack(repeat, 2)).AssertInertia("Playlists/Show").
		AssertProp("memberships.1.id", repeat.ID).AssertProp("memberships.2.track.id", b.ID)
	client.Refresh(&repeat)
	client.Patch(order, moveTrack(repeat, 4)).AssertInertia("Playlists/Show").AssertProp("memberships.3.id", repeat.ID)
	client.Refresh(&repeat)
	stale := moveTrack(repeat, 1)
	processes := processtest.New(client).PreventStrayProcesses()
	update := playlistResult(t, *playlist.YouTubePlaylistID, video("NewVideo_01", "New first"),
		video(c.YouTubeVideoID, "[Deleted video]"), video(a.YouTubeVideoID, "Updated"),
		video("NewVideo_02", "New second"), video(a.YouTubeVideoID, "Updated"), video(a.YouTubeVideoID, "Updated"))
	processes.Respond("yt-dlp *", processtest.NewSequence(update, update))
	for range 2 {
		client.Post(client.Route("playlists.checks.store", &playlist), nil).AssertInertia("Playlists/Show").
			AssertPropCount("memberships", 6).AssertProp("memberships.0.track.id", a.ID).
			AssertProp("memberships.1.track.id", c.ID).AssertProp("memberships.1.source_unavailable", true).
			AssertProp("memberships.2.track.id", a.ID).AssertProp("memberships.3.track.title", "New first").
			AssertProp("memberships.4.track.title", "New second").AssertProp("memberships.5.track.id", a.ID)
	}
	client.AssertModelExists(&b)
	client.Patch(order, stale).AssertInvalid("order")
	client.Patch(client.Route("playlists.update", &playlist), url.Values{"url": {"https://youtube.com/playlist?list=" + playlistID}}).
		AssertInertia("Playlists/Show").AssertPropCount("memberships", 0)
	client.AssertDatabaseHas("playlists", db.Values{"id": playlist.ID, "manual_order": false})
}
