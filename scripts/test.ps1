<#
  Navigateur maison - tests automatiques (lots 1 à 4b)
  Lot 1 : Chromium démarre, ports 9222/9223 en local seulement, jeton exigé,
  ouverture/lecture/capture d'une page, accélération GPU, fermeture de l'onglet.
  Lot 2 : version du service, modules (chargé, version, rechargement à chaud),
  surveillance du dépôt local, téléchargement, GitHub désactivé, icône des raccourcis.
  Lot 3 : module bloqueur chargé, mise à jour des listes gratuites, pub de test bloquée sur une
  page locale (127.0.0.1:9231), liste blanche qui débloque, compteur par site.
  Lot 4 : _metadata hors de Git, modules accueil et thème chargés, Nouvel onglet = accueil maison avec
  son jeton de session, raccourci « Fenêtre privée Tor ».
  Lot 4b : module tor, fenêtre privée du navigateur principal sur Tor (IsTor vrai), fenêtre normale en direct
  (IsTor faux), pays de sortie France puis automatique, Tor arrêté = fenêtre privée en échec, arrêt de Tor.
  Code de sortie 0 si tout est OK. Le jeton n'est jamais affiché.
#>
param()

$Racine = Join-Path $env:USERPROFILE 'Downloads\Grok\Navigateur'

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'commun.ps1')
$Racine = Resolve-Racine -RacineParDefaut $Racine -DossierScripts $PSScriptRoot
$journal = Initialize-Journal -Racine $Racine -Prefixe 'test'

$script:Resultats = New-Object System.Collections.ArrayList
function Add-Test {
    param([string]$Nom, [bool]$Ok, [string]$Detail = '')
    [void]$script:Resultats.Add([pscustomobject]@{ Nom = $Nom; Ok = $Ok; Detail = $Detail })
    if ($Ok) { Write-Log "TEST OK     $Nom $Detail" 'OK' } else { Write-Log "TEST ÉCHEC  $Nom $Detail" 'ERREUR' }
}
function Test-Local {
    param([string[]]$Adresses)
    if ($Adresses.Count -eq 0) { return $false }
    foreach ($a in $Adresses) { if ($a -ne '127.0.0.1' -and $a -ne '::1') { return $false } }
    return $true
}

function Test-PagePub {
    # Ouvre la page de test locale et renvoie son titre « RESULTAT script=... specifique=... generique=... »
    param([string]$Jeton)
    $r = Invoke-Pilote -Methode 'POST' -Chemin '/ouvrir' -Corps @{ url = 'http://127.0.0.1:9231/page-pub.html'; attendre = $true } -Jeton $Jeton -Delai 60
    $id = [string](Get-Champ $r.Donnees 'tab_id')
    if (-not $id) { return "page non ouverte (code $($r.Code))" }
    $titre = ''
    try {
        $fin = (Get-Date).AddSeconds(15)
        while ((Get-Date) -lt $fin) {
            Start-Sleep -Milliseconds 700
            $l = Invoke-Pilote -Methode 'POST' -Chemin '/lire' -Corps @{ tab_id = $id; max_caracteres = 2000 } -Jeton $Jeton -Delai 20
            $titre = [string](Get-Champ $l.Donnees 'titre')
            if ($titre -like 'RESULTAT*') { break }
        }
    } finally {
        [void](Invoke-Pilote -Methode 'POST' -Chemin '/fermer' -Corps @{ tab_id = $id } -Jeton $Jeton -Delai 20)
    }
    return $titre
}

