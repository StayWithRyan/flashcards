using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Features.Topics;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards.Move;

public class MoveHandler(FlashcardsDbContext db) : IRequestHandler<MoveFlashcardCommand, Result<FlashcardResponse>>
{
    public async Task<Result<FlashcardResponse>> Handle(MoveFlashcardCommand request, CancellationToken cancellationToken)
    {
        var card = await db.Flashcards.FirstOrDefaultAsync(f => f.Id == request.Id, cancellationToken);
        if (card is null)
        {
            return Result<FlashcardResponse>.Failure<FlashcardResponse>(FlashcardErrors.NotFound(request.Id));
        }

        var topicExists = await db.Topics.AnyAsync(t => t.Id == request.TopicId, cancellationToken);
        if (!topicExists)
        {
            return Result<FlashcardResponse>.Failure<FlashcardResponse>(TopicErrors.NotFound(request.TopicId));
        }

        // Append to the end of the target topic's list.
        var maxSortOrder = await db.Flashcards
            .Where(f => f.TopicId == request.TopicId)
            .Select(f => (int?)f.SortOrder)
            .MaxAsync(cancellationToken);

        card.MoveTo(request.TopicId);
        card.Reorder((maxSortOrder ?? -1) + 1);
        await db.SaveChangesAsync(cancellationToken);

        return card.ToResponse();
    }
}
