package playlistmemberships

import (
	"context"
	"errors"
	"fmt"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/playlists"
	"app/models"
	"app/services"
	"app/support/media"
)

func Index(r *web.Request) *web.Response {
	track, err := model.FromRoute[models.Track](r)
	if err != nil {
		return web.Fail(err)
	}
	return playlists.LocalDestinations(r, track.ID)
}

type AddTrack struct {
	PlaylistID int64 `json:"playlist_id"`
}

func (f *AddTrack) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.PlaylistID, rule.Required, rule.Min(1)))
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[AddTrack]()
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, form.PlaylistID, "playlist_id", func(playlist models.Playlist) *web.Response {
		id, err := r.PathInt("track")
		if err != nil {
			return web.Fail(err)
		}
		if err := appendTrack(r, playlist.ID, id); err != nil {
			return saveError("playlist_id", err)
		}
		if r.ExpectsJSON() {
			return playlists.LocalDestinations(r, id)
		}
		return web.RedirectRoute("library.index")
	})
}

func StoreLocal(r *web.Request) *web.Response {
	form, err := r.Validate[playlists.LocalPlaylistName]()
	if err != nil {
		return web.Fail(err)
	}
	id, err := r.PathInt("track")
	if err != nil {
		return web.Fail(err)
	}
	release, started := services.From(r).MediaOperations.TryStart(media.Operation{Kind: media.Manage})
	if !started {
		return web.Invalid("title", "Wait for the current media operation to finish and try again.")
	}
	defer release()
	err = db.Transaction(r, func(ctx context.Context) error {
		playlist := models.Playlist{Title: form.Title}
		if err := model.Create(ctx, &playlist); err != nil {
			return err
		}
		return appendTrack(ctx, playlist.ID, id)
	})
	if err != nil {
		return saveError("title", err)
	}
	return playlists.LocalDestinations(r, id)
}

func saveError(field string, err error) *web.Response {
	var unavailable *unavailableTrack
	if errors.As(err, &unavailable) {
		return web.Invalid(field, unavailable.Error())
	}
	return web.Fail(err)
}

type AddTracks struct {
	TrackIDs []int64 `json:"track_ids"`
}

func (f *AddTracks) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.TrackIDs,
		rule.Message(rule.Required, "Select at least one track."), rule.Each(rule.Min(1)),
	))
}

func StoreBatch(r *web.Request) *web.Response {
	form, err := r.Validate[AddTracks]()
	if err != nil {
		return web.Fail(err)
	}
	id, err := r.PathInt("playlist")
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, id, "track_ids", func(playlist models.Playlist) *web.Response {
		if err := appendTracks(r, playlist.ID, form.TrackIDs); err != nil {
			var unavailable *unavailableTrack
			if errors.As(err, &unavailable) {
				return web.Invalid("track_ids", unavailable.Error())
			}
			r.Report(fmt.Errorf("add tracks to playlist %d: %w", playlist.ID, err))
			return web.Invalid("track_ids", "Could not add tracks. Try again.")
		}
		return web.RedirectRoute("playlists.show", &playlist)
	})
}

type unavailableTrack struct{ title string }

func (e *unavailableTrack) Error() string {
	if e.title == "" {
		return "A selected track is no longer in the Library. Review the selection and try again."
	}
	return fmt.Sprintf("%q is no longer playable. Review the selection and try again.", e.title)
}

func appendTracks(ctx context.Context, playlistID int64, trackIDs []int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		members, err := db.Select[int64](ctx, "select track_id from playlist_memberships where playlist_id = ?", playlistID)
		if err != nil {
			return err
		}
		seen := make(map[int64]bool, len(members))
		for _, id := range members {
			seen[id] = true
		}
		for _, id := range trackIDs {
			if seen[id] {
				continue
			}
			if err := appendTrack(ctx, playlistID, id); err != nil {
				return err
			}
			seen[id] = true
		}
		return nil
	})
}

func appendTrack(ctx context.Context, playlistID, trackID int64) error {
	track, err := model.Find[models.Track](ctx, trackID)
	if err != nil {
		if db.IsNotFound(err) {
			return &unavailableTrack{}
		}
		return err
	}
	if actions.TrackAudioPath(services.From(ctx).Library, &track) == "" {
		return &unavailableTrack{title: track.Title}
	}
	_, err = db.Exec(ctx, `insert into playlist_memberships (playlist_id, track_id, position)
		select ?, ?, (select coalesce(max(position), 0) + 1 from playlist_memberships where playlist_id = ?)
		where not exists (select 1 from playlist_memberships where playlist_id = ? and track_id = ?)`,
		playlistID, trackID, playlistID, playlistID, trackID)
	return err
}

func Destroy(r *web.Request) *web.Response {
	id, err := r.PathInt("playlist")
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, id, "membership", func(playlist models.Playlist) *web.Response {
		track, err := model.FromRoute[models.Track](r)
		if err != nil {
			return web.Fail(err)
		}
		if _, err := db.Table("playlist_memberships").WhereEq("playlist_id", playlist.ID).WhereEq("track_id", track.ID).Delete(r); err != nil {
			return web.Fail(err)
		}
		return web.RedirectRoute("playlists.show", &playlist)
	})
}

func manage(r *web.Request, id int64, field string, apply func(models.Playlist) *web.Response) *web.Response {
	release, started := services.From(r).MediaOperations.TryStart(media.Operation{Kind: media.Manage, PlaylistID: id})
	if !started {
		return web.Invalid(field, "Wait for the current media operation to finish and try again.")
	}
	defer release()
	playlist, err := model.Find[models.Playlist](r, id)
	if err != nil {
		return web.Fail(err)
	}
	if !playlist.IsLocal() {
		return web.Abort(http.StatusNotFound)
	}
	return apply(playlist)
}
