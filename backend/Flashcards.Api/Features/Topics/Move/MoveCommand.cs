using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Topics.Move;

public record MoveTopicCommand(Guid Id, Guid? ParentId) : IRequest<Result<TopicResponse>>;
