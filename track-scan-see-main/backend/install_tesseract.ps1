# PowerShell script to install Tesseract OCR on Windows
Write-Host "Installing Tesseract OCR..." -ForegroundColor Green

# Download Tesseract installer
$url = "https://digi.bib.uni-mannheim.de/tesseract/tesseract-ocr-w64-setup-5.3.3.20231005.exe"
$installerPath = "$env:TEMP\tesseract-installer.exe"

Write-Host "Downloading Tesseract installer..." -ForegroundColor Yellow
Invoke-WebRequest -Uri $url -OutFile $installerPath

Write-Host "Running installer (please complete installation manually)..." -ForegroundColor Yellow
Start-Process -FilePath $installerPath -Wait

# Add Tesseract to PATH (you may need to restart your terminal)
$tesseractPath = "C:\Program Files\Tesseract-OCR"
if (Test-Path $tesseractPath) {
    Write-Host "Adding Tesseract to PATH..." -ForegroundColor Green
    $currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if ($currentPath -notlike "*$tesseractPath*") {
        $newPath = "$currentPath;$tesseractPath"
        [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
        Write-Host "Tesseract added to PATH. Please restart your terminal." -ForegroundColor Green
    }
} else {
    Write-Host "Tesseract installation directory not found. Please check installation." -ForegroundColor Red
}

Write-Host "Installation complete! Please restart your backend server." -ForegroundColor Green
