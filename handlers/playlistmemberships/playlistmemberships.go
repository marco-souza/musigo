package playlistmemberships

import (
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
	"app/support/media"
)

type AddTrack struct {
	PlaylistID       int64 `json:"playlist_id"`
	ReturnToPlaylist bool  `json:"return_to_playlist"`
}

func (f *AddTrack) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.PlaylistID, rule.Required, rule.Min(1)))
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[AddTrack]()
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, form.PlaylistID, "playlist_id", func(playlist models.Playlist, track models.Track) *web.Response {
		if actions.TrackAudioPath(services.From(r).Library, &track) == "" {
			return web.Invalid("playlist_id", "Only playable library tracks can be added.")
		}
		// Append without rewriting positions. YouTube playlists may still have repeated tracks.
		if _, err := db.Exec(r, `insert into playlist_memberships (playlist_id, track_id, position)
			select ?, ?, (select coalesce(max(position), 0) + 1 from playlist_memberships where playlist_id = ?)
			where not exists (select 1 from playlist_memberships where playlist_id = ? and track_id = ?)`,
			playlist.ID, track.ID, playlist.ID, playlist.ID, track.ID); err != nil {
			return web.Fail(err)
		}
		if form.ReturnToPlaylist {
			return web.RedirectRoute("playlists.show", &playlist)
		}
		return web.RedirectRoute("library.index")
	})
}

func Destroy(r *web.Request) *web.Response {
	id, err := r.PathInt("playlist")
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, id, "membership", func(playlist models.Playlist, track models.Track) *web.Response {
		if _, err := db.Table("playlist_memberships").WhereEq("playlist_id", playlist.ID).WhereEq("track_id", track.ID).Delete(r); err != nil {
			return web.Fail(err)
		}
		return web.RedirectRoute("playlists.show", &playlist)
	})
}

func manage(r *web.Request, id int64, field string, apply func(models.Playlist, models.Track) *web.Response) *web.Response {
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
	track, err := model.FromRoute[models.Track](r)
	if err != nil {
		return web.Fail(err)
	}
	return apply(playlist, track)
}
