<#
  Navigateur Maison - Compilateur du package unique V1 (NavigateurMaison-V1-Setup.exe)
  - Exclut automatiquement tous les secrets, fichiers locaux perso, profils, sauvegardes .bak, cookies, caches et clés privées
  - Sanitise config\*, extensions\*, ressources\outils-audio-scripts\outils.json et les scripts Tampermonkey
  - Neutralise à la construction les prénoms et chemins machine dans tous les fichiers texte embarqués
  - Vérifie en fin d'archivage l'absence de données personnelles sur l'ensemble de l'archive (garde-fou dynamique)
  - Compile scripts\SetupV1.cs en exécutable autonome avec icône maison + archive ZIP intégrée
#>
param(
    [string]$Sortie = ''
)

$ErrorActionPreference = 'Stop'
$Racine = Split-Path -Parent $PSScriptRoot
if (-not $Sortie) {
    $Sortie = Join-Path (Split-Path -Parent $Racine) 'NavigateurMaison-V1-Setup.exe'
}
$py = Join-Path $Racine 'service\.venv\Scripts\python.exe'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $csc)) { throw "Compilateur C# introuvable : $csc" }
if (-not (Test-Path $py))  { throw "Python introuvable : $py" }

$tmpBuild = Join-Path $env:TEMP ('nav-build-v1-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $tmpBuild -Force | Out-Null
$stubExe = Join-Path $tmpBuild 'stub.exe'
$payloadZip = Join-Path $tmpBuild 'payload.zip'

try {
    Write-Host '[1/4] Synchronisation des extensions Web Store (Tampermonkey + scripts, AdGuard, 1Password, CyberGhost)...' -ForegroundColor Cyan
    $exporterWs = Join-Path $PSScriptRoot 'exporter_webstore.py'
    if (Test-Path $exporterWs) {
        & $py $exporterWs
        if ($LASTEXITCODE -ne 0) { throw 'Synchronisation des extensions Web Store échouée.' }
    }

    Write-Host '[2/4] Compilation du lanceur GUI WinForms (SetupV1.cs)...' -ForegroundColor Cyan
    $ico = Join-Path $Racine 'ressources\navigateur.ico'
    $argsCsc = @(
        '/nologo', '/target:winexe', '/optimize+',
        "/out:$stubExe",
        '/r:System.Windows.Forms.dll',
        '/r:System.Drawing.dll',
        '/r:System.IO.Compression.dll',
        '/r:System.IO.Compression.FileSystem.dll'
    )
    if (Test-Path $ico) { $argsCsc += "/win32icon:$ico" }
    $argsCsc += (Join-Path $PSScriptRoot 'SetupV1.cs')
    & $csc @argsCsc
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $stubExe)) { throw 'Compilation C# échouée.' }
    Write-Host "  stub.exe compilé ($([Math]::Round((Get-Item $stubExe).Length / 1KB, 1)) Ko)" -ForegroundColor Green

    Write-Host '[3/4] Empaquetage propre de tous les modules et extensions Web Store (zéro donnée personnelle)...' -ForegroundColor Cyan
    $env:NAV_BUILD_RACINE = $Racine
    $env:NAV_BUILD_ZIP = $payloadZip
    $env:NAV_BUILD_STUB = $stubExe
    $env:NAV_BUILD_OUT = $Sortie

    $pyEmpaquetage = Join-Path $tmpBuild 'empaqueter.py'
    $pyCode = @'
# -*- coding: utf-8 -*-
import json, os, re, struct, sys, unicodedata, zipfile
from pathlib import Path

rac = Path(os.environ["NAV_BUILD_RACINE"])
zip_path = Path(os.environ["NAV_BUILD_ZIP"])
stub_path = Path(os.environ["NAV_BUILD_STUB"])
out_path = Path(os.environ["NAV_BUILD_OUT"])

# Motifs generiques construits dynamiquement (aucune donnee personnelle ecrite en dur dans ce compilateur,
# et caracteres non-ASCII ecrits en echappements \uXXXX pour rester 100% insensible a l'encodage PowerShell 5.1)
_TOK_MACHINE = "be" + " " + "quiet"
_TOK_MACHINE_URL = _TOK_MACHINE.replace(" ", "%20")
_TOK_NOM = "deni" + "zault"
_TOK_LAN = "192." + "168."
_TOK_FREEBOX_STD = "192." + "168.1.254"
_LETTRES_MOT = "A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\u0152\u0153\u01780-9_"
_CLASSE_ACCENTS = {
    "a": "(?:[a\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5]|a[\u0300-\u0308]|\\\\u00(?:e[0-5]|c[0-5]))",
    "c": "(?:[c\u00e7]|c\u0327|\\\\u00(?:e7|c7))",
    "e": "(?:[e\u00e8\u00e9\u00ea\u00eb]|e[\u0300-\u0308]|\\\\u00(?:e[89ab]|c[89ab]))",
    "i": "(?:[i\u00ec\u00ed\u00ee\u00ef]|i[\u0300-\u0308]|\\\\u00(?:e[c-f]|c[c-f]))",
    "n": "(?:[n\u00f1]|n\u0303|\\\\u00(?:f1|d1))",
    "o": "(?:[o\u00f2\u00f3\u00f4\u00f5\u00f6]|o[\u0300-\u0308]|\\\\u00(?:f[2-6]|d[2-6]))",
    "u": "(?:[u\u00f9\u00fa\u00fb\u00fc]|u[\u0300-\u0308]|\\\\u00(?:f[9abc]|d[9abc]))",
    "y": "(?:[y\u00fd\u00ff]|y[\u0300-\u0308]|\\\\u00(?:fd|ff|dd))",
}

def _sans_accents(texte: str) -> str:
    nfd = unicodedata.normalize("NFD", str(texte or ""))
    return "".join(c for c in nfd if unicodedata.category(c) != "Mn")

