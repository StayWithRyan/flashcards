using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Domain.Entities;
using FastEndpoints;

namespace Flashcards.Api.Features.Practice;

public sealed record RateCardRequest(Guid BlockId, Rating Rating);

public sealed record CardScheduleResponse(
    Guid BlockId,
    DateTime NextReviewAt,
    double IntervalDays,
    int RepetitionCount,
    double EaseFactor);

public sealed class RateCardEndpoint(FlashcardsDbContext db) : Endpoint<RateCardRequest>
{
    public override void Configure()
    {
        Post("/practice/{BlockId}");
    }

    public override async Task HandleAsync(RateCardRequest req, CancellationToken ct)
    {
        var result = await RateAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<CardScheduleResponse>> RateAsync(RateCardRequest req, CancellationToken ct)
    {
        var state = await db.FlashcardStates.FindAsync([req.BlockId], ct);
        if (state is null)
        {
            return PracticeErrors.CardNotFound(req.BlockId);
        }

        state.RecordPractice(req.Rating);
        await db.SaveChangesAsync(ct);

        return new CardScheduleResponse(
            state.BlockId,
            state.NextReviewAt,
            state.IntervalDays,
            state.RepetitionCount,
            state.EaseFactor);
    }
}
