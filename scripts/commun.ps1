# Navigateur maison - fonctions communes (chargé par install, update, test, uninstall, tor) - lot 4
# Ce fichier ne contient et n'écrit aucun secret.

try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$ProgressPreference = 'SilentlyContinue'
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch { }

$script:NomTache      = 'NavigateurMaison-Service'
$script:NomRaccourci  = 'Navigateur maison'
$script:PortDevTools  = 9222
$script:PortPilote    = 9223
$script:DepotChromium = 'ungoogled-software/ungoogled-chromium-windows'
$script:UserAgent     = 'NavigateurMaison'
$script:AppId         = 'GrokBot.NavigateurMaison'
$script:Lot           = 'V1'
$script:NomRaccourciTor = 'Fenêtre privée Tor'
$script:EmpreinteCleTor = 'EF6E286DDA85EA2A4BA7DE684E2C6E8793298290'   # Tor Browser Developers (clé de signature officielle)
$script:FichierLog    = $null
$script:AvertRacine   = $null

function Resolve-Racine {
    # Racine par défaut (variable en tête du script appelant). Si les scripts
    # ont été décompressés ailleurs (ex. dossier Téléchargements redirigé),
    # on prend le dossier réel des scripts.
    param([string]$RacineParDefaut, [string]$DossierScripts)
    $reelle = $null
    if ($DossierScripts) { $reelle = Split-Path -Parent $DossierScripts }
    if ($reelle -and (Test-Path (Join-Path $reelle 'scripts\commun.ps1'))) {
        $a = [IO.Path]::GetFullPath($reelle).TrimEnd('\')
        $b = [IO.Path]::GetFullPath($RacineParDefaut).TrimEnd('\')
        if ($a -ne $b) { $script:AvertRacine = "Les scripts ne sont pas dans $b mais dans $a : c'est ce dossier qui est utilisé." }
        return $a
    }
    return [IO.Path]::GetFullPath($RacineParDefaut).TrimEnd('\')
}

function Initialize-Journal {
    param([string]$Racine, [string]$Prefixe)
    $dossier = Join-Path $Racine 'logs'
    if (-not (Test-Path $dossier)) { New-Item -ItemType Directory -Path $dossier -Force | Out-Null }
    $script:FichierLog = Join-Path $dossier ("{0}-{1}.log" -f $Prefixe, (Get-Date -Format 'yyyyMMdd-HHmmss'))
    $entete = "=== $Prefixe - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') - PC $env:COMPUTERNAME - PowerShell $($PSVersionTable.PSVersion) ==="
    Set-Content -Path $script:FichierLog -Value $entete -Encoding UTF8
    return $script:FichierLog
}

function Write-Log {
    param([string]$Message, [ValidateSet('INFO','OK','AVERT','ERREUR','AFAIRE','DETAIL')][string]$Niveau = 'INFO')
    $ligne = "{0} [{1}] {2}" -f (Get-Date -Format 'HH:mm:ss'), $Niveau, $Message
    if ($script:FichierLog) {
        try { Add-Content -Path $script:FichierLog -Value $ligne -Encoding UTF8 } catch { }
    }
    if ($Niveau -eq 'DETAIL') { return }   # détails (sorties de winget, pip, git) : journal seulement
    $couleur = switch ($Niveau) {
        'OK'     { 'Green' }
        'AVERT'  { 'Yellow' }
        'ERREUR' { 'Red' }
        'AFAIRE' { 'Yellow' }
        default  { 'Gray' }
    }
    Write-Host $ligne -ForegroundColor $couleur
}

function Invoke-Externe {
    # Lance un programme externe sans que ses messages sur stderr ne fassent
    # planter PowerShell 5.1, et journalise sa sortie.
    param([Parameter(Mandatory = $true)][string]$Fichier, [string[]]$Arguments = @(), [string]$Libelle)
    if (-not $Libelle) { $Libelle = "$([IO.Path]::GetFileName($Fichier)) $($Arguments -join ' ')" }
    Write-Log "Commande : $Libelle" 'DETAIL'
    $ancien = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $sortie = @()
    $code = -1
    try {
        $sortie = @(& $Fichier @Arguments 2>&1 | ForEach-Object { "$_" })
        $code = $LASTEXITCODE
    } catch {
        $sortie += "Exception : $($_.Exception.Message)"
        $code = -1
    } finally {
        $ErrorActionPreference = $ancien
    }
    foreach ($l in $sortie) {
        $t = $l.TrimEnd()
        # on ignore les animations de progression de winget
        if ($t -and ($t -notmatch '^[\s\-\\\|/]*$') -and ($t -notmatch '[\u2580-\u259F]{3,}')) { Write-Log "  | $t" 'DETAIL' }
    }
    Write-Log "Code de sortie : $code" 'DETAIL'
    return [pscustomobject]@{ Code = $code; Sortie = $sortie }
}

function Update-CheminSysteme {
    # Recharge le PATH après une installation winget (sans rouvrir la fenêtre)
    $m = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $u = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = (@($m, $u) | Where-Object { $_ }) -join ';'
}

function Find-Git {
    Update-CheminSysteme
    $c = Get-Command git.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { return $c.Source }
    $candidats = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd\git.exe'),
        (Join-Path $env:ProgramFiles 'Git\cmd\git.exe')
    )
    if (${env:ProgramFiles(x86)}) { $candidats += (Join-Path ${env:ProgramFiles(x86)} 'Git\cmd\git.exe') }
    foreach ($p in $candidats) { if ($p -and (Test-Path $p)) { return $p } }
    return $null
}

function Test-Python312 {
    param([string]$Exe)
    if (-not $Exe -or -not (Test-Path $Exe)) { return $false }
    if ($Exe -like '*\WindowsApps\*') { return $false }   # raccourci du Microsoft Store, pas un vrai Python
    $r = Invoke-Externe -Fichier $Exe -Arguments @('--version') -Libelle "$Exe --version"
    return ($r.Code -eq 0 -and (($r.Sortie -join '') -match '3\.12'))
}

function Find-Python312 {
    Update-CheminSysteme
    $candidats = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'),
        (Join-Path $env:ProgramFiles 'Python312\python.exe')
    )
    $py = Get-Command py.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($py) {
        $r = Invoke-Externe -Fichier $py.Source -Arguments @('-3.12', '-c', 'import sys; print(sys.executable)') -Libelle 'py -3.12'
        if ($r.Code -eq 0) {
            $chemin = ($r.Sortie | Where-Object { $_ -match 'python\.exe\s*$' } | Select-Object -Last 1)
            if ($chemin) { $candidats = @($chemin.Trim()) + $candidats }
        }
    }
    $c = Get-Command python.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { $candidats += $c.Source }
    foreach ($p in $candidats) { if (Test-Python312 $p) { return $p } }
    return $null
}

function Get-CartesGraphiques {
    # Cartes réelles d'abord (AMD, NVIDIA, Intel) ; écrans virtuels et pilotes génériques ignorés.
    $ignorer = 'spacedesk|Virtual Desktop Monitor|Meta Virtual Monitor|Basic Display|Basic Render|Remote Display|Virtual|Parsec|Citrix|VMware|Hyper-V'
    $toutes = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Where-Object { $_.Name })
    $reelles = @($toutes | Where-Object { $_.Name -notmatch $ignorer })
    $prioritaires = @($reelles | Where-Object { $_.Name -match 'AMD|Radeon|NVIDIA|GeForce|Intel|Arc' })
    $autres = @($reelles | Where-Object { $_.Name -notmatch 'AMD|Radeon|NVIDIA|GeForce|Intel|Arc' })
    return [pscustomobject]@{
        Toutes   = $toutes
        Reelles  = @($prioritaires + $autres)
        Ignorees = @($toutes | Where-Object { $_.Name -match $ignorer })
    }
}