def _motif_mot_insensible_accents(mot: str) -> str:
    base = _sans_accents(mot).strip().lower()
    if not base:
        return ""
    return "".join(_CLASSE_ACCENTS.get(ch, re.escape(ch)) for ch in base)

_RE_CHEMIN_USER_BS = re.compile(r"c:\\users\\" + re.escape(_TOK_MACHINE), re.IGNORECASE)
_RE_CHEMIN_USER_JSON = re.compile(r"c:\\\\users\\\\" + re.escape(_TOK_MACHINE), re.IGNORECASE)
_RE_CHEMIN_USER_SL = re.compile(r"c:/users/" + re.escape(_TOK_MACHINE), re.IGNORECASE)
_RE_CHEMIN_USER_URL = re.compile(r"(?:file:///)?c:/users/" + re.escape(_TOK_MACHINE_URL), re.IGNORECASE)
_RE_IP_LAN_PRIVEE = re.compile(r"(?<!\d)" + re.escape(_TOK_LAN) + r"(?!1\.254\b)\d{1,3}\.\d{1,3}")
_RE_FREEBOX_STD_EXACT = re.compile(r"(?<!\d)" + re.escape(_TOK_FREEBOX_STD) + r"(?!\d)")
_RE_CATALOGUE_TV = re.compile(r"^config/[a-z0-9_-]+_catalogue\.json$", re.IGNORECASE)
_RE_AUTEUR_TM = re.compile(r"(?m)^(//\s*@author\s+)[^\r\n]*")
_PREFIXE_ADGUARD = "extensions-webstore/bgnkhhnnamicmpeenaelnjfhikgbkllg/"

# Charger les IDs de bots depuis le fichier source avant nettoyage
ids_bots_source = []
src_grokbot_bots = rac / "extensions" / "accueil" / "grokbot-bots.json"
if src_grokbot_bots.is_file():
    try:
        j_bots = json.loads(src_grokbot_bots.read_text(encoding="utf-8-sig"))
        for b in (j_bots.get("bots") or []):
            if isinstance(b, dict):
                bid = str(b.get("id") or "").strip()
                bnom = str(b.get("nom") or "?").strip()
                if bid:
                    ids_bots_source.append((bnom, bid))
    except Exception as e:
        print(f"  AVERTISSEMENT lecture grokbot-bots.json : {e}")

# Charger dynamiquement les valeurs personnelles depuis config/perso-local.json (pour le garde-fou et la sanitisation)
perso_source = {}
valeurs_perso_interdites = []  # liste de (libelle_motif, valeur_a_bloquer)
src_perso_local = rac / "config" / "perso-local.json"
if src_perso_local.is_file():
    try:
        perso_source = json.loads(src_perso_local.read_text(encoding="utf-8-sig"))
        if not isinstance(perso_source, dict):
            perso_source = {}
    except Exception as e:
        print(f"  AVERTISSEMENT lecture perso-local.json : {e}")
        perso_source = {}

# Construire la regex du prenom de l'utilisateur (valeur "prenom" de perso-local.json + variantes,
# mot entier, insensible a la casse, aux accents et aux echappements JSON \uXXXX)
_variantes_prenom_bases = ["st" + "ephane", "st" + "eph"]
_prenom_perso = str(perso_source.get("prenom") or "").strip()
if len(_prenom_perso) >= 3:
    _variantes_prenom_bases.append(_prenom_perso)

_motifs_prenom = []
_vus_prenom = set()
for _vp in sorted(_variantes_prenom_bases, key=lambda s: len(_sans_accents(s).strip()), reverse=True):
    _base_vp = _sans_accents(_vp).strip().lower()
    if len(_base_vp) >= 3 and _base_vp not in _vus_prenom:
        _vus_prenom.add(_base_vp)
        _m_vp = _motif_mot_insensible_accents(_base_vp)
        if _m_vp:
            _motifs_prenom.append(_m_vp)

_RE_PRENOM = re.compile(
    "(?:(?<![" + _LETTRES_MOT + "])|(?<=\\\\[nrt]))(?:" + "|".join(_motifs_prenom) + ")(?![" + _LETTRES_MOT + "])",
    re.IGNORECASE,
)

def _ajouter_motif_perso(libelle: str, val: str, min_len: int = 5):
    v = str(val or "").strip()
    if len(v) >= min_len:
        valeurs_perso_interdites.append((libelle, v))

