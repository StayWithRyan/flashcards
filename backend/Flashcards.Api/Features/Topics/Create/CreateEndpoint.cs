using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Topics.Create;

public class CreateEndpoint(ISender sender) : Endpoint<CreateRequest>
{
    public override void Configure()
    {
        Post("/topics");
    }

    public override async Task HandleAsync(CreateRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new CreateTopicCommand(req.Name, req.ParentId), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record CreateRequest(string Name, Guid? ParentId);
