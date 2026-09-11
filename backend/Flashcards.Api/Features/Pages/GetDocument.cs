using System.Text.Json.Nodes;
using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed record GetDocumentRequest(Guid Id);

public sealed record DocumentResponse(JsonObject Document);

public sealed class GetDocumentEndpoint(FlashcardsDbContext db) : Endpoint<GetDocumentRequest>
{
    public override void Configure()
    {
        Get("/pages/{Id}");
    }

    public override async Task HandleAsync(GetDocumentRequest req, CancellationToken ct)
    {
        var result = await GetAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<DocumentResponse>> GetAsync(GetDocumentRequest req, CancellationToken ct)
    {
        var pageExists = await db.Pages.AnyAsync(p => p.Id == req.Id, ct);
        if (!pageExists)
        {
            return PageErrors.NotFound(req.Id);
        }

        var blocks = await db.Blocks
            .AsNoTracking()
            .Where(b => b.PageId == req.Id)
            .ToListAsync(ct);

        return new DocumentResponse(DocumentAssembly.Assemble(blocks));
    }
}