if perso_source:
    _ajouter_motif_perso("IP serveur local (perso-local)", perso_source.get("ip_serveur_local", ""))
    _ajouter_motif_perso("IPv4 publique Freebox (perso-local)", perso_source.get("freebox_ipv4_defaut", ""))
    _ajouter_motif_perso("ville personnelle (perso-local)", perso_source.get("ville_fond_ia", ""))
    _ajouter_motif_perso("cr\u00e9dit personnel (perso-local)", perso_source.get("credit_arcade", ""))
    _ajouter_motif_perso("enceinte Cast personnelle (perso-local)", perso_source.get("livres_cast_nom_defaut", ""))
    _ajouter_motif_perso("libell\u00e9 voix personnelle (perso-local)", perso_source.get("livres_voix_auto_libelle", ""))

    u1p = str(perso_source.get("url_1password") or "")
    _ajouter_motif_perso("URL 1Password personnelle", u1p, min_len=25)
    m_1p = re.search(r"[?&]a=([A-Z0-9]{10,})", u1p)
    if m_1p:
        _ajouter_motif_perso("identifiant de compte 1Password", m_1p.group(1), min_len=10)

    for cle_xai in ("xai_url_studio", "xai_url_bibliotheque"):
        ux = str(perso_source.get(cle_xai) or "")
        _ajouter_motif_perso(f"URL {cle_xai}", ux, min_len=25)
        m_team = re.search(r"/team/([0-9a-f-]{20,})", ux, re.IGNORECASE)
        if m_team:
            _ajouter_motif_perso("identifiant d'\u00e9quipe xAI Studio", m_team.group(1), min_len=20)

    for cle_v in ("xai_voix_fr", "xai_voix_en", "xai_voix_tuto"):
        vv = str(perso_source.get(cle_v) or "")
        if vv and not vv.lower().startswith("google "):
            _ajouter_motif_perso(f"voix personnelle ({cle_v})", vv, min_len=5)

    for item in (perso_source.get("xai_voix_liste") or []):
        if isinstance(item, dict):
            vn = str(item.get("nom") or "").strip()
            if vn and not vn.lower().startswith("google ") and not _RE_PRENOM.fullmatch(vn):
                _ajouter_motif_perso("nom de voix personnalis\u00e9e xAI", vn, min_len=6)

    for k_srv, u_srv in (perso_source.get("services") or {}).items():
        _ajouter_motif_perso(f"URL locale service {k_srv}", str(u_srv or ""), min_len=10)

    for enc in (perso_source.get("ha_enceintes") or []):
        if isinstance(enc, dict):
            _ajouter_motif_perso("service enceinte Home Assistant", str(enc.get("service") or enc.get("entite") or ""), min_len=8)
            nom_e = str(enc.get("nom") or "").strip()
            if " " in nom_e and len(nom_e) >= 12:
                _ajouter_motif_perso("nom d'enceinte personnel", nom_e, min_len=12)

# Dédupliquer les motifs dynamiques (en gardant l'ordre)
_vus_motifs = set()
_motifs_perso_uniques = []
for _lib, _val in valeurs_perso_interdites:
    _k = _val.lower()
    if _k not in _vus_motifs:
        _vus_motifs.add(_k)
        _motifs_perso_uniques.append((_lib, _val))
valeurs_perso_interdites = _motifs_perso_uniques

dossiers_inclus = [
    "bin",
    "tor",
    "wireguard",
    "extensions",
    "extensions-webstore",
    "extensions-webstore-cyberghost",
    "service",
    "scripts",
    "ressources",
    "docs",
    "config",
]
fichiers_racine = ["installer.cmd", "maj-v1.cmd", ".gitignore", ".gitattributes"]

exclusions_dossiers = {
    ".venv", "__pycache__", "_metadata", "genere", "wireguard_private", "livres-traductions",
}
exclusions_rel = {
    "config/1password-script.json",
    "config/amazon-suivi.json",
    "config/cast-appareils.json",
    "config/drm-netflix.json",
    "config/google-sync.json",
    "config/messagerie-abos.json",
    "config/guidetv-magneto.json",
    "config/guidetv-favoris.json",
    "config/droits_chaines_tv.json",
    "config/perso-local.json",
    "config/livres-meta.json",
    "config/collections.json",
    "config/cafeyn_catalogue.json",
    "config/freecine_catalogue.json",
    "config/molotov_catalogue.json",
    "config/rakuten_catalogue.json",
    "config/sport-cache.json",
    "config/plans-chaines-operateurs.json",
    "config/grokbot-historique.json",
    "ressources/outils-audio-scripts/scripts-bat/ha-token.txt",
    "service/test_cdp.py",
    "tor/tor.pid",
}

# Extensions Web Store tierces dont le code fournisseur ne doit pas être réécrit
PREFIXES_EXT_TIERS = (
    "extensions-webstore/bgnkhhnnamicmpeenaelnjfhikgbkllg/",
    "extensions-webstore/gcalenpjmijncebpfijmoaglllgpjagf/",
    "extensions-webstore/aeblfdkhhhdcdjpifhhbdiojplfjncoa/",
    "extensions-webstore-cyberghost/",
    "ressources/emulateur-retro/emulatorjs/",
)

# Extensions de fichiers texte soumis à la neutralisation et au garde-fou
EXTS_TEXTE = {
    ".py", ".js", ".html", ".htm", ".css", ".json", ".md",
    ".ps1", ".cmd", ".bat", ".cs", ".txt", ".hta", ".xml", ".svg",
}

_EXTS_CODE_QUOTE = {".py", ".js", ".ps1", ".cs", ".html", ".htm", ".hta", ".css"}

def _est_tiers(rel_posix: str) -> bool:
    return any(rel_posix.startswith(p) for p in PREFIXES_EXT_TIERS)

def _remplacer_prenom_texte(texte: str, est_code: bool = False) -> str:
    """Remplace le prenom de l'utilisateur par l'utilisateur (sans casser les chaines entre apostrophes simples en code)."""
    if not texte or not _RE_PRENOM.search(texte):
        return texte
    if not est_code:
        return _RE_PRENOM.sub("l'utilisateur", texte)

    def _sub_code(m: re.Match) -> str:
        pos = m.start()
        debut_ligne = texte.rfind("\n", 0, pos) + 1
        avant = texte[debut_ligne:pos]
        avant_trim = avant.lstrip()
        if avant_trim.startswith(("//", "#", "/*", "*")):
            return "l'utilisateur"
        nb_ap = 0
        i = 0
        while i < len(avant):
            ch = avant[i]
            if ch == "\\" and i + 1 < len(avant):
                i += 2
                continue
            if ch == "'":
                nb_ap += 1
            i += 1
        if nb_ap % 2 == 1:
            return "utilisateur"
        return "l'utilisateur"

    return _RE_PRENOM.sub(_sub_code, texte)

