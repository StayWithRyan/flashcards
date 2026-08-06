using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Topics.GetAll;

public class GetAllEndpoint(ISender sender) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/topics");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var result = await sender.Send(new GetAllTopicsQuery(), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}
