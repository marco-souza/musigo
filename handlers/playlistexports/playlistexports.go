package playlistexports

import (
	"net/http"
	"strconv"
	"strings"
	"unicode"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
)

func Show(r *web.Request) *web.Response {
	playlist, err := model.FromRoute[models.Playlist](r)
	if err != nil {
		return web.Fail(err)
	}

	tracks, err := db.Table("playlist_memberships").
		Join("tracks", "tracks.id", "=", "playlist_memberships.track_id").
		WhereEq("playlist_id", playlist.ID).
		WhereNotNull("tracks.downloaded_at").
		OrderBy("playlist_memberships.position").
		Select("tracks.youtube_video_id", "tracks.downloaded_at").
		Get[models.Track](r)
	if err != nil {
		return web.Fail(err)
	}

	library := services.From(r).Library
	var body strings.Builder
	body.WriteString("#EXTM3U\r\n")
	count := 0
	for _, track := range tracks {
		path := actions.TrackAudioPath(library, &track)
		if !actions.CanExportM3U8Path(path) {
			continue
		}
		body.WriteString(path)
		body.WriteString("\r\n")
		count++
	}
	if count == 0 {
		return web.Text("No tracks can be exported. Local MP3s may be missing or their paths unsupported by rekordbox.").
			WithStatus(http.StatusUnprocessableEntity).WithHeader("Cache-Control", "no-store")
	}

	return web.Attachment(playlistFilename(playlist.Title), strings.NewReader(body.String())).
		WithHeader("Content-Type", "application/vnd.apple.mpegurl").
		WithHeader("Cache-Control", "no-store").
		WithHeader("X-Exported-Track-Count", strconv.Itoa(count))
}

func playlistFilename(title string) string {
	name := strings.Map(func(r rune) rune {
		switch {
		case unicode.IsControl(r):
			return -1
		case strings.ContainsRune(`<>:"/\|?*`, r):
			return '-'
		default:
			return r
		}
	}, title)
	name = strings.TrimFunc(name, func(r rune) bool { return r == '.' || unicode.IsSpace(r) })
	if name == "" {
		name = "playlist"
	}
	return name + ".m3u8"
}
