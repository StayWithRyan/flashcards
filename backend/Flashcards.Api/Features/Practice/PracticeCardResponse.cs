using System.Text.Json.Nodes;

namespace Flashcards.Api.Features.Practice;

/// <summary>
/// One card of a session: the toggle's own summary line, and its descendants assembled into the
/// editor's document shape so the answer keeps the structure it was written with.
/// </summary>
public sealed record PracticeCardResponse(Guid BlockId, string Question, JsonObject Answer);
