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

        // Looked up by Block Id rather than by page: a toggle pasted in from elsewhere brings its
        // id with it, and the schedule waiting under that id is the one it gets back.
        var flashcardIds = incoming.Where(b => b.IsFlashcard).Select(b => b.Id).ToList();
        var scheduledBlockIds = await db.FlashcardStates
            .Where(s => flashcardIds.Contains(s.BlockId))
            .Select(s => s.BlockId)
            .ToHashSetAsync(ct);

        BlockSync.Apply(db, req.Id, stored, incoming, scheduledBlockIds);
        await db.SaveChangesAsync(ct);

        await transaction.CommitAsync(ct);

        return Result.Success();
    }
}
