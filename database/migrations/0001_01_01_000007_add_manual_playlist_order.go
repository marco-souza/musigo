package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addManualPlaylistOrder(ctx context.Context) error {
	return schema.Alter(ctx, "playlists", func(table *schema.Blueprint) {
		table.Boolean("manual_order").Default(false)
	})
}
