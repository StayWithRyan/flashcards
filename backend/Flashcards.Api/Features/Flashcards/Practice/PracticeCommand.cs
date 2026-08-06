using Flashcards.Api.Common;
using Flashcards.Api.Domain.Entities;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Practice;

public record PracticeFlashcardCommand(Guid Id, Rating Rating) : IRequest<Result<FlashcardResponse>>;
