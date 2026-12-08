<#
  Navigateur maison - lanceur
  Ouvre Ungoogled Chromium avec le profil dédié et le port de pilotage local (127.0.0.1 uniquement).
  Utilisé par les raccourcis « Navigateur maison » et par le service (route /lancer).
  Lot 3 : crée les fichiers de règles vides du bloqueur s'ils manquent (avant le 1er passage du service).
  Lot 2 : ne charge que les modules actifs (config\modules.json) et applique l'icône maison
  + l'AppUserModelID aux fenêtres (barre des tâches). Le mode développeur des extensions est
  activé par le service via chrome://extensions (le fichier Preferences est signé sous Windows).
  Des adresses peuvent être passées en paramètres : lancer.ps1 https://example.com
#>
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Adresses)

$Racine = Join-Path $env:USERPROFILE 'Downloads\Grok\Navigateur'

$ErrorActionPreference = 'Stop'
$reelle = Split-Path -Parent $PSScriptRoot
if (Test-Path (Join-Path $reelle 'scripts\lancer.ps1')) { $Racine = $reelle }

$chrome   = Join-Path $Racine 'bin\chrome.exe'
$profil   = Join-Path $Racine 'profil'
$dExt     = Join-Path $Racine 'extensions'
$dLogs    = Join-Path $Racine 'logs'
$journal  = Join-Path $dLogs 'lancer.log'
if (-not (Test-Path $dLogs)) { New-Item -ItemType Directory -Path $dLogs -Force | Out-Null }
function Write-Journal([string]$m) { try { Add-Content -Path $journal -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) -Encoding UTF8 } catch { } }

if (-not (Test-Path $chrome)) {
    Write-Journal "chrome.exe introuvable : $chrome"
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [void][System.Windows.Forms.MessageBox]::Show("Navigateur introuvable :`n$chrome`n`nRelance installer.cmd.", 'Navigateur maison')
    } catch { }
    exit 1
}
if (-not (Test-Path $profil)) { New-Item -ItemType Directory -Path $profil -Force | Out-Null }

# Synchronisation automatique de l'avatar de profil Google Chrome (si navigateur pas déjà ouvert)
$binPrefixe = (Join-Path $Racine 'bin') + '\'
$dejaOuvert = @(Get-Process -Name chrome -ErrorAction SilentlyContinue | Where-Object {
    try { $_.Path -and $_.Path.StartsWith($binPrefixe, [StringComparison]::OrdinalIgnoreCase) } catch { $false } }).Count -gt 0

