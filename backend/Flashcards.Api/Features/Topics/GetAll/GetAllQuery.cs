using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Topics.GetAll;

public record GetAllTopicsQuery : IRequest<Result<List<TopicResponse>>>;
