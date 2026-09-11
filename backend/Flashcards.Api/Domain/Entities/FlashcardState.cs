namespace Flashcards.Api.Domain.Entities;

/// <summary>
/// The scheduling for one flashcard, keyed by its toggle's Block Id. Holds no content: the
/// question and answer are the toggle and its descendants, read at practice time.
/// </summary>
public class FlashcardState
{
    public Guid BlockId { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? LastPracticedAt { get; private set; }
    public DateTime NextReviewAt { get; private set; }
    public int RepetitionCount { get; private set; }
    public double EaseFactor { get; private set; } = 2.5;
    public double IntervalDays { get; private set; }
    public Rating? LastRating { get; private set; }

    private FlashcardState() { }

    public static FlashcardState Create(Guid blockId)
    {
        var now = DateTime.UtcNow;
        return new FlashcardState
        {
            BlockId = blockId,
            CreatedAt = now,
            NextReviewAt = now // due immediately
        };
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
