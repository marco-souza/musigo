package trackcovers

import (
	"net/http"

	"go.laravel.com/model"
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
	path := actions.TrackCoverPath(services.From(r).Library, &track)
	if path == "" {
		return web.Abort(http.StatusNotFound)
	}
	return web.File(path).WithHeader("Content-Type", "image/jpeg").WithHeader("X-Content-Type-Options", "nosniff")
}
