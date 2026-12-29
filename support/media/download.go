package media

import (
	"context"
	"errors"
	"image/jpeg"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"go.laravel.com/process"
)

// DownloadMP3 reports whether a successful download has a cached cover.
func (y YouTube) DownloadMP3(ctx context.Context, library Library, videoID string) (bool, error) {
	target, err := library.MP3Path(videoID)
	if err != nil {
		return false, err
	}
	cover, _ := library.CoverPath(videoID)
	if _, err := os.Lstat(target); err == nil {
		return reuseMP3(ctx, target, cover)
	} else if !errors.Is(err, os.ErrNotExist) {
		return false, errors.New("Could not read the Music folder. Check its permissions and retry.")
	}

	dir := filepath.Dir(target)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return false, errors.New("Could not create the Musigo folder in Music. Check its permissions and retry.")
	}
	work, err := os.MkdirTemp(dir, ".musigo-")
	if err != nil {
		return false, errors.New("Could not prepare a download in Music. Check its permissions and retry.")
	}
	defer os.RemoveAll(work)

	url := "https://www.youtube.com/watch?v=" + videoID
	mp3 := filepath.Join(work, "audio.mp3")
	args := append(y.downloadArgs(), "-f", "bestaudio", "--extract-audio", "--audio-format", "mp3",
		"--embed-metadata", "--no-embed-chapters", "--no-embed-info-json", "--output", "audio.%(ext)s", "--", url)
	result, err := process.Dir(work).Quietly().Timeout(10*time.Minute).Run(ctx, "yt-dlp", args...)
	if errors.Is(err, exec.ErrNotFound) {
		return false, errors.New("yt-dlp was not found. Start Musigo through mise and retry.")
	}
	if _, timedOut := errors.AsType[*process.TimeoutError](err); timedOut {
		return false, errors.New("The audio download timed out. Retry the track.")
	}
	if err != nil || !result.Successful() || !isMP3(ctx, mp3) {
		return false, errors.New("Could not download a playable MP3. Check that the video is accessible and the media tools are installed, then retry.")
	}

	if y.cacheCover(ctx, url, cover) {
		withCover := filepath.Join(work, "with-cover.mp3")
		result, err := process.Quietly().Timeout(time.Minute).Run(ctx, "ffmpeg",
			"-nostdin", "-n", "-xerror", "-protocol_whitelist", "file", "-i", mp3,
			"-protocol_whitelist", "file", "-i", cover, "-map", "0:a:0", "-map", "1:v:0", "-map_metadata", "0",
			"-c:a", "copy", "-c:v", "copy", "-disposition:v:0", "attached_pic", "-id3v2_version", "3", withCover)
		if err == nil && result.Successful() && isMP3(ctx, withCover) {
			mp3 = withCover
		}
	}
	if err := ctx.Err(); err != nil {
		return false, err
	}
	if err := syncFile(mp3); err != nil {
		return false, errors.New("Could not write the MP3 in Music. Check available space and retry.")
	}
	if err := publishFile(mp3, target); err != nil {
		if _, err := os.Lstat(target); err == nil {
			return reuseMP3(ctx, target, cover)
		}
		return false, errors.New("Could not save the MP3 in Music. Check its permissions and retry.")
	}
	return validCover(cover), nil
}

func (y YouTube) downloadArgs() []string {
	return append(y.Args(), "--no-playlist", "--abort-on-error", "--socket-timeout", "10", "--retries", "1", "--fragment-retries", "1")
}

func (y YouTube) cacheCover(ctx context.Context, url, target string) bool {
	if validCover(target) {
		return true
	}
	dir := filepath.Dir(target)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return false
	}
	work, err := os.MkdirTemp(dir, ".musigo-")
	if err != nil {
		return false
	}
	defer os.RemoveAll(work)

	args := append(y.downloadArgs(), "--skip-download", "--write-thumbnail", "--convert-thumbnails", "jpg",
		"--output", "cover.%(ext)s", "--", url)
	result, err := process.Dir(work).Quietly().Timeout(30*time.Second).Run(ctx, "yt-dlp", args...)
	cover := filepath.Join(work, "cover.jpg")
	if err != nil || !result.Successful() || !validCover(cover) {
		return false
	}
	_ = publishFile(cover, target)
	return validCover(target)
}

func reuseMP3(ctx context.Context, target, cover string) (bool, error) {
	// A previous run may have published the file just before the database write.
	if !isMP3(ctx, target) {
		return false, errors.New("Could not verify the existing MP3. Check that the media tools are available. If the file is damaged, move it out of Musigo and retry.")
	}
	return validCover(cover), nil
}

func isMP3(ctx context.Context, path string) bool {
	if !regularFile(path) {
		return false
	}
	out := limitedOutput{limit: 1024}
	result, err := process.Quietly().Stdout(&out).Timeout(15*time.Second).Run(ctx, "ffprobe",
		"-v", "error", "-protocol_whitelist", "file", "-select_streams", "a:0",
		"-show_entries", "stream=codec_name:format=format_name", "-of", "default=nw=1:nk=1", path)
	return err == nil && result.Successful() && slices.Equal(strings.Fields(out.String()), []string{"mp3", "mp3"})
}

func validCover(path string) bool {
	if !regularFile(path) {
		return false
	}
	file, err := os.Open(path)
	if err != nil {
		return false
	}
	defer file.Close()
	_, err = jpeg.DecodeConfig(file)
	return err == nil
}
