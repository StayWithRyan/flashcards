using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Features.Topics;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards;

public sealed record MoveFlashcardRequest(Guid Id, Guid TopicId);

public sealed class MoveFlashcardEndpoint(FlashcardsDbContext db) : Endpoint<MoveFlashcardRequest>
{
    public override void Configure()
    {
        Patch("/flashcards/{Id}/move");
    }

    public override async Task HandleAsync(MoveFlashcardRequest req, CancellationToken ct)
    {
        var result = await MoveAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<FlashcardResponse>> MoveAsync(MoveFlashcardRequest req, CancellationToken ct)
    {
        var card = await db.Flashcards.FirstOrDefaultAsync(f => f.Id == req.Id, ct);
        if (card is null)
        {
            return FlashcardErrors.NotFound(req.Id);
        }

        var topicExists = await db.Topics.AnyAsync(t => t.Id == req.TopicId, ct);
        if (!topicExists)
        {
            return TopicErrors.NotFound(req.TopicId);
        }

        // Append to the end of the target topic's list.
        var maxSortOrder = await db.Flashcards
            .Where(f => f.TopicId == req.TopicId)
            .Select(f => (int?)f.SortOrder)
            .MaxAsync(ct);

        card.MoveTo(req.TopicId);
        card.Reorder((maxSortOrder ?? -1) + 1);
        await db.SaveChangesAsync(ct);

        return card.ToResponse();
    }
}
