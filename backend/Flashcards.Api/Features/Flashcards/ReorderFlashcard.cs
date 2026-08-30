using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards;

/// <summary>Moves the card to sit just before <paramref name="BeforeId"/> within its topic's list, or to the end if null.</summary>
public sealed record ReorderFlashcardRequest(Guid Id, Guid? BeforeId);

public sealed class ReorderFlashcardEndpoint(FlashcardsDbContext db) : Endpoint<ReorderFlashcardRequest>
{
    public override void Configure()
    {
        Patch("/flashcards/{Id}/reorder");
    }

    public override async Task HandleAsync(ReorderFlashcardRequest req, CancellationToken ct)
    {
        var result = await ReorderAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result> ReorderAsync(ReorderFlashcardRequest req, CancellationToken ct)
    {
        var card = await db.Flashcards.FirstOrDefaultAsync(f => f.Id == req.Id, ct);
        if (card is null)
        {
            return FlashcardErrors.NotFound(req.Id);
        }

        var siblings = await db.Flashcards
            .Where(f => f.TopicId == card.TopicId)
            .OrderBy(f => f.SortOrder)
            .ToListAsync(ct);

        var ordered = siblings.Where(f => f.Id != card.Id).ToList();

        if (req.BeforeId.HasValue)
        {
            var targetIndex = ordered.FindIndex(f => f.Id == req.BeforeId.Value);
            if (targetIndex == -1)
            {
                return FlashcardErrors.ReorderTargetInDifferentTopic;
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

        await db.SaveChangesAsync(ct);

        return Result.Success();
    }
}
