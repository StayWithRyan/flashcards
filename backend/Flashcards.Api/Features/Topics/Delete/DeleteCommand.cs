using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Topics.Delete;

public record DeleteTopicCommand(Guid Id) : IRequest<Result>;
