using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Flashcards.Api;

internal class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IProblemDetailsService problemDetailsService,
    IHostEnvironment hostEnvironment) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = httpContext.TraceIdentifier;

        logger.LogError(exception, "Unhandled exception: {Exception}", exception.Message);

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;

        var extensions = new Dictionary<string, object?>();
        if (!hostEnvironment.IsProduction())
        {
            extensions.Add("stackTrace", exception.StackTrace);
        }
        extensions.Add("traceId", traceId);

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = new ProblemDetails
            {
                Title = "Internal Server Error",
                Status = StatusCodes.Status500InternalServerError,
                Detail = hostEnvironment.IsProduction()
                    ? "An unexpected error occurred"
                    : exception.Message + Environment.NewLine + exception.InnerException?.Message,
                Instance = $"{httpContext.Request.Method} {httpContext.Request.Path}",
                Extensions = extensions
            },
        });
    }
}
