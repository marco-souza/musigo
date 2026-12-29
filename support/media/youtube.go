package media

import (
	"bytes"
	"context"
	"encoding/json/v2"
	"errors"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/process"
)

var (
	playlistIDPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{10,100}$`)
	videoIDPattern    = regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`)
	hiddenVideos      = regexp.MustCompile(`(?i)(?:([\d,]+) )?unavailable videos? (?:is|are|will be) hidden`)

	errIncompletePlaylist = errors.New("YouTube did not return a complete playlist. Retry the check.")
)

func ValidPlaylistID(id string) bool { return playlistIDPattern.MatchString(id) }
func ValidVideoID(id string) bool    { return videoIDPattern.MatchString(id) }

type YouTube struct {
	BraveCookies bool
}

// Args applies the common yt-dlp defaults. Only pass validated source URLs and app-owned options.
func (y YouTube) Args() []string {
	args := []string{"--ignore-config", "--no-plugin-dirs", "--no-cache-dir", "--no-js-runtimes", "--js-runtimes", "node"}
	if y.BraveCookies {
		args = append(args, "--cookies-from-browser", "brave")
	}
	return args
}

func (y YouTube) VideoTitle(ctx context.Context, id string) (string, error) {
	if !ValidVideoID(id) {
		return "", errors.New("The saved YouTube video ID is invalid.")
	}
	args := append(y.downloadArgs(), "--simulate", "--print", "%(id)s", "--print", "%(title)s",
		"--", "https://www.youtube.com/watch?v="+id)
	out := limitedOutput{limit: 4096}
	result, err := process.Quietly().Stdout(&out).Timeout(time.Minute).Run(ctx, "yt-dlp", args...)
	if errors.Is(err, exec.ErrNotFound) {
		return "", errors.New("yt-dlp was not found. Start Musigo through mise and retry.")
	}
	got, title, _ := strings.Cut(out.String(), "\n")
	title = strings.TrimSpace(title)
	if err != nil || !result.Successful() || out.overflow || strings.TrimSpace(got) != id || title == "" {
		return "", errors.New("Could not read the video title. Check that the video is accessible and retry.")
	}
	return title, nil
}

type Playlist struct {
	Title   string
	Entries []Entry
}

type Entry struct {
	VideoID     string
	Title       string
	Unavailable bool
}

const maxPlaylistEntries = 5000

func (y YouTube) Playlist(ctx context.Context, id string) (Playlist, error) {
	if !ValidPlaylistID(id) {
		return Playlist{}, errors.New("The saved YouTube playlist ID is invalid.")
	}

	playlist, stderr, err := y.readPlaylist(ctx, id, 0)
	if err != nil {
		return Playlist{}, err
	}
	warning := hiddenVideos.FindSubmatch(stderr)
	if warning == nil {
		return playlist, nil
	}
	count, err := strconv.Atoi(strings.ReplaceAll(string(warning[1]), ",", ""))
	placeholders := 0
	for _, entry := range playlist.Entries {
		if entry.Title == "" {
			placeholders++
		}
	}
	if err != nil || count < placeholders || count > len(playlist.Entries) {
		return Playlist{}, errIncompletePlaylist
	}
	if count == placeholders {
		return playlist, nil
	}

	// A blocked video can retain its title. Compare against the view that omits hidden videos.
	visible, _, err := y.readPlaylist(ctx, id, count)
	if err != nil || len(visible.Entries)+count != len(playlist.Entries) || !markHiddenEntries(playlist.Entries, visible.Entries) {
		return Playlist{}, errIncompletePlaylist
	}
	return playlist, nil
}

