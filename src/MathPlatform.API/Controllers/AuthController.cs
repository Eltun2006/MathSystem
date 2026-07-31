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
    [Route("api/auth")]
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _db;

        public AuthController(AppDbContext db) => _db = db;

        // POST /api/auth/login
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest req)
        {
            if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
                return BadRequest(new { error = "Username və şifrə tələb olunur." });

            var user = await _db.Users.FirstOrDefaultAsync(u =>
                u.Username.ToLower() == req.Username.ToLower().Trim());

            if (user == null)
                return Unauthorized(new { error = "İstifadəçi adı və ya şifrə yanlışdır!" });

            // Simple Base64 password check (replace with BCrypt in production)
            var inputHash = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(req.Password));
            if (user.PasswordHash != inputHash)
                return Unauthorized(new { error = "İstifadəçi adı və ya şifrə yanlışdır!" });

            // Get group IDs if student
            var groupIds = new System.Collections.Generic.List<Guid>();
            if (user.Role == UserRole.Student)
            {
                groupIds = await _db.StudentGroups
                    .Where(sg => sg.StudentId == user.Id)
                    .Select(sg => sg.GroupId)
                    .ToListAsync();
            }

            return Ok(new
            {
                id = user.Id,
                fullName = user.FullName,
                username = user.Username,
                role = user.Role == UserRole.Teacher ? "teacher" : "student",
                isTemporaryPassword = user.IsTemporaryPassword,
                groupIds
            });
        }

        // POST /api/auth/change-password
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest req)
        {
            var user = await _db.Users.FindAsync(req.UserId);
            if (user == null) return NotFound();

            user.PasswordHash = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(req.NewPassword));
            user.IsTemporaryPassword = false;
            await _db.SaveChangesAsync();

            return Ok(new { message = "Şifrə uğurla dəyişdirildi!" });
        }

        // POST /api/auth/update-profile
        [HttpPost("update-profile")]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest req)
        {
            var user = await _db.Users.FindAsync(req.UserId);
            if (user == null) return NotFound(new { error = "İstifadəçi tapılmadı." });

            // Check if new username already taken by someone else
            var exists = await _db.Users.AnyAsync(u => u.Username.ToLower() == req.Username.ToLower().Trim() && u.Id != req.UserId);
            if (exists)
                return BadRequest(new { error = "Bu username artıq başqası tərəfindən istifadə olunur!" });

            user.FullName = req.FullName.Trim();
            user.Username = req.Username.Trim();

            if (!string.IsNullOrWhiteSpace(req.NewPassword))
            {
                user.PasswordHash = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(req.NewPassword));
                user.IsTemporaryPassword = false;
            }

            await _db.SaveChangesAsync();
            return Ok(new { message = "Profil uğurla yeniləndi!", fullName = user.FullName, username = user.Username });
        }
    }

    public class LoginRequest
    {
        public string Username { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    public class ChangePasswordRequest
    {
        public Guid UserId { get; set; }
        public string NewPassword { get; set; } = string.Empty;
    }

    public class UpdateProfileRequest
    {
        public Guid UserId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Username { get; set; } = string.Empty;
        public string? NewPassword { get; set; }
    }
}
