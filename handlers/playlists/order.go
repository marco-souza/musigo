package playlists

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type MoveTrack struct {
	MembershipID int64 `json:"membership_id"`
	TrackID      int64 `json:"track_id"`
	From         int64 `json:"from"`
	To           int64 `json:"to"`
}

func (f *MoveTrack) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.MembershipID, rule.Required, rule.Min(1)),
		rule.Field(&f.TrackID, rule.Required, rule.Min(1)),
		rule.Field(&f.From, rule.Required, rule.Min(1)),
		rule.Field(&f.To, rule.Required, rule.Min(1)),
	)
}

func UpdateOrder(r *web.Request) *web.Response {
	move, err := r.Validate[MoveTrack]()
	if err != nil {
		return web.Fail(err)
	}
	return manage(r, "order", func(playlist models.Playlist) *web.Response {
		// Local removals can leave gaps, and a YouTube check can reuse a position for another track.
		positions, err := db.Select[int64](r, `select position from playlist_memberships where playlist_id = ?
			and ((id = ? and track_id = ? and position = ?) or position = ?)`,
			playlist.ID, move.MembershipID, move.TrackID, move.From, move.To)
		if err != nil {
			return web.Fail(err)
		}
		if len(positions) != 2 {
			return web.Invalid("order", "The playlist changed. Review the tracks and try again.")
		}
		if err := move.apply(r, playlist); err != nil {
			return web.Fail(err)
		}
		return web.RedirectRoute("playlists.show", &playlist)
	})
}

func (move MoveTrack) apply(ctx context.Context, playlist models.Playlist) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		// Stage the affected range below zero to avoid transient (playlist_id, position) collisions.
		if _, err := db.Exec(ctx, `update playlist_memberships set position = -position
			where playlist_id = ? and position between ? and ?`, playlist.ID, min(move.From, move.To), max(move.From, move.To)); err != nil {
			return err
		}
		shift := 1
		if move.From < move.To {
			shift = -1
		}
		if _, err := db.Exec(ctx, `update playlist_memberships
			set position = case when id = ? then ? else -position + ? end
			where playlist_id = ? and position < 0`, move.MembershipID, move.To, shift, playlist.ID); err != nil {
			return err
		}
		if !playlist.IsLocal() && !playlist.ManualOrder {
			return model.Update(ctx, &playlist, db.Values{"manual_order": true})
		}
		return nil
	})
}
