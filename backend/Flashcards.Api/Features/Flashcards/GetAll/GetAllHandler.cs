using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Flashcards.GetAll;

public class GetAllHandler(FlashcardsDbContext db) : IRequestHandler<GetAllFlashcardsQuery, Result<List<FlashcardResponse>>>
{
    public async Task<Result<List<FlashcardResponse>>> Handle(GetAllFlashcardsQuery request, CancellationToken cancellationToken)
    {
        var cards = await db.Flashcards
            .AsNoTracking()
            .OrderBy(f => f.TopicId).ThenBy(f => f.SortOrder)
            .ToListAsync(cancellationToken);

        return cards.Select(c => c.ToResponse()).ToList();
    }
}
