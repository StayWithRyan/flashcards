namespace Flashcards.Api.Common;

public class Result
{
    public bool IsSuccess { get; }
    public bool IsFailure => !IsSuccess;
    public CustomError Error { get; }

    protected Result(bool isSuccess, CustomError error)
    {
        if (isSuccess && error != CustomError.None)
        {
            throw new ArgumentException($"{nameof(error)} must be {CustomError.None} if the result is successful.", nameof(error));
        }
        if (!isSuccess && error == CustomError.None)
        {
            throw new ArgumentException($"{nameof(error)} must not be {CustomError.None} if the result is a failure.", nameof(error));
        }

        IsSuccess = isSuccess;
        Error = error;
    }

    public static Result Success() => new(true, CustomError.None);

    public static Result Failure(CustomError error) => new(false, error);

    public IResult ToResponse()
    {
        return IsSuccess
            ? Results.Ok()
            : ApiResults.Problem(Error);
    }

    public static implicit operator Result(CustomError error) => Failure(error);
}

public class Result<TValue> : Result
{
    private readonly TValue? _value;

    protected Result(TValue? value, bool isSuccess, CustomError error) : base(isSuccess, error)
    {
        if (IsSuccess && value is null)
        {
            throw new ArgumentException($"{nameof(value)} must not be null if the result is successful.", nameof(value));
        }

        _value = value;
    }

    public TValue GetValueOrThrow() => IsSuccess ? _value! : throw new InvalidOperationException("Cannot access value of a failed result");

    public static Result<T> Success<T>(T value) => new(value, true, CustomError.None);

    public static Result<T> Failure<T>(CustomError error) => new(default, false, error);

    public new IResult ToResponse()
    {
        return IsSuccess
            ? Results.Ok(_value)
            : ApiResults.Problem(Error);
    }

    public static implicit operator Result<TValue>(TValue value) => Success(value);
    public static implicit operator Result<TValue>(CustomError error) => Failure<TValue>(error);
}
