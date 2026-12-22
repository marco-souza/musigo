package libraryremovals

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
	"app/support/media"
)

func Show(r *web.Request) *web.Response {
	track, err := model.FromRoute[models.Track](r)
	if err != nil {
		return web.Fail(err)
	}
	preview, err := actions.PreviewLibraryRemoval(r, track)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(preview).WithHeader("Cache-Control", "no-store")
}

type ConfirmRemoval struct {
	Confirmation string `json:"confirmation"`
}

func (f *ConfirmRemoval) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Confirmation, rule.Required, rule.Size(64)))
}

func Destroy(r *web.Request) *web.Response {
	form, err := r.Validate[ConfirmRemoval]()
	if err != nil {
		return web.Fail(err)
	}
	release, started := services.From(r).MediaOperations.TryStart(media.Operation{Kind: media.Manage})
	if !started {
		return web.Invalid("confirmation", "Wait for the current media operation to finish and try again.")
	}
	defer release()
	track, err := model.FromRoute[models.Track](r)
	if err != nil {
		return web.Fail(err)
	}
	if message := actions.RemoveLibraryDownload(r, track, form.Confirmation); message != "" {
		return web.Invalid("confirmation", message)
	}
	return web.RedirectRoute("library.index")
}
