namespace Flashcards.Api.Features.Pages;

public record PageResponse(Guid Id, string Title, Guid? ParentId);
