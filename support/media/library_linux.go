package media

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"

	"golang.org/x/sys/unix"
)

func MusicDirectory() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	config := os.Getenv("XDG_CONFIG_HOME")
	if !filepath.IsAbs(config) {
		config = filepath.Join(home, ".config")
	}
	data, err := os.ReadFile(filepath.Join(config, "user-dirs.dirs"))
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return "", err
	}
	return xdgMusicDirectory(home, string(data))
}

func xdgMusicDirectory(home, config string) (string, error) {
	for line := range strings.SplitSeq(config, "\n") {
		key, value, _ := strings.Cut(line, "=")
		if strings.TrimSpace(key) != "XDG_MUSIC_DIR" {
			continue
		}
		value = strings.TrimSpace(value)
		if len(value) < 2 || value[0] != '"' || value[len(value)-1] != '"' {
			return "", errors.New("invalid XDG_MUSIC_DIR")
		}
		value = value[1 : len(value)-1]
		if value == "$HOME" || strings.HasPrefix(value, "$HOME/") {
			return filepath.Clean(home + xdgUnescape.Replace(strings.TrimPrefix(value, "$HOME"))), nil
		}
		if !filepath.IsAbs(value) {
			return "", errors.New("XDG_MUSIC_DIR must be absolute or relative to $HOME")
		}
		return filepath.Clean(xdgUnescape.Replace(value)), nil
	}
	return filepath.Join(home, "Music"), nil
}

var xdgUnescape = strings.NewReplacer(`\\`, `\`, `\"`, `"`, `\$`, `$`, "\\`", "`")

func fileIdentity(_ string, info os.FileInfo) (string, error) {
	stat := info.Sys().(*syscall.Stat_t)
	return fmt.Sprint(stat.Dev, stat.Ino, stat.Ctim), nil
}

func Trash(path string) error {
	return exec.Command("gio", "trash", "--", path).Run()
}

func publishFile(source, target string) error {
	err := unix.Renameat2(unix.AT_FDCWD, source, unix.AT_FDCWD, target, unix.RENAME_NOREPLACE)
	if errors.Is(err, unix.ENOSYS) || errors.Is(err, unix.EOPNOTSUPP) || errors.Is(err, unix.EINVAL) {
		return os.Link(source, target)
	}
	return err
}
