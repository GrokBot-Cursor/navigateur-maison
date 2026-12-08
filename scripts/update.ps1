<#
  Navigateur maison - mise à jour de Ungoogled Chromium
  - Sans paramètre : installe la dernière release si elle est plus récente.
    L'ancienne version est gardée dans bin.old\ (retour arrière possible).
  - -Retour : revient à la version gardée dans bin.old\ (échange bin et bin.old).
  - -Forcer : ferme le Navigateur maison s'il est ouvert, sans demander.
#>
param([switch]$Retour, [switch]$Forcer, [switch]$SansPause)

$Racine = Join-Path $env:USERPROFILE 'Downloads\Grok\Navigateur'

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'commun.ps1')
$Racine = Resolve-Racine -RacineParDefaut $Racine -DossierScripts $PSScriptRoot
$journal = Initialize-Journal -Racine $Racine -Prefixe 'update'

$bin    = Join-Path $Racine 'bin'
$binOld = Join-Path $Racine 'bin.old'
$binNew = Join-Path $Racine 'bin.new'
$fVersion = Join-Path $Racine 'config\version-chromium.txt'

function Close-Navigateur {
    $p = @(Get-ProcessusChromium -Racine $Racine)
    if ($p.Count -eq 0) { return $true }
    if (-not $Forcer) {
        $rep = Read-Host 'Le Navigateur maison est ouvert. Le fermer maintenant ? (O/N)'
        if ($rep -notmatch '^[oOyY]') { return $false }
    }
    $p | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    return (@(Get-ProcessusChromium -Racine $Racine).Count -eq 0)
}

$code = 0
try {
    if ($script:AvertRacine) { Write-Log $script:AvertRacine 'AVERT' }
    $actuelle = if (Test-Path $fVersion) { (Get-Content $fVersion -Raw).Trim() } else { '' }
    Write-Log "Version installée : $(if ($actuelle) { $actuelle } else { 'aucune' })"

    if ($Retour) {
        if (-not (Test-Path (Join-Path $binOld 'chrome.exe'))) { throw 'Aucune ancienne version dans bin.old\ : retour impossible.' }
        if (-not (Close-Navigateur)) { throw 'Navigateur toujours ouvert : retour annulé.' }
        $tmp = Join-Path $Racine 'bin.echange'
        if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
        if (Test-Path $bin) { Rename-Item $bin 'bin.echange' }
        Rename-Item $binOld 'bin'
        if (Test-Path $tmp) { Rename-Item $tmp 'bin.old' }
        $v = if (Test-Path (Join-Path $bin 'version.txt')) { (Get-Content (Join-Path $bin 'version.txt') -Raw).Trim() } else { 'inconnue' }
        Set-Content -Path $fVersion -Value $v -Encoding ASCII
        Write-Log "Retour effectué : version $v active (la version récente est dans bin.old\)." 'OK'
    } else {
        $rel = Get-DerniereReleaseChromium
        Write-Log "Dernière version publiée : $($rel.Version)"
        if ($actuelle -eq $rel.Version -and (Test-Path (Join-Path $bin 'chrome.exe'))) {
            Write-Log 'Déjà à jour, rien à faire.' 'OK'
        } else {
            Install-ChromiumDansDossier -Release $rel -Racine $Racine -Destination $binNew
            if (-not (Close-Navigateur)) {
                Remove-Item $binNew -Recurse -Force -ErrorAction SilentlyContinue
                throw 'Navigateur toujours ouvert : mise à jour annulée (rien n''a changé).'
            }
            if (Test-Path $bin) {
                if (-not (Test-Path (Join-Path $bin 'version.txt')) -and $actuelle) { Set-Content (Join-Path $bin 'version.txt') $actuelle -Encoding ASCII }
                if (Test-Path $binOld) { Remove-Item $binOld -Recurse -Force }
                Rename-Item $bin 'bin.old'
            }
            Rename-Item $binNew 'bin'
            Set-Content -Path $fVersion -Value $rel.Version -Encoding ASCII
            Write-Log "Mise à jour faite : $actuelle -> $($rel.Version). Ancienne version gardée dans bin.old\ (retour : update.ps1 -Retour)." 'OK'
        }
    }
} catch {
    Write-Log "Mise à jour non faite : $($_.Exception.Message)" 'ERREUR'
    Write-Log "Envoie-moi le fichier : $journal" 'AFAIRE'
    $code = 1
}
if (-not $SansPause) { [void](Read-Host 'Appuie sur Entrée pour fermer') }
exit $code
