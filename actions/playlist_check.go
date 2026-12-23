package actions

import (
	"context"
	"fmt"
	"slices"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/services"
	"app/support/media"
)

// CheckPlaylist runs under the app's media-operation lock.
func CheckPlaylist(ctx context.Context, playlist models.Playlist) error {
	if playlist.IsLocal() {
		return nil
	}
	source, err := services.From(ctx).YouTube.Playlist(ctx, *playlist.YouTubePlaylistID)
	if err != nil {
		return recordCheckError(ctx, playlist.ID, err.Error())
	}

	writeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := reconcilePlaylist(writeCtx, playlist, source); err != nil {
		if recordErr := recordCheckError(ctx, playlist.ID, "Could not save the playlist update. Retry the check."); recordErr != nil {
			return recordErr
		}
		return fmt.Errorf("save playlist check: %w", err)
	}
	return nil
}

func recordCheckError(ctx context.Context, playlistID int64, message string) error {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	_, err := model.Query[models.Playlist]().WhereEq("id", playlistID).Update(ctx, db.Values{"check_error": message})
	if err != nil {
		return fmt.Errorf("record playlist check failure: %w", err)
	}
	return nil
}

func reconcilePlaylist(ctx context.Context, playlist models.Playlist, source media.Playlist) error {
	playlistID := playlist.ID
	titles := make(map[string]string)
	for _, entry := range source.Entries {
		if titles[entry.VideoID] == "" && entry.Title != "" {
			titles[entry.VideoID] = entry.Title
		}
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		if playlist.ManualOrder {
			previous, err := db.Select[string](ctx, `select t.youtube_video_id from playlist_memberships m
				join tracks t on t.id = m.track_id where m.playlist_id = ? order by m.position`, playlistID)
			if err != nil {
				return err
			}
			source.Entries = keepPlaylistOrder(previous, source.Entries)
		}

		trackIDs := make(map[string]int64)
		positions := make([]db.Values, 0, len(source.Entries))
		for i, entry := range source.Entries {
			id, seen := trackIDs[entry.VideoID]
			if !seen {
				track, err := reconcileTrack(ctx, entry.VideoID, titles[entry.VideoID])
				if err != nil {
					return err
				}
				id = track.ID
				trackIDs[entry.VideoID] = id
			}
			positions = append(positions, db.Values{
				"playlist_id": playlistID, "position": i + 1, "track_id": id, "source_unavailable": entry.Unavailable,
			})
		}

		memberships := db.Table("playlist_memberships")
		for batch := range slices.Chunk(positions, 200) {
			if _, err := memberships.Upsert(ctx, batch, []string{"playlist_id", "position"}, []string{"track_id", "source_unavailable"}); err != nil {
				return err
			}
		}
		if _, err := memberships.WhereEq("playlist_id", playlistID).Where("position", ">", len(positions)).Delete(ctx); err != nil {
			return err
		}
		_, err := model.Query[models.Playlist]().WhereEq("id", playlistID).Update(ctx, db.Values{
			"title": source.Title, "last_checked_at": date.Now(ctx), "check_error": nil,
		})
		return err
	})
}

// Match each saved occurrence to one fresh entry, then append unmatched entries in source order.
func keepPlaylistOrder(previous []string, entries []media.Entry) []media.Entry {
	indices := make(map[string][]int)
	for i, entry := range entries {
		indices[entry.VideoID] = append(indices[entry.VideoID], i)
	}
	ordered := make([]media.Entry, 0, len(entries))
	used := make([]bool, len(entries))
	for _, id := range previous {
		if remaining := indices[id]; len(remaining) > 0 {
			i := remaining[0]
			ordered = append(ordered, entries[i])
			used[i] = true
			indices[id] = remaining[1:]
		}
	}
	for i, entry := range entries {
		if !used[i] {
			ordered = append(ordered, entry)
		}
	}
	return ordered
}

func reconcileTrack(ctx context.Context, videoID, title string) (models.Track, error) {
	initialTitle := title
	if initialTitle == "" {
		initialTitle = "YouTube video · " + videoID
	}
	track, created, err := model.FirstOrCreate[models.Track](ctx,
		db.Values{"youtube_video_id": videoID}, db.Values{"title": initialTitle})
	if err != nil || created || title == "" || title == track.Title {
		return track, err
	}
	return track, model.Update(ctx, &track, db.Values{"title": title})
}