function Test-Bloqueur {
    param([string]$Jeton)
    $bloque = '*script=BLOQUE*specifique=CACHE*generique=CACHE*'
    $libre = '*script=CHARGE*specifique=VISIBLE*generique=VISIBLE*'
    try {
        # liste de test locale (bloque seulement la fausse pub de 127.0.0.1:9231)
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/bloqueur/listes' -Corps @{ nom = 'test-navigateur'; url = 'http://127.0.0.1:9231/liste-test.txt'; titre = 'Liste de test (test.ps1)'; active = $true } -Jeton $Jeton -Delai 300
        $lt = @(Get-Champ $r.Donnees 'listes') | Where-Object { (Get-Champ $_ 'nom') -eq 'test-navigateur' } | Select-Object -First 1
        Add-Test 'Bloqueur : liste de test ajoutée et convertie' ($r.Code -eq 200 -and [bool](Get-Champ $lt 'ok') -and [int](Get-Champ $lt 'regles_reseau') -ge 1) "code $($r.Code) $(if ($r.Code -ne 200) { $r.Texte })"

        # mise à jour des listes gratuites (EasyList, EasyPrivacy, listes françaises) + conversion + rechargement
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/bloqueur/listes/maj' -Corps @{ forcer = $true } -Jeton $Jeton -Delai 600
        $listes = @(Get-Champ $r.Donnees 'listes' | Where-Object { $null -ne $_ })
        $distantes = @($listes | Where-Object { (Get-Champ $_ 'nom') -ne 'test-navigateur' -and (Get-Champ $_ 'source') -ne 'fichier' })
        $ko = @($distantes | Where-Object { -not (Get-Champ $_ 'ok') })
        foreach ($l in $listes) {
            Write-Log ("Liste {0} : {1} règles réseau, {2} masquages ({3}) {4}" -f (Get-Champ $l 'nom'), (Get-Champ $l 'regles_reseau'), (Get-Champ $l 'masquages'), (Get-Champ $l 'source'), (Get-Champ $l 'erreur'))
        }
        $detailKo = ($ko | ForEach-Object { "$(Get-Champ $_ 'nom') : $(Get-Champ $_ 'erreur')" }) -join ' ; '
        Add-Test 'Bloqueur : mise à jour des listes gratuites' ($r.Code -eq 200 -and $distantes.Count -gt 0 -and $ko.Count -eq 0) "code $($r.Code), $($distantes.Count) liste(s), en échec : $(if ($detailKo) { $detailKo } else { 'aucune' }) $(if ($r.Code -ne 200) { $r.Texte })"
        $tot = Get-Champ $r.Donnees 'totaux'
        $nbBlocage = [int](Get-Champ $tot 'blocage')
        Add-Test 'Bloqueur : listes converties en règles' ($nbBlocage -gt 1000) "$nbBlocage règles de blocage, $(Get-Champ $tot 'exceptions') exceptions, $(Get-Champ $tot 'generiques') masquages génériques"
        $rech = Get-Champ $r.Donnees 'rechargement'
        if ($rech -and -not (Get-Champ $rech 'recharge')) {
            Add-Test 'Bloqueur : nouvelles règles acceptées par Chromium' $false "$(Get-Champ $rech 'raison') (retour aux règles précédentes : $(Get-Champ $rech 'retour_arriere'))"
        }

        $r = Invoke-Pilote -Chemin '/bloqueur' -Jeton $Jeton -Delai 60
        $ext = Get-Champ $r.Donnees 'extension'
        $regles = Get-Champ $ext 'regles'
        $actifs = @(Get-Champ $regles 'rulesetsActifs' | Where-Object { $_ }); $prevus = @(Get-Champ $regles 'rulesetsPrevus' | Where-Object { $_ })
        $erreursExt = @(Get-Champ $ext 'erreurs' | Where-Object { $_ })
        Add-Test 'Bloqueur : règles actives dans Chromium' ($r.Code -eq 200 -and $prevus.Count -gt 0 -and $actifs.Count -eq $prevus.Count -and $erreursExt.Count -eq 0) "$($actifs.Count)/$($prevus.Count) fichiers de règles actifs, encore disponibles : $(Get-Champ $regles 'disponibles') $(if ($erreursExt.Count) { 'erreur : ' + $erreursExt[-1] }) $(Get-Champ $r.Donnees 'extension_erreur')"

        # page locale avec une fausse pub
        $t = Test-PagePub -Jeton $Jeton
        Add-Test 'Bloqueur : pub de test bloquée (page 127.0.0.1)' ($t -like $bloque) "titre : $t"
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/bloqueur/site' -Corps @{ site = '127.0.0.1'; couper = $true } -Jeton $Jeton -Delai 60
        $t = Test-PagePub -Jeton $Jeton
        Add-Test 'Bloqueur : liste blanche (site coupé, pub visible)' ($r.Code -eq 200 -and $t -like $libre) "code $($r.Code), titre : $t"
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/bloqueur/site' -Corps @{ site = '127.0.0.1'; couper = $false } -Jeton $Jeton -Delai 60
        $t = Test-PagePub -Jeton $Jeton
        Add-Test 'Bloqueur : site réactivé, pub de nouveau bloquée' ($r.Code -eq 200 -and $t -like $bloque) "code $($r.Code), titre : $t"
        Start-Sleep -Seconds 2
        $r = Invoke-Pilote -Chemin '/bloqueur' -Jeton $Jeton -Delai 60
        $sites = @(Get-Champ (Get-Champ (Get-Champ $r.Donnees 'extension') 'compteur') 'sites' | Where-Object { $null -ne $_ })
        $n = 0
        foreach ($s in $sites) { if ((Get-Champ $s 'site') -eq '127.0.0.1') { $n = [int](Get-Champ $s 'bloques') } }
        Add-Test 'Bloqueur : compteur par site' ($n -ge 2) "127.0.0.1 : $n blocage(s), total $(Get-Champ (Get-Champ (Get-Champ $r.Donnees 'extension') 'compteur') 'total')"
    } catch {
        Add-Test 'Bloqueur : exécution des tests' $false "erreur inattendue : $($_.Exception.Message)"
    } finally {
        [void](Invoke-Pilote -Methode 'POST' -Chemin '/bloqueur/site' -Corps @{ site = '127.0.0.1'; couper = $false } -Jeton $Jeton -Delai 60)
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/bloqueur/listes/retirer' -Corps @{ nom = 'test-navigateur' } -Jeton $Jeton -Delai 300
        if ($r.Code -ne 200) { Write-Log "Liste de test non retirée (code $($r.Code)) : POST /bloqueur/listes/retirer {nom: test-navigateur}" 'AVERT' }
    }
}

