using System;
using System.IO;
using System.Linq;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MathPlatform.Infrastructure.Data;
using MathPlatform.Infrastructure.Services;
using MathPlatform.Core.Entities;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// Dynamically bind to the PORT environment variable supplied by Render / Cloud Hosts
var port = Environment.GetEnvironmentVariable("PORT") ?? "8080";
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Add Controllers & Swagger
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// CORS - allow all origins for development and Render deployment
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

// Database Configuration
var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");

if (!string.IsNullOrEmpty(databaseUrl))
{
    var connString = ParseDatabaseUrl(databaseUrl);
    Console.WriteLine($"[DB Config] Using PostgreSQL connection.");
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseNpgsql(connString));
}
else if (Environment.GetEnvironmentVariable("USE_POSTGRES") == "true")
{
    var pgConn = builder.Configuration.GetConnectionString("DefaultConnection");
    builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(pgConn));
}
else
{
    // Local SQLite fallback
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseSqlite("Data Source=mathplatform.db"));
}

builder.Services.AddSingleton<CredentialGeneratorService>();

var app = builder.Build();

// Auto-create DB tables + seed default teacher
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();

    if (!db.Users.Any(u => u.Role == UserRole.Teacher))
    {
        db.Users.Add(new User
        {
            FullName = "Rəşid Müəllim (Riyaziyyat)",
            Username = "teacher",
            PasswordHash = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("teacher123")),
            IsTemporaryPassword = false,
            Role = UserRole.Teacher
        });
        db.SaveChanges();
    }
}

app.UseCors();

app.UseSwagger();
app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "MathPlatform API v1"));

// Serve static frontend from /public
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
    var fp = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(publicPath);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = fp, RequestPath = "", DefaultFileNames = new[] { "index.html" } });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = fp, RequestPath = "" });
}

app.MapControllers();
app.Run();

static string ParseDatabaseUrl(string databaseUrl)
{
    // If it's already a standard connection string (contains '='), return as-is
    if (databaseUrl.Contains("Host=") || databaseUrl.Contains("Server="))
    {
        return databaseUrl;
    }

    try
    {
        // Normalize scheme for Uri parser
        var uriString = databaseUrl;
        if (uriString.StartsWith("postgres://"))
        {
            uriString = "postgresql://" + uriString.Substring("postgres://".Length);
        }

        var uri = new Uri(uriString);
        var userInfo = uri.UserInfo.Split(new[] { ':' }, 2);
        var user = userInfo.Length > 0 ? System.Net.WebUtility.UrlDecode(userInfo[0]) : "";
        var password = userInfo.Length > 1 ? System.Net.WebUtility.UrlDecode(userInfo[1]) : "";
        var host = uri.Host;
        
        // Ensure port is NEVER negative (-1)
        var portNumber = (uri.Port > 0) ? uri.Port : 5432;
        var dbName = uri.AbsolutePath.TrimStart('/');

        // Use official NpgsqlConnectionStringBuilder to build valid connection string
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = host,
            Port = portNumber,
            Database = dbName,
            Username = user,
            Password = password,
            SslMode = SslMode.Require
        };

        return builder.ConnectionString;
    }
    catch (Exception ex)
    {
        Console.WriteLine($"[ParseDatabaseUrl Error] {ex.Message}");
        return databaseUrl;
    }
}
