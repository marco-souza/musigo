package factories

import (
	"strings"

	"go.laravel.com/factory"

	"app/models"
)

var Playlist = factory.New(func(fake *factory.Faker) models.Playlist {
	return models.Playlist{
		YouTubePlaylistID: new("PL" + strings.ReplaceAll(fake.UUID(), "-", "")),
		Title:             fake.Sentence(),
	}
})

var Track = factory.New(func(fake *factory.Faker) models.Track {
	return models.Track{
		YouTubeVideoID: strings.ReplaceAll(fake.UUID(), "-", "")[:11],
		Title:          fake.Sentence(),
	}
})

var PlaylistMembership = factory.New(func(*factory.Faker) models.PlaylistMembership {
	return models.PlaylistMembership{Position: 1}
}).For(Playlist).For(Track)
