using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MathPlatform.Core.Entities;
using MathPlatform.Infrastructure.Data;
using MathPlatform.Infrastructure.Services;

namespace MathPlatform.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Teacher")]
    public class TeacherController : ControllerBase
    {
        private readonly AppDbContext _dbContext;
        private readonly CredentialGeneratorService _credentialService;

        public TeacherController(AppDbContext dbContext, CredentialGeneratorService credentialService)
        {
            _dbContext = dbContext;
            _credentialService = credentialService;
        }

        /// <summary>
        /// 1. Create a new Student Group
        /// </summary>
        [HttpPost("groups")]
        public async Task<IActionResult> CreateGroup([FromBody] CreateGroupDto dto)
        {
            var teacherId = Guid.Parse(User.FindFirst("sub")?.Value ?? Guid.Empty.ToString());
            
            var group = new Group
            {
                Name = dto.GroupName,
                Code = dto.GroupCode,
                TeacherId = teacherId
            };

            _dbContext.Groups.Add(group);
            await _dbContext.SaveChangesAsync();

            return Ok(group);
        }

        /// <summary>
        /// 2. Bulk Add Students & Generate Temporary Credentials
        /// </summary>
        [HttpPost("students/bulk-generate")]
        public async Task<IActionResult> BulkGenerateStudentCredentials([FromBody] BulkStudentImportDto dto)
        {
            var generatedCredentials = new List<StudentCredentialDto>();

            foreach (var studentName in dto.StudentFullNames)
            {
                var cred = _credentialService.GenerateStudentCredential(
                    studentName, 
                    username => _dbContext.Users.Any(u => u.Username == username)
                );

                var studentUser = new User
                {
                    FullName = cred.FullName,
                    Username = cred.Username,
                    PasswordHash = HashPassword(cred.TemporaryPassword), // BCrypt / Argon2
                    IsTemporaryPassword = true,
                    Role = UserRole.Student
                };

                _dbContext.Users.Add(studentUser);

                // Add to selected group
                _dbContext.StudentGroups.Add(new StudentGroup
                {
                    StudentId = studentUser.Id,
                    GroupId = dto.GroupId
                });

                generatedCredentials.Add(cred);
            }

            await _dbContext.SaveChangesAsync();

            return Ok(new
            {
                Message = "Tələbələr uğurla yaradıldı və müvəqqəti kredensiallar generasiya edildi.",
                Credentials = generatedCredentials
            });
        }

        /// <summary>
        /// 3. Publish Content Item (Exam, Video, Problem, File) to specific groups
        /// </summary>
        [HttpPost("content")]
        public async Task<IActionResult> PublishContent([FromBody] CreateContentDto dto)
        {
            var teacherId = Guid.Parse(User.FindFirst("sub")?.Value ?? Guid.Empty.ToString());

            var contentItem = new ContentItem
            {
                Title = dto.Title,
                Type = dto.Type,
                YouTubeUrl = dto.YouTubeUrl,
                FilePath = dto.FilePath,
                DescriptionOrHtml = dto.DescriptionOrHtml,
                SolutionHtml = dto.SolutionHtml,
                TimeLimitMinutes = dto.TimeLimitMinutes,
                TeacherPrivateNote = dto.TeacherPrivateNote,
                TeacherId = teacherId
            };

            _dbContext.ContentItems.Add(contentItem);

            // Assign ONLY to selected groups (Group Data Isolation)
            foreach (var groupId in dto.TargetGroupIds)
            {
                _dbContext.ContentGroupAssignments.Add(new ContentGroupAssignment
                {
                    ContentItemId = contentItem.Id,
                    GroupId = groupId
                });
            }

            await _dbContext.SaveChangesAsync();

            return Ok(new { Message = "Kontent seçilmiş qruplara uğurla dərc edildi.", ContentId = contentItem.Id });
        }

        private static string HashPassword(string password)
        {
            // Simple placeholder hashing for illustration; in production use BCrypt.Net or ASP.NET Core PasswordHasher
            return Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(password));
        }
    }

    public class CreateGroupDto
    {
        public string GroupName { get; set; } = string.Empty;
        public string GroupCode { get; set; } = string.Empty;
    }

    public class BulkStudentImportDto
    {
        public Guid GroupId { get; set; }
        public List<string> StudentFullNames { get; set; } = new List<string>();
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
        public List<Guid> TargetGroupIds { get; set; } = new List<Guid>();
    }
}
