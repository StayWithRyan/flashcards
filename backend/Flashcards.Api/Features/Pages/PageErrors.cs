using Flashcards.Api.Common;

namespace Flashcards.Api.Features.Pages;

public static class PageErrors
{
    public static CustomError NotFound(Guid id) => new NotFoundError($"Page with id '{id}' was not found.");

    public static CustomError ParentNotFound(Guid parentId) => new NotFoundError($"Parent page with id '{parentId}' was not found.");

    public static readonly CustomError CannotMoveIntoOwnSubtree =
        new("Page.InvalidParent", "A page can't be moved into itself or one of its own descendants.");
}
