# -*- coding: utf-8 -*-
"""
Module backend Borne Arcade & Rétro (Navigateur Maison).
- Gestion du catalogue multi-consoles (référence Retrostic FR).
- Mise à jour en direct de la liste des jeux depuis Retrostic + scan des ROMs locales.
- Import / suppression de ROMs dans le dossier local (hors build .exe).
- Génération de la page lecteur EmulatorJS (WebAssembly, clavier + manette).
"""

from __future__ import annotations

import base64
import html
import json
import os
import re
import time
import unicodedata
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx


EXTENSIONS_PAR_DEFAUT = {
    ".a26": "atari2600",
    ".a78": "atari7800",
    ".nes": "nes",
    ".sfc": "snes",
    ".smc": "snes",
    ".z64": "n64",
    ".n64": "n64",
    ".v64": "n64",
    ".gb": "gb",
    ".gbc": "gb",
    ".gba": "gba",
    ".md": "megadrive",
    ".gen": "megadrive",
    ".smd": "megadrive",
    ".sms": "mastersystem",
    ".chd": "ps1",
    ".pbp": "ps1",
    ".cue": "ps1",
    ".iso": "ps1",
}

EXTENSIONS_AUTORISEES = {
    ".zip", ".7z", ".a26", ".a78", ".bin", ".nes", ".sfc", ".smc",
    ".z64", ".n64", ".v64", ".gb", ".gbc", ".gba", ".md", ".gen",
    ".smd", ".sms", ".chd", ".pbp", ".cue", ".iso",
}

# Jeux M.A.M.E. 3D / post-2003 / CHD / Naomi / System 12 connus comme incompatibles ou sans son dans MAME 2003+
MAME_INCOMPATIBLES_RE = re.compile(
    r"("
    r"tekken|soul\s*calibur|soul\s*edge|ridge\s*racer|time\s*crisis|point\s*blank|"
    r"metal\s*slug\s*6|marvel\s*vs\.?\s*capcom\s*2|capcom\s*vs\.?\s*snk|"
    r"virtua\s*fighter|daytona|crazy\s*taxi|house\s*of\s*the\s*dead|sega\s*rally|scud\s*race|"
    r"dead\s*or\s*alive|power\s*stone|ikaruga|dolphin\s*blue|"
    r"killer\s*instinct|area\s*51|carnevil|dragon.?s\s*lair|space\s*ace|"
    r"gauntlet\s*(legends|dark\s*legacy)|nfl\s*blitz|san\s*francisco\s*rush|california\s*speed|"
    r"street\s*fighter\s*(iii|3)|jojo.?s\s*bizarre|red\s*earth|warzard|"
    r"\bbios\b|neogeo\.zip|qsound"
    r")",
    re.IGNORECASE,
)


def _est_mame_incompatible(systeme: str, titre: str) -> bool:
    """Retourne True si un jeu M.A.M.E. est connu comme incompatible ou sans son sous MAME 2003+."""
    if systeme != "mame":
        return False
    return bool(MAME_INCOMPATIBLES_RE.search(titre or ""))


def _normaliser_cle(texte: str) -> str:
    """Normalise un titre ou nom de fichier pour faciliter la correspondance ROM <-> jeu."""
    s = unicodedata.normalize("NFKD", texte or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = re.sub(r"\b(iso|rom|usa|eur|europe|japan|jpn|pal|ntsc|world|rev\s*[a-z0-9.]+)\b", " ", s)
    s = re.sub(r"[^a-z0-9]+", "", s)
    return s


def _nom_fichier_sur(nom: str) -> str:
    """Nettoie un nom de fichier pour éviter toute traversée de répertoire."""
    base = Path(nom or "").name.strip()
    base = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", base)
    return base


def _chemin_catalogue_base(racine: Path) -> Path:
    return racine / "ressources" / "emulateur-retro" / "catalogue.json"


def _chemin_config(racine: Path) -> Path:
    return racine / "config" / "retro-config.json"


def _chemin_cache(racine: Path) -> Path:
    return racine / "config" / "retro-catalogue-cache.json"


def charger_catalogue_base(racine: Path) -> dict[str, Any]:
    f = _chemin_catalogue_base(racine)
    if not f.is_file():
        return {"version": "1.0", "systemes": [], "jeux": []}
    try:
        return json.loads(f.read_text(encoding="utf-8-sig"))
    except Exception:
        return {"version": "1.0", "systemes": [], "jeux": []}


def charger_config(racine: Path) -> dict[str, Any]:
    defaut = {
        "dossier_roms": str(racine / "roms"),
        "favoris": [],
        "filtre_crt": True,
        "shader_gpu": "2xScaleHQ.glslp",
        "sensibilites": {},
        "associations": {},
    }
    f = _chemin_config(racine)
    if not f.is_file():
        return defaut
    try:
        lu = json.loads(f.read_text(encoding="utf-8-sig"))
        if isinstance(lu, dict):
            for k, v in defaut.items():
                lu.setdefault(k, v)
            return lu
    except Exception:
        pass
    return defaut


def sauver_config(racine: Path, cfg: dict[str, Any]) -> None:
    f = _chemin_config(racine)
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, f)