$jeton = $null
$tabId = $null
try {
    # --- 0. Préalables
    $chrome = Join-Path $Racine 'bin\chrome.exe'
    Add-Test 'Chromium installé (bin\chrome.exe)' (Test-Path $chrome)
    try { $jeton = Get-JetonLocal -Racine $Racine } catch { $jeton = $null }
    Add-Test 'Jeton local lisible (DPAPI)' ([bool]$jeton) '(valeur non affichée)'

    # --- 1. Service de pilotage
    if (@(Get-Ecoutes -Port $script:PortPilote).Count -eq 0) {
        Write-Log 'Service absent : tentative de démarrage de la tâche planifiée...'
        try { Start-ScheduledTask -TaskName $script:NomTache -ErrorAction Stop } catch {
            $pyw = Join-Path $Racine 'service\.venv\Scripts\pythonw.exe'
            $pil = Join-Path $Racine 'service\pilote.py'
            if (Test-Path $pyw) { Start-Process -FilePath $pyw -ArgumentList "`"$pil`"" -WorkingDirectory (Join-Path $Racine 'service') -WindowStyle Hidden }
        }
        [void](Wait-Port -Port $script:PortPilote -Secondes 25)
    }
    $ecoute9223 = @(Get-Ecoutes -Port $script:PortPilote)
    Add-Test 'Service : écoute sur 127.0.0.1:9223' ($ecoute9223 -contains '127.0.0.1') ("adresses : " + ($ecoute9223 -join ', '))
    Add-Test 'Service : pas d''écoute sur 0.0.0.0 / réseau' (Test-Local $ecoute9223)

    $r = Invoke-Pilote -Chemin '/etat' -Delai 10
    Add-Test 'Service : refuse sans jeton (401)' ($r.Code -eq 401) "code $($r.Code)"
    $r = Invoke-Pilote -Chemin '/etat' -Jeton 'mauvais-jeton-de-test' -Delai 10
    Add-Test 'Service : refuse un faux jeton (401)' ($r.Code -eq 401) "code $($r.Code)"
    $r = Invoke-Pilote -Chemin '/etat' -Jeton $jeton -Delai 10
    Add-Test 'Service : répond avec le jeton (/etat)' ($r.Code -eq 200) "code $($r.Code)"

    # --- 2. Démarrage de Chromium
    $r = Invoke-Pilote -Methode 'POST' -Chemin '/lancer' -Jeton $jeton -Delai 60
    Add-Test 'Chromium démarre (/lancer)' ($r.Code -eq 200 -and [bool](Get-Champ $r.Donnees 'lance')) "code $($r.Code) $($r.Texte)"
    Start-Sleep -Seconds 2
    $ecoute9222 = @(Get-Ecoutes -Port $script:PortDevTools)
    Add-Test 'DevTools : port 9222 en 127.0.0.1 seulement' ((Test-Local $ecoute9222) -and ($ecoute9222 -contains '127.0.0.1')) ("adresses : " + ($ecoute9222 -join ', '))
    $r = Invoke-Pilote -Chemin '/etat' -Jeton $jeton -Delai 10
    if ($r.Code -eq 200) { Write-Log "Navigateur : $(Get-Champ $r.Donnees 'navigateur') ; version installée : $(Get-Champ $r.Donnees 'version_chromium')" }

    # --- 3. Ouvrir, lire, capturer
    $r = Invoke-Pilote -Methode 'POST' -Chemin '/ouvrir' -Corps @{ url = 'https://example.com'; attendre = $true } -Jeton $jeton -Delai 60
    $ok = ($r.Code -eq 200 -and [bool](Get-Champ $r.Donnees 'tab_id'))
    if ($ok) { $tabId = [string](Get-Champ $r.Donnees 'tab_id') }
    Add-Test 'Ouvrir https://example.com (/ouvrir)' $ok "code $($r.Code)"
    if ($tabId) {
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/lire' -Corps @{ tab_id = $tabId } -Jeton $jeton -Delai 30
        $titre = [string](Get-Champ $r.Donnees 'titre')
        Add-Test 'Lire le titre (/lire)' ($r.Code -eq 200 -and $titre -match 'Example Domain') "titre : « $titre »"
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/capture' -Corps @{ tab_id = $tabId } -Jeton $jeton -Delai 45
        $png = [string](Get-Champ $r.Donnees 'chemin')
        Add-Test 'Capture PNG (/capture)' ($r.Code -eq 200 -and $png -and (Test-Path $png) -and ((Get-Item $png).Length -gt 1000)) $png
    }

    # --- 4. Accélération GPU (données de chrome://gpu lues par DevTools)
    $r = Invoke-Pilote -Chemin '/gpu' -Jeton $jeton -Delai 30
    if ($r.Code -eq 200 -and $r.Donnees) {
        $fs = Get-Champ $r.Donnees 'featureStatus'
        $details = @()
        foreach ($cle in @('gpu_compositing', 'rasterization', 'webgl', 'video_decode')) {
            if ($fs -and $fs.PSObject.Properties[$cle]) { $details += "$cle=$($fs.$cle)" }
        }
        Write-Log ("Cartes vues par Chromium : " + (@(Get-Champ $r.Donnees 'cartes') -join ' + '))
        Add-Test 'Accélération matérielle (chrome://gpu)' ([bool](Get-Champ $r.Donnees 'acceleration_materielle')) ($details -join ', ')
    } else {
        Add-Test 'Accélération matérielle (chrome://gpu)' $false "code $($r.Code) $($r.Texte)"
    }

    # --- 5. Fermer l'onglet de test
    if ($tabId) {
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/fermer' -Corps @{ tab_id = $tabId } -Jeton $jeton -Delai 20
        Add-Test 'Fermer l''onglet de test (/fermer)' ($r.Code -eq 200) "code $($r.Code)"
        $tabId = $null
    }

    # --- 6. Lot 2
    $r = Invoke-Pilote -Chemin '/etat' -Jeton $jeton -Delai 10
    $lot = Get-Champ $r.Donnees 'lot'
    Add-Test "Service du lot $script:Lot actif (/etat)" ($r.Code -eq 200 -and "$lot" -eq "$script:Lot") "lot $lot, service $(Get-Champ $r.Donnees 'service')"
    $r = Invoke-Pilote -Chemin '/aide' -Jeton $jeton -Delai 10
    $routes = @(Get-Champ $r.Donnees 'routes' | ForEach-Object { Get-Champ $_ 'chemin' })
    Add-Test 'Liste des routes (/aide)' ($r.Code -eq 200 -and ($routes -contains '/telecharger') -and ($routes -contains '/modules')) "$($routes.Count) routes"

    $r = Invoke-Pilote -Chemin '/modules' -Jeton $jeton -Delai 60
    $demo = @(Get-Champ $r.Donnees 'modules') | Where-Object { (Get-Champ $_ 'nom') -eq 'demo' } | Select-Object -First 1
    $dev = Get-Champ $r.Donnees 'mode_developpeur'
    Add-Test 'Mode développeur des extensions actif' ($dev -eq $true) "valeur : $dev, activé automatiquement : $(Get-Champ $r.Donnees 'mode_developpeur_active_auto')"
    $vf = Get-Champ $demo 'version_fichier'; $vc = Get-Champ $demo 'version_chargee'
    Add-Test 'Module démo chargé (/modules)' ([bool]$demo -and [bool](Get-Champ $demo 'charge') -and ("$vf" -eq "$vc")) "fichier $vf, chargé $vc, état $(Get-Champ $demo 'etat_chrome') (si absent : ferme le navigateur et relance test.ps1)"

    if ($demo -and (Get-Champ $demo 'charge')) {
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/modules/recharger' -Corps @{ nom = 'demo' } -Jeton $jeton -Delai 60
        Add-Test 'Rechargement à chaud du module (/modules/recharger)' ($r.Code -eq 200 -and [bool](Get-Champ $r.Donnees 'recharge')) "$(Get-Champ $r.Donnees 'version') $(Get-Champ $r.Donnees 'raison')"

        # surveillance : on « touche » un fichier du module, le service doit le recharger tout seul
        $r = Invoke-Pilote -Chemin '/maj' -Jeton $jeton -Delai 15
        $avant = @(Get-Champ (Get-Champ $r.Donnees 'surveillance') 'evenements').Count
        $bg = Join-Path $Racine 'extensions\demo\background.js'
        (Get-Item $bg).LastWriteTime = Get-Date
        $vu = $false
        $fin = (Get-Date).AddSeconds(40)
        while ((Get-Date) -lt $fin -and -not $vu) {
            Start-Sleep -Seconds 2
            $r = Invoke-Pilote -Chemin '/maj' -Jeton $jeton -Delai 15
            $evs = @(Get-Champ (Get-Champ $r.Donnees 'surveillance') 'evenements')
            if ($evs.Count -ne $avant) {
                foreach ($e in $evs) { if ((Get-Champ $e 'texte') -like 'module demo recharg*') { $vu = $true } }
            }
        }
        Add-Test 'Surveillance : module rechargé après modification' $vu '(fichier extensions\demo\background.js touché)'
    }

    $r = Invoke-Pilote -Chemin '/maj' -Jeton $jeton -Delai 15
    $gh = Get-Champ (Get-Champ (Get-Champ $r.Donnees 'config') 'github') 'actif'
    Add-Test 'GitHub désactivé (dépôt local uniquement)' ($r.Code -eq 200 -and $gh -eq $false) "dernier commit : $(Get-Champ $r.Donnees 'dernier_commit')"

    # téléchargement et bloqueur : mini serveur local de test sur 127.0.0.1:9231 (s'arrête seul après 15 min)
    $pyw = Join-Path $Racine 'service\.venv\Scripts\pythonw.exe'
    $srv = Join-Path $Racine 'service\outils\serveur_test.py'
    $proc = $null
    $dTel = Join-Path $Racine 'telechargements'
    if (Test-Path $dTel) { Get-ChildItem -Path $dTel -Filter 'fichier-test-navigateur*' -File -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue }
    try {
        $proc = Start-Process -FilePath $pyw -ArgumentList "`"$srv`" 9231 900" -WindowStyle Hidden -PassThru
        [void](Wait-Port -Port 9231 -Secondes 15)
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/telecharger' -Corps @{ url = 'http://127.0.0.1:9231/fichier-test.txt'; delai = 60; ecraser = $true } -Jeton $jeton -Delai 150
        $f = [string](Get-Champ $r.Donnees 'chemin')
        $ok = ($r.Code -eq 200 -and $f -and (Test-Path $f) -and ((Get-Content $f -Raw -Encoding UTF8) -like '*fichier de test*'))
        Add-Test 'Téléchargement (/telecharger)' $ok "code $($r.Code) $f $(if ($r.Code -ne 200) { $r.Texte })"
        if ($f -and (Test-Path $f)) { Remove-Item $f -Force }

        # --- 7. Lot 3 : bloqueur de pub
        $r = Invoke-Pilote -Chemin '/modules' -Jeton $jeton -Delai 60
        $bq = @(Get-Champ $r.Donnees 'modules') | Where-Object { (Get-Champ $_ 'nom') -eq 'bloqueur' } | Select-Object -First 1
        $bqCharge = ([bool]$bq -and [bool](Get-Champ $bq 'charge'))
        Add-Test 'Module bloqueur chargé (/modules)' $bqCharge "version $(Get-Champ $bq 'version_chargee'), état $(Get-Champ $bq 'etat_chrome') (si absent : ferme le navigateur et relance test.ps1)"
        if ($bqCharge) { Test-Bloqueur -Jeton $jeton }
    } finally {
        if ($proc) { try { Stop-Process -Id $proc.Id -Force -ErrorAction Stop } catch { } }
        foreach ($id in @(Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" -ErrorAction SilentlyContinue |
                Where-Object { $_.CommandLine -like '*serveur_test.py*' } | ForEach-Object { $_.ProcessId })) {
            try { Stop-Process -Id $id -Force -ErrorAction Stop } catch { }
        }
    }

    # --- 8. Lot 4 : _metadata, thème, accueil, Tor
    $git = Find-Git
    if ($git) {
        $suivis = @((Invoke-Externe -Fichier $git -Arguments @('-C', $Racine, 'ls-files', '--', 'extensions/*/_metadata/*')).Sortie | Where-Object { "$_".Trim() })
        Add-Test 'Dossiers _metadata hors du dépôt Git' ($suivis.Count -eq 0) "$($suivis.Count) fichier(s) suivi(s)"
    }
    $r = Invoke-Pilote -Chemin '/modules' -Jeton $jeton -Delai 60
    foreach ($nomModule in @('accueil', 'theme', 'scripts')) {
        $m = @(Get-Champ $r.Donnees 'modules') | Where-Object { (Get-Champ $_ 'nom') -eq $nomModule } | Select-Object -First 1
        Add-Test "Module $nomModule chargé (/modules)" ([bool]$m -and [bool](Get-Champ $m 'charge')) "version $(Get-Champ $m 'version_chargee'), état $(Get-Champ $m 'etat_chrome') (si absent : ferme le navigateur et relance test.ps1)"
    }
    $r = Invoke-Pilote -Chemin '/accueil/verifier' -Jeton $jeton -Delai 60
    Add-Test 'Nouvel onglet = accueil maison (/accueil/verifier)' ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'accueil_maison') -eq $true) "titre $(Get-Champ $r.Donnees 'titre'), adresse $(Get-Champ $r.Donnees 'url') $(if ($r.Code -ne 200) { $r.Texte })"
    Add-Test 'Accueil connecté au service (jeton de session remis)' ((Get-Champ $r.Donnees 'jeton_session') -eq $true) ''

    $r = Invoke-Pilote -Chemin '/modules' -Jeton $jeton -Delai 60
    $mt = @(Get-Champ $r.Donnees 'modules') | Where-Object { (Get-Champ $_ 'nom') -eq 'tor' } | Select-Object -First 1
    Add-Test 'Module tor chargé (/modules)' ([bool]$mt -and [bool](Get-Champ $mt 'charge')) "version $(Get-Champ $mt 'version_chargee'), état $(Get-Champ $mt 'etat_chrome')"
    Add-Test 'Ancienne 2e instance Tor retirée (profil-tor)' (-not (Test-Path (Join-Path $Racine 'profil-tor'))) ''
    $r = Invoke-Pilote -Chemin '/tor/etat' -Jeton $jeton -Delai 15
    $torInstalle = ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'installe') -eq $true)
    Add-Test 'Tor installé (tor\tor\tor.exe)' $torInstalle "version $(Get-Champ $r.Donnees 'version')"
    if ($torInstalle) {
        [void](Invoke-Pilote -Methode 'POST' -Chemin '/tor/pays' -Corps @{ pays = 'auto' } -Jeton $jeton -Delai 60)
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/ouvrir' -Corps @{ url = '' } -Jeton $jeton -Delai 180
        $torOk = ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'fenetre_ouverte') -eq $true)
        Add-Test 'Fenêtre privée Tor ouverte dans le navigateur principal (/tor/ouvrir)' $torOk "connexion $(Get-Champ $r.Donnees 'bootstrap') %, $(if ($r.Code -ne 200) { $r.Texte } else { 'voir logs\tor.log' })"
        for ($i = 0; $i -lt 60; $i++) {
            if (@(Get-Ecoutes -Port 9150).Count -gt 0 -and @(Get-Ecoutes -Port 9151).Count -gt 0) { break }
            Start-Sleep -Milliseconds 500
        }
        for ($i = 0; $i -lt 40; $i++) {
            $e = Invoke-Pilote -Chemin '/tor/etat' -Jeton $jeton -Delai 10
            if ($e.Code -eq 200 -and (Get-Champ $e.Donnees 'bootstrap') -ge 100) { break }
            Start-Sleep -Milliseconds 500
        }
        Add-Test 'Tor écoute en local seulement (127.0.0.1:9150 et 9151)' ((Test-Local (Get-Ecoutes -Port 9150)) -and (Test-Local (Get-Ecoutes -Port 9151))) (((Get-Ecoutes -Port 9150) + (Get-Ecoutes -Port 9151)) -join ', ')
        $ecoute9224 = @(Get-Ecoutes -Port 9224).Count
        Add-Test 'Plus de 2e instance Chromium pour Tor (port 9224 fermé)' ($ecoute9224 -eq 0) ''
        if ($torOk) {
            $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/verifier' -Jeton $jeton -Delai 150
            $vt = Get-Champ (Get-Champ $r.Donnees 'tor') 'IsTor'; $vn = Get-Champ (Get-Champ $r.Donnees 'normal') 'IsTor'
            if ($vt -ne $true) {
                Start-Sleep -Seconds 2
                $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/verifier' -Jeton $jeton -Delai 150
                $vt = Get-Champ (Get-Champ $r.Donnees 'tor') 'IsTor'; $vn = Get-Champ (Get-Champ $r.Donnees 'normal') 'IsTor'
            }
            Add-Test 'check.torproject.org : fenêtre privée sur Tor (IsTor vrai)' ($vt -eq $true) "IsTor = $vt $(if ($r.Code -ne 200) { $r.Texte })"
            Add-Test 'check.torproject.org : fenêtre normale PAS sur Tor (IsTor faux)' ($vn -eq $false) "IsTor = $vn"
            $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/pays' -Corps @{ pays = 'fr' } -Jeton $jeton -Delai 150
            Add-Test 'Pays de sortie France appliqué et vérifié (/tor/pays)' ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'pays_sortie') -eq 'fr') "par $(Get-Champ $r.Donnees 'applique_par'), sortie $(Get-Champ $r.Donnees 'pays_sortie') $(Get-Champ $r.Donnees 'erreur_verification') $(if ($r.Code -ne 200) { $r.Texte })"
            $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/pays' -Corps @{ pays = 'auto' } -Jeton $jeton -Delai 150
            Add-Test 'Retour au pays automatique (/tor/pays)' ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'pays') -eq 'auto') "sortie $(Get-Champ $r.Donnees 'pays_sortie') $(Get-Champ $r.Donnees 'erreur_verification')"
            $rCirc = Invoke-Pilote -Methode 'POST' -Chemin '/tor/nouveau-circuit' -Jeton $jeton -Delai 60
            Add-Test 'Tor : nouveau circuit (/tor/nouveau-circuit)' ($rCirc.Code -eq 200 -and (Get-Champ $rCirc.Donnees 'ok') -eq $true) "code $($rCirc.Code)"
        }
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/tester-echec' -Jeton $jeton -Delai 120
        Add-Test 'Tor arrêté : la fenêtre privée ne charge rien (échec fermé)' ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'echec_ferme') -eq $true) "$(Get-Champ (Get-Champ $r.Donnees 'prive') 'erreur') $(if ($r.Code -ne 200) { $r.Texte })"
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/arreter' -Jeton $jeton -Delai 60
        Add-Test 'Fenêtres privées fermées et Tor arrêté (/tor/arreter)' ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'tor_lance') -eq $false -and (Get-Champ $r.Donnees 'fenetre_ouverte') -eq $false) ''
    }
    $lnkTor = Join-Path ([Environment]::GetFolderPath('Desktop')) "$script:NomRaccourciTor.lnk"
    $iconeTor = ''
    if (Test-Path $lnkTor) { $iconeTor = (New-Object -ComObject WScript.Shell).CreateShortcut($lnkTor).IconLocation }
    Add-Test 'Raccourci Bureau « Fenêtre privée Tor »' ($iconeTor -like '*navigateur-tor.ico*') $iconeTor

    # raccourci Bureau avec l'icône maison
    $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) "$script:NomRaccourci.lnk"
    $iconeLnk = ''
    if (Test-Path $lnk) { $iconeLnk = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk).IconLocation }
    Add-Test 'Raccourci Bureau avec icône maison' ($iconeLnk -like '*navigateur.ico*') $iconeLnk

    # --- 9. Lot 5 : Scripts maison
    $r = Invoke-Pilote -Chemin '/scripts' -Jeton $jeton -Delai 15
    $scripts = @(Get-Champ $r.Donnees 'scripts')
    $ytScript = $scripts | Where-Object { (Get-Champ $_ 'id') -eq 'youtube-sans-pub' } | Select-Object -First 1
    Add-Test 'Scripts : script YouTube Sans Pub présent (/scripts)' ($r.Code -eq 200 -and [bool]$ytScript) "trouvé $(Get-Champ $ytScript 'nom') v$(Get-Champ $ytScript 'version')"
    $fGen = Join-Path $Racine 'extensions\scripts\genere\youtube-sans-pub.js'
    Add-Test 'Scripts : fichier généré présent (genere\youtube-sans-pub.js)' (Test-Path $fGen) $fGen

    # --- 10. Lot 6 : WireGuard Freebox
    $r = Invoke-Pilote -Chemin '/wireguard/etat' -Jeton $jeton -Delai 15
    $wgInstalle = ($r.Code -eq 200 -and (Get-Champ $r.Donnees 'installe') -eq $true)
    Add-Test 'WireGuard : installé sur le système (/wireguard/etat)' $wgInstalle "C:\Program Files\WireGuard\wireguard.exe"

    # --- 11. Lot 6bis : Scripts spéciaux Freebox, Univers Freebox & Polyfill GM
    $ufScript = $scripts | Where-Object { (Get-Champ $_ 'id') -like '*expert-editor*' } | Select-Object -First 1
    Add-Test 'Scripts : script Univers Freebox présent (/scripts)' ($r.Code -eq 200 -and [bool]$ufScript) "trouvé $(Get-Champ $ufScript 'nom') v$(Get-Champ $ufScript 'version')"

    $fbScript = $scripts | Where-Object { (Get-Champ $_ 'id') -like '*freebox-os*' } | Select-Object -First 1
    Add-Test 'Scripts : script Freebox OS Dashboard présent (/scripts)' ($r.Code -eq 200 -and [bool]$fbScript) "trouvé $(Get-Champ $fbScript 'nom') v$(Get-Champ $fbScript 'version')"

    $fPoly = Join-Path $Racine 'extensions\scripts\gm-polyfill.js'
    Add-Test 'Scripts : polyfill Greasemonkey présent (gm-polyfill.js)' (Test-Path $fPoly) $fPoly

    $rLire = Invoke-Pilote -Chemin '/scripts/youtube-sans-pub' -Jeton $jeton -Delai 15
    Add-Test 'Scripts : lecture du code source d''un script (/scripts/{nom})' ($rLire.Code -eq 200 -and (Get-Champ $rLire.Donnees 'code') -like '*UserScript*') "code $($rLire.Code)"

    # --- 12. Lot 7 : Freebox (état, débits, informations de la box)
    $rFb = Invoke-Pilote -Chemin '/freebox/etat' -Jeton $jeton -Delai 15
    $fbJoignable = ($rFb.Code -eq 200 -and (Get-Champ $rFb.Donnees 'joignable') -eq $true)
    $boxInfo = Get-Champ $rFb.Donnees 'box'
    Add-Test 'Freebox : Freebox OS joignable (/freebox/etat)' $fbJoignable "box $(Get-Champ $boxInfo 'modele'), API v$(Get-Champ $boxInfo 'api_version')"
    Add-Test 'Freebox : configuration et modèle détectés' ($rFb.Code -eq 200 -and [bool]$boxInfo) "modèle $(Get-Champ $boxInfo 'box_model') ($(Get-Champ $boxInfo 'nom'))"

    $ultraSys = Get-Champ (Get-Champ $rFb.Donnees 'ultra') 'systeme'
    $majBlog = Get-Champ $ultraSys 'maj'
    $majDetectee = ($rFb.Code -eq 200 -and [bool]$majBlog -and [bool](Get-Champ $majBlog 'derniere_version'))
    Add-Test 'Freebox : détection MAJ Dev Blog (dev.freebox.fr)' $majDetectee "version blog $(Get-Champ $majBlog 'derniere_version'), état $(Get-Champ $ultraSys 'etat')"

    $rSess = Invoke-Pilote -Chemin '/freebox/session_token' -Jeton $jeton -Delai 15
    $sessOk = ($rSess.Code -eq 200 -and (Get-Champ $rSess.Donnees 'ok') -eq $true)
    Add-Test 'Freebox : session sans mot de passe (/freebox/session_token)' $sessOk "appairé $(Get-Champ $rSess.Donnees 'appaire'), token actif"

    $rFbDl = Invoke-Pilote -Chemin '/freebox/telechargements' -Jeton $jeton -Delai 15
    $fbDlOk = ($rFbDl.Code -eq 200 -and (Get-Champ $rFbDl.Donnees 'ok') -eq $true)
    Add-Test 'Freebox : téléchargements encapsulés (/freebox/telechargements)' $fbDlOk "code $($rFbDl.Code)"

    $rFbLan = Invoke-Pilote -Chemin '/freebox/appareils' -Jeton $jeton -Delai 15
    $fbLanOk = ($rFbLan.Code -eq 200 -and (Get-Champ $rFbLan.Donnees 'ok') -eq $true)
    Add-Test 'Freebox : périphériques réseau local (/freebox/appareils)' $fbLanOk "code $($rFbLan.Code)"

    # --- 13. Lot 8 : Médias (qBittorrent, C411, Plex, Overseerr, Tautulli)
    $rMed = Invoke-Pilote -Chemin '/medias/etat' -Jeton $jeton -Delai 15
    $medOk = ($rMed.Code -eq 200 -and [bool](Get-Champ $rMed.Donnees 'qbittorrent'))
    Add-Test 'Médias : état global des services (/medias/etat)' $medOk "code $($rMed.Code)"

    $qbitObj = Get-Champ $rMed.Donnees 'qbittorrent'
    $qbitEnLigne = ($qbitObj -and (Get-Champ $qbitObj 'en_ligne') -eq $true)
    Add-Test 'Médias : qBittorrent en ligne' $qbitEnLigne "version $(Get-Champ $qbitObj 'version')"

    $rQbit = Invoke-Pilote -Chemin '/medias/qbittorrent' -Jeton $jeton -Delai 15
    $qbitListOk = ($rQbit.Code -eq 200 -and (Get-Champ $rQbit.Donnees 'ok') -eq $true)
    Add-Test 'Médias : qBittorrent transferts et liste des torrents (/medias/qbittorrent)' $qbitListOk "torrents: $(@(Get-Champ $rQbit.Donnees 'torrents').Count)"

    $plexObj = Get-Champ $rMed.Donnees 'plex'
    $plexEnLigne = ($plexObj -and (Get-Champ $plexObj 'en_ligne') -eq $true)
    Add-Test 'Médias : Plex Media Server en ligne' $plexEnLigne "url $(Get-Champ $plexObj 'url')"

    $overseerrObj = Get-Champ $rMed.Donnees 'overseerr'
    $overseerrEnLigne = ($overseerrObj -and (Get-Champ $overseerrObj 'en_ligne') -eq $true)
    Add-Test 'Médias : Overseerr en ligne' $overseerrEnLigne "version $(Get-Champ $overseerrObj 'version')"

    $tautulliObj = Get-Champ $rMed.Donnees 'tautulli'
    $tautulliEnLigne = ($tautulliObj -and (Get-Champ $tautulliObj 'en_ligne') -eq $true)
    Add-Test 'Médias : Tautulli en ligne' $tautulliEnLigne "statut $(Get-Champ $tautulliObj 'version')"

    $c411Obj = Get-Champ $rMed.Donnees 'c411'
    Add-Test 'Médias : intégration C411 configurée' ([bool]$c411Obj -and (Get-Champ $c411Obj 'actif') -eq $true) "url $(Get-Champ $c411Obj 'url')"

    # --- 14. Lot 9 : Guide TV & TMDb (TNT, programmes soirée et direct)
    $rGtvCfg = Invoke-Pilote -Chemin '/guidetv/config' -Jeton $jeton -Delai 10
    $gtvCfgOk = ($rGtvCfg.Code -eq 200 -and (Get-Champ $rGtvCfg.Donnees 'ok') -eq $true)
    Add-Test 'Guide TV : lecture configuration (/guidetv/config)' $gtvCfgOk "source: $(Get-Champ (Get-Champ $rGtvCfg.Donnees 'config') 'source_xmltv')"

    $rGtvSoir = Invoke-Pilote -Chemin '/guidetv/soir' -Jeton $jeton -Delai 30
    $progsSoir = @(Get-Champ $rGtvSoir.Donnees 'programmes')
    $gtvSoirOk = ($rGtvSoir.Code -eq 200 -and $progsSoir.Count -ge 10)
    Add-Test 'Guide TV : programmes de première partie de soirée (/guidetv/soir)' $gtvSoirOk "$($progsSoir.Count) chaînes avec programmes 21h10"

    $rGtvDirect = Invoke-Pilote -Chemin '/guidetv/direct' -Jeton $jeton -Delai 30
    $progsDir = @(Get-Champ $rGtvDirect.Donnees 'programmes')
    $gtvDirectOk = ($rGtvDirect.Code -eq 200 -and $progsDir.Count -ge 10)
    Add-Test 'Guide TV : programmes en direct avec progression (/guidetv/direct)' $gtvDirectOk "$($progsDir.Count) chaînes en direct"

    if ($progsSoir.Count -gt 0) {
        $premierProgId = Get-Champ $progsSoir[0] 'id'
        $rGtvFiche = Invoke-Pilote -Chemin "/guidetv/programme/$premierProgId" -Jeton $jeton -Delai 10
        $gtvFicheOk = ($rGtvFiche.Code -eq 200 -and (Get-Champ $rGtvFiche.Donnees 'ok') -eq $true)
        Add-Test 'Guide TV : fiche détaillée du programme (/guidetv/programme/{id})' $gtvFicheOk "titre: $(Get-Champ (Get-Champ $rGtvFiche.Donnees 'programme') 'titre')"
    }

    # --- 15. Lot 10 : Spotify (état du lecteur, télécommande, configuration & anti-pub)
    $rSpCfg = Invoke-Pilote -Chemin '/spotify/config' -Jeton $jeton -Delai 10
    $spCfgOk = ($rSpCfg.Code -eq 200 -and (Get-Champ $rSpCfg.Donnees 'ok') -eq $true)
    Add-Test 'Spotify : lecture configuration (/spotify/config)' $spCfgOk "web_player: $(Get-Champ (Get-Champ $rSpCfg.Donnees 'config') 'web_player_url')"

    $rSpEtat = Invoke-Pilote -Chemin '/spotify/etat' -Jeton $jeton -Delai 10
    $spEtatOk = ($rSpEtat.Code -eq 200 -and (Get-Champ $rSpEtat.Donnees 'ok') -eq $true)
    Add-Test 'Spotify : état du lecteur (/spotify/etat)' $spEtatOk "connecté: $(Get-Champ $rSpEtat.Donnees 'connecte'), anti-pub: $(Get-Champ $rSpEtat.Donnees 'anti_pub_actif')"

    $fSpScript = Join-Path $Racine 'config\scripts\spotify-sans-pub.user.js'
    Add-Test 'Spotify : script utilisateur Anti-pub présent' (Test-Path $fSpScript) "fichier: config\scripts\spotify-sans-pub.user.js"

    # --- 16. Lot 11 : Panneau Communication & Optimus (bots, discussion, page courante)
    $rBotsCfg = Invoke-Pilote -Chemin '/bots/config' -Jeton $jeton -Delai 10
    $botsCfgOk = ($rBotsCfg.Code -eq 200 -and (Get-Champ $rBotsCfg.Donnees 'ok') -eq $true)
    Add-Test 'Communication : lecture configuration des bots (/bots/config)' $botsCfgOk "modele: $(Get-Champ (Get-Champ $rBotsCfg.Donnees 'config') 'modele')"

    $rBotsListe = Invoke-Pilote -Chemin '/bots/liste' -Jeton $jeton -Delai 10
    $botsListeOk = ($rBotsListe.Code -eq 200 -and (Get-Champ $rBotsListe.Donnees 'ok') -eq $true)
    $nbBots = @(Get-Champ $rBotsListe.Donnees 'bots').Count
    Add-Test 'Communication : liste des bots disponibles (/bots/liste)' ($botsListeOk -and $nbBots -ge 2) "$nbBots bots disponibles, actif: $(Get-Champ $rBotsListe.Donnees 'bot_actif')"

    $rPageCourante = Invoke-Pilote -Chemin '/bots/page_courante' -Jeton $jeton -Delai 10
    $pageCouranteOk = ($rPageCourante.Code -eq 200 -and (Get-Champ $rPageCourante.Donnees 'ok') -eq $true)
    Add-Test 'Communication : extraction du contexte de page (/bots/page_courante)' $pageCouranteOk "titre: $(Get-Champ $rPageCourante.Donnees 'titre')"

    $corpsMsg = @{ message = 'Bonjour Optimus, es-tu prêt ?'; bot_id = 'optimus' }
    $rBotsMsg = Invoke-Pilote -Methode 'POST' -Chemin '/bots/message' -Corps $corpsMsg -Jeton $jeton -Delai 15
    $botsMsgOk = ($rBotsMsg.Code -eq 200 -and (Get-Champ $rBotsMsg.Donnees 'ok') -eq $true -and [string](Get-Champ $rBotsMsg.Donnees 'reponse') -ne '')
    Add-Test 'Communication : discussion avec Optimus (/bots/message)' $botsMsgOk "bot: $(Get-Champ $rBotsMsg.Donnees 'bot_nom'), source: $(Get-Champ $rBotsMsg.Donnees 'source')"

    # --- 17. Lot 12 : Actions YouTube (résumé de vidéo & commentaire)
    $fYtScript = Join-Path $Racine 'config\scripts\youtube-actions.user.js'
    Add-Test 'YouTube : script utilisateur Actions YouTube présent' (Test-Path $fYtScript) "fichier: config\scripts\youtube-actions.user.js"

    $rYtCfg = Invoke-Pilote -Chemin '/youtube/config' -Jeton $jeton -Delai 10
    $ytCfgOk = ($rYtCfg.Code -eq 200 -and (Get-Champ $rYtCfg.Donnees 'ok') -eq $true)
    Add-Test 'YouTube : lecture configuration (/youtube/config)' $ytCfgOk "ton: $(Get-Champ (Get-Champ $rYtCfg.Donnees 'config') 'ton_defaut')"

    $corpsYtResume = @{ titre = 'Introduction aux microservices'; chaine = 'CodeurFR'; description = 'Une présentation claire des architectures microservices.'; transcript = 'Bienvenue à tous dans cette vidéo dédiée aux microservices.' }
    $rYtResume = Invoke-Pilote -Methode 'POST' -Chemin '/youtube/resumer' -Corps $corpsYtResume -Jeton $jeton -Delai 15
    $ytResumeOk = ($rYtResume.Code -eq 200 -and (Get-Champ $rYtResume.Donnees 'ok') -eq $true -and [string](Get-Champ $rYtResume.Donnees 'resume') -ne '')
    Add-Test 'YouTube : génération d''un résumé de vidéo (/youtube/resumer)' $ytResumeOk "source: $(Get-Champ $rYtResume.Donnees 'source')"

    $corpsYtComm = @{ titre = 'Introduction aux microservices'; chaine = 'CodeurFR'; description = 'Architecture logicielle moderne'; ton = 'constructif' }
    $rYtComm = Invoke-Pilote -Methode 'POST' -Chemin '/youtube/commentaire' -Corps $corpsYtComm -Jeton $jeton -Delai 15
    $ytCommOk = ($rYtComm.Code -eq 200 -and (Get-Champ $rYtComm.Donnees 'ok') -eq $true -and [string](Get-Champ $rYtComm.Donnees 'commentaire') -ne '')
    Add-Test 'YouTube : préparation de commentaire adapté (/youtube/commentaire)' $ytCommOk "ton: $(Get-Champ $rYtComm.Donnees 'ton'), source: $(Get-Champ $rYtComm.Donnees 'source')"

    # --- 18. Lot 13 : Actu & Tendances (flux RSS, Google Trends France, comptes choisis)
    $rActuCfg = Invoke-Pilote -Chemin '/actu/config' -Jeton $jeton -Delai 10
    $actuCfgOk = ($rActuCfg.Code -eq 200 -and (Get-Champ $rActuCfg.Donnees 'ok') -eq $true)
    $nbSources = @(Get-Champ (Get-Champ $rActuCfg.Donnees 'config') 'sources').Count
    Add-Test 'Actu : lecture configuration (/actu/config)' $actuCfgOk "$nbSources source(s) configurée(s)"

    $rActuFlux = Invoke-Pilote -Chemin '/actu/flux?limite=10' -Jeton $jeton -Delai 15
    $actuFluxOk = ($rActuFlux.Code -eq 200 -and (Get-Champ $rActuFlux.Donnees 'ok') -eq $true)
    $nbArticles = @(Get-Champ $rActuFlux.Donnees 'articles').Count
    Add-Test 'Actu : agrégation flux RSS (/actu/flux)' ($actuFluxOk -and $nbArticles -gt 0) "$nbArticles article(s) récupéré(s)"

    $rActuTendances = Invoke-Pilote -Chemin '/actu/tendances?limite=10' -Jeton $jeton -Delai 15
    $actuTendancesOk = ($rActuTendances.Code -eq 200 -and (Get-Champ $rActuTendances.Donnees 'ok') -eq $true)
    $nbTendances = @(Get-Champ $rActuTendances.Donnees 'tendances').Count
    Add-Test 'Actu : tendances France Google Trends (/actu/tendances)' ($actuTendancesOk -and $nbTendances -gt 0) "$nbTendances tendance(s) en direct"

    $rActuComptes = Invoke-Pilote -Chemin '/actu/comptes' -Jeton $jeton -Delai 15
    $actuComptesOk = ($rActuComptes.Code -eq 200 -and (Get-Champ $rActuComptes.Donnees 'ok') -eq $true)
    $nbComptes = @(Get-Champ $rActuComptes.Donnees 'comptes').Count
    Add-Test 'Actu : comptes choisis suivis (/actu/comptes)' ($actuComptesOk -and $nbComptes -gt 0) "$nbComptes compte(s) suivi(s)"

    # --- 19. Lot 14 : Assistant de premier démarrage (onboarding & synchronisation)
    $rAstEtat = Invoke-Pilote -Chemin '/assistant/etat' -Jeton $jeton -Delai 10
    $astEtatOk = ($rAstEtat.Code -eq 200 -and (Get-Champ $rAstEtat.Donnees 'ok') -eq $true)
    $nbActifs = Get-Champ $rAstEtat.Donnees 'nombre_actifs'
    Add-Test 'Assistant : état des services et progression (/assistant/etat)' $astEtatOk "$nbActifs service(s) configuré(s)"

    $corpsAstVal = @{ etapes = @{ profil = $true; freebox = $true } }
    $rAstVal = Invoke-Pilote -Methode 'POST' -Chemin '/assistant/valider' -Corps $corpsAstVal -Jeton $jeton -Delai 10
    $astValOk = ($rAstVal.Code -eq 200 -and (Get-Champ $rAstVal.Donnees 'ok') -eq $true -and (Get-Champ $rAstVal.Donnees 'complete') -eq $true)
    Add-Test 'Assistant : validation des étapes (/assistant/valider)' $astValOk "complété: $astValOk"

    $rAstReset = Invoke-Pilote -Methode 'POST' -Chemin '/assistant/reinitialiser' -Jeton $jeton -Delai 10
    $astResetOk = ($rAstReset.Code -eq 200 -and (Get-Champ $rAstReset.Donnees 'ok') -eq $true)
    Add-Test 'Assistant : réinitialisation à la demande (/assistant/reinitialiser)' $astResetOk "réinitialisé: $astResetOk"
} catch {
    Add-Test 'Exécution du test' $false "erreur inattendue : $($_.Exception.Message)"
} finally {
    if ($tabId -and $jeton) { try { [void](Invoke-Pilote -Methode 'POST' -Chemin '/fermer' -Corps @{ tab_id = $tabId } -Jeton $jeton -Delai 10) } catch { } }
    $jeton = $null
}

$echecs = @($script:Resultats | Where-Object { -not $_.Ok })
Write-Host ''
Write-Host '-------------------- RÉSULTAT DES TESTS --------------------' -ForegroundColor Cyan
foreach ($t in $script:Resultats) {
    if ($t.Ok) { Write-Host ("OK       {0}" -f $t.Nom) -ForegroundColor Green }
    else { Write-Host ("À FAIRE  {0} - {1}" -f $t.Nom, $t.Detail) -ForegroundColor Red }
}
Write-Host ("{0} test(s), {1} échec(s). Journal : {2}" -f $script:Resultats.Count, $echecs.Count, $journal)
Write-Host '-------------------------------------------------------------' -ForegroundColor Cyan
if ($echecs.Count -eq 0) { exit 0 } else { exit 1 }
