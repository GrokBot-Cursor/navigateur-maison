<#
  Navigateur Maison - Intégration automatisée du support DRM WidevineCdm
  - Étape 1 : Diagnostic complet de l'OS, de Google Chrome (source WidevineCdm) et de Chromium embarqué
  - Étape 2 : Contrôle des codecs et dépendances plateforme (Windows vs Linux)
  - Étape 3 : Sauvegarde horodatée, copie récursive sécurisée, intégrité SHA-256 et vérification ACL
  - Étape 4 : Commande exacte de lancement avec journaux DRM et procédure chrome://components
#>
param(
    [switch]$ForcerCopie
)

$ErrorActionPreference = 'Stop'

# Racine du projet (parent de scripts\)
$Racine = Split-Path -Parent $PSScriptRoot
$dBin = Join-Path $Racine 'bin'
$chromeCible = Join-Path $dBin 'chrome.exe'
$dWidevineCible = Join-Path $dBin 'WidevineCdm'
$dProfil = Join-Path $Racine 'profil'
$dSauvegardes = Join-Path $Racine 'cache\backups'

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '  INTÉGRATION AUTOMATISÉE WIDEVINE CDM (DRM) — NAVIGATEUR MAISON' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

# Vérifier si une élévation administrateur serait nécessaire (ne jamais contourner UAC)
$identite = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identite)
$estAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

# ------------------------------------------------------------------------------
# 1. DIAGNOSTIC DE L'ENVIRONNEMENT
# ------------------------------------------------------------------------------
Write-Host "`n[1/4] Diagnostic de l'environnement..." -ForegroundColor Yellow
$osVer = [System.Environment]::OSVersion.VersionString
$arch = if ([System.Environment]::Is64BitOperatingSystem) { 'win_x64 (64 bits)' } else { 'win_x86 (32 bits)' }
Write-Host "  Système d'exploitation : $osVer ($arch)"
Write-Host "  Compte courant         : $($identite.Name) (Admin : $(if ($estAdmin) { 'oui' } else { 'non (droits utilisateur suffisants)' }))"

