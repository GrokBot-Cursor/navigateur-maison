<#
  Navigateur Maison - Intégration automatisée Chrome/Edge, DRM Widevine/PlayReady et diagnostic Codecs
  - Détecte Google Chrome (Widevine + VMP) et Microsoft Edge (PlayReady SL3000 + HEVC 4K)
  - Détecte le GPU et les extensions codecs Windows (HEVC/H.265, VP9, AV1, WebMedia)
  - Synchronise la version WidevineCdm la plus récente vers bin\WidevineCdm et profil\WidevineCdm\<ver>
  - Prépare les profils DRM isolés (profil-drm-chrome, profil-drm-edge) sans jamais toucher au Chrome personnel
#>
param(
    [ValidateSet('Diagnostic', 'MajWidevine', 'ReparerAudio', 'Tout')]
    [string]$Action = 'Tout',
    [switch]$Json
)

$ErrorActionPreference = 'Stop'
if ($Json) {
    try {
        [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
        $OutputEncoding = New-Object System.Text.UTF8Encoding($false)
    } catch { }
}

$Racine = Split-Path -Parent $PSScriptRoot
$dBin = Join-Path $Racine 'bin'
$dProfil = Join-Path $Racine 'profil'
$dWidevineCible = Join-Path $dBin 'WidevineCdm'
$profilDrmChrome = Join-Path $Racine 'profil-drm-chrome'
$profilDrmEdge = Join-Path $Racine 'profil-drm-edge'
$est64 = [System.Environment]::Is64BitOperatingSystem
$sousCheminDll = if ($est64) { '_platform_specific\win_x64\widevinecdm.dll' } else { '_platform_specific\win_x86\widevinecdm.dll' }
$sousCheminSig = $sousCheminDll + '.sig'

function Convertir-Version([string]$txt) {
    if (-not $txt) { return [version]'0.0.0.0' }
    $net = ($txt.Trim() -replace '[^0-9.].*$', '')
    $parts = @($net -split '\.' | Where-Object { $_ -match '^\d+$' })
    while ($parts.Count -lt 4) { $parts += '0' }
    if ($parts.Count -gt 4) { $parts = $parts[0..3] }
    try {
        return [version]($parts -join '.')
    } catch {
        return [version]'0.0.0.0'
    }
}

function Lire-ManifestWidevine([string]$dossier) {
    $man = Join-Path $dossier 'manifest.json'
    $dll = Join-Path $dossier $sousCheminDll
    $sig = Join-Path $dossier $sousCheminSig
    if (-not (Test-Path $man) -or -not (Test-Path $dll)) { return $null }
    try {
        $obj = Get-Content -Path $man -Raw -Encoding UTF8 | ConvertFrom-Json
        $verTxt = if ($obj.version) { [string]$obj.version } else { '0.0.0.0' }
        return [PSCustomObject]@{
            Dossier   = $dossier
            Version   = $verTxt
            VerObj    = Convertir-Version $verTxt
            DllPath   = $dll
            HasDll    = $true
            HasSig    = (Test-Path $sig)
            Codecs    = [string]($obj.'x-cdm-codecs')
        }
    } catch {
        return $null
    }
}

function Detecter-NavigateurMoteur([string]$nom, [string[]]$candidatsExe, [string]$nomDllSig, [string]$nomExeSig) {
    $exeTrouve = $null
    foreach ($c in $candidatsExe) {
        if ($c -and (Test-Path $c)) {
            $exeTrouve = $c
            break
        }
    }
    if (-not $exeTrouve) {
        return [ordered]@{
            present          = $false
            chemin           = ''
            version          = ''
            vmp_ok           = $false
            widevine_version = ''
            widevine_chemin  = ''
        }
    }

    $appDir = Split-Path -Parent $exeTrouve
    $verInfo = (Get-Item $exeTrouve).VersionInfo
    $verStr = if ($verInfo.ProductVersion) { [string]$verInfo.ProductVersion } else { [string]$verInfo.FileVersion }

    # Vérification attestation VMP (.sig) dans le dossier de version le plus récent ou à côté de l'exécutable
    $vmpOk = $false
    if (Test-Path (Join-Path $appDir $nomExeSig)) {
        $vmpOk = $true
    } else {
        $sousDossiersVer = @(Get-ChildItem -Path $appDir -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match '^\d+\.\d+' } |
            Sort-Object { Convertir-Version $_.Name } -Descending)
        foreach ($sd in $sousDossiersVer) {
            if ((Test-Path (Join-Path $sd.FullName $nomDllSig)) -or (Test-Path (Join-Path $sd.FullName $nomExeSig))) {
                $vmpOk = $true
                break
            }
        }
    }

    # Plus récent WidevineCdm associé à ce moteur
    $wvMeilleur = $null
    $motifsWv = if ($nom -eq 'chrome') {
        @(
            "$appDir\*\WidevineCdm",
            "$env:LOCALAPPDATA\Google\Chrome\User Data\WidevineCdm\*",
            (Join-Path $profilDrmChrome 'WidevineCdm\*')
        )
    } else {
        @(
            "$appDir\*\WidevineCdm",
            "$env:LOCALAPPDATA\Microsoft\Edge\User Data\WidevineCdm\*",
            (Join-Path $profilDrmEdge 'WidevineCdm\*')
        )
    }

    foreach ($pat in $motifsWv) {
        $dirs = @(Get-ChildItem -Path $pat -Directory -ErrorAction SilentlyContinue)
        foreach ($d in $dirs) {
            $info = Lire-ManifestWidevine $d.FullName
            if ($info) {
                if (-not $wvMeilleur -or ($info.VerObj -gt $wvMeilleur.VerObj)) {
                    $wvMeilleur = $info
                }
            }
        }
    }

    return [ordered]@{
        present          = $true
        chemin           = $exeTrouve
        version          = $verStr
        vmp_ok           = $vmpOk
        widevine_version = if ($wvMeilleur) { $wvMeilleur.Version } else { '' }
        widevine_chemin  = if ($wvMeilleur) { $wvMeilleur.Dossier } else { '' }
    }
}

