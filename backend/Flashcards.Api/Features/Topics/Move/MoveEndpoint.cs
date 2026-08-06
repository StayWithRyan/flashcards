using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Topics.Move;

public class MoveEndpoint(ISender sender) : Endpoint<MoveRequest>
{
    public override void Configure()
    {
        Patch("/topics/{Id}/move");
    }

    public override async Task HandleAsync(MoveRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new MoveTopicCommand(req.Id, req.ParentId), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record MoveRequest(Guid Id, Guid? ParentId);