if (-not $dejaOuvert) {
    try {
        $avatarPerso = Join-Path $Racine 'config\avatar-navigateur-x.png'
        $chromeDef = Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data\Default'
        $srcPic = if (Test-Path $avatarPerso) { $avatarPerso } else { Join-Path $chromeDef 'Google Profile Picture.png' }
        $dstDef = Join-Path $profil 'Default'
        $dstPic = Join-Path $dstDef 'Google Profile Picture.png'
        if (-not (Test-Path $dstDef)) { New-Item -ItemType Directory -Path $dstDef -Force | Out-Null }
        if (Test-Path $srcPic) {
            Copy-Item -Path $srcPic -Destination $dstPic -Force -ErrorAction SilentlyContinue
            $dstLs = Join-Path $profil 'Local State'
            if (Test-Path $dstLs) {
                $lsObj = Get-Content -Path $dstLs -Raw -Encoding UTF8 | ConvertFrom-Json
                if ($lsObj.profile -and $lsObj.profile.info_cache -and $lsObj.profile.info_cache.Default) {
                    $def = $lsObj.profile.info_cache.Default
                    $def | Add-Member -NotePropertyName 'gaia_picture_file_name' -NotePropertyValue 'Google Profile Picture.png' -Force
                    $def | Add-Member -NotePropertyName 'use_gaia_picture' -NotePropertyValue $true -Force
                    $def | Add-Member -NotePropertyName 'is_using_default_avatar' -NotePropertyValue $false -Force
                    $def | Add-Member -NotePropertyName 'has_migrated_to_gaia_info' -NotePropertyValue $true -Force
                    $def | Add-Member -NotePropertyName 'last_downloaded_gaia_picture_url_with_size' -NotePropertyValue 'https://local/avatar-navigateur-x.png' -Force
                    $jsonOut = $lsObj | ConvertTo-Json -Depth 20 -Compress
                    [System.IO.File]::WriteAllText($dstLs, $jsonOut, (New-Object System.Text.UTF8Encoding($false)))
                }
            }
        }

        # Garantie du démarrage sur l'Accueil (Nouvel onglet) et épinglage des extensions utiles
        $dstPref = Join-Path $dstDef 'Preferences'
        if (Test-Path $dstPref) {
            $prefObj = Get-Content -Path $dstPref -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($prefObj) {
                $modifie = $false

                # Forcer l'ouverture sur Nouvel onglet (Accueil maison) à chaque démarrage
                $sessionExist = ($prefObj.PSObject.Properties['session'] -and $prefObj.session)
                if (-not $sessionExist) {
                    $prefObj | Add-Member -NotePropertyName 'session' -NotePropertyValue ([PSCustomObject]@{ restore_on_startup = 5 }) -Force
                    $modifie = $true
                } elseif (-not $prefObj.session.PSObject.Properties['restore_on_startup'] -or [int]$prefObj.session.restore_on_startup -ne 5) {
                    $prefObj.session | Add-Member -NotePropertyName 'restore_on_startup' -NotePropertyValue 5 -Force
                    $modifie = $true
                }
                if (-not $prefObj.PSObject.Properties['homepage_is_newtabpage'] -or $prefObj.homepage_is_newtabpage -ne $true) {
                    $prefObj | Add-Member -NotePropertyName 'homepage_is_newtabpage' -NotePropertyValue $true -Force
                    $modifie = $true
                }
                if (-not $prefObj.PSObject.Properties['homepage'] -or $prefObj.homepage -ne 'chrome://newtab') {
                    $prefObj | Add-Member -NotePropertyName 'homepage' -NotePropertyValue 'chrome://newtab' -Force
                    $modifie = $true
                }

                if ($prefObj.extensions) {
                    $pinList = @($prefObj.extensions.pinned_extensions)
                    $aRetirer = @('bbgamohigeddifencgpmlbcpijipdonf')
                    $pinNettoye = @($pinList | Where-Object { $aRetirer -notcontains $_ })
                    if ($pinNettoye.Count -ne $pinList.Count) {
                        $pinList = $pinNettoye
                        $modifie = $true
                    }
                    $aEpingler = @(
                        'afnimdjkomhflpkbfalgbekpfinklomn', # soustitres
                        'gdngmdgeobfmakpacdpkmjmlflcjjjpl', # ocr
                        'jbfobbghhpcniifmapklbpldeoejdeaf', # capture
                        'mhoofalbdgcjcgglgkffemeomndfnenh', # capture-pleine-page
                        'alocciflgmlekanlommjlghfhnmgaghd'  # capture-imprimer (Imprimer & PDF)
                    )
                    foreach ($nid in $aEpingler) {
                        if ($pinList -notcontains $nid) {
                            $pinList += $nid
                            $modifie = $true
                        }
                    }
                    if ($modifie) {
                        $prefObj.extensions | Add-Member -NotePropertyName 'pinned_extensions' -NotePropertyValue $pinList -Force
                    }
                }

                if ($modifie) {
                    $jsonPref = $prefObj | ConvertTo-Json -Depth 25 -Compress
                    [System.IO.File]::WriteAllText($dstPref, $jsonPref, (New-Object System.Text.UTF8Encoding($false)))
                }
            }
        }
    } catch { }
}

