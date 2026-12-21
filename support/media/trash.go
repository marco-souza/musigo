package media

import (
	"errors"
	"os"
	"time"
)

// MP3Snapshot identifies a specific file, not just a reusable video ID or path.
type MP3Snapshot struct {
	Path     string
	Identity string
	Modified time.Time
	Size     int64
}

func (l Library) InspectMP3(videoID string) (MP3Snapshot, error) {
	path, err := l.MP3Path(videoID)
	if err != nil {
		return MP3Snapshot{}, err
	}
	info, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return MP3Snapshot{}, nil
	}
	if err != nil || !info.Mode().IsRegular() || info.Size() == 0 {
		return MP3Snapshot{}, errors.New("expected a regular MP3 file")
	}
	identity, err := fileIdentity(path, info)
	if err != nil {
		return MP3Snapshot{}, err
	}
	return MP3Snapshot{path, identity, info.ModTime().UTC(), info.Size()}, nil
}
