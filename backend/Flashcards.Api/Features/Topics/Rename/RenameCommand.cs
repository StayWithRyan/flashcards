using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Topics.Rename;

public record RenameTopicCommand(Guid Id, string Name) : IRequest<Result<TopicResponse>>;
