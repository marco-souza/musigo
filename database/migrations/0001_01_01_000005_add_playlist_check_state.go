package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addPlaylistCheckState(ctx context.Context) error {
	if err := schema.Alter(ctx, "playlists", func(table *schema.Blueprint) {
		table.Text("check_error").Nullable()
	}); err != nil {
		return err
	}
	if err := schema.Alter(ctx, "tracks", func(table *schema.Blueprint) {
		table.Text("download_error").Nullable()
	}); err != nil {
		return err
	}
	return schema.Alter(ctx, "playlist_memberships", func(table *schema.Blueprint) {
		table.Boolean("source_unavailable").Default(false)
	})
}
