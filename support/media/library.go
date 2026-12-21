package media

import (
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
)

type Library struct {
	MusicDirectory func() (string, error)
	CoverDirectory string
}

func (l Library) MP3Path(videoID string) (string, error) {
	if !ValidVideoID(videoID) {
		return "", errors.New("The saved YouTube video ID is invalid.")
	}
	music, err := l.MusicDirectory()
	if err != nil || !filepath.IsAbs(music) {
		return "", errors.New("Could not find the system Music folder. Check its settings and retry.")
	}
	dir := filepath.Join(music, "Musigo")
	if info, err := os.Lstat(dir); err == nil {
		if !info.IsDir() {
			return "", errors.New("The Musigo folder in Music must be a real directory, not a link. Fix the folder and retry.")
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return "", errors.New("Could not read the Music folder. Check its permissions and retry.")
	}
	// YouTube IDs are case-sensitive, including on case-insensitive filesystems.
	return filepath.Join(dir, hex.EncodeToString([]byte(videoID))+".mp3"), nil
}

func (l Library) LocalMP3(videoID string) string {
	path, err := l.MP3Path(videoID)
	if err != nil || !regularFile(path) {
		return ""
	}
	return path
}

func (l Library) CoverPath(videoID string) (string, error) {
	if !ValidVideoID(videoID) {
		return "", errors.New("The saved YouTube video ID is invalid.")
	}
	return filepath.Join(l.CoverDirectory, hex.EncodeToString([]byte(videoID))+".jpg"), nil
}

func regularFile(path string) bool {
	info, err := os.Lstat(path)
	return err == nil && info.Mode().IsRegular() && info.Size() > 0
}

func syncFile(path string) error {
	file, err := os.OpenFile(path, os.O_RDWR, 0)
	if err != nil {
		return err
	}
	defer file.Close()
	return file.Sync()
}
