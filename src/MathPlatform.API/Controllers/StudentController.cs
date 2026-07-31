using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MathPlatform.Infrastructure.Data;
using MathPlatform.Core.Entities;

namespace MathPlatform.API.Controllers
{
    [ApiController]
    [Route("api/student")]
    public class StudentController : ControllerBase
    {
        private readonly AppDbContext _db;

        public StudentController(AppDbContext db) => _db = db;

        // GET /api/student/content?studentId=xxx
        [HttpGet("content")]
        public async Task<IActionResult> GetContent([FromQuery] Guid studentId)
        {
            var groupIds = await _db.StudentGroups
                .Where(sg => sg.StudentId == studentId)
                .Select(sg => sg.GroupId)
                .ToListAsync();

            var contentIds = await _db.ContentGroupAssignments
                .Where(cga => groupIds.Contains(cga.GroupId))
                .Select(cga => cga.ContentItemId)
                .Distinct()
                .ToListAsync();

            var items = await _db.ContentItems
                .Where(c => contentIds.Contains(c.Id))
                .Include(c => c.Questions)
                .Select(c => new {
                    c.Id,
                    c.Title,
                    type = c.Type.ToString(),
                    youTubeUrl = c.YouTubeUrl,
                    filePath = c.FilePath,
                    descriptionOrHtml = c.DescriptionOrHtml,
                    solutionHtml = c.SolutionHtml,
                    timeLimitMinutes = c.TimeLimitMinutes,
                    questions = c.Questions.Select(q => new {
                        q.Id,
                        text = q.QuestionText,
                        options = q.OptionsJson,
                        correct = q.CorrectOptionIndex,
                        solution = q.DetailedSolution
                    }).ToList()
                })
                .ToListAsync();

            return Ok(items);
        }

        // POST /api/student/answers
        [HttpPost("answers")]
        public async Task<IActionResult> SubmitAnswers([FromBody] SubmitAnswersDto dto)
        {
            foreach (var ans in dto.Answers)
            {
                var question = await _db.Questions.FindAsync(ans.QuestionId);
                if (question == null) continue;

                _db.StudentAnswers.Add(new StudentAnswer
                {
                    StudentId = dto.StudentId,
                    QuestionId = ans.QuestionId,
                    SelectedOptionIndex = ans.SelectedOptionIndex,
                    IsCorrect = ans.SelectedOptionIndex == question.CorrectOptionIndex
                });
            }

            await _db.SaveChangesAsync();
            return Ok(new { message = "Cavablar yadda saxlanıldı." });
        }
    }

    public class SubmitAnswersDto
    {
        public Guid StudentId { get; set; }
        public System.Collections.Generic.List<AnswerDto> Answers { get; set; } = new();
    }

    public class AnswerDto
    {
        public Guid QuestionId { get; set; }
        public int SelectedOptionIndex { get; set; }
    }
}