def charger_cache(racine: Path) -> dict[str, Any]:
    f = _chemin_cache(racine)
    if not f.is_file():
        return {"maj_le": "", "jeux": []}
    try:
        lu = json.loads(f.read_text(encoding="utf-8-sig"))
        if isinstance(lu, dict):
            return lu
    except Exception:
        pass
    return {"maj_le": "", "jeux": []}


def sauver_cache(racine: Path, cache: dict[str, Any]) -> None:
    f = _chemin_cache(racine)
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, f)


def dossier_roms_effectif(racine: Path) -> Path:
    cfg = charger_config(racine)
    brut = str(cfg.get("dossier_roms") or "").strip()
    dossier = Path(brut) if brut else (racine / "roms")
    try:
        dossier.mkdir(parents=True, exist_ok=True)
    except Exception:
        dossier = racine / "roms"
        dossier.mkdir(parents=True, exist_ok=True)
    return dossier


def scanner_roms_locales(racine: Path, systemes_ids: set[str]) -> dict[str, list[dict[str, Any]]]:
    """Scanne les sous-dossiers <dossier_roms>/<systeme>/ et détecte toutes les ROMs présentes."""
    dossier = dossier_roms_effectif(racine)
    resultat: dict[str, list[dict[str, Any]]] = {sid: [] for sid in systemes_ids}

    for sid in systemes_ids:
        sub = dossier / sid
        if not sub.is_dir():
            continue
        for item in sorted(sub.iterdir(), key=lambda p: p.name.lower()):
            if not item.is_file():
                continue
            ext = item.suffix.lower()
            if ext not in EXTENSIONS_AUTORISEES:
                continue
            try:
                taille = item.stat().st_size
            except Exception:
                taille = 0
            resultat[sid].append({
                "fichier": item.name,
                "stem": item.stem,
                "cle": _normaliser_cle(item.stem),
                "taille": taille,
            })

    # Fichiers déposés directement à la racine du dossier roms/ -> affectés par extension
    for item in sorted(dossier.iterdir(), key=lambda p: p.name.lower()):
        if not item.is_file():
            continue
        ext = item.suffix.lower()
        sid = EXTENSIONS_PAR_DEFAUT.get(ext)
        if sid and sid in resultat:
            try:
                taille = item.stat().st_size
            except Exception:
                taille = 0
            resultat[sid].append({
                "fichier": item.name,
                "stem": item.stem,
                "cle": _normaliser_cle(item.stem),
                "taille": taille,
                "racine": True,
            })

    return resultat


def _trouver_rom_correspondante(jeu: dict[str, Any], roms_sys: list[dict[str, Any]], associations: dict[str, str] | None = None) -> dict[str, Any] | None:
    """Associe un jeu du catalogue à un fichier ROM local si présent."""
    if not roms_sys:
        return None
    jid = jeu.get("id") or ""
    if associations and jid in associations:
        cible_assoc = (associations[jid] or "").strip().lower()
        for r in roms_sys:
            if r["fichier"].lower() == cible_assoc:
                return r
    attendu = (jeu.get("fichier_attendu") or "").strip().lower()
    attendu_stem = Path(attendu).stem if attendu else ""
    cle_titre = _normaliser_cle(jeu.get("titre") or "")

    # 1. Correspondance exacte sur le nom de fichier ou son stem
    for r in roms_sys:
        if attendu and r["fichier"].lower() == attendu:
            return r
        if attendu_stem and r["stem"].lower() == attendu_stem:
            return r

    # 2. Correspondance souple sur le titre normalisé (ex: pac-man-midway.zip)
    if len(cle_titre) >= 4:
        for r in roms_sys:
            if r["cle"] and (r["cle"] == cle_titre or cle_titre.startswith(r["cle"]) or r["cle"].startswith(cle_titre)):
                if len(r["cle"]) >= 4:
                    return r
    return None


