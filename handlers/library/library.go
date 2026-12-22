package library

import (
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
)

func Index(r *web.Request) *web.Response {
	tracks, err := model.Query[models.Track]().
		WhereNotNull("downloaded_at").
		OrderByDesc("downloaded_at").
		OrderByDesc("id").
		Get(r)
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

	library := services.From(r).Library
	for i := range tracks {
		tracks[i].Playable = actions.TrackAudioPath(library, &tracks[i]) != ""
	}
	return inertia.Render("Library/Index", inertia.Props{
		"tracks": tracks, "playlistsByTrack": byTrack, "localPlaylists": localPlaylists,
	})
}
