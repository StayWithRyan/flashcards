using System.Security.Claims;
using FastEndpoints;
using Flashcards.Api.Features.Auth.GoogleSignIn;

namespace Flashcards.Api.Features.Auth.GetCurrentUser;

/// <summary>Lets the frontend check "am I still signed in?" on load without re-doing the Google flow.</summary>
public sealed class GetCurrentUserEndpoint : EndpointWithoutRequest<UserDto>
{
    public override void Configure()
    {
        Get("/auth/me");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var name = User.FindFirstValue(ClaimTypes.Name);
        var picture = User.FindFirstValue("picture");

        if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(email))
        {
            await Send.UnauthorizedAsync(ct);
            return;
        }

        await Send.OkAsync(new UserDto(id, email, name ?? email, picture), ct);
    }
}
