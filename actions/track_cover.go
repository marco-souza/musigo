package actions

import (
	"fmt"
	"os"

	"app/models"
	"app/support/media"
)

func TrackCoverURL(trackID int64) string {
	return fmt.Sprintf("/tracks/%d/cover", trackID)
}

func TrackCoverPath(library media.Library, track *models.Track) string {
	if track == nil || track.DownloadedAt == nil || track.ArtworkURL == nil || *track.ArtworkURL == "" {
		return ""
	}
	path, err := library.CoverPath(track.YouTubeVideoID)
	if err != nil {
		return ""
	}
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() == 0 {
		return ""
	}
	return path
}
