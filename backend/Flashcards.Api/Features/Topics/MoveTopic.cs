using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics;

public sealed record MoveTopicRequest(Guid Id, Guid? ParentId);

public sealed class MoveTopicEndpoint(FlashcardsDbContext db) : Endpoint<MoveTopicRequest>
{
    public override void Configure()
    {
        Patch("/topics/{Id}/move");
    }

    public override async Task HandleAsync(MoveTopicRequest req, CancellationToken ct)
    {
        var result = await MoveAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<TopicResponse>> MoveAsync(MoveTopicRequest req, CancellationToken ct)
    {
        var topic = await db.Topics.FirstOrDefaultAsync(t => t.Id == req.Id, ct);
        if (topic is null)
        {
            return TopicErrors.NotFound(req.Id);
        }

        if (req.ParentId.HasValue)
        {
            if (req.ParentId.Value == req.Id)
            {
                return TopicErrors.CannotMoveIntoOwnSubtree;
            }

            var parentExists = await db.Topics.AnyAsync(t => t.Id == req.ParentId.Value, ct);
            if (!parentExists)
            {
                return TopicErrors.ParentNotFound(req.ParentId.Value);
            }

            var allTopics = await db.Topics.Select(t => new { t.Id, t.ParentId }).ToListAsync(ct);
            var descendantIds = TopicTree.DescendantIdsIncludingSelf(
                allTopics.Select(t => (t.Id, t.ParentId)).ToList(), req.Id);
            if (descendantIds.Contains(req.ParentId.Value))
            {
                return TopicErrors.CannotMoveIntoOwnSubtree;
            }
        }

        topic.MoveTo(req.ParentId);
        await db.SaveChangesAsync(ct);

        return new TopicResponse(topic.Id, topic.Name, topic.ParentId);
    }
}
