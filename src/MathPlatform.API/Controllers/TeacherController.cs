using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MathPlatform.Infrastructure.Data;
using MathPlatform.Infrastructure.Services;
using MathPlatform.Core.Entities;

namespace MathPlatform.API.Controllers
{
    [ApiController]
    [Route("api/teacher")]
    public class TeacherController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly CredentialGeneratorService _credGen;

        public TeacherController(AppDbContext db, CredentialGeneratorService credGen)
        {
            _db = db;
            _credGen = credGen;
        }

        // GET /api/teacher/groups?teacherId=xxx
        [HttpGet("groups")]
        public async Task<IActionResult> GetGroups([FromQuery] Guid teacherId)
        {
            var groups = await _db.Groups
                .Where(g => g.TeacherId == teacherId)
                .Select(g => new {
                    g.Id, g.Name, g.Code,
                    studentCount = _db.StudentGroups.Count(sg => sg.GroupId == g.Id)
                })
                .ToListAsync();
            return Ok(groups);
        }

        // POST /api/teacher/groups
        [HttpPost("groups")]
        public async Task<IActionResult> CreateGroup([FromBody] CreateGroupDto dto)
        {
            var group = new Group
            {
                Name = dto.GroupName,
                Code = "MATH-" + new Random().Next(1000, 9999),
                TeacherId = dto.TeacherId
            };
            _db.Groups.Add(group);
            await _db.SaveChangesAsync();
            return Ok(new { group.Id, group.Name, group.Code });
        }

        // GET /api/teacher/students?teacherId=xxx
        [HttpGet("students")]
        public async Task<IActionResult> GetStudents([FromQuery] Guid teacherId)
        {
            var teacherGroups = await _db.Groups
                .Where(g => g.TeacherId == teacherId)
                .Select(g => g.Id)
                .ToListAsync();

            var students = await _db.StudentGroups
                .Where(sg => teacherGroups.Contains(sg.GroupId))
                .Include(sg => sg.Student)
                .Include(sg => sg.Group)
                .Select(sg => new {
                    sg.Student.Id,
                    sg.Student.FullName,
                    sg.Student.Username,
                    sg.Student.IsTemporaryPassword,
                    GroupId = sg.GroupId,
                    GroupName = sg.Group.Name
                })
                .Distinct()
                .ToListAsync();

            return Ok(students);
        }

        // POST /api/teacher/students
        [HttpPost("students")]
        public async Task<IActionResult> AddStudent([FromBody] AddStudentDto dto)
        {
            var cred = _credGen.GenerateStudentCredential(
                dto.FullName,
                un => _db.Users.Any(u => u.Username == un)
            );

            var student = new User
            {
                FullName = cred.FullName,
                Username = cred.Username,
                PasswordHash = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(cred.TemporaryPassword)),
                IsTemporaryPassword = true,
                Role = UserRole.Student
            };

            _db.Users.Add(student);
            _db.StudentGroups.Add(new StudentGroup
            {
                StudentId = student.Id,
                GroupId = dto.GroupId
            });

            await _db.SaveChangesAsync();

