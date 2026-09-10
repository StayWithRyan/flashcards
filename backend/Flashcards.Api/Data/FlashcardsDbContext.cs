using Flashcards.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Data;

public class FlashcardsDbContext(DbContextOptions<FlashcardsDbContext> options) : DbContext(options)
{
    public DbSet<Topic> Topics => Set<Topic>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<DateTime?>().HaveConversion<UtcNullableDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Topic>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(200);

            // Self-referencing tree. Restrict here — cascading delete of a subtree is handled
            // explicitly in the Delete handler (SQL Server disallows cascade on self-referencing FKs).
            entity.HasOne(e => e.Parent)
                .WithMany(e => e.Subtopics)
                .HasForeignKey(e => e.ParentId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        base.OnModelCreating(modelBuilder);
    }
}
