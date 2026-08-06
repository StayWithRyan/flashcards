using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Move;

public class MoveEndpoint(ISender sender) : Endpoint<MoveRequest>
{
    public override void Configure()
    {
        Patch("/flashcards/{Id}/move");
    }

    public override async Task HandleAsync(MoveRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new MoveFlashcardCommand(req.Id, req.TopicId), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record MoveRequest(Guid Id, Guid TopicId);
