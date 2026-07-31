using System;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace MathPlatform.Infrastructure.Services
{
    public class StudentCredentialDto
    {
        public string FullName { get; set; } = string.Empty;
        public string Username { get; set; } = string.Empty;
        public string TemporaryPassword { get; set; } = string.Empty;
    }

    public class CredentialGeneratorService
    {
        private static readonly char[] TempPasswordChars = 
            "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$".ToCharArray();

        /// <summary>
        /// Generates a unique username and cryptographically secure temporary password for a student.
        /// Example: "Əli Məmmədov" -> username: "ali.mammadov.482", tempPass: "Math#92kP"
        /// </summary>
        public StudentCredentialDto GenerateStudentCredential(string fullName, Func<string, bool> isUsernameTaken)
        {
            var cleanedFullName = NormalizeName(fullName);
            var baseUsername = cleanedFullName.ToLowerInvariant().Replace(" ", ".");

            // Append 3-digit random suffix for uniqueness
            var username = baseUsername;
            var attempts = 0;
            while (isUsernameTaken(username) && attempts < 100)
            {
                var randomSuffix = RandomNumberGenerator.GetInt32(100, 999);
                username = $"{baseUsername}.{randomSuffix}";
                attempts++;
            }

            var temporaryPassword = GenerateSecurePassword(8);

            return new StudentCredentialDto
            {
                FullName = fullName,
                Username = username,
                TemporaryPassword = temporaryPassword
            };
        }

        private static string GenerateSecurePassword(int length)
        {
            var bytes = new byte[length];
            using var rng = RandomNumberGenerator.Create();
            rng.GetBytes(bytes);

            var sb = new StringBuilder(length);
            foreach (var b in bytes)
            {
                sb.Append(TempPasswordChars[b % TempPasswordChars.Length]);
            }
            return sb.ToString();
        }

        private static string NormalizeName(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return "student";

            // Transliterate Azerbaijani characters
            text = text.Replace("Ə", "E").Replace("ə", "e")
                       .Replace("Ç", "C").Replace("ç", "c")
                       .Replace("Ğ", "G").Replace("ğ", "g")
                       .Replace("İ", "I").Replace("i", "i")
                       .Replace("Ö", "O").Replace("ö", "o")
                       .Replace("Ş", "S").Replace("ş", "s")
                       .Replace("Ü", "U").Replace("ü", "u");

            // Strip accents & special chars
            var normalizedString = text.Normalize(NormalizationForm.FormD);
            var stringBuilder = new StringBuilder();

            foreach (var c in normalizedString)
            {
                var unicodeCategory = CharUnicodeInfo.GetUnicodeCategory(c);
                if (unicodeCategory != UnicodeCategory.NonSpacingMark && (char.IsLetterOrDigit(c) || c == ' '))
                {
                    stringBuilder.Append(c);
                }
            }

            return Regex.Replace(stringBuilder.ToString().Trim(), @"\s+", " ");
        }
    }
}
