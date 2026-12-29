package feature_test

import (
	"fmt"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/model"
	"go.laravel.com/processtest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

const playlistID = "PL0123456789abcdefghijklmnopqrstuvwxyz_-"

func TestPlaylistHomeShowsSavedPlaylistsAndTheirLastCheck(t *testing.T) {
	client := tests.New(t)
	client.Get("/").AssertOK().AssertInertia("Playlists/Index").AssertProp("playlists", []models.Playlist{})

	unchecked := client.Create(factories.Playlist)
	checked := client.Create(factories.Playlist, func(playlist *models.Playlist) {
		playlist.LastCheckedAt = new(time.Date(2026, 12, 20, 10, 0, 0, 0, time.UTC))
	})

	client.Get("/").AssertOK().AssertInertia("Playlists/Index").
		AssertPropCount("playlists", 2).
		AssertProp("playlists.0.id", checked.ID).
		AssertProp("playlists.0.title", checked.Title).
		AssertProp("playlists.0.last_checked_at", checked.LastCheckedAt).
		AssertProp("playlists.1.id", unchecked.ID).
		AssertProp("playlists.1.last_checked_at", nil)
}

func TestPlaylistHomeQueuesOnlyLocalAudioInSavedOrder(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	local := client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID = nil })
	youtube := checkedPlaylist(client)
	empty := client.Create(factories.Playlist)
	first, second, missing := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	pending := client.Create(factories.Track)
	writeLocalMP3(t, library, first.YouTubeVideoID, "first track")
	writeLocalMP3(t, library, second.YouTubeVideoID, "second track")
	addMembership(client, local, second, 1)
	addMembership(client, youtube, first, 4)
	addMembership(client, youtube, missing, 2)
	addMembership(client, youtube, first, 1)
	addMembership(client, youtube, pending, 3)
	client.Create(factories.PlaylistMembership.For(youtube).For(second), func(m *models.PlaylistMembership) {
		m.Position = 5
		m.SourceUnavailable = true
	})

	queue := fmt.Sprintf("queues.%d", youtube.ID)
	client.Get("/").AssertInertia("Playlists/Index").
		AssertProp(fmt.Sprintf("queues.%d.0.id", local.ID), second.ID).
		AssertPropMissing(fmt.Sprintf("queues.%d", empty.ID)).
		AssertPropCount(queue, 3).AssertProp(queue+".0.id", first.ID).AssertProp(queue+".0.playable", true).
		AssertProp(queue+".1.id", first.ID).AssertProp(queue+".2.id", second.ID)
	processes.AssertNothingRan()
}

func TestPlaylistCreationLinksOpenTheCorrespondingDialogOnPlaylists(t *testing.T) {
	client := tests.New(t)
	for route, kind := range map[string]string{"playlists.create": "youtube", "playlists.local.create": "local"} {
		client.GetRoute(route).AssertRedirect("/").
			AssertInertia("Playlists/Index").AssertFlash("playlist_form", kind)
	}
	client.Get("/").AssertInertia("Playlists/Index").AssertFlashMissing("playlist_form")
}

func TestPlaylistArtworkUsesFirstCachedCoverInSourceOrder(t *testing.T) {
	client := tests.New(t)
	http := httpclienttest.New(client).PreventStrayRequests()
	library, processes := installDownloadFixtures(t, client)
	if err := os.MkdirAll(library.CoverDirectory, 0o700); err != nil {
		t.Fatal(err)
	}

	coverTrack := func(cached bool) models.Track {
		track := client.Create(factories.Track, func(track *models.Track) {
			track.DownloadedAt = new(time.Date(2026, 12, 20, 10, 0, 0, 0, time.UTC))
		})
		track.ArtworkURL = new(fmt.Sprintf("/tracks/%d/cover", track.ID))
		if err := model.Save(client.Context(), &track); err != nil {
			t.Fatal(err)
		}
		if cached {
			path, err := library.CoverPath(track.YouTubeVideoID)
			if err != nil {
				t.Fatal(err)
			}
			writeJPEG(t, path)
		}
		return track
	}
	later, first, stale := coverTrack(true), coverTrack(true), coverTrack(false)
	uncovered := client.Create(factories.Track)
	playlist := client.Create(factories.Playlist)
	addMembership(client, playlist, later, 4)
	addMembership(client, playlist, first, 3)
	addMembership(client, playlist, stale, 2)
	addMembership(client, playlist, uncovered, 1)

	other := client.Create(factories.Playlist)
	addMembership(client, other, later, 1)
	withoutCover := client.Create(factories.Playlist)
	addMembership(client, withoutCover, stale, 1)
	explicit := client.Create(factories.Playlist, func(playlist *models.Playlist) {
		playlist.ArtworkURL = later.ArtworkURL
	})
	addMembership(client, explicit, first, 1)

	client.Get("/").AssertOK().AssertInertia("Playlists/Index").
		AssertProp("playlists.0.artwork_url", explicit.ArtworkURL).
		AssertProp("playlists.1.artwork_url", nil).
		AssertProp("playlists.2.artwork_url", later.ArtworkURL).
		AssertProp("playlists.3.artwork_url", first.ArtworkURL)
	page := client.GetRoute("playlists.show", &playlist).AssertOK().AssertInertia("Playlists/Show").
		AssertProp("playlist.artwork_url", first.ArtworkURL).
		AssertProp("memberships.2.track.playable", false)
	client.Get(page.Prop[string]("playlist.artwork_url")).AssertOK().AssertHeader("Content-Type", "image/jpeg")
	client.GetRoute("playlists.show", &withoutCover).AssertOK().AssertInertia("Playlists/Show").
		AssertProp("playlist.artwork_url", nil)
	client.GetRoute("playlists.show", &explicit).AssertOK().AssertInertia("Playlists/Show").
		AssertProp("playlist.artwork_url", explicit.ArtworkURL)

	client.AssertDatabaseHas("playlists", db.Values{"id": playlist.ID, "artwork_url": nil})
	http.AssertNothingSent()
	processes.AssertNothingRan()
}

