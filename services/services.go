package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/support/media"
)

type Services struct {
	MediaOperations *media.Operations
	Library         media.Library
	Trash           func(string) error
	YouTube         media.YouTube
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		MediaOperations: &media.Operations{},
		Trash:           media.Trash,
		Library: media.Library{
			MusicDirectory: media.MusicDirectory,
			CoverDirectory: app.Config().App.StoragePath("app", "covers"),
		},
		YouTube: media.YouTube{BraveCookies: env.Bool("MUSIGO_BRAVE_COOKIES", false)},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
