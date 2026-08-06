namespace Flashcards.Api.Features.Topics;

public static class TopicTree
{
    /// <summary>
    /// Given every (Id, ParentId) pair in the table, returns the ids of <paramref name="topicId"/>
    /// and all of its descendants (including itself). Done in memory — topic counts for a personal
    /// app are small enough that this beats a recursive CTE for the complexity it'd add.
    /// </summary>
    public static HashSet<Guid> DescendantIdsIncludingSelf(IReadOnlyList<(Guid Id, Guid? ParentId)> allTopics, Guid topicId)
    {
        var result = new HashSet<Guid> { topicId };
        var added = true;
        while (added)
        {
            added = false;
            foreach (var (id, parentId) in allTopics)
            {
                if (parentId.HasValue && result.Contains(parentId.Value) && result.Add(id))
                {
                    added = true;
                }
            }
        }

        return result;
    }
}
