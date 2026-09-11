using Flashcards.Api.Data;
using Flashcards.Api.Domain.Entities;

namespace Flashcards.Api.Features.Pages;

/// <summary>
/// Lines an incoming Document's blocks up against the rows already stored for a page and writes
/// only what differs. Blocks whose values are unchanged are left alone, so re-saving an untouched
/// document writes nothing.
/// </summary>
public static class BlockSync
{
    public static void Apply(
        FlashcardsDbContext db,
        Guid pageId,
        List<Block> stored,
        List<IncomingBlock> incoming,
        List<FlashcardState> states)
    {
        var storedById = stored.ToDictionary(b => b.Id);
        var stateByBlockId = states.ToDictionary(s => s.BlockId);

        foreach (var block in incoming)
        {
            if (storedById.TryGetValue(block.Id, out var existing))
            {
                existing.UpdateTo(block.ParentBlockId, block.Type, block.Ordinal, block.Content);
            }
            else
            {
                db.Blocks.Add(Block.Create(block.Id, pageId, block.ParentBlockId, block.Type, block.Ordinal, block.Content));
            }

            // A toggle earns its schedule the moment it has a question, so a summary filled in
            // later starts the card then rather than never — and gives it up again when the
            // summary is cleared, because a toggle without a question is not a card.
            if (stateByBlockId.TryGetValue(block.Id, out var state))
            {
                if (!block.IsFlashcard)
                {
                    db.FlashcardStates.Remove(state);
                }
            }
            else if (block.IsFlashcard)
            {
                db.FlashcardStates.Add(FlashcardState.Create(block.Id));
            }
        }

        // Flashcard states are left alone: a toggle cut from here keeps its id when it is pasted
        // back into the same page, and its schedule has to survive the save in between.
        var incomingIds = incoming.Select(b => b.Id).ToHashSet();
        db.Blocks.RemoveRange(stored.Where(b => !incomingIds.Contains(b.Id)));
    }
}