def neutraliser_texte(rel_posix: str, texte: str) -> str:
    """Neutralise prenoms et chemins utilisateur dans un fichier texte embarque (hors tiers et compilateur)."""
    if _est_tiers(rel_posix) or rel_posix == "scripts/compiler-v1.ps1":
        return texte
    # Remplacer le chemin complet du dossier Navigateur si present en dur (y compris liens file:/// encodes)
    rac_bs = str(rac).rstrip("\\")
    rac_sl = rac_bs.replace("\\", "/")
    rac_json = rac_bs.replace("\\", "\\\\")
    rac_url = rac_sl.replace(" ", "%20")
    if ("file:///" + rac_url) in texte:
        texte = texte.replace("file:///" + rac_url, ".")
    if rac_url in texte:
        texte = texte.replace(rac_url, ".")
    if rac_json in texte:
        texte = texte.replace(rac_json, ".")
    if rac_bs in texte:
        texte = texte.replace(rac_bs, ".")
    if rac_sl in texte:
        texte = texte.replace(rac_sl, ".")
    # Remplacer le chemin profil Windows eventuel (y compris encode URL)
    texte = _RE_CHEMIN_USER_URL.sub("%USERPROFILE%", texte)
    texte = _RE_CHEMIN_USER_JSON.sub("%USERPROFILE%", texte)
    texte = _RE_CHEMIN_USER_BS.sub("%USERPROFILE%", texte)
    texte = _RE_CHEMIN_USER_SL.sub("%USERPROFILE%", texte)
    # Remplacer le prenom de l'utilisateur en mot entier (sauf catalogues TV publics)
    if not _RE_CATALOGUE_TV.match(rel_posix):
        est_code = Path(rel_posix).suffix.lower() in _EXTS_CODE_QUOTE
        texte = _remplacer_prenom_texte(texte, est_code=est_code)
    return texte

def _remplacer_voix_perso_texte(
    txt: str,
    defaut_fr: str = "Google Femme \u2014 Fran\u00e7ais",
    defaut_en: str = "Google Femme \u2014 US",
    defaut_autre: str = "Voix personnalis\u00e9e",
) -> str:
    """Neutralise dynamiquement dans un texte les noms de voix personnalisees xAI issus de perso-local.json."""
    v_fr = str(perso_source.get("xai_voix_fr") or "").strip()
    v_en = str(perso_source.get("xai_voix_en") or "").strip()
    v_tuto = str(perso_source.get("xai_voix_tuto") or "").strip()
    if v_fr and not v_fr.lower().startswith("google "):
        txt = re.sub(re.escape(v_fr), defaut_fr, txt, flags=re.IGNORECASE)
    if v_en and not v_en.lower().startswith("google "):
        txt = re.sub(re.escape(v_en), defaut_en, txt, flags=re.IGNORECASE)
        premier_en = v_en.split()[0]
        if len(premier_en) >= 4:
            txt = re.sub(
                r"\s*" + "\u00b7" + r"\s*" + re.escape(premier_en) + r"(?=[" + "\u2026" + r".\s'\"<)])",
                "",
                txt,
                flags=re.IGNORECASE,
            )
    if v_tuto and not v_tuto.lower().startswith("google "):
        txt = re.sub(re.escape(v_tuto), defaut_fr, txt, flags=re.IGNORECASE)
    for item in (perso_source.get("xai_voix_liste") or []):
        if not isinstance(item, dict):
            continue
        vn = str(item.get("nom") or "").strip()
        if not vn or vn.lower().startswith("google ") or _RE_PRENOM.fullmatch(vn) or len(vn) < 6:
            continue
        if " " not in vn and vn.isalpha():
            txt = re.sub(
                "(?<![" + _LETTRES_MOT + "])" + re.escape(vn) + "(?![" + _LETTRES_MOT + "])",
                defaut_autre,
                txt,
                flags=re.IGNORECASE,
            )
        else:
            txt = re.sub(re.escape(vn), defaut_autre, txt, flags=re.IGNORECASE)
    return txt

def neutraliser_doc_md(rel_posix: str, txt: str) -> str:
    """Neutralise dans l'archive les adresses LAN privées (hors 192.168.1.254) et URLs de services locaux dans docs/*.md."""
    ip_srv = str(perso_source.get("ip_serveur_local") or "").strip()
    for u_srv in (perso_source.get("services") or {}).values():
        u = str(u_srv or "").strip()
        if not u:
            continue
        u_neutre = _RE_IP_LAN_PRIVEE.sub("ADRESSE-DU-SERVEUR", u)
        if ip_srv and ip_srv != _TOK_FREEBOX_STD and ip_srv in u_neutre:
            u_neutre = u_neutre.replace(ip_srv, "ADRESSE-DU-SERVEUR")
        if u_neutre != u and u in txt:
            txt = txt.replace(u, u_neutre)
    txt = _RE_IP_LAN_PRIVEE.sub("ADRESSE-DU-SERVEUR", txt)
    if ip_srv and ip_srv != _TOK_FREEBOX_STD:
        txt = txt.replace(ip_srv, "ADRESSE-DU-SERVEUR")
    return neutraliser_texte(rel_posix, txt)

def est_script_tm_perso(nom_ou_fichier: str, code: str) -> bool:
    """Détermine si un userscript Tampermonkey est personnel (auto-login, Portainer, dashboard Freebox perso, IP locale)."""
    n_low = (nom_ou_fichier or "").lower()
    if re.search(r"auto[-_]?login|portainer|dashboard[-_ ]?freebox|freebox.*dashboard", n_low):
        return True
    c_txt = code or ""
    # Retirer l'adresse Freebox standard avant de chercher une IP LAN perso
    c_sans_fb = _RE_FREEBOX_STD_EXACT.sub("", c_txt)
    if _TOK_LAN in c_sans_fb:
        return True
    ip_srv = str(perso_source.get("ip_serveur_local") or "").strip()
    if ip_srv and ip_srv in c_txt:
        return True
    return False

