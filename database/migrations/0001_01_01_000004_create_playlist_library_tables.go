package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPlaylistLibraryTables(ctx context.Context) error {
	if err := schema.Create(ctx, "playlists", func(table *schema.Blueprint) {
		table.ID()
		table.String("youtube_playlist_id").Unique()
		table.String("title")
		table.Text("artwork_url").Nullable()
		table.Timestamp("last_checked_at").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "tracks", func(table *schema.Blueprint) {
		table.ID()
		table.String("youtube_video_id").Unique()
		table.String("title")
		table.Text("artwork_url").Nullable()
		table.Timestamp("downloaded_at").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "playlist_memberships", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("playlist_id").Constrained().CascadeOnDelete()
		table.ForeignID("track_id").Constrained().RestrictOnDelete()
		table.Integer("position")
		table.Unique("playlist_id", "position")
		table.Index("track_id")
	})
}
