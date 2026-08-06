using Flashcards.Api.Common;

namespace Flashcards.Api.Features.Topics;

public static class TopicErrors
{
    public static CustomError NotFound(Guid id) => new NotFoundError($"Topic with id '{id}' was not found.");

    public static CustomError ParentNotFound(Guid parentId) => new NotFoundError($"Parent topic with id '{parentId}' was not found.");

    public static readonly CustomError CannotMoveIntoOwnSubtree =
        new("Topic.InvalidParent", "A topic can't be moved into itself or one of its own subtopics.");
}
