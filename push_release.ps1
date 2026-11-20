# push_release.ps1 — безопасно кладёт новые билды в downloads/ и пушит сайт.
#
# Использование:
#   .\push_release.ps1 -Version "1.0.2" -ArtifactsDir "C:\Users\Комп\Downloads\elyon-release"
#
# Перед запуском создай описание релиза release_notes\<Version>.json (его показывает приложение в окне обновления):
#   { "ru": ["что нового 1", "что нового 2"], "en": ["what's new 1", "what's new 2"] }
# Скрипт также считает SHA-256 всех файлов: пишет их в downloads\version.json (поле sha256) и downloads\SHA256SUMS.txt
# (сайт показывает их в блоке «Verify your download»).
#
# Ожидает, что в ArtifactsDir лежат файлы (имена ГИБКИЕ — скрипт сам находит по
# расширению/шаблону, чтобы не зависеть от точных имён, которые раздаёт GitHub Actions):
#   *.zip                (Windows)
#   *arm64*.apk          (Android 64-bit)
#   *arm32*.apk или *armeabi*.apk (Android 32-bit)
#   *.tar.gz             (Linux)
#   *.dmg                (macOS)

param(
    [Parameter(Mandatory=$true)][string]$Version,
    [Parameter(Mandatory=$true)][string]$ArtifactsDir,
    [string]$NotesFile = ""
)

$ErrorActionPreference = "Stop"
$RepoDir = $PSScriptRoot
$DownloadsDir = Join-Path $RepoDir "downloads"

if ($Version -notmatch '^\d+\.\d+(\.\d+)?$') {
    Write-Error "Версия '$Version' не похожа на номер версии (ожидалось что-то вроде 1.0.2 или 2.0). Прервано."
    exit 1
}

# Описание релиза для окна «Доступно обновление» в приложении (обязательно: без него прерываемся, ничего не меняя).
if (-not $NotesFile) { $NotesFile = Join-Path $RepoDir "release_notes\$Version.json" }
if (-not (Test-Path $NotesFile)) {
    Write-Error "Нет описания релиза: $NotesFile. Создай файл вида { ""ru"": [""..."" ], ""en"": [""..."" ] } (что изменилось в этой версии) и запусти снова. Прервано, ничего не изменено."
    exit 1
}
$notes = Get-Content $NotesFile -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $notes.ru -or -not $notes.en -or @($notes.ru).Count -eq 0 -or @($notes.en).Count -eq 0) {
    Write-Error "В $NotesFile должны быть непустые списки ru и en. Прервано, ничего не изменено."
    exit 1
}
Write-Host "Описание релиза: ru=$(@($notes.ru).Count) пунктов, en=$(@($notes.en).Count) пунктов ($NotesFile)" -ForegroundColor Cyan

# Карта: целевое имя файла в downloads/ -> паттерн поиска в ArtifactsDir
$FileMap = @{
    "elyon-ai-windows.zip"        = "*.zip"
    "elyon-ai-android-arm64.apk"  = "*arm64*.apk"
    "elyon-ai-android-arm32.apk"  = "*armeabi*.apk", "*arm32*.apk"
    "elyon-ai-linux.tar.gz"       = "*.tar.gz"
    "elyon-ai-macos.dmg"          = "*.dmg"
}

# Минимальные размеры (байт) — грубая, но надёжная защита от пустых/битых файлов,
# из-за которых в прошлый раз в репозиторий попали невалидные версии.
$MinSizes = @{
    "elyon-ai-windows.zip"        = 5MB
    "elyon-ai-android-arm64.apk"  = 5MB
    "elyon-ai-android-arm32.apk"  = 5MB
    "elyon-ai-linux.tar.gz"       = 5MB
    "elyon-ai-macos.dmg"          = 5MB
}

