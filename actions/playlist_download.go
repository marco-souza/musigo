package actions

import (
	"context"
	"errors"
	"fmt"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/services"
)

func PendingDownloads(ctx context.Context, playlist models.Playlist) ([]int64, error) {
	if !playlist.HasCurrentCheck() {
		return nil, nil
	}
	memberships, err := model.Query[models.PlaylistMembership]().WhereEq("playlist_id", playlist.ID).
		WhereEq("source_unavailable", false).OrderBy("position").With("track").Get(ctx)
	if err != nil {
		return nil, err
	}
	seen := make(map[int64]bool)
	var ids []int64
	for _, entry := range memberships {
		if entry.PendingDownload() && !seen[entry.TrackID] {
			ids = append(ids, entry.TrackID)
			seen[entry.TrackID] = true
		}
	}
	return ids, nil
}

func DownloadMembership(ctx context.Context, playlistID, trackID int64) (models.PlaylistMembership, error) {
	return model.Query[models.PlaylistMembership]().WhereEq("playlist_id", playlistID).WhereEq("track_id", trackID).
		OrderBy("source_unavailable").OrderBy("position").With("track").First(ctx)
}

// DownloadTracks runs under the app's media-operation lock. No in-flight state is stored in SQLite.
func DownloadTracks(ctx context.Context, playlistID int64, trackIDs []int64, retry bool) error {
	playlist, err := model.Find[models.Playlist](ctx, playlistID)
	if _, missing := errors.AsType[*db.NotFoundError](err); missing {
		return nil
	}
	if err != nil {
		return fmt.Errorf("read playlist before download: %w", err)
	}
	if playlist.IsLocal() || (!retry && !playlist.HasCurrentCheck()) || (retry && playlist.LastCheckedAt == nil) {
		return nil
	}

	svc := services.From(ctx)
	var firstErr error
	for i, id := range trackIDs {
		if ctx.Err() != nil {
			break
		}
		svc.MediaOperations.DownloadProgress(id, i)
		if err := downloadTrack(ctx, playlistID, id, retry); err != nil && firstErr == nil {
			firstErr = err
		}
		svc.MediaOperations.DownloadProgress(0, i+1)
	}
	return firstErr
}

func downloadTrack(ctx context.Context, playlistID, trackID int64, retry bool) error {
	entry, err := DownloadMembership(ctx, playlistID, trackID)
	if _, missing := errors.AsType[*db.NotFoundError](err); missing {
		return nil
	}
	if err != nil {
		return fmt.Errorf("recheck download membership: %w", err)
	}
	if (retry && !entry.RetryableDownload()) || (!retry && !entry.PendingDownload()) {
		return nil
	}

	svc := services.From(ctx)
	cover, downloadErr := svc.YouTube.DownloadMP3(ctx, svc.Library, entry.Track.YouTubeVideoID)
	if ctx.Err() != nil {
		return nil
	}
	updates := db.Values{"download_error": nil, "artwork_url": nil}
	if downloadErr != nil {
		updates["download_error"] = downloadErr.Error()
	} else {
		updates["downloaded_at"] = date.Now(ctx)
		if cover {
			updates["artwork_url"] = TrackCoverURL(trackID)
		}
	}
	_, err = model.Query[models.Track]().WhereEq("id", trackID).WhereNull("downloaded_at").Update(ctx, updates)
	if err != nil {
		return fmt.Errorf("save download outcome: %w", err)
	}
	return nil
}
