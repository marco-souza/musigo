package library

import (
	"context"
	"errors"
	"net/url"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
	"app/support/media"
)

type VideoSource struct {
	URL string `json:"url"`
}

func (f *VideoSource) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.URL, rule.Message(rule.Required, "Enter a YouTube video URL."), rule.Max(2048)))
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[VideoSource]()
	if err != nil {
		return web.Fail(err)
	}
	id := videoID(form.URL)
	if id == "" {
		return web.Invalid("url", "Enter a valid YouTube watch or youtu.be video URL.")
	}

	svc := services.From(r)
	release, started := svc.MediaOperations.TryStart(media.Operation{Kind: media.Download, VideoID: id, Total: 1})
	if !started {
		return web.Invalid("url", "A media operation is already running. Try again when it finishes.")
	}
	track, err := model.Query[models.Track]().WhereEq("youtube_video_id", id).First(r)
	if _, missing := errors.AsType[*db.NotFoundError](err); err != nil && !missing {
		release()
		return web.Fail(err)
	}
	if actions.TrackAudioPath(svc.Library, &track) != "" {
		release()
		inertia.Flash(r, "media_notice", "Already in library")
		return web.RedirectRoute("library.index")
	}

	r.Background(func(ctx context.Context) error {
		defer release()
		return actions.DownloadLibraryTrack(ctx, id)
	})
	return web.RedirectRoute("library.index")
}

func videoID(raw string) string {
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil || strings.ContainsAny(raw, " \t\r\n\\") {
		return ""
	}
	query, err := url.ParseQuery(u.RawQuery)
	if err != nil {
		return ""
	}
	var id string
	switch strings.ToLower(u.Host) {
	case "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com":
		if u.EscapedPath() != "/watch" || len(query["v"]) != 1 {
			return ""
		}
		id = query.Get("v")
	case "youtu.be":
		id = strings.TrimPrefix(u.EscapedPath(), "/")
	}
	if !media.ValidVideoID(id) {
		return ""
	}
	return id
}
