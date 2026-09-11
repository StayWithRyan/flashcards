using System.Text.Json.Serialization;

namespace Flashcards.Api.Domain.Entities;

[JsonConverter(typeof(JsonStringEnumConverter<Rating>))]
public enum Rating
{
    Again = 0,
    Hard = 1,
    Good = 2
}
