using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards;

public sealed record UpdateFlashcardRequest(Guid Id, string Question, string Answer, string? FullNote);

public sealed class UpdateFlashcardValidator : Validator<UpdateFlashcardRequest>
{
    public UpdateFlashcardValidator()
    {
        RuleFor(x => x.Question).NotEmpty().MaximumLength(2000);
        RuleFor(x => x.Answer).NotEmpty().MaximumLength(4000);
        RuleFor(x => x.FullNote).MaximumLength(8000);
    }
}

public sealed class UpdateFlashcardEndpoint(FlashcardsDbContext db) : Endpoint<UpdateFlashcardRequest>
{
    public override void Configure()
    {
        Put("/flashcards/{Id}");
    }

    public override async Task HandleAsync(UpdateFlashcardRequest req, CancellationToken ct)
    {
        var result = await UpdateAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<FlashcardResponse>> UpdateAsync(UpdateFlashcardRequest req, CancellationToken ct)
    {
        var card = await db.Flashcards.FirstOrDefaultAsync(f => f.Id == req.Id, ct);
        if (card is null)
        {
            return FlashcardErrors.NotFound(req.Id);
        }

        card.Update(req.Question, req.Answer, req.FullNote);
        await db.SaveChangesAsync(ct);

        return card.ToResponse();
    }
}
