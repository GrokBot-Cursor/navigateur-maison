<#
  Navigateur maison - « Fenêtre privée Tor » (raccourci du Bureau, lots 4 et 4b)
  Demande au service local (127.0.0.1:9223) de démarrer Tor puis d'ouvrir une fenêtre de navigation privée
  du Navigateur maison (toutes les fenêtres privées passent par Tor).
  Ce n'est PAS le Tor Browser : l'empreinte du navigateur est moins protégée.
  Option : -Arreter pour fermer la fenêtre Tor et arrêter Tor.
#>
param([switch]$Arreter)

$Racine = Join-Path $env:USERPROFILE 'Downloads\Grok\Navigateur'

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'commun.ps1')
$Racine = Resolve-Racine -RacineParDefaut $Racine -DossierScripts $PSScriptRoot

function Show-Message {
    param([string]$Texte, [string]$Icone = 'Information')
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [void][System.Windows.Forms.MessageBox]::Show($Texte, 'Fenêtre privée Tor', 'OK', $Icone)
    } catch { Write-Host $Texte }
}

$jeton = $null
try {
    $jeton = Get-JetonLocal -Racine $Racine
    if (-not $jeton) { Show-Message 'Jeton local introuvable : relance maj-lot4.cmd.' 'Warning'; exit 1 }
    if (-not (Wait-Port -Port $script:PortPilote -Secondes 2)) {
        try { Start-ScheduledTask -TaskName $script:NomTache -ErrorAction Stop } catch { }
        if (-not (Wait-Port -Port $script:PortPilote -Secondes 20)) { Show-Message 'Le service du navigateur ne répond pas (logs\service.log).' 'Warning'; exit 1 }
    }
    if ($Arreter) {
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/arreter' -Jeton $jeton -Delai 60
    } else {
        $r = Invoke-Pilote -Methode 'POST' -Chemin '/tor/ouvrir' -Corps @{ url = '' } -Jeton $jeton -Delai 180
    }
    if ($r.Code -ne 200) {
        $msg = Get-Champ $r.Donnees 'detail'
        if (-not $msg) { $msg = Get-Champ $r.Donnees 'erreur' }
        if (-not $msg) { $msg = $r.Texte }
        Show-Message "Tor : $msg" 'Warning'
        exit 1
    }
} catch {
    Show-Message "Tor : $($_.Exception.Message)" 'Error'
    exit 1
} finally {
    $jeton = $null
}
exit 0
