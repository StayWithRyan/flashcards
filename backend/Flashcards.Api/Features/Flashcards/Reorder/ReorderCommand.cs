using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.Reorder;

/// <summary>Moves the card to sit just before <paramref name="BeforeId"/> within its topic's list, or to the end if null.</summary>
public record ReorderFlashcardCommand(Guid Id, Guid? BeforeId) : IRequest<Result>;
