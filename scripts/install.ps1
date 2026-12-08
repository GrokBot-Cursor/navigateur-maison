<#
  Navigateur maison - installation et mise à jour (lots 1 à 4b)
  À lancer par double-clic sur installer.cmd (première installation) ou maj-lot4b.cmd (mise à jour),
  ou : powershell -ExecutionPolicy Bypass -File install.ps1 [-Mode MajLot4b]
  Relançable sans risque : chaque étape vérifie d'abord ce qui est déjà en place.
  Aucun secret n'est affiché ni écrit dans le journal.
#>
param([switch]$SansPause, [switch]$SansTest, [ValidateSet('Install', 'MajV1')][string]$Mode = 'Install')

$Racine = Join-Path $env:USERPROFILE 'Downloads\Grok\Navigateur'

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'commun.ps1')
$Racine = Resolve-Racine -RacineParDefaut $Racine -DossierScripts $PSScriptRoot
$prefixe = switch ($Mode) { 'MajV1' { 'maj-v1' } default { 'install-v1' } }
$journal = Initialize-Journal -Racine $Racine -Prefixe $prefixe

$script:Resume = New-Object System.Collections.ArrayList
function Add-Resume {
    param([string]$Etape, [ValidateSet('OK','A FAIRE','AVERT')][string]$Statut, [string]$Detail = '')
    [void]$script:Resume.Add([pscustomobject]@{ Etape = $Etape; Statut = $Statut; Detail = $Detail })
    $niv = switch ($Statut) { 'OK' { 'OK' } 'AVERT' { 'AVERT' } default { 'AFAIRE' } }
    Write-Log "$Etape : $Statut $Detail" $niv
}
function Stop-Install {
    param([string]$Etape, [string]$Message)
    Add-Resume $Etape 'A FAIRE' $Message
    throw "ARRET_PROPRE"
}
function Show-Resume {
    Write-Host ''
    Write-Host "==================== RÉSUMÉ ($script:Lot) ====================" -ForegroundColor Cyan
    foreach ($r in $script:Resume) {
        $c = switch ($r.Statut) { 'OK' { 'Green' } 'AVERT' { 'Yellow' } default { 'Red' } }
        $libelle = if ($r.Statut -eq 'A FAIRE') { 'À FAIRE' } else { $r.Statut }
        Write-Host ("{0,-8} {1}" -f $libelle, $r.Etape) -ForegroundColor $c -NoNewline
        if ($r.Detail) { Write-Host " - $($r.Detail)" -ForegroundColor Gray } else { Write-Host '' }
    }
    Write-Host '==========================================================' -ForegroundColor Cyan
    Write-Host "Journal complet : $journal"
}

