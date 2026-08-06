using Flashcards.Api.Domain.Entities;

namespace Flashcards.Api.Features.Flashcards;

public record FlashcardResponse(
    Guid Id,
    Guid TopicId,
    string Question,
    string Answer,
    string? FullNote,
    int SortOrder,
    DateTime CreatedAt,
    DateTime? LastPracticedAt,
    DateTime NextReviewAt,
    int RepetitionCount,
    double EaseFactor,
    double IntervalDays,
    Rating? LastRating
);

public static class FlashcardMapping
{
    public static FlashcardResponse ToResponse(this Flashcard card) => new(
        card.Id,
        card.TopicId,
        card.Question,
        card.Answer,
        card.FullNote,
        card.SortOrder,
        card.CreatedAt,
        card.LastPracticedAt,
        card.NextReviewAt,
        card.RepetitionCount,
        card.EaseFactor,
        card.IntervalDays,
        card.LastRating
    );
}
