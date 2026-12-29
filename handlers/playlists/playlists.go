package playlists

import (
	"maps"
	"net/url"
	"slices"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
	"app/support/media"
)

func Index(r *web.Request) *web.Response {
	playlists, err := model.Query[models.Playlist]().WithCount("memberships").OrderByDesc("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := fillPlaylistArtwork(r, playlists); err != nil {
		return web.Fail(err)
	}
	queues, err := playlistQueues(r)
	if err != nil {
		return web.Fail(err)
	}
	return inertia.Render("Playlists/Index", inertia.Props{"playlists": playlists, "queues": queues})
}

func playlistQueues(r *web.Request) (map[int64][]models.Track, error) {
	type entry struct {
		PlaylistID int64
		models.Track
	}
	rows, err := db.Table("playlist_memberships").
		Join("tracks", "tracks.id", "=", "playlist_memberships.track_id").
		Select("playlist_id", "tracks.id", "tracks.youtube_video_id", "tracks.title", "tracks.artwork_url", "tracks.downloaded_at").
		WhereNotNull("tracks.downloaded_at").OrderBy("playlist_id").OrderBy("position").Get[entry](r)
	if err != nil {
		return nil, err
	}

	library := services.From(r).Library
	queues := make(map[int64][]models.Track)
	for _, row := range rows {
		if actions.TrackAudioPath(library, &row.Track) != "" {
			row.Track.Playable = true
			queues[row.PlaylistID] = append(queues[row.PlaylistID], row.Track)
		}
	}
	return queues, nil
}

func LocalDestinations(r *web.Request, trackID int64) *web.Response {
	local, err := model.Query[models.Playlist]().WhereNull("youtube_playlist_id").
		WithCount("memberships").OrderByDesc("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}
	if err := fillPlaylistArtwork(r, local); err != nil {
		return web.Fail(err)
	}
	ids, err := db.Select[int64](r, "select playlist_id from playlist_memberships where track_id = ?", trackID)
	if err != nil {
		return web.Fail(err)
	}
	saved := make(map[int64]bool, len(ids))
	for _, id := range ids {
		saved[id] = true
	}
	type destination struct {
		ID         int64   `json:"id"`
		Title      string  `json:"title"`
		ArtworkURL *string `json:"artwork_url"`
		TrackCount *int    `json:"track_count"`
		Saved      bool    `json:"saved"`
	}
	choices := make([]destination, 0, len(local))
	for _, p := range local {
		choices = append(choices, destination{p.ID, p.Title, p.ArtworkURL, p.MembershipsCount, saved[p.ID]})
	}
	return web.JSON(choices)
}

func Create(r *web.Request) *web.Response {
	inertia.Flash(r, "playlist_form", "youtube")
	return web.Redirect("/")
}

func CreateLocal(r *web.Request) *web.Response {
	inertia.Flash(r, "playlist_form", "local")
	return web.Redirect("/")
}

type LocalPlaylistName struct {
	Title string `json:"title"`
}

func (f *LocalPlaylistName) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Title, rule.Message(rule.Required, "Enter a playlist name."), rule.Max(255)))
}

func StoreLocal(r *web.Request) *web.Response {
	form, err := r.Validate[LocalPlaylistName]()
	if err != nil {
		return web.Fail(err)
	}
	playlist := models.Playlist{Title: form.Title}
	if err := model.Create(r, &playlist); err != nil {
		return web.Fail(err)
	}
	inertia.Flash(r, "playlist_notice", "Local playlist created.")
	return web.Redirect("/")
}

type PlaylistSource struct {
	URL string `json:"url"`
}

func (f *PlaylistSource) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.URL, rule.Message(rule.Required, "Enter a YouTube playlist URL."), rule.Max(2048)),
	)
}

func sourceID(r *web.Request) (string, *web.Response) {
	form, err := r.Validate[PlaylistSource]()
	if err != nil {
		return "", web.Fail(err)
	}
	id := playlistID(form.URL)
	if id == "" {
		return "", web.Invalid("url", "Enter a valid YouTube playlist URL.")
	}
	return id, nil
}

func Store(r *web.Request) *web.Response {
	id, failure := sourceID(r)
	if failure != nil {
		return failure
	}

	_, created, err := model.FirstOrCreate[models.Playlist](r,
		db.Values{"youtube_playlist_id": id},
		db.Values{"title": "YouTube playlist · " + id},
	)
	if err != nil {
		return web.Fail(err)
	}

	notice := "YouTube playlist added."
	if !created {
		notice = "That YouTube playlist is already saved."
	}
	inertia.Flash(r, "playlist_notice", notice)
	return web.Redirect("/")
}

