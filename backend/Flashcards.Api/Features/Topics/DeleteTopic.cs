using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics;

public sealed record DeleteTopicRequest(Guid Id);

public sealed class DeleteTopicEndpoint(FlashcardsDbContext db) : Endpoint<DeleteTopicRequest>
{
    public override void Configure()
    {
        Delete("/topics/{Id}");
    }

    public override async Task HandleAsync(DeleteTopicRequest req, CancellationToken ct)
    {
        var result = await DeleteAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result> DeleteAsync(DeleteTopicRequest req, CancellationToken ct)
    {
        var exists = await db.Topics.AnyAsync(t => t.Id == req.Id, ct);
        if (!exists)
        {
            return TopicErrors.NotFound(req.Id);
        }

        var allTopics = await db.Topics.Select(t => new { t.Id, t.ParentId }).ToListAsync(ct);
        var idsToDelete = TopicTree.DescendantIdsIncludingSelf(
            allTopics.Select(t => (t.Id, t.ParentId)).ToList(), req.Id);

        // Load the subtree as tracked entities and remove them all — EF orders the DELETE
        // statements correctly (children before parents) since the self-referencing FK is
        // Restrict, not Cascade. Each topic's own flashcards cascade-delete at the DB level.
        var topicsToDelete = await db.Topics.Where(t => idsToDelete.Contains(t.Id)).ToListAsync(ct);
        db.Topics.RemoveRange(topicsToDelete);
        await db.SaveChangesAsync(ct);

        return Result.Success();
    }
}
