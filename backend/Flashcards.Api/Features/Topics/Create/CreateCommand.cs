using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Topics.Create;

public record CreateTopicCommand(string Name, Guid? ParentId) : IRequest<Result<TopicResponse>>;
