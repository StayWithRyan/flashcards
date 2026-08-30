using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Domain.Entities;
using FastEndpoints;

namespace Flashcards.Api.Features.Flashcards;

public sealed record PracticeFlashcardRequest(Guid Id, Rating Rating);

public sealed class PracticeFlashcardEndpoint(FlashcardsDbContext db) : Endpoint<PracticeFlashcardRequest>
{
    public override void Configure()
    {
        Post("/flashcards/{Id}/practice");
    }

    public override async Task HandleAsync(PracticeFlashcardRequest req, CancellationToken ct)
    {
        var result = await PracticeAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<FlashcardResponse>> PracticeAsync(PracticeFlashcardRequest req, CancellationToken ct)
    {
        var card = await db.Flashcards.FindAsync([req.Id], ct);
        if (card is null)
        {
            return FlashcardErrors.NotFound(req.Id);
        }

        card.RecordPractice(req.Rating);
        await db.SaveChangesAsync(ct);

        return card.ToResponse();
    }
}
