package downloads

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
	playlist, err := model.FromRoute[models.Playlist](r)
	if err != nil {
		return web.Fail(err)
	}
	if playlist.IsLocal() {
		return web.Abort(http.StatusNotFound)
	}
	ids, err := actions.PendingDownloads(r, playlist)
	if err != nil {
		return web.Fail(err)
	}
	if len(ids) == 0 {
		inertia.Flash(r, "media_notice", "There are no new tracks to sync. Check for updates first.")
		return web.RedirectRoute("playlists.show", &playlist)
	}
	return start(r, playlist, ids, false)
}

func Retry(r *web.Request) *web.Response {
	playlist, err := model.FromRoute[models.Playlist](r)
	if err != nil {
		return web.Fail(err)
	}
	if playlist.IsLocal() {
		return web.Abort(http.StatusNotFound)
	}
	trackID, err := r.PathInt("track")
	if err != nil {
		return web.Fail(err)
	}
	entry, err := actions.DownloadMembership(r, playlist.ID, trackID)
	if err != nil {
		return web.Fail(err)
	}
	if playlist.LastCheckedAt == nil || !entry.RetryableDownload() {
		inertia.Flash(r, "media_notice", "This track is not eligible for retry.")
		return web.RedirectRoute("playlists.show", &playlist)
	}
	return start(r, playlist, []int64{trackID}, true)
}

func start(r *web.Request, playlist models.Playlist, ids []int64, retry bool) *web.Response {
	operation := media.Operation{Kind: media.Download, PlaylistID: playlist.ID, Total: len(ids)}
	release, started := services.From(r).MediaOperations.TryStart(operation)
	if started {
		r.Background(func(ctx context.Context) error {
			defer release()
			return actions.DownloadTracks(ctx, playlist.ID, ids, retry)
		})
	} else {
		inertia.Flash(r, "media_notice", "A media operation is already running. Try again when it finishes.")
	}
	return web.RedirectRoute("playlists.show", &playlist)
}