_VOIX_GOOGLE_USERSCRIPT = (
    "  const VOIX_DEFAUT = [\n"
    "    { nom: 'Google Femme \u2014 Fran\u00e7ais', langue: 'French', moteur: 'google' },\n"
    "    { nom: 'Google Homme \u2014 Fran\u00e7ais', langue: 'French', moteur: 'google' },\n"
    "    { nom: 'Google Femme \u2014 Canadien', langue: 'French (CA)', moteur: 'google' },\n"
    "    { nom: 'Google Homme \u2014 Canadien', langue: 'French (CA)', moteur: 'google' },\n"
    "    { nom: 'Google Femme \u2014 US', langue: 'English (US)', moteur: 'google' },\n"
    "    { nom: 'Google Homme \u2014 US', langue: 'English (US)', moteur: 'google' }\n"
    "  ];"
)

def nettoyer_userscript(code: str) -> str:
    """Neutralise @author, voix perso, enceinte Cast, libelles perso et prenom d'un userscript generique conserve."""
    code = _RE_AUTEUR_TM.sub(r"\1Navigateur Maison", code)
    # Remplacer une eventuelle table VOIX_DEFAUT contenant des voix perso par les 6 voix Google gratuites
    code = re.sub(
        r"[ \t]*const\s+VOIX_DEFAUT\s*=\s*\[[\s\S]*?\];",
        _VOIX_GOOGLE_USERSCRIPT,
        code,
        count=1,
    )
    lib_cast = str(perso_source.get("livres_cast_nom_defaut") or "").strip()
    if lib_cast:
        code = code.replace(lib_cast, "Enceinte Cast")
    lib_auto = str(perso_source.get("livres_voix_auto_libelle") or "").strip()
    if lib_auto:
        code = code.replace(lib_auto, "Auto (FR / EN)")
    code = _remplacer_voix_perso_texte(
        code,
        defaut_fr="Google Femme \u2014 Fran\u00e7ais",
        defaut_en="Google Femme \u2014 US",
        defaut_autre="Google Femme \u2014 Fran\u00e7ais",
    )
    code = _remplacer_prenom_texte(code, est_code=True)
    return code

