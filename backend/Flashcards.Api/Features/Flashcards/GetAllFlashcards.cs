using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards;

public sealed class GetAllFlashcardsEndpoint(FlashcardsDbContext db) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/flashcards");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var result = await GetAllAsync(ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<List<FlashcardResponse>>> GetAllAsync(CancellationToken ct)
    {
        var cards = await db.Flashcards
            .AsNoTracking()
            .OrderBy(f => f.TopicId).ThenBy(f => f.SortOrder)
            .ToListAsync(ct);

        return cards.Select(c => c.ToResponse()).ToList();
    }
}