$code = 0
try {
    Write-Log "Navigateur maison - lot $script:Lot - mode $Mode - dossier : $Racine"
    if ($script:AvertRacine) { Write-Log $script:AvertRacine 'AVERT' }

    # ---------------------------------------------------------------- 1. Contrôle du PC
    $etape = '1. Contrôle du PC'
    if ($PSVersionTable.PSVersion.Major -lt 5) { Stop-Install $etape "PowerShell 5.1 minimum requis (trouvé $($PSVersionTable.PSVersion))." }
    if (-not [Environment]::Is64BitOperatingSystem) { Stop-Install $etape 'Windows 64 bits requis.' }
    $os = Get-CimInstance Win32_OperatingSystem
    $build = [int]$os.BuildNumber
    Write-Log "Windows : $($os.Caption) (build $build)"
    if ($build -lt 17763) { Stop-Install $etape "Windows trop ancien (build $build). Windows 10 1809 ou plus récent requis." }
    if ($build -lt 22000) { Write-Log 'Windows 10 détecté : prévu pour Windows 11, ça devrait fonctionner quand même.' 'AVERT' }
    $ramGo = [Math]::Round(((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB), 1)
    Write-Log "Mémoire vive : $ramGo Go"
    if ($ramGo -lt 4) { Stop-Install $etape "Mémoire vive insuffisante ($ramGo Go, 4 Go minimum)." }
    $lecteur = $null
    try { $lecteur = Split-Path -Qualifier $Racine } catch { }
    if ($lecteur) {
        $disque = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$lecteur'"
        if (-not $disque) { Stop-Install $etape "Lecteur $lecteur introuvable." }
        $libreGo = [Math]::Round($disque.FreeSpace / 1GB, 1)
        Write-Log "Espace libre sur $lecteur : $libreGo Go"
        if ($libreGo -lt 5) { Stop-Install $etape "Espace disque insuffisant sur $lecteur ($libreGo Go libres, 5 Go minimum)." }
    } else {
        Write-Log "Lecteur du dossier non identifié : contrôle d'espace libre ignoré." 'AVERT'
    }
    $cartes = Get-CartesGraphiques
    foreach ($g in $cartes.Toutes) { Write-Log "Carte graphique : $($g.Name) - pilote $($g.DriverVersion)" }
    foreach ($g in $cartes.Ignorees) { Write-Log "Écran virtuel ignoré pour le résumé : $($g.Name)" }
    $gpuReel = @($cartes.Reelles)
    $estAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if ($estAdmin) { Write-Log "Script lancé en administrateur : inutile, un lancement normal suffit (la tâche est créée pour ton compte)." 'AVERT' }
    if ($gpuReel.Count -eq 0) {
        Add-Resume $etape 'AVERT' "Aucune vraie carte graphique détectée (pilote AMD manquant ?). Le navigateur marchera, mais sans accélération."
    } else {
        Add-Resume $etape 'OK' ("Windows build $build, $ramGo Go RAM, GPU : " + (($gpuReel | ForEach-Object { $_.Name }) -join ' + '))
    }

    # ---------------------------------------------------------------- 4. Dossiers
    $etape = '4. Dossiers'
    foreach ($d in @('bin', 'profil', 'extensions', 'service', 'config', 'secrets', 'logs', 'logs\captures', 'docs', 'tmp', 'telechargements', 'cache')) {
        $p = Join-Path $Racine $d
        if (-not (Test-Path $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null; Write-Log "Créé : $p" }
    }
    # retire le marquage « venant d'Internet » des fichiers décompressés
    $aDebloquer = @(Get-ChildItem -Path $Racine -File -ErrorAction SilentlyContinue)
    foreach ($sd in @('scripts', 'scripts\hooks', 'service', 'service\outils', 'config', 'docs', 'extensions', 'extensions\demo', 'extensions\demo\icones',
                      'extensions\bloqueur', 'extensions\bloqueur\icones', 'extensions\accueil', 'extensions\accueil\icones',
                      'extensions\theme', 'extensions\theme\icones', 'extensions\tor', 'extensions\tor\icones', 'ressources', 'outils')) {
        $p = Join-Path $Racine $sd
        if (Test-Path $p) { $aDebloquer += @(Get-ChildItem -Path $p -File -ErrorAction SilentlyContinue) }
    }
    foreach ($wsDir in @('extensions-webstore', 'extensions-webstore-cyberghost')) {
        $pWs = Join-Path $Racine $wsDir
        if (Test-Path $pWs) { $aDebloquer += @(Get-ChildItem -Path $pWs -Recurse -File -ErrorAction SilentlyContinue) }
    }
    $aDebloquer | Unblock-File -ErrorAction SilentlyContinue
    foreach ($f in @('scripts\lancer.ps1', 'scripts\test.ps1', 'scripts\NavigateurWin.cs', 'service\pilote.py', 'service\requirements.txt',
                     'service\outils\serveur_test.py', 'scripts\hooks\pre-commit', 'config\motifs-secrets.txt',
                     'ressources\navigateur.ico', 'extensions\demo\manifest.json', 'service\filtres.py',
                     'extensions\bloqueur\manifest.json', 'extensions\bloqueur\background.js', 'extensions\bloqueur\popup.html',
                     'extensions\accueil\manifest.json', 'extensions\accueil\accueil.html', 'extensions\accueil\accueil.js',
                     'extensions\theme\manifest.json', 'scripts\tor.ps1', 'ressources\navigateur-tor.ico',
                     'extensions\tor\manifest.json', 'extensions\tor\background.js', 'extensions\tor\tor.html', 'extensions\tor\pilotage.html')) {
        if (-not (Test-Path (Join-Path $Racine $f))) { Stop-Install $etape "Fichier manquant : $f. Décompresse à nouveau l'archive du dernier lot." }
    }
    $ancienTor = Join-Path $Racine 'profil-tor'   # lot 4 : 2e instance Chromium pour Tor, remplacée au lot 4b
    if (Test-Path $ancienTor) {
        try { Remove-Item $ancienTor -Recurse -Force -ErrorAction Stop; Write-Log 'Ancien profil-tor\ (2e instance Chromium du lot 4) supprimé.' }
        catch { Write-Log "profil-tor\ pas encore supprimé (navigateur Tor encore ouvert ?) : $($_.Exception.Message)" 'AVERT' }
    }
    $obsolete = Join-Path $Racine 'service\outils\prefs_dev.py'   # lot 2 v1 : remplacé par chrome://extensions
    if (Test-Path $obsolete) { Remove-Item $obsolete -Force; Write-Log 'Fichier obsolète retiré : service\outils\prefs_dev.py' }
    $crees = @(Initialize-ConfigDefaut -Racine $Racine)
    if ($crees.Count -gt 0) { Write-Log ("Réglages créés : " + ($crees -join ', ')) }
    Add-Resume $etape 'OK' 'profil, extensions, service, config, secrets, logs, docs, telechargements, cache'

    # ---------------------------------------------------------------- Mises à jour : navigateur à fermer pour charger les nouveaux modules
    if ($Mode -ne 'Install' -and @(Get-ProcessusChromium -Racine $Racine).Count -gt 0) {
        Write-Host ''
        Write-Host "Le Navigateur maison est ouvert. Il faut le fermer pour charger les nouveaux modules (accueil pleine largeur, module Tor des fenêtres privées)." -ForegroundColor Yellow
        $rep = if ($SansPause) { 'O' } else { Read-Host 'Le fermer maintenant ? Les onglets seront rouverts selon tes réglages de Chromium (O/N)' }
        if ($rep -match '^[oOyY]') {
            Get-ProcessusChromium -Racine $Racine | Stop-Process -Force -ErrorAction SilentlyContinue
            Start-Sleep -Seconds 3
            Write-Log 'Navigateur fermé pour la mise à jour.'
        } else {
            Write-Log 'Navigateur laissé ouvert : les tests des modules risquent d''échouer.' 'AVERT'
        }
    }

    # ---------------------------------------------------------------- 2. Git et Python (winget)
    $etape = '2. Git et Python 3.12'
    $winget = Get-Command winget.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    function Install-ViaWinget {
        param([string]$Id, [scriptblock]$Detecter)
        if (-not $winget) { Stop-Install $etape "winget est absent : installe « Programme d'installation d'application » (App Installer) depuis le Microsoft Store, puis relance." }
        $base = @('install', '--id', $Id, '--exact', '--silent', '--source', 'winget', '--accept-package-agreements', '--accept-source-agreements')
        Write-Log "Installation de $Id (portée utilisateur)..."
        [void](Invoke-Externe -Fichier $winget.Source -Arguments ($base + @('--scope', 'user')))
        if (& $Detecter) { return $true }
        Write-Log "$Id : installation en portée utilisateur impossible, nouvel essai pour tout le PC (une fenêtre « Autoriser les modifications » peut s'ouvrir : clique Oui)." 'AVERT'
        [void](Invoke-Externe -Fichier $winget.Source -Arguments $base)
        return [bool](& $Detecter)
    }
    $git = Find-Git
    if ($git) { Write-Log "Git déjà présent : $git" }
    else {
        if (-not (Install-ViaWinget -Id 'Git.Git' -Detecter { [bool](Find-Git) })) { Stop-Install $etape "Git n'a pas pu être installé (voir le journal)." }
        $git = Find-Git
    }
    $py = Find-Python312
    if ($py) { Write-Log "Python 3.12 déjà présent : $py" }
    else {
        if (-not (Install-ViaWinget -Id 'Python.Python.3.12' -Detecter { [bool](Find-Python312) })) { Stop-Install $etape "Python 3.12 n'a pas pu être installé (voir le journal)." }
        $py = Find-Python312
    }
    Add-Resume $etape 'OK' "Git : $git ; Python : $py"

    # ---------------------------------------------------------------- 3. Ungoogled Chromium
    $etape = '3. Ungoogled Chromium'
    $bin = Join-Path $Racine 'bin'
    $chrome = Join-Path $bin 'chrome.exe'
    $fVersion = Join-Path $Racine 'config\version-chromium.txt'
    if ((Test-Path $chrome) -and (Test-Path $fVersion)) {
        $v = (Get-Content $fVersion -Raw).Trim()
        Add-Resume $etape 'OK' "déjà installé (version $v). Pour mettre à jour : scripts\update.ps1"
    } else {
        if (@(Get-ProcessusChromium -Racine $Racine).Count -gt 0) { Stop-Install $etape 'Le Navigateur maison est ouvert : ferme-le puis relance.' }
        try { $rel = Get-DerniereReleaseChromium }
        catch { Stop-Install $etape "Impossible de joindre l'API GitHub : $($_.Exception.Message)" }
        Write-Log "Dernière version : $($rel.Version) ($($rel.Nom))"
        $neuf = Join-Path $Racine 'bin.new'
        try { Install-ChromiumDansDossier -Release $rel -Racine $Racine -Destination $neuf }
        catch { Stop-Install $etape $_.Exception.Message }
        if (Test-Path $bin) { Remove-Item $bin -Recurse -Force }
        Rename-Item -Path $neuf -NewName 'bin'
        Set-Content -Path $fVersion -Value $rel.Version -Encoding ASCII
        Add-Resume $etape 'OK' "version $($rel.Version) installée dans bin\"
    }

    # ---------------------------------------------------------------- 3b. Tor (fenêtre privée)
    $etape = '3b. Tor Expert Bundle (fenêtre privée Tor)'
    $t = Install-TorExpert -Racine $Racine
    Add-Resume $etape $t.Statut $t.Detail

    # ---------------------------------------------------------------- 7. Jeton local (DPAPI)
    $etape = '7. Jeton local (DPAPI)'
    $fJeton = Join-Path $Racine 'secrets\api-token.dpapi'
    $valide = $false
    if (Test-Path $fJeton) {
        try { $tmpJ = Get-JetonLocal -Racine $Racine; $valide = ($tmpJ -and $tmpJ.Length -ge 32) } catch { $valide = $false }
        $tmpJ = $null
        if (-not $valide) {
            $sauve = "$fJeton.illisible-$(Get-Date -Format 'yyyyMMddHHmmss')"
            Move-Item $fJeton $sauve -Force
            Write-Log "Ancien jeton illisible (autre compte Windows ?), mis de côté : $sauve" 'AVERT'
        }
    }
    if ($valide) {
        Add-Resume $etape 'OK' 'jeton déjà présent et lisible (non affiché)'
    } else {
        $octets = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($octets); $rng.Dispose()
        $sec = ConvertTo-SecureString -String (-join ($octets | ForEach-Object { $_.ToString('x2') })) -AsPlainText -Force
        [Array]::Clear($octets, 0, $octets.Length)
        $chiffre = ConvertFrom-SecureString -SecureString $sec
        [IO.File]::WriteAllText($fJeton, $chiffre, [Text.Encoding]::ASCII)
        $sec.Dispose()
        Add-Resume $etape 'OK' 'nouveau jeton créé et chiffré pour ton compte Windows (non affiché)'
    }

    # ---------------------------------------------------------------- 5. Lanceur et raccourcis
    $etape = '5. Lanceur et raccourcis'
    $psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $wsh = New-Object -ComObject WScript.Shell
    $rac = New-RaccourcisNavigateur -Racine $Racine
    if (-not $rac.AppId) { Add-Resume $etape 'AVERT' "raccourcis créés, mais AppUserModelID non écrit : la barre des tâches peut garder l'icône de Chromium" }
    else { Add-Resume $etape 'OK' 'raccourcis « Navigateur maison » (icône maison) sur le Bureau et dans le menu Démarrer' }
    try { [void](New-RaccourciTor -Racine $Racine); Add-Resume $etape 'OK' "raccourci « $script:NomRaccourciTor » sur le Bureau" }
    catch { Add-Resume $etape 'AVERT' "raccourci Tor non créé : $($_.Exception.Message)" }

    # ---------------------------------------------------------------- 6. Service de pilotage
    $etape = '6. Service de pilotage'
    $dService = Join-Path $Racine 'service'
    $venv = Join-Path $dService '.venv'
    $venvPy = Join-Path $venv 'Scripts\python.exe'
    $venvPyw = Join-Path $venv 'Scripts\pythonw.exe'
    $pilote = Join-Path $dService 'pilote.py'
    Stop-ServicePilote
    $venvOk = $false
    if (Test-Path $venvPy) { $venvOk = ((Invoke-Externe -Fichier $venvPy -Arguments @('-c', 'import sys')).Code -eq 0) }
    if (-not $venvOk) {
        if (Test-Path $venv) { Remove-Item $venv -Recurse -Force }
        Write-Log 'Création de l''environnement Python (service\.venv)...'
        $r = Invoke-Externe -Fichier $py -Arguments @('-m', 'venv', $venv)
        if ($r.Code -ne 0 -or -not (Test-Path $venvPy)) { Stop-Install $etape 'Création du venv impossible (voir le journal).' }
    }
    Write-Log 'Installation des modules Python (fastapi, uvicorn, websockets, httpx)...'
    [void](Invoke-Externe -Fichier $venvPy -Arguments @('-m', 'pip', 'install', '--disable-pip-version-check', '--upgrade', 'pip'))
    $r = Invoke-Externe -Fichier $venvPy -Arguments @('-m', 'pip', 'install', '--disable-pip-version-check', '-r', (Join-Path $dService 'requirements.txt'))
    $r2 = Invoke-Externe -Fichier $venvPy -Arguments @('-c', 'import fastapi, uvicorn, websockets, httpx')
    if ($r2.Code -ne 0) { Stop-Install $etape 'Modules Python non installés (voir le journal, connexion à pypi.org ?).' }
    $r3 = Invoke-Externe -Fichier $venvPy -Arguments @('-m', 'py_compile', $pilote)
    if ($r3.Code -ne 0) { Stop-Install $etape 'pilote.py contient une erreur (voir le journal).' }
    # Synchroniser les scripts utilisateur dès l'installation avant le 1er lancement du navigateur
    $rSyncScripts = Invoke-Externe -Fichier $venvPy -Arguments @('-c', "import sys; sys.path.insert(0, r'$dService'); import pilote; pilote.synchroniser_scripts()") -Libelle 'Synchronisation scripts maison'
    if ($rSyncScripts.Code -ne 0) { Write-Log 'Synchronisation initiale des scripts maison reportée au démarrage du service.' 'AVERT' }

    $utilisateur = "$env:USERDOMAIN\$env:USERNAME"
    $modeDemarrage = $null
    $lnkDemarrage = Join-Path ([Environment]::GetFolderPath('Startup')) 'NavigateurMaison-Service.lnk'
    try {
        $action = New-ScheduledTaskAction -Execute $venvPyw -Argument "`"$pilote`"" -WorkingDirectory $dService
        $declencheur = New-ScheduledTaskTrigger -AtLogOn -User $utilisateur
        $principal = New-ScheduledTaskPrincipal -UserId $utilisateur -LogonType Interactive -RunLevel Limited
        $reglages = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
            -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
        Register-ScheduledTask -TaskName $script:NomTache -Action $action -Trigger $declencheur -Principal $principal -Settings $reglages `
            -Description 'Navigateur maison : service de pilotage local (127.0.0.1:9223)' -Force | Out-Null
        $modeDemarrage = 'tâche planifiée'
        if (Test-Path $lnkDemarrage) { Remove-Item $lnkDemarrage -Force }
        Start-ScheduledTask -TaskName $script:NomTache
    } catch {
        Write-Log "Tâche planifiée refusée ($($_.Exception.Message)) : utilisation du dossier Démarrage à la place." 'AVERT'
        $lnk = $wsh.CreateShortcut($lnkDemarrage)
        $lnk.TargetPath = $venvPyw
        $lnk.Arguments = "`"$pilote`""
        $lnk.WorkingDirectory = $dService
        $lnk.WindowStyle = 7
        $lnk.Save()
        $modeDemarrage = 'raccourci du dossier Démarrage'
        Start-Process -FilePath $venvPyw -ArgumentList "`"$pilote`"" -WorkingDirectory $dService -WindowStyle Hidden
    }
    if (Wait-Port -Port $script:PortPilote -Secondes 25) {
        Add-Resume $etape 'OK' "service actif sur 127.0.0.1:$($script:PortPilote), démarrage automatique : $modeDemarrage"
    } else {
        Add-Resume $etape 'A FAIRE' "le service ne répond pas : regarde logs\service.log"
    }

    # ---------------------------------------------------------------- 8. Git local
    $etape = '8. Dépôt Git local'
    Set-Content -Path (Join-Path $Racine '.gitignore') -Encoding ASCII -Value @(
        'bin/', 'bin.old/', 'bin.new/', 'bin.echange/', 'profil/', 'secrets/', 'logs/', 'tmp/', 'telechargements/', 'cache/', 'extensions/*/genere/',
        'extensions-webstore/', 'extensions-webstore-cyberghost/', 'config/droits_chaines_tv.json', '_metadata/', 'tor/', 'profil-tor/',
        'service/.venv/', '__pycache__/', '*.pyc', '*.tmp', '*.dpapi', '*.illisible-*'
    )
    Set-Content -Path (Join-Path $Racine '.gitattributes') -Encoding ASCII -Value @(
        '* text=auto', '*.ps1 text eol=crlf', '*.cmd text eol=crlf', '*.cs text eol=crlf', 'scripts/hooks/* text eol=lf', '*.png binary', '*.ico binary'
    )
    if (-not (Test-Path (Join-Path $Racine '.git'))) {
        $r = Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'init')
        if ($r.Code -ne 0) { Stop-Install $etape 'git init a échoué (voir le journal).' }
        [void](Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'symbolic-ref', 'HEAD', 'refs/heads/main'))
    }
    $distants = (Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'remote')).Sortie | Where-Object { $_.Trim() }
    if ($distants) { Write-Log "Attention : un dépôt distant est configuré ($($distants -join ', ')). Le lot 1 n'en utilise pas." 'AVERT' }
    $nom = (Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'config', 'user.name')).Sortie -join ''
    if (-not $nom.Trim()) {
        [void](Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'config', 'user.name', 'Navigateur maison'))
        [void](Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'config', 'user.email', 'navigateur@localhost'))
    }
    Copy-Item -Path (Join-Path $Racine 'scripts\hooks\pre-commit') -Destination (Join-Path $Racine '.git\hooks\pre-commit') -Force
    # _metadata : écrit par Chromium dans chaque extension, ne doit pas être versionné (retiré de l'index, gardé sur le disque)
    $suivis = @((Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'ls-files', '--', 'extensions/*/_metadata/*')).Sortie | Where-Object { "$_".Trim() })
    if ($suivis.Count -gt 0) {
        $r = Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'rm', '-r', '--cached', '--ignore-unmatch', '-q', '--', 'extensions/*/_metadata/*')
        if ($r.Code -eq 0) { Write-Log "Dossiers _metadata retirés du suivi Git ($($suivis.Count) fichier(s), gardés sur le disque)." 'OK' }
        else { Write-Log 'Retrait de _metadata du suivi Git impossible (voir le journal).' 'AVERT' }
    }
    [void](Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'add', '-A'))
    $diff = Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'diff', '--cached', '--quiet')
    $aDejaCommit = ((Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'rev-parse', '--verify', 'HEAD')).Code -eq 0)
    if ($diff.Code -eq 0) {
        Add-Resume $etape 'OK' 'dépôt local à jour, rien de nouveau à enregistrer (pas de GitHub)'
    } else {
        $msg = if ($Mode -eq 'MajV1') { 'Navigateur Maison V1 : mise à jour unifiée complète' }
               elseif ($aDejaCommit) { "Navigateur Maison V1 : mise à jour du $(Get-Date -Format 'yyyy-MM-dd HH:mm')" }
               else { 'Navigateur Maison V1 : installation complète' }
        $c = Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'commit', '-m', $msg)
        if ($c.Code -eq 0) { Add-Resume $etape 'OK' "commit « $msg » (local uniquement, pas de GitHub)" }
        else { Add-Resume $etape 'A FAIRE' 'commit refusé (le contrôle anti-secrets a peut-être bloqué un fichier, voir le journal)' }
    }

    # ---------------------------------------------------------------- 9. Tests
    if (-not $SansTest) {
        $etape = '9. Tests automatiques'
        Write-Log 'Lancement de test.ps1 (le navigateur va s''ouvrir, des onglets de test vont s''ouvrir et se fermer, les listes de filtres vont être téléchargées, une fenêtre privée Tor va s''ouvrir puis se fermer)...'
        $ancien = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        & $psExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Racine 'scripts\test.ps1')
        $codeTest = $LASTEXITCODE
        $ErrorActionPreference = $ancien
        if ($codeTest -eq 0) { Add-Resume $etape 'OK' 'tous les tests sont passés' }
        else { Add-Resume $etape 'A FAIRE' 'au moins un test a échoué : envoie le dernier logs\test-*.log' }
    }
} catch {
    if ("$($_.Exception.Message)" -ne 'ARRET_PROPRE') {
        Write-Log "Erreur inattendue : $($_.Exception.Message)" 'ERREUR'
        Write-Log "Position : $($_.InvocationInfo.PositionMessage)" 'DETAIL'
        Add-Resume 'Erreur inattendue' 'A FAIRE' $_.Exception.Message
    }
    $code = 1
}

if (@($script:Resume | Where-Object { $_.Statut -eq 'A FAIRE' }).Count -gt 0) { $code = 1 }
Show-Resume
if ($code -eq 0) {
    Write-Host 'Terminé. Lance « Navigateur maison » depuis le Bureau.' -ForegroundColor Green
} else {
    Write-Host "Il reste quelque chose à faire. Envoie-moi le fichier : $journal" -ForegroundColor Yellow
    Write-Host '(ne copie jamais le contenu du dossier secrets\ dans le chat)' -ForegroundColor Yellow
}
if (-not $SansPause) { [void](Read-Host 'Appuie sur Entrée pour fermer') }
exit $code
