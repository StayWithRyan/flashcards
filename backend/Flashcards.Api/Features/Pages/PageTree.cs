namespace Flashcards.Api.Features.Pages;

public static class PageTree
{
    /// <summary>
    /// Given every (Id, ParentId) pair in the table, returns the ids of <paramref name="pageId"/>
    /// and all of its descendants (including itself). Done in memory — page counts for a personal
    /// app are small enough that this beats a recursive CTE for the complexity it'd add.
    /// </summary>
    public static HashSet<Guid> DescendantIdsIncludingSelf(IReadOnlyList<(Guid Id, Guid? ParentId)> allPages, Guid pageId)
    {
        var result = new HashSet<Guid> { pageId };
        var added = true;
        while (added)
        {
            added = false;
            foreach (var (id, parentId) in allPages)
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
