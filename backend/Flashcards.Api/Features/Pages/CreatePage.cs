using Flashcards.Api.Common;
using Flashcards.Api.Data;
using FastEndpoints;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Features.Pages;

public sealed record CreatePageRequest(string Title, Guid? ParentId);

public sealed class CreatePageValidator : Validator<CreatePageRequest>
{
    public CreatePageValidator()
    {
        // NotNull rather than NotEmpty: a page is created untitled and named afterwards, in place.
        RuleFor(x => x.Title).NotNull().MaximumLength(200);
    }
}

public sealed class CreatePageEndpoint(FlashcardsDbContext db) : Endpoint<CreatePageRequest>
{
    public override void Configure()
    {
        Post("/pages");
    }

    public override async Task HandleAsync(CreatePageRequest req, CancellationToken ct)
    {
        var result = await CreateAsync(req, ct);
        await result.ToResponse().ExecuteAsync(HttpContext);
    }

    private async Task<Result<PageResponse>> CreateAsync(CreatePageRequest req, CancellationToken ct)
    {
        if (req.ParentId.HasValue)
        {
            var parentExists = await db.Pages.AnyAsync(p => p.Id == req.ParentId.Value, ct);
            if (!parentExists)
            {
                return PageErrors.ParentNotFound(req.ParentId.Value);
            }
        }

        var page = Domain.Entities.Page.Create(req.Title, req.ParentId);
        await db.Pages.AddAsync(page, ct);
        await db.SaveChangesAsync(ct);

        return new PageResponse(page.Id, page.Title, page.ParentId);
    }
}
