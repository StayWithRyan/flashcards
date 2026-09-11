using Flashcards.Api.Common;

namespace Flashcards.Api.Features.Pages;

public static class DocumentErrors
{
    // Content has one source of truth and it is the editor, so the server refuses a broken
    // document rather than repairing it — a client-side id bug should be an obvious failed
    // save, not the silent corruption of a block's identity.
    public static CustomError DuplicateBlockId(Guid id) =>
        new("Document.DuplicateBlockId", $"Block id '{id}' appears more than once in the document.");

    public static readonly CustomError BlockWithoutId =
        new("Document.BlockWithoutId", "Every block in the document must carry a blockId attribute.");

    public static readonly CustomError BlockWithoutType =
        new("Document.BlockWithoutType", "Every block in the document must carry a type.");

    public static readonly CustomError MissingDocument =
        new("Document.Missing", "A document is required.");
}