def etat_retro(racine: Path) -> dict[str, Any]:
    """Assemble l'état complet : systèmes, catalogue fusionné, ROMs installées et favoris."""
    base = charger_catalogue_base(racine)
    systemes = base.get("systemes", [])
    sys_map = {s["id"]: s for s in systemes}
    cfg = charger_config(racine)
    favoris = set(cfg.get("favoris") or [])
    associations = cfg.get("associations") if isinstance(cfg.get("associations"), dict) else {}
    cache = charger_cache(racine)
    roms_locales = scanner_roms_locales(racine, set(sys_map.keys()))

    jeux_fusion: list[dict[str, Any]] = []
    index_par_cle: dict[tuple[str, str], dict[str, Any]] = {}
    index_par_rom: dict[tuple[str, str], dict[str, Any]] = {}
    roms_associees: set[tuple[str, str]] = set()

    def _enrichir(existant: dict[str, Any], j: dict[str, Any]) -> None:
        if not existant.get("image") and j.get("image"):
            existant["image"] = j["image"]
        if j.get("url_retrostic") and "?search=" in (existant.get("url_retrostic") or ""):
            existant["url_retrostic"] = j["url_retrostic"]

    def _ajouter_entree(j: dict[str, Any], source: str) -> None:
        sid = j.get("systeme")
        if sid not in sys_map:
            return
        cle_dedup = (sid, _normaliser_cle(j.get("titre") or j.get("fichier_attendu") or j.get("id") or ""))
        if cle_dedup in index_par_cle:
            _enrichir(index_par_cle[cle_dedup], j)
            return

        rom = _trouver_rom_correspondante(j, roms_locales.get(sid, []), associations)
        installe = rom is not None
        # Masquer les jeux M.A.M.E. incompatibles / sans son (sauf s'ils sont déjà installés localement)
        if not installe and _est_mame_incompatible(sid, j.get("titre") or ""):
            return
        if rom:
            cle_rom = (sid, rom["fichier"].lower())
            if cle_rom in index_par_rom:
                _enrichir(index_par_rom[cle_rom], j)
                return
            roms_associees.add(cle_rom)

        entree = {
            "id": j.get("id") or f"{sid}-{cle_dedup[1][:24]}",
            "titre": j.get("titre") or (rom["stem"] if rom else "Jeu"),
            "systeme": sid,
            "core": sys_map[sid]["core"],
            "annee": j.get("annee") or "",
            "genre": j.get("genre") or sys_map[sid]["categorie"],
            "fichier_attendu": j.get("fichier_attendu") or "",
            "url_retrostic": j.get("url_retrostic") or f"https://www.retrostic.com/fr/roms/{sys_map[sid]['retrostic_slug']}",
            "image": j.get("image") or "",
            "source": source,
            "installe": installe,
            "fichier_local": rom["fichier"] if rom else "",
            "taille": rom["taille"] if rom else 0,
            "favori": (j.get("id") in favoris),
        }
        index_par_cle[cle_dedup] = entree
        if rom:
            index_par_rom[(sid, rom["fichier"].lower())] = entree
        jeux_fusion.append(entree)

    for j in base.get("jeux", []):
        _ajouter_entree(j, "base")

    for j in cache.get("jeux", []):
        _ajouter_entree(j, "retrostic")

    # Ajouter toute ROM locale non présente dans le catalogue
    for sid, liste_roms in roms_locales.items():
        for r in liste_roms:
            if (sid, r["fichier"].lower()) in roms_associees:
                continue
            jid = f"local-{sid}-{r['cle'] or _normaliser_cle(r['fichier'])}"
            titre_joli = re.sub(r"[_\-]+", " ", r["stem"]).strip().title()
            jeux_fusion.append({
                "id": jid,
                "titre": titre_joli or r["fichier"],
                "systeme": sid,
                "core": sys_map[sid]["core"],
                "annee": "",
                "genre": "ROM locale",
                "fichier_attendu": r["fichier"],
                "url_retrostic": f"https://www.retrostic.com/fr/roms/{sys_map[sid]['retrostic_slug']}",
                "image": "",
                "source": "local",
                "installe": True,
                "fichier_local": r["fichier"],
                "taille": r["taille"],
                "favori": jid in favoris,
            })

    nb_installes = sum(1 for j in jeux_fusion if j["installe"])
    compteurs_sys: dict[str, dict[str, int]] = {}
    for sid in sys_map:
        total_s = sum(1 for j in jeux_fusion if j["systeme"] == sid)
        inst_s = sum(1 for j in jeux_fusion if j["systeme"] == sid and j["installe"])
        compteurs_sys[sid] = {"total": total_s, "installes": inst_s}

    return {
        "ok": True,
        "dossier_roms": str(dossier_roms_effectif(racine)),
        "filtre_crt": bool(cfg.get("filtre_crt", True)),
        "shader_gpu": str(cfg.get("shader_gpu") or "2xScaleHQ.glslp"),
        "sensibilites": cfg.get("sensibilites") if isinstance(cfg.get("sensibilites"), dict) else {},
        "maj_le": cache.get("maj_le") or "",
        "nb_total": len(jeux_fusion),
        "nb_installes": nb_installes,
        "systemes": systemes,
        "compteurs": compteurs_sys,
        "jeux": jeux_fusion,
    }


