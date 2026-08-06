using Flashcards.Api.Common;
using Flashcards.Api.Data;
using Flashcards.Api.Features.Topics;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards.Create;

public class CreateHandler(FlashcardsDbContext db) : IRequestHandler<CreateFlashcardCommand, Result<FlashcardResponse>>
{
    public async Task<Result<FlashcardResponse>> Handle(CreateFlashcardCommand request, CancellationToken cancellationToken)
    {
        var topicExists = await db.Topics.AnyAsync(t => t.Id == request.TopicId, cancellationToken);
        if (!topicExists)
        {
            return Result<FlashcardResponse>.Failure<FlashcardResponse>(TopicErrors.NotFound(request.TopicId));
        }

        var maxSortOrder = await db.Flashcards
            .Where(f => f.TopicId == request.TopicId)
            .Select(f => (int?)f.SortOrder)
            .MaxAsync(cancellationToken);

        var card = Domain.Entities.Flashcard.Create(
            request.TopicId, request.Question, request.Answer, request.FullNote, (maxSortOrder ?? -1) + 1);

        await db.Flashcards.AddAsync(card, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        return card.ToResponse();
    }
}
