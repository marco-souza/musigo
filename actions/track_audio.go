package actions

import (
	"app/models"
	"app/support/media"
)

func TrackAudioPath(library media.Library, track *models.Track) string {
	if track == nil || track.DownloadedAt == nil {
		return ""
	}
	return library.LocalMP3(track.YouTubeVideoID)
}
