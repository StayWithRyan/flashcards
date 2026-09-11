using Flashcards.Api.Domain.Entities;
using Flashcards.Api.Features.Practice;
using Microsoft.EntityFrameworkCore;

namespace Flashcards.Api.Data;

public class FlashcardsDbContext(DbContextOptions<FlashcardsDbContext> options) : DbContext(options)
{
    public DbSet<Page> Pages => Set<Page>();
    public DbSet<Block> Blocks => Set<Block>();
    public DbSet<FlashcardState> FlashcardStates => Set<FlashcardState>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<DateTime?>().HaveConversion<UtcNullableDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Page>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Title).IsRequired().HasMaxLength(200);
            entity.Property(e => e.CreatedAt).IsRequired();
            entity.Property(e => e.UpdatedAt).IsRequired();

            // Self-referencing tree. Restrict here — cascading delete of a subtree is handled
            // explicitly in the Delete handler (SQL Server disallows cascade on self-referencing FKs).
            entity.HasOne(e => e.Parent)
                .WithMany(e => e.Children)
                .HasForeignKey(e => e.ParentId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Block>(entity =>
        {
            // The editor mints Block Ids, so the database must never generate one.
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedNever();
            entity.Property(e => e.Type).IsRequired().HasMaxLength(50);
            entity.Property(e => e.Content).IsRequired();

            entity.HasIndex(e => new { e.PageId, e.ParentBlockId, e.Ordinal });

            entity.HasOne<Page>()
                .WithMany()
                .HasForeignKey(e => e.PageId)
                .OnDelete(DeleteBehavior.Cascade);

            // Self-referencing, so Restrict for the same reason as Pages. Block Sync deletes
            // a block's descendants alongside it, in one SaveChanges.
            entity.HasOne<Block>()
                .WithMany()
                .HasForeignKey(e => e.ParentBlockId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<FlashcardState>(entity =>
        {
            entity.HasKey(e => e.BlockId);
            entity.Property(e => e.BlockId).ValueGeneratedNever();
            entity.Property(e => e.EaseFactor).HasDefaultValue(2.5);
            entity.Property(e => e.LastRating).HasConversion<int?>();

            entity.HasIndex(e => e.NextReviewAt);

            // Deliberately no foreign key to Blocks. A state has to outlive its block: cutting a
            // toggle from one page and pasting it into another is two separate saves, and the row
            // has to survive the gap between them. A state whose Block Id matches nothing is a few
            // bytes no query returns.
        });

        // Not a table: the shape a practice session's recursive query comes back in, which needs
        // columns no single entity has.
        modelBuilder.Entity<SessionBlockRow>().HasNoKey().ToView(null);

        base.OnModelCreating(modelBuilder);
    }
}
