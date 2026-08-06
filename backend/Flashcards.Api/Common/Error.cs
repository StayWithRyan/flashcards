namespace Flashcards.Api.Common;

public record CustomError(string Code, string Description)
{
    public static readonly CustomError None = new(string.Empty, string.Empty);
}

public record NotFoundError : CustomError
{
    public NotFoundError(string description = "") : base("Resource not found", description) { }
}

public record ValidationError : CustomError
{
    public IDictionary<string, string[]> Errors { get; }

    public ValidationError(IDictionary<string, string[]> errors)
        : base("Validation failed", string.Empty)
    {
        Errors = errors;
    }
}
