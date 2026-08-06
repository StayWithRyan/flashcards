using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Topics.Delete;

public class DeleteEndpoint(ISender sender) : Endpoint<DeleteRequest>
{
    public override void Configure()
    {
        Delete("/topics/{Id}");
    }

    public override async Task HandleAsync(DeleteRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new DeleteTopicCommand(req.Id), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record DeleteRequest(Guid Id);
