package actions

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/services"
	"app/support/media"
)

type DeletionPreview struct {
	Title        string         `json:"title"`
	Files        []deletionFile `json:"files"`
	Confirmation string         `json:"confirmation"`
	Problem      string         `json:"problem"`
}

type deletionFile struct {
	Title    string `json:"title"`
	Name     string `json:"name"`
	trackID  int64
	videoID  string
	snapshot media.MP3Snapshot
}

func PreviewDeletion(ctx context.Context, playlist models.Playlist) (DeletionPreview, error) {
	preview := DeletionPreview{Title: playlist.Title, Files: []deletionFile{}}
	type membership struct {
		ID, Position, TrackID     int64
		SourceUnavailable, Shared bool
		VideoID, Title            string
		DownloadedAt              *time.Time
		DownloadError             *string
	}
	rows, err := db.Select[membership](ctx, `
		select m.id, m.position, m.track_id, m.source_unavailable,
		       t.youtube_video_id as video_id, t.title, t.downloaded_at, t.download_error,
		       exists (select 1 from playlist_memberships other
		               where other.track_id = m.track_id and other.playlist_id <> m.playlist_id) as shared
		from playlist_memberships m join tracks t on t.id = m.track_id
		where m.playlist_id = ? order by m.position`, playlist.ID)
	if err != nil {
		return preview, err
	}

	// Bind confirmation to the ordered playlist and file identities without exposing local paths.
	digest := sha256.New()
	encode := json.NewEncoder(digest)
	if err := encode.Encode([]any{playlist, playlist.UpdatedAt, rows}); err != nil {
		return preview, err
	}
	library := services.From(ctx).Library
	seen := make(map[int64]bool)
	for _, row := range rows {
		if row.Shared || row.DownloadedAt == nil || seen[row.TrackID] {
			continue
		}
		seen[row.TrackID] = true
		file, err := library.InspectMP3(row.VideoID)
		if err != nil {
			preview.Problem = fmt.Sprintf("Cannot safely inspect “%s”. Check the file and Music folder permissions, then retry.", row.Title)
			return preview, nil
		}
		if file.Path == "" {
			continue
		}
		if err := encode.Encode(file); err != nil {
			return preview, err
		}
		preview.Files = append(preview.Files, deletionFile{
			Title: row.Title, Name: filepath.Base(file.Path), trackID: row.TrackID, videoID: row.VideoID, snapshot: file,
		})
	}
	preview.Confirmation = hex.EncodeToString(digest.Sum(nil))
	return preview, nil
}

// DeletePlaylist runs under the same operation lock as checks, downloads and source changes.
func DeletePlaylist(ctx context.Context, playlist models.Playlist, confirmation string) string {
	preview, err := PreviewDeletion(ctx, playlist)
	if err != nil {
		return "Could not verify the playlist. Review the files and retry."
	}
	if preview.Problem != "" {
		return preview.Problem
	}
	if confirmation == "" || confirmation != preview.Confirmation {
		return "The playlist or its files changed. Review the updated list and confirm again."
	}

	var moved []string
	failure := func(message string) string {
		if len(moved) != 0 {
			message += " Already moved to Trash: " + strings.Join(moved, ", ") + "."
		}
		return message
	}
	for _, file := range preview.Files {
		trashed, err := trashDownload(ctx, playlist.ID, file)
		if trashed {
			moved = append(moved, file.Title)
		}
		if err != nil {
			if trashed {
				return failure("Could not save the library change. Review the remaining files and retry.")
			}
			return failure(fmt.Sprintf("Could not move “%s” to Trash. Check the file and Trash availability, then retry.", file.Title))
		}
	}
	if err := model.Delete(ctx, &playlist); err != nil {
		return failure("Could not remove the playlist. Please retry.")
	}
	return ""
}

func trashDownload(ctx context.Context, playlistID int64, file deletionFile) (bool, error) {
	svc := services.From(ctx)
	moved := false
	// A browser disconnect during a Trash move must not roll back its successful library update.
	err := db.Transaction(context.WithoutCancel(ctx), func(tx context.Context) error {
		n, err := db.Table("playlist_memberships").WhereEq("playlist_id", playlistID).WhereEq("track_id", file.trackID).Delete(tx)
		if err != nil {
			return err
		}
		if n == 0 {
			return errors.New("playlist membership changed")
		}
		n, err = db.Table("tracks").WhereEq("id", file.trackID).WhereEq("youtube_video_id", file.videoID).
			WhereNotIn("id", db.Table("playlist_memberships").Select("track_id")).Delete(tx)
		if err != nil {
			return err
		}
		if n != 1 {
			return errors.New("track is no longer exclusive")
		}
		current, err := svc.Library.InspectMP3(file.videoID)
		if err != nil || current != file.snapshot || ctx.Err() != nil {
			return errors.New("file changed before move")
		}
		if err := svc.Trash(current.Path); err != nil {
			return err
		}
		if _, err := os.Lstat(current.Path); !errors.Is(err, os.ErrNotExist) {
			return errors.New("could not verify Trash move")
		}
		moved = true
		return nil
	})
	return moved, err
}
