namespace Flashcards.Api.Features.Pages;

public record PageResponse(Guid Id, string Title, Guid? ParentId);

/// <summary>A page as the sidebar needs it: its place in the tree, and how much practice it holds.</summary>
public record PageTreeResponse(Guid Id, string Title, Guid? ParentId, int CardCount, int DueCount);
