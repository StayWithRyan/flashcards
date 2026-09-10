using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed record MovePageRequest(Guid Id, Guid? ParentId);

public sealed class MovePageEndpoint(FlashcardsDbContext db) : Endpoint<MovePageRequest>
{
    public override void Configure()
    {
        Patch("/pages/{Id}/move");
    }

    public override async Task HandleAsync(MovePageRequest req, CancellationToken ct)
    {
        var result = await MoveAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<PageResponse>> MoveAsync(MovePageRequest req, CancellationToken ct)
    {
        var page = await db.Pages.FirstOrDefaultAsync(p => p.Id == req.Id, ct);
        if (page is null)
        {
            return PageErrors.NotFound(req.Id);
        }

        if (req.ParentId.HasValue)
        {
            if (req.ParentId.Value == req.Id)
            {
                return PageErrors.CannotMoveIntoOwnSubtree;
            }

            var parentExists = await db.Pages.AnyAsync(p => p.Id == req.ParentId.Value, ct);
            if (!parentExists)
            {
                return PageErrors.ParentNotFound(req.ParentId.Value);
            }

            var allPages = await db.Pages.Select(p => new { p.Id, p.ParentId }).ToListAsync(ct);
            var descendantIds = PageTree.DescendantIdsIncludingSelf(
                allPages.Select(p => (p.Id, p.ParentId)).ToList(), req.Id);
            if (descendantIds.Contains(req.ParentId.Value))
            {
                return PageErrors.CannotMoveIntoOwnSubtree;
            }
        }

        page.MoveTo(req.ParentId);
        await db.SaveChangesAsync(ct);

        return new PageResponse(page.Id, page.Title, page.ParentId);
    }
}
