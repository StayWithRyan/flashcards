using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Practice;

public sealed class GetDueSessionEndpoint(FlashcardsDbContext db) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/practice/due");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var result = await GetAsync(ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<List<PracticeCardResponse>>> GetAsync(CancellationToken ct)
    {
        var rows = await db.Set<SessionBlockRow>()
            .FromSqlRaw(PracticeSession.DueSql, new SqlParameter("@now", DateTime.UtcNow))
            .ToListAsync(ct);

        return PracticeSession.ToCards(rows);
    }
}
