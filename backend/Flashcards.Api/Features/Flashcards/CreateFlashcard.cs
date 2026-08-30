using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Features.Topics;
using FastEndpoints;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards;

public sealed record CreateFlashcardRequest(Guid TopicId, string Question, string Answer, string? FullNote);

public sealed class CreateFlashcardValidator : Validator<CreateFlashcardRequest>
{
    public CreateFlashcardValidator()
    {
        RuleFor(x => x.TopicId).NotEmpty();
        RuleFor(x => x.Question).NotEmpty().MaximumLength(2000);
        RuleFor(x => x.Answer).NotEmpty().MaximumLength(4000);
        RuleFor(x => x.FullNote).MaximumLength(8000);
    }
}

public sealed class CreateFlashcardEndpoint(FlashcardsDbContext db) : Endpoint<CreateFlashcardRequest>
{
    public override void Configure()
    {
        Post("/flashcards");
    }

    public override async Task HandleAsync(CreateFlashcardRequest req, CancellationToken ct)
    {
        var result = await CreateAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<FlashcardResponse>> CreateAsync(CreateFlashcardRequest req, CancellationToken ct)
    {
        var topicExists = await db.Topics.AnyAsync(t => t.Id == req.TopicId, ct);
        if (!topicExists)
        {
            return TopicErrors.NotFound(req.TopicId);
        }

        var maxSortOrder = await db.Flashcards
            .Where(f => f.TopicId == req.TopicId)
            .Select(f => (int?)f.SortOrder)
            .MaxAsync(ct);

        var card = Domain.Entities.Flashcard.Create(
            req.TopicId, req.Question, req.Answer, req.FullNote, (maxSortOrder ?? -1) + 1);

        await db.Flashcards.AddAsync(card, ct);
        await db.SaveChangesAsync(ct);

        return card.ToResponse();
    }
}
