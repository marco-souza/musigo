package actions

import (
	"context"

	"go.laravel.com/model"

	"app/models"
	"app/services"
	"app/support/media"
)

func LibraryTracks(ctx context.Context) ([]models.Track, error) {
	tracks, err := model.Query[models.Track]().
		WhereNotNull("downloaded_at").
		OrderByDesc("downloaded_at").
		OrderByDesc("id").
		Get(ctx)
	if err != nil {
		return nil, err
	}
	library := services.From(ctx).Library
	for i := range tracks {
		tracks[i].Playable = TrackAudioPath(library, &tracks[i]) != ""
	}
	return tracks, nil
}

func TrackAudioPath(library media.Library, track *models.Track) string {
	if track == nil || track.DownloadedAt == nil {
		return ""
	}
	return library.LocalMP3(track.YouTubeVideoID)
}
