using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics;

public sealed record RenameTopicRequest(Guid Id, string Name);

public sealed class RenameTopicValidator : Validator<RenameTopicRequest>
{
    public RenameTopicValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
    }
}

public sealed class RenameTopicEndpoint(FlashcardsDbContext db) : Endpoint<RenameTopicRequest>
{
    public override void Configure()
    {
        Put("/topics/{Id}");
    }

    public override async Task HandleAsync(RenameTopicRequest req, CancellationToken ct)
    {
        var result = await RenameAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<TopicResponse>> RenameAsync(RenameTopicRequest req, CancellationToken ct)
    {
        var topic = await db.Topics.FirstOrDefaultAsync(t => t.Id == req.Id, ct);
        if (topic is null)
        {
            return TopicErrors.NotFound(req.Id);
        }

        topic.Rename(req.Name);
        await db.SaveChangesAsync(ct);

        return new TopicResponse(topic.Id, topic.Name, topic.ParentId);
    }
}