# 1. Détection Chrome & Edge
$chromeInfos = Detecter-NavigateurMoteur 'chrome' @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) 'chrome.dll.sig' 'chrome.exe.sig'

$edgeInfos = Detecter-NavigateurMoteur 'edge' @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
) 'msedge.dll.sig' 'msedge.exe.sig'

# 2. Détection GPU & Extensions Codecs Windows
$gpus = @()
try {
    $tousGpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -and ($_.Name -notmatch 'Basic Display|Indirect|Meta Virtual|Virtual Desktop') })
    if ($tousGpus.Count -eq 0) {
        $tousGpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -and ($_.Name -notmatch 'Basic Display|Indirect') })
    }
    $gpus = @($tousGpus | ForEach-Object { [ordered]@{ nom = [string]$_.Name; statut = [string]$_.Status } })
} catch { }

$extCodecs = [ordered]@{
    hevc     = [ordered]@{ installe = $false; version = '' }
    vp9      = [ordered]@{ installe = $false; version = '' }
    av1      = [ordered]@{ installe = $false; version = '' }
    webmedia = [ordered]@{ installe = $false; version = '' }
}
$correspPkg = @{
    'Microsoft.HEVCVideoExtension' = 'hevc'
    'Microsoft.VP9VideoExtensions' = 'vp9'
    'Microsoft.AV1VideoExtension'  = 'av1'
    'Microsoft.WebMediaExtensions' = 'webmedia'
}
try {
    $pkgs = @(Get-AppxPackage -ErrorAction SilentlyContinue | Where-Object { $correspPkg.ContainsKey($_.Name) })
    foreach ($p in $pkgs) {
        $cle = $correspPkg[$p.Name]
        $extCodecs[$cle] = [ordered]@{ installe = $true; version = [string]$p.Version }
    }
} catch { }

