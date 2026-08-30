using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;

namespace Flashcards.Api.Features.Flashcards;

public sealed record DeleteFlashcardRequest(Guid Id);

public sealed class DeleteFlashcardEndpoint(FlashcardsDbContext db) : Endpoint<DeleteFlashcardRequest>
{
    public override void Configure()
    {
        Delete("/flashcards/{Id}");
    }

    public override async Task HandleAsync(DeleteFlashcardRequest req, CancellationToken ct)
    {
        var result = await DeleteAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result> DeleteAsync(DeleteFlashcardRequest req, CancellationToken ct)
    {
        var card = await db.Flashcards.FindAsync([req.Id], ct);
        if (card is null)
        {
            return FlashcardErrors.NotFound(req.Id);
        }

        db.Flashcards.Remove(card);
        await db.SaveChangesAsync(ct);

        return Result.Success();
    }
}