# Modules : sous-dossiers de extensions\ avec un manifest.json, sauf ceux désactivés dans config\modules.json
$desactives = @()
$fModules = Join-Path $Racine 'config\modules.json'
if (Test-Path $fModules) {
    try {
        $cfg = Get-Content -Path $fModules -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($cfg -and $cfg.PSObject.Properties['modules'] -and $cfg.modules) {
            foreach ($prop in $cfg.modules.PSObject.Properties) {
                if ($prop.Value -and $prop.Value.PSObject.Properties['actif'] -and ($prop.Value.actif -eq $false)) { $desactives += $prop.Name }
            }
        }
    } catch { Write-Journal "config\modules.json illisible : tous les modules sont chargés." }
}
$extensions = @()
if (Test-Path $dExt) {
    $extensions = @(Get-ChildItem -Path $dExt -Directory -ErrorAction SilentlyContinue |
        Where-Object { (Test-Path (Join-Path $_.FullName 'manifest.json')) -and ($desactives -notcontains $_.Name) } |
        ForEach-Object { $_.FullName })
}
if ($desactives.Count -gt 0) { Write-Journal ("Modules désactivés : " + ($desactives -join ', ')) }

# Extensions Web Store embarquées (Tampermonkey + scripts, AdGuard, 1Password...) :
# chargées automatiquement si elles ne sont pas déjà installées dans profil\Default\Extensions\<id>
$dWebStore = Join-Path $Racine 'extensions-webstore'
if (Test-Path $dWebStore) {
    $extWebStore = @(Get-ChildItem -Path $dWebStore -Directory -ErrorAction SilentlyContinue | Where-Object {
        $idWs = $_.Name
        $manWs = Join-Path $_.FullName 'manifest.json'
        if (-not (Test-Path $manWs)) { return $false }
        $dejaProfil = Join-Path $profil "Default\Extensions\$idWs"
        if (Test-Path $dejaProfil) {
            $verMan = @(Get-ChildItem -Path $dejaProfil -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName 'manifest.json') })
            if ($verMan.Count -gt 0) { return $false }
        }
        return $true
    } | ForEach-Object { $_.FullName })
    if ($extWebStore.Count -gt 0) {
        $extensions += $extWebStore
        Write-Journal ("Extensions Web Store intégrées chargées : " + (($extWebStore | ForEach-Object { Split-Path $_ -Leaf }) -join ', '))
    }
}

