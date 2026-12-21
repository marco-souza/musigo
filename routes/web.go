package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/downloads"
	"app/handlers/library"
	"app/handlers/playlistchecks"
	"app/handlers/playlists"
	"app/handlers/trackaudio"
	"app/handlers/trackcovers"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", playlists.Index).Name("playlists.index")
	route.Get("/playlists/create", playlists.Create).Name("playlists.create")
	route.Post("/playlists", playlists.Store).Name("playlists.store")
	route.Get("/playlists/{playlist}", playlists.Show).Name("playlists.show")
	route.Patch("/playlists/{playlist}", playlists.Update).Name("playlists.update")
	route.Delete("/playlists/{playlist}", playlists.Destroy).Name("playlists.destroy")
	route.Post("/playlists/{playlist}/checks", playlistchecks.Store).Name("playlists.checks.store")
	route.Post("/playlists/{playlist}/downloads", downloads.Store).Name("playlists.downloads.store")
	route.Post("/playlists/{playlist}/tracks/{track}/retries", downloads.Retry).Name("playlists.tracks.retries.store")
	route.Get("/tracks/{track}/cover", trackcovers.Show).Name("tracks.cover.show")
	route.Get("/tracks/{track}/audio", trackaudio.Show).Name("tracks.audio.show")
	route.Get("/library", library.Index).Name("library.index")

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
