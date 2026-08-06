namespace Flashcards.Api.Features.Auth;

public sealed class GoogleAuthOptions
{
    public const string SectionName = "GoogleAuth";
    public required string ClientId { get; init; }
}

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";
    public required string Secret { get; init; }
    public required string Issuer { get; init; }
    public required string Audience { get; init; }
    public int ExpirationMinutes { get; init; } = 10080; // 7 days
}
