<#
  Navigateur maison - désinstallation
  Retire : tâche planifiée, démarrage automatique, raccourcis (dont « Fenêtre privée Tor »), bin\, bin.old\, service\.venv,
  cache\ (listes du bloqueur), tor\ (Tor Expert Bundle) et l'ancien profil-tor\ du lot 4 s'il reste.
  Demande avant de supprimer profil\ (historique, connexions) et secrets\ (jeton).
  Garde : scripts, service\pilote.py, docs, logs, dépôt Git local.
  Git et Python (installés par winget) ne sont pas désinstallés.
#>
param([switch]$Oui, [switch]$SansPause)

$Racine = Join-Path $env:USERPROFILE 'Downloads\Grok\Navigateur'

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'commun.ps1')
$Racine = Resolve-Racine -RacineParDefaut $Racine -DossierScripts $PSScriptRoot
$journal = Initialize-Journal -Racine $Racine -Prefixe 'uninstall'

function Confirm-Oui([string]$Question) {
    $rep = Read-Host "$Question (O/N)"
    return ($rep -match '^[oOyY]')
}
function Remove-Dossier([string]$Relatif) {
    $p = Join-Path $Racine $Relatif
    if (Test-Path $p) {
        Remove-Item $p -Recurse -Force
        Write-Log "Supprimé : $p" 'OK'
    }
}

$code = 0
try {
    if (-not $Oui) {
        if (-not (Confirm-Oui "Désinstaller le Navigateur maison de $Racine ?")) { Write-Log 'Annulé, rien n''a été modifié.'; if (-not $SansPause) { [void](Read-Host 'Entrée pour fermer') }; exit 0 }
    }
    Stop-ServicePilote
    try {
        Unregister-ScheduledTask -TaskName $script:NomTache -Confirm:$false -ErrorAction Stop
        Write-Log "Tâche planifiée $script:NomTache retirée." 'OK'
    } catch { Write-Log 'Pas de tâche planifiée à retirer.' }

    $liens = @(
        (Join-Path ([Environment]::GetFolderPath('Startup')) 'NavigateurMaison-Service.lnk'),
        (Join-Path ([Environment]::GetFolderPath('Desktop')) "$script:NomRaccourci.lnk"),
        (Join-Path ([Environment]::GetFolderPath('Programs')) "$script:NomRaccourci.lnk"),
        (Join-Path ([Environment]::GetFolderPath('Desktop')) "$script:NomRaccourciTor.lnk")
    )
    foreach ($l in $liens) { if (Test-Path $l) { Remove-Item $l -Force; Write-Log "Raccourci retiré : $l" 'OK' } }

    $p = @(Get-ProcessusChromium -Racine $Racine)
    if ($p.Count -gt 0) { Write-Log 'Fermeture du Navigateur maison...'; $p | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2 }

    $t = @(Get-ProcessusTor -Racine $Racine)
    if ($t.Count -gt 0) { Write-Log 'Arrêt de Tor...'; $t | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 1 }

    foreach ($d in @('bin', 'bin.old', 'bin.new', 'bin.echange', 'tmp', 'service\.venv', 'service\__pycache__', 'cache', 'tor', 'profil-tor')) { Remove-Dossier $d }

    if (Test-Path (Join-Path $Racine 'profil')) {
        if (Confirm-Oui 'Supprimer aussi profil\ (historique, cookies, connexions aux sites) ?') { Remove-Dossier 'profil' }
        else { Write-Log 'profil\ conservé.' }
    }
    if (Test-Path (Join-Path $Racine 'secrets')) {
        if (Confirm-Oui 'Supprimer aussi secrets\ (jeton local) ?') { Remove-Dossier 'secrets' }
        else { Write-Log 'secrets\ conservé.' }
    }
    Write-Log 'Désinstallation terminée. Pour réinstaller : installer.cmd.' 'OK'
} catch {
    Write-Log "Erreur : $($_.Exception.Message)" 'ERREUR'
    Write-Log "Envoie-moi le fichier : $journal" 'AFAIRE'
    $code = 1
}
if (-not $SansPause) { [void](Read-Host 'Appuie sur Entrée pour fermer') }
exit $code
