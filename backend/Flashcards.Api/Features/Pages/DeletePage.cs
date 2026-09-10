using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed record DeletePageRequest(Guid Id);

public sealed class DeletePageEndpoint(FlashcardsDbContext db) : Endpoint<DeletePageRequest>
{
    public override void Configure()
    {
        Delete("/pages/{Id}");
    }

    public override async Task HandleAsync(DeletePageRequest req, CancellationToken ct)
    {
        var result = await DeleteAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result> DeleteAsync(DeletePageRequest req, CancellationToken ct)
    {
        var exists = await db.Pages.AnyAsync(p => p.Id == req.Id, ct);
        if (!exists)
        {
            return PageErrors.NotFound(req.Id);
        }

        var allPages = await db.Pages.Select(p => new { p.Id, p.ParentId }).ToListAsync(ct);
        var idsToDelete = PageTree.DescendantIdsIncludingSelf(
            allPages.Select(p => (p.Id, p.ParentId)).ToList(), req.Id);

        // Load the subtree as tracked entities and remove them all — EF orders the DELETE
        // statements correctly (children before parents) since the self-referencing FK is
        // Restrict, not Cascade.
        var pagesToDelete = await db.Pages.Where(p => idsToDelete.Contains(p.Id)).ToListAsync(ct);
        db.Pages.RemoveRange(pagesToDelete);
        await db.SaveChangesAsync(ct);

        return Result.Success();
    }
}
