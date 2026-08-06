namespace Flashcards.Api.Domain.Entities;

public class Flashcard
{
    public Guid Id { get; private set; }
    public Guid TopicId { get; private set; }
    public string Question { get; private set; } = string.Empty;
    public string Answer { get; private set; } = string.Empty; // shown during practice — kept short, typically bullet points, just enough to jog memory
    public string? FullNote { get; private set; } // optional full original note, revealed on demand
    public int SortOrder { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? LastPracticedAt { get; private set; }
    public DateTime NextReviewAt { get; private set; }
    public int RepetitionCount { get; private set; }
    public double EaseFactor { get; private set; } = 2.5;
    public double IntervalDays { get; private set; }
    public Rating? LastRating { get; private set; }

    public Topic Topic { get; private set; } = null!;

    private Flashcard() { }

    public static Flashcard Create(Guid topicId, string question, string answer, string? fullNote, int sortOrder)
    {
        var now = DateTime.UtcNow;
        return new Flashcard
        {
            Id = Guid.NewGuid(),
            TopicId = topicId,
            Question = question.Trim(),
            Answer = answer.Trim(),
            FullNote = string.IsNullOrWhiteSpace(fullNote) ? null : fullNote.Trim(),
            SortOrder = sortOrder,
            CreatedAt = now,
            NextReviewAt = now // due immediately
        };
    }

    public void Update(string question, string answer, string? fullNote)
    {
        Question = question.Trim();
        Answer = answer.Trim();
        FullNote = string.IsNullOrWhiteSpace(fullNote) ? null : fullNote.Trim();
    }

    public void MoveTo(Guid topicId)
    {
        TopicId = topicId;
    }

    public void Reorder(int sortOrder)
    {
        SortOrder = sortOrder;
    }

    /// <summary>
    /// Simplified spaced repetition, three ratings: Again / Hard / Good.
    /// </summary>
    public void RecordPractice(Rating rating)
    {
        var now = DateTime.UtcNow;
        LastPracticedAt = now;
        LastRating = rating;

        switch (rating)
        {
            case Rating.Again:
                RepetitionCount = 0;
                IntervalDays = 1;
                EaseFactor = Math.Max(1.3, EaseFactor - 0.2);
                break;

            case Rating.Hard:
                IntervalDays = Math.Max(1, IntervalDays * 1.2);
                EaseFactor = Math.Max(1.3, EaseFactor - 0.05);
                break;

            case Rating.Good:
                RepetitionCount++;
                EaseFactor = Math.Min(3.0, EaseFactor + 0.1);
                IntervalDays = RepetitionCount switch
                {
                    1 => 1,
                    2 => 3,
                    3 => 7,
                    _ => Math.Ceiling(IntervalDays * EaseFactor)
                };
                break;
        }

        NextReviewAt = now.AddDays(Math.Ceiling(IntervalDays));
    }
}
