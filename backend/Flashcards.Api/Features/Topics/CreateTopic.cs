using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Topics;

public sealed record CreateTopicRequest(string Name, Guid? ParentId);

public sealed class CreateTopicValidator : Validator<CreateTopicRequest>
{
    public CreateTopicValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
    }
}

public sealed class CreateTopicEndpoint(FlashcardsDbContext db) : Endpoint<CreateTopicRequest>
{
    public override void Configure()
    {
        Post("/topics");
    }

    public override async Task HandleAsync(CreateTopicRequest req, CancellationToken ct)
    {
        var result = await CreateAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<TopicResponse>> CreateAsync(CreateTopicRequest req, CancellationToken ct)
    {
        if (req.ParentId.HasValue)
        {
            var parentExists = await db.Topics.AnyAsync(t => t.Id == req.ParentId.Value, ct);
            if (!parentExists)
            {
                return TopicErrors.ParentNotFound(req.ParentId.Value);
            }
        }

        var topic = Domain.Entities.Topic.Create(req.Name, req.ParentId);
        await db.Topics.AddAsync(topic, ct);
        await db.SaveChangesAsync(ct);

        return new TopicResponse(topic.Id, topic.Name, topic.ParentId);
    }
}
