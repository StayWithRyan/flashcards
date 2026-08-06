using Flashcards.Api.Common;
using MediatR;

namespace Flashcards.Api.Features.Flashcards.GetAll;

public record GetAllFlashcardsQuery : IRequest<Result<List<FlashcardResponse>>>;