func Show(r *web.Request) *web.Response {
	// Read activity before the DB so the final poll cannot stop on an older snapshot.
	active := services.From(r).MediaOperations.Active()
	playlist, err := model.FromRoute[models.Playlist](r)
	if err != nil {
		return web.Fail(err)
	}

	memberships, err := model.Query[models.PlaylistMembership]().
		WhereEq("playlist_id", playlist.ID).
		OrderBy("position").
		With("track").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	library := services.From(r).Library
	for i := range memberships {
		entry := &memberships[i]
		fillArtwork(&playlist, library, entry.Track)
		if entry.Track != nil {
			path := actions.TrackAudioPath(library, entry.Track)
			entry.Track.Playable = path != ""
			entry.ExportPathUnsupported = path != "" && !actions.CanExportM3U8Path(path)
		}
	}
	props := inertia.Props{"playlist": playlist, "memberships": memberships}
	if playlist.IsLocal() {
		tracks, err := actions.LibraryTracks(r)
		if err != nil {
			return web.Fail(err)
		}
		props["libraryTracks"] = tracks
	} else {
		props["sync"] = syncStatus(playlist, memberships, active)
	}
	return inertia.Render("Playlists/Show", props)
}

func fillPlaylistArtwork(r *web.Request, playlists []models.Playlist) error {
	missing := make(map[int64]*models.Playlist)
	for i := range playlists {
		playlist := &playlists[i]
		if !hasArtwork(playlist) {
			missing[playlist.ID] = playlist
		}
	}
	if len(missing) == 0 {
		return nil
	}

	type candidate struct {
		PlaylistID int64
		models.Track
	}
	candidates, err := db.Table("playlist_memberships").
		Join("tracks", "tracks.id", "=", "playlist_memberships.track_id").
		Select("playlist_id", "tracks.id", "tracks.youtube_video_id", "tracks.artwork_url", "tracks.downloaded_at").
		WhereIn("playlist_id", slices.Collect(maps.Keys(missing))).
		WhereNe("tracks.artwork_url", "").
		WhereNotNull("tracks.downloaded_at").
		OrderBy("playlist_id").OrderBy("position").
		Get[candidate](r)
	if err != nil {
		return err
	}

	library := services.From(r).Library
	for _, candidate := range candidates {
		if playlist := missing[candidate.PlaylistID]; playlist != nil {
			fillArtwork(playlist, library, &candidate.Track)
		}
	}
	return nil
}

func hasArtwork(playlist *models.Playlist) bool {
	return playlist.ArtworkURL != nil && *playlist.ArtworkURL != ""
}

func fillArtwork(playlist *models.Playlist, library media.Library, track *models.Track) {
	if !hasArtwork(playlist) && actions.TrackCoverPath(library, track) != "" {
		playlist.ArtworkURL = new(actions.TrackCoverURL(track.ID))
	}
}

type playlistSyncStatus struct {
	Checking          bool  `json:"checking"`
	MediaBusy         bool  `json:"media_busy"`
	Downloading       bool  `json:"downloading"`
	CurrentTrackID    int64 `json:"current_track_id"`
	DownloadTotal     int   `json:"download_total"`
	DownloadProcessed int   `json:"download_processed"`
	AvailableCount    int   `json:"available_count"`
	DownloadedCount   int   `json:"downloaded_count"`
	MissingLocalCount int   `json:"missing_local_count"`
	PendingCount      int   `json:"pending_count"`
	FailedCount       int   `json:"failed_count"`
	UnavailableCount  int   `json:"unavailable_count"`
	CanSync           bool  `json:"can_sync"`
	UpToDate          bool  `json:"up_to_date"`
}

func syncStatus(playlist models.Playlist, memberships []models.PlaylistMembership, active media.Operation) playlistSyncStatus {
	status := playlistSyncStatus{
		Checking:    active.Kind == media.Check && active.PlaylistID == playlist.ID,
		MediaBusy:   active.Kind != "",
		Downloading: active.Kind == media.Download && active.PlaylistID == playlist.ID,
	}
	if status.Downloading {
		status.CurrentTrackID = active.TrackID
		status.DownloadTotal = active.Total
		status.DownloadProcessed = active.Processed
	}
	seen, available := make(map[int64]bool), make(map[int64]bool)
	for _, entry := range memberships {
		track := entry.Track
		if track == nil || entry.SourceUnavailable {
			status.UnavailableCount++
		} else if !available[track.ID] {
			available[track.ID] = true
			status.AvailableCount++
			if entry.PendingDownload() {
				status.PendingCount++
			}
		}
		if track == nil || seen[track.ID] {
			continue
		}
		seen[track.ID] = true
		if track.Playable {
			status.DownloadedCount++
		} else if track.DownloadedAt != nil {
			status.MissingLocalCount++
		} else if track.DownloadError != nil {
			status.FailedCount++
		}
	}
	ready := playlist.HasCurrentCheck() && !status.MediaBusy
	status.CanSync = ready && status.PendingCount > 0
	status.UpToDate = ready && status.PendingCount == 0 && status.FailedCount == 0 &&
		status.UnavailableCount == 0 && status.MissingLocalCount == 0
	return status
}

func playlistID(rawURL string) string {
	u, err := url.Parse(rawURL)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil {
		return ""
	}

	switch strings.ToLower(u.Host) {
	case "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com":
	default:
		return ""
	}

	switch u.EscapedPath() {
	case "/playlist", "/watch":
	default:
		return ""
	}

	query, err := url.ParseQuery(u.RawQuery)
	ids := query["list"]
	if err != nil || len(ids) != 1 || !media.ValidPlaylistID(ids[0]) {
		return ""
	}

	return ids[0]
}
