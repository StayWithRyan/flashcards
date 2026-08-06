using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Move;

public record MoveFlashcardCommand(Guid Id, Guid TopicId) : IRequest<Result<FlashcardResponse>>;
