# Multi-stage Dockerfile for C# ASP.NET Core + Static Frontend deployment
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY ["MathPlatform.csproj", "./"]
RUN dotnet restore "MathPlatform.csproj"

COPY . .
RUN dotnet publish "MathPlatform.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Explicitly ensure public static files are copied to published output
RUN cp -r public /app/publish/public || true

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /app/publish .

ENTRYPOINT ["dotnet", "MathPlatform.dll"]
