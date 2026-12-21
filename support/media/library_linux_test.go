package media

import (
	"os"
	"path/filepath"
	"testing"
)

func TestMusicDirectoryReadsXDGUserDirsWithoutAShell(t *testing.T) {
	home, config := t.TempDir(), t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("XDG_CONFIG_HOME", config)
	path := filepath.Join(config, "user-dirs.dirs")
	for _, tc := range []struct{ text, want string }{
		{`# XDG_MUSIC_DIR="/ignored"`, filepath.Join(home, "Music")},
		{`XDG_MUSIC_DIR="$HOME/Audio & Music"`, filepath.Join(home, "Audio & Music")},
		{`XDG_MUSIC_DIR="$HOME/"`, home},
		{`XDG_MUSIC_DIR="/media/My \"Music\"/\$records"`, `/media/My "Music"/$records`},
		{`XDG_MUSIC_DIR="/media/$(not executed)"`, "/media/$(not executed)"},
		{`XDG_MUSIC_DIR="relative"`, ""},
	} {
		if err := os.WriteFile(path, []byte(tc.text), 0o600); err != nil {
			t.Fatal(err)
		}
		got, err := MusicDirectory()
		if got != tc.want || (tc.want == "") != (err != nil) {
			t.Errorf("%q: got %q, %v, want %q", tc.text, got, err, tc.want)
		}
	}
}
