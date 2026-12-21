package trackaudio

import (
	"net/http"
	"path/filepath"

	"go.laravel.com/config"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
)

func Show(r *web.Request) *web.Response {
	track, err := model.FromRoute[models.Track](r)
	if err != nil {
		return web.Fail(err)
	}
	path := actions.TrackAudioPath(services.From(r).Library, &track)
	if path == "" {
		return web.Abort(http.StatusNotFound)
	}

	// The local disk confines the open to Music even if a symlink appears after the file check.
	disk, err := storage.Build(r, config.LocalDisk{Root: filepath.Dir(filepath.Dir(path))})
	if err != nil {
		return web.Fail(err)
	}
	return web.DiskFile(disk, "Musigo/"+filepath.Base(path)).
		WithHeader("Content-Type", "audio/mpeg").
		WithHeader("Cache-Control", "private, no-cache").
		WithHeader("Cross-Origin-Resource-Policy", "same-origin")
}
