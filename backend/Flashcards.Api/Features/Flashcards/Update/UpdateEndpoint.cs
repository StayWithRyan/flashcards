using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Update;

public class UpdateEndpoint(ISender sender) : Endpoint<UpdateRequest>
{
    public override void Configure()
    {
        Put("/flashcards/{Id}");
    }

    public override async Task HandleAsync(UpdateRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateFlashcardCommand(req.Id, req.Question, req.Answer, req.FullNote), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record UpdateRequest(Guid Id, string Question, string Answer, string? FullNote);
