using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Create;

public record CreateFlashcardCommand(Guid TopicId, string Question, string Answer, string? FullNote) : IRequest<Result<FlashcardResponse>>;