Write-Host "== Ищу файлы в $ArtifactsDir ==" -ForegroundColor Cyan
$resolved = @{}
foreach ($target in $FileMap.Keys) {
    $patterns = $FileMap[$target]
    $found = $null
    foreach ($pattern in $patterns) {
        $match = Get-ChildItem -Path $ArtifactsDir -Recurse -Filter $pattern -File -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($match) { $found = $match; break }
    }
    if (-not $found) {
        Write-Error "Не нашёл файл для '$target' (искал: $($patterns -join ', ')) в $ArtifactsDir. Прервано, ничего не изменено."
        exit 1
    }
    $sizeOk = $found.Length -ge $MinSizes[$target]
    $sizeMb = [math]::Round($found.Length / 1MB, 1)
    $minMb  = [math]::Round($MinSizes[$target] / 1MB, 1)
    if (-not $sizeOk) {
        Write-Error "Файл для '$target' ($($found.Name)) весит всего $sizeMb МБ — подозрительно мало (ожидал минимум $minMb МБ). Похоже на битый/неполный файл. Прервано, ничего не изменено."
        exit 1
    }
    Write-Host "  OK: $target  <-  $($found.Name)  ($sizeMb МБ)" -ForegroundColor Green
    $resolved[$target] = $found.FullName
}

Write-Host "`n== Все файлы найдены и прошли проверку размера. Копирую в downloads/ ==" -ForegroundColor Cyan
foreach ($target in $resolved.Keys) {
    $dest = Join-Path $DownloadsDir $target
    # Если билды уже лежат прямо в downloads/ (скачали туда, либо -ArtifactsDir указывает на downloads/ или корень репо),
    # источник и назначение совпадают, и Copy-Item падает с «не может перезаписать сам себя». Копировать нечего - файл уже на месте.
    if ([IO.Path]::GetFullPath($resolved[$target]) -ieq [IO.Path]::GetFullPath($dest)) {
        Write-Host "  Уже на месте: $target (источник = downloads/, копирование пропущено)"
        continue
    }
    Copy-Item -Path $resolved[$target] -Destination $dest -Force
    Write-Host "  Скопировано: $target"
}

Write-Host "`n== Считаю SHA-256 ==" -ForegroundColor Cyan
$KeyMap = [ordered]@{
    "windows"       = "elyon-ai-windows.zip"
    "android_arm64" = "elyon-ai-android-arm64.apk"
    "android_arm32" = "elyon-ai-android-arm32.apk"
    "linux"         = "elyon-ai-linux.tar.gz"
    "macos"         = "elyon-ai-macos.dmg"
}
$hashes = [ordered]@{}
$sumsLines = @()
foreach ($key in $KeyMap.Keys) {
    $name = $KeyMap[$key]
    $h = (Get-FileHash -Path (Join-Path $DownloadsDir $name) -Algorithm SHA256).Hash.ToLower()
    $hashes[$key] = $h
    $sumsLines += "$h *$name"
    Write-Host "  $name  $h"
}
# Формат совместим с `sha256sum -c` / `shasum -a 256 -c`; без BOM, переводы строк LF.
[IO.File]::WriteAllText((Join-Path $DownloadsDir "SHA256SUMS.txt"), (($sumsLines -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($false)))

Write-Host "`n== Обновляю downloads/version.json ==" -ForegroundColor Cyan
$versionJsonPath = Join-Path $DownloadsDir "version.json"
$json = Get-Content $versionJsonPath -Raw | ConvertFrom-Json
$oldVersion = $json.version
$json.version = $Version
$json | Add-Member -NotePropertyName sha256 -NotePropertyValue ([pscustomobject]$hashes) -Force
$json | Add-Member -NotePropertyName notes -NotePropertyValue ([pscustomobject]@{ ru = @($notes.ru); en = @($notes.en) }) -Force
# Без BOM: Set-Content -Encoding utf8 в PowerShell 5.1 добавляет BOM, и jsonDecode в приложении падал бы на проверке обновлений.
[IO.File]::WriteAllText($versionJsonPath, (($json | ConvertTo-Json -Depth 6) + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
Write-Host "  Версия: $oldVersion -> $Version"

Write-Host "`n== git add / commit / push ==" -ForegroundColor Cyan
Push-Location $RepoDir
try {
    & git add downloads/ release_notes/
    & git commit -m "release: v$Version"
    & git push
} finally {
    Pop-Location
}

Write-Host "`nГотово. Приложения подхватят v$Version при следующей проверке обновлений." -ForegroundColor Green
