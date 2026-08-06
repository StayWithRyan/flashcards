namespace Flashcards.Api.Features.Topics;

public record TopicResponse(Guid Id, string Name, Guid? ParentId);