# 3. Sélection de la meilleure source WidevineCdm (Chrome prioritaire à version égale)
$candidatsWv = @()
$tableSourcesWv = @(
    @{ Label = 'Google Chrome (User Data)'; Pattern = "$env:LOCALAPPDATA\Google\Chrome\User Data\WidevineCdm\*"; Priorite = 4 },
    @{ Label = 'Profil DRM Chrome';         Pattern = (Join-Path $profilDrmChrome 'WidevineCdm\*');               Priorite = 3 },
    @{ Label = 'Google Chrome (App)';       Pattern = "$env:ProgramFiles\Google\Chrome\Application\*\WidevineCdm"; Priorite = 2 },
    @{ Label = 'Google Chrome x86 (App)';   Pattern = "${env:ProgramFiles(x86)}\Google\Chrome\Application\*\WidevineCdm"; Priorite = 2 },
    @{ Label = 'Google Chrome Local (App)'; Pattern = "$env:LOCALAPPDATA\Google\Chrome\Application\*\WidevineCdm"; Priorite = 2 },
    @{ Label = 'Microsoft Edge (User Data)'; Pattern = "$env:LOCALAPPDATA\Microsoft\Edge\User Data\WidevineCdm\*"; Priorite = 1 },
    @{ Label = 'Profil DRM Edge';           Pattern = (Join-Path $profilDrmEdge 'WidevineCdm\*');                 Priorite = 1 },
    @{ Label = 'Microsoft Edge x86 (App)';  Pattern = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\*\WidevineCdm"; Priorite = 1 },
    @{ Label = 'Microsoft Edge (App)';      Pattern = "$env:ProgramFiles\Microsoft\Edge\Application\*\WidevineCdm"; Priorite = 1 }
)

foreach ($src in $tableSourcesWv) {
    $dirs = @(Get-ChildItem -Path $src.Pattern -Directory -ErrorAction SilentlyContinue)
    foreach ($d in $dirs) {
        $info = Lire-ManifestWidevine $d.FullName
        if ($info) {
            $candidatsWv += [PSCustomObject]@{
                Label    = $src.Label
                Priorite = $src.Priorite
                Info     = $info
            }
        }
    }
}

$meilleurSrc = $null
if ($candidatsWv.Count -gt 0) {
    $meilleurSrc = $candidatsWv |
        Sort-Object -Property @{ Expression = { $_.Info.VerObj }; Descending = $true },
                              @{ Expression = { $_.Priorite }; Descending = $true } |
        Select-Object -First 1
}

$wvLocalAvant = Lire-ManifestWidevine $dWidevineCible
$majEffectuee = $false
$majMessage = ''

if ($Action -in @('MajWidevine', 'Tout')) {
    if (-not (Test-Path $profilDrmChrome)) { New-Item -ItemType Directory -Path $profilDrmChrome -Force | Out-Null }
    if (-not (Test-Path $profilDrmEdge))   { New-Item -ItemType Directory -Path $profilDrmEdge -Force | Out-Null }

    if ($meilleurSrc) {
        $verSrc = $meilleurSrc.Info
        $doitCopierBin = $false
        if (-not $wvLocalAvant) {
            $doitCopierBin = $true
        } elseif ($verSrc.VerObj -gt $wvLocalAvant.VerObj) {
            $doitCopierBin = $true
        } else {
            try {
                $h1 = (Get-FileHash -Path $verSrc.DllPath -Algorithm SHA256).Hash
                $h2 = (Get-FileHash -Path $wvLocalAvant.DllPath -Algorithm SHA256).Hash
                if (($verSrc.Version -eq $wvLocalAvant.Version) -and ($h1 -ne $h2)) {
                    $doitCopierBin = $true
                }
            } catch { }
        }

        if ($doitCopierBin) {
            if (Test-Path $dWidevineCible) {
                $horo = Get-Date -Format 'yyyyMMdd-HHmmss'
                $bakNouveau = Join-Path $dBin ("WidevineCdm.bak.$horo")
                try {
                    Copy-Item -Path $dWidevineCible -Destination $bakNouveau -Recurse -Force
                    # Ne conserver que la dernière sauvegarde WidevineCdm.bak.* pour éviter l'encombrement de bin\
                    $anciennesBaks = @(Get-ChildItem -Path $dBin -Directory -Filter 'WidevineCdm.bak.*' -ErrorAction SilentlyContinue |
                        Sort-Object LastWriteTime -Descending | Select-Object -Skip 1)
                    foreach ($ab in $anciennesBaks) {
                        Remove-Item -Path $ab.FullName -Recurse -Force -ErrorAction SilentlyContinue
                    }
                } catch { }
            } else {
                New-Item -ItemType Directory -Path $dWidevineCible -Force | Out-Null
            }

            try {
                Copy-Item -Path (Join-Path $verSrc.Dossier '*') -Destination $dWidevineCible -Recurse -Force
                $majEffectuee = $true
                $majMessage = "WidevineCdm mis à jour vers $($verSrc.Version) depuis $($meilleurSrc.Label)."
            } catch {
                $majMessage = "WidevineCdm verrouillé dans bin\ (navigateur principal actif) ; synchronisation du profil effectuée ($($verSrc.Version))."
            }
        } else {
            $majMessage = "WidevineCdm déjà à jour ($($wvLocalAvant.Version))."
        }

        # Synchronisation systématique vers profil\WidevineCdm\<version>
        $dProfilWvVer = Join-Path $dProfil ("WidevineCdm\$($verSrc.Version)")
        $dllProfilWv = Join-Path $dProfilWvVer $sousCheminDll
        $copieProfilNecessaire = -not (Test-Path $dllProfilWv)
        if (-not $copieProfilNecessaire) {
            try {
                $hp1 = (Get-FileHash -Path $verSrc.DllPath -Algorithm SHA256).Hash
                $hp2 = (Get-FileHash -Path $dllProfilWv -Algorithm SHA256).Hash
                if ($hp1 -ne $hp2) { $copieProfilNecessaire = $true }
            } catch { $copieProfilNecessaire = $true }
        }
        if ($copieProfilNecessaire) {
            try {
                New-Item -ItemType Directory -Path $dProfilWvVer -Force | Out-Null
                Copy-Item -Path (Join-Path $verSrc.Dossier '*') -Destination $dProfilWvVer -Recurse -Force
                if (-not $majEffectuee) { $majEffectuee = $true }
            } catch { }
        }
    } else {
        $majMessage = 'Aucune source WidevineCdm trouvée sur le poste.'
    }
}

# 4. Diagnostic et réparation du routage audio DRM Windows (Chrome / Edge)
function Obtenir-NomEndpointRender([string]$fullId) {
    if (-not $fullId) { return '' }
    $m = [regex]::Match($fullId, '\{[0-9a-fA-F-]+\}(?!.*\{[0-9a-fA-F-]+\})')
    $guid = if ($m.Success) { $m.Value } else { '' }
    if (-not $guid) { return $fullId }
    $pKey = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Render\$guid\Properties"
    if (Test-Path $pKey) {
        try {
            $props = Get-ItemProperty $pKey -ErrorAction SilentlyContinue
            $desc = $props.'{a45c254e-df1c-4efd-8020-67d146a850e0},2'
            $iface = $props.'{b3f8fa53-0004-438e-9003-51a46e139bfc},6'
            if ($desc -and $iface) { return "$desc ($iface)" }
            if ($desc) { return [string]$desc }
            if ($iface) { return [string]$iface }
        } catch { }
    }
    return $guid
}

function Diagnostiquer-Et-ReparerAudio([bool]$Reparer) {
    $defId = ''
    $defNom = ''
    try {
        if (-not ('NavAudioDiag.Helper' -as [type])) {
            Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
namespace NavAudioDiag {
  [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"), ComImport] class MMDeviceEnumerator {}
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection ppDevices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
  }
  [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceCollection {
    int GetCount(out int pcDevices);
    int Item(int nDevice, out IMMDevice ppDevice);
  }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    int OpenPropertyStore(int stgmAccess, out IntPtr ppProperties);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
  }
  [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionManager2 {
    int GetAudioSessionControl(IntPtr g, int f, out IntPtr c);
    int GetSimpleAudioVolume(IntPtr g, int f, out IntPtr v);
    int GetSessionEnumerator(out IAudioSessionEnumerator ppSessionList);
  }
  [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionEnumerator {
    int GetCount(out int SessionCount);
    int GetSession(int SessionCount, out IAudioSessionControl2 Session);
  }
  [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionControl2 {
    int GetState(out int pRetVal);
    int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int SetDisplayName(string v, Guid c);
    int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int SetIconPath(string v, Guid c);
    int GetGroupingParam(out Guid pRetVal);
    int SetGroupingParam(Guid o, Guid c);
    int RegisterAudioSessionNotification(IntPtr n);
    int UnregisterAudioSessionNotification(IntPtr n);
    int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetProcessId(out uint pRetVal);
  }
  [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface ISimpleAudioVolume {
    int SetMasterVolume(float fLevel, Guid EventContext);
    int GetMasterVolume(out float pfLevel);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid EventContext);
    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
  }
  public static class Helper {
    public static string GetDefaultRenderId() {
      var en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice dev;
      if (en.GetDefaultAudioEndpoint(0, 1, out dev) != 0 || dev == null) return "";
      string id; dev.GetId(out id);
      return id ?? "";
    }
    public static int UnmuteDrmBrowsers() {
      int fixedCount = 0;
      var en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDeviceCollection col;
      if (en.EnumAudioEndpoints(0, 1, out col) != 0 || col == null) return 0;
      int n; col.GetCount(out n);
      Guid iidMgr = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
      for (int i = 0; i < n; i++) {
        IMMDevice dev; col.Item(i, out dev);
        object obj; if (dev.Activate(ref iidMgr, 23, IntPtr.Zero, out obj) != 0 || obj == null) continue;
        var mgr = (IAudioSessionManager2)obj;
        IAudioSessionEnumerator se; if (mgr.GetSessionEnumerator(out se) != 0 || se == null) continue;
        int sc; se.GetCount(out sc);
        for (int j = 0; j < sc; j++) {
          IAudioSessionControl2 c2; se.GetSession(j, out c2);
          uint pid; c2.GetProcessId(out pid);
          if (pid == 0) continue;
          string pname = "";
          try { pname = Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch {}
          if (pname != "chrome" && pname != "msedge") continue;
          var sav = c2 as ISimpleAudioVolume;
          if (sav == null) continue;
          bool muted = false; float vol = 1.0f;
          sav.GetMute(out muted);
          sav.GetMasterVolume(out vol);
          if (muted) { sav.SetMute(false, Guid.Empty); fixedCount++; }
          if (vol < 0.05f) { sav.SetMasterVolume(1.0f, Guid.Empty); fixedCount++; }
        }
      }
      return fixedCount;
    }
  }
}
"@
        }
        $defId = [NavAudioDiag.Helper]::GetDefaultRenderId()
        $defNom = Obtenir-NomEndpointRender $defId
    } catch { }

    $defGuid = ''
    $mg = [regex]::Match($defId, '\{[0-9a-fA-F-]+\}(?!.*\{[0-9a-fA-F-]+\})')
    if ($mg.Success) { $defGuid = $mg.Value.ToLowerInvariant() }

    $vmActif = @(Get-Process -Name '*voicemeeter*' -ErrorAction SilentlyContinue).Count -gt 0
    $chromeRoutage = ''
    $edgeRoutage = ''
    $anomalie = $false
    $repare = $false
    $details = @()

    $mmKey = 'HKCU:\Software\Microsoft\Multimedia\Audio\DefaultEndpoint'
    if (Test-Path $mmKey) {
        $entrees = @(Get-ChildItem -Path $mmKey -ErrorAction SilentlyContinue)
        foreach ($ent in $entrees) {
            $props = Get-ItemProperty -Path $ent.PSPath -ErrorAction SilentlyContinue
            $appPath = [string]$props.'(default)'
            if (-not $appPath) { continue }
            $estChrome = ($appPath -match '\\Google\\Chrome\\Application\\chrome\.exe$')
            $estEdge   = ($appPath -match '\\Microsoft\\Edge\\Application\\msedge\.exe$')
            if (-not ($estChrome -or $estEdge)) { continue }

            $r0 = [string]$props.'000_000'
            $r1 = [string]$props.'001_000'
            $cible = if ($r1) { $r1 } else { $r0 }
            if ($cible) {
                $nomCible = Obtenir-NomEndpointRender $cible
                if ($estChrome) { $chromeRoutage = $nomCible }
                if ($estEdge)   { $edgeRoutage = $nomCible }

                $mc = [regex]::Match($cible, '\{[0-9a-fA-F-]+\}(?!.*\{[0-9a-fA-F-]+\})')
                $guidCible = if ($mc.Success) { $mc.Value.ToLowerInvariant() } else { '' }
                $estVoicemeeter = ($nomCible -match 'VoiceMeeter')
                $mauvais = ($defGuid -and $guidCible -and ($guidCible -ne $defGuid)) -or ($estVoicemeeter -and -not $vmActif)
                if ($mauvais) {
                    $anomalie = $true
                    $qui = if ($estEdge) { 'Edge' } else { 'Chrome' }
                    $details += "$qui routé vers '$nomCible' au lieu de '$defNom'"
                }
            }

            if ($Reparer) {
                foreach ($valNom in @('000_000', '001_000', '000_000_p', '001_000_p')) {
                    if ($null -ne $props.$valNom) {
                        Remove-ItemProperty -Path $ent.PSPath -Name $valNom -ErrorAction SilentlyContinue
                        $repare = $true
                    }
                }
                if ($estChrome) { $chromeRoutage = '' }
                if ($estEdge)   { $edgeRoutage = '' }
                $restantes = @((Get-Item -Path $ent.PSPath -ErrorAction SilentlyContinue).Property | Where-Object { $_ -and $_ -ne '(default)' })
                if ($restantes.Count -eq 0) {
                    Remove-Item -Path $ent.PSPath -Force -ErrorAction SilentlyContinue
                    $repare = $true
                }
            }
        }
    }

    if ($Reparer) {
        try {
            $nbSess = [NavAudioDiag.Helper]::UnmuteDrmBrowsers()
            if ($nbSess -gt 0) {
                $repare = $true
                $details += "$nbSess session(s) WASAPI réactivée(s)"
            }
        } catch { }
        if ($repare) { $anomalie = $false }
    }

    $msgAudio = if ($repare) {
        "Routage audio réinitialisé sur la sortie Windows : $defNom"
    } elseif ($anomalie) {
        $details -join ' ; '
    } else {
        "Sortie audio Windows active : $defNom"
    }

    return [ordered]@{
        defaut_id         = $defId
        defaut_nom        = $defNom
        voicemeeter_actif = $vmActif
        chrome_routage    = $chromeRoutage
        edge_routage      = $edgeRoutage
        anomalie_detectee = $anomalie
        repare            = $repare
        detail            = $msgAudio
    }
}

$doitReparerAudio = ($Action -in @('MajWidevine', 'ReparerAudio', 'Tout'))
$audioInfos = Diagnostiquer-Et-ReparerAudio $doitReparerAudio
if ($Action -eq 'ReparerAudio' -and -not $majMessage) {
    $majMessage = $audioInfos.detail
}

$wvLocalApres = Lire-ManifestWidevine $dWidevineCible
$resultat = [ordered]@{
    ok                        = $true
    date                      = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
    action                    = $Action
    chrome                    = $chromeInfos
    edge                      = $edgeInfos
    widevine_local            = [ordered]@{
        version        = if ($wvLocalApres) { $wvLocalApres.Version } else { '' }
        dll_ok         = if ($wvLocalApres) { [bool]$wvLocalApres.HasDll } else { $false }
        sig_ok         = if ($wvLocalApres) { [bool]$wvLocalApres.HasSig } else { $false }
        maj_effectuee  = $majEffectuee
        source         = if ($meilleurSrc) { "$($meilleurSrc.Label) ($($meilleurSrc.Info.Version))" } else { '' }
        message        = $majMessage
    }
    audio_windows             = $audioInfos
    gpu                       = $gpus
    extensions_codecs_windows = $extCodecs
    profils_drm               = [ordered]@{
        chrome = $profilDrmChrome
        edge   = $profilDrmEdge
    }
}

if ($Json) {
    $jsonOut = $resultat | ConvertTo-Json -Depth 8 -Compress
    Write-Output $jsonOut
} else {
    Write-Host '======================================================================' -ForegroundColor Cyan
    Write-Host '  INTÉGRATION NETFLIX DRM (CHROME / EDGE 4K) — NAVIGATEUR MAISON' -ForegroundColor Cyan
    Write-Host '======================================================================' -ForegroundColor Cyan
    Write-Host ("  Google Chrome : {0} (v{1} | VMP={2} | Widevine={3})" -f $(if ($chromeInfos.present) { 'OK' } else { 'Absent' }), $chromeInfos.version, $chromeInfos.vmp_ok, $chromeInfos.widevine_version) -ForegroundColor Green
    Write-Host ("  Microsoft Edge: {0} (v{1} | VMP={2} | Widevine={3})" -f $(if ($edgeInfos.present) { 'OK' } else { 'Absent' }), $edgeInfos.version, $edgeInfos.vmp_ok, $edgeInfos.widevine_version) -ForegroundColor Green
    Write-Host ("  Widevine local: {0} (DLL={1} | SIG={2}) — {3}" -f $resultat.widevine_local.version, $resultat.widevine_local.dll_ok, $resultat.widevine_local.sig_ok, $majMessage)
    Write-Host ("  Audio Windows : {0} (anomalie={1} | réparé={2})" -f $audioInfos.detail, $audioInfos.anomalie_detectee, $audioInfos.repare)
    if ($gpus.Count -gt 0) {
        Write-Host ("  GPU principal : {0} ({1})" -f $gpus[0].nom, $gpus[0].statut)
    }
    Write-Host ("  Codecs Windows: HEVC={0} | VP9={1} | AV1={2} | WebMedia={3}" -f $extCodecs.hevc.installe, $extCodecs.vp9.installe, $extCodecs.av1.installe, $extCodecs.webmedia.installe)
}
exit 0
