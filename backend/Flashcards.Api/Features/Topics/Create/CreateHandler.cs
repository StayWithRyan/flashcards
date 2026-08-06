using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics.Create;

public class CreateHandler(FlashcardsDbContext db) : IRequestHandler<CreateTopicCommand, Result<TopicResponse>>
{
    public async Task<Result<TopicResponse>> Handle(CreateTopicCommand request, CancellationToken cancellationToken)
    {
        if (request.ParentId.HasValue)
        {
            var parentExists = await db.Topics.AnyAsync(t => t.Id == request.ParentId.Value, cancellationToken);
            if (!parentExists)
            {
                return Result<TopicResponse>.Failure<TopicResponse>(TopicErrors.ParentNotFound(request.ParentId.Value));
            }
        }

        var topic = Domain.Entities.Topic.Create(request.Name, request.ParentId);
        await db.Topics.AddAsync(topic, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        return new TopicResponse(topic.Id, topic.Name, topic.ParentId);
    }
}
