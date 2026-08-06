using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics.Move;

public class MoveHandler(FlashcardsDbContext db) : IRequestHandler<MoveTopicCommand, Result<TopicResponse>>
{
    public async Task<Result<TopicResponse>> Handle(MoveTopicCommand request, CancellationToken cancellationToken)
    {
        var topic = await db.Topics.FirstOrDefaultAsync(t => t.Id == request.Id, cancellationToken);
        if (topic is null)
        {
            return Result<TopicResponse>.Failure<TopicResponse>(TopicErrors.NotFound(request.Id));
        }

        if (request.ParentId.HasValue)
        {
            if (request.ParentId.Value == request.Id)
            {
                return Result<TopicResponse>.Failure<TopicResponse>(TopicErrors.CannotMoveIntoOwnSubtree);
            }

            var parentExists = await db.Topics.AnyAsync(t => t.Id == request.ParentId.Value, cancellationToken);
            if (!parentExists)
            {
                return Result<TopicResponse>.Failure<TopicResponse>(TopicErrors.ParentNotFound(request.ParentId.Value));
            }

            var allTopics = await db.Topics.Select(t => new { t.Id, t.ParentId }).ToListAsync(cancellationToken);
            var descendantIds = TopicTree.DescendantIdsIncludingSelf(
                allTopics.Select(t => (t.Id, t.ParentId)).ToList(), request.Id);
            if (descendantIds.Contains(request.ParentId.Value))
            {
                return Result<TopicResponse>.Failure<TopicResponse>(TopicErrors.CannotMoveIntoOwnSubtree);
            }
        }

        topic.MoveTo(request.ParentId);
        await db.SaveChangesAsync(cancellationToken);

        return new TopicResponse(topic.Id, topic.Name, topic.ParentId);
    }
}
