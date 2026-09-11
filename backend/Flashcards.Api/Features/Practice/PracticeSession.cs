using System.Text.Json.Nodes;
using Flashcards.Api.Domain.Entities;
using Flashcards.Api.Features.Pages;
using Microsoft.Data.SqlClient;

namespace Flashcards.Api.Features.Practice;

/// <summary>
/// One block of a session, tagged with the card whose subtree it came from. A toggle nested inside
/// another appears twice — once inside the outer card's answer, once as the root of its own card.
/// </summary>
public sealed class SessionBlockRow
{
    public Guid CardBlockId { get; set; }
    public long CardSequence { get; set; }
    public Guid Id { get; set; }
    public Guid PageId { get; set; }
    public Guid? ParentBlockId { get; set; }
    public string Type { get; set; } = string.Empty;
    public int Ordinal { get; set; }
    public string Content { get; set; } = string.Empty;
}

/// <summary>
/// A session's cards and their answers, fetched in one recursive query each. Answers are read from
/// the toggles' descendants every time rather than kept on the flashcard state, so a card's text
/// has nowhere to go stale.
/// </summary>
public static class PracticeSession
{
    private const string ToggleType = "toggle";

    /// <summary>
    /// Walks down from each card in <c>Roots</c> to its answer, carrying the card's identity and
    /// position along so the rows can be grouped back into cards afterwards. The walk stops at a
    /// nested toggle: that toggle is a card of its own, so only its question belongs in this
    /// answer, and its own body arrives under its own root.
    /// </summary>
    private const string SubtreeDescent = $"""
        ,
        Subtree AS (
            SELECT CardBlockId, CardSequence, Id, PageId, ParentBlockId, Type, Ordinal, Content
            FROM Roots
            UNION ALL
            SELECT a.CardBlockId, a.CardSequence, b.Id, b.PageId, b.ParentBlockId, b.Type, b.Ordinal, b.Content
            FROM Blocks b
            INNER JOIN Subtree a ON b.ParentBlockId = a.Id
                AND (a.Id = a.CardBlockId OR a.Type <> '{ToggleType}')
        )
        SELECT CardBlockId, CardSequence, Id, PageId, ParentBlockId, Type, Ordinal, Content
        FROM Subtree
        """;

    /// <summary>Everything due across the workspace, soonest review first.</summary>
    public const string DueSql = $"""
        WITH Roots AS (
            SELECT b.Id AS CardBlockId,
                   ROW_NUMBER() OVER (ORDER BY s.NextReviewAt, b.Id) AS CardSequence,
                   b.Id, b.PageId, b.ParentBlockId, b.Type, b.Ordinal, b.Content
            FROM Blocks b
            INNER JOIN FlashcardStates s ON s.BlockId = b.Id
            WHERE b.Type = '{ToggleType}' AND s.NextReviewAt <= @now
        )
        """ + SubtreeDescent;

    /// <summary>
    /// Every card in a run of pages, due or not, in document order. The ordinals alone don't give
    /// that order — a block's position is its whole ancestry — so the walk builds a sortable path
    /// down the block tree, and the pages are numbered by the caller in the order they're read in.
    /// </summary>
    public static string PageSql(int pageCount) => $"""
        WITH SessionPages AS (
            SELECT * FROM (VALUES {PagePositions(pageCount)}) AS v(PageId, Position)
        ),
        Walk AS (
            SELECT b.Id, b.PageId, b.Type,
                   CAST(RIGHT(CONCAT('0000000000', b.Ordinal), 10) AS varchar(900)) AS Path
            FROM Blocks b
            INNER JOIN SessionPages sp ON sp.PageId = b.PageId
            WHERE b.ParentBlockId IS NULL
            UNION ALL
            SELECT b.Id, b.PageId, b.Type,
                   CAST(CONCAT(w.Path, '.', RIGHT(CONCAT('0000000000', b.Ordinal), 10)) AS varchar(900))
            FROM Blocks b
            INNER JOIN Walk w ON b.ParentBlockId = w.Id
        ),
        Roots AS (
            SELECT b.Id AS CardBlockId,
                   ROW_NUMBER() OVER (ORDER BY sp.Position, w.Path) AS CardSequence,
                   b.Id, b.PageId, b.ParentBlockId, b.Type, b.Ordinal, b.Content
            FROM Walk w
            INNER JOIN Blocks b ON b.Id = w.Id
            INNER JOIN FlashcardStates s ON s.BlockId = w.Id
            INNER JOIN SessionPages sp ON sp.PageId = w.PageId
            WHERE w.Type = '{ToggleType}'
        )
        """ + SubtreeDescent;

    public static SqlParameter[] PageParameters(IReadOnlyList<Guid> pageIdsInReadingOrder) =>
        [.. pageIdsInReadingOrder.Select((id, i) => new SqlParameter($"@p{i}", id))];

    private static string PagePositions(int pageCount) =>
        string.Join(", ", Enumerable.Range(0, pageCount).Select(i => $"(@p{i}, {i})"));

    public static List<PracticeCardResponse> ToCards(IReadOnlyList<SessionBlockRow> rows)
    {
        return [.. rows
            .GroupBy(r => r.CardBlockId)
            .OrderBy(card => card.First().CardSequence)
            .Select(card => new PracticeCardResponse(
                card.Key,
                QuestionOf(card.First(r => r.Id == card.Key).Content),
                DocumentAssembly.Assemble(
                    [.. card.Select(r => Block.Create(r.Id, r.PageId, r.ParentBlockId, r.Type, r.Ordinal, r.Content))],
                    card.Key)))];
    }

    /// <summary>A toggle's summary line, flattened: the question is one line of text.</summary>
    private static string QuestionOf(string storedContent)
    {
        var inline = (JsonNode.Parse(storedContent) as JsonObject)?["content"] as JsonArray;
        return string.Concat(inline?.OfType<JsonObject>().Select(n => n["text"]?.GetValue<string>() ?? string.Empty) ?? []);
    }
}
