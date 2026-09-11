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
    public static void Apply(FlashcardsDbContext db, Guid pageId, List<Block> stored, List<IncomingBlock> incoming)
    {
        var storedById = stored.ToDictionary(b => b.Id);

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
        }

        var incomingIds = incoming.Select(b => b.Id).ToHashSet();
        db.Blocks.RemoveRange(stored.Where(b => !incomingIds.Contains(b.Id)));
    }
}
