using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Delete;

public record DeleteFlashcardCommand(Guid Id) : IRequest<Result>;