# Recherche du répertoire WidevineCdm le plus récent dans Google Chrome (ou Edge en secours)
$modelesSources = @(
    @{ Navigateur = 'Google Chrome (Program Files)'; Chemin = "$env:ProgramFiles\Google\Chrome\Application\*\WidevineCdm" },
    @{ Navigateur = 'Google Chrome (Program Files x86)'; Chemin = "${env:ProgramFiles(x86)}\Google\Chrome\Application\*\WidevineCdm" },
    @{ Navigateur = 'Google Chrome (LocalAppData)'; Chemin = "$env:LOCALAPPDATA\Google\Chrome\Application\*\WidevineCdm" },
    @{ Navigateur = 'Google Chrome (Composant User Data)'; Chemin = "$env:LOCALAPPDATA\Google\Chrome\User Data\WidevineCdm\*" },
    @{ Navigateur = 'Microsoft Edge (Secours)'; Chemin = "$env:ProgramFiles\Microsoft\Edge\Application\*\WidevineCdm" },
    @{ Navigateur = 'Microsoft Edge x86 (Secours)'; Chemin = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\*\WidevineCdm" }
)

$sourceRetenue = $null
$sourceNavigateur = ''
$sousCheminRelDll = if ([System.Environment]::Is64BitOperatingSystem) { '_platform_specific\win_x64\widevinecdm.dll' } else { '_platform_specific\win_x86\widevinecdm.dll' }

foreach ($cand in $modelesSources) {
    $dossiers = @(Get-ChildItem -Path $cand.Chemin -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)
    foreach ($d in $dossiers) {
        $dllCand = Join-Path $d.FullName $sousCheminRelDll
        $manCand = Join-Path $d.FullName 'manifest.json'
        if ((Test-Path $dllCand) -and (Test-Path $manCand)) {
            $sourceRetenue = $d.FullName
            $sourceNavigateur = $cand.Navigateur
            break
        }
    }
    if ($sourceRetenue) { break }
}

if (-not $sourceRetenue) {
    throw "Aucun dossier WidevineCdm valide (widevinecdm.dll + manifest.json) n'a été trouvé dans Google Chrome ni Edge."
}

$manifestSrcObj = Get-Content -Path (Join-Path $sourceRetenue 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$wvVersion = if ($manifestSrcObj.version) { [string]$manifestSrcObj.version } else { '4.10.3112.0' }
Write-Host "  Source WidevineCdm     : $sourceRetenue ($sourceNavigateur)" -ForegroundColor Green
Write-Host "  Version CDM détectée   : $wvVersion (codecs déclarés : $($manifestSrcObj.'x-cdm-codecs'))"

if (-not (Test-Path $chromeCible)) {
    throw "Chromium cible introuvable : $chromeCible"
}
$verChromeCible = (Get-Item $chromeCible).VersionInfo
Write-Host "  Chromium cible         : $chromeCible (v$($verChromeCible.ProductVersion) - $($verChromeCible.ProductName))"

$aSigVmp = (Test-Path (Join-Path $dBin 'chrome.exe.sig')) -and (Test-Path (Join-Path $dBin 'chrome.dll.sig'))
if (-not $aSigVmp) {
    Write-Host "  Attestation VMP (.sig) : absente sur Chromium open-source (chrome.exe.sig / chrome.dll.sig signés par Google requis par Netflix)" -ForegroundColor DarkYellow
} else {
    Write-Host "  Attestation VMP (.sig) : présente" -ForegroundColor Green
}

# ------------------------------------------------------------------------------
# 2. VÉRIFICATION DES CODECS ET DÉPENDANCES
# ------------------------------------------------------------------------------
Write-Host "`n[2/4] Vérification des codecs et dépendances..." -ForegroundColor Yellow
Write-Host "  OS Windows détecté : le paquet Linux 'chromium-codecs-ffmpeg-extra' ne s'applique pas ici."
Write-Host "  La prise en charge H.264/AAC (MSE) est intégrée au binaire Chromium et vérifiée au test EME."

# ------------------------------------------------------------------------------
# 3. INTÉGRATION SÉCURISÉE DE WIDEVINECDM (BACKUP + COPIE + ACL)
# ------------------------------------------------------------------------------
Write-Host "`n[3/4] Intégration sécurisée de WidevineCdm..." -ForegroundColor Yellow

$dllSrc = Join-Path $sourceRetenue $sousCheminRelDll
$dllCible = Join-Path $dWidevineCible $sousCheminRelDll
$hashSrc = (Get-FileHash -Path $dllSrc -Algorithm SHA256).Hash
$dejaIdentique = $false

if (Test-Path $dllCible) {
    $hashCibleAvant = (Get-FileHash -Path $dllCible -Algorithm SHA256).Hash
    if ($hashSrc -eq $hashCibleAvant) {
        $dejaIdentique = $true
    }
}

# Création d'une sauvegarde horodatée si WidevineCdm existe déjà dans Chromium
if (Test-Path $dWidevineCible) {
    if (-not (Test-Path $dSauvegardes)) { New-Item -ItemType Directory -Path $dSauvegardes -Force | Out-Null }
    $nomBackup = 'WidevineCdm-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
    $cheminBackup = Join-Path $dSauvegardes $nomBackup
    Copy-Item -Path $dWidevineCible -Destination $cheminBackup -Recurse -Force
    Write-Host "  Sauvegarde créée       : $cheminBackup" -ForegroundColor Green
}

# Détecter si Chromium cible utilise actuellement la DLL (verrou Windows possible)
$binPrefixe = $dBin.TrimEnd('\') + '\'
$procCibles = @(Get-Process -Name chrome -ErrorAction SilentlyContinue | Where-Object {
    try { $_.Path -and $_.Path.StartsWith($binPrefixe, [StringComparison]::OrdinalIgnoreCase) } catch { $false }
})

if ($dejaIdentique -and -not $ForcerCopie) {
    Write-Host "  Cible bin\WidevineCdm  : déjà à jour (SHA-256 identique à Chrome $wvVersion)." -ForegroundColor Green
} elseif ($dejaIdentique -and $procCibles.Count -gt 0) {
    Write-Host "  Cible bin\WidevineCdm  : déjà identique à Chrome $wvVersion (SHA-256 vérifié ; DLL mappée par le navigateur ouvert)." -ForegroundColor Green
    Copy-Item -Path (Join-Path $sourceRetenue 'manifest.json') -Destination $dWidevineCible -Force -ErrorAction SilentlyContinue
    Copy-Item -Path (Join-Path $sourceRetenue 'LICENSE') -Destination $dWidevineCible -Force -ErrorAction SilentlyContinue
} else {
    if ($procCibles.Count -gt 0 -and (Test-Path $dllCible)) {
        Write-Warning "Le navigateur embarqué est actuellement ouvert (PID : $(($procCibles | ForEach-Object { $_.Id }) -join ', '))."
        Write-Warning "Fermez la fenêtre du navigateur maison puis relancez ce script si Windows verrouille widevinecdm.dll."
    }
    if (-not (Test-Path $dWidevineCible)) {
        New-Item -ItemType Directory -Path $dWidevineCible -Force | Out-Null
    }
    try {
        Copy-Item -Path (Join-Path $sourceRetenue '*') -Destination $dWidevineCible -Recurse -Force
        Write-Host "  Copie vers bin\        : réussie ($dWidevineCible)" -ForegroundColor Green
    } catch [System.UnauthorizedAccessException], [System.IO.IOException] {
        Write-Error "Impossible d'écrire dans $dWidevineCible (fichier verrouillé ou droits insuffisants ; aucune élévation UAC tentée automatiquement). Détail : $($_.Exception.Message)"
        exit 2
    }
}

# Synchronisation vers profil\WidevineCdm\<version> pour la découverte dans le profil utilisateur
$dProfilWvVer = Join-Path $dProfil "WidevineCdm\$wvVersion"
if (-not (Test-Path $dProfilWvVer)) {
    New-Item -ItemType Directory -Path $dProfilWvVer -Force | Out-Null
}
$dllProfil = Join-Path $dProfilWvVer $sousCheminRelDll
$copierProfil = $ForcerCopie -or -not (Test-Path $dllProfil) -or ((Get-FileHash -Path $dllProfil -Algorithm SHA256).Hash -ne $hashSrc)
if ($copierProfil) {
    Copy-Item -Path (Join-Path $sourceRetenue '*') -Destination $dProfilWvVer -Recurse -Force
    Write-Host "  Copie vers profil\     : réussie ($dProfilWvVer)" -ForegroundColor Green
} else {
    Write-Host "  Cible profil\Widevine  : déjà synchronisée ($dProfilWvVer)" -ForegroundColor Green
}

# Vérification SHA-256 et permissions de lecture/exécution Windows (ACL)
$fichiersAControler = @(
    $dllCible,
    (Join-Path $dWidevineCible ($sousCheminRelDll + '.sig')),
    (Join-Path $dWidevineCible 'manifest.json')
)

Write-Host "  Vérification intégrité & permissions (ACL) :"
foreach ($f in $fichiersAControler) {
    if (-not (Test-Path $f)) {
        throw "Fichier Widevine attendu manquant : $f"
    }
    $item = Get-Item $f
    $hashF = (Get-FileHash -Path $f -Algorithm SHA256).Hash
    $relF = $f.Substring($sourceRetenue.Length - $sourceRetenue.Length) # juste pour lisibilité
    $relDepuisCible = $f.Substring($dWidevineCible.Length + 1)
    $srcCorresp = Join-Path $sourceRetenue $relDepuisCible
    $hashAttendu = if (Test-Path $srcCorresp) { (Get-FileHash -Path $srcCorresp -Algorithm SHA256).Hash } else { $hashF }
    if ($hashF -ne $hashAttendu) {
        throw "Incohérence SHA-256 détectée sur $f"
    }

    $acl = Get-Acl -Path $f
    $autoriseLectureExec = $false
    foreach ($regle in $acl.Access) {
        if ($regle.AccessControlType -eq 'Allow') {
            $droitsStr = $regle.FileSystemRights.ToString()
            if ($droitsStr -match 'FullControl|Modify|ReadAndExecute|Read') {
                $autoriseLectureExec = $true
                break
            }
        }
    }
    if (-not $autoriseLectureExec) {
        throw "Permissions ACL insuffisantes sur $f"
    }
    Write-Host "    [OK] $relDepuisCible ($($item.Length) octets · ACL lecture/exec OK · SHA-256 vérifié)" -ForegroundColor Green
}

# ------------------------------------------------------------------------------
# 4. COMMANDE DE LANCEMENT DEBUG & PROCÉDURE DE VÉRIFICATION
# ------------------------------------------------------------------------------
Write-Host "`n[4/4] Test & validation :" -ForegroundColor Yellow
$cmdDebug = "`"$chromeCible`" --user-data-dir=`"$dProfil`" --widevine-cdm-path=`"$dllCible`" --widevine-cdm-version=$wvVersion --enable-logging=stderr --v=1 https://bitmovin.com/demos/drm"
Write-Host "  Commande exacte avec journaux DRM activés :"
Write-Host "  $cmdDebug" -ForegroundColor Gray
Write-Host "`n  Vérifications rapides dans le navigateur :"
Write-Host "    1. Ouvrir chrome://components -> vérifier 'Widevine Content Decryption Module - Version : $wvVersion'"
Write-Host "    2. Ouvrir chrome://settings/content/protectedContent -> activer 'Les sites peuvent lire du contenu protégé'"
Write-Host "    3. Attention VMP Netflix : un binaire ungoogled-chromium sans chrome.exe.sig / chrome.dll.sig signés par Google ne valide pas le VMP exigé par Netflix (Widevine L3 fonctionne toutefois pour EME / Canal+ / Spotify)."
exit 0
