using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Flashcards.Api.Data;

// SQL Server's datetime2 doesn't store DateTimeKind, so a value written as UTC comes back
// as Kind=Unspecified. Left alone, that makes System.Text.Json serialize it WITHOUT the "Z"
// suffix, and the frontend would parse it as local time instead of UTC. We always write UTC
// (DateTime.UtcNow), so it's safe to just re-tag the Kind on the way out.

public class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    v => v,
    v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

public class UtcNullableDateTimeConverter() : ValueConverter<DateTime?, DateTime?>(
    v => v,
    v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);
