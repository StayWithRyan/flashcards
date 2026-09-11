using System.Text.Json.Nodes;
using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed record SaveDocumentRequest(Guid Id, JsonObject? Document);

public sealed class SaveDocumentEndpoint(FlashcardsDbContext db) : Endpoint<SaveDocumentRequest>
{
    public override void Configure()
    {
        Put("/pages/{Id}/content");
    }

    public override async Task HandleAsync(SaveDocumentRequest req, CancellationToken ct)
    {
        var result = await SaveAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result> SaveAsync(SaveDocumentRequest req, CancellationToken ct)
    {
        if (req.Document is null)
        {
            return DocumentErrors.MissingDocument;
        }

        var pageExists = await db.Pages.AnyAsync(p => p.Id == req.Id, ct);
        if (!pageExists)
        {
            return PageErrors.NotFound(req.Id);
        }

        var disassembled = DocumentAssembly.Disassemble(req.Document);
        if (disassembled.IsFailure)
        {
            return disassembled.Error;
        }

        var incoming = disassembled.GetValueOrThrow();

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var stored = await db.Blocks.Where(b => b.PageId == req.Id).ToListAsync(ct);

        // Every incoming block, not only the cards: a toggle whose question has been cleared is
        // found here too, so it can give up the schedule sitting under its id.
        var incomingIds = incoming.Select(b => b.Id).ToList();
        var states = await db.FlashcardStates
            .Where(s => incomingIds.Contains(s.BlockId))
            .ToListAsync(ct);

        BlockSync.Apply(db, req.Id, stored, incoming, states);
        await db.SaveChangesAsync(ct);

        await transaction.CommitAsync(ct);

        return Result.Success();
    }
}
