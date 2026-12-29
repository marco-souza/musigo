package actions

import (
	"path/filepath"
	"strings"
	"unicode/utf8"
)

func CanExportM3U8Path(path string) bool {
	// Rekordbox did not reliably import raw or escaped # paths.
	return filepath.IsAbs(path) && utf8.ValidString(path) && !strings.ContainsAny(path, "#\r\n\x00")
}
