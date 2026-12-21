package media

import (
	"os"
	"path/filepath"
	"testing"
)

func TestPublishFileNeverReplacesAnExistingMP3(t *testing.T) {
	dir := t.TempDir()
	staged := filepath.Join(dir, "staged.mp3")
	target := filepath.Join(dir, "target.mp3")
	if err := os.WriteFile(staged, []byte("replacement"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(target, []byte("completed"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := publishFile(staged, target); err == nil {
		t.Fatal("published over existing MP3")
	}
	if got, err := os.ReadFile(target); err != nil || string(got) != "completed" {
		t.Fatalf("the completed MP3 changed: %q, %v", got, err)
	}
}

func TestMP3PathRejectsInvalidVideoIDBeforeResolvingTheMusicFolder(t *testing.T) {
	library := Library{MusicDirectory: func() (string, error) {
		t.Error("resolved the folder for an invalid ID")
		return "", nil
	}}
	if _, err := library.MP3Path("../bad.mp3"); err == nil {
		t.Fatal("accepted an invalid video ID")
	}
}
