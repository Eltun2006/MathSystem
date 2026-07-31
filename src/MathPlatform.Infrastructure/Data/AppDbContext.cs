using System;
using System.Linq;
using Microsoft.EntityFrameworkCore;
using MathPlatform.Core.Entities;

namespace MathPlatform.Infrastructure.Data
{
    public interface ICurrentUserService
    {
        Guid UserId { get; }
        UserRole Role { get; }
        Guid[] UserGroupIds { get; }
    }

    public class AppDbContext : DbContext
    {
        private readonly ICurrentUserService _currentUserService;

        public AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUserService currentUserService)
            : base(options)
        {
            _currentUserService = currentUserService;
        }

        public DbSet<User> Users { get; set; } = null!;
        public DbSet<Group> Groups { get; set; } = null!;
        public DbSet<StudentGroup> StudentGroups { get; set; } = null!;
        public DbSet<ContentItem> ContentItems { get; set; } = null!;
        public DbSet<Question> Questions { get; set; } = null!;
        public DbSet<ContentGroupAssignment> ContentGroupAssignments { get; set; } = null!;
        public DbSet<StudentAnswer> StudentAnswers { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Composite Primary Key for StudentGroup
            modelBuilder.Entity<StudentGroup>()
                .HasKey(sg => new { sg.StudentId, sg.GroupId });

            // Composite Primary Key for ContentGroupAssignment
            modelBuilder.Entity<ContentGroupAssignment>()
                .HasKey(cga => new { cga.ContentItemId, cga.GroupId });

            // ============================================================
            // DATA ISOLATION SECURITY FEATURE: EF Core Global Query Filters
            // ============================================================
            
            // 1. Group Isolation for Content:
            // Tələbələr YALNIZ təyin edildikləri qrupların kontentini görə bilsinlər.
            // Müəllimlər isə yalnız öz yaradacağı və ya idarə etdiyi kontentləri görürlər.
            modelBuilder.Entity<ContentItem>().HasQueryFilter(c =>
                _currentUserService.Role == UserRole.Teacher
                    ? c.TeacherId == _currentUserService.UserId
                    : c.GroupAssignments.Any(ga => _currentUserService.UserGroupIds.Contains(ga.GroupId))
            );

            // 2. Student Answer Isolation:
            // Tələbə yalnız öz cavablarını görə bilər, müəllim isə öz tələbələrinin cavablarını görə bilər.
            modelBuilder.Entity<StudentAnswer>().HasQueryFilter(sa =>
                _currentUserService.Role == UserRole.Teacher
                    ? true // Müəllim statistikaları görə bilir
                    : sa.StudentId == _currentUserService.UserId
            );
        }
    }
}
