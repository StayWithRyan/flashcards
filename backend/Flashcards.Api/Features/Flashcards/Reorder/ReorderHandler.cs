using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards.Reorder;

public class ReorderHandler(FlashcardsDbContext db) : IRequestHandler<ReorderFlashcardCommand, Result>
{
    public async Task<Result> Handle(ReorderFlashcardCommand request, CancellationToken cancellationToken)
    {
        var card = await db.Flashcards.FirstOrDefaultAsync(f => f.Id == request.Id, cancellationToken);
        if (card is null)
        {
            return Result.Failure(FlashcardErrors.NotFound(request.Id));
        }

        var siblings = await db.Flashcards
            .Where(f => f.TopicId == card.TopicId)
            .OrderBy(f => f.SortOrder)
            .ToListAsync(cancellationToken);

        var ordered = siblings.Where(f => f.Id != card.Id).ToList();

        if (request.BeforeId.HasValue)
        {
            var targetIndex = ordered.FindIndex(f => f.Id == request.BeforeId.Value);
            if (targetIndex == -1)
            {
                return Result.Failure(FlashcardErrors.ReorderTargetInDifferentTopic);
            }

            ordered.Insert(targetIndex, card);
        }
        else
        {
            ordered.Add(card);
        }

        for (var i = 0; i < ordered.Count; i++)
        {
            ordered[i].Reorder(i);
        }

        await db.SaveChangesAsync(cancellationToken);

        return Result.Success();
    }
}
