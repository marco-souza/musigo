package actions

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"

	"go.laravel.com/db"

	"app/models"
	"app/services"
	"app/support/media"
)

type RemovalPreview struct {
	Title          string   `json:"title"`
	LocalPlaylists []string `json:"local_playlists"`
	Confirmation   string   `json:"confirmation"`
	Problem        string   `json:"problem"`
	file           media.MP3Snapshot
}

func PreviewLibraryRemoval(ctx context.Context, track models.Track) (RemovalPreview, error) {
	preview := RemovalPreview{Title: track.Title, LocalPlaylists: []string{}}
	if track.DownloadedAt == nil {
		preview.Problem = "This track is no longer downloaded."
		return preview, nil
	}
	file, err := services.From(ctx).Library.InspectMP3(track.YouTubeVideoID)
	if err != nil || file.Path == "" {
		preview.Problem = "Cannot safely find the MP3. Check the file and Music folder permissions, then retry."
		return preview, nil
	}
	type membership struct {
		ID, PlaylistID, Position int64
		Title                    string
		Local, SourceUnavailable bool
	}
	memberships, err := db.Select[membership](ctx, `
		select m.id, m.playlist_id, m.position, p.title,
		       p.youtube_playlist_id is null as local, m.source_unavailable
		from playlist_memberships m join playlists p on p.id = m.playlist_id
		where m.track_id = ? order by p.title, m.playlist_id, m.position`, track.ID)
	if err != nil {
		return preview, err
	}
	for _, entry := range memberships {
		if entry.Local {
			preview.LocalPlaylists = append(preview.LocalPlaylists, entry.Title)
		}
	}
	// Bind confirmation to this download and its memberships without exposing local paths.
	digest := sha256.New()
	if err := json.NewEncoder(digest).Encode([]any{track, file, memberships}); err != nil {
		return preview, err
	}
	preview.Confirmation = hex.EncodeToString(digest.Sum(nil))
	preview.file = file
	return preview, nil
}

// RemoveLibraryDownload runs under the media-operation lock shared with membership edits.
func RemoveLibraryDownload(ctx context.Context, track models.Track, confirmation string) string {
	preview, err := PreviewLibraryRemoval(ctx, track)
	if err != nil {
		return "Could not verify the download. Review the track again and retry."
	}
	if preview.Problem != "" {
		return preview.Problem
	}
	const changed = "The file or its playlist memberships changed. Review and confirm again."
	if confirmation != preview.Confirmation {
		return changed
	}

	svc := services.From(ctx)
	failure := "Could not save the removal. Try again."
	// A disconnect must not roll back the library update after a successful Trash move.
	err = db.Transaction(context.WithoutCancel(ctx), func(tx context.Context) error {
		localLists := db.Table("playlists").WhereNull("youtube_playlist_id").Select("id")
		if _, err := db.Table("playlist_memberships").WhereEq("track_id", track.ID).WhereIn("playlist_id", localLists).Delete(tx); err != nil {
			return err
		}
		if _, err := db.Table("tracks").WhereEq("id", track.ID).Update(tx, db.Values{
			"downloaded_at": nil, "download_error": nil, "artwork_url": nil,
		}); err != nil {
			return err
		}
		current, err := svc.Library.InspectMP3(track.YouTubeVideoID)
		if err != nil || current != preview.file || ctx.Err() != nil {
			failure = changed
			return errors.New("download changed before Trash move")
		}
		failure = "Could not move the MP3 to Trash. Check the file and Trash availability, then retry."
		if err := svc.Trash(current.Path); err != nil {
			return err
		}
		if _, err := os.Lstat(current.Path); !errors.Is(err, os.ErrNotExist) {
			return errors.New("could not verify Trash move")
		}
		failure = "The MP3 moved to Trash, but Musigo could not save the library change. Restore the file and retry."
		return nil
	})
	if err != nil {
		return failure
	}
	return ""
}