func TestAddPlaylistRejectsInvalidURLsAndKeepsInlineErrorAndInput(t *testing.T) {
	client := tests.New(t)
	http := httpclienttest.New(client)
	processes := processtest.New(client)

	invalid := map[string]string{
		"scheme":          "ftp://www.youtube.com/playlist?list=" + playlistID,
		"missing scheme":  "//www.youtube.com/playlist?list=" + playlistID,
		"foreign host":    "https://youtube.com.example.org/playlist?list=" + playlistID,
		"credentials":     "https://example.org@youtube.com/playlist?list=" + playlistID,
		"port":            "https://youtube.com:8080/playlist?list=" + playlistID,
		"path":            "https://youtube.com/shorts/1?list=" + playlistID,
		"missing list":    "https://www.youtube.com/watch?v=abcdefghijk",
		"blank list":      "https://www.youtube.com/playlist?list=",
		"short list":      "https://www.youtube.com/playlist?list=PL123",
		"long list":       "https://www.youtube.com/playlist?list=" + strings.Repeat("A", 101),
		"invalid list":    "https://www.youtube.com/playlist?list=" + playlistID + "%2Fmore",
		"malformed query": "https://www.youtube.com/playlist?list=" + playlistID + "&bad=%XX",
		"ambiguous list":  "https://www.youtube.com/playlist?list=" + playlistID + "&list=PLzyxwvutsrqponmlkjihgfedcba",
	}
	for name, rawURL := range invalid {
		t.Run(name, func(t *testing.T) {
			client.From("/").Post("/playlists", url.Values{"url": {rawURL}}).
				AssertRedirectBackWithErrors("url").
				AssertSessionHasInput("url", rawURL).
				AssertInertia("Playlists/Index").
				AssertProp("errors.url", "Enter a valid YouTube playlist URL.")
		})
	}

	client.From("/").Post("/playlists", url.Values{"url": {""}}).
		AssertRedirectBackWithErrors("url").
		AssertInertia("Playlists/Index").
		AssertProp("errors.url", "Enter a YouTube playlist URL.")
	client.AssertDatabaseEmpty("playlists")
	http.AssertNothingSent()
	processes.AssertNothingRan()
}

func TestAddingEquivalentURLsSavesOneUncheckedPlaylistWithoutFetching(t *testing.T) {
	client := tests.New(t)
	http := httpclienttest.New(client)
	processes := processtest.New(client)

	page := client.Post("/playlists", url.Values{"url": {"https://www.youtube.com/playlist?list=" + playlistID + "&si=share"}}).
		AssertRedirect("/").AssertInertia("Playlists/Index").
		AssertFlash("playlist_notice", "YouTube playlist added.").
		AssertPropCount("playlists", 1).
		AssertProp("playlists.0.youtube_playlist_id", playlistID).
		AssertProp("playlists.0.title", "YouTube playlist · "+playlistID).
		AssertProp("playlists.0.artwork_url", nil).
		AssertProp("playlists.0.last_checked_at", nil).
		AssertProp("playlists.0.track_count", 0)
	id := page.Prop[int64]("playlists.0.id")

	for _, equivalent := range []string{
		"https://m.youtube.com/watch?v=abcdefghijk&list=" + playlistID + "&index=2",
		"http://YOUTUBE.COM/playlist?list=" + strings.Replace(playlistID, "_", "%5F", 1) + "#share",
	} {
		client.Post("/playlists", url.Values{"url": {equivalent}}).
			AssertRedirect("/").AssertInertia("Playlists/Index").
			AssertFlash("playlist_notice", "That YouTube playlist is already saved.").AssertProp("playlists.0.id", id)
	}

	client.AssertDatabaseCount("playlists", 1)
	client.AssertDatabaseHas("playlists", db.Values{"youtube_playlist_id": playlistID, "last_checked_at": nil})
	if err := model.Create(client.Context(), &models.Playlist{YouTubePlaylistID: new(playlistID), Title: "Duplicate"}); !db.IsUniqueViolation(err) {
		t.Fatalf("expected SQLite to reject duplicate playlist ID: %v", err)
	}

	client.Get("/").AssertInertia("Playlists/Index").AssertProp("playlists.0.id", id)
	client.Get("/playlists/not-an-id").AssertNotFound()
	http.AssertNothingSent()
	processes.AssertNothingRan()
}

