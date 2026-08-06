using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics.Rename;

public class RenameHandler(FlashcardsDbContext db) : IRequestHandler<RenameTopicCommand, Result<TopicResponse>>
{
    public async Task<Result<TopicResponse>> Handle(RenameTopicCommand request, CancellationToken cancellationToken)
    {
        var topic = await db.Topics.FirstOrDefaultAsync(t => t.Id == request.Id, cancellationToken);
        if (topic is null)
        {
            return Result<TopicResponse>.Failure<TopicResponse>(TopicErrors.NotFound(request.Id));
        }

        topic.Rename(request.Name);
        await db.SaveChangesAsync(cancellationToken);

        return new TopicResponse(topic.Id, topic.Name, topic.ParentId);
    }
}