# Fichiers générés par le service (règles du bloqueur, hors Git) : s'il en manque, Chromium refuse le module.
# On crée des fichiers vides ; le service les remplit ensuite avec les listes de filtres converties.
$sansBom = New-Object System.Text.UTF8Encoding($false)
foreach ($dossierMod in $extensions) {
    try {
        $man = Get-Content -Path (Join-Path $dossierMod 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
        $res = @()
        if ($man.PSObject.Properties['declarative_net_request']) { $res = @($man.declarative_net_request.rule_resources) }
        foreach ($rr in $res) {
            $f = Join-Path $dossierMod ($rr.path -replace '/', '\')
            if (-not (Test-Path $f)) {
                $dd = Split-Path -Parent $f
                if (-not (Test-Path $dd)) { New-Item -ItemType Directory -Path $dd -Force | Out-Null }
                [IO.File]::WriteAllText($f, '[]', $sansBom)
                Write-Journal "Fichier de règles vide créé : $f"
            }
        }
        if ($res.Count -gt 0) {
            $dGen = Join-Path $dossierMod 'genere'
            if (-not (Test-Path $dGen)) { New-Item -ItemType Directory -Path $dGen -Force | Out-Null }
            if (-not (Test-Path (Join-Path $dGen 'generique.css'))) { [IO.File]::WriteAllText((Join-Path $dGen 'generique.css'), '', $sansBom) }
            if (-not (Test-Path (Join-Path $dGen 'cosmetique.json'))) { [IO.File]::WriteAllText((Join-Path $dGen 'cosmetique.json'), '{}', $sansBom) }
        }
    } catch { Write-Journal "Contrôle des fichiers générés de $dossierMod impossible : $($_.Exception.Message)" }
}

$dGenScripts = Join-Path $Racine 'extensions\scripts\genere'
if (Test-Path (Join-Path $Racine 'extensions\scripts')) {
    if (-not (Test-Path $dGenScripts)) { New-Item -ItemType Directory -Path $dGenScripts -Force | Out-Null }
    $fJson = Join-Path $dGenScripts 'scripts.json'
    if (-not (Test-Path $fJson)) { [IO.File]::WriteAllText($fJson, '[]', $sansBom) }
}

$options = @(
    "--user-data-dir=`"$profil`"",
    '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=9222',
    '--remote-allow-origins=http://127.0.0.1:9223',
    '--disable-features=DisableLoadExtensionCommandLineSwitch,NtpFooter,NewTabPageFooter,NTPFooterExtensionAttributionEnabled,EnterpriseBadgingForNtpFooter,CustomizeChromeSidePanel,IPH_DesktopCustomizeChrome',
    '--enable-gpu-rasterization',
    '--enable-zero-copy',
    '--ignore-gpu-blocklist',
    '--no-default-browser-check',
    '--no-first-run',
    '--force-dark-mode',
    '--extension-mime-request-handling=always-prompt-for-install'
)

# Widevine CDM (Lot 10 / DRM streaming pour Spotify, Netflix, Canal+, etc.)
# Synchronisation automatique vers la version la plus récente trouvée dans Chrome (Application + User Data),
# le profil DRM dédié, ou Edge (sans jamais bloquer le démarrage si verrouillé).
$dWidevine = Join-Path $Racine 'bin\WidevineCdm'
$wvDll = Join-Path $dWidevine '_platform_specific\win_x64\widevinecdm.dll'
$wvMan = Join-Path $dWidevine 'manifest.json'
function Convertir-VerWv([string]$t) {
    if (-not $t) { return [version]'0.0.0.0' }
    $p = @(($t.Trim() -replace '[^0-9.].*$', '') -split '\.' | Where-Object { $_ -match '^\d+$' })
    while ($p.Count -lt 4) { $p += '0' }
    try { return [version](($p[0..3]) -join '.') } catch { return [version]'0.0.0.0' }
}
$wvLocalVerObj = [version]'0.0.0.0'
if ((Test-Path $wvDll) -and (Test-Path $wvMan)) {
    try {
        $mj = Get-Content -Path $wvMan -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($mj.version) { $wvLocalVerObj = Convertir-VerWv ([string]$mj.version) }
    } catch { }
}
$wvSources = @(
    @{ Pattern = "$env:LOCALAPPDATA\Google\Chrome\User Data\WidevineCdm\*"; Priorite = 4 },
    @{ Pattern = (Join-Path $Racine 'profil-drm-chrome\WidevineCdm\*'); Priorite = 3 },
    @{ Pattern = "$env:ProgramFiles\Google\Chrome\Application\*\WidevineCdm"; Priorite = 2 },
    @{ Pattern = "${env:ProgramFiles(x86)}\Google\Chrome\Application\*\WidevineCdm"; Priorite = 2 },
    @{ Pattern = "$env:LOCALAPPDATA\Google\Chrome\Application\*\WidevineCdm"; Priorite = 2 },
    @{ Pattern = "$env:ProgramFiles\Microsoft\Edge\Application\*\WidevineCdm"; Priorite = 1 },
    @{ Pattern = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\*\WidevineCdm"; Priorite = 1 }
)
$meilleurWv = $null
foreach ($srcWv in $wvSources) {
    $trouves = @(Get-ChildItem -Path $srcWv.Pattern -Directory -ErrorAction SilentlyContinue)
    foreach ($tw in $trouves) {
        $dllCand = Join-Path $tw.FullName '_platform_specific\win_x64\widevinecdm.dll'
        $manCand = Join-Path $tw.FullName 'manifest.json'
        if ((Test-Path $dllCand) -and (Test-Path $manCand)) {
            try {
                $mCand = Get-Content -Path $manCand -Raw -Encoding UTF8 | ConvertFrom-Json
                $vObj = Convertir-VerWv ([string]$mCand.version)
                if (-not $meilleurWv -or ($vObj -gt $meilleurWv.VerObj) -or ($vObj -eq $meilleurWv.VerObj -and $srcWv.Priorite -gt $meilleurWv.Priorite)) {
                    $meilleurWv = [PSCustomObject]@{ Dossier = $tw.FullName; Version = [string]$mCand.version; VerObj = $vObj; Priorite = $srcWv.Priorite }
                }
            } catch { }
        }
    }
}
if ($meilleurWv -and ((-not (Test-Path $wvDll)) -or ($meilleurWv.VerObj -gt $wvLocalVerObj))) {
    try {
        if (-not (Test-Path $dWidevine)) { New-Item -ItemType Directory -Path $dWidevine -Force | Out-Null }
        Copy-Item -Path (Join-Path $meilleurWv.Dossier '*') -Destination $dWidevine -Recurse -Force
        Write-Journal "Widevine CDM synchronisé ($($meilleurWv.Version)) depuis $($meilleurWv.Dossier)"
    } catch { }
}
if (Test-Path $wvDll) {
    $wvVer = '4.10.3112.0'
    if (Test-Path $wvMan) {
        try {
            $mJson = Get-Content -Path $wvMan -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($mJson.version) { $wvVer = $mJson.version }
        } catch { }
    }
    $options += "--widevine-cdm-path=`"$wvDll`""
    $options += "--widevine-cdm-version=$wvVer"

    # Synchroniser vers profil\WidevineCdm\$wvVer pour la détection native Chromium
    $dProfilWv = Join-Path $profil "WidevineCdm\$wvVer"
    $wvDllProfil = Join-Path $dProfilWv '_platform_specific\win_x64\widevinecdm.dll'
    if (-not (Test-Path $wvDllProfil)) {
        try {
            New-Item -ItemType Directory -Path $dProfilWv -Force | Out-Null
            Copy-Item -Path "$dWidevine\*" -Destination $dProfilWv -Recurse -Force
        } catch { }
    }
}

if ($extensions.Count -gt 0) { $options += "--load-extension=`"$($extensions -join ',')`"" }
$adressesFinales = @($Adresses | Where-Object { $_ })
if ($adressesFinales.Count -eq 0) {
    # Au démarrage sans adresse spécifique, ouvrir directement Nouvel onglet (qui charge l'Accueil maison sans ERR_BLOCKED_BY_CLIENT)
    $adressesFinales = @('chrome://newtab')
}
foreach ($a in $adressesFinales) { $options += "`"$($a -replace '"', '')`"" }

$ligne = $options -join ' '
Write-Journal "Lancement ($($extensions.Count) extension(s)) : chrome.exe $ligne"
Start-Process -FilePath $chrome -ArgumentList $ligne -WorkingDirectory (Split-Path -Parent $chrome)

# Icône maison et regroupement dans la barre des tâches (au mieux : sans effet si ça échoue)
$cs = Join-Path $Racine 'scripts\NavigateurWin.cs'
$ico = Join-Path $Racine 'ressources\navigateur.ico'
if ((Test-Path $cs) -and (Test-Path $ico)) {
    try {
        if (-not ('NavigateurMaison.Outils' -as [type])) { Add-Type -Path $cs -ErrorAction Stop }
        $psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
        $relance = "`"$psExe`" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`""
        $total = 0
        for ($i = 0; $i -lt 20; $i++) {
            Start-Sleep -Milliseconds 750
            $pids = @(Get-Process -Name chrome -ErrorAction SilentlyContinue | Where-Object {
                try { $_.Path -and $_.Path.StartsWith($binPrefixe, [StringComparison]::OrdinalIgnoreCase) } catch { $false } } | ForEach-Object { $_.Id })
            if ($pids.Count -eq 0) { continue }
            $n = [NavigateurMaison.Outils]::AppliquerAuxFenetres([int[]]$pids, 'GrokBot.NavigateurMaison', $ico, $relance, 'Navigateur maison')
            if ($n -gt 0) { $total = $n; if ($i -ge 4) { break } }
        }
        Write-Journal "Icône maison appliquée à $total fenêtre(s)."
    } catch { Write-Journal "Icône de fenêtre non appliquée : $($_.Exception.Message)" }
}
exit 0
