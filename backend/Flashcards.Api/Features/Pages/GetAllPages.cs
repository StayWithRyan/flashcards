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

    private async Task<Result<List<PageResponse>>> GetAllAsync(CancellationToken ct)
    {
        var pages = await db.Pages
            .AsNoTracking()
            .Select(p => new PageResponse(p.Id, p.Title, p.ParentId))
            .ToListAsync(ct);

        return pages;
    }
}
