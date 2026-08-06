using Flashcards.Api.Domain.Entities;
using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Practice;

public class PracticeEndpoint(ISender sender) : Endpoint<PracticeRequest>
{
    public override void Configure()
    {
        Post("/flashcards/{Id}/practice");
    }

    public override async Task HandleAsync(PracticeRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new PracticeFlashcardCommand(req.Id, req.Rating), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record PracticeRequest(Guid Id, Rating Rating);