func (y YouTube) readPlaylist(ctx context.Context, id string, hidden int) (Playlist, []byte, error) {
	// Ask for one extra entry so a capped response can't look like a complete playlist.
	args := append(y.Args(), "--flat-playlist", "--dump-single-json", "--simulate", "--abort-on-error",
		"--socket-timeout", "10", "--extractor-retries", "1", "--extractor-args", "youtube:raise_incomplete_data;lang=en",
		"--playlist-items", "1:"+strconv.Itoa(maxPlaylistEntries+1))
	if hidden > 0 {
		args = append(args, "--compat-options", "no-youtube-unavailable-videos")
	}
	args = append(args, "--", "https://www.youtube.com/playlist?list="+id)
	stdout, stderr := limitedOutput{limit: 32 << 20}, limitedOutput{limit: 128 << 10}
	res, err := process.Quietly().Stdout(&stdout).Stderr(&stderr).Timeout(time.Minute).Run(ctx, "yt-dlp", args...)
	_, timedOut := errors.AsType[*process.TimeoutError](err)
	switch {
	case stdout.overflow || stderr.overflow:
		return Playlist{}, nil, errIncompletePlaylist
	case errors.Is(err, exec.ErrNotFound):
		return Playlist{}, nil, errors.New("yt-dlp was not found. Start Musigo through mise and retry.")
	case timedOut:
		return Playlist{}, nil, errors.New("The YouTube check timed out. Retry the check.")
	case err != nil || !res.Successful():
		return Playlist{}, nil, errors.New("Could not check YouTube. Verify the playlist is accessible and retry.")
	}
	playlist, err := parsePlaylist(stdout.Bytes(), id, hidden)
	return playlist, stderr.Bytes(), err
}

func markHiddenEntries(full, visible []Entry) bool {
	visibleIDs := make(map[string]bool, len(visible))
	for _, entry := range visible {
		visibleIDs[entry.VideoID] = true
	}
	// Require the same order and all occurrences of each visible ID; partial duplicates are ambiguous.
	next := 0
	for i, entry := range full {
		if !visibleIDs[entry.VideoID] {
			full[i].Unavailable = true
			continue
		}
		if entry.Title == "" || next == len(visible) || entry.VideoID != visible[next].VideoID {
			return false
		}
		next++
	}
	return next == len(visible)
}

type limitedOutput struct {
	bytes.Buffer
	limit    int
	overflow bool
}

func (b *limitedOutput) Write(p []byte) (int, error) {
	if len(p) > b.limit-b.Len() {
		b.overflow = true
		return 0, errIncompletePlaylist
	}
	return b.Buffer.Write(p)
}

func parsePlaylist(data []byte, id string, hidden int) (Playlist, error) {
	var result struct {
		Type             string `json:"_type"`
		ID               string `json:"id"`
		Title            string `json:"title"`
		Count            *int   `json:"playlist_count"`
		RequestedEntries []int  `json:"requested_entries"`
		Entries          []struct {
			ID           string `json:"id"`
			Extractor    string `json:"ie_key"`
			Title        string `json:"title"`
			Availability string `json:"availability"`
			LiveStatus   string `json:"live_status"`
		} `json:"entries"`
	}
	if err := json.Unmarshal(data, &result); err != nil || result.Type != "playlist" || result.ID != id ||
		result.Entries == nil || result.Count == nil || *result.Count != len(result.Entries)+hidden ||
		*result.Count > maxPlaylistEntries || strings.TrimSpace(result.Title) == "" {
		return Playlist{}, errIncompletePlaylist
	}
	if hidden == 0 && result.RequestedEntries != nil || hidden > 0 && len(result.RequestedEntries) != len(result.Entries) {
		return Playlist{}, errIncompletePlaylist
	}
	for i, position := range result.RequestedEntries {
		if position != i+1 {
			return Playlist{}, errIncompletePlaylist
		}
	}
	playlist := Playlist{Title: strings.TrimSpace(result.Title), Entries: make([]Entry, 0, len(result.Entries))}
	for _, item := range result.Entries {
		if item.Extractor != "Youtube" || !ValidVideoID(item.ID) {
			return Playlist{}, errIncompletePlaylist
		}
		title := strings.TrimSpace(item.Title)
		switch strings.Trim(strings.ToLower(title), "[]") {
		case "private video", "deleted video", "unavailable video", "video unavailable":
			title = ""
		}
		available := item.Availability == "" || item.Availability == "public" || item.Availability == "unlisted"
		playlist.Entries = append(playlist.Entries, Entry{
			VideoID: item.ID, Title: title,
			Unavailable: title == "" || !available || item.LiveStatus == "is_live" || item.LiveStatus == "is_upcoming",
		})
	}
	return playlist, nil
}
