using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Practice;

public class PracticeHandler(FlashcardsDbContext db) : IRequestHandler<PracticeFlashcardCommand, Result<FlashcardResponse>>
{
    public async Task<Result<FlashcardResponse>> Handle(PracticeFlashcardCommand request, CancellationToken cancellationToken)
    {
        var card = await db.Flashcards.FindAsync([request.Id], cancellationToken);
        if (card is null)
        {
            return Result<FlashcardResponse>.Failure<FlashcardResponse>(FlashcardErrors.NotFound(request.Id));
        }

        card.RecordPractice(request.Rating);
        await db.SaveChangesAsync(cancellationToken);

        return card.ToResponse();
    }
}
