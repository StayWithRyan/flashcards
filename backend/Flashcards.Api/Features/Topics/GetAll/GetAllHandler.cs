using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics.GetAll;

public class GetAllHandler(FlashcardsDbContext db) : IRequestHandler<GetAllTopicsQuery, Result<List<TopicResponse>>>
{
    public async Task<Result<List<TopicResponse>>> Handle(GetAllTopicsQuery request, CancellationToken cancellationToken)
    {
        var topics = await db.Topics
            .AsNoTracking()
            .Select(t => new TopicResponse(t.Id, t.Name, t.ParentId))
            .ToListAsync(cancellationToken);

        return topics;
    }
}
