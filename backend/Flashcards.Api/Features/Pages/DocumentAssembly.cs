using System.Text.Json.Nodes;
using Flashcards.Api.Common;
using Flashcards.Api.Domain.Entities;

namespace Flashcards.Api.Features.Pages;

/// <summary>One block-level node of an incoming Document, flattened out of its nesting.</summary>
/// <param name="IsFlashcard">A toggle that has a question. A blank summary is a block still being
/// written, so it gets no flashcard state; a blank body is a half-written card and gets one.</param>
public sealed record IncomingBlock(Guid Id, Guid? ParentBlockId, string Type, int Ordinal, string Content, bool IsFlashcard);

/// <summary>
/// Turns a page's Blocks into the editor's Document and back again. A node is a block when it
/// carries a blockId attribute; everything else in a block's content is its inline text.
///
/// The editor's schema wraps some blocks in nodes that hold no identity of their own — a run of
/// bullets lives inside a bulletList, and a bullet's own text lives inside a paragraph. Those
/// wrappers are stripped on the way in and rebuilt on the way out, so that one bullet is one row
/// however the editor chooses to nest it.
/// </summary>
public static class DocumentAssembly
{
    private const string BlockIdAttribute = "blockId";
    private const string ToggleType = "toggle";

    /// <summary>Nodes contributing no row: their children belong to the enclosing block.</summary>
    private static readonly HashSet<string> TransparentTypes = ["bulletList", "toggleBody"];

    /// <summary>Blocks whose own inline text sits inside a wrapped child rather than on the node.</summary>
    private static readonly Dictionary<string, string> ContentChildTypes = new()
    {
        ["listItem"] = "paragraph",
        ["toggle"] = "toggleSummary"
    };

    /// <summary>The wrapper a run of consecutive siblings is rebuilt into.</summary>
    private static readonly Dictionary<string, string> SiblingWrappers = new() { ["listItem"] = "bulletList" };

    /// <summary>The node a block's children are always rebuilt inside, however many there are.</summary>
    private static readonly Dictionary<string, string> ChildWrappers = new() { ["toggle"] = "toggleBody" };

    /// <param name="rootParentBlockId">The block whose children start the document. A page's own
    /// document starts at the blocks with no parent; a card's answer starts under its toggle.</param>
    public static JsonObject Assemble(IReadOnlyList<Block> blocks, Guid? rootParentBlockId = null)
    {
        var byParent = blocks.ToLookup(b => b.ParentBlockId);

        var content = new JsonArray();
        foreach (var node in WrapRuns(NodesUnder(byParent, rootParentBlockId)))
        {
            content.Add(node);
        }

        return new JsonObject { ["type"] = "doc", ["content"] = content };
    }

    public static Result<List<IncomingBlock>> Disassemble(JsonObject document)
    {
        var blocks = new List<IncomingBlock>();
        CustomError? failure = null;

        var rootOrdinal = 0;
        Walk(document["content"] as JsonArray, null, ref rootOrdinal);

        if (failure is not null)
        {
            return failure;
        }

        var duplicate = blocks.GroupBy(b => b.Id).FirstOrDefault(g => g.Count() > 1);
        if (duplicate is not null)
        {
            return DocumentErrors.DuplicateBlockId(duplicate.Key);
        }

        return blocks;

        void Walk(JsonArray? nodes, Guid? parentBlockId, ref int ordinal)
        {
            if (nodes is null || failure is not null)
            {
                return;
            }

            foreach (var node in nodes.OfType<JsonObject>())
            {
                if (node["type"]?.GetValue<string>() is not { Length: > 0 } type)
                {
                    failure = DocumentErrors.BlockWithoutType;
                    return;
                }

                // A wrapper's children sit at the same level as the wrapper itself, and carry on
                // the same ordinal sequence — a bullet after a paragraph is the paragraph's sibling.
                if (TransparentTypes.Contains(type))
                {
                    Walk(node["content"] as JsonArray, parentBlockId, ref ordinal);
                    if (failure is not null)
                    {
                        return;
                    }
                    continue;
                }

                var blockId = ReadBlockId(node);
                if (blockId is null)
                {
                    failure = DocumentErrors.BlockWithoutId;
                    return;
                }

                SplitContent(node, type, out var inline, out var childBlocks);

                var attrs = (node["attrs"] as JsonObject)?.DeepClone().AsObject() ?? [];
                attrs.Remove(BlockIdAttribute);

                var stored = new JsonObject();
                if (attrs.Count > 0)
                {
                    stored["attrs"] = attrs;
                }
                if (inline.Count > 0)
                {
                    stored["content"] = inline;
                }

                blocks.Add(new IncomingBlock(
                    blockId.Value,
                    parentBlockId,
                    type,
                    ordinal++,
                    stored.ToJsonString(),
                    type == ToggleType && HasText(inline)));

                var childOrdinal = 0;
                Walk(childBlocks, blockId.Value, ref childOrdinal);

                if (failure is not null)
                {
                    return;
                }
            }
        }
    }

