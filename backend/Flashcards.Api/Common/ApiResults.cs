namespace Flashcards.Api.Common;

public static class ApiResults
{
    public static IResult Problem(CustomError error)
    {
        return Results.Problem(
            title: error.Code,
            detail: error.Description,
            statusCode: GetStatusCode(error),
            extensions: GetErrors(error)
        );

        int GetStatusCode(CustomError err)
        {
            return err switch
            {
                NotFoundError _ => StatusCodes.Status404NotFound,
                _ => StatusCodes.Status400BadRequest
            };
        }

        Dictionary<string, object?>? GetErrors(CustomError err)
        {
            if (err is ValidationError ve)
            {
                return new Dictionary<string, object?> { ["errors"] = ve.Errors };
            }

            return null;
        }
    }
}