function Import-OutilsWindows {
    param([string]$Racine)
    if ('NavigateurMaison.Outils' -as [type]) { return $true }
    $cs = Join-Path $Racine 'scripts\NavigateurWin.cs'
    if (-not (Test-Path $cs)) { return $false }
    try { Add-Type -Path $cs -ErrorAction Stop; return $true }
    catch { Write-Log "Outils Windows (NavigateurWin.cs) non chargés : $($_.Exception.Message)" 'AVERT'; return $false }
}

function New-RaccourcisNavigateur {
    # Raccourcis Bureau + menu Démarrer, icône maison et AppUserModelID (regroupement barre des tâches).
    param([string]$Racine)
    $lanceur = Join-Path $Racine 'scripts\lancer.ps1'
    $chrome = Join-Path $Racine 'bin\chrome.exe'
    $ico = Join-Path $Racine 'ressources\navigateur.ico'
    $icone = if (Test-Path $ico) { "$ico,0" } else { "$chrome,0" }
    $psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $emplacements = @(
        (Join-Path ([Environment]::GetFolderPath('Desktop')) "$script:NomRaccourci.lnk"),
        (Join-Path ([Environment]::GetFolderPath('Programs')) "$script:NomRaccourci.lnk")
    )
    $outils = Import-OutilsWindows -Racine $Racine
    $wsh = New-Object -ComObject WScript.Shell
    $appIdOk = $true
    foreach ($lnkPath in $emplacements) {
        $lnk = $wsh.CreateShortcut($lnkPath)
        $lnk.TargetPath = $psExe
        $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$lanceur`""
        $lnk.WorkingDirectory = $Racine
        $lnk.IconLocation = $icone
        $lnk.WindowStyle = 7
        $lnk.Description = 'Navigateur maison (Ungoogled Chromium pilotable en local)'
        $lnk.Save()
        if ($outils) {
            try { [NavigateurMaison.Outils]::DefinirAppIdRaccourci($lnkPath, $script:AppId) }
            catch { $appIdOk = $false; Write-Log "AppUserModelID non écrit sur $lnkPath : $($_.Exception.Message)" 'AVERT' }
        } else { $appIdOk = $false }
        Write-Log "Raccourci : $lnkPath (icône : $icone)"
    }
    return [pscustomobject]@{ Icone = $icone; AppId = ($outils -and $appIdOk) }
}

function Initialize-ConfigDefaut {
    # Crée config\X.json à partir de config\X.defaut.json s'il n'existe pas (les réglages de l'utilisateur ne sont jamais écrasés).
    param([string]$Racine)
    $crees = @()
    foreach ($d in @(Get-ChildItem -Path (Join-Path $Racine 'config') -Filter '*.defaut.json' -File -ErrorAction SilentlyContinue)) {
        $cible = Join-Path $d.DirectoryName ($d.Name -replace '\.defaut\.json$', '.json')
        if (-not (Test-Path $cible)) { Copy-Item $d.FullName $cible; $crees += (Split-Path $cible -Leaf) }
    }
    return $crees
}

function Get-DerniereReleaseChromium {
    # Interroge l'API publique GitHub (sans compte, sans jeton).
    $api = "https://api.github.com/repos/$script:DepotChromium/releases/latest"
    Write-Log "Interrogation de $api"
    $rel = Invoke-RestMethod -Uri $api -UseBasicParsing -TimeoutSec 60 -Headers @{ 'User-Agent' = $script:UserAgent; 'Accept' = 'application/vnd.github+json' }
    $asset = @($rel.assets | Where-Object { $_.name -match '_windows_x64\.zip$' }) | Select-Object -First 1
    if (-not $asset) { throw "Aucun fichier *windows_x64.zip dans la release $($rel.tag_name)." }

    $hash = $null; $source = $null
    # 1) empreinte calculée par GitHub (champ « digest »)
    if ($asset.PSObject.Properties['digest'] -and $asset.digest -and ($asset.digest -match '^sha256:([0-9a-fA-F]{64})$')) {
        $hash = $Matches[1].ToLower(); $source = 'empreinte GitHub (digest)'
    }
    # 2) fichier d'empreinte publié à côté
    if (-not $hash) {
        $fh = @($rel.assets | Where-Object { $_.name -eq "$($asset.name).sha256" -or $_.name -match '^(sha256sums|checksums)(\.txt)?$' }) | Select-Object -First 1
        if ($fh) {
            try {
                $txt = (New-Object Net.WebClient).DownloadString($fh.browser_download_url)
                foreach ($l in ($txt -split "`n")) {
                    if ($l -match '([0-9a-fA-F]{64})' -and ($fh.name -like '*.sha256' -or $l -like "*$($asset.name)*")) { $hash = $Matches[1].ToLower(); $source = "fichier $($fh.name)"; break }
                }
            } catch { Write-Log "Lecture du fichier d'empreinte impossible : $($_.Exception.Message)" 'AVERT' }
        }
    }
    # 3) empreinte écrite dans les notes de version
    if (-not $hash -and $rel.PSObject.Properties['body'] -and $rel.body) {
        $i = $rel.body.IndexOf($asset.name)
        if ($i -ge 0) {
            $suite = $rel.body.Substring($i, [Math]::Min(600, $rel.body.Length - $i))
            if ($suite -match '(?is)sha-?256[^0-9a-f]{0,20}([0-9a-f]{64})') { $hash = $Matches[1].ToLower(); $source = 'notes de version' }
        }
    }
    $version = ($rel.tag_name -replace '^v', '')
    return [pscustomobject]@{
        Version = $version
        Nom     = $asset.name
        Url     = $asset.browser_download_url
        Taille  = [int64]$asset.size
        Sha256  = $hash
        SourceEmpreinte = $source
    }
}

