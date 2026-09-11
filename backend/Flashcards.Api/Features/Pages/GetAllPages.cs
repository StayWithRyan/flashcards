using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed class GetAllPagesEndpoint(FlashcardsDbContext db) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/pages");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var result = await GetAllAsync(ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<List<PageTreeResponse>>> GetAllAsync(CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        // Grouped in the database so the sidebar costs two numbers per page rather than every
        // block on it. Blocks are joined but never read — nothing but the counts comes back.
        var counts = await db.Blocks
            .AsNoTracking()
            .Join(db.FlashcardStates, b => b.Id, s => s.BlockId, (b, s) => new { b.PageId, s.NextReviewAt })
            .GroupBy(x => x.PageId)
            .Select(g => new
            {
                PageId = g.Key,
                CardCount = g.Count(),
                DueCount = g.Count(x => x.NextReviewAt <= now)
            })
            .ToDictionaryAsync(x => x.PageId, ct);

        var pages = await db.Pages
            .AsNoTracking()
            .Select(p => new { p.Id, p.Title, p.ParentId })
            .ToListAsync(ct);

        return pages
            .Select(p => counts.TryGetValue(p.Id, out var c)
                ? new PageTreeResponse(p.Id, p.Title, p.ParentId, c.CardCount, c.DueCount)
                : new PageTreeResponse(p.Id, p.Title, p.ParentId, 0, 0))
            .ToList();
    }
}
