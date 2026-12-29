package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/playlistexports"
)

func FileExports(route *routing.Router, _ *config.Config) {
	// A read-only export must not write a database-backed web session.
	route.Get("/playlists/{playlist}/exports/rekordbox", playlistexports.Show).Name("playlists.exports.rekordbox.show")
}