function Install-ChromiumDansDossier {
    # Télécharge, vérifie et décompresse la release dans $Destination (qui ne doit pas exister).
    param([Parameter(Mandatory = $true)]$Release, [Parameter(Mandatory = $true)][string]$Racine, [Parameter(Mandatory = $true)][string]$Destination)
    $tmp = Join-Path $Racine 'tmp'
    if (-not (Test-Path $tmp)) { New-Item -ItemType Directory -Path $tmp -Force | Out-Null }
    $zip = Join-Path $tmp $Release.Nom
    $dejaLa = (Test-Path $zip) -and ((Get-Item $zip).Length -eq $Release.Taille)
    if ($dejaLa -and $Release.Sha256) {
        $dejaLa = ((Get-FileHash -Path $zip -Algorithm SHA256).Hash.ToLower() -eq $Release.Sha256)
    }
    if (-not $dejaLa) {
        if (Test-Path $zip) { Remove-Item $zip -Force }
        $mo = [Math]::Round($Release.Taille / 1MB)
        Write-Log "Téléchargement de $($Release.Nom) ($mo Mo), patience..."
        $wc = New-Object Net.WebClient
        $wc.Headers.Add('User-Agent', $script:UserAgent)
        $wc.DownloadFile($Release.Url, $zip)
    } else {
        Write-Log "Archive déjà téléchargée et valide : $zip"
    }
    $taille = (Get-Item $zip).Length
    if ($Release.Taille -gt 0 -and $taille -ne $Release.Taille) { throw "Taille inattendue ($taille au lieu de $($Release.Taille)). Téléchargement incomplet." }
    if ($Release.Sha256) {
        $calc = (Get-FileHash -Path $zip -Algorithm SHA256).Hash.ToLower()
        if ($calc -ne $Release.Sha256) {
            Remove-Item $zip -Force
            throw "Empreinte SHA256 incorrecte (attendu $($Release.Sha256), obtenu $calc). Fichier supprimé, rien n'est installé."
        }
        Write-Log "SHA256 vérifié ($($Release.SourceEmpreinte)) : $calc" 'OK'
    } else {
        Write-Log "Aucune empreinte SHA256 publiée pour $($Release.Nom) : vérification impossible, taille contrôlée seulement." 'AVERT'
    }
    $ext = Join-Path $tmp 'extraction'
    if (Test-Path $ext) { Remove-Item $ext -Recurse -Force }
    Write-Log "Décompression..."
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $ext)
    $exe = Get-ChildItem -Path $ext -Filter 'chrome.exe' -Recurse -File | Select-Object -First 1
    if (-not $exe) { throw "chrome.exe introuvable dans l'archive." }
    if (Test-Path $Destination) { Remove-Item $Destination -Recurse -Force }
    Move-Item -Path $exe.Directory.FullName -Destination $Destination
    Set-Content -Path (Join-Path $Destination 'version.txt') -Value $Release.Version -Encoding ASCII
    Remove-Item $ext -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item $zip -Force -ErrorAction SilentlyContinue
}

