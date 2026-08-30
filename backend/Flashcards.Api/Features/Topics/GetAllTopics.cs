using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics;

public sealed class GetAllTopicsEndpoint(FlashcardsDbContext db) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/topics");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var result = await GetAllAsync(ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<List<TopicResponse>>> GetAllAsync(CancellationToken ct)
    {
        var topics = await db.Topics
            .AsNoTracking()
            .Select(t => new TopicResponse(t.Id, t.Name, t.ParentId))
            .ToListAsync(ct);

        return topics;
    }
}
