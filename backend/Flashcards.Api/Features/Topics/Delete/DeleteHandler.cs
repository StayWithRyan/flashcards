using Flashcards.Api.Common;
using Flashcards.Api.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics.Delete;

public class DeleteHandler(FlashcardsDbContext db) : IRequestHandler<DeleteTopicCommand, Result>
{
    public async Task<Result> Handle(DeleteTopicCommand request, CancellationToken cancellationToken)
    {
        var exists = await db.Topics.AnyAsync(t => t.Id == request.Id, cancellationToken);
        if (!exists)
        {
            return Result.Failure(TopicErrors.NotFound(request.Id));
        }

        var allTopics = await db.Topics.Select(t => new { t.Id, t.ParentId }).ToListAsync(cancellationToken);
        var idsToDelete = TopicTree.DescendantIdsIncludingSelf(
            allTopics.Select(t => (t.Id, t.ParentId)).ToList(), request.Id);

        // Load the subtree as tracked entities and remove them all — EF orders the DELETE
        // statements correctly (children before parents) since the self-referencing FK is
        // Restrict, not Cascade. Each topic's own flashcards cascade-delete at the DB level.
        var topicsToDelete = await db.Topics.Where(t => idsToDelete.Contains(t.Id)).ToListAsync(cancellationToken);
        db.Topics.RemoveRange(topicsToDelete);
        await db.SaveChangesAsync(cancellationToken);

        return Result.Success();
    }
}