function Get-ProcessusChromium {
    param([string]$Racine)
    $bin = (Join-Path $Racine 'bin') + '\'
    @(Get-Process -Name chrome -ErrorAction SilentlyContinue | Where-Object {
        try { $_.Path -and $_.Path.StartsWith($bin, [StringComparison]::OrdinalIgnoreCase) } catch { $false }
    })
}

function Get-ProcessusService {
    # pythonw lance pilote.py (le venv Windows démarre un processus enfant : on cherche par ligne de commande et par port)
    $ids = @()
    try {
        $ids += @(Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" -ErrorAction Stop |
            Where-Object { $_.CommandLine -and $_.CommandLine -like '*pilote.py*' } | ForEach-Object { [int]$_.ProcessId })
    } catch { }
    try {
        $ids += @(Get-NetTCPConnection -LocalPort $script:PortPilote -State Listen -ErrorAction Stop | ForEach-Object { [int]$_.OwningProcess })
    } catch { }
    @($ids | Where-Object { $_ -gt 4 } | Sort-Object -Unique)
}

function Stop-ServicePilote {
    try { Stop-ScheduledTask -TaskName $script:NomTache -ErrorAction Stop } catch { }
    foreach ($id in (Get-ProcessusService)) {
        try { Stop-Process -Id $id -Force -ErrorAction Stop; Write-Log "Service arrêté (processus $id)." } catch { }
    }
    Start-Sleep -Milliseconds 800
}

