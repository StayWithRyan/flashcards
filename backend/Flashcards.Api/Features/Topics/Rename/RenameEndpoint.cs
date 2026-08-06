using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Topics.Rename;

public class RenameEndpoint(ISender sender) : Endpoint<RenameRequest>
{
    public override void Configure()
    {
        Put("/topics/{Id}");
    }

    public override async Task HandleAsync(RenameRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new RenameTopicCommand(req.Id, req.Name), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record RenameRequest(Guid Id, string Name);
