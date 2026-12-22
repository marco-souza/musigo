package playlistchecks

import (
	"context"
	"net/http"

	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
	"app/support/media"
)

func Store(r *web.Request) *web.Response {
	id, err := r.PathInt("playlist")
	if err != nil {
		return web.Fail(err)
	}

	operations := services.From(r).MediaOperations
	release, started := operations.TryStart(media.Operation{Kind: media.Check, PlaylistID: id})
	if !started {
		inertia.Flash(r, "media_notice", "A media operation is already running. Try again when it finishes.")
		return web.RedirectRoute("playlists.show", id)
	}
	// Read the source under the lock so a replacement cannot race a queued check.
	playlist, err := model.FromRoute[models.Playlist](r)
	if err != nil {
		release()
		return web.Fail(err)
	}
	if playlist.IsLocal() {
		release()
		return web.Abort(http.StatusNotFound)
	}
	r.Background(func(ctx context.Context) error {
		defer release()
		return actions.CheckPlaylist(ctx, playlist)
	})
	return web.RedirectRoute("playlists.show", &playlist)
}