func TestLibraryListsDistinctCurrentPlaylistsPerDownload(t *testing.T) {
	client := tests.New(t)
	installDownloadFixtures(t, client)
	alpha := client.Create(factories.Playlist, func(p *models.Playlist) { p.Title = "Alpha" })
	beta := client.Create(factories.Playlist, func(p *models.Playlist) { p.Title = "Beta" })
	shared, single, detached := downloadedTrack(client), downloadedTrack(client), downloadedTrack(client)
	pending := client.Create(factories.Track)
	addMembership(client, beta, shared, 1)
	addMembership(client, alpha, shared, 1)
	addMembership(client, alpha, shared, 2)
	addMembership(client, beta, single, 2)
	addMembership(client, beta, pending, 3)

	links := func(track models.Track) string { return fmt.Sprintf("playlistsByTrack.%d", track.ID) }
	client.Get("/library").AssertInertia("Library/Index").AssertPropCount("tracks", 3).
		AssertPropCount(links(shared), 2).AssertProp(links(shared)+".0.title", "Alpha").
		AssertProp(links(shared)+".0.id", alpha.ID).AssertProp(links(shared)+".1.id", beta.ID).
		AssertPropCount(links(single), 1).AssertProp(links(single)+".0.title", "Beta").
		AssertPropMissing(links(detached)).AssertPropMissing(links(pending))
}

func TestPlaylistOrderAndTheIndependentLocalLibrary(t *testing.T) {
	client := tests.New(t)
	http := httpclienttest.New(client)
	library, processes := installDownloadFixtures(t, client)
	client.GetRoute("library.index").AssertOK().AssertInertia("Library/Index").AssertProp("tracks", []models.Track{})

	playlist := client.Create(factories.Playlist)
	otherPlaylist := client.Create(factories.Playlist)
	downloaded := client.Create(factories.Track, func(track *models.Track) {
		track.DownloadedAt = new(time.Date(2026, 12, 20, 10, 0, 0, 0, time.UTC))
	})
	writeLocalMP3(t, library, downloaded.YouTubeVideoID, "local audio fixture")
	downloaded.Playable = true
	pending := client.Create(factories.Track)
	memberships := factories.PlaylistMembership.For(playlist).For(downloaded)
	later := client.Create(memberships, func(entry *models.PlaylistMembership) { entry.Position = 5 })
	first := client.Create(memberships.For(pending))
	repeated := client.Create(memberships, func(entry *models.PlaylistMembership) { entry.Position = 7 })
	shared := client.Create(memberships.For(otherPlaylist))

	client.GetRoute("playlists.show", &playlist).AssertOK().AssertInertia("Playlists/Show").
		AssertPropCount("memberships", 3).
		AssertProp("memberships.0.id", first.ID).
		AssertProp("memberships.0.position", first.Position).
		AssertProp("memberships.0.track.id", pending.ID).
		AssertProp("memberships.0.track.downloaded_at", nil).
		AssertProp("memberships.1.id", later.ID).
		AssertProp("memberships.1.position", later.Position).
		AssertProp("memberships.1.track.id", downloaded.ID).
		AssertProp("memberships.1.track.downloaded_at", downloaded.DownloadedAt).
		AssertProp("memberships.2.id", repeated.ID).
		AssertProp("memberships.2.track.id", downloaded.ID)
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertProp("tracks", []models.Track{downloaded})

	for _, membership := range []models.PlaylistMembership{later, repeated} {
		if err := model.Delete(client.Context(), &membership); err != nil {
			t.Fatal(err)
		}
	}
	client.GetRoute("playlists.show", &playlist).AssertInertia("Playlists/Show").AssertPropCount("memberships", 1)
	client.GetRoute("playlists.show", &otherPlaylist).AssertInertia("Playlists/Show").AssertProp("memberships.0.track.id", downloaded.ID)

	if err := model.Delete(client.Context(), &shared); err != nil {
		t.Fatal(err)
	}
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertProp("tracks", []models.Track{downloaded})
	if err := model.Create(client.Context(), &models.Track{YouTubeVideoID: downloaded.YouTubeVideoID, Title: "Duplicate"}); !db.IsUniqueViolation(err) {
		t.Fatalf("expected SQLite to reject duplicate video ID: %v", err)
	}
	http.AssertNothingSent()
	processes.AssertNothingRan()
}
