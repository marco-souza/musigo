package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/date"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestSearchRanksAllSavedMatchesAndChoosesOneDestinationPerTrack(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	mix := client.Create(factories.Playlist, func(p *models.Playlist) { p.Title = "Mix" })
	road := client.Create(factories.Playlist, func(p *models.Playlist) {
		p.Title, p.YouTubePlaylistID = "Road trip", nil
	})
	other := client.Create(factories.Playlist, func(p *models.Playlist) { p.Title = "Another" })
	local := func(title string) models.Track {
		return client.Create(factories.Track, func(track *models.Track) {
			track.Title, track.DownloadedAt = title, new(date.Now(client.Context()))
		})
	}
	mi, midnight := local("Mi"), local("Midnight")
	writeLocalMP3(t, library, midnight.YouTubeVideoID, "playable")
	mist := client.Create(factories.Track, func(track *models.Track) { track.Title = "Mist" })
	client.Create(factories.Track, func(track *models.Track) { track.Title = "Missing orphan" })
	addMembership(client, mix, midnight, 1)
	addMembership(client, mix, midnight, 2)
	addMembership(client, road, midnight, 1)
	addMembership(client, other, mist, 1)
	addMembership(client, mix, mist, 3)

	client.GetJSON("/search?q=mi&page=playlists").AssertOK().AssertJSONCount("", 4).
		AssertJSONPath("0.playable", false).AssertJSONPath("1.playable", false).
		AssertJSONPath("2.playable", true).AssertJSONPath("3.playable", false).
		AssertJSONPath("0.title", "Mix").AssertJSONPath("0.kind", "playlist").
		AssertJSONPath("0.destination", "YouTube playlist").AssertJSONPath("0.playlist_id", mix.ID).
		AssertJSONPath("1.id", mi.ID).AssertJSONPath("2.title", "Midnight").
		AssertJSONPath("2.destination", "Local library").AssertJSONPath("3.title", "Mist").
		AssertJSONPath("3.playlist_id", mix.ID).AssertJSONPath("3.destination", "Mix")
	client.GetJSON("/search?q=mi&page=library").AssertOK().AssertJSONCount("", 4).
		AssertJSONPath("0.title", "Mi").AssertJSONPath("1.title", "Midnight")
	client.GetJSON(fmt.Sprintf("/search?q=mi&playlist_id=%d", road.ID)).AssertOK().AssertJSONCount("", 4).
		AssertJSONPath("0.id", midnight.ID).AssertJSONPath("0.kind", "track").
		AssertJSONPath("0.destination", "Road trip").AssertJSONPath("0.playlist_id", road.ID).
		AssertJSONPath("1.title", "Mi")
	client.GetJSON(fmt.Sprintf("/search?q=mi&playlist_id=%d", other.ID)).AssertOK().
		AssertJSONPath("0.id", mist.ID).AssertJSONPath("0.playlist_id", other.ID)
	client.GetJSON(fmt.Sprintf("/search?q=mi&playlist_id=%d", mix.ID)).AssertOK().
		AssertJSONPath("2.title", "Mix").AssertJSONPath("3.title", "Mi")
	client.GetJSON("/search?q=road").AssertOK().AssertJSONPath("0.destination", "Local playlist")
	processes.AssertNothingRan()
}

func TestSearchMatchesLiteralUnicodeTitlesAndBreaksTiesByTypeAndID(t *testing.T) {
	client := tests.New(t)
	for _, term := range []string{"", "m", " 東_!% ", "9"} {
		client.GetJSON("/search?q=" + url.QueryEscape(term)).AssertInvalid("q")
	}
	client.GetJSON("/search?q=u2").AssertOK().AssertJSONCount("", 0)
	playlist := client.Create(factories.Playlist, func(p *models.Playlist) { p.Title = "Été" })
	var ids []int64
	for i, title := range []string{"An été", "Été%_.*東京 U2", "Été", "Été"} {
		track := client.Create(factories.Track, func(track *models.Track) { track.Title = title })
		addMembership(client, playlist, track, int64(i+1))
		ids = append(ids, track.ID)
	}
	client.GetJSON("/search?q="+url.QueryEscape("  éTÉ  ")).AssertOK().AssertJSONCount("", 5).
		AssertJSONPath("0.kind", "playlist").AssertJSONPath("1.id", ids[2]).AssertJSONPath("2.id", ids[3]).
		AssertJSONPath("3.title", "Été%_.*東京 U2").AssertJSONPath("4.title", "An été")
	for _, term := range []string{"été%", "été%_.*", "東京", "U2"} {
		client.GetJSON("/search?q="+url.QueryEscape(term)).AssertOK().AssertJSONCount("", 1).
			AssertJSONPath("0.title", "Été%_.*東京 U2")
	}
}
