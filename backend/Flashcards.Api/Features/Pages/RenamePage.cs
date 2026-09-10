using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed record RenamePageRequest(Guid Id, string Title);

public sealed class RenamePageValidator : Validator<RenamePageRequest>
{
    public RenamePageValidator()
    {
        // NotNull rather than NotEmpty: clearing a title leaves the page untitled, which is legal.
        RuleFor(x => x.Title).NotNull().MaximumLength(200);
    }
}

public sealed class RenamePageEndpoint(FlashcardsDbContext db) : Endpoint<RenamePageRequest>
{
    public override void Configure()
    {
        Patch("/pages/{Id}/title");
    }

    public override async Task HandleAsync(RenamePageRequest req, CancellationToken ct)
    {
        var result = await RenameAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<PageResponse>> RenameAsync(RenamePageRequest req, CancellationToken ct)
    {
        var page = await db.Pages.FirstOrDefaultAsync(p => p.Id == req.Id, ct);
        if (page is null)
        {
            return PageErrors.NotFound(req.Id);
        }

        page.Rename(req.Title);
        await db.SaveChangesAsync(ct);

        return new PageResponse(page.Id, page.Title, page.ParentId);
    }
}
