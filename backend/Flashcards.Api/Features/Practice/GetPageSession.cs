using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Features.Pages;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Practice;

public sealed record GetPageSessionRequest(Guid Id);

public sealed class GetPageSessionEndpoint(FlashcardsDbContext db) : Endpoint<GetPageSessionRequest>
{
    public override void Configure()
    {
        Get("/practice/page/{Id}");
    }

    public override async Task HandleAsync(GetPageSessionRequest req, CancellationToken ct)
    {
        var result = await GetAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<List<PracticeCardResponse>>> GetAsync(GetPageSessionRequest req, CancellationToken ct)
    {
        var exists = await db.Pages.AnyAsync(p => p.Id == req.Id, ct);
        if (!exists)
        {
            return PageErrors.NotFound(req.Id);
        }

        var allPages = await db.Pages.AsNoTracking().Select(p => new { p.Id, p.ParentId }).ToListAsync(ct);
        var sessionPageIds = PageTree.SubtreeIdsInReadingOrder(
            [.. allPages.Select(p => (p.Id, p.ParentId))], req.Id);

        var rows = await db.Set<SessionBlockRow>()
            .FromSqlRaw(PracticeSession.PageSql(sessionPageIds.Count), PracticeSession.PageParameters(sessionPageIds))
            .ToListAsync(ct);

        return PracticeSession.ToCards(rows);
    }
}