def _recuperer_retrostic_systeme(sys_info: dict[str, Any], limite: int = 30) -> tuple[str, list[dict[str, Any]], str]:
    """Récupère les jeux populaires d'une console sur Retrostic FR."""
    sid = sys_info["id"]
    slug = sys_info["retrostic_slug"]
    url = f"https://www.retrostic.com/fr/roms/{slug}"
    jeux: list[dict[str, Any]] = []
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.5",
        }
        with httpx.Client(timeout=8.0, follow_redirects=True, headers=headers) as client:
            r = client.get(url)
            if not r.is_success:
                return sid, [], f"HTTP {r.status_code}"
            page = r.text

        # Extraire chaque ligne <tr> pour récupérer à la fois le lien, le titre et la miniature lazy (data-src)
        motif_tr = re.compile(r"<tr[^>]*>(.*?)</tr>", re.IGNORECASE | re.DOTALL)
        motif_lien = re.compile(
            rf'<a[^>]+href="(/fr/roms/{re.escape(slug)}/[^"?#]+)"[^>]*>(.*?)</a>',
            re.IGNORECASE | re.DOTALL,
        )
        vus: set[str] = set()
        for bloc_tr in motif_tr.findall(page):
            m_l = motif_lien.search(bloc_tr)
            if not m_l:
                continue
            href, contenu = m_l.group(1), m_l.group(2)
            if href in vus or "/page/" in href or "?" in href:
                continue
            # Titre prioritaire via itemprop="name", sinon texte nettoyé du lien
            m_nom = re.search(r'itemprop="name"[^>]*>(.*?)</', bloc_tr, re.IGNORECASE | re.DOTALL)
            brut_titre = m_nom.group(1) if m_nom else contenu
            txt = re.sub(r"<[^>]+>", " ", brut_titre)
            txt = html.unescape(re.sub(r"\s+", " ", txt)).strip()
            if not txt or len(txt) < 2 or txt.lower() in ("télécharger", "download", "voir"):
                continue
            if _est_mame_incompatible(sid, txt):
                continue
            vus.add(href)
            # Miniature : data-src prioritaire (Retrostic utilise src="/img/spinner.gif" en lazy-load)
            img_url = ""
            m_ds = re.search(r'data-src="([^"]+)"', bloc_tr, re.IGNORECASE)
            if m_ds:
                src = m_ds.group(1).strip()
                if src and "spinner" not in src.lower():
                    img_url = src if src.startswith("http") else f"https://www.retrostic.com{src}"
            if not img_url:
                m_src = re.search(r'<img[^>]+src="([^"]+)"', bloc_tr, re.IGNORECASE)
                if m_src and "spinner" not in m_src.group(1).lower():
                    src = m_src.group(1).strip()
                    img_url = src if src.startswith("http") else f"https://www.retrostic.com{src}"
            slug_jeu = href.rstrip("/").split("/")[-1]
            jeux.append({
                "id": f"rs-{sid}-{slug_jeu[:32]}",
                "titre": txt,
                "systeme": sid,
                "annee": "",
                "genre": sys_info["categorie"],
                "fichier_attendu": "",
                "url_retrostic": f"https://www.retrostic.com{href}",
                "image": img_url,
            })
            if len(jeux) >= limite:
                break
        return sid, jeux, ""
    except Exception as e:
        return sid, [], str(e)


