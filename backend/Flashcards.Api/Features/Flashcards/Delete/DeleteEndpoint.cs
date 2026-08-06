using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Delete;

public class DeleteEndpoint(ISender sender) : Endpoint<DeleteRequest>
{
    public override void Configure()
    {
        Delete("/flashcards/{Id}");
    }

    public override async Task HandleAsync(DeleteRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new DeleteFlashcardCommand(req.Id), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record DeleteRequest(Guid Id);
