package models

import (
	"time"

	"go.laravel.com/model"
)

type Track struct {
	model.Model

	ID             int64      `json:"id"`
	YouTubeVideoID string     `json:"youtube_video_id" db:"youtube_video_id"`
	Title          string     `json:"title"`
	ArtworkURL     *string    `json:"artwork_url"`
	DownloadedAt   *time.Time `json:"downloaded_at"`
	DownloadError  *string    `json:"download_error"`
	Playable       bool       `json:"playable" db:"-"`
	CreatedAt      *time.Time `json:"-"`
	UpdatedAt      *time.Time `json:"-"`
}
