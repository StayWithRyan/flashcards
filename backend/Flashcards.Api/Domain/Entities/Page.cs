namespace Flashcards.Api.Domain.Entities;

public class Page
{
    public Guid Id { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public Guid? ParentId { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public Page? Parent { get; private set; }
    public ICollection<Page> Children { get; private set; } = [];

    private Page() { }

    public static Page Create(string title, Guid? parentId)
    {
        var now = DateTime.UtcNow;
        return new Page
        {
            Id = Guid.NewGuid(),
            Title = title.Trim(),
            ParentId = parentId,
            CreatedAt = now,
            UpdatedAt = now
        };
    }

    public void Rename(string title)
    {
        Title = title.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    public void MoveTo(Guid? parentId)
    {
        ParentId = parentId;
        UpdatedAt = DateTime.UtcNow;
    }
}
