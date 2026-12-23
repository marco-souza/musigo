package search

import (
	"cmp"
	"regexp"
	"slices"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/services"
)

type query struct {
	Q          string `json:"q"`
	Page       string `json:"page"`
	PlaylistID int64  `json:"playlist_id"`
}

type result struct {
	ID          int64  `json:"id"`
	Kind        string `json:"kind"`
	Title       string `json:"title"`
	PlaylistID  int64  `json:"playlist_id"`
	Destination string `json:"destination"`
	Playable    bool   `json:"playable"`
	VideoID     string `json:"-" db:"video_id"`

	priority int
	match    int
	sortName string
}

var searchable = regexp.MustCompile(`(?s)[\pL\p{Nd}].*[\pL\p{Nd}]`)

func Index(r *web.Request) *web.Response {
	params, err := r.Query[query]()
	if err != nil {
		return web.Fail(err)
	}
	term := strings.TrimSpace(params.Q)
	if !searchable.MatchString(term) {
		return web.Invalid("q", "Enter at least two letters or digits.")
	}
	// SQLite LIKE only folds ASCII and treats % and _ as wildcards.
	pattern, err := regexp.Compile("(?i)" + regexp.QuoteMeta(term))
	if err != nil {
		return web.Invalid("q", "Invalid search term.")
	}

	// tracks.youtube_video_id is unique. Resolve one destination per track,
	// preferring the current playlist, then Library (0), then the oldest membership.
	rows, err := db.Select[result](r, `
		WITH targets AS (
			SELECT t.id, t.title, CASE WHEN t.downloaded_at IS NOT NULL THEN t.youtube_video_id ELSE '' END AS video_id, COALESCE(
				MAX(CASE WHEN m.playlist_id = ? THEN m.playlist_id END),
				CASE WHEN t.downloaded_at IS NOT NULL THEN 0 END,
				MIN(m.playlist_id)
			) AS playlist_id
			FROM tracks t LEFT JOIN playlist_memberships m ON m.track_id = t.id
			GROUP BY t.id
		)
		SELECT id, 'playlist' AS kind, title, id AS playlist_id,
			CASE WHEN youtube_playlist_id IS NULL THEN 'Local playlist' ELSE 'YouTube playlist' END AS destination, '' AS video_id
		FROM playlists
		UNION ALL
		SELECT t.id, 'track', t.title, t.playlist_id, COALESCE(p.title, 'Local library'), t.video_id
		FROM targets t LEFT JOIN playlists p ON p.id = t.playlist_id
		WHERE t.playlist_id IS NOT NULL`, params.PlaylistID)
	if err != nil {
		return web.Fail(err)
	}

	library := services.From(r).Library
	matches := rows[:0]
	for _, row := range rows {
		span := pattern.FindStringIndex(row.Title)
		if span == nil {
			continue
		}
		row.Playable = row.VideoID != "" && library.LocalMP3(row.VideoID) != ""
		if !params.onPage(row) {
			row.priority = 1
		}
		if span[0] > 0 {
			row.match = 2
		} else if span[1] < len(row.Title) {
			row.match = 1
		}
		row.sortName = strings.ToLower(row.Title)
		matches = append(matches, row)
	}
	slices.SortFunc(matches, func(a, b result) int {
		return cmp.Or(cmp.Compare(a.priority, b.priority), cmp.Compare(a.match, b.match),
			cmp.Compare(a.sortName, b.sortName), cmp.Compare(a.Kind, b.Kind), cmp.Compare(a.ID, b.ID))
	})
	return web.JSON(matches)
}

func (q query) onPage(row result) bool {
	if q.PlaylistID > 0 {
		return row.PlaylistID == q.PlaylistID
	}
	return (q.Page == "playlists" && row.Kind == "playlist") || (q.Page == "library" && row.PlaylistID == 0)
}
