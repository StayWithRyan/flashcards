using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;

namespace Flashcards.Api.Data;

/// <summary>
/// Used by `dotnet ef migrations add` at design time — never connects to a database,
/// just needs the model to diff against. Reads appsettings.json so the connection
/// string in migration metadata matches what the app actually uses.
/// </summary>
public class FlashcardsDbContextFactory : IDesignTimeDbContextFactory<FlashcardsDbContext>
{
    public FlashcardsDbContext CreateDbContext(string[] args)
    {
        var configuration = new ConfigurationBuilder()
            .SetBasePath(Directory.GetCurrentDirectory())
            .AddJsonFile("appsettings.json", optional: true)
            .AddJsonFile("appsettings.Development.json", optional: true)
            .Build();

        var connectionString = configuration.GetConnectionString("FlashcardsDb")
            ?? "Server=(localdb)\\mssqllocaldb;Database=FlashcardsDb;Trusted_Connection=True;MultipleActiveResultSets=true";

        var optionsBuilder = new DbContextOptionsBuilder<FlashcardsDbContext>();
        optionsBuilder.UseSqlServer(connectionString);

        return new FlashcardsDbContext(optionsBuilder.Options);
    }
}
