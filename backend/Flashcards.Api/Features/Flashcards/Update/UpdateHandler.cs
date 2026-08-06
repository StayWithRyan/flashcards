using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards.Update;

public class UpdateHandler(FlashcardsDbContext db) : IRequestHandler<UpdateFlashcardCommand, Result<FlashcardResponse>>
{
    public async Task<Result<FlashcardResponse>> Handle(UpdateFlashcardCommand request, CancellationToken cancellationToken)
    {
        var card = await db.Flashcards.FirstOrDefaultAsync(f => f.Id == request.Id, cancellationToken);
        if (card is null)
        {
            return Result<FlashcardResponse>.Failure<FlashcardResponse>(FlashcardErrors.NotFound(request.Id));
        }

        card.Update(request.Question, request.Answer, request.FullNote);
        await db.SaveChangesAsync(cancellationToken);

        return card.ToResponse();
    }
}
