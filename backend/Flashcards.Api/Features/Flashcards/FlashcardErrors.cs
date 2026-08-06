using Flashcards.Api.Common;

namespace Flashcards.Api.Features.Flashcards;

public static class FlashcardErrors
{
    public static CustomError NotFound(Guid id) => new NotFoundError($"Flashcard with id '{id}' was not found.");

    public static readonly CustomError ReorderTargetInDifferentTopic =
        new("Flashcard.InvalidReorderTarget", "Can't reorder relative to a card in a different topic.");
}
