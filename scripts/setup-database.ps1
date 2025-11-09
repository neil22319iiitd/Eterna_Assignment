# PowerShell script to set up PostgreSQL database on Windows
# This script helps you create the database if PostgreSQL is installed

Write-Host "=== PostgreSQL Database Setup ===" -ForegroundColor Cyan
Write-Host ""

# Check if PostgreSQL is installed
$psqlPath = Get-Command psql -ErrorAction SilentlyContinue

if (-not $psqlPath) {
    Write-Host "PostgreSQL psql command not found in PATH." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Please choose one of the following options:" -ForegroundColor Yellow
    Write-Host "1. Install PostgreSQL from: https://www.postgresql.org/download/windows/" -ForegroundColor Green
    Write-Host "2. Use pgAdmin (GUI) to create the database" -ForegroundColor Green
    Write-Host "3. Add PostgreSQL bin directory to PATH" -ForegroundColor Green
    Write-Host ""
    Write-Host "PostgreSQL is typically installed at:" -ForegroundColor Cyan
    Write-Host "  C:\Program Files\PostgreSQL\<version>\bin" -ForegroundColor White
    Write-Host ""
    Write-Host "To add to PATH temporarily, run:" -ForegroundColor Cyan
    Write-Host "  `$env:Path += ';C:\Program Files\PostgreSQL\14\bin'" -ForegroundColor White
    Write-Host ""
    exit 1
}

Write-Host "PostgreSQL found at: $($psqlPath.Source)" -ForegroundColor Green
Write-Host ""

# Prompt for PostgreSQL password
$password = Read-Host "Enter PostgreSQL password for user 'postgres' (or press Enter if no password)"

# Set password in environment variable
if ($password) {
    $env:PGPASSWORD = $password
}

Write-Host ""
Write-Host "Creating database 'dex_orders'..." -ForegroundColor Cyan

# Create database
$createDbCommand = "CREATE DATABASE dex_orders;"
$result = & psql -U postgres -c $createDbCommand 2>&1

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Database 'dex_orders' created successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "The application will automatically create the tables on first run." -ForegroundColor Cyan
    Write-Host ""
} else {
    if ($result -match "already exists") {
        Write-Host "✓ Database 'dex_orders' already exists!" -ForegroundColor Yellow
    } else {
        Write-Host "✗ Error creating database:" -ForegroundColor Red
        Write-Host $result -ForegroundColor Red
        Write-Host ""
        Write-Host "Common issues:" -ForegroundColor Yellow
        Write-Host "- Wrong password" -ForegroundColor White
        Write-Host "- PostgreSQL service not running" -ForegroundColor White
        Write-Host "- User 'postgres' doesn't exist" -ForegroundColor White
        Write-Host ""
        Write-Host "To check if PostgreSQL is running:" -ForegroundColor Cyan
        Write-Host "  Get-Service -Name postgresql*" -ForegroundColor White
    }
}

# Clear password from environment
$env:PGPASSWORD = $null

