using FastEndpoints;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Create;

public class CreateEndpoint(ISender sender) : Endpoint<CreateRequest>
{
    public override void Configure()
    {
        Post("/flashcards");
    }

    public override async Task HandleAsync(CreateRequest req, CancellationToken ct)
    {
        var result = await sender.Send(new CreateFlashcardCommand(req.TopicId, req.Question, req.Answer, req.FullNote), ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }
}

public record CreateRequest(Guid TopicId, string Question, string Answer, string? FullNote);
