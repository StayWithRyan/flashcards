namespace Flashcards.Api.Domain.Entities;

public class Topic
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public Guid? ParentId { get; private set; }

    public Topic? Parent { get; private set; }
    public ICollection<Topic> Subtopics { get; private set; } = [];
    public ICollection<Flashcard> Flashcards { get; private set; } = [];

    private Topic() { }

    public static Topic Create(string name, Guid? parentId)
    {
        return new Topic
        {
            Id = Guid.NewGuid(),
            Name = name.Trim(),
            ParentId = parentId
        };
    }

    public void Rename(string name)
    {
        Name = name.Trim();
    }

    public void MoveTo(Guid? parentId)
    {
        ParentId = parentId;
    }
}
