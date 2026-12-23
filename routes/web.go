package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/downloads"
	"app/handlers/library"
	"app/handlers/libraryremovals"
	"app/handlers/playlistchecks"
	"app/handlers/playlistmemberships"
	"app/handlers/playlists"
	"app/handlers/search"
	"app/handlers/trackaudio"
	"app/handlers/trackcovers"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", playlists.Index).Name("playlists.index")
	route.Get("/search", search.Index).Name("search.index")
	route.Get("/playlists/create", playlists.Create).Name("playlists.create")
	route.Post("/playlists", playlists.Store).Name("playlists.store")
	route.Get("/playlists/local/create", playlists.CreateLocal).Name("playlists.local.create")
	route.Post("/playlists/local", playlists.StoreLocal).Name("playlists.local.store")
	route.Get("/playlists/{playlist}", playlists.Show).Name("playlists.show")
	route.Patch("/playlists/{playlist}", playlists.Update).Name("playlists.update")
	route.Patch("/playlists/{playlist}/order", playlists.UpdateOrder).Name("playlists.order.update")
	route.Delete("/playlists/{playlist}", playlists.Destroy).Name("playlists.destroy")
	route.Post("/playlists/{playlist}/checks", playlistchecks.Store).Name("playlists.checks.store")
	route.Post("/playlists/{playlist}/downloads", downloads.Store).Name("playlists.downloads.store")
	route.Post("/playlists/{playlist}/tracks/{track}/retries", downloads.Retry).Name("playlists.tracks.retries.store")
	route.Post("/playlists/{playlist}/tracks", playlistmemberships.StoreBatch).Name("playlists.tracks.store")
	route.Delete("/playlists/{playlist}/tracks/{track}", playlistmemberships.Destroy).Name("playlists.tracks.destroy")
	route.Get("/tracks/{track}/cover", trackcovers.Show).Name("tracks.cover.show")
	route.Get("/tracks/{track}/audio", trackaudio.Show).Name("tracks.audio.show")
	route.Get("/library", library.Index).Name("library.index")
	route.Post("/library", library.Store).Name("library.store")
	route.Get("/library/{track}/playlists", playlistmemberships.Index).Name("library.playlists.index")
	route.Post("/library/{track}/playlists", playlistmemberships.Store).Name("library.playlists.store")
	route.Post("/library/{track}/playlists/local", playlistmemberships.StoreLocal).Name("library.playlists.local.store")
	route.Get("/library/{track}/removal", libraryremovals.Show).Name("library.removal.show")
	route.Delete("/library/{track}/removal", libraryremovals.Destroy).Name("library.removal.destroy")

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
