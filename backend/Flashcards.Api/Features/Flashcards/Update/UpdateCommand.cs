using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Update;

public record UpdateFlashcardCommand(Guid Id, string Question, string Answer, string? FullNote) : IRequest<Result<FlashcardResponse>>;