def mettre_a_jour_catalogue(racine: Path, systemes_cibles: list[str] | None = None) -> dict[str, Any]:
    """Met à jour la liste des jeux depuis Retrostic FR et rescanne les ROMs locales."""
    base = charger_catalogue_base(racine)
    systemes = base.get("systemes", [])
    if systemes_cibles:
        cibles = [s for s in systemes if s["id"] in set(systemes_cibles)]
    else:
        cibles = systemes

    cache_existant = charger_cache(racine)
    jeux_par_sys: dict[str, list[dict[str, Any]]] = {}
    for j in cache_existant.get("jeux", []):
        jeux_par_sys.setdefault(j.get("systeme", ""), []).append(j)

    ok_sys: list[str] = []
    ko_sys: dict[str, str] = {}
    nouveaux_jeux = 0

    with ThreadPoolExecutor(max_workers=6) as pool:
        futurs = [pool.submit(_recuperer_retrostic_systeme, s, 25) for s in cibles]
        for fut in futurs:
            sid, liste, err = fut.result()
            if liste:
                ok_sys.append(sid)
                anciens = {j.get("url_retrostic") for j in jeux_par_sys.get(sid, [])}
                nouveaux_jeux += sum(1 for j in liste if j.get("url_retrostic") not in anciens)
                jeux_par_sys[sid] = liste
            else:
                ko_sys[sid] = err or "Aucun jeu trouvé"

    tous_cache: list[dict[str, Any]] = []
    for s in systemes:
        tous_cache.extend(jeux_par_sys.get(s["id"], []))

    maj_le = datetime.now().strftime("%d/%m/%Y %H:%M")
    sauver_cache(racine, {"maj_le": maj_le, "jeux": tous_cache})

    etat = etat_retro(racine)
    return {
        "ok": True,
        "maj_le": maj_le,
        "systemes_ok": len(ok_sys),
        "systemes_ko": ko_sys,
        "nouveaux_jeux": nouveaux_jeux,
        "nb_total": etat["nb_total"],
        "nb_installes": etat["nb_installes"],
        "etat": etat,
    }


def importer_rom_b64(racine: Path, systeme: str, nom_fichier: str, contenu_b64: str) -> dict[str, Any]:
    """Enregistre une ROM envoyée en base64 dans <dossier_roms>/<systeme>/<nom_fichier>."""
    base = charger_catalogue_base(racine)
    sys_ids = {s["id"] for s in base.get("systemes", [])}
    sid = (systeme or "").strip().lower()
    if sid not in sys_ids:
        raise ValueError(f"Système inconnu : {systeme}")

    nom = _nom_fichier_sur(nom_fichier)
    if not nom:
        raise ValueError("Nom de fichier invalide")
    ext = Path(nom).suffix.lower()
    if ext not in EXTENSIONS_AUTORISEES:
        raise ValueError(f"Extension non prise en charge : {ext}")

    # Retirer un éventuel préfixe data:...;base64,
    if "," in contenu_b64 and contenu_b64.startswith("data:"):
        contenu_b64 = contenu_b64.split(",", 1)[1]
    brut = base64.b64decode(contenu_b64)
    if not brut:
        raise ValueError("Fichier ROM vide")

    dossier_sys = dossier_roms_effectif(racine) / sid
    dossier_sys.mkdir(parents=True, exist_ok=True)
    cible = (dossier_sys / nom).resolve()
    cible.relative_to(dossier_sys.resolve())
    cible.write_bytes(brut)

    return {
        "ok": True,
        "systeme": sid,
        "fichier": nom,
        "taille": len(brut),
        "etat": etat_retro(racine),
    }


def verifier_telechargement(racine: Path, systeme: str, jeu_id: str, depuis_ts: float) -> dict[str, Any]:
    """Détecte une ROM nouvellement téléchargée dans Téléchargements et l'installe dans roms/<systeme>/."""
    import shutil

    base = charger_catalogue_base(racine)
    sys_ids = {s["id"] for s in base.get("systemes", [])}
    sid = (systeme or "").strip().lower()
    if sid not in sys_ids:
        return {"ok": False, "installe": False}

    dossiers_dl = [Path.home() / "Downloads", racine / "telechargements"]
    seuil = float(depuis_ts or 0) - 3.0
    candidats: list[tuple[float, Path]] = []
    for dossier_dl in dossiers_dl:
        if not dossier_dl.is_dir():
            continue
        for item in dossier_dl.iterdir():
            if not item.is_file():
                continue
            nom_low = item.name.lower()
            if nom_low.endswith((".crdownload", ".tmp", ".part")):
                continue
            if item.suffix.lower() not in EXTENSIONS_AUTORISEES:
                continue
            try:
                st = item.stat()
                if st.st_size > 0 and max(st.st_mtime, st.st_ctime) >= seuil:
                    candidats.append((st.st_mtime, item))
            except Exception:
                continue

    if not candidats:
        return {"ok": True, "installe": False}

    # Prendre le fichier le plus récent
    candidats.sort(key=lambda x: x[0], reverse=True)
    source = candidats[0][1]
    nom_sur = _nom_fichier_sur(source.name)

    dossier_sys = dossier_roms_effectif(racine) / sid
    dossier_sys.mkdir(parents=True, exist_ok=True)
    cible = (dossier_sys / nom_sur).resolve()
    cible.relative_to(dossier_sys.resolve())

    # Déplacer (ou copier si verrouillé) dans le dossier prévu pour les jeux du Navigateur
    try:
        shutil.move(str(source), str(cible))
    except Exception:
        shutil.copy2(str(source), str(cible))

    if jeu_id:
        cfg = charger_config(racine)
        assocs = cfg.get("associations") if isinstance(cfg.get("associations"), dict) else {}
        assocs[jeu_id] = nom_sur
        cfg["associations"] = assocs
        sauver_config(racine, cfg)

    return {
        "ok": True,
        "installe": True,
        "fichier": nom_sur,
        "systeme": sid,
        "etat": etat_retro(racine),
    }


