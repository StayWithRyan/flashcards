using Flashcards.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Data;

public class FlashcardsDbContext(DbContextOptions<FlashcardsDbContext> options) : DbContext(options)
{
    public DbSet<Topic> Topics => Set<Topic>();
    public DbSet<Flashcard> Flashcards => Set<Flashcard>();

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

            entity.HasMany(e => e.Flashcards)
                .WithOne(e => e.Topic)
                .HasForeignKey(e => e.TopicId)
                .IsRequired()
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Flashcard>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Question).IsRequired().HasMaxLength(2000);
            entity.Property(e => e.Answer).IsRequired().HasMaxLength(4000);
            entity.Property(e => e.FullNote).HasMaxLength(8000);
            entity.Property(e => e.TopicId).IsRequired();
            entity.Property(e => e.CreatedAt).IsRequired();
            entity.Property(e => e.EaseFactor).HasDefaultValue(2.5);
            entity.Property(e => e.LastRating).HasConversion<int?>();

            entity.HasIndex(e => new { e.TopicId, e.SortOrder });
            entity.HasIndex(e => e.NextReviewAt);
        });

        base.OnModelCreating(modelBuilder);
    }
}
