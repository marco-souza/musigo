package media

import (
	"errors"
	"reflect"
	"strings"
	"testing"
)

func TestParseFlatPlaylistKeepsIdentifiableUnavailableEntries(t *testing.T) {
	got, err := parsePlaylist([]byte(`{
		"_type":"playlist", "id":"PLsynthetic", "title":" A playlist ", "playlist_count":4,
		"entries":[
			{"ie_key":"Youtube","id":"Playable_01","title":" One ","availability":null},
			{"ie_key":"Youtube","id":"Missing__01","title":"[Private video]"},
			{"ie_key":"Youtube","id":"Upcoming_01","title":"Next week","live_status":"is_upcoming"},
			{"ie_key":"Youtube","id":"Private__01","title":"Members only","availability":"subscriber_only"}
		]
	}`), "PLsynthetic", 0)
	want := Playlist{Title: "A playlist", Entries: []Entry{
		{VideoID: "Playable_01", Title: "One"},
		{VideoID: "Missing__01", Unavailable: true},
		{VideoID: "Upcoming_01", Title: "Next week", Unavailable: true},
		{VideoID: "Private__01", Title: "Members only", Unavailable: true},
	}}
	if err != nil || !reflect.DeepEqual(got, want) {
		t.Fatalf("got %#v, %v; want %#v", got, err, want)
	}
}

func TestParseFlatPlaylistRejectsIncompleteResults(t *testing.T) {
	const valid = `{"_type":"playlist","id":"PLsynthetic","title":"Playlist","playlist_count":1,"entries":[{"ie_key":"Youtube","id":"Example__01","title":"One"}]}`
	for name, data := range map[string]string{
		"truncated JSON":    valid[:len(valid)-1],
		"trailing document": valid + "{}",
		"wrong playlist":    strings.Replace(valid, "PLsynthetic", "PLdifferent", 1),
		"not a playlist":    strings.Replace(valid, `"_type":"playlist"`, `"_type":"url"`, 1),
		"missing entries":   `{"_type":"playlist","id":"PLsynthetic","title":"Playlist","playlist_count":0}`,
		"missing count":     strings.Replace(valid, `"playlist_count":1,`, "", 1),
		"count mismatch":    strings.Replace(valid, `"playlist_count":1`, `"playlist_count":2`, 1),
		"explicit subset":   `{"requested_entries":[4],` + valid[1:],
		"unknown entry":     strings.Replace(valid, `{"ie_key":"Youtube","id":"Example__01","title":"One"}`, "null", 1),
		"invalid ID":        strings.Replace(valid, "Example__01", "bad&id", 1),
		"other service":     strings.Replace(valid, `"Youtube"`, `"Other"`, 1),
	} {
		t.Run(name, func(t *testing.T) {
			if _, err := parsePlaylist([]byte(data), "PLsynthetic", 0); !errors.Is(err, errIncompletePlaylist) {
				t.Fatalf("expected a safe incomplete-playlist error, got %v", err)
			}
		})
	}
}

func TestLimitedOutputRejectsOverflow(t *testing.T) {
	output := limitedOutput{limit: 4}
	if n, err := output.Write([]byte("abc")); n != 3 || err != nil {
		t.Fatalf("first write: %d, %v", n, err)
	}
	if _, err := output.Write([]byte("def")); !errors.Is(err, errIncompletePlaylist) || !output.overflow || output.Len() != 3 {
		t.Fatalf("expected overflow without extending the buffer, got %v", err)
	}
}