def supprimer_rom(racine: Path, systeme: str, nom_fichier: str) -> dict[str, Any]:
    """Supprime une ROM locale sur action explicite de l'utilisateur."""
    nom = _nom_fichier_sur(nom_fichier)
    dossier = dossier_roms_effectif(racine)
    candidats = [dossier / systeme / nom, dossier / nom]
    supprime = False
    for cand in candidats:
        try:
            res = cand.resolve()
            res.relative_to(dossier.resolve())
            if res.is_file():
                res.unlink()
                supprime = True
                break
        except Exception:
            continue
    return {"ok": supprime, "etat": etat_retro(racine)}


def chemin_rom_local(racine: Path, systeme: str, nom_fichier: str) -> Path | None:
    """Résout en toute sécurité le chemin d'une ROM locale pour la servir à EmulatorJS."""
    nom = _nom_fichier_sur(nom_fichier)
    dossier = dossier_roms_effectif(racine).resolve()
    for cand in (dossier / systeme / nom, dossier / nom):
        try:
            res = cand.resolve()
            res.relative_to(dossier)
            if res.is_file():
                return res
        except Exception:
            continue
    return None


def generer_page_lecteur(systeme: str, core: str, fichier: str, titre: str, filtre_crt: bool = True, shader_gpu: str = "2xScaleHQ.glslp", sensibilite: int = 100) -> str:
    """Génère la page HTML autonome qui exécute EmulatorJS dans le navigateur."""
    rom_url = f"/retro/rom/{urllib.parse.quote(systeme)}/{urllib.parse.quote(fichier)}"
    titre_safe = html.escape(titre or fichier)
    crt_class = "crt-actif" if filtre_crt else ""
    shader_val = shader_gpu or "2xScaleHQ.glslp"
    sens_val = max(20, min(100, int(sensibilite or 100)))
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{titre_safe} — Borne Arcade &amp; Rétro</title>
  <style>
    html, body {{
      margin: 0; padding: 0; width: 100%; height: 100%;
      background: #000; color: #e7e9ea; overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }}
    #conteneur-jeu {{
      position: relative; width: 100%; height: 100%;
      display: flex; align-items: center; justify-content: center;
      background: #000;
    }}
    #game {{
      width: 100%; height: 100%;
    }}
    .crt-actif::after {{
      content: "";
      position: fixed; inset: 0; pointer-events: none; z-index: 9999;
      background: repeating-linear-gradient(
        0deg,
        rgba(0, 0, 0, 0.22) 0px,
        rgba(0, 0, 0, 0.22) 1px,
        transparent 1px,
        transparent 3px
      );
    }}
    #aide-touches {{
      position: fixed; bottom: 10px; left: 50%; transform: translateX(-50%);
      background: rgba(15, 18, 22, 0.9); border: 1px solid rgba(255,255,255,0.18);
      border-radius: 999px; padding: 5px 14px; font-size: 11px; color: #e7e9ea;
      pointer-events: none; z-index: 9998; opacity: 0.92;
      transition: opacity 0.6s ease; white-space: nowrap;
    }}
    /* Masque le bouton START GAME du bas : piloté depuis la barre supérieure */
    .ejs_start_button {{
      opacity: 0 !important;
      pointer-events: none !important;
    }}
  </style>
