using Flashcards.Api.Common;

namespace Flashcards.Api.Features.Practice;

public static class PracticeErrors
{
    public static CustomError CardNotFound(Guid blockId) =>
        new NotFoundError($"No flashcard is scheduled for block '{blockId}'.");
}