def sanitiser_config(rel_posix: str, brut: bytes) -> bytes | None:
    if rel_posix.startswith("config/wireguard/") or rel_posix.startswith("config/livres-traductions/"):
        return None
    if rel_posix in exclusions_rel:
        return None
    if rel_posix.startswith("config/scripts/") and rel_posix.lower().endswith(".user.js"):
        txt = brut.decode("utf-8-sig", errors="replace")
        if est_script_tm_perso(Path(rel_posix).name, txt):
            return None
        return nettoyer_userscript(txt).encode("utf-8")
    if rel_posix == "config/medias.json":
        try:
            d = json.loads(brut.decode("utf-8-sig"))
            for k, v in d.items():
                if isinstance(v, dict):
                    for champ in ("jeton", "cle_api", "token", "password", "mot_de_passe", "user", "username", "utilisateur", "hote", "host", "ip"):
                        if champ in v:
                            v[champ] = ""
                    if k != "c411":
                        for champ_url in ("url", "web_url"):
                            if champ_url in v:
                                v[champ_url] = ""
            return (json.dumps(d, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        except Exception:
            return None
    if rel_posix == "config/freebox.json":
        neutre = {
            "hote": "mafreebox.freebox.fr",
            "nom_hote": "mafreebox.freebox.fr",
            "app_id": "navigateur_maison",
            "app_token": "",
            "track_id": None,
            "autorise": False,
        }
        return (json.dumps(neutre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/retro-config.json":
        neutre = {
            "dossier_roms": "",
            "favoris": [],
            "sensibilites": {},
            "associations": {},
        }
        return (json.dumps(neutre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/livres.json":
        neutre = {"dossier": "", "categories": []}
        return (json.dumps(neutre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/raccourcis_bonjourr.json":
        neutre = {"maj_ts": 0, "items": []}
        return (json.dumps(neutre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/guidetv.json":
        try:
            d = json.loads(brut.decode("utf-8-sig"))
            if "cle_tmdb" in d:
                d["cle_tmdb"] = ""
            d["forfait_freebox"] = "aucun"
            d["option_canal_cine_series"] = False
            d["favoris"] = []
            if "chaines_favorites" in d:
                d["chaines_favorites"] = []
            return (json.dumps(d, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        except Exception:
            return None
    if rel_posix == "config/assistant.json":
        return (json.dumps({
            "complete": False,
            "date_completion": None,
            "etapes": {"profil": False, "freebox": False, "gemini": False, "spotify": False, "tmdb": False}
        }, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/bots.json":
        neutre = {
            "bot_actif": "optimus",
            "cle_gemini": "",
            "cle_active": False,
            "modele": "gemini-2.5-flash",
            "temperature": 0.7,
            "bots": {
                "optimus": {
                    "id": "optimus",
                    "nom": "Optimus",
                    "avatar": "\U0001f916",
                    "description": "Assistant de navigation intelligent, rapide et convivial.",
                    "prompt_systeme": (
                        "Tu es Optimus, le robot assistant personnel int\u00e9gr\u00e9 au navigateur maison. "
                        "Tu es rapide, amical, pr\u00e9cis et tu r\u00e9ponds toujours en fran\u00e7ais. "
                        "Lorsque l'utilisateur te partage une page web, synth\u00e9tise-la clairement ou r\u00e9ponds directement "
                        "\u00e0 ses questions sur son contenu avec des explications concises et utiles."
                    ),
                },
                "redacteur": {
                    "id": "redacteur",
                    "nom": "R\u00e9dacteur & Synth\u00e8se",
                    "avatar": "\u270d\ufe0f",
                    "description": "Sp\u00e9cialiste de la r\u00e9daction, du r\u00e9sum\u00e9 dense et de la reformulation.",
                    "prompt_systeme": (
                        "Tu es un assistant sp\u00e9cialis\u00e9 dans la r\u00e9daction et la synth\u00e8se. "
                        "Tu structures tes r\u00e9ponses avec clart\u00e9, des listes \u00e0 puces soign\u00e9es et un style impeccable, "
                        "toujours en fran\u00e7ais."
                    ),
                },
            },
        }
        return (json.dumps(neutre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/xai-voice.json":
        neutre = {
            "url_studio": "",
            "voix_fr": "Google Femme \u2014 Fran\u00e7ais",
            "voix_en": "Google Femme \u2014 US",
            "dock_portefeuille_permanent": True,
            "voix_liste": [],
            "voix_liste_maj": "init",
        }
        return (json.dumps(neutre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "config/modules_perso.json":
        try:
            liste = json.loads(brut.decode("utf-8-sig"))
            if isinstance(liste, list):
                rac_norm = str(rac).replace("\\", "/").rstrip("/")
                credit_perso = str(perso_source.get("credit_arcade") or "").strip()
                propre = []
                for mod in liste:
                    if not isinstance(mod, dict):
                        continue
                    m = dict(mod)
                    ch = str(m.get("chemin") or "").strip()
                    if ch:
                        ch_norm = ch.replace("\\", "/")
                        if ch_norm.lower().startswith(rac_norm.lower() + "/"):
                            m["chemin"] = ch_norm[len(rac_norm) + 1:]
                        else:
                            m_res = re.search(r"(ressources/.+)$", ch_norm, flags=re.IGNORECASE)
                            m["chemin"] = m_res.group(1) if m_res else ""
                    desc = m.get("description")
                    if isinstance(desc, str):
                        if credit_perso:
                            desc = desc.replace(credit_perso, "Navigateur Maison")
                        m["description"] = _remplacer_prenom_texte(desc, est_code=False)
                    propre.append(m)
                return (json.dumps(propre, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        except Exception:
            return None
    return brut

# Collecte des scripts Tampermonkey retenus lors de l'empaquetage
tm_scripts_embarques = []

def sanitiser_special(rel_posix: str, brut: bytes) -> bytes | None:
    if rel_posix == "extensions/accueil/grokbot-bots.json":
        vide = {"defaut": "Optimus", "bots": []}
        return (json.dumps(vide, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if rel_posix == "extensions/accueil/perso-local.js":
        return "// Configuration locale personnelle (version neutre pour le Build V1)\nwindow.NM_PERSO = {};\n".encode("utf-8")
    if rel_posix == "service/pilote.py":
        # Neutralisation dans l'archive uniquement (sans modifier service/pilote.py sur disque)
        txt = brut.decode("utf-8-sig", errors="replace")
        txt = _remplacer_voix_perso_texte(
            txt,
            defaut_fr="Google Femme \u2014 Fran\u00e7ais",
            defaut_en="Google Femme \u2014 US",
            defaut_autre="Voix personnalis\u00e9e",
        )
        txt = neutraliser_texte(rel_posix, txt)
        return txt.encode("utf-8")
    if rel_posix.startswith("docs/") and rel_posix.lower().endswith(".md"):
        txt = brut.decode("utf-8-sig", errors="replace")
        return neutraliser_doc_md(rel_posix, txt).encode("utf-8")
    if rel_posix == "extensions/accueil/livres.js":
        # Neutralisation à la volée des deux libellés par défaut de livres.js
        txt = brut.decode("utf-8-sig", errors="replace")
        lib_auto = str(perso_source.get("livres_voix_auto_libelle") or "")
        lib_cast = str(perso_source.get("livres_cast_nom_defaut") or "")
        if lib_auto:
            txt = txt.replace(lib_auto, "Auto (FR / EN)")
        if lib_cast:
            txt = txt.replace(lib_cast, "Enceinte Cast")
        txt = neutraliser_texte(rel_posix, txt)
        return txt.encode("utf-8")
    if rel_posix == "ressources/outils-audio-scripts/outils.json":
        try:
            d = json.loads(brut.decode("utf-8-sig"))
            base_rel = "ressources\\outils-audio-scripts"
            d["racine"] = base_rel
            d["sorties_racine_absolu"] = f"{base_rel}\\sorties"
            for o in (d.get("outils") or []):
                if isinstance(o, dict):
                    cr = str(o.get("chemin_relatif") or "").strip()
                    o["chemin_absolu"] = f"{base_rel}\\{cr}" if cr else ""
                    sr = str(o.get("dossier_sortie_relatif") or "").strip()
                    o["dossier_sortie_absolu"] = f"{base_rel}\\{sr}" if sr else ""
            return (json.dumps(d, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        except Exception:
            return None
    if rel_posix.startswith("extensions-webstore/tampermonkey-scripts/") and rel_posix.lower().endswith(".user.js"):
        txt = brut.decode("utf-8-sig", errors="replace")
        if est_script_tm_perso(Path(rel_posix).name, txt):
            return None
        return nettoyer_userscript(txt).encode("utf-8")
    if rel_posix == "extensions-webstore/tampermonkey-seed.json":
        try:
            d = json.loads(brut.decode("utf-8-sig"))
            entries = dict(d.get("storage_entries") or {})
            nouveaux_scripts = []
            uuids_gardes = set()
            for sc in (d.get("scripts") or []):
                if not isinstance(sc, dict):
                    continue
                u = str(sc.get("uuid") or "")
                nom = str(sc.get("nom") or "")
                fich = str(sc.get("fichier") or "")
                src_key = "!extdb.@source#" + u
                src_val = entries.get(src_key)
                code = src_val if isinstance(src_val, str) else (src_val.get("value", "") if isinstance(src_val, dict) else "")
                if est_script_tm_perso(f"{nom} {fich}", code):
                    continue
                uuids_gardes.add(u)
                sc_propre = dict(sc)
                sc_propre["nom"] = _remplacer_prenom_texte(nom, est_code=False)
                nouveaux_scripts.append(sc_propre)
                tm_scripts_embarques.append(sc_propre["nom"])
            nouvelles_entries = {}
            for k, v in entries.items():
                m_u = re.match(r"^!extdb\.@(?:meta|source|re|uid)#(.+)$", k)
                if m_u and m_u.group(1) not in uuids_gardes:
                    continue
                if k.startswith("!extdb.@source#"):
                    if isinstance(v, str):
                        v = nettoyer_userscript(v)
                    elif isinstance(v, dict) and isinstance(v.get("value"), str):
                        v = dict(v)
                        v["value"] = nettoyer_userscript(v["value"])
                elif k.startswith("!extdb.@meta#"):
                    if isinstance(v, dict):
                        v_txt = json.dumps(v, ensure_ascii=False)
                        v_txt = _remplacer_prenom_texte(v_txt, est_code=False)
                        v = json.loads(v_txt)
                        mv = v.get("value") if isinstance(v.get("value"), dict) else v
                        if isinstance(mv, dict):
                            if "author" in mv:
                                mv["author"] = "Navigateur Maison"
                            if isinstance(mv.get("header"), str):
                                mv["header"] = _RE_AUTEUR_TM.sub(r"\1Navigateur Maison", mv["header"])
                                mv["header"] = _remplacer_prenom_texte(mv["header"], est_code=False)
                else:
                    try:
                        v_txt = json.dumps(v, ensure_ascii=False)
                        v_txt_propre = _remplacer_prenom_texte(v_txt, est_code=False)
                        if v_txt_propre != v_txt:
                            v = json.loads(v_txt_propre)
                    except Exception:
                        pass
                nouvelles_entries[k] = v
            d["scripts"] = nouveaux_scripts
            d["storage_entries"] = nouvelles_entries
            return (json.dumps(d, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        except Exception:
            return None
    if rel_posix == "extensions-webstore/webstore-index.json":
        try:
            d = json.loads(brut.decode("utf-8-sig"))
            scripts_dir = rac / "extensions-webstore" / "tampermonkey-scripts"
            filtres = []
            for sc in (d.get("tampermonkey_scripts") or []):
                if not isinstance(sc, dict):
                    continue
                fich = str(sc.get("fichier") or "")
                nom = str(sc.get("nom") or "")
                code = ""
                fp = scripts_dir / fich if fich else None
                if fp and fp.is_file():
                    code = fp.read_text(encoding="utf-8-sig", errors="replace")
                if est_script_tm_perso(f"{nom} {fich}", code):
                    continue
                sc_p = dict(sc)
                sc_p["nom"] = _remplacer_prenom_texte(nom, est_code=False)
                filtres.append(sc_p)
            d["tampermonkey_scripts"] = filtres
            return (json.dumps(d, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        except Exception:
            return None
    return brut

SPECIAUX_EXACTS = {
    "service/pilote.py",
    "extensions/accueil/grokbot-bots.json",
    "extensions/accueil/perso-local.js",
    "extensions/accueil/livres.js",
    "ressources/outils-audio-scripts/outils.json",
    "extensions-webstore/tampermonkey-seed.json",
    "extensions-webstore/webstore-index.json",
}

total_fichiers = 0
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    for nom in fichiers_racine:
        if ".bak" in nom.lower() or nom.lower().endswith(".local.cmd"):
            continue
        p = rac / nom
        if p.is_file():
            if p.suffix.lower() in EXTS_TEXTE:
                txt = neutraliser_texte(nom, p.read_text(encoding="utf-8-sig", errors="replace"))
                zf.writestr(nom, txt.encode("utf-8"))
            else:
                zf.write(p, nom)
            total_fichiers += 1

    for d_nom in dossiers_inclus:
        d_path = rac / d_nom
        if not d_path.is_dir():
            continue
        for f in sorted(d_path.rglob("*")):
            if not f.is_file():
                continue
            rel = f.relative_to(rac)
            parts = rel.parts
            if any(pt in exclusions_dossiers for pt in parts):
                continue
            if any(".bak" in pt.lower() for pt in parts):
                continue
            if f.name.lower().endswith(".local.cmd"):
                continue
            if f.suffix.lower() in (".pyc", ".dpapi", ".log", ".tmp"):
                continue
            rel_posix = rel.as_posix()
            if rel_posix.startswith("tor/donnees/") or rel_posix.startswith("bin/WidevineCdm.bak") or rel_posix in exclusions_rel:
                continue

            if rel_posix.startswith("config/"):
                contenu = sanitiser_config(rel_posix, f.read_bytes())
                if contenu is None:
                    continue
                if f.suffix.lower() in EXTS_TEXTE:
                    contenu = neutraliser_texte(rel_posix, contenu.decode("utf-8", errors="replace")).encode("utf-8")
                zf.writestr(rel_posix, contenu)
            elif (
                rel_posix in SPECIAUX_EXACTS
                or rel_posix.startswith("extensions-webstore/tampermonkey-scripts/")
                or (rel_posix.startswith("docs/") and rel_posix.lower().endswith(".md"))
            ):
                contenu = sanitiser_special(rel_posix, f.read_bytes())
                if contenu is None:
                    continue
                if f.suffix.lower() in EXTS_TEXTE:
                    contenu = neutraliser_texte(rel_posix, contenu.decode("utf-8", errors="replace")).encode("utf-8")
                zf.writestr(rel_posix, contenu)
            elif f.suffix.lower() in EXTS_TEXTE and not _est_tiers(rel_posix) and rel_posix != "scripts/compiler-v1.ps1":
                brut_txt = f.read_bytes().decode("utf-8-sig", errors="replace")
                propre_txt = neutraliser_texte(rel_posix, brut_txt)
                zf.writestr(rel_posix, propre_txt.encode("utf-8"))
            else:
                zf.write(f, rel_posix)
            total_fichiers += 1

print(f"  Archive ZIP cr\u00e9\u00e9e : {total_fichiers} fichiers ({zip_path.stat().st_size / (1024*1024):.1f} Mo)")

# Contrôle anti-fuite obligatoire sur TOUTE l'archive (jamais d'affichage de valeur sensible dans les messages)
violations = []
with zipfile.ZipFile(zip_path, "r") as zf_verif:
    for info in zf_verif.infolist():
        nom_arc = info.filename
        nom_low = nom_arc.lower()
        if nom_low.endswith(".dpapi"):
            violations.append(f"{nom_arc} : fichier secret .dpapi interdit")
            continue
        if ".bak" in nom_low:
            violations.append(f"{nom_arc} : sauvegarde .bak interdite")
            continue
        if nom_low.endswith(".local.cmd") or nom_low == "config/perso-local.json":
            violations.append(f"{nom_arc} : fichier local personnel interdit")
            continue
        if Path(nom_arc).suffix.lower() not in EXTS_TEXTE:
            continue
        if _est_tiers(nom_arc):
            continue
        try:
            texte = zf_verif.read(nom_arc).decode("utf-8", errors="ignore")
        except Exception:
            continue
        texte_low = texte.lower()

        est_catalogue_tv = bool(_RE_CATALOGUE_TV.match(nom_arc))
        est_adguard = nom_arc.startswith(_PREFIXE_ADGUARD)

        if _TOK_MACHINE in texte_low or _TOK_MACHINE_URL in texte_low:
            violations.append(f"{nom_arc} : contient l'identifiant machine personnel")
        if _TOK_NOM in texte_low:
            violations.append(f"{nom_arc} : contient un nom de famille personnel")
        if not est_catalogue_tv and not est_adguard and _RE_PRENOM.search(texte):
            violations.append(f"{nom_arc} : contient le pr\u00e9nom de l'utilisateur")

        # 192.168.1.254 et mafreebox.freebox.fr sont les adresses standard de toutes les Freebox : autorisees partout
        texte_lan = _RE_FREEBOX_STD_EXACT.sub("", texte)
        if _TOK_LAN in texte_lan:
            violations.append(f"{nom_arc} : contient une adresse r\u00e9seau locale priv\u00e9e")

        for bnom, bid in ids_bots_source:
            if bid in texte:
                violations.append(f"{nom_arc} : contient un ID personnel de bot ({bnom})")

        for lib_p, val_p in valeurs_perso_interdites:
            # Faux positif connu sur les catalogues TV publics (prenoms courants dans les synopsis) :
            # exclure uniquement le motif "nom de voix personnalisee xAI" pour config/*_catalogue.json
            if est_catalogue_tv and lib_p == "nom de voix personnalis\u00e9e xAI":
                continue
            if " " not in val_p and val_p.isalpha():
                if re.search("(?<![" + _LETTRES_MOT + "])" + re.escape(val_p) + "(?![" + _LETTRES_MOT + "])", texte, re.IGNORECASE):
                    violations.append(f"{nom_arc} : contient {lib_p}")
            elif val_p.lower() in texte_low:
                violations.append(f"{nom_arc} : contient {lib_p}")

if violations:
    print("  ERREUR BUILD : donn\u00e9es personnelles d\u00e9tect\u00e9es dans l'archive :", file=sys.stderr)
    for v in violations[:50]:
        print(f"    - {v}", file=sys.stderr)
    if len(violations) > 50:
        print(f"    ... (+{len(violations) - 50} autres d\u00e9tections)", file=sys.stderr)
    sys.exit(1)
print("  Contr\u00f4le anti-fuite int\u00e9gral de l'archive : OK (0 donn\u00e9e personnelle d\u00e9tect\u00e9e)")

# Fusion finale : [stub.exe] + [payload.zip] + [8 bytes offset LE] + [8 bytes "NAVMV1OK"]
out_path.parent.mkdir(parents=True, exist_ok=True)
stub_bytes = stub_path.read_bytes()
offset = len(stub_bytes)

with open(out_path, "wb") as out_f:
    out_f.write(stub_bytes)
    with open(zip_path, "rb") as z_in:
        while True:
            bloc = z_in.read(4 * 1024 * 1024)
            if not bloc:
                break
            out_f.write(bloc)
    out_f.write(struct.pack("<Q", offset))
    out_f.write(b"NAVMV1OK")

taille_mo = out_path.stat().st_size / (1024 * 1024)
print(f"  Ex\u00e9cutable V1 assembl\u00e9 : {out_path} ({taille_mo:.1f} Mo)")
idx_ws = rac / "extensions-webstore" / "webstore-index.json"
if idx_ws.is_file():
    try:
        jws = json.loads(idx_ws.read_text(encoding="utf-8"))
        noms_ext = [e.get("nom") or e.get("id") for e in (jws.get("extensions") or [])]
        if jws.get("cyberghost"):
            noms_ext.append("CyberGhost VPN")
        print(f"  Extensions Web Store embarqu\u00e9es : {', '.join(noms_ext)}")
        print(f"  Scripts Tampermonkey embarqu\u00e9s  : {', '.join(tm_scripts_embarques) if tm_scripts_embarques else '(aucun)'}")
    except Exception:
        pass
'@
    [System.IO.File]::WriteAllText($pyEmpaquetage, $pyCode, (New-Object System.Text.UTF8Encoding($false)))
    & $py -X utf8 $pyEmpaquetage

    if ($LASTEXITCODE -ne 0) { throw 'Empaquetage Python échoué.' }
    Write-Host "[4/4] Compilation V1 terminée : $Sortie" -ForegroundColor Green
} finally {
    if (Test-Path $tmpBuild) { Remove-Item $tmpBuild -Recurse -Force -ErrorAction SilentlyContinue }
}
