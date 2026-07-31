using System;
using System.Collections.Generic;

namespace MathPlatform.Core.Entities
{
    public enum UserRole
    {
        Teacher = 1,
        Student = 2
    }

    public enum ContentType
    {
        Exam = 1,
        YouTubeVideo = 2,
        DiscussionProblem = 3,
        FileResource = 4
    }

    public class User
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public string FullName { get; set; } = string.Empty;
        public string Username { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public bool IsTemporaryPassword { get; set; } = true;
        public UserRole Role { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation Properties
        public ICollection<StudentGroup> StudentGroups { get; set; } = new List<StudentGroup>();
        public ICollection<StudentAnswer> Answers { get; set; } = new List<StudentAnswer>();
    }

    public class Group
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public string Name { get; set; } = string.Empty; // e.g., "10-A İxtisas"
        public string Code { get; set; } = string.Empty;
        public Guid TeacherId { get; set; }
        public User Teacher { get; set; } = null!;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<StudentGroup> StudentGroups { get; set; } = new List<StudentGroup>();
        public ICollection<ContentGroupAssignment> ContentAssignments { get; set; } = new List<ContentGroupAssignment>();
    }

    public class StudentGroup
    {
        public Guid StudentId { get; set; }
        public User Student { get; set; } = null!;

        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    }

    public class ContentItem
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public string Title { get; set; } = string.Empty;
        public ContentType Type { get; set; }
        
        // Dynamic Fields based on ContentType
        public string? YouTubeUrl { get; set; }
        public string? FilePath { get; set; }
        public string? DescriptionOrHtml { get; set; }
        public string? SolutionHtml { get; set; }
        
        // Exam properties
        public int? TimeLimitMinutes { get; set; }
        
        // Teacher Private Note
        public string? TeacherPrivateNote { get; set; }

        public Guid TeacherId { get; set; }
        public User Teacher { get; set; } = null!;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<Question> Questions { get; set; } = new List<Question>();
        public ICollection<ContentGroupAssignment> GroupAssignments { get; set; } = new List<ContentGroupAssignment>();
    }

    public class Question
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ContentItemId { get; set; }
        public ContentItem ContentItem { get; set; } = null!;

        public string QuestionText { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public string OptionsJson { get; set; } = "[]"; // e.g., ["A) x=2", "B) x=5", "C) x=7"]
        public int CorrectOptionIndex { get; set; }
        public string? DetailedSolution { get; set; }
    }

    public class ContentGroupAssignment
    {
        public Guid ContentItemId { get; set; }
        public ContentItem ContentItem { get; set; } = null!;

        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
    }

    public class StudentAnswer
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid StudentId { get; set; }
        public User Student { get; set; } = null!;

        public Guid QuestionId { get; set; }
        public Question Question { get; set; } = null!;

        public int SelectedOptionIndex { get; set; }
        public bool IsCorrect { get; set; }
        public DateTime AnsweredAt { get; set; } = DateTime.UtcNow;
    }
}