            return Ok(new
            {
                student.Id,
                student.FullName,
                student.Username,
                TempPassword = cred.TemporaryPassword,
                dto.GroupId
            });
        }

        // DELETE /api/teacher/students/{studentId}
        [HttpDelete("students/{studentId}")]
        public async Task<IActionResult> RemoveStudent(Guid studentId)
        {
            var student = await _db.Users.FindAsync(studentId);
            if (student == null) return NotFound();
            _db.Users.Remove(student);
            await _db.SaveChangesAsync();
            return Ok();
        }

        // GET /api/teacher/content?teacherId=xxx
        [HttpGet("content")]
        public async Task<IActionResult> GetContent([FromQuery] Guid teacherId)
        {
            var items = await _db.ContentItems
                .Where(c => c.TeacherId == teacherId)
                .Include(c => c.GroupAssignments)
                .Include(c => c.Questions)
                .Select(c => new {
                    c.Id, c.Title, c.Type,
                    c.YouTubeUrl, c.DescriptionOrHtml, c.SolutionHtml,
                    c.TimeLimitMinutes, c.TeacherPrivateNote,
                    assignedGroupIds = c.GroupAssignments.Select(ga => ga.GroupId).ToList(),
                    questions = c.Questions.Select(q => new {
                        q.Id, q.QuestionText, q.ImageUrl,
                        q.OptionsJson, q.CorrectOptionIndex, q.DetailedSolution
                    }).ToList()
                })
                .ToListAsync();
            return Ok(items);
        }

        // POST /api/teacher/content
        [HttpPost("content")]
        public async Task<IActionResult> CreateContent([FromBody] CreateContentDto dto)
        {
            var item = new ContentItem
            {
                Title = dto.Title,
                Type = dto.Type,
                YouTubeUrl = dto.YouTubeUrl,
                FilePath = dto.FilePath,
                DescriptionOrHtml = dto.DescriptionOrHtml,
                SolutionHtml = dto.SolutionHtml,
                TimeLimitMinutes = dto.TimeLimitMinutes,
                TeacherPrivateNote = dto.TeacherPrivateNote,
                TeacherId = dto.TeacherId
            };

            _db.ContentItems.Add(item);

            foreach (var gid in dto.TargetGroupIds)
            {
                _db.ContentGroupAssignments.Add(new ContentGroupAssignment
                {
                    ContentItemId = item.Id,
                    GroupId = gid
                });
            }

            if (dto.Type == ContentType.Exam && dto.Questions != null)
            {
                foreach (var q in dto.Questions)
                {
                    _db.Questions.Add(new Question
                    {
                        ContentItemId = item.Id,
                        QuestionText = q.QuestionText,
                        OptionsJson = q.OptionsJson,
                        CorrectOptionIndex = q.CorrectOptionIndex,
                        DetailedSolution = q.DetailedSolution
                    });
                }
            }

            await _db.SaveChangesAsync();
            return Ok(new { item.Id, item.Title });
        }

        // GET /api/teacher/stats?teacherId=xxx
        [HttpGet("stats")]
        public async Task<IActionResult> GetStats([FromQuery] Guid teacherId)
        {
            var teacherGroups = await _db.Groups
                .Where(g => g.TeacherId == teacherId)
                .Select(g => g.Id)
                .ToListAsync();

            var studentIds = await _db.StudentGroups
                .Where(sg => teacherGroups.Contains(sg.GroupId))
                .Select(sg => sg.StudentId)
                .ToListAsync();

            var stats = await _db.Users
                .Where(u => studentIds.Contains(u.Id))
                .Select(u => new {
                    u.Id, u.FullName,
                    groupName = _db.StudentGroups
                        .Where(sg => sg.StudentId == u.Id)
                        .Join(_db.Groups, sg => sg.GroupId, g => g.Id, (sg, g) => g.Name)
                        .FirstOrDefault() ?? "Qrupsuz",
                    answeredCount = _db.StudentAnswers.Count(sa => sa.StudentId == u.Id),
                    correctCount = _db.StudentAnswers.Count(sa => sa.StudentId == u.Id && sa.IsCorrect)
                })
                .ToListAsync();

            return Ok(stats);
        }
    }

    public class CreateGroupDto
    {
        public string GroupName { get; set; } = string.Empty;
        public Guid TeacherId { get; set; }
    }

    public class AddStudentDto
    {
        public string FullName { get; set; } = string.Empty;
        public Guid GroupId { get; set; }
    }

    public class CreateContentDto
    {
        public string Title { get; set; } = string.Empty;
        public ContentType Type { get; set; }
        public string? YouTubeUrl { get; set; }
        public string? FilePath { get; set; }
        public string? DescriptionOrHtml { get; set; }
        public string? SolutionHtml { get; set; }
        public int? TimeLimitMinutes { get; set; }
        public string? TeacherPrivateNote { get; set; }
        public Guid TeacherId { get; set; }
        public List<Guid> TargetGroupIds { get; set; } = new();
        public List<QuestionDto>? Questions { get; set; }
    }

    public class QuestionDto
    {
        public string QuestionText { get; set; } = string.Empty;
        public string OptionsJson { get; set; } = "[]";
        public int CorrectOptionIndex { get; set; }
        public string? DetailedSolution { get; set; }
    }
}
