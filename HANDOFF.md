# Musigo V1 Handoff

## Current state

The [V1 PRD](PRD.md) is approved. The Laravel Go + SQLite scaffold uses one Git
repo and one Go module. Mise pins Go, Node, and Lefthook. The setup in
[README.md](README.md) passed on macOS. The Go app cross-compiled for Linux
and Windows, but was not run there. The three V1 epics are not started.

## Next steps

1. Review Project Setup and [DESIGN.md](DESIGN.md) before starting feature work.
2. Implement **Add Playlist**, then **Check Updates + Sync New Tracks**, then
   **Player**. See [backlog.md](backlog.md) for the board.
3. Pin yt-dlp and FFmpeg with mise for the sync epic. Verify release assets,
   executable names, library paths, and Brave profile access on each target OS.
4. Use the PRD acceptance criteria to verify V1 before expanding scope.

## References

- [Laravel Go docs](https://laravel.com/go/docs.md)
- [SQLite setup](https://laravel.com/go/docs/0.x/installation.md)
- [Laravel Go process runner](https://laravel.com/go/docs/0.x/processes.md)
- [Mise GitHub backend](https://mise.jdx.dev/dev-tools/backends/github.html)
