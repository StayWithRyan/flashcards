using FastEndpoints;
using Google.Apis.Auth;
using Microsoft.Extensions.Options;

namespace Flashcards.Api.Features.Auth.GoogleSignIn;

public sealed class GoogleSignInEndpoint(
    IOptions<GoogleAuthOptions> googleOptions,
    IJwtTokenService jwtTokenService,
    ILogger<GoogleSignInEndpoint> logger,
    IConfiguration configuration
) : Endpoint<GoogleSignInRequest, GoogleSignInResponse>
{
    public override void Configure()
    {
        Post("/auth/google");
        AllowAnonymous();
    }

    public override async Task HandleAsync(GoogleSignInRequest req, CancellationToken ct)
    {
        var allowedEmails = configuration.GetSection("Authorization:AllowedEmails").Get<string[]>() ?? [];

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(req.Credential, new GoogleJsonWebSignature.ValidationSettings
            {
                Audience = [googleOptions.Value.ClientId]
            });
        }
        catch (InvalidJwtException ex)
        {
            logger.LogWarning(ex, "Invalid Google credential received");
            await Send.UnauthorizedAsync(ct);
            return;
        }

        if (!allowedEmails.Contains(payload.Email, StringComparer.OrdinalIgnoreCase))
        {
            logger.LogWarning("Sign-in rejected for {Email} — not on the allow-list", payload.Email);
            await Send.ForbiddenAsync(ct);
            return;
        }

        var userInfo = new GoogleUserInfo(payload.Subject, payload.Email, payload.Name, payload.Picture);
        var token = jwtTokenService.GenerateToken(userInfo);

        logger.LogInformation("User {Email} signed in", payload.Email);

        await Send.OkAsync(new GoogleSignInResponse(
            token,
            new UserDto(userInfo.Id, userInfo.Email, userInfo.Name, userInfo.Picture)
        ), ct);
    }
}

public sealed record GoogleSignInRequest(string Credential);
public sealed record GoogleSignInResponse(string Token, UserDto User);
public sealed record UserDto(string Id, string Email, string Name, string? Picture);
