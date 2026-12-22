package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func allowLocalPlaylists(ctx context.Context) error {
	return schema.Alter(ctx, "playlists", func(table *schema.Blueprint) {
		table.String("youtube_playlist_id").Nullable().Change()
	})
}
