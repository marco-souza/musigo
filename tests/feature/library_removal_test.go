package feature_test

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/process"
	"go.laravel.com/processtest"

	"app/database/factories"
	"app/models"
	"app/services"
	"app/support/media"
	"app/tests"
)

func TestLibraryRemovalRequiresFreshConfirmationAndMakesTrackSyncableAgain(t *testing.T) {
	client := tests.New(t)
	library, processes := installDownloadFixtures(t, client)
	track, unrelated := downloadedTrack(client), downloadedTrack(client)
	path := writeLocalMP3(t, library, track.YouTubeVideoID, "first version")
	unrelatedPath := writeLocalMP3(t, library, unrelated.YouTubeVideoID, "unrelated")
	youtube := checkedPlaylist(client)
	newLocal := func(title string) models.Playlist {
		return client.Create(factories.Playlist, func(p *models.Playlist) { p.YouTubePlaylistID, p.Title = nil, title })
	}
	one, two := newLocal("One"), newLocal("Two")
	addMembership(client, youtube, unrelated, 1)
	addMembership(client, youtube, track, 2)
	addMembership(client, youtube, track, 3)
	addMembership(client, one, track, 1)
	addMembership(client, two, unrelated, 1)

	route := client.Route("library.removal.destroy", &track)
	preview := func() map[string]string {
		response := client.GetJSON(route).AssertOK().AssertHeader("Cache-Control", "no-store").AssertJSONMissingPath("file")
		return map[string]string{"confirmation": response.JSON[struct {
			Confirmation string `json:"confirmation"`
		}]().Confirmation}
	}

	svc := services.From(client.Context())
	bin := filepath.Join(t.TempDir(), "removed.mp3")
	calls := 0
	svc.Trash = func(file string) error {
		calls++
		if file != path || svc.MediaOperations.Active().Kind != media.Manage {
			t.Fatal("unexpected file or missing media lock")
		}
		if calls == 1 {
			return errors.New("Trash unavailable")
		}
		return os.Rename(file, bin)
	}

	client.DeleteJSON(route).AssertInvalid("confirmation")
	stale := preview()
	writeFixture(t, path, "updated second version")
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", "changed")
	stale = preview()
	addMembership(client, two, track, 2)
	client.DeleteJSON(route, stale).AssertInvalidMessage("confirmation", "changed")
	assertFixture(t, path, "updated second version")
	client.GetJSON(route).AssertJSONPath("local_playlists.0", one.Title).AssertJSONPath("local_playlists.1", two.Title)

	confirmation := preview()
	for _, kind := range []media.OperationKind{media.Check, media.Download} {
		release, _ := svc.MediaOperations.TryStart(media.Operation{Kind: kind})
		client.DeleteJSON(route, confirmation).AssertInvalidMessage("confirmation", "Wait")
		release()
	}
	if calls != 0 {
		t.Fatalf("stale or busy removal called Trash %d times", calls)
	}
	client.DeleteJSON(route, confirmation).AssertInvalidMessage("confirmation", "Could not move")
	client.AssertDatabaseCount("playlist_memberships", 6)
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertPropCount("tracks", 2)
	assertFixture(t, path, "updated second version")
	client.DeleteJSON(route, confirmation).AssertRedirectToRoute("library.index")
	if calls != 2 {
		t.Fatalf("expected one failed and one successful Trash call, got %d", calls)
	}
	assertFixture(t, bin, "updated second version")
	assertFixture(t, unrelatedPath, "unrelated")
	client.AssertDatabaseCount("playlist_memberships", 4)
	client.GetRoute("library.index").AssertInertia("Library/Index").AssertPropCount("tracks", 1).AssertProp("tracks.0.id", unrelated.ID)
	client.GetRoute("playlists.show", &youtube).AssertInertia("Playlists/Show").AssertPropCount("memberships", 3).
		AssertProp("memberships.1.track.id", track.ID).AssertProp("memberships.1.track.downloaded_at", nil).
		AssertProp("memberships.2.track.id", track.ID).AssertProp("sync.pending_count", 1).AssertProp("sync.can_sync", true)
	processes.AssertNothingRan()
	processes.Respond("yt-dlp * --extract-audio *", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		writeFixture(t, filepath.Join(cmd.Dir, "audio.mp3"), "restored via sync")
		return processtest.Result{}
	})).Respond("yt-dlp * --write-thumbnail *", processtest.Result{ExitCode: 1})
	client.Post(client.Route("playlists.downloads.store", &youtube), nil).AssertInertia("Playlists/Show").
		AssertProp("sync.up_to_date", true).AssertProp("memberships.1.track.playable", true)
	assertFixture(t, path, "restored via sync")
	for _, playlist := range []models.Playlist{one, two} {
		client.AssertDatabaseMissing("playlist_memberships", db.Values{"playlist_id": playlist.ID, "track_id": track.ID})
	}
}

func TestLibraryRemovalRejectsUnsafeFiles(t *testing.T) {
	client := tests.New(t)
	library, _ := installDownloadFixtures(t, client)
	track := downloadedTrack(client)
	path := writeLocalMP3(t, library, track.YouTubeVideoID, "audio")
	route := client.Route("library.removal.destroy", &track)
	confirmation := client.GetJSON(route).AssertOK().JSON[map[string]any]()["confirmation"]
	if err := os.Rename(path, path+".original"); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(path, 0o700); err != nil {
		t.Fatal(err)
	}
	services.From(client.Context()).Trash = func(string) error { t.Fatal("unsafe path reached Trash"); return nil }
	client.DeleteJSON(route, map[string]any{"confirmation": confirmation}).AssertInvalidMessage("confirmation", "Cannot safely")
	client.GetJSON(route).AssertOK().AssertJSONPath("confirmation", "")
	client.AssertModelExists(&track)
}
