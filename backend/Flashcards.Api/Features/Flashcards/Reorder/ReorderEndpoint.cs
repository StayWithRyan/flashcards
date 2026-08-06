using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Reorder;

public class ReorderEndpoint(ISender sender) : Endpoint<ReorderRequest>
{
    public override void Configure()
    {
        Patch("/flashcards/{Id}/reorder");
    }

    public override async Task HandleAsync(ReorderRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new ReorderFlashcardCommand(req.Id, req.BeforeId), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record ReorderRequest(Guid Id, Guid? BeforeId);
