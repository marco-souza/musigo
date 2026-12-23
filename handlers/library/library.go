package library

import (
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/actions"
	"app/services"
)

func Index(r *web.Request) *web.Response {
	// Snapshot activity first so the final poll always includes the saved track.
	active, failures := services.From(r).MediaOperations.LibraryDownloads()
	tracks, err := actions.LibraryTracks(r)
	if err != nil {
		return web.Fail(err)
	}

	type playlistLink struct {
		TrackID int64  `json:"-"`
		ID      int64  `json:"id"`
		Title   string `json:"title"`
	}
	links, err := db.Table("playlist_memberships").
		Join("playlists", "playlists.id", "=", "playlist_memberships.playlist_id").
		Join("tracks", "tracks.id", "=", "playlist_memberships.track_id").
		WhereNotNull("tracks.downloaded_at").
		Select("track_id", "playlists.id", "playlists.title").Distinct().
		OrderBy("playlists.title").OrderBy("playlists.id").Get[playlistLink](r)
	if err != nil {
		return web.Fail(err)
	}
	byTrack := make(map[int64][]playlistLink)
	for _, link := range links {
		byTrack[link.TrackID] = append(byTrack[link.TrackID], link)
	}

	localPlaylists, err := db.Table("playlists").WhereNull("youtube_playlist_id").Select("id", "title").
		OrderBy("title").OrderBy("id").Get[playlistLink](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Library/Index", inertia.Props{
		"tracks": tracks, "playlistsByTrack": byTrack, "localPlaylists": localPlaylists,
		"mediaBusy": active.Kind != "", "downloadingVideo": active.VideoID, "downloadFailures": failures,
	})
}
