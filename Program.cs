using System;
using System.IO;
using System.Linq;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MathPlatform.Infrastructure.Data;
using MathPlatform.Infrastructure.Services;
using MathPlatform.Core.Entities;

var builder = WebApplication.CreateBuilder(args);

// Dynamically bind to the PORT environment variable supplied by Render / Cloud Hosts
var port = Environment.GetEnvironmentVariable("PORT") ?? "8080";
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Add Controllers & Swagger
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Get Connection Strings / Environment Variables for Cloud Deployment
var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
string connectionString;

if (!string.IsNullOrEmpty(databaseUrl))
{
    // Parse Heroku/Render/Railway "postgres://user:pass@host:port/dbname" format
    connectionString = ParseDatabaseUrl(databaseUrl);
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseNpgsql(connectionString));
}
else
{
    var pgConn = builder.Configuration.GetConnectionString("DefaultConnection");
    var usePg = Environment.GetEnvironmentVariable("USE_POSTGRES") == "true";
    
    if (usePg && !string.IsNullOrEmpty(pgConn))
    {
        builder.Services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(pgConn));
    }
    else
    {
        // Persistent SQLite for local testing
        var sqliteConn = builder.Configuration.GetConnectionString("SqliteConnection") ?? "Data Source=mathplatform.db";
        builder.Services.AddDbContext<AppDbContext>(options =>
            options.UseSqlite(sqliteConn));
    }
}

// Scoped CurrentUserService & Services
builder.Services.AddScoped<ICurrentUserService, MockCurrentUserService>();
builder.Services.AddSingleton<CredentialGeneratorService>();

var app = builder.Build();

// Ensure Database & Tables are created and seed default Teacher user
using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    dbContext.Database.EnsureCreated();

    // Seed default teacher if no teacher exists
    if (!dbContext.Users.Any(u => u.Role == UserRole.Teacher))
    {
        dbContext.Users.Add(new User
        {
            FullName = "Rəşid Müəllim (Riyaziyyat)",
            Username = "teacher",
            PasswordHash = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("teacher123")),
            IsTemporaryPassword = false,
            Role = UserRole.Teacher
        });
        dbContext.SaveChanges();
    }
}

// Enable Swagger UI
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "MathPlatform API v1");
});

// Serve static files - try multiple base path strategies for Docker/Render compatibility
var possiblePublicPaths = new[]
{
    Path.Combine(builder.Environment.ContentRootPath, "public"),
    Path.Combine(AppContext.BaseDirectory, "public"),
    Path.Combine(Directory.GetCurrentDirectory(), "public"),
    "/app/public"
};

var publicPath = possiblePublicPaths.FirstOrDefault(Directory.Exists);

if (publicPath != null)
{
    var fileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(publicPath);

    app.UseDefaultFiles(new DefaultFilesOptions
    {
        FileProvider = fileProvider,
        RequestPath = "",
        DefaultFileNames = new[] { "index.html" }
    });

    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = fileProvider,
        RequestPath = ""
    });
}
else
{
    // Debug: log searched paths if none found
    app.Logger.LogWarning("Static files 'public' directory NOT FOUND. Searched: {paths}",
        string.Join(", ", possiblePublicPaths));
}

app.UseAuthorization();
app.MapControllers();

app.Run();

// Helper method to convert "postgres://user:password@host:port/database" to Npgsql connection string
static string ParseDatabaseUrl(string uriString)
{
    var uri = new Uri(uriString);
    var userInfo = uri.UserInfo.Split(':');
    var user = userInfo[0];
    var password = userInfo.Length > 1 ? userInfo[1] : "";
    var host = uri.Host;
    var port = uri.Port > 0 ? uri.Port : 5432;
    var database = uri.AbsolutePath.TrimStart('/');

    return $"Host={host};Port={port};Database={database};Username={user};Password={password};SSL Mode=Require;Trust Server Certificate=true;";
}

public class MockCurrentUserService : ICurrentUserService
{
    public Guid UserId { get; } = Guid.NewGuid();
    public UserRole Role { get; } = UserRole.Teacher;
    public Guid[] UserGroupIds { get; } = Array.Empty<Guid>();
}
