using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.GetAll;

public class GetAllEndpoint(ISender sender) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/flashcards");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var result = await sender.Send(new GetAllFlashcardsQuery(), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}