function Get-Ecoutes {
    param([int]$Port)
    try { @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop | ForEach-Object { $_.LocalAddress } | Sort-Object -Unique) }
    catch { @() }
}

function Wait-Port {
    param([int]$Port, [int]$Secondes = 20)
    $fin = (Get-Date).AddSeconds($Secondes)
    while ((Get-Date) -lt $fin) {
        if (@(Get-Ecoutes -Port $Port).Count -gt 0) { return $true }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

function Get-JetonLocal {
    # Déchiffre le jeton local (DPAPI, compte Windows courant). Ne jamais l'afficher ni le journaliser.
    param([string]$Racine)
    $f = Join-Path $Racine 'secrets\api-token.dpapi'
    if (-not (Test-Path $f)) { return $null }
    $chiffre = (Get-Content -Path $f -Raw).Trim()
    $sec = ConvertTo-SecureString -String $chiffre
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

function Get-Champ {
    # Lecture sûre d'un champ JSON (absent = $null)
    param($Objet, [string]$Nom)
    if ($null -ne $Objet -and $Objet.PSObject.Properties[$Nom]) { return $Objet.$Nom }
    return $null
}

function Invoke-Pilote {
    # Appel HTTP au service local 127.0.0.1:9223. Renvoie Code, Donnees (objet), Texte.
    param([string]$Methode = 'GET', [Parameter(Mandatory = $true)][string]$Chemin, $Corps = $null, [string]$Jeton, [int]$Delai = 60)
    $req = [System.Net.HttpWebRequest]::Create("http://127.0.0.1:$($script:PortPilote)$Chemin")
    $req.Method = $Methode
    $req.Timeout = $Delai * 1000
    $req.ReadWriteTimeout = $Delai * 1000
    $req.Proxy = $null
    if ($Jeton) { $req.Headers.Add('X-Token', $Jeton) }
    if ($null -ne $Corps) {
        $octets = [Text.Encoding]::UTF8.GetBytes(($Corps | ConvertTo-Json -Compress))
        $req.ContentType = 'application/json; charset=utf-8'
        $req.ContentLength = $octets.Length
        $flux = $req.GetRequestStream(); $flux.Write($octets, 0, $octets.Length); $flux.Close()
    } elseif ($Methode -ne 'GET') {
        $req.ContentLength = 0
    }
    $resp = $null
    try {
        $resp = $req.GetResponse()
    } catch {
        $e = $_.Exception
        while ($e -and -not ($e -is [System.Net.WebException])) { $e = $e.InnerException }
        if ($e -and $e.Response) { $resp = $e.Response }
        else { return [pscustomobject]@{ Code = 0; Donnees = $null; Texte = "$($_.Exception.Message)" } }
    }
    $code = [int]$resp.StatusCode
    $lecteur = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
    $texte = $lecteur.ReadToEnd(); $lecteur.Close(); $resp.Close()
    $donnees = $null
    if ($texte) { try { $donnees = $texte | ConvertFrom-Json } catch { } }
    return [pscustomobject]@{ Code = $code; Donnees = $donnees; Texte = $texte }
}

function Find-Gpg {
    # gpg : celui de Git pour Windows (usr\bin\gpg.exe) suffit ; sinon un Gpg4win éventuel.
    $c = Get-Command gpg.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { return $c.Source }
    $git = Find-Git
    $candidats = @()
    if ($git) { $candidats += (Join-Path (Split-Path -Parent (Split-Path -Parent $git)) 'usr\bin\gpg.exe') }
    $candidats += (Join-Path $env:ProgramFiles 'Git\usr\bin\gpg.exe')
    $candidats += (Join-Path $env:LOCALAPPDATA 'Programs\Git\usr\bin\gpg.exe')
    if (${env:ProgramFiles(x86)}) { $candidats += (Join-Path ${env:ProgramFiles(x86)} 'GnuPG\bin\gpg.exe') }
    foreach ($p in $candidats) { if ($p -and (Test-Path $p)) { return $p } }
    return $null
}

function Get-ProcessusTor {
    param([string]$Racine)
    $dossier = (Join-Path $Racine 'tor') + '\'
    @(Get-Process -Name tor -ErrorAction SilentlyContinue | Where-Object {
        try { $_.Path -and $_.Path.StartsWith($dossier, [StringComparison]::OrdinalIgnoreCase) } catch { $false }
    })
}

function Install-TorExpert {
    # Tor Expert Bundle officiel (torproject.org) dans <Racine>\tor\ : version lue chez torproject.org,
    # empreinte SHA256 comparée à la liste signée, signature OpenPGP vérifiée avec gpg si disponible.
    # Renvoie Statut (OK / AVERT / A FAIRE) et Detail. Ne lance pas Tor.
    param([string]$Racine)
    $dTor = Join-Path $Racine 'tor'
    $exe = Join-Path $dTor 'tor\tor.exe'
    $fVersion = Join-Path $dTor 'version.txt'
    $actuelle = $null
    if ((Test-Path $exe) -and (Test-Path $fVersion)) { $actuelle = (Get-Content $fVersion -Raw).Trim() }
    try {
        $info = Invoke-RestMethod -Uri 'https://aus1.torproject.org/torbrowser/update_3/release/download-windows-x86_64.json' -UseBasicParsing -TimeoutSec 60 -Headers @{ 'User-Agent' = $script:UserAgent }
        $version = "$($info.version)".Trim()
        if ($version -notmatch '^[0-9][0-9a-z.\-]*$') { throw "version illisible : $version" }
    } catch {
        if ($actuelle) { return [pscustomobject]@{ Statut = 'AVERT'; Detail = "torproject.org injoignable, Tor $actuelle déjà installé est gardé" } }
        return [pscustomobject]@{ Statut = 'A FAIRE'; Detail = "torproject.org injoignable : $($_.Exception.Message)" }
    }
    if ($actuelle -eq $version) { return [pscustomobject]@{ Statut = 'OK'; Detail = "Tor $version déjà installé (tor\tor\tor.exe)" } }

    $base = "https://dist.torproject.org/torbrowser/$version"
    $nom = "tor-expert-bundle-windows-x86_64-$version.tar.gz"
    $tmp = Join-Path $Racine 'tmp\tor'
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    New-Item -ItemType Directory -Path $tmp -Force | Out-Null
    $wc = New-Object Net.WebClient
    $wc.Headers.Add('User-Agent', $script:UserAgent)
    Write-Log "Téléchargement de $nom (torproject.org)..."
    try {
        $wc.DownloadFile("$base/$nom", (Join-Path $tmp $nom))
        $wc.DownloadFile("$base/$nom.asc", (Join-Path $tmp "$nom.asc"))
        $sommes = $wc.DownloadString("$base/sha256sums-signed-build.txt")
    } catch {
        return [pscustomobject]@{ Statut = 'A FAIRE'; Detail = "téléchargement de Tor impossible : $($_.Exception.Message)" }
    }
    # 1) empreinte SHA256 publiée par torproject.org
    $attendu = $null
    foreach ($l in ($sommes -split "`n")) { if ($l -match ('^([0-9a-f]{64})\s+' + [regex]::Escape($nom) + '\s*$')) { $attendu = $Matches[1] } }
    $calc = (Get-FileHash -Path (Join-Path $tmp $nom) -Algorithm SHA256).Hash.ToLower()
    if (-not $attendu -or $calc -ne $attendu) {
        Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
        return [pscustomobject]@{ Statut = 'A FAIRE'; Detail = "empreinte SHA256 de Tor incorrecte ou absente (attendu $attendu, obtenu $calc) : rien n'est installé" }
    }
    Write-Log "SHA256 de $nom conforme à sha256sums-signed-build.txt : $calc" 'OK'
    # 2) signature OpenPGP (clé Tor Browser Developers, empreinte fixée dans ce script)
    $verif = 'SHA256 seulement (gpg absent)'
    $statut = 'AVERT'
    $gpg = Find-Gpg
    if ($gpg) {
        try {
            $wc.DownloadFile("https://keys.openpgp.org/vks/v1/by-fingerprint/$($script:EmpreinteCleTor)", (Join-Path $tmp 'cle-tor.asc'))
            New-Item -ItemType Directory -Path (Join-Path $tmp 'gnupg') -Force | Out-Null
            Set-Content -Path (Join-Path $tmp 'gnupg\common.conf') -Value '' -Encoding ASCII   # pas de keyboxd
            Push-Location $tmp
            try {
                [void](Invoke-Externe -Fichier $gpg -Arguments @('--homedir', 'gnupg', '--batch', '--no-autostart', '--import', 'cle-tor.asc'))
                $r = Invoke-Externe -Fichier $gpg -Arguments @('--homedir', 'gnupg', '--batch', '--no-autostart', '--status-fd', '1', '--verify', "$nom.asc", $nom)
            } finally { Pop-Location }
            $bon = @($r.Sortie | Where-Object { $_ -match ('VALIDSIG\s.*\s' + $script:EmpreinteCleTor + '\s*$') }).Count -gt 0
            if ($bon) { $verif = 'signature OpenPGP valide (Tor Browser Developers) + SHA256'; $statut = 'OK' }
            else {
                Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
                return [pscustomobject]@{ Statut = 'A FAIRE'; Detail = "signature OpenPGP de Tor NON valide (voir le journal) : rien n'est installé" }
            }
        } catch {
            Write-Log "Vérification gpg impossible : $($_.Exception.Message)" 'AVERT'
            $verif = 'SHA256 seulement (vérification gpg impossible, voir le journal)'
        }
    }
    # 3) décompression (tar.exe de Windows) puis remplacement de tor\tor et tor\data seulement
    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (-not (Test-Path $tar)) { return [pscustomobject]@{ Statut = 'A FAIRE'; Detail = 'tar.exe de Windows introuvable (Windows 10 1803 ou plus récent requis)' } }
    $ext = Join-Path $tmp 'extraction'
    New-Item -ItemType Directory -Path $ext -Force | Out-Null
    Push-Location $tmp
    try { $r = Invoke-Externe -Fichier $tar -Arguments @('-xzf', $nom, '-C', 'extraction') } finally { Pop-Location }
    if ($r.Code -ne 0 -or -not (Test-Path (Join-Path $ext 'tor\tor.exe'))) {
        return [pscustomobject]@{ Statut = 'A FAIRE'; Detail = "décompression de Tor impossible (voir le journal)" }
    }
    foreach ($p in (Get-ProcessusTor -Racine $Racine)) { try { Stop-Process -Id $p.Id -Force -ErrorAction Stop; Write-Log "Tor arrêté pour la mise à jour (processus $($p.Id))." } catch { } }
    Start-Sleep -Milliseconds 500
    if (-not (Test-Path $dTor)) { New-Item -ItemType Directory -Path $dTor -Force | Out-Null }
    foreach ($d in @('tor', 'data')) {
        $cible = Join-Path $dTor $d
        if (Test-Path $cible) { Remove-Item $cible -Recurse -Force }
        if (Test-Path (Join-Path $ext $d)) { Move-Item -Path (Join-Path $ext $d) -Destination $cible }
    }
    Set-Content -Path $fVersion -Value $version -Encoding ASCII
    Get-ChildItem -Path $dTor -Recurse -File -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    return [pscustomobject]@{ Statut = $statut; Detail = "Tor $version installé dans tor\ ($verif)" }
}

function New-RaccourciTor {
    # Raccourci Bureau « Fenêtre privée Tor » (scripts\tor.ps1 demande au service d'ouvrir la fenêtre).
    param([string]$Racine)
    $lnkPath = Join-Path ([Environment]::GetFolderPath('Desktop')) "$script:NomRaccourciTor.lnk"
    $ico = Join-Path $Racine 'ressources\navigateur-tor.ico'
    $psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $wsh = New-Object -ComObject WScript.Shell
    $lnk = $wsh.CreateShortcut($lnkPath)
    $lnk.TargetPath = $psExe
    $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $Racine 'scripts\tor.ps1')`""
    $lnk.WorkingDirectory = $Racine
    if (Test-Path $ico) { $lnk.IconLocation = "$ico,0" }
    $lnk.WindowStyle = 7
    $lnk.Description = 'Navigateur maison : fenêtre privée Tor (ce n''est pas le Tor Browser)'
    $lnk.Save()
    Write-Log "Raccourci : $lnkPath"
    return $lnkPath
}
