using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Flashcards.Api;
using Flashcards.Api.Data;
using Flashcards.Api.Features.Auth;
using FastEndpoints;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<FlashcardsDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("FlashcardsDb")));

builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssembly(typeof(Program).Assembly));

builder.Services.AddFastEndpoints();

// Result.ToResponse() goes through minimal-API IResult (Results.Ok / Results.Problem), which
// uses these options — not FastEndpoints' own serializer. Rating needs to read/write as
// "again" / "hard" / "good" to match the frontend, not as raw enum ints.
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

// ---- auth: Google sign-in verified server-side, app-issued JWT for everything after ----

builder.Services.Configure<GoogleAuthOptions>(builder.Configuration.GetSection(GoogleAuthOptions.SectionName));
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.AddSingleton<IJwtTokenService, JwtTokenService>();

var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
    ?? throw new InvalidOperationException("Jwt configuration is missing.");

builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Secret)),
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };
    });

// Every endpoint requires a signed-in (and allow-listed) user by default. Only the sign-in
// endpoint itself opts out, via AllowAnonymous() in its Configure().
builder.Services.AddAuthorization(options =>
    options.DefaultPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build());

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (app.Environment.IsProduction())
{
    // Single-instance deploy: apply any pending migrations on startup instead of a
    // separate CI step, so the pipeline doesn't need direct network access to the DB.
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<FlashcardsDbContext>().Database.MigrateAsync();
}

app.UseExceptionHandler();

// Serves the built React app (copied into wwwroot by the deploy pipeline) from the same
// origin as the API — matches the /api proxy setup used in dev (see vite.config.ts).
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.UseFastEndpoints(c => c.Endpoints.RoutePrefix = "api");

// Any GET that isn't an API route or a static asset falls through to index.html, so
// client-side routing works on refresh/deep links.
app.MapFallbackToFile("index.html");

await app.RunAsync();
