package playlists

import (
	"context"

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

func Update(r *web.Request) *web.Response {
	id, failure := sourceID(r)
	if failure != nil {
		return failure
	}
	return manage(r, "url", func(playlist models.Playlist) *web.Response {
		if id == playlist.YouTubePlaylistID {
			return web.RedirectRoute("playlists.show", &playlist)
		}
		err := db.Transaction(r, func(ctx context.Context) error {
			if err := model.Update(ctx, &playlist, db.Values{
				"youtube_playlist_id": id, "title": "YouTube playlist · " + id,
				"last_checked_at": nil, "check_error": nil, "artwork_url": nil,
			}); err != nil {
				return err
			}
			_, err := db.Table("playlist_memberships").WhereEq("playlist_id", playlist.ID).Delete(ctx)
			return err
		})
		if db.IsUniqueViolation(err) {
			return web.Invalid("url", "Another saved playlist already uses this source.")
		}
		if err != nil {
			return web.Fail(err)
		}
		return web.RedirectRoute("playlists.show", &playlist)
	})
}

type ConfirmDeletion struct {
	Confirmation string `json:"confirmation"`
}

func (f *ConfirmDeletion) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Confirmation, rule.Required, rule.Max(64)))
}

func Destroy(r *web.Request) *web.Response {
	form, err := r.Validate[ConfirmDeletion]()
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, "confirmation", func(playlist models.Playlist) *web.Response {
		if message := actions.DeletePlaylist(r, playlist, form.Confirmation); message != "" {
			return web.Invalid("confirmation", message)
		}
		return web.RedirectRoute("playlists.index")
	})
}

func manage(r *web.Request, field string, apply func(models.Playlist) *web.Response) *web.Response {
	id, err := r.PathInt("playlist")
	if err != nil {
		return web.Fail(err)
	}
	release, started := services.From(r).MediaOperations.TryStart(media.Operation{Kind: media.Manage, PlaylistID: id})
	if !started {
		return web.Invalid(field, "Wait for the current media operation to finish and try again.")
	}
	defer release()
	playlist, err := model.FromRoute[models.Playlist](r)
	if err != nil {
		return web.Fail(err)
	}
	return apply(playlist)
}