    private static bool HasText(JsonArray inline) =>
        inline.OfType<JsonObject>().Any(n => n["text"]?.GetValue<string>() is { } text && !string.IsNullOrWhiteSpace(text));

    private static void SplitContent(JsonObject node, string type, out JsonArray inline, out JsonArray childBlocks)
    {
        inline = [];
        childBlocks = [];

        ContentChildTypes.TryGetValue(type, out var contentChildType);
        var contentChildTaken = false;

        foreach (var child in node["content"] as JsonArray ?? [])
        {
            if (child is not JsonObject childObject)
            {
                inline.Add(child?.DeepClone());
                continue;
            }

            var childType = childObject["type"]?.GetValue<string>();

            // The first wrapped child holds this block's own text; anything after it is a child block.
            if (!contentChildTaken && contentChildType is not null && childType == contentChildType)
            {
                contentChildTaken = true;
                foreach (var item in childObject["content"] as JsonArray ?? [])
                {
                    inline.Add(item?.DeepClone());
                }
                continue;
            }

            if (ReadBlockId(childObject) is not null || (childType is not null && TransparentTypes.Contains(childType)))
            {
                childBlocks.Add(childObject.DeepClone());
            }
            else
            {
                inline.Add(childObject.DeepClone());
            }
        }
    }

    private static List<JsonNode> NodesUnder(ILookup<Guid?, Block> byParent, Guid? parentBlockId)
    {
        var nodes = new List<JsonNode>();

        foreach (var block in byParent[parentBlockId].OrderBy(b => b.Ordinal))
        {
            var stored = JsonNode.Parse(block.Content) as JsonObject ?? [];

            var attrs = (stored["attrs"] as JsonObject)?.DeepClone().AsObject() ?? [];
            attrs[BlockIdAttribute] = block.Id.ToString();

            var inline = new List<JsonNode?>();
            foreach (var item in stored["content"] as JsonArray ?? [])
            {
                inline.Add(item?.DeepClone());
            }

            var content = new JsonArray();
            if (ContentChildTypes.TryGetValue(block.Type, out var contentChildType))
            {
                var contentChild = new JsonObject { ["type"] = contentChildType };
                if (inline.Count > 0)
                {
                    var childContent = new JsonArray();
                    foreach (var item in inline)
                    {
                        childContent.Add(item);
                    }
                    contentChild["content"] = childContent;
                }
                content.Add(contentChild);
            }
            else
            {
                foreach (var item in inline)
                {
                    content.Add(item);
                }
            }

            var children = WrapRuns(NodesUnder(byParent, block.Id));

            if (ChildWrappers.TryGetValue(block.Type, out var childWrapper))
            {
                var wrapped = new JsonArray();
                foreach (var child in children)
                {
                    wrapped.Add(child);
                }

                // The wrapper's schema needs at least one block in it, and a toggle written but
                // never answered has nothing stored underneath. The placeholder's id is minted
                // here rather than left to the editor, so that opening a page never writes a row.
                if (wrapped.Count == 0)
                {
                    wrapped.Add(new JsonObject
                    {
                        ["type"] = "paragraph",
                        ["attrs"] = new JsonObject { [BlockIdAttribute] = Guid.NewGuid().ToString() }
                    });
                }

                content.Add(new JsonObject { ["type"] = childWrapper, ["content"] = wrapped });
            }
            else
            {
                foreach (var child in children)
                {
                    content.Add(child);
                }
            }

            var node = new JsonObject { ["type"] = block.Type, ["attrs"] = attrs };
            if (content.Count > 0)
            {
                node["content"] = content;
            }

            nodes.Add(node);
        }

        return nodes;
    }

    private static List<JsonNode> WrapRuns(List<JsonNode> nodes)
    {
        var wrapped = new List<JsonNode>();

        for (var i = 0; i < nodes.Count;)
        {
            var type = nodes[i]["type"]?.GetValue<string>();
            if (type is null || !SiblingWrappers.TryGetValue(type, out var wrapper))
            {
                wrapped.Add(nodes[i]);
                i++;
                continue;
            }

            var run = new JsonArray();
            while (i < nodes.Count && nodes[i]["type"]?.GetValue<string>() == type)
            {
                run.Add(nodes[i]);
                i++;
            }

            wrapped.Add(new JsonObject { ["type"] = wrapper, ["content"] = run });
        }

        return wrapped;
    }

    private static Guid? ReadBlockId(JsonObject node)
    {
        var raw = (node["attrs"] as JsonObject)?[BlockIdAttribute]?.GetValue<string>();
        return Guid.TryParse(raw, out var id) ? id : null;
    }
}
