namespace Flashcards.Api.Domain.Entities;

public class Block
{
    /// <summary>The Block Id — minted by the editor, not the database, so it survives a block
    /// being cut from one page and pasted into another.</summary>
    public Guid Id { get; private set; }
    public Guid PageId { get; private set; }
    public Guid? ParentBlockId { get; private set; }
    public string Type { get; private set; } = string.Empty;
    public int Ordinal { get; private set; }

    /// <summary>The block's own attributes and inline text as JSON — never its children.</summary>
    public string Content { get; private set; } = string.Empty;

    private Block() { }

    public static Block Create(Guid id, Guid pageId, Guid? parentBlockId, string type, int ordinal, string content)
    {
        return new Block
        {
            Id = id,
            PageId = pageId,
            ParentBlockId = parentBlockId,
            Type = type,
            Ordinal = ordinal,
            Content = content
        };
    }

    public void UpdateTo(Guid? parentBlockId, string type, int ordinal, string content)
    {
        ParentBlockId = parentBlockId;
        Type = type;
        Ordinal = ordinal;
        Content = content;
    }
}
