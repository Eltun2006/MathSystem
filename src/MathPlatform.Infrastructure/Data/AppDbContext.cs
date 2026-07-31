using System;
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
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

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

            modelBuilder.Entity<StudentGroup>()
                .HasKey(sg => new { sg.StudentId, sg.GroupId });

            modelBuilder.Entity<ContentGroupAssignment>()
                .HasKey(cga => new { cga.ContentItemId, cga.GroupId });
        }
    }
}
