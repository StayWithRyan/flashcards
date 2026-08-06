using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Delete;

public class DeleteHandler(FlashcardsDbContext db) : IRequestHandler<DeleteFlashcardCommand, Result>
{
    public async Task<Result> Handle(DeleteFlashcardCommand request, CancellationToken cancellationToken)
    {
        var card = await db.Flashcards.FindAsync([request.Id], cancellationToken);
        if (card is null)
        {
            return Result.Failure(FlashcardErrors.NotFound(request.Id));
        }

        db.Flashcards.Remove(card);
        await db.SaveChangesAsync(cancellationToken);

        return Result.Success();
    }
}
