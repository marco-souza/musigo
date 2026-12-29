package models

import (
	"time"

	"go.laravel.com/model"
)

type Playlist struct {
	model.Model

	ID                int64      `json:"id"`
	YouTubePlaylistID *string    `json:"youtube_playlist_id" db:"youtube_playlist_id"`
	Title             string     `json:"title"`
	ArtworkURL        *string    `json:"artwork_url"`
	LastCheckedAt     *time.Time `json:"last_checked_at"`
	CheckError        *string    `json:"check_error"`
	ManualOrder       bool       `json:"-" db:",default"`
	CreatedAt         *time.Time `json:"-"`
	UpdatedAt         *time.Time `json:"-"`

	Memberships      []PlaylistMembership `json:"memberships,omitzero" model:"has_many"`
	MembershipsCount *int                 `json:"track_count,omitzero" model:"count"`
}

func (p Playlist) IsLocal() bool {
	return p.YouTubePlaylistID == nil
}

func (p Playlist) HasCurrentCheck() bool {
	return !p.IsLocal() && p.LastCheckedAt != nil && p.CheckError == nil
}

type PlaylistMembership struct {
	model.Model

	ID                    int64 `json:"id"`
	PlaylistID            int64 `json:"-"`
	TrackID               int64 `json:"-"`
	Position              int64 `json:"position"`
	SourceUnavailable     bool  `json:"source_unavailable" db:",default"`
	ExportPathUnsupported bool  `json:"export_path_unsupported,omitempty" db:"-"`

	Playlist *Playlist `json:"-" model:"belongs_to"`
	Track    *Track    `json:"track,omitzero" model:"belongs_to"`
}

func (m PlaylistMembership) PendingDownload() bool {
	return m.canDownload() && m.Track.DownloadError == nil
}

func (m PlaylistMembership) RetryableDownload() bool {
	return m.canDownload() && m.Track.DownloadError != nil
}

func (m PlaylistMembership) canDownload() bool {
	return !m.SourceUnavailable && m.Track != nil && m.Track.DownloadedAt == nil
}