</head>
<body class="{crt_class}">
  <div id="conteneur-jeu">
    <div id="game"></div>
  </div>
  <div id="aide-touches">▶ START GAME en haut · ESC : Pause · V / 🪙 Crédit · Entrée / ▶ Start 1P · Flèches : Jouer</div>
  <script>
    window.EJS_player = "#game";
    window.EJS_core = {json.dumps(core)};
    window.EJS_gameName = {json.dumps(titre or fichier)};
    window.EJS_gameUrl = window.location.origin + {json.dumps(rom_url)};
    window.EJS_pathtodata = "https://cdn.emulatorjs.org/stable/data/";
    window.EJS_language = "fr-FR";
    // false : laisse le clic utilisateur débloquer le son WebAudio dans Chromium + focus clavier
    window.EJS_startOnLoaded = false;
    window.EJS_color = "#1d9bf0";
    window.EJS_backgroundColor = "#000000";
    window.EJS_volume = 0.85;
    window.EJS_AdUrl = "";
    window.EJS_defaultOptions = {{
      "shader": {json.dumps(shader_val)},
      "mame2003-plus_input_interface": "simultaneous"
    }};

    function activerAudioEtFocus() {{
      try {{
        window.focus();
        var cv = document.querySelector("#game canvas");
        if (cv) {{ cv.setAttribute("tabindex", "0"); cv.focus(); }}
        var emu = window.EJS_emulator;
        if (emu) {{
          if (emu.muted && typeof emu.setVolume === "function") {{
            emu.muted = false;
          }}
          if (typeof emu.setVolume === "function") {{
            emu.setVolume(emu.volume > 0 ? emu.volume : 0.85);
          }}
          var mod = emu.gameManager && emu.gameManager.Module;
          if (mod && mod.AL && mod.AL.currentCtx && mod.AL.currentCtx.audioCtx && mod.AL.currentCtx.audioCtx.state === "suspended") {{
            mod.AL.currentCtx.audioCtx.resume();
          }}
        }}
      }} catch (_) {{}}
    }}

    window.EJS_onGameStart = function() {{
      activerAudioEtFocus();
      try {{ window.parent.postMessage({{ type: "retro-state", started: true }}, "*"); }} catch (_) {{}}
      setTimeout(function() {{
        var el = document.getElementById("aide-touches");
        if (el) el.style.opacity = "0";
      }}, 8000);
    }};

    // Simulation fiable d'un bouton RetroPad dans EmulatorJS (2 = Select/Coin, 3 = Start)
    function appuyerRetroPad(player, ejsIndex, dureeMs) {{
      activerAudioEtFocus();
      try {{
        var gm = window.EJS_emulator && window.EJS_emulator.gameManager;
        if (gm && typeof gm.simulateInput === "function") {{
          gm.simulateInput(player, ejsIndex, 1);
          setTimeout(function() {{
            try {{ gm.simulateInput(player, ejsIndex, 0); }} catch (_) {{}}
          }}, dureeMs || 180);
          return true;
        }}
      }} catch (_) {{}}
      return false;
    }}

    function lancerEmulateurDepuisBarre(essais) {{
      var btn = document.querySelector(".ejs_start_button");
      if (btn) {{
        btn.click();
        activerAudioEtFocus();
        return;
      }}
      if ((essais || 0) < 30) {{
        setTimeout(function() {{ lancerEmulateurDepuisBarre((essais || 0) + 1); }}, 150);
      }}
    }}

    function basculerPause() {{
      try {{
        var emu = window.EJS_emulator;
        if (emu && typeof emu.togglePlaying === "function") {{
          emu.togglePlaying();
          window.parent.postMessage({{ type: "retro-state", paused: !!emu.paused }}, "*");
        }}
      }} catch (_) {{}}
    }}

    // Volant / direction progressive sur les flèches Gauche/Droite quand sensibilité < 100 %
    // Pilote à la fois le stick analogique RetroPad (16/17) ET l'axe X souris/volant de MAME 2003+
    var sensActuelle = {sens_val};
    var dirGauche = false;
    var dirDroite = false;
    var volantPos = 0; // -1.0 .. +1.0
    var dernierX = null;

    function envoyerVolant() {{
      try {{
        var gm = window.EJS_emulator && window.EJS_emulator.gameManager;
        var cap = Math.max(0.2, Math.min(1.0, sensActuelle / 100));
        if (gm && typeof gm.simulateInput === "function") {{
          var valR = volantPos > 0.01 ? Math.round(32767 * Math.min(cap, volantPos)) : 0;
          var valL = volantPos < -0.01 ? Math.round(32767 * Math.min(cap, -volantPos)) : 0;
          gm.simulateInput(0, 16, valR);
          gm.simulateInput(0, 17, valL);
        }}
        // MAME 2003+ lit aussi le volant/paddle sur l'axe X souris du canvas
        var cv = document.querySelector("#game canvas");
        if (cv) {{
          var rect = cv.getBoundingClientRect();
          if (rect.width > 0) {{
            var cibleX = rect.left + rect.width * (0.5 + volantPos * 0.48);
            var cibleY = rect.top + rect.height * 0.5;
            var dx = dernierX === null ? 0 : Math.round(cibleX - dernierX);
            if (Math.abs(dx) >= 1 || dirGauche || dirDroite) {{
              dernierX = cibleX;
              var evM = new MouseEvent("mousemove", {{
                clientX: Math.round(cibleX),
                clientY: Math.round(cibleY),
                movementX: dx,
                movementY: 0,
                bubbles: true,
                cancelable: true
              }});
              cv.dispatchEvent(evM);
              window.dispatchEvent(evM);
            }}
          }}
        }}
      }} catch (_) {{}}
    }}

    function boucleVolant() {{
      if (sensActuelle < 100) {{
        var cap = Math.max(0.2, Math.min(1.0, sensActuelle / 100));
        var cible = (dirDroite ? cap : 0) - (dirGauche ? cap : 0);
        var vitesse = cible === 0 ? 0.14 : (0.045 + cap * 0.055);
        if (Math.abs(cible - volantPos) <= vitesse) {{
          volantPos = cible;
        }} else {{
          volantPos += (cible > volantPos ? vitesse : -vitesse);
        }}
        if (dirGauche || dirDroite || Math.abs(volantPos) > 0.005) {{
          envoyerVolant();
        }} else if (dernierX !== null) {{
          volantPos = 0;
          envoyerVolant();
          dernierX = null;
        }}
      }}
      requestAnimationFrame(boucleVolant);
    }}
    requestAnimationFrame(boucleVolant);

    // Interception clavier (capture) : ESC = Pause, et flèches Gauche/Droite adoucies si sensibilité < 100 %
    window.addEventListener("keydown", function(ev) {{
      if (ev.key === "Escape") {{
        ev.preventDefault();
        ev.stopPropagation();
        basculerPause();
        return;
      }}
      if (sensActuelle < 100 && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) {{
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (ev.key === "ArrowLeft") dirGauche = true;
        if (ev.key === "ArrowRight") dirDroite = true;
      }}
    }}, true);

    window.addEventListener("keyup", function(ev) {{
      if (sensActuelle < 100 && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) {{
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (ev.key === "ArrowLeft") dirGauche = false;
        if (ev.key === "ArrowRight") dirDroite = false;
      }}
    }}, true);

    window.addEventListener("message", function(ev) {{
      if (!ev || !ev.data || ev.data.type !== "retro-action") return;
      if (ev.data.action === "start-game") {{
        lancerEmulateurDepuisBarre(0);
      }} else if (ev.data.action === "pause") {{
        basculerPause();
      }} else if (ev.data.action === "crt") {{
        document.body.classList.toggle("crt-actif", !!ev.data.actif);
        activerAudioEtFocus();
      }} else if (ev.data.action === "sensibilite") {{
        sensActuelle = Math.max(20, Math.min(100, parseInt(ev.data.valeur, 10) || 100));
        if (sensActuelle >= 100) {{
          dirGauche = false;
          dirDroite = false;
          volantPos = 0;
          envoyerVolant();
        }}
        activerAudioEtFocus();
      }} else if (ev.data.action === "coin") {{
        appuyerRetroPad(0, 2, 180);
      }} else if (ev.data.action === "start") {{
        // Insère automatiquement 1 crédit (Select/Coin = 2) puis lance 1P Start (player 0, index 3)
        appuyerRetroPad(0, 2, 180);
        setTimeout(function() {{
          appuyerRetroPad(0, 3, 200);
        }}, 360);
      }} else if (ev.data.action === "start2") {{
        // Insère automatiquement 2 crédits puis lance 2P Start (player 1, index 3)
        appuyerRetroPad(0, 2, 180);
        setTimeout(function() {{
          appuyerRetroPad(0, 2, 180);
        }}, 280);
        setTimeout(function() {{
          appuyerRetroPad(1, 3, 220);
        }}, 640);
      }} else if (ev.data.action === "shader") {{
        try {{
          var emu = window.EJS_emulator;
          var sh = String(ev.data.shader || "disabled");
          if (emu && typeof emu.enableShader === "function") {{
            emu.enableShader(sh);
          }}
        }} catch (_) {{}}
        activerAudioEtFocus();
      }} else if (ev.data.action === "focus") {{
        activerAudioEtFocus();
      }}
    }});
  </script>
  <script src="https://cdn.emulatorjs.org/stable/data/loader.js"></script>
</body>
</html>
"""
