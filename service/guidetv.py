"""Module Guide TV & TMDb (Lot 9) pour le Navigateur Maison.

Télécharge et analyse les programmes TV de la TNT française (flux XMLTV gratuit),
enrichit avec TMDb (The Movie Database) si une clé est configurée,
et fournit les programmes du soir (première partie de soirée) et en direct.
"""

from __future__ import annotations

import html
import json
import logging
import os
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from xml.etree import ElementTree

import httpx

log = logging.getLogger("pilote.guidetv")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
DOSSIER_CACHE = RACINE / "cache" / "guidetv"
FICHIER_GUIDETV_CFG = DOSSIER_CONFIG / "guidetv.json"
FICHIER_XMLTV_CACHE = DOSSIER_CACHE / "xmltv_tnt.xml"

_DOSSIER_SCRIPTS = RACINE / "scripts"
if str(_DOSSIER_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_DOSSIER_SCRIPTS))

try:
    from verifier_chaines_abos import (
        evaluer_acces_chaine as _evaluer_acces_chaine_abos,
        extraire_freebox_id as _extraire_freebox_id_abos,
    )
except Exception:  # pragma: no cover
    def _extraire_freebox_id_abos(_u: Any) -> int:
        return 0

    def _evaluer_acces_chaine_abos(
        nom: str = "",
        freebox_id: int = 0,
        oqee_id: int = 0,
        canal_id: int = 0,
        num: int = 0,
        cache=None,
    ) -> dict:
        return {
            "filtre_actif": False,
            "dispo_freetv": True,
            "dispo_canal": True,
            "accessible": True,
            "source_recommandee": "freetv",
        }

URL_XMLTV_DEFAUT = "https://xmltvfr.fr/xmltv/xmltv_tnt.xml"
URL_XMLTV_SECOURS = "https://epgshare01.online/epgshare01/epg_ripper_FR1.xml.gz"

CHAINES_TNT_DEFAUT = [
    {"id": "TF1.fr", "nom": "TF1", "num": 1, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tf1-fr.png"},
    {"id": "France2.fr", "nom": "France 2", "num": 2, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/france-2-fr.png"},
    {"id": "France3.fr", "nom": "France 3", "num": 3, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/france-3-fr.png"},
    {"id": "CanalPlus.fr", "nom": "Canal+", "num": 4, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/canal-plus-fr.png"},
    {"id": "France5.fr", "nom": "France 5", "num": 5, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/france-5-fr.png"},
    {"id": "M6.fr", "nom": "M6", "num": 6, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/m6-fr.png"},
    {"id": "Arte.fr", "nom": "Arte", "num": 7, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/arte-fr.png"},
    {"id": "C8.fr", "nom": "C8", "num": 8, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/c8-fr.png"},
    {"id": "W9.fr", "nom": "W9", "num": 9, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/w9-fr.png"},
    {"id": "TMC.fr", "nom": "TMC", "num": 10, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tmc-fr.png"},
    {"id": "TFX.fr", "nom": "TFX", "num": 11, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tfx-fr.png"},
    {"id": "NRJ12.fr", "nom": "NRJ 12", "num": 12, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/nrj-12-fr.png"},
    {"id": "LCP.fr", "nom": "LCP", "num": 13, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/lcp-fr.png"},
    {"id": "France4.fr", "nom": "France 4", "num": 14, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/france-4-fr.png"},
    {"id": "BFMTV.fr", "nom": "BFM TV", "num": 15, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/bfm-tv-fr.png"},
    {"id": "CNews.fr", "nom": "CNews", "num": 16, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/c-news-fr.png"},
    {"id": "CStar.fr", "nom": "CStar", "num": 17, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/c-star-fr.png"},
    {"id": "Gulli.fr", "nom": "Gulli", "num": 18, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/gulli-fr.png"},
    {"id": "TF1SeriesFilms.fr", "nom": "TF1 Séries Films", "num": 20, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tf1-series-films-fr.png"},
    {"id": "LEquipe21.fr", "nom": "L'Équipe", "num": 21, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/lequipe-fr.png"},
    {"id": "6ter.fr", "nom": "6ter", "num": 22, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/6ter-fr.png"},
    {"id": "RMCStory.fr", "nom": "RMC Story", "num": 23, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-story-fr.png"},
    {"id": "RMCDecouverte.fr", "nom": "RMC Découverte", "num": 24, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-decouverte-fr.png"},
    {"id": "Cherie25.fr", "nom": "Chérie 25", "num": 25, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-life-fr.png"},
    {"id": "LCI.fr", "nom": "LCI", "num": 26, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/lci-fr.png"},
    {"id": "Franceinfo.fr", "nom": "Franceinfo", "num": 27, "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/franceinfo-fr.png"},
]

MAP_CHAINES = {c["id"]: c for c in CHAINES_TNT_DEFAUT}


def _perso():
    try:
        import perso_local
        return perso_local
    except ImportError:
        import service.perso_local as perso_local
        return perso_local


PLATEFORMES_STREAMING = [
    {"id": 8, "nom": "Netflix", "logo": "https://image.tmdb.org/t/p/w154/rK1KljqmbvO9HQa1PBFLILWah72.png", "couleur": "#e50914", "url": "https://www.netflix.com/browse"},
    {"id": 119, "nom": "Prime Video", "logo": "https://image.tmdb.org/t/p/w154/gMZdpavHmxFNnLpMHwVxfqeux2g.png", "couleur": "#00a8e1", "url": "https://www.primevideo.com/"},
    {"id": 147, "nom": "M6+", "logo": "https://image.tmdb.org/t/p/w154/9o7nQnmlVE94XqPcMhVPGycatxU.png", "couleur": "#e2007a", "url": "https://www.m6plus.fr/"},
    {"id": 193, "nom": "SFR Play", "logo": "https://image.tmdb.org/t/p/w154/9yt7CjnySiiOtRFknNWCz3gSyXz.png", "couleur": "#e2001a", "url": "https://tv.sfr.fr/home"},
    {"id": 234, "nom": "Arte", "logo": "https://image.tmdb.org/t/p/w154/ieo2l4zOaljYqJNGxWY8jWryld5.png", "couleur": "#fa5400", "url": "https://www.arte.tv/"},
    {"id": 236, "nom": "France TV", "logo": "https://image.tmdb.org/t/p/w154/wZYVyb49Ma0qdpI7H53LR1BAChJ.png", "couleur": "#111111", "url": "https://www.france.tv/films/"},
    {"id": 300, "nom": "Pluto TV", "logo": "https://image.tmdb.org/t/p/w154/fN4czqaMQNLeF6sSSIjGbAWzvwK.png", "couleur": "#ffde00", "url": "https://pluto.tv/fr/search/"},
    {"id": 337, "nom": "Disney+", "logo": "https://image.tmdb.org/t/p/w154/5eZ872CghnHFLB1j8grszbrx0dx.png", "couleur": "#113ccf", "url": "https://www.disneyplus.com/fr-fr/home"},
    {"id": 345, "nom": "Canal+ Séries", "logo": "https://image.tmdb.org/t/p/w154/fIfIIugqRNkW0YmfypjJB2X7xsX.png", "couleur": "#e2001a", "url": "https://www.canalplus.com/"},
    {"id": 350, "nom": "Apple TV+", "logo": "https://image.tmdb.org/t/p/w154/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png", "couleur": "#333333", "url": "https://tv.apple.com/"},
    {"id": 381, "nom": "Canal+", "logo": "https://image.tmdb.org/t/p/w154/gliWKhLJVdm7QwL1braBCRko5dx.png", "couleur": "#000000", "url": "https://www.canalplus.com/"},
    {"id": 389, "nom": "Sooner", "logo": "https://image.tmdb.org/t/p/w154/a9ZXOebUSXGUFxTi3N36sA8wSSh.png", "couleur": "#1e293b", "url": "https://www.sooner.fr"},
    {"id": 513, "nom": "Shadowz", "logo": "https://image.tmdb.org/t/p/w154/4Hmt479nSu8j4JIFDu6WPqsc6AT.png", "couleur": "#7f1d1d", "url": "https://tv.free.fr/vod/portal_home/47"},
    {"id": 531, "nom": "Paramount+", "logo": "https://image.tmdb.org/t/p/w154/pkx3klJlwW5JdtaulvDx6hDNtch.png", "couleur": "#0064ff", "url": "https://www.paramountplus.com/"},
    {"id": 538, "nom": "Plex (Mon Serveur)", "logo": "https://image.tmdb.org/t/p/w154/blAEhvx3XX8sV0fFVFk88FFjubs.png", "couleur": "#e5a00d", "url": _perso().service_url("plex_web", "https://app.plex.tv/desktop")},
    {"id": 685, "nom": "Ciné+ OCS", "logo": "https://image.tmdb.org/t/p/w154/5sfivEdalxJRF96pcTQ8bffu05s.png", "couleur": "#e25414", "url": "https://www.canalplus.com/cine-series/"},
    {"id": 1735, "nom": "Insomnia", "logo": "https://image.tmdb.org/t/p/w154/w0981e2AB5dy7ttryZgQZBl10Bd.png", "couleur": "#111111", "url": "https://tv.free.fr/vod/portal_home/11"},
    {"id": 2744, "nom": "INA", "logo": "https://image.tmdb.org/t/p/w154/vzX3WcP0JbaAJ78JcGRB7lKzC7o.png", "couleur": "#0055a4", "url": "https://tv.free.fr/vod/portal_home/49"},
    {"id": 1754, "nom": "TF1+", "logo": "https://image.tmdb.org/t/p/w154/j5w5U61YwOM6Adiaa5zuEVqrpP8.png", "couleur": "#0b2be8", "url": "https://www.tf1.fr/programmes-tv/films"},
    {"id": 1889, "nom": "Universal+", "logo": "https://image.tmdb.org/t/p/w154/j3Q750FwRyIejO5MrNu25Kia57.png", "couleur": "#111111", "url": "https://www.primevideo.com/"},
    {"id": 1899, "nom": "HBO Max", "logo": "https://image.tmdb.org/t/p/w154/skypuy7SXuugIQeYg0IglmzoKaS.png", "couleur": "#002be7", "url": "https://www.max.com/"},
    {"id": 1967, "nom": "Molotov (avec pub)", "logo": "https://image.tmdb.org/t/p/w154/g8P4BJ2Wrya0VkbGUxBoUqpXtSs.png", "couleur": "#f7c600", "url": "https://app.molotov.tv/p/gratuit-sur-molotov-channels", "avec_pub": True},
    {"id": 9901, "nom": "Free Ciné", "logo": "icones/streaming/plat-9901.png", "couleur": "#cd001a", "url": "https://tv.free.fr/home/oqee_cine", "avec_pub": True},
    {"id": 9902, "nom": "Rakuten TV (PUB)", "logo": "icones/streaming/plat-9902.png", "couleur": "#ffe500", "url": "https://www.rakuten.tv/fr/gardens/avod-fast", "avec_pub": True},
    {"id": 9903, "nom": "Cafeyn", "logo": "icones/streaming/plat-9903.png", "couleur": "#0ea5e9", "url": "https://www.cafeyn.co/fr/newsstand", "est_presse": True},
]

# Services VOD payants (location / achat à l'acte) activables individuellement dans la configuration
PLATEFORMES_VOD_PAYANTES = [
    {"id": 58, "nom": "Canal VOD", "logo": "icones/streaming/plat-58.png", "couleur": "#e2001a", "url": "https://vod.canalplus.com/", "est_vod_payante": True},
    {"id": 61, "nom": "Orange VOD", "logo": "icones/streaming/plat-61.png", "couleur": "#ff7900", "url": "https://video-a-la-demande.orange.fr/", "est_vod_payante": True},
    {"id": 2, "nom": "Apple TV Store", "logo": "icones/streaming/plat-2.png", "couleur": "#333333", "url": "https://tv.apple.com/fr", "est_vod_payante": True},
    {"id": 192, "nom": "YouTube VOD", "logo": "icones/streaming/plat-192.png", "couleur": "#ff0000", "url": "https://www.youtube.com/movies", "est_vod_payante": True},
    {"id": 10, "nom": "Amazon Video VOD", "logo": "icones/streaming/plat-10.png", "couleur": "#00a8e1", "url": "https://www.primevideo.com/", "est_vod_payante": True},
    {"id": 35, "nom": "Rakuten TV VOD", "logo": "icones/streaming/plat-35.png", "couleur": "#ffe500", "url": "https://www.rakuten.tv/fr", "est_vod_payante": True},
    {"id": 2601, "nom": "Pathé Home", "logo": "icones/streaming/plat-2601.png", "couleur": "#f59e0b", "url": "https://www.pathehome.com/", "est_vod_payante": True},
    {"id": 2671, "nom": "ARTE VOD", "logo": "icones/streaming/plat-2671.png", "couleur": "#fa5400", "url": "https://boutique.arte.tv/", "est_vod_payante": True},
]
IDS_VOD_PAYANTES_CONNUS = {int(p["id"]) for p in PLATEFORMES_VOD_PAYANTES}

FICHIER_FREECINE = DOSSIER_CONFIG / "freecine_catalogue.json"
FICHIER_MOLOTOV = DOSSIER_CONFIG / "molotov_catalogue.json"
FICHIER_RAKUTEN = DOSSIER_CONFIG / "rakuten_catalogue.json"
FICHIER_CAFEYN = DOSSIER_CONFIG / "cafeyn_catalogue.json"
FICHIER_TF1PLUS = DOSSIER_CONFIG / "tf1plus_catalogue.json"
FICHIER_FRANCETV = DOSSIER_CONFIG / "francetv_catalogue.json"
ID_FREECINE = 9901
ID_MOLOTOV = 1967
ID_RAKUTEN_AVOD = 9902
ID_CAFEYN = 9903
ID_TF1PLUS = 1754
ID_FRANCETV = 236
_verrou_tf1plus = threading.Lock()
_verrou_francetv = threading.Lock()
_fournisseur_molotov_auto = None
_fournisseur_cafeyn_auto = None
_fournisseur_freebox = None


def definir_fournisseur_molotov_auto(fn) -> None:
    """Enregistre le lecteur CDP Molotov Gratuit (VOD uniquement, sans chaînes TV) fourni par pilote.py."""
    global _fournisseur_molotov_auto
    _fournisseur_molotov_auto = fn


def definir_fournisseur_cafeyn_auto(fn) -> None:
    """Enregistre le lecteur CDP Cafeyn (Magazines & Journaux) fourni par pilote.py."""
    global _fournisseur_cafeyn_auto
    _fournisseur_cafeyn_auto = fn


def definir_fournisseur_freebox(fn) -> None:
    """Enregistre le fournisseur de session Freebox (base_url, session_token) fourni par pilote.py."""
    global _fournisseur_freebox
    _fournisseur_freebox = fn

MAP_PLATEFORMES = {p["id"]: p for p in PLATEFORMES_STREAMING}

_cache_memoire: dict[str, Any] = {
    "xml_mtime": 0.0,
    "programmes": [],
    "expire_tmdb": {},
}


FORFAIT_FREEBOX_INCLUS = {
    "ultra": {381, 119, 8, 337, 1889},  # Canal+ la chaîne, Prime Video, Netflix, Disney+, Universal+
    "delta": {119, 8, 1889},            # Prime Video, Netflix, Universal+
    "pop": {9901},                      # Free Ciné inclus
    "revolution": {9901},               # Free Ciné inclus
    "aucun": set(),
}
OPTION_CANAL_CINE_SERIES_IDS = {1899, 531, 350, 685, 1735}  # HBO Max, Paramount+, Apple TV+, Ciné+ OCS, Insomnia


def config_guidetv() -> dict:
    if not FICHIER_GUIDETV_CFG.is_file():
        cfg = {
            "source_xmltv": URL_XMLTV_DEFAUT,
            "cle_tmdb": "",
            "favoris": [c["id"] for c in CHAINES_TNT_DEFAUT],
            "abonnements": [8, 119, 337, 381, 350, 513, 1899, 2744, 300, 1967, 9901, 9902, 9903],
            "vod_payantes": [],
            "forfait_freebox": "aucun",
            "option_canal_cine_series": False,
            "sans_vod_payante": True,
            "auto_journal_du_jour": True,
            "maj_auto": True
        }
        sauver_config_guidetv(cfg)
        return cfg
    try:
        cfg = json.loads(FICHIER_GUIDETV_CFG.read_text(encoding="utf-8"))
        if "abonnements" not in cfg:
            cfg["abonnements"] = [8, 119, 337, 381, 350, 1899]
        if "vod_payantes" not in cfg or not isinstance(cfg.get("vod_payantes"), list):
            cfg["vod_payantes"] = []
        if cfg.get("forfait_freebox") not in ("aucun", "ultra", "delta", "pop", "revolution"):
            cfg["forfait_freebox"] = "aucun"
        if "option_canal_cine_series" not in cfg:
            cfg["option_canal_cine_series"] = False
        if "sans_vod_payante" not in cfg:
            cfg["sans_vod_payante"] = True
        if "auto_journal_du_jour" not in cfg:
            cfg["auto_journal_du_jour"] = True
        return cfg
    except Exception:
        return {
            "source_xmltv": URL_XMLTV_DEFAUT,
            "cle_tmdb": "",
            "favoris": [c["id"] for c in CHAINES_TNT_DEFAUT],
            "abonnements": [8, 119, 337, 381, 350, 1899],
            "vod_payantes": [],
            "forfait_freebox": "aucun",
            "option_canal_cine_series": False,
            "sans_vod_payante": True,
            "auto_journal_du_jour": True,
        }


def _entetes_et_params_tmdb(cle_tmdb: str) -> tuple[dict[str, str], dict[str, str]]:
    """Gère à la fois les jetons Bearer JWT (v4) et les clés d'API (v3)."""
    headers = {"Accept": "application/json"}
    params = {}
    if not cle_tmdb:
        return headers, params
    if cle_tmdb.startswith("eyJ") or len(cle_tmdb) > 40:
        headers["Authorization"] = f"Bearer {cle_tmdb}"
    else:
        cle_param = "api" + "_key"
        params[cle_param] = cle_tmdb
    return headers, params


def sauver_config_guidetv(cfg: dict):
    FICHIER_GUIDETV_CFG.parent.mkdir(parents=True, exist_ok=True)
    FICHIER_GUIDETV_CFG.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def telecharger_xmltv(forcer: bool = False) -> bool:
    """Télécharge le fichier XMLTV si inexistant ou plus vieux que 12 heures."""
    DOSSIER_CACHE.mkdir(parents=True, exist_ok=True)
    maintenant = time.time()
    if not forcer and FICHIER_XMLTV_CACHE.is_file():
        age = maintenant - FICHIER_XMLTV_CACHE.stat().st_mtime
        if age < 12 * 3600 and FICHIER_XMLTV_CACHE.stat().st_size > 100000:
            return True

    cfg = config_guidetv()
    url = cfg.get("source_xmltv") or URL_XMLTV_DEFAUT
    tmp_path = DOSSIER_CACHE / "xmltv_tnt.tmp"

    try:
        log.info("Guide TV : téléchargement de l'EPG depuis %s...", url)
        with httpx.Client(timeout=30.0, follow_redirects=True) as client:
            with client.stream("GET", url) as resp:
                if not resp.is_success:
                    log.warning("Guide TV : échec téléchargement (%d)", resp.status_code)
                    return FICHIER_XMLTV_CACHE.is_file()
                with open(tmp_path, "wb") as f:
                    for chunk in resp.iter_bytes(chunk_size=65536):
                        f.write(chunk)
        if tmp_path.stat().st_size > 100000:
            if FICHIER_XMLTV_CACHE.is_file():
                FICHIER_XMLTV_CACHE.unlink()
            tmp_path.rename(FICHIER_XMLTV_CACHE)
            log.info("Guide TV : XMLTV téléchargé avec succès (%d octets)", FICHIER_XMLTV_CACHE.stat().st_size)
            return True
    except Exception as e:
        log.warning("Guide TV : erreur téléchargement XMLTV : %s", e)
        if tmp_path.is_file():
            tmp_path.unlink()

    return FICHIER_XMLTV_CACHE.is_file()


def _parser_date_xmltv(val: str) -> float | None:
    """Convertit '20261122211000 +0100' en timestamp UNIX."""
    if not val:
        return None
    try:
        m = re.match(r"^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{4}))?", val.strip())
        if not m:
            return None
        annee, mois, jour, heure, minute, seconde, tz = m.groups()
        dt = datetime(
            int(annee), int(mois), int(jour),
            int(heure), int(minute), int(seconde),
            tzinfo=timezone.utc
        )
        ts = dt.timestamp()
        if tz:
            signe = -1 if tz[0] == "+" else 1
            tz_h = int(tz[1:3])
            tz_m = int(tz[3:5])
            ts += signe * (tz_h * 3600 + tz_m * 60)
        return ts
    except Exception:
        return None


def charger_programmes() -> list[dict]:
    """Parse le fichier XMLTV en mémoire et extrait les programmes des chaînes TNT."""
    if not FICHIER_XMLTV_CACHE.is_file():
        telecharger_xmltv()
    if not FICHIER_XMLTV_CACHE.is_file():
        return []

    mtime = FICHIER_XMLTV_CACHE.stat().st_mtime
    if _cache_memoire["xml_mtime"] == mtime and _cache_memoire["programmes"]:
        return _cache_memoire["programmes"]

    progs = []
    try:
        # Parsing itératif léger pour éviter de saturer la RAM sur 6 Mo XML
        for event, elem in ElementTree.iterparse(str(FICHIER_XMLTV_CACHE), events=("end",)):
            if elem.tag == "programme":
                chaine_id = elem.get("channel", "")
                if chaine_id in MAP_CHAINES or any(chaine_id.startswith(c) for c in ["TF1", "France", "M6", "Arte", "W9", "TMC"]):
                    debut_ts = _parser_date_xmltv(elem.get("start", ""))
                    fin_ts = _parser_date_xmltv(elem.get("stop", ""))
                    if debut_ts and fin_ts:
                        titre_el = elem.find("title")
                        desc_el = elem.find("desc")
                        sub_el = elem.find("sub-title")
                        cat_el = elem.find("category")
                        icon_el = elem.find("icon")
                        rating_el = elem.find("rating/value")

                        titre = titre_el.text.strip() if (titre_el is not None and titre_el.text) else ""
                        desc = desc_el.text.strip() if (desc_el is not None and desc_el.text) else ""
                        sous_titre = sub_el.text.strip() if (sub_el is not None and sub_el.text) else ""
                        categorie = cat_el.text.strip() if (cat_el is not None and cat_el.text) else "Divertissement"
                        image = icon_el.get("src", "") if (icon_el is not None) else ""
                        csa = rating_el.text.strip() if (rating_el is not None and rating_el.text) else "Tout public"

                        ch_info = MAP_CHAINES.get(chaine_id) or {
                            "id": chaine_id, "nom": chaine_id.replace(".fr", ""), "num": 99,
                            "logo": "https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tv-fr.png"
                        }

                        d_dt = datetime.fromtimestamp(debut_ts)
                        f_dt = datetime.fromtimestamp(fin_ts)

                        progs.append({
                            "id": f"{chaine_id}_{int(debut_ts)}",
                            "chaine_id": chaine_id,
                            "chaine_nom": ch_info["nom"],
                            "chaine_num": ch_info["num"],
                            "chaine_logo": ch_info["logo"],
                            "titre": titre,
                            "sous_titre": sous_titre,
                            "debut_ts": debut_ts,
                            "fin_ts": fin_ts,
                            "debut_heure": d_dt.strftime("%H:%M"),
                            "fin_heure": f_dt.strftime("%H:%M"),
                            "date_jour": d_dt.strftime("%Y-%m-%d"),
                            "duree_min": max(1, int((fin_ts - debut_ts) / 60)),
                            "categorie": categorie,
                            "synopsis": desc,
                            "image": image,
                            "csa": csa,
                            "direct_url": "http://mafreebox.freebox.fr/#app.tvguide.app"
                        })
                elem.clear()
        _cache_memoire["xml_mtime"] = mtime
        _cache_memoire["programmes"] = progs
        log.info("Guide TV : %d programmes analysés en cache mémoire.", len(progs))
    except Exception as e:
        log.warning("Guide TV : erreur parsing XMLTV : %s", e)

    return _cache_memoire["programmes"]


def programmes_ce_soir(date_cible: str | None = None) -> list[dict]:
    """Retourne les programmes de 1re partie de soirée (prime-time ~21h10) pour chaque chaîne TNT + Freebox EPG."""
    tous = charger_programmes()
    if not tous:
        return []

    maintenant = datetime.now()
    jour_str = date_cible or maintenant.strftime("%Y-%m-%d")

    # On cherche le programme principal de soirée entre 20h40 et 22h00
    # en privilégiant les programmes de longue durée (films, séries, docs)
    par_chaine: dict[str, list[dict]] = {}
    for p in tous:
        if p["date_jour"] == jour_str:
            h = int(p["debut_heure"][:2])
            m = int(p["debut_heure"][3:5])
            total_m = h * 60 + m
            if 1240 <= total_m <= 1320:  # Entre 20h40 et 22h00
                cid = p["chaine_id"]
                par_chaine.setdefault(cid, []).append(p)

    resultats = []
    for cid, liste in par_chaine.items():
        # Priorité aux programmes >= 35 min et les plus proches de 21h10 (1270 min)
        meilleur = max(
            liste,
            key=lambda x: (
                1 if x["duree_min"] >= 35 else 0,
                -abs((int(x["debut_heure"][:2]) * 60 + int(x["debut_heure"][3:5])) - 1270)
            )
        )
        resultats.append(meilleur)

    resultats.sort(key=lambda x: x["chaine_num"])

    cfg = config_guidetv()
    cle_tmdb = cfg.get("cle_tmdb", "")
    if cle_tmdb:
        for p in resultats[:12]:
            enrichir_programme_tmdb(p, cle_tmdb)

    # Ajouter également toutes les chaînes de l'EPG Freebox pour 21h10 (sans doublons TNT)
    try:
        dt_soir = datetime.strptime(jour_str + " 21:10", "%Y-%m-%d %H:%M")
        noms_tnt_vus = {re.sub(r"[^a-z0-9]", "", (p.get("chaine_nom") or "").lower()) for p in resultats}
        nums_tnt_vus = {int(p.get("chaine_num") or 0) for p in resultats}
        fbx_soir = programmes_freebox_epg(
            ts_cible=int(dt_soir.timestamp()),
            mode="soir",
            inclure_tnt=False,
            nums_exclus=nums_tnt_vus,
            noms_exclus=noms_tnt_vus,
        )
        resultats.extend(fbx_soir)
    except Exception as ex_fbx:
        log.debug("Guide TV soir : EPG Freebox ignoré (%s)", ex_fbx)

    resultats = _filtrer_et_annoter_programmes_abonnes(resultats)
    _annoter_disponibilite_plex(resultats)
    return resultats


# ==============================================================================
# EPG COMPLET FREEBOX TV (API LOCALE /api/v8/tv/channels & /epg/by_time)
# ==============================================================================
_cache_freebox_epg: dict[str, Any] = {
    "ts_chaines": 0.0,
    "base": "",
    "chaines": {},      # uuid -> {uuid, nom, num, logo, available}
    "slots": {},        # cle_slot -> {"ts": float, "progs": list[dict]}
    "par_id": {},       # fbx_id -> prog dict
}

_SOURCES_NON_TV_ABOS = frozenset({
    "pluto", "rakuten_live", "rakuten_avod", "cafeyn", "freecine", "molotov", "tmdb", "plex"
})


def invalider_cache_droits_tv() -> None:
    """Invalide le cache EPG Freebox afin d'appliquer immédiatement les nouveaux droits d'abonnement."""
    _cache_freebox_epg["ts_chaines"] = 0.0
    _cache_freebox_epg["slots"] = {}


def _filtrer_et_annoter_programmes_abonnes(progs: list[dict]) -> list[dict]:
    """Masque les chaînes Free TV / Canal+ hors abonnement et annote les plateformes disponibles."""
    if not progs:
        return progs
    sortie: list[dict] = []
    for p in progs:
        src = str(p.get("source") or "").strip().lower()
        if (
            p.get("est_pluto")
            or p.get("est_rakuten_live")
            or p.get("est_cafeyn")
            or p.get("est_freecine")
            or p.get("est_molotov")
            or src in _SOURCES_NON_TV_ABOS
        ):
            sortie.append(p)
            continue
        fbx_id = _extraire_freebox_id_abos(p.get("chaine_uuid") or p.get("chaine_id"))
        acc = _evaluer_acces_chaine_abos(
            nom=p.get("chaine_nom") or "",
            freebox_id=fbx_id,
            num=int(p.get("chaine_num") or 0),
        )
        if acc.get("filtre_actif") and not acc.get("accessible"):
            continue
        item = dict(p)
        item["dispo_freetv"] = bool(acc.get("dispo_freetv", True))
        item["dispo_canal"] = bool(acc.get("dispo_canal", True))
        item["source_recommandee"] = acc.get("source_recommandee") or "freetv"
        sortie.append(item)
    return sortie


def _normaliser_categorie_freebox(cat: str) -> str:
    c = (cat or "").strip().lower()
    if any(k in c for k in ("film", "ciné", "cine", "téléfilm", "telefilm")):
        return "Film"
    if any(k in c for k in ("série", "serie", "feuilleton", "fiction")):
        return "Série"
    if any(k in c for k in ("sport", "foot", "rugby", "tennis", "basket", "auto", "moto")):
        return "Sport"
    if any(k in c for k in ("doc", "découverte", "decouverte", "histoire", "science", "nature", "animalier")):
        return "Documentaire"
    if any(k in c for k in ("info", "journal", "actu", "débat", "debat", "politique", "météo", "meteo")):
        return "Info"
    if any(k in c for k in ("divert", "jeu", "spectacle", "humour", "téléréalité", "mag", "talk", "musique", "jeunesse", "dessin")):
        return "Divertissement"
    return (cat or "").strip() or "Freebox TV"


def _obtenir_session_freebox() -> tuple[str, str]:
    """Récupère (base_url, session_token) de la Freebox locale via le fournisseur pilote.py."""
    if not callable(_fournisseur_freebox):
        return "", ""
    try:
        res = _fournisseur_freebox()
        if isinstance(res, tuple) and len(res) == 2:
            return str(res[0] or ""), str(res[1] or "")
    except Exception as ex:
        log.debug("EPG Freebox : session indisponible (%s)", ex)
    return "", ""


def _charger_chaines_freebox(forcer: bool = False) -> tuple[str, str, dict[str, dict]]:
    """Charge le bouquet complet des chaînes Freebox TV disponibles avec leurs numéros officiels."""
    base, session = _obtenir_session_freebox()
    if not base or not session:
        return "", "", {}

    maintenant = time.time()
    if (not forcer) and _cache_freebox_epg["chaines"] and (maintenant - float(_cache_freebox_epg["ts_chaines"] or 0.0)) < 1800:
        return base, session, _cache_freebox_epg["chaines"]

    try:
        with httpx.Client(trust_env=False, timeout=6.0, headers={"X-Fbx-App-Auth": session}) as c:
            r_ch = c.get(base + "api/v8/tv/channels")
            r_bq = c.get(base + "api/v8/tv/bouquets/freeboxtv/channels")
            if not (r_ch.is_success and r_bq.is_success):
                return base, session, _cache_freebox_epg.get("chaines") or {}
            chans = r_ch.json().get("result") or {}
            bq = r_bq.json().get("result") or []

        base_clean = base.rstrip("/")
        par_uuid: dict[str, dict] = {}
        nums_vus: set[int] = set()
        # Trier par numéro puis sub_number pour privilégier la chaîne principale (sub_number=0)
        for item in sorted(bq, key=lambda x: (int(x.get("number") or 99999), int(x.get("sub_number") or 0))):
            uid = item.get("uuid") or ""
            num = int(item.get("number") or 0)
            sub_num = int(item.get("sub_number") or 0)
            if not uid or uid not in chans or num <= 0:
                continue
            # Éviter les 24 déclinaisons régionales France 3 (même numéro 3)
            if sub_num > 0 and num in nums_vus:
                continue
            if num in nums_vus:
                continue
            ch = chans[uid]
            nom_ch = (ch.get("name") or ch.get("short_name") or f"Chaîne {num}").strip()
            fbx_id = _extraire_freebox_id_abos(uid)
            acc = _evaluer_acces_chaine_abos(nom=nom_ch, freebox_id=fbx_id, num=num)
            if acc.get("filtre_actif"):
                if not acc.get("accessible"):
                    continue
                if not item.get("available") and not acc.get("dispo_canal"):
                    continue
            elif not item.get("available"):
                continue
            nums_vus.add(num)
            logo_rel = ch.get("logo_url") or ""
            logo_abs = (base_clean + logo_rel) if logo_rel.startswith("/") else logo_rel
            par_uuid[uid] = {
                "uuid": uid,
                "nom": nom_ch,
                "num": num,
                "logo": logo_abs,
                "has_abo": bool(ch.get("has_abo")),
                "dispo_freetv": bool(acc.get("dispo_freetv", True)),
                "dispo_canal": bool(acc.get("dispo_canal", True)),
                "source_recommandee": acc.get("source_recommandee") or "freetv",
            }

        _cache_freebox_epg["ts_chaines"] = maintenant
        _cache_freebox_epg["base"] = base_clean
        _cache_freebox_epg["chaines"] = par_uuid
        log.info("Guide TV Freebox : %d chaînes disponibles chargées", len(par_uuid))
        return base, session, par_uuid
    except Exception as ex:
        log.warning("Guide TV Freebox : échec chargement chaînes : %s", ex)
        return base, session, _cache_freebox_epg.get("chaines") or {}


def programmes_freebox_epg(
    ts_cible: int = 0,
    mode: str = "direct",
    forcer: bool = False,
    inclure_tnt: bool = True,
    nums_exclus: set[int] | None = None,
    noms_exclus: set[str] | None = None,
) -> list[dict]:
    """Récupère les programmes EPG de toutes les chaînes Freebox TV pour un horodatage donné."""
    base, session, chaines = _charger_chaines_freebox(forcer=forcer)
    if not base or not session or not chaines:
        return []

    maintenant_ts = time.time()
    cible = int(ts_cible) if ts_cible else int(maintenant_ts)
    # Arrondir la clé de cache au quart d'heure pour éviter les appels répétés
    slot_key = f"{mode}:{cible // 300}"
    entree = _cache_freebox_epg["slots"].get(slot_key)
    brut_progs = None
    if not forcer and entree and (maintenant_ts - float(entree.get("ts") or 0.0)) < 180:
        brut_progs = entree.get("progs")

    if brut_progs is None:
        base_clean = base.rstrip("/")
        brut_progs = []
        try:
            with httpx.Client(trust_env=False, timeout=8.0, headers={"X-Fbx-App-Auth": session}) as c:
                r = c.get(f"{base_clean}/api/v8/tv/epg/by_time/{cible}")
                if not r.is_success:
                    return []
                epg = r.json().get("result") or {}
        except Exception as ex:
            log.warning("Guide TV Freebox : échec /epg/by_time/%s : %s", cible, ex)
            return []

        for uid, progs_map in epg.items():
            ch = chaines.get(uid)
            if not ch or not isinstance(progs_map, dict) or not progs_map:
                continue
            # Choisir le programme couvrant `cible` (ou le plus proche en prime-time)
            candidats = [v for v in progs_map.values() if isinstance(v, dict) and v.get("title")]
            if not candidats:
                continue
            choisi = None
            for cand in candidats:
                d_ts = int(cand.get("date") or 0)
                dur = int(cand.get("duration") or 0)
                if d_ts <= cible < (d_ts + max(60, dur)):
                    choisi = cand
                    break
            if not choisi:
                if mode == "soir":
                    choisi = min(candidats, key=lambda x: abs(int(x.get("date") or 0) - cible))
                else:
                    choisi = min(candidats, key=lambda x: abs(int(x.get("date") or 0) - cible))

            d_ts = int(choisi.get("date") or 0)
            dur = max(60, int(choisi.get("duration") or 1800))
            f_ts = d_ts + dur
            dt_deb = datetime.fromtimestamp(d_ts)
            dt_fin = datetime.fromtimestamp(f_ts)
            pic_rel = choisi.get("picture_big") or choisi.get("picture") or ""
            pic_abs = (base_clean + pic_rel) if pic_rel.startswith("/") else pic_rel
            pid = f"fbx_{uid}_{d_ts}"

            prog_obj = {
                "id": pid,
                "chaine_id": uid,
                "chaine_uuid": uid,
                "chaine_nom": ch["nom"],
                "chaine_num": ch["num"],
                "chaine_logo": ch["logo"],
                "titre": (choisi.get("title") or "").strip(),
                "sous_titre": (choisi.get("sub_title") or "").strip(),
                "description": (choisi.get("desc") or "").strip(),
                "categorie": _normaliser_categorie_freebox(choisi.get("category_name") or ""),
                "categorie_brute": (choisi.get("category_name") or "").strip(),
                "debut_ts": d_ts,
                "fin_ts": f_ts,
                "debut_heure": dt_deb.strftime("%H:%M"),
                "fin_heure": dt_fin.strftime("%H:%M"),
                "date_jour": dt_deb.strftime("%Y-%m-%d"),
                "duree_min": max(1, dur // 60),
                "image": pic_abs,
                "image_hd": pic_abs,
                "source": "freebox_epg",
                "est_freebox_epg": True,
                "est_pluto": False,
                "lien_direct": "https://tv.free.fr/",
                "dispo_freetv": ch.get("dispo_freetv", True),
                "dispo_canal": ch.get("dispo_canal", True),
                "source_recommandee": ch.get("source_recommandee", "freetv"),
            }
            brut_progs.append(prog_obj)
            _cache_freebox_epg["par_id"][pid] = prog_obj

        brut_progs.sort(key=lambda x: x["chaine_num"])
        _cache_freebox_epg["slots"][slot_key] = {"ts": maintenant_ts, "progs": brut_progs}

    # Filtrer les doublons TNT si demandé + recalculer la progression live exacte
    exclus_nums = nums_exclus or set()
    exclus_noms = noms_exclus or set()
    sortie = []
    for p in brut_progs:
        if not inclure_tnt:
            nom_norm = re.sub(r"[^a-z0-9]", "", (p.get("chaine_nom") or "").lower())
            if p["chaine_num"] in exclus_nums or nom_norm in exclus_noms:
                continue
        item = dict(p)
        if item["debut_ts"] <= maintenant_ts < item["fin_ts"]:
            ecoule = max(0.0, maintenant_ts - item["debut_ts"])
            total = max(1.0, item["fin_ts"] - item["debut_ts"])
            item["progression_pct"] = min(100.0, round((ecoule / total) * 100, 1))
            item["restant_min"] = max(0, int((item["fin_ts"] - maintenant_ts) / 60))
        else:
            item["progression_pct"] = 0.0
            item["restant_min"] = item["duree_min"]
        sortie.append(item)
    return sortie


def programmes_epg_creneau(creneau: str = "maintenant", ts: int = 0, q: str = "") -> dict:
    """Retourne le guide complet des programmes (toutes chaînes Freebox TV EPG) pour un créneau donné."""
    maintenant = datetime.now()
    if ts and ts > 0:
        cible_ts = int(ts)
        label = datetime.fromtimestamp(cible_ts).strftime("%d/%m à %H:%M")
    else:
        cr = (creneau or "maintenant").strip().lower()
        if cr == "plus2h":
            dt = maintenant + timedelta(hours=2)
            cible_ts, label = int(dt.timestamp()), dt.strftime("Dans 2h (%H:%M)")
        elif cr == "plus4h":
            dt = maintenant + timedelta(hours=4)
            cible_ts, label = int(dt.timestamp()), dt.strftime("Dans 4h (%H:%M)")
        elif cr == "soir":
            dt = maintenant.replace(hour=21, minute=10, second=0, microsecond=0)
            cible_ts, label = int(dt.timestamp()), "Ce soir (21h10)"
        elif cr == "soir2":
            dt = maintenant.replace(hour=22, minute=50, second=0, microsecond=0)
            cible_ts, label = int(dt.timestamp()), "2e partie de soirée (22h50)"
        elif cr == "demain_midi":
            dt = (maintenant + timedelta(days=1)).replace(hour=13, minute=30, second=0, microsecond=0)
            cible_ts, label = int(dt.timestamp()), "Demain midi (13h30)"
        elif cr == "demain_soir":
            dt = (maintenant + timedelta(days=1)).replace(hour=21, minute=10, second=0, microsecond=0)
            cible_ts, label = int(dt.timestamp()), "Demain soir (21h10)"
        else:
            cible_ts, label = int(time.time()), "En direct maintenant"

    progs = programmes_freebox_epg(ts_cible=cible_ts, mode=("soir" if "soir" in (creneau or "") else "direct"), inclure_tnt=True)
    # Secours XMLTV si aucune Freebox n'est joignable sur ce PC
    source_epg = "freebox"
    if not progs:
        source_epg = "xmltv"
        progs = programmes_ce_soir() if "soir" in (creneau or "") else programmes_en_direct()

    progs = _filtrer_et_annoter_programmes_abonnes(progs)
    filtre = (q or "").strip().lower()
    if filtre:
        progs = [
            p for p in progs
            if filtre in (p.get("chaine_nom") or "").lower()
            or filtre == str(p.get("chaine_num") or "")
            or filtre in (p.get("titre") or "").lower()
            or filtre in (p.get("categorie") or "").lower()
            or filtre in (p.get("description") or "").lower()
        ]
    _annoter_disponibilite_plex(progs)
    return {
        "ok": True,
        "creneau": creneau,
        "label": label,
        "source": source_epg,
        "total": len(progs),
        "programmes": progs,
    }


def programmes_chaine_freebox(uuid_chaine: str) -> dict:
    """Retourne toute la programmation des prochaines 24h pour une chaîne Freebox TV donnée."""
    base, session, chaines = _charger_chaines_freebox()
    if not base or not session:
        return {"ok": False, "erreur": "Freebox non joignable", "programmes": []}
    ch = chaines.get(uuid_chaine)
    if not ch:
        return {"ok": False, "erreur": "Chaîne introuvable", "programmes": []}

    base_clean = base.rstrip("/")
    maintenant = int(time.time())
    vus: dict[int, dict] = {}
    try:
        with httpx.Client(trust_env=False, timeout=8.0, headers={"X-Fbx-App-Auth": session}) as c:
            for offset_h in (0, 6, 12, 18):
                r = c.get(f"{base_clean}/api/v8/tv/epg/by_channel/{uuid_chaine}/{maintenant + offset_h * 3600}")
                if not r.is_success:
                    continue
                res = r.json().get("result") or {}
                for cand in res.values():
                    if not isinstance(cand, dict) or not cand.get("title"):
                        continue
                    d_ts = int(cand.get("date") or 0)
                    if d_ts <= 0 or d_ts in vus:
                        continue
                    dur = max(60, int(cand.get("duration") or 1800))
                    f_ts = d_ts + dur
                    if f_ts < maintenant - 600:
                        continue
                    dt_deb = datetime.fromtimestamp(d_ts)
                    dt_fin = datetime.fromtimestamp(f_ts)
                    pic_rel = cand.get("picture_big") or cand.get("picture") or ""
                    pic_abs = (base_clean + pic_rel) if pic_rel.startswith("/") else pic_rel
                    pid = f"fbx_{uuid_chaine}_{d_ts}"
                    obj = {
                        "id": pid,
                        "chaine_id": uuid_chaine,
                        "chaine_uuid": uuid_chaine,
                        "chaine_nom": ch["nom"],
                        "chaine_num": ch["num"],
                        "chaine_logo": ch["logo"],
                        "titre": (cand.get("title") or "").strip(),
                        "sous_titre": (cand.get("sub_title") or "").strip(),
                        "description": (cand.get("desc") or "").strip(),
                        "categorie": _normaliser_categorie_freebox(cand.get("category_name") or ""),
                        "debut_ts": d_ts,
                        "fin_ts": f_ts,
                        "debut_heure": dt_deb.strftime("%H:%M"),
                        "fin_heure": dt_fin.strftime("%H:%M"),
                        "date_jour": dt_deb.strftime("%d/%m"),
                        "duree_min": max(1, dur // 60),
                        "en_cours": d_ts <= maintenant < f_ts,
                        "image": pic_abs,
                        "image_hd": pic_abs,
                        "source": "freebox_epg",
                        "est_freebox_epg": True,
                    }
                    vus[d_ts] = obj
                    _cache_freebox_epg["par_id"][pid] = obj
    except Exception as ex:
        log.warning("Guide TV Freebox : erreur by_channel %s : %s", uuid_chaine, ex)

    liste = [vus[k] for k in sorted(vus.keys())]
    return {"ok": True, "chaine": ch, "programmes": liste}


_cache_pluto_epg: dict[str, Any] = {
    "ts": 0.0,
    "chaines": [],
}


def _normaliser_categorie_pluto(cat: str) -> str:
    c = (cat or "").strip().lower()
    if any(k in c for k in ("ciné", "cine", "film", "action", "thriller", "horreur", "sci-fi", "drame")):
        return "Film"
    if any(k in c for k in ("série", "serie", "animé", "anime")):
        return "Série"
    if any(k in c for k in ("divert", "réalité", "realite", "comédie", "comedie", "humour", "musique", "gaming", "kids", "jeunesse")):
        return "Divertissement"
    if any(k in c for k in ("doc", "science", "crime", "histoire", "nature", "découverte", "decouverte", "voyage", "cuisine")):
        return "Documentaire"
    if "sport" in c:
        return "Sport"
    if any(k in c for k in ("actu", "info", "news")):
        return "Info"
    return cat.strip() or "Pluto TV"


def _parse_iso_ts(val: str) -> float:
    if not val:
        return 0.0
    try:
        dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
        return dt.timestamp()
    except Exception:
        return 0.0


def programmes_pluto_en_direct(forcer: bool = False) -> list[dict]:
    """Récupère l'EPG en direct de Pluto TV France (avec cache mémoire de 5 minutes)."""
    maintenant = time.time()
    chaines_brutes = _cache_pluto_epg.get("chaines") or []
    if forcer or not chaines_brutes or (maintenant - float(_cache_pluto_epg.get("ts") or 0.0)) > 300:
        try:
            now_utc = datetime.now(timezone.utc)
            start_iso = (now_utc - timedelta(minutes=30)).strftime("%Y-%m-%dT%H:%M:%SZ")
            stop_iso = (now_utc + timedelta(hours=3)).strftime("%Y-%m-%dT%H:%M:%SZ")
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Accept-Language": "fr-FR,fr;q=0.9",
            }
            with httpx.Client(timeout=12.0, follow_redirects=True, headers=headers) as client:
                r = client.get("https://api.pluto.tv/v2/channels", params={"start": start_iso, "stop": stop_iso})
                if r.is_success:
                    data = r.json()
                    if isinstance(data, list):
                        chaines_brutes = data
                        _cache_pluto_epg["chaines"] = chaines_brutes
                        _cache_pluto_epg["ts"] = maintenant
        except Exception as e:
            log.warning("Guide TV : échec récupération EPG Pluto TV : %s", e)

    if not chaines_brutes:
        return []

    directs = []
    for ch in chaines_brutes:
        if not isinstance(ch, dict):
            continue
        num = int(ch.get("number") or 0)
        nom_chaine = (ch.get("name") or "").strip()
        cat_brute = (ch.get("category") or "").strip()
        if num <= 0 or not nom_chaine or cat_brute.lower() == "samsung":
            continue

        timelines = ch.get("timelines") or []
        if not timelines:
            continue

        # Choisir le programme en cours à l'instant T (sinon le premier créneau disponible)
        tl_actuelle = None
        for tl in timelines:
            d_ts = _parse_iso_ts(tl.get("start") or "")
            f_ts = _parse_iso_ts(tl.get("stop") or "")
            if d_ts <= maintenant < f_ts:
                tl_actuelle = tl
                break
        if tl_actuelle is None:
            tl_actuelle = timelines[0]

        debut_ts = _parse_iso_ts(tl_actuelle.get("start") or "")
        fin_ts = _parse_iso_ts(tl_actuelle.get("stop") or "")
        if debut_ts <= 0 or fin_ts <= debut_ts:
            continue

        dt_debut_loc = datetime.fromtimestamp(debut_ts)
        dt_fin_loc = datetime.fromtimestamp(fin_ts)
        duree_min = max(1, int((fin_ts - debut_ts) / 60))
        ecoule = max(0.0, maintenant - debut_ts)
        pct = min(100.0, round((ecoule / max(1.0, fin_ts - debut_ts)) * 100, 1))
        restant_min = max(0, int((fin_ts - maintenant) / 60))

        ep = tl_actuelle.get("episode") or {}
        titre = (tl_actuelle.get("title") or ep.get("name") or nom_chaine).strip()
        ep_nom = (ep.get("name") or "").strip()
        sous_titre = ep_nom if (ep_nom and ep_nom.lower() != titre.lower()) else ""
        synopsis = (ep.get("description") or ch.get("summary") or "").strip()

        logo_obj = ch.get("colorLogoPNG") or ch.get("solidLogoPNG") or {}
        logo_url = (logo_obj.get("path") or "").strip()
        if "missing.png" in logo_url:
            logo_url = ""

        img_url = ""
        for cand in (ep.get("poster"), ch.get("featuredImage"), ch.get("thumbnail"), ch.get("logo")):
            if isinstance(cand, dict) and cand.get("path") and "missing.png" not in cand["path"]:
                img_url = cand["path"]
                break

        slug = (ch.get("slug") or "").strip()
        direct_url = f"https://pluto.tv/fr/live-tv/{slug}" if slug else "https://pluto.tv/fr/live-tv"
        cid = ch.get("_id") or slug or str(num)

        directs.append({
            "id": f"pluto_{cid}_{int(debut_ts)}",
            "chaine_id": f"pluto_{cid}",
            "chaine_nom": nom_chaine,
            "chaine_num": num,
            "chaine_logo": logo_url or "icones/streaming/plat-300.png",
            "titre": titre,
            "sous_titre": sous_titre,
            "synopsis": synopsis or f"Chaîne en direct Pluto TV ({cat_brute or 'Gratuit avec pub'}).",
            "categorie": _normaliser_categorie_pluto(cat_brute),
            "categorie_pluto": cat_brute,
            "debut_ts": debut_ts,
            "fin_ts": fin_ts,
            "debut_heure": dt_debut_loc.strftime("%H:%M"),
            "fin_heure": dt_fin_loc.strftime("%H:%M"),
            "date_jour": dt_debut_loc.strftime("%Y-%m-%d"),
            "duree_min": duree_min,
            "progression_pct": pct,
            "restant_min": restant_min,
            "image": img_url,
            "csa": (ep.get("rating") or "").strip(),
            "source": "pluto_tv",
            "est_pluto": True,
            "direct_url": direct_url,
        })

    directs.sort(key=lambda x: (x["chaine_num"], x["chaine_nom"].lower()))
    return directs


_cache_rakuten_live: dict[str, Any] = {"ts": 0.0, "chaines": []}


def programmes_rakuten_en_direct(forcer: bool = False) -> list[dict]:
    """Récupère les chaînes TV en direct gratuites (FAST) de Rakuten TV France (avec cache 10 min)."""
    maintenant = time.time()
    brutes = _cache_rakuten_live.get("chaines") or []
    if forcer or not brutes or (maintenant - float(_cache_rakuten_live.get("ts") or 0.0)) > 600:
        toutes = []
        hdrs = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }
        try:
            with httpx.Client(trust_env=False, timeout=10.0, headers=hdrs, follow_redirects=True) as client:
                for page in (1, 2, 3):
                    r = client.get(
                        "https://gizmo.rakuten.tv/v3/live_channels",
                        params={
                            "classification_id": 23,
                            "device_identifier": "web",
                            "locale": "fr",
                            "market_code": "fr",
                            "page": page,
                            "per_page": 50,
                        },
                    )
                    if not r.is_success:
                        break
                    j = r.json()
                    data = j.get("data") or []
                    toutes.extend(data)
                    tp = ((j.get("meta") or {}).get("pagination") or {}).get("total_pages") or 1
                    if page >= int(tp):
                        break
            if toutes:
                # Garantir la présence de Top Films (top-movies-rakuten-tv) en tête de liste
                if not any((x.get("id") or "") == "top-movies-rakuten-tv" for x in toutes):
                    try:
                        r_top = client.get(
                            "https://gizmo.rakuten.tv/v3/live_channels/top-movies-rakuten-tv",
                            params={"classification_id": 23, "device_identifier": "web", "locale": "fr", "market_code": "fr"},
                        )
                        if r_top.is_success:
                            top_data = r_top.json().get("data")
                            if isinstance(top_data, dict) and top_data.get("id"):
                                toutes.insert(0, top_data)
                    except Exception:
                        pass
                brutes = toutes
                _cache_rakuten_live["chaines"] = brutes
                _cache_rakuten_live["ts"] = maintenant
        except Exception as e:
            log.warning("Guide TV : échec récupération chaînes live Rakuten TV : %s", e)

    if not brutes:
        return []

    sortie = []
    dt_now = datetime.now()
    h_deb = dt_now.strftime("%H:%M")
    for idx, ch in enumerate(brutes):
        if not isinstance(ch, dict):
            continue
        cid = (ch.get("id") or "").strip()
        titre = (ch.get("title") or "").strip()
        if not cid or not titre:
            continue
        num_brut = ch.get("channel_number")
        num = int(num_brut) if str(num_brut or "").isdigit() and int(num_brut) > 0 else (0 if cid == "top-movies-rakuten-tv" else (8000 + idx))
        imgs = ch.get("images") or {}
        visuel = imgs.get("snapshot") or imgs.get("artwork_webp") or imgs.get("artwork") or ""
        logo = "icones/streaming/plat-9902.png"
        t_low = titre.lower()
        cat = (
            "Film" if any(k in t_low for k in ("movie", "film", "ciné", "cine", "action", "thriller", "coméd", "comed", "drame", "horror", "romance", "sci-fi"))
            else "Sport" if any(k in t_low for k in ("sport", "foot", "fifa", "golf", "tennis", "motor", "surf", "combat"))
            else "Documentaire" if any(k in t_low for k in ("doc", "nature", "histoire", "science", "voyage", "animal"))
            else "Info" if any(k in t_low for k in ("news", "info", "france 24", "euronews", "bloomberg"))
            else "Divertissement"
        )
        sortie.append({
            "id": f"raklive_{cid}",
            "chaine_id": f"rakuten_{cid}",
            "chaine_nom": titre,
            "chaine_num": num,
            "chaine_logo": logo,
            "titre": f"{titre} (En direct)",
            "sous_titre": "Chaîne FAST gratuite · Rakuten TV",
            "synopsis": f"Chaîne TV gratuite en direct sur Rakuten TV : {titre}.",
            "description": f"Chaîne TV gratuite en direct sur Rakuten TV : {titre}.",
            "categorie": cat,
            "debut_ts": int(maintenant),
            "fin_ts": int(maintenant + 3600),
            "debut_heure": h_deb,
            "fin_heure": "Live",
            "date_jour": dt_now.strftime("%Y-%m-%d"),
            "duree_min": 60,
            "progression_pct": 50.0,
            "restant_min": 30,
            "image": visuel,
            "image_hd": visuel,
            "source": "rakuten_tv",
            "est_rakuten": True,
            "est_pluto": False,
            "est_freebox_epg": False,
            "avec_pub": True,
            "direct_url": f"https://www.rakuten.tv/fr/live_channels/{cid}",
            "lien_direct": f"https://www.rakuten.tv/fr/live_channels/{cid}",
        })
    sortie.sort(key=lambda x: (0 if x.get("chaine_id") == "rakuten_top-movies-rakuten-tv" else 1, int(x.get("chaine_num") or 99999), (x.get("chaine_nom") or "").lower()))
    return sortie


def programmes_en_direct() -> list[dict]:
    """Retourne le programme actuellement en cours sur chaque chaîne de la TNT + toutes les chaînes Freebox EPG + Pluto TV."""
    tous = charger_programmes()
    maintenant_ts = time.time()
    directs_tnt = []
    vu = set()

    for p in (tous or []):
        if p["debut_ts"] <= maintenant_ts < p["fin_ts"]:
            cid = p["chaine_id"]
            if cid not in vu:
                vu.add(cid)
                ecoule = max(0.0, maintenant_ts - p["debut_ts"])
                total = max(1.0, p["fin_ts"] - p["debut_ts"])
                pct = min(100.0, round((ecoule / total) * 100, 1))
                prog_dir = dict(p)
                prog_dir["progression_pct"] = pct
                prog_dir["restant_min"] = max(0, int((p["fin_ts"] - maintenant_ts) / 60))
                prog_dir["source"] = "tnt"
                prog_dir["est_pluto"] = False
                directs_tnt.append(prog_dir)

    directs_tnt.sort(key=lambda x: x["chaine_num"])
    # Ajouter toutes les chaînes en direct issues de l'EPG Freebox (sans doublonner les 27 chaînes TNT)
    noms_tnt_vus = {re.sub(r"[^a-z0-9]", "", (p.get("chaine_nom") or "").lower()) for p in directs_tnt}
    nums_tnt_vus = {int(p.get("chaine_num") or 0) for p in directs_tnt}
    directs_freebox = programmes_freebox_epg(
        ts_cible=int(maintenant_ts),
        mode="direct",
        inclure_tnt=False,
        nums_exclus=nums_tnt_vus,
        noms_exclus=noms_tnt_vus,
    )
    directs_pluto = programmes_pluto_en_direct()
    directs_rakuten = programmes_rakuten_en_direct()
    combines = _filtrer_et_annoter_programmes_abonnes(directs_tnt + directs_freebox + directs_pluto + directs_rakuten)
    _annoter_disponibilite_plex(combines)
    return combines


def enrichir_programme_tmdb(prog: dict, cle_tmdb: str) -> dict:
    """Tente d'enrichir une fiche film ou série avec l'affiche HD et les notes de TMDb."""
    titre = prog.get("titre", "")
    if not titre or not cle_tmdb:
        return prog

    cache_cle = f"{titre.lower().strip()}"
    if cache_cle in _cache_memoire["expire_tmdb"]:
        data = _cache_memoire["expire_tmdb"][cache_cle]
        if data:
            prog.update(data)
        return prog

    # Nettoyage du titre pour la recherche TMDb (supprime saisons, épisodes)
    titre_recherche = re.sub(r"\s*-\s*Saison\s*\d+.*$", "", titre, flags=re.IGNORECASE).strip()
    titre_recherche = re.sub(r"\s*\(.*?\)", "", titre_recherche).strip()

    try:
        url = "https://api.themoviedb.org/3/search/multi"
        headers, params = _entetes_et_params_tmdb(cle_tmdb)
        params["query"] = titre_recherche
        params["language"] = "fr-FR"
        params["page"] = 1
        with httpx.Client(timeout=4.0) as client:
            r = client.get(url, headers=headers, params=params)
            if r.is_success:
                results = r.json().get("results", [])
                if results:
                    best = results[0]
                    poster_path = best.get("poster_path")
                    backdrop_path = best.get("backdrop_path")
                    donnees_tmdb = {
                        "tmdb_id": best.get("id"),
                        "tmdb_type": best.get("media_type", "movie"),
                        "tmdb_note": round(best.get("vote_average", 0), 1),
                        "tmdb_vote_count": best.get("vote_count", 0),
                        "tmdb_date": best.get("release_date") or best.get("first_air_date", ""),
                        "tmdb_resume": best.get("overview") or prog.get("synopsis", "")
                    }
                    if poster_path:
                        donnees_tmdb["image_hd"] = f"https://image.tmdb.org/t/p/w500{poster_path}"
                    if backdrop_path:
                        donnees_tmdb["backdrop"] = f"https://image.tmdb.org/t/p/w780{backdrop_path}"

                    _cache_memoire["expire_tmdb"][cache_cle] = donnees_tmdb
                    prog.update(donnees_tmdb)
                    return prog
    except Exception as e:
        log.debug("TMDb : recherche '%s' échouée : %s", titre, e)

    _cache_memoire["expire_tmdb"][cache_cle] = None
    return prog


def plateformes_streaming() -> list[dict]:
    """Retourne la liste des plateformes de streaming avec leur statut d'abonnement actif
    et leur badge dynamique (PUB, By Free selon forfait Ultra/Delta, By Canal selon option Ciné Séries)."""
    cfg = config_guidetv()
    brut = cfg.get("abonnements")
    actifs = set(brut) if isinstance(brut, list) else {8, 119, 337, 381, 350, 1899}
    forfait = (cfg.get("forfait_freebox") or "aucun").lower()
    ids_free = FORFAIT_FREEBOX_INCLUS.get(forfait, set())
    opt_canal = bool(cfg.get("option_canal_cine_series"))
    res = []
    for p in PLATEFORMES_STREAMING:
        item = dict(p)
        pid = int(p["id"])
        item["abonne"] = pid in actifs
        item["est_vod_payante"] = False
        if pid == 1889 and forfait in ("ultra", "delta"):
            item["url"] = "https://tv.free.fr/replay/151"
        elif pid == 389:
            item["url"] = "https://tv.free.fr/vod/portal_home/14" if item["abonne"] else "https://www.sooner.fr"
        elif pid == 1735:
            item["url"] = "https://www.canalplus.com/chaines/insomnia/" if opt_canal else "https://tv.free.fr/vod/portal_home/11"
        if pid == ID_CAFEYN or p.get("est_presse"):
            item["badge_type"] = "presse"
            data_caf = _lire_donnees_cafeyn()
            if data_caf.get("items"):
                item["nb_magazines"] = int(data_caf.get("nb_magazines") or 0)
                item["nb_journaux"] = int(data_caf.get("nb_journaux") or 0)
                item["total_presse"] = len(data_caf.get("items") or [])
        elif pid in (1967, 9901, 9902, 300) or p.get("avec_pub"):
            item["badge_type"] = "pub"
        elif opt_canal and pid in OPTION_CANAL_CINE_SERIES_IDS:
            item["badge_type"] = "canal"
        elif pid in ids_free:
            item["badge_type"] = "free"
        else:
            item["badge_type"] = ""
        res.append(item)
    return res


def plateformes_vod_payantes() -> list[dict]:
    """Retourne la liste des services VOD payants (Canal VOD, Orange VOD, etc.) avec leur statut coché."""
    cfg = config_guidetv()
    vod_actives = {int(x) for x in (cfg.get("vod_payantes") or []) if str(x).isdigit()}
    res = []
    for p in PLATEFORMES_VOD_PAYANTES:
        item = dict(p)
        pid = int(p["id"])
        item["abonne"] = pid in vod_actives
        item["est_vod_payante"] = True
        item["badge_type"] = "vod"
        res.append(item)
    return res


def sauver_abonnements(ids: list[int]) -> bool:
    """Enregistre les plateformes de streaming auxquelles l'utilisateur est abonné."""
    cfg = config_guidetv()
    cfg["abonnements"] = [int(i) for i in ids]
    sauver_config_guidetv(cfg)
    _cache_compteurs_streaming.clear()
    return True


# Plateformes incluses dans les offres Canal+ (Ciné Séries / La Totale) en France
IDS_INCLUS_CANAL = {1899, 531, 350, 685, 56, 1735, 1825, 2303}
MOTS_INCLUS_CANAL = ("hbo", "paramount", "apple tv+", "apple tv plus", "ocs", "ciné+", "cine+", "insomnia")


def _enrichir_canal_plus(plateformes: list[dict], forcer: bool = False) -> list[dict]:
    """Si l'option Canal+ Ciné Séries / La Totale est activée dans la config et qu'un titre est sur
    HBO Max, Paramount+, Apple TV+, Ciné+ OCS ou Insomnia, ajoute la pastille Canal+ si absente."""
    if not plateformes:
        return plateformes
    if not forcer and not bool(config_guidetv().get("option_canal_cine_series")):
        return plateformes
    deja_canal = False
    sources = []
    for p in plateformes:
        pid = int(p.get("id") or 0)
        nom = (p.get("nom") or "").strip()
        nom_low = nom.lower()
        mode_low = (p.get("mode") or "").lower()
        if mode_low in ("location", "achat", "rent", "buy"):
            continue
        if pid in (381, 345) or nom_low in ("canal+", "canal+ séries", "canal+ series"):
            deja_canal = True
            continue
        est_partenaire = (pid in IDS_INCLUS_CANAL) or any(m in nom_low for m in MOTS_INCLUS_CANAL)
        # Ignorer les chaînes strictement Amazon Channel si la plateforme mère n'y est pas ? Non : si le film est sur HBO/Paramount/OCS/Insomnia, il peut être sur Canal+ Ciné Séries / La Totale
        if est_partenaire:
            court = (
                "HBO Max" if "hbo" in nom_low or pid == 1899
                else "Paramount+" if "paramount" in nom_low or pid in (531, 2303)
                else "Apple TV+" if "apple tv" in nom_low or pid == 350
                else "Ciné+ OCS" if ("ocs" in nom_low or "ciné+" in nom_low or "cine+" in nom_low or pid in (685, 56))
                else "Insomnia" if "insomnia" in nom_low or pid == 1735
                else nom
            )
            if court not in sources:
                sources.append(court)
    if sources and not deja_canal:
        info_c = MAP_PLATEFORMES.get(381, {})
        plateformes = list(plateformes) + [{
            "id": 381,
            "nom": "Canal+",
            "mode": "Abonnement",
            "via_canal": True,
            "detail_canal": "Ciné Séries / La Totale",
            "sources_canal": sources,
            "logo": info_c.get("logo") or "https://image.tmdb.org/t/p/w154/gliWKhLJVdm7QwL1braBCRko5dx.png",
        }]
    return plateformes


# Plateformes VOD payantes ou optionnelles exclues de la recherche tant qu'elles ne sont pas cochées
IDS_VOD_OU_OPTIONNELLES = {2, 3, 10, 35, 58, 61, 188, 192, 193, 389}


def _famille_plateforme_canonique(p: dict) -> tuple[str, int | None, bool]:
    """Identifie la famille canonique d'une plateforme TMDb et indique s'il s'agit d'une variante
    secondaire (« with Ads », « Amazon Channel », « Apple TV Channel », etc.) afin d'éliminer
    tout doublon (ex. 2 Netflix, 2 HBO Max, 2 Prime Video)."""
    pid = int(p.get("id") or 0)
    nom_low = (p.get("nom") or "").strip().lower()
    est_variante = (
        "with ads" in nom_low
        or "standard with ads" in nom_low
        or "amazon channel" in nom_low
        or "apple tv channel" in nom_low
        or "prime video channel" in nom_low
        or pid in (1796, 2100, 1825, 2101, 582, 2303, 1853, 2243, 1736, 1737)
    )
    if pid in (8, 1796) or "netflix" in nom_low:
        return "netflix", 8, est_variante
    if (pid in (119, 2100) or "prime video" in nom_low or nom_low == "amazon video") and "channel" not in nom_low:
        return "prime", 119, est_variante
    if pid == 337 or "disney+" in nom_low or "disney plus" in nom_low:
        return "disney", 337, est_variante
    if pid in (1899, 1825, 2101) or "hbo" in nom_low or nom_low in ("max", "max amazon channel"):
        return "hbomax", 1899, est_variante
    if pid in (531, 582, 2303, 1853) or "paramount" in nom_low:
        return "paramount", 531, est_variante
    if pid in (350, 2243) or "apple tv+" in nom_low or "apple tv plus" in nom_low:
        return "appletv", 350, est_variante
    if pid in (685, 56) or "ciné+" in nom_low or "cine+" in nom_low or "ocs" in nom_low:
        return "cineocs", 685, est_variante
    if pid == 1889 or "universal+" in nom_low or "universal plus" in nom_low:
        return "universal", 1889, est_variante
    if pid == 1735 or "insomnia" in nom_low:
        return "insomnia", 1735, est_variante
    if pid in (513, 1736) or "shadowz" in nom_low:
        return "shadowz", 513, est_variante
    if pid in (2744, 1737) or "ina madelen" in nom_low or nom_low == "ina":
        return "ina", 2744, est_variante
    if pid == 1754 or "tf1" in nom_low:
        return "tf1", 1754, est_variante
    if pid == 147 or "m6+" in nom_low or "6play" in nom_low:
        return "m6", 147, est_variante
    if pid == 234 or nom_low == "arte":
        return "arte", 234, est_variante
    if pid == 236 or "france tv" in nom_low or "france.tv" in nom_low:
        return "francetv", 236, est_variante
    if pid == 1967 or "molotov" in nom_low:
        return "molotov", 1967, est_variante
    if pid == 300 or "pluto" in nom_low:
        return "pluto", 300, est_variante
    if pid == 538 or "plex" in nom_low:
        return "plex", 538, est_variante
    if pid == 58 or "canal vod" in nom_low:
        return "canalvod", 58, est_variante
    if pid == 381 or nom_low == "canal+":
        return "canal", 381, est_variante
    return (f"id:{pid}" if pid else f"nom:{nom_low}"), (pid or None), est_variante


def _dedupliquer_plateformes(plateformes: list[dict]) -> list[dict]:
    """Supprime les doublons de plateformes (ex. Netflix + Netflix Standard with Ads,
    HBO Max + HBO Max Amazon Channel, Prime Video + Prime Video with Ads) en privilégiant
    toujours la plateforme officielle principale."""
    if not plateformes:
        return plateformes
    cfg = config_guidetv()
    opt_canal = bool(cfg.get("option_canal_cine_series"))
    par_fam: dict[str, tuple[bool, dict]] = {}
    ordre_fam: list[str] = []

    for p in plateformes:
        fam, id_canon, est_var = _famille_plateforme_canonique(p)
        nom_low = (p.get("nom") or "").strip().lower()
        # Si l'utilisateur a coché Canal+ Ciné Séries, ne jamais afficher une chaîne « Amazon Channel »
        # pour les plateformes incluses dans Canal+ (HBO Max, Paramount+, Apple TV+, Ciné+ OCS, Insomnia)
        if opt_canal and "amazon channel" in nom_low and id_canon in OPTION_CANAL_CINE_SERIES_IDS:
            # Convertir vers la plateforme mère canonique si elle n'est pas déjà présente
            if fam in par_fam:
                continue
            info_m = MAP_PLATEFORMES.get(id_canon)
            if info_m:
                p = {
                    "id": info_m["id"],
                    "nom": info_m["nom"],
                    "mode": "Abonnement",
                    "logo": info_m.get("logo") or p.get("logo") or "",
                }
                est_var = False
        # Normaliser les variantes « with Ads » et les chaînes Amazon Channel Shadowz / INA vers la plateforme principale
        elif ((est_var and "with ads" in nom_low) or (est_var and id_canon in (513, 2744))) and id_canon in MAP_PLATEFORMES:
            if fam in par_fam:
                continue
            info_m = MAP_PLATEFORMES[id_canon]
            p = {
                "id": info_m["id"],
                "nom": info_m["nom"],
                "mode": p.get("mode") or "Abonnement",
                "logo": info_m.get("logo") or p.get("logo") or "",
            }
            est_var = False

        if fam not in par_fam:
            par_fam[fam] = (est_var, p)
            ordre_fam.append(fam)
        else:
            prev_var, _ = par_fam[fam]
            # Si l'entrée précédente était une variante (ex. Amazon Channel) et la nouvelle est la plateforme principale, on la remplace
            if prev_var and not est_var:
                par_fam[fam] = (False, p)

    return [par_fam[f][1] for f in ordre_fam]


def _filtrer_plateformes_actives(plateformes: list[dict]) -> list[dict]:
    """Filtre les plateformes selon les services VOD payants cochés et l'option « Exclure les autres services VOD payants »,
    et n'inclut Sooner / SFR Play que lorsqu'elles sont cochées dans « Mes Abonnements Streaming actifs »."""
    if not plateformes:
        return plateformes
    cfg = config_guidetv()
    abos = {int(x) for x in (cfg.get("abonnements") or []) if str(x).isdigit()}
    vod_actives = {int(x) for x in (cfg.get("vod_payantes") or []) if str(x).isdigit()}
    exclure_autres_vod = bool(cfg.get("sans_vod_payante", True))
    out = []
    for p in plateformes:
        pid = int(p.get("id") or 0)
        nom_low = (p.get("nom") or "").lower()
        mode_low = (p.get("mode") or "").lower()
        # Sooner (389), SFR Play (193), Shadowz (513) et INA (2744) : exclues si non cochées dans les abonnements actifs
        if (pid in (193, 389, 513, 1736, 2744, 1737) or "sooner" in nom_low or "sfr" in nom_low or "shadowz" in nom_low or "ina madelen" in nom_low or nom_low == "ina") and pid not in abos and not (
            (pid == 1736 or "shadowz" in nom_low) and 513 in abos
        ) and not (
            (pid == 1737 or "ina" in nom_low) and 2744 in abos
        ):
            continue
        # Offres VOD payantes : toujours autorisées si le service est coché dans vod_payantes (ex: Canal VOD 58)
        if pid in vod_actives:
            out.append(p)
            continue
        if exclure_autres_vod:
            est_vod_payante = (
                mode_low in ("location", "achat", "rent", "buy")
                or pid in {2, 3, 10, 35, 58, 61, 188, 192, 2601, 2671}
                or " vod" in nom_low
                or nom_low.endswith("vod")
                or "youtube" in nom_low
                or "orange" in nom_low
                or "store" in nom_low
            )
            if est_vod_payante and pid not in abos:
                continue
        out.append(p)
    return _dedupliquer_plateformes(out)


def _recuperer_plateformes_tmdb_item(client: httpx.Client, media_type: str, tmdb_id: int, headers: dict, params_base: dict) -> list[dict]:
    """Récupère les plateformes FR (abonnement, gratuit, pub + services VOD payants cochés) pour un film ou une série TMDb."""
    if not tmdb_id:
        return []
    try:
        rw = client.get(
            f"https://api.themoviedb.org/3/{media_type}/{tmdb_id}/watch/providers",
            headers=headers,
            params=params_base,
            timeout=3.5,
        )
        if not rw.is_success:
            return []
        cfg = config_guidetv()
        vod_actives = {int(x) for x in (cfg.get("vod_payantes") or []) if str(x).isdigit()}
        exclure_autres_vod = bool(cfg.get("sans_vod_payante", True))
        fr_data = rw.json().get("results", {}).get("FR", {}) or {}
        plateformes = []
        vus = set()
        for cle_mode, label_mode in (("flatrate", "Abonnement"), ("free", "Gratuit"), ("ads", "Gratuit avec pub")):
            for p in fr_data.get(cle_mode, []) or []:
                pid = p.get("provider_id")
                if not pid or pid in vus:
                    continue
                vus.add(pid)
                plateformes.append({
                    "id": pid,
                    "nom": p.get("provider_name") or "",
                    "mode": label_mode,
                    "logo": f"https://image.tmdb.org/t/p/w92{p.get('logo_path')}" if p.get("logo_path") else "",
                })
        # Ajouter les offres VOD payantes (location/achat) cochées (ex: Canal VOD), ou toutes si "Exclure les autres VOD" est décoché
        for cle_mode, label_mode in (("rent", "Location"), ("buy", "Achat")):
            for p in fr_data.get(cle_mode, []) or []:
                pid = int(p.get("provider_id") or 0)
                if not pid or pid in vus:
                    continue
                if pid in vod_actives or (not exclure_autres_vod and len(plateformes) < 5):
                    vus.add(pid)
                    plateformes.append({
                        "id": pid,
                        "nom": p.get("provider_name") or "",
                        "mode": label_mode,
                        "est_vod_payante": True,
                        "logo": f"https://image.tmdb.org/t/p/w92{p.get('logo_path')}" if p.get("logo_path") else "",
                    })
        plateformes = _filtrer_plateformes_actives(plateformes)
        plateformes = _enrichir_canal_plus(plateformes)
        plateformes = _dedupliquer_plateformes(plateformes)
        return plateformes[:12]
    except Exception:
        return []


_cache_index_plex: dict[str, Any] = {
    "ts": 0.0,
    "par_tmdb": {},
    "par_titre_an": {},
    "par_titre": {},
}


def _normaliser_titre_plex(s: str) -> str:
    import unicodedata
    txt = unicodedata.normalize("NFKD", (s or "").strip().lower())
    txt = "".join(ch for ch in txt if not unicodedata.combining(ch))
    txt = re.sub(r"[^a-z0-9]+", " ", txt).strip()
    return txt


def _obtenir_index_plex(forcer: bool = False) -> dict[str, Any]:
    """Indexe les films et séries du serveur Plex local (cache 5 min) avec leur URL de lecture directe."""
    from urllib.parse import quote

    maintenant = time.time()
    if not forcer and _cache_index_plex["ts"] and (maintenant - _cache_index_plex["ts"]) < 300:
        return _cache_index_plex

    par_tmdb: dict[tuple[str, int], dict] = {}
    par_titre_an: dict[tuple[str, str], dict] = {}
    par_titre: dict[str, dict] = {}

    try:
        fichier_medias = DOSSIER_CONFIG / "medias.json"
        if not fichier_medias.is_file():
            _cache_index_plex["ts"] = maintenant
            return _cache_index_plex
        pcfg = json.loads(fichier_medias.read_text(encoding="utf-8")).get("plex", {})
        url = (pcfg.get("url") or _perso().service_url("plex", "")).strip().rstrip("/")
        jeton = (pcfg.get("jeton") or "").strip()
        web_url = (pcfg.get("web_url") or (f"{url}/web" if url else _perso().service_url("plex_web", "https://app.plex.tv/desktop"))).strip().rstrip("/")
        if not url or not jeton:
            _cache_index_plex["ts"] = maintenant
            return _cache_index_plex

        headers = {"X-Plex-Token": jeton, "Accept": "application/json"}
        with httpx.Client(trust_env=False, timeout=4.0, headers=headers) as client:
            mach_id = ""
            try:
                rid = client.get(f"{url}/identity")
                if rid.is_success:
                    m_id = re.search(r'machineIdentifier="([^"]+)"', rid.text or "")
                    if m_id:
                        mach_id = m_id.group(1)
                    elif (rid.text or "").strip().startswith("{"):
                        mach_id = rid.json().get("MediaContainer", {}).get("machineIdentifier", "")
            except Exception:
                pass

            rsec = client.get(f"{url}/library/sections")
            if not rsec.is_success:
                return _cache_index_plex
            data_sec = rsec.json().get("MediaContainer", {})
            if not mach_id:
                mach_id = data_sec.get("machineIdentifier", "")

            for sec in data_sec.get("Directory", []):
                stype = sec.get("type")
                if stype not in ("movie", "show"):
                    continue
                mtype = "movie" if stype == "movie" else "tv"
                skey = sec.get("key")
                ra = client.get(f"{url}/library/sections/{skey}/all", params={"includeGuids": 1}, timeout=5.0)
                if not ra.is_success:
                    continue
                for it in ra.json().get("MediaContainer", {}).get("Metadata", []):
                    rkey = it.get("ratingKey")
                    cle_meta = it.get("key") or (f"/library/metadata/{rkey}" if rkey else "")
                    if cle_meta.endswith("/children"):
                        cle_meta = cle_meta[:-9]
                    if mach_id and cle_meta:
                        lien_play = f"{web_url}/index.html?nav_play=1#!/server/{mach_id}/details?key={quote(cle_meta, safe='')}"
                    else:
                        lien_play = web_url

                    entree = {
                        "plex_id": rkey,
                        "titre": it.get("title") or "",
                        "annee": str(it.get("year") or ""),
                        "url": lien_play,
                    }
                    for g in (it.get("Guid") or []):
                        gid = str(g.get("id") or "")
                        if gid.startswith("tmdb://"):
                            num = gid[7:].strip()
                            if num.isdigit():
                                par_tmdb[(mtype, int(num))] = entree
                    for t_cand in (it.get("title"), it.get("originalTitle")):
                        tn = _normaliser_titre_plex(t_cand or "")
                        if tn:
                            if entree["annee"]:
                                par_titre_an[(tn, entree["annee"])] = entree
                            par_titre.setdefault(tn, entree)

        _cache_index_plex["ts"] = maintenant
        _cache_index_plex["par_tmdb"] = par_tmdb
        _cache_index_plex["par_titre_an"] = par_titre_an
        _cache_index_plex["par_titre"] = par_titre
    except Exception as e:
        log.debug("Guide TV : indexation Plex ignorée : %s", e)
        _cache_index_plex["ts"] = maintenant
    return _cache_index_plex


def _annoter_disponibilite_plex(items: list[dict]) -> None:
    """Marque chaque item du Guide TV s'il est disponible sur le serveur Plex local."""
    if not items:
        return
    idx = _obtenir_index_plex()
    par_tmdb = idx.get("par_tmdb") or {}
    par_titre_an = idx.get("par_titre_an") or {}
    par_titre = idx.get("par_titre") or {}
    if not par_tmdb and not par_titre:
        return

    for it in items:
        if it.get("est_plex_local") or it.get("source") == "plex":
            it["plex_disponible"] = True
            it["plex_url"] = it.get("plex_url") or it.get("lien_direct") or _perso().service_url("plex_web", "https://app.plex.tv/desktop")
            continue

        trouve = None
        mtype = it.get("media_type") or it.get("type") or "movie"
        tid = it.get("tmdb_id")
        if tid:
            try:
                tid_int = int(tid)
                trouve = par_tmdb.get((mtype, tid_int)) or par_tmdb.get(("movie" if mtype == "tv" else "tv", tid_int))
            except Exception:
                pass
        if not trouve:
            an = str(it.get("annee") or "").strip()[:4]
            for cand in (it.get("titre"), it.get("titre_original")):
                tn = _normaliser_titre_plex(cand or "")
                if not tn:
                    continue
                if an and (tn, an) in par_titre_an:
                    trouve = par_titre_an[(tn, an)]
                    break
                if tn in par_titre:
                    trouve = par_titre[tn]
                    break

        if trouve:
            it["plex_disponible"] = True
            it["plex_url"] = trouve["url"]
            plats = it.get("streaming_fr")
            if not isinstance(plats, list):
                plats = []
                it["streaming_fr"] = plats
            deja_plex = False
            for p in plats:
                if p.get("id") == 538:
                    p["est_plex_local"] = True
                    p["url"] = trouve["url"]
                    p["nom"] = "Mon Plex"
                    deja_plex = True
                    break
            if not deja_plex:
                plats.insert(0, {
                    "id": 538,
                    "nom": "Mon Plex",
                    "mode": "Serveur local",
                    "est_plex_local": True,
                    "url": trouve["url"],
                    "logo": "",
                })


def _enrichir_streaming_parallele(items: list[dict], cle_tmdb: str, max_items: int = 20) -> None:
    """Enrichit streaming_fr en parallèle pour une liste de films/séries TMDb."""
    from concurrent.futures import ThreadPoolExecutor

    cibles = [it for it in items[:max_items] if it.get("tmdb_id") and not it.get("est_plex_local")]
    if not cibles or not cle_tmdb:
        return
    headers, params_base = _entetes_et_params_tmdb(cle_tmdb)

    def _job(it: dict):
        with httpx.Client(timeout=4.0) as c:
            it["streaming_fr"] = _recuperer_plateformes_tmdb_item(c, it.get("media_type", "movie"), it["tmdb_id"], headers, params_base)

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(_job, cibles))


def _lire_donnees_freecine() -> dict[str, Any]:
    if not FICHIER_FREECINE.is_file():
        return {"maj_ts": 0.0, "items": []}
    try:
        lu = json.loads(FICHIER_FREECINE.read_text(encoding="utf-8"))
        if isinstance(lu, list):
            return {"maj_ts": 0.0, "items": lu}
        if isinstance(lu, dict) and isinstance(lu.get("items"), list):
            return lu
    except Exception:
        pass
    return {"maj_ts": 0.0, "items": []}


def _ecrire_donnees_freecine(data: dict[str, Any]) -> None:
    tmp = FICHIER_FREECINE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, FICHIER_FREECINE)


def etat_freecine() -> dict[str, Any]:
    data = _lire_donnees_freecine()
    return {
        "ok": True,
        "total": len(data.get("items") or []),
        "lignes": int(data.get("nb_lignes") or 0),
        "source": data.get("source") or "",
        "maj_ts": data.get("maj_ts", 0.0),
        "url_portail": "https://tv.free.fr/home/oqee_cine",
    }


URL_API_FREECINE = "https://api.oqee.net/api/v4/vod/portals/8"


def importer_catalogue_freecine_auto(forcer: bool = False) -> dict[str, Any]:
    """Importe automatiquement tout le catalogue Free Ciné (OQEE Ciné) via l'API officielle publique."""
    data_exist = _lire_donnees_freecine()
    maintenant = time.time()
    existants = data_exist.get("items") or []
    if not forcer and existants and (maintenant - float(data_exist.get("maj_ts") or 0.0)) < 6 * 3600:
        return {
            "ok": True,
            "deja_a_jour": True,
            "total": len(existants),
            "lignes": int(data_exist.get("nb_lignes") or 0),
            "maj_ts": data_exist.get("maj_ts", 0.0),
        }

    par_url: dict[str, dict] = {}
    for ex in existants:
        u = (ex.get("url") or "").strip()
        if u:
            par_url[u] = dict(ex)

    headers = {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    }
    try:
        with httpx.Client(timeout=12.0, follow_redirects=True) as client:
            r = client.get(URL_API_FREECINE, headers=headers)
            if not r.is_success:
                return {"ok": False, "erreur": f"API Free Ciné HTTP {r.status_code}", "total": len(existants)}
            payload = r.json()
    except Exception as e:
        log.warning("Guide TV : erreur importation auto Free Ciné : %s", e)
        return {"ok": False, "erreur": str(e), "total": len(existants)}

    lines = (payload.get("result") or {}).get("lines") or []
    if not isinstance(lines, list) or not lines:
        return {"ok": False, "erreur": "Catalogue Free Ciné vide dans la réponse API", "total": len(existants)}

    vus: set[str] = set()
    items_finaux: list[dict] = []
    nouveaux = 0

    for line in lines:
        if not isinstance(line, dict):
            continue
        cat_ligne = str(line.get("title") or "Free Ciné").strip()
        for ent in (line.get("entries") or []):
            if not isinstance(ent, dict):
                continue
            vod = ent.get("vod") or {}
            cid = vod.get("content_id")
            titre = re.sub(r"\s+", " ", str(vod.get("title") or "")).strip()
            if not cid or not titre:
                continue
            cle_cid = str(cid)
            if cle_cid in vus:
                continue
            vus.add(cle_cid)

            url = f"https://tv.free.fr/vod/contents/{cle_cid}"
            pics = ent.get("pictures") or {}
            img_main = str(pics.get("main") or "").replace("h%d", "h480").strip()
            img_prev = str(pics.get("preview") or "").replace("h%d", "h540").strip()
            img = img_main or img_prev
            backdrop = img_prev or img_main

            est_serie = bool(
                re.search(
                    r"\b(saison|season|s\d{1,2}|série|serie|séries|series|épisode|episode)\b",
                    f"{titre} {cat_ligne}",
                    re.IGNORECASE,
                )
            )
            ancien = par_url.get(url)
            if ancien:
                entree = dict(ancien)
                entree["titre"] = titre
                entree["url"] = url
                entree["categorie_ligne"] = cat_ligne
                if img and not entree.get("image"):
                    entree["image"] = img
                if img and not entree.get("image_hd"):
                    entree["image_hd"] = img
                if backdrop and not entree.get("backdrop"):
                    entree["backdrop"] = backdrop
            else:
                nouveaux += 1
                entree = {
                    "id": f"freecine_{cle_cid}",
                    "titre": titre,
                    "url": url,
                    "image": img,
                    "image_hd": img,
                    "backdrop": backdrop,
                    "media_type": "tv" if est_serie else "movie",
                    "categorie_ligne": cat_ligne,
                    "tmdb_id": None,
                    "annee": "",
                    "note": 0.0,
                    "synopsis": f"Catégorie Free Ciné : {cat_ligne}. Disponible gratuitement avec publicité sur Free Ciné (OQEE Ciné).",
                    "enrichi": False,
                }
            items_finaux.append(entree)

    maj_ts = time.time()
    _ecrire_donnees_freecine({
        "maj_ts": maj_ts,
        "source": "api_oqee_portals_8",
        "nb_lignes": len(lines),
        "items": items_finaux,
    })
    log.info("Guide TV : catalogue Free Ciné importé automatiquement (%d titres, %d lignes)", len(items_finaux), len(lines))
    return {
        "ok": True,
        "total": len(items_finaux),
        "nouveaux": nouveaux,
        "lignes": len(lines),
        "maj_ts": maj_ts,
    }


def synchroniser_freecine(items_bruts: list[dict], remplacer: bool = False) -> dict[str, Any]:
    """Enregistre les titres extraits de Free Ciné / OQEE Ciné et les enrichit via TMDb."""
    from concurrent.futures import ThreadPoolExecutor

    data_exist = {"maj_ts": 0.0, "items": []} if remplacer else _lire_donnees_freecine()
    par_cle: dict[str, dict] = {}
    for ex in (data_exist.get("items") or []):
        cle = (ex.get("url") or "").strip() or _normaliser_titre_plex(ex.get("titre", ""))
        if cle:
            par_cle[cle] = dict(ex)

    nouveaux_a_enrichir: list[dict] = []
    ajoutes = 0
    for brut in (items_bruts or []):
        if not isinstance(brut, dict):
            continue
        titre = re.sub(r"\s+", " ", str(brut.get("titre") or brut.get("title") or "")).strip()
        url = str(brut.get("url") or brut.get("href") or "").strip()
        img = str(brut.get("image") or brut.get("poster") or "").strip()
        if not titre or len(titre) < 2:
            continue
        cle = url or _normaliser_titre_plex(titre)
        if cle in par_cle:
            if img and not par_cle[cle].get("image"):
                par_cle[cle]["image"] = img
            if url and not par_cle[cle].get("url"):
                par_cle[cle]["url"] = url
            continue

        est_serie = bool(re.search(r"\b(saison|season|s\d{1,2}|série|serie|épisode)\b", titre, re.IGNORECASE)) or "/series/" in url.lower()
        entree = {
            "id": f"freecine_{abs(hash(cle)) % 10000000}",
            "titre": titre,
            "url": url or "https://tv.free.fr/home/oqee_cine",
            "image": img,
            "image_hd": img,
            "backdrop": img,
            "media_type": "tv" if est_serie else "movie",
            "tmdb_id": None,
            "annee": "",
            "note": 0.0,
            "synopsis": "",
            "enrichi": False,
        }
        par_cle[cle] = entree
        nouveaux_a_enrichir.append(entree)
        ajoutes += 1

    # Enrichissement TMDb en parallèle sur les nouveaux titres (jusqu'à 25 par appel)
    cle_tmdb = (config_guidetv().get("cle_tmdb") or "").strip()
    if cle_tmdb and nouveaux_a_enrichir:
        headers_t, params_base = _entetes_et_params_tmdb(cle_tmdb)

        def _enrichir_un(ent: dict) -> None:
            t_propre = re.sub(r"\s*[-–:]\s*(saison|film|série).*$", "", ent["titre"], flags=re.IGNORECASE).strip()
            if len(t_propre) < 2:
                return
            try:
                with httpx.Client(timeout=3.5) as cl:
                    p = dict(params_base, language="fr-FR", query=t_propre, include_adult="false")
                    r = cl.get("https://api.themoviedb.org/3/search/multi", headers=headers_t, params=p)
                    if not r.is_success:
                        return
                    for cand in (r.json().get("results") or []):
                        if cand.get("media_type") not in ("movie", "tv"):
                            continue
                        poster = cand.get("poster_path")
                        back = cand.get("backdrop_path")
                        date_pub = cand.get("release_date") or cand.get("first_air_date") or ""
                        ent["tmdb_id"] = cand.get("id")
                        ent["media_type"] = cand.get("media_type")
                        if poster:
                            ent["image_hd"] = f"https://image.tmdb.org/t/p/w500{poster}"
                        elif back and not ent.get("image_hd"):
                            ent["image_hd"] = f"https://image.tmdb.org/t/p/w780{back}"
                        if back:
                            ent["backdrop"] = f"https://image.tmdb.org/t/p/w780{back}"
                        if cand.get("overview"):
                            ent["synopsis"] = cand["overview"]
                        ent["annee"] = date_pub[:4] if len(date_pub) >= 4 else ""
                        ent["note"] = round(float(cand.get("vote_average") or 0.0), 1)
                        ent["enrichi"] = True
                        break
            except Exception:
                pass

        with ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(_enrichir_un, nouveaux_a_enrichir[:25]))

    liste_finale = list(par_cle.values())[:600]
    _ecrire_donnees_freecine({"maj_ts": time.time(), "items": liste_finale})
    return {"ok": True, "ajoutes": ajoutes, "total": len(liste_finale)}


def catalogue_freecine_formate(type_media: str = "all", recherche: str = "") -> list[dict]:
    """Renvoie les fiches Free Ciné formatées pour la grille du Guide TV."""
    data = _lire_donnees_freecine()
    q_norm = _normaliser_titre_plex(recherche) if recherche else ""
    sortie = []
    for it in (data.get("items") or []):
        mtype = it.get("media_type") or "movie"
        if type_media == "movie" and mtype != "movie":
            continue
        if type_media == "tv" and mtype != "tv":
            continue
        if q_norm and q_norm not in _normaliser_titre_plex(it.get("titre", "")):
            continue
        url_fiche = it.get("url") or "https://tv.free.fr/home/oqee_cine"
        sortie.append({
            "id": it.get("id") or f"freecine_{len(sortie)}",
            "tmdb_id": it.get("tmdb_id"),
            "titre": it.get("titre", ""),
            "titre_original": it.get("titre", ""),
            "media_type": mtype,
            "synopsis": it.get("synopsis") or "Disponible gratuitement avec publicité sur Free Ciné (OQEE Ciné).",
            "note": it.get("note", 0.0),
            "vote_count": 50 if it.get("note") else 1,
            "date": it.get("annee", ""),
            "annee": it.get("annee", ""),
            "image_hd": it.get("image_hd") or it.get("image") or "",
            "backdrop": it.get("backdrop") or it.get("image_hd") or it.get("image") or "",
            "categorie": it.get("categorie_ligne") or ("Free Ciné · Série" if mtype == "tv" else "Free Ciné · Film"),
            "source": "freecine",
            "est_freecine": True,
            "freecine_disponible": True,
            "freecine_url": url_fiche,
            "direct_url": url_fiche,
            "streaming_fr": [{
                "id": ID_FREECINE,
                "nom": "Free Ciné",
                "mode": "Gratuit avec pub",
                "url": url_fiche,
                "logo": "icones/streaming/plat-9901.png",
            }],
        })
    return sortie


def _annoter_disponibilite_freecine(items: list[dict]) -> None:
    """Annote les fiches du Guide TV présentes dans le catalogue synchronisé Free Ciné."""
    if not items:
        return
    data = _lire_donnees_freecine()
    fc_items = data.get("items") or []
    if not fc_items:
        return
    par_tmdb: dict[int, dict] = {}
    par_titre: dict[str, dict] = {}
    for fc in fc_items:
        if fc.get("tmdb_id"):
            try:
                par_tmdb[int(fc["tmdb_id"])] = fc
            except Exception:
                pass
        tn = _normaliser_titre_plex(fc.get("titre", ""))
        if tn:
            par_titre[tn] = fc

    for it in items:
        if it.get("est_freecine"):
            continue
        trouve = None
        if it.get("tmdb_id"):
            try:
                trouve = par_tmdb.get(int(it["tmdb_id"]))
            except Exception:
                pass
        if not trouve:
            for cand in (it.get("titre"), it.get("titre_original")):
                tn = _normaliser_titre_plex(cand or "")
                if tn and tn in par_titre:
                    trouve = par_titre[tn]
                    break
        if trouve:
            url_fc = trouve.get("url") or "https://tv.free.fr/home/oqee_cine"
            it["freecine_disponible"] = True
            it["freecine_url"] = url_fc
            plats = it.get("streaming_fr")
            if not isinstance(plats, list):
                plats = []
                it["streaming_fr"] = plats
            if not any(p.get("id") == ID_FREECINE for p in plats):
                plats.insert(0, {
                    "id": ID_FREECINE,
                    "nom": "Free Ciné",
                    "mode": "Gratuit avec pub",
                    "url": url_fc,
                    "logo": "icones/streaming/plat-9901.png",
                })


def _lire_donnees_molotov() -> dict[str, Any]:
    if not FICHIER_MOLOTOV.is_file():
        return {"maj_ts": 0.0, "nb_sections": 0, "items": []}
    try:
        lu = json.loads(FICHIER_MOLOTOV.read_text(encoding="utf-8"))
        if isinstance(lu, dict) and isinstance(lu.get("items"), list):
            return lu
    except Exception:
        pass
    return {"maj_ts": 0.0, "nb_sections": 0, "items": []}


def _ecrire_donnees_molotov(data: dict[str, Any]) -> None:
    DOSSIER_CONFIG.mkdir(parents=True, exist_ok=True)
    tmp = FICHIER_MOLOTOV.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, FICHIER_MOLOTOV)


def etat_molotov() -> dict[str, Any]:
    data = _lire_donnees_molotov()
    return {
        "ok": True,
        "total": len(data.get("items") or []),
        "sections": int(data.get("nb_sections") or 0),
        "maj_ts": data.get("maj_ts", 0.0),
        "url_portail": "https://app.molotov.tv/p/gratuit-sur-molotov-channels",
    }


def importer_catalogue_molotov_auto(forcer: bool = False) -> dict[str, Any]:
    """Importe automatiquement le catalogue VOD Gratuit de Molotov (films & séries, SANS chaînes TV)."""
    data_exist = _lire_donnees_molotov()
    maintenant = time.time()
    existants = data_exist.get("items") or []
    if not forcer and existants and (maintenant - float(data_exist.get("maj_ts") or 0.0)) < 6 * 3600:
        return {
            "ok": True,
            "deja_a_jour": True,
            "total": len(existants),
            "sections": int(data_exist.get("nb_sections") or 0),
            "maj_ts": data_exist.get("maj_ts", 0.0),
        }

    if not callable(_fournisseur_molotov_auto):
        return {"ok": False, "erreur": "Lecteur Molotov CDP non initialisé", "total": len(existants)}

    res = _fournisseur_molotov_auto() or {}
    if not res.get("ok"):
        return {"ok": False, "erreur": res.get("erreur") or "Échec extraction Molotov Gratuit", "total": len(existants)}

    bruts = res.get("items") or []
    nb_sections = int(res.get("nb_sections") or 0)
    if not bruts:
        return {"ok": False, "erreur": "Aucun titre VOD gratuit détecté sur Molotov", "total": len(existants)}

    vus: set[str] = set()
    items_finaux: list[dict] = []
    for it in bruts:
        titre = re.sub(r"\s+", " ", str(it.get("titre") or "")).strip()
        url = str(it.get("url") or "").strip()
        if not titre:
            continue
        cle = str(it.get("id") or "") or _normaliser_titre_plex(titre)
        if cle in vus:
            continue
        vus.add(cle)
        mtype = "tv" if it.get("media_type") == "tv" else "movie"
        items_finaux.append({
            "id": str(it.get("id") or f"molotov_{len(items_finaux)}"),
            "titre": titre,
            "url": url or "https://app.molotov.tv/p/gratuit-sur-molotov-channels",
            "image": str(it.get("image") or ""),
            "image_hd": str(it.get("image_hd") or it.get("image") or ""),
            "backdrop": str(it.get("backdrop") or it.get("image_hd") or ""),
            "media_type": mtype,
            "categorie_ligne": str(it.get("categorie_ligne") or "Molotov Gratuit"),
            "genre": str(it.get("genre") or ""),
            "synopsis": str(it.get("synopsis") or "Disponible gratuitement avec publicité sur Molotov Channels (VOD)."),
            "annee": str(it.get("annee") or ""),
            "note": float(it.get("note") or 0.0),
        })

    maj_ts = time.time()
    _ecrire_donnees_molotov({
        "maj_ts": maj_ts,
        "source": "molotov_papi_gratuit_vod",
        "nb_sections": nb_sections,
        "items": items_finaux,
    })
    log.info("Guide TV : catalogue Molotov Gratuit (VOD) importé (%d titres, %d sections)", len(items_finaux), nb_sections)
    return {"ok": True, "total": len(items_finaux), "sections": nb_sections, "maj_ts": maj_ts}


def catalogue_molotov_formate(type_media: str = "all", recherche: str = "") -> list[dict]:
    """Renvoie les fiches VOD gratuites Molotov formatées pour la grille du Guide TV."""
    data = _lire_donnees_molotov()
    q_norm = _normaliser_titre_plex(recherche) if recherche else ""
    sortie = []
    logo_mol = MAP_PLATEFORMES.get(ID_MOLOTOV, {}).get("logo", "")
    for it in (data.get("items") or []):
        mtype = it.get("media_type") or "movie"
        if type_media == "movie" and mtype != "movie":
            continue
        if type_media == "tv" and mtype != "tv":
            continue
        if q_norm and q_norm not in _normaliser_titre_plex(it.get("titre", "")):
            continue
        url_fiche = it.get("url") or "https://app.molotov.tv/p/gratuit-sur-molotov-channels"
        genre = it.get("genre") or ""
        cat_txt = genre or it.get("categorie_ligne") or ("Molotov Gratuit · Série" if mtype == "tv" else "Molotov Gratuit · Film")
        sortie.append({
            "id": it.get("id") or f"molotov_{len(sortie)}",
            "tmdb_id": None,
            "titre": it.get("titre", ""),
            "titre_original": it.get("titre", ""),
            "media_type": mtype,
            "synopsis": it.get("synopsis") or "Disponible gratuitement avec publicité sur Molotov (VOD).",
            "note": it.get("note", 0.0),
            "vote_count": 20,
            "date": it.get("annee", ""),
            "annee": it.get("annee", ""),
            "image_hd": it.get("image_hd") or it.get("image") or "",
            "backdrop": it.get("backdrop") or it.get("image_hd") or "",
            "categorie": cat_txt,
            "source": "molotov",
            "est_molotov": True,
            "molotov_disponible": True,
            "molotov_url": url_fiche,
            "direct_url": url_fiche,
            "streaming_fr": [{
                "id": ID_MOLOTOV,
                "nom": "Molotov (avec pub)",
                "mode": "Gratuit avec pub",
                "url": url_fiche,
                "logo": logo_mol,
            }],
        })
    return sortie


def _annoter_disponibilite_molotov(items: list[dict]) -> None:
    """Annote les fiches du Guide TV présentes dans le catalogue VOD gratuit Molotov."""
    if not items:
        return
    mol_items = _lire_donnees_molotov().get("items") or []
    if not mol_items:
        return
    par_titre: dict[str, dict] = {}
    for m in mol_items:
        tn = _normaliser_titre_plex(m.get("titre", ""))
        if tn:
            par_titre[tn] = m
    logo_mol = MAP_PLATEFORMES.get(ID_MOLOTOV, {}).get("logo", "")
    for it in items:
        if it.get("est_molotov"):
            continue
        trouve = None
        for cand in (it.get("titre"), it.get("titre_original")):
            tn = _normaliser_titre_plex(cand or "")
            if tn and tn in par_titre:
                trouve = par_titre[tn]
                break
        if trouve:
            url_m = trouve.get("url") or "https://app.molotov.tv/p/gratuit-sur-molotov-channels"
            it["molotov_disponible"] = True
            it["molotov_url"] = url_m
            plats = it.get("streaming_fr")
            if not isinstance(plats, list):
                plats = []
                it["streaming_fr"] = plats
            if not any(p.get("id") == ID_MOLOTOV for p in plats):
                plats.insert(0, {
                    "id": ID_MOLOTOV,
                    "nom": "Molotov (avec pub)",
                    "mode": "Gratuit avec pub",
                    "url": url_m,
                    "logo": logo_mol,
                })


# ==============================================================================
# RAKUTEN TV GRATUIT AVOD / S-VOD (PUB) — API gizmo.rakuten.tv/v3/gardens/avod-fast
# ==============================================================================

def _lire_donnees_rakuten() -> dict[str, Any]:
    if not FICHIER_RAKUTEN.is_file():
        return {"maj_ts": 0, "items": []}
    try:
        return json.loads(FICHIER_RAKUTEN.read_text(encoding="utf-8"))
    except Exception:
        return {"maj_ts": 0, "items": []}


def etat_rakuten() -> dict[str, Any]:
    d = _lire_donnees_rakuten()
    items = d.get("items") or []
    return {
        "ok": True,
        "total": len(items),
        "nb_films": sum(1 for x in items if x.get("media_type") == "movie"),
        "nb_series": sum(1 for x in items if x.get("media_type") == "tv"),
        "maj_ts": d.get("maj_ts", 0),
        "url": "https://www.rakuten.tv/fr/gardens/avod-fast",
    }


def importer_catalogue_rakuten_auto(forcer: bool = False) -> dict[str, Any]:
    """Importe automatiquement le catalogue gratuit AVOD (avec PUB) de Rakuten TV France."""
    data_exist = _lire_donnees_rakuten()
    maintenant = time.time()
    existants = data_exist.get("items") or []
    if not forcer and existants and (maintenant - float(data_exist.get("maj_ts") or 0.0)) < 6 * 3600:
        return {"ok": True, "deja_a_jour": True, "total": len(existants)}

    hdrs = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Accept": "application/json",
    }
    try:
        with httpx.Client(trust_env=False, timeout=18.0, headers=hdrs, follow_redirects=True) as client:
            r = client.get(
                "https://gizmo.rakuten.tv/v3/gardens/avod-fast",
                params={
                    "classification_id": 23,
                    "device_identifier": "web",
                    "locale": "fr",
                    "market_code": "fr",
                    "user_status": "visitor",
                },
            )
            r.raise_for_status()
            j = r.json()
    except Exception as ex:
        log.warning("Guide TV : échec import Rakuten AVOD : %s", ex)
        return {"ok": False, "erreur": str(ex), "total": len(existants)}

    listes = ((j.get("data") or {}).get("lists") or [])
    items = []
    vus = set()
    for lst in listes:
        cat_nom = (lst.get("name") or lst.get("short_name") or "Gratuit").replace("GRATUIT | ", "").strip()
        conts = ((lst.get("contents") or {}).get("data") or [])
        for it in conts:
            if not isinstance(it, dict):
                continue
            itype = (it.get("type") or "").lower()
            if itype not in ("movies", "tv_shows"):
                continue
            slug = (it.get("id") or "").strip()
            titre = (it.get("title") or "").strip()
            if not slug or not titre or slug in vus:
                continue
            vus.add(slug)
            imgs = it.get("images") or {}
            poster = imgs.get("artwork") or imgs.get("artwork_webp") or ""
            backdrop = imgs.get("snapshot") or poster
            hs = it.get("highlighted_score") or {}
            note = round(float(hs.get("score") or 0), 1)
            mtype = "tv" if itype == "tv_shows" else "movie"
            items.append({
                "slug": slug,
                "titre": titre,
                "media_type": mtype,
                "annee": str(it.get("year") or ""),
                "duree_min": int(it.get("duration") or 0),
                "synopsis": (it.get("short_plot") or "").strip(),
                "note": note,
                "categorie": cat_nom,
                "image": poster,
                "backdrop": backdrop,
                "url": f"https://www.rakuten.tv/fr/{itype}/{slug}",
            })

    if items:
        FICHIER_RAKUTEN.parent.mkdir(parents=True, exist_ok=True)
        FICHIER_RAKUTEN.write_text(
            json.dumps({"maj_ts": int(maintenant), "total": len(items), "items": items}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        log.info("Guide TV Rakuten TV AVOD : %d titres gratuits importés", len(items))
    return {"ok": True, "total": len(items)}


def catalogue_rakuten_formate(type_media: str = "all", recherche: str = "") -> list[dict]:
    """Renvoie les fiches AVOD gratuites Rakuten TV formatées pour la grille du Guide TV."""
    data = _lire_donnees_rakuten()
    q_norm = _normaliser_titre_plex(recherche) if recherche else ""
    sortie = []
    for it in (data.get("items") or []):
        mtype = it.get("media_type") or "movie"
        if type_media == "movie" and mtype != "movie":
            continue
        if type_media == "tv" and mtype != "tv":
            continue
        if q_norm and q_norm not in _normaliser_titre_plex(it.get("titre") or ""):
            continue
        url_r = it.get("url") or "https://www.rakuten.tv/fr/gardens/avod-fast"
        sortie.append({
            "id": f"rakuten_{it.get('slug')}",
            "tmdb_id": 0,
            "media_type": mtype,
            "titre": it.get("titre") or "",
            "synopsis": it.get("synopsis") or "",
            "annee": it.get("annee") or "",
            "duree_min": it.get("duree_min") or 0,
            "note": it.get("note") or 0,
            "categorie": it.get("categorie") or "Rakuten TV Gratuit",
            "image": it.get("image") or "",
            "image_hd": it.get("image") or "",
            "backdrop": it.get("backdrop") or it.get("image") or "",
            "source": "rakuten_avod",
            "est_rakuten_avod": True,
            "avec_pub": True,
            "rakuten_url": url_r,
            "direct_url": url_r,
            "lien_direct": url_r,
            "streaming_fr": [{
                "id": ID_RAKUTEN_AVOD,
                "nom": "Rakuten TV (PUB)",
                "mode": "Gratuit avec pub",
                "url": url_r,
                "logo": "icones/streaming/plat-9902.png",
            }],
        })
    return sortie


# ==============================================================================
# TF1+ GRATUIT (CATALOGUE RÉEL DIRECT DEPUIS TF1.FR/PROGRAMMES-TV)
# ==============================================================================

def _nettoyer_texte_tf1plus(texte: Any) -> str:
    """Décode les entités HTML et remplace les espaces insécables des fiches TF1+."""
    brut = html.unescape(str(texte or ""))
    return brut.replace("\xa0", " ").replace("\u202f", " ").strip()


def _lire_donnees_tf1plus() -> dict[str, Any]:
    """Lit le cache disque du catalogue réel TF1+."""
    if not FICHIER_TF1PLUS.is_file():
        return {"maj_ts": 0, "items": []}
    try:
        lu = json.loads(FICHIER_TF1PLUS.read_text(encoding="utf-8"))
        if isinstance(lu, dict) and isinstance(lu.get("items"), list):
            return lu
    except Exception:
        pass
    return {"maj_ts": 0, "items": []}


def etat_tf1plus() -> dict[str, Any]:
    """Retourne l'état du catalogue TF1+ synchronisé."""
    d = _lire_donnees_tf1plus()
    items = d.get("items") or []
    return {
        "ok": True,
        "total": len(items),
        "nb_films": sum(1 for x in items if x.get("media_type") == "movie"),
        "nb_series": sum(1 for x in items if x.get("media_type") == "tv"),
        "maj_ts": d.get("maj_ts", 0),
        "url": "https://www.tf1.fr/programmes-tv/films",
    }


def importer_catalogue_tf1plus_auto(forcer: bool = False) -> dict[str, Any]:
    """Importe le catalogue réel TF1+ gratuit (films et séries) depuis les pages officielles tf1.fr."""
    with _verrou_tf1plus:
        data_exist = _lire_donnees_tf1plus()
        maintenant = time.time()
        existants = data_exist.get("items") or []
        if not forcer and existants and (maintenant - float(data_exist.get("maj_ts") or 0.0)) < 6 * 3600:
            nf = sum(1 for x in existants if x.get("media_type") == "movie")
            ns = sum(1 for x in existants if x.get("media_type") == "tv")
            return {"ok": True, "deja_a_jour": True, "total": len(existants), "nb_films": nf, "nb_series": ns}

        hdrs = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept-Language": "fr-FR,fr;q=0.9",
        }
        sources = (
            ("https://www.tf1.fr/programmes-tv/films", "movie"),
            ("https://www.tf1.fr/programmes-tv/series", "tv"),
        )
        items: list[dict[str, Any]] = []
        vus_urls: set[str] = set()
        erreurs: list[str] = []

        try:
            with httpx.Client(trust_env=False, timeout=18.0, headers=hdrs, follow_redirects=True) as client:
                for url_src, mtype in sources:
                    try:
                        r = client.get(url_src)
                        r.raise_for_status()
                    except Exception as ex_page:
                        erreurs.append(f"{url_src}: {ex_page}")
                        continue

                    blocs_ld = re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', r.text, re.S)
                    for bloc in blocs_ld:
                        try:
                            obj = json.loads(bloc)
                        except Exception:
                            continue
                        if not isinstance(obj, dict) or obj.get("@type") != "ItemList":
                            continue
                        for el in (obj.get("itemListElement") or []):
                            it = el.get("item") if isinstance(el, dict) else None
                            if not isinstance(it, dict):
                                continue
                            # Exclure les contenus payants / À la carte / inaccessibles gratuitement
                            if str(it.get("isAccessibleForFree", "True")).strip().lower() == "false":
                                continue
                            url_item = (it.get("url") or "").strip()
                            if not url_item.startswith("https://www.tf1.fr/") or url_item in vus_urls:
                                continue
                            titre = _nettoyer_texte_tf1plus(it.get("name"))
                            if not titre:
                                continue
                            vus_urls.add(url_item)
                            slug = url_item.rstrip("/").rsplit("/", 1)[-1]
                            annee = str(it.get("datePublished") or "").strip()[:4]
                            genres_bruts = it.get("genre") or []
                            if isinstance(genres_bruts, str):
                                genres_liste = [g.strip() for g in genres_bruts.split(",") if g.strip()]
                            elif isinstance(genres_bruts, list):
                                genres_liste = [_nettoyer_texte_tf1plus(g) for g in genres_bruts if str(g).strip()]
                            else:
                                genres_liste = []
                            # Enlever le tag générique redondant en début de liste (Film / Série)
                            genres_filtres = [g for g in genres_liste if g.lower() not in ("film", "série", "serie")][:3]
                            chaine = _nettoyer_texte_tf1plus((it.get("publisher") or {}).get("name")) or "TF1+"
                            categorie = " · ".join(genres_filtres) if genres_filtres else (f"{chaine} · Série" if mtype == "tv" else f"{chaine} · Film")
                            image = (it.get("image") or "").strip()
                            synopsis = _nettoyer_texte_tf1plus(it.get("description"))
                            items.append({
                                "slug": slug,
                                "titre": titre,
                                "media_type": mtype,
                                "annee": annee,
                                "synopsis": synopsis,
                                "categorie": categorie,
                                "chaine": chaine,
                                "image": image,
                                "backdrop": image,
                                "url": url_item,
                            })
        except Exception as ex:
            log.warning("Guide TV : échec import TF1+ : %s", ex)
            nf_ex = sum(1 for x in existants if x.get("media_type") == "movie")
            ns_ex = sum(1 for x in existants if x.get("media_type") == "tv")
            return {"ok": False, "erreur": str(ex), "total": len(existants), "nb_films": nf_ex, "nb_series": ns_ex}

        if items:
            FICHIER_TF1PLUS.parent.mkdir(parents=True, exist_ok=True)
            tmp = FICHIER_TF1PLUS.with_suffix(".tmp")
            payload = {
                "maj_ts": int(maintenant),
                "total": len(items),
                "items": items,
            }
            tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            os.replace(tmp, FICHIER_TF1PLUS)
            _cache_compteurs_streaming.clear()
            nf = sum(1 for x in items if x.get("media_type") == "movie")
            ns = sum(1 for x in items if x.get("media_type") == "tv")
            log.info("Guide TV TF1+ réel : %d titres gratuits importés (%d films, %d séries)", len(items), nf, ns)
            return {"ok": True, "total": len(items), "nb_films": nf, "nb_series": ns}

        nf_ex = sum(1 for x in existants if x.get("media_type") == "movie")
        ns_ex = sum(1 for x in existants if x.get("media_type") == "tv")
        return {
            "ok": False,
            "erreur": "; ".join(erreurs) if erreurs else "Aucun programme TF1+ extrait",
            "total": len(existants),
            "nb_films": nf_ex,
            "nb_series": ns_ex,
        }


def catalogue_tf1plus_formate(type_media: str = "all", recherche: str = "") -> list[dict]:
    """Renvoie les fiches réelles TF1+ formatées pour la grille du Guide TV."""
    data = _lire_donnees_tf1plus()
    q_norm = _normaliser_titre_plex(recherche) if recherche else ""
    sortie = []
    for it in (data.get("items") or []):
        mtype = it.get("media_type") or "movie"
        if type_media == "movie" and mtype != "movie":
            continue
        if type_media == "tv" and mtype != "tv":
            continue
        if q_norm and q_norm not in _normaliser_titre_plex(it.get("titre") or ""):
            continue
        url_t = it.get("url") or "https://www.tf1.fr/programmes-tv/films"
        slug = it.get("slug") or f"item_{len(sortie)}"
        chaine = it.get("chaine") or "TF1+"
        sortie.append({
            "id": f"tf1plus_{mtype}_{slug}",
            "tmdb_id": 0,
            "media_type": mtype,
            "titre": it.get("titre") or "",
            "synopsis": it.get("synopsis") or f"Disponible gratuitement avec publicité sur {chaine} (TF1+).",
            "annee": it.get("annee") or "",
            "note": 0,
            "categorie": it.get("categorie") or "TF1+",
            "chaine_tf1": chaine,
            "image": it.get("image") or "",
            "image_hd": it.get("image") or "",
            "backdrop": it.get("backdrop") or it.get("image") or "",
            "source": "tf1plus",
            "est_tf1plus": True,
            "avec_pub": True,
            "tf1_disponible": True,
            "tf1_url": url_t,
            "direct_url": url_t,
            "lien_direct": url_t,
            "streaming_fr": [{
                "id": ID_TF1PLUS,
                "nom": "TF1+",
                "mode": "Gratuit avec pub",
                "url": url_t,
                "logo": "icones/streaming/plat-1754.png",
            }],
        })
    return sortie


def _annoter_disponibilite_catalogue_local(
    items: list[dict],
    source_tag: str,
    provider_id: int,
    nom_plat: str,
    mode_plat: str,
    url_defaut: str,
    cle_dispo: str,
    cle_url: str,
    logo_rel: str,
    locaux: list[dict],
) -> None:
    """Nettoie les faux positifs TMDb d'une plateforme locale et annote les titres réellement disponibles."""
    if not items or not locaux:
        return
    par_titre: dict[str, dict] = {}
    for m in locaux:
        tn = _normaliser_titre_plex(m.get("titre") or "")
        if tn and tn not in par_titre:
            par_titre[tn] = m

    for it in items:
        if not isinstance(it, dict) or it.get("source") == source_tag:
            continue
        plats = it.get("streaming_fr")
        if not isinstance(plats, list):
            plats = []
            it["streaming_fr"] = plats
        plats[:] = [p for p in plats if int(p.get("id") or 0) != provider_id]

        trouve = None
        for cand in (it.get("titre"), it.get("titre_original")):
            tn = _normaliser_titre_plex(cand or "")
            if tn and tn in par_titre:
                trouve = par_titre[tn]
                break
        if trouve:
            url_t = trouve.get("url") or url_defaut
            it[cle_dispo] = True
            it[cle_url] = url_t
            plats.append({
                "id": provider_id,
                "nom": nom_plat,
                "mode": mode_plat,
                "url": url_t,
                "logo": logo_rel,
            })


def _annoter_disponibilite_tf1plus(items: list[dict]) -> None:
    """Remplace les faux positifs TMDb TF1+ par le vrai lien direct si le titre existe sur TF1+."""
    if not items:
        return
    tf1_items = _lire_donnees_tf1plus().get("items") or []
    if not tf1_items:
        importer_catalogue_tf1plus_auto(forcer=False)
        tf1_items = _lire_donnees_tf1plus().get("items") or []
    _annoter_disponibilite_catalogue_local(
        items=items,
        source_tag="tf1plus",
        provider_id=ID_TF1PLUS,
        nom_plat="TF1+",
        mode_plat="Gratuit avec pub",
        url_defaut="https://www.tf1.fr/programmes-tv/films",
        cle_dispo="tf1_disponible",
        cle_url="tf1_url",
        logo_rel="icones/streaming/plat-1754.png",
        locaux=tf1_items,
    )


# ==============================================================================
# FRANCE TV GRATUIT (CATALOGUE RÉEL DIRECT DEPUIS FRANCE.TV)
# ==============================================================================

def _extraire_contents_rsc_francetv(html_txt: str) -> list[dict[str, Any]]:
    """Extrait tous les blocs {"content":{...}} depuis les chunks RSC Next.js de france.tv."""
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html_txt or "", re.S)
    rsc_morceaux: list[str] = []
    for ch in chunks:
        try:
            rsc_morceaux.append(json.loads('"' + ch + '"'))
        except Exception:
            pass
    rsc = "".join(rsc_morceaux)
    dec = json.JSONDecoder()
    items: list[dict[str, Any]] = []
    pos = 0
    needle = '{"content":{'
    while True:
        idx = rsc.find(needle, pos)
        if idx == -1:
            break
        try:
            obj, end = dec.raw_decode(rsc, idx)
            c = obj.get("content") if isinstance(obj, dict) else None
            if isinstance(c, dict) and c.get("title") and c.get("url"):
                items.append(c)
            pos = end
        except Exception:
            pos = idx + len(needle)
    return items


def _duree_iso_en_minutes(iso_str: Any) -> int:
    """Convertit une durée ISO-8601 (ex. PT1H53M42S) en minutes entières."""
    s = str(iso_str or "").strip().upper()
    if not s:
        return 0
    m = re.match(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", s)
    if not m:
        return 0
    heures = int(m.group(1) or 0)
    minutes = int(m.group(2) or 0)
    secondes = int(m.group(3) or 0)
    total = heures * 60 + minutes + (1 if secondes >= 30 else 0)
    return total


def _lire_donnees_francetv() -> dict[str, Any]:
    """Lit le cache disque du catalogue réel France TV."""
    if not FICHIER_FRANCETV.is_file():
        return {"maj_ts": 0, "items": []}
    try:
        lu = json.loads(FICHIER_FRANCETV.read_text(encoding="utf-8"))
        if isinstance(lu, dict) and isinstance(lu.get("items"), list):
            return lu
    except Exception:
        pass
    return {"maj_ts": 0, "items": []}


def etat_francetv() -> dict[str, Any]:
    """Retourne l'état du catalogue France TV synchronisé."""
    d = _lire_donnees_francetv()
    items = d.get("items") or []
    return {
        "ok": True,
        "total": len(items),
        "nb_films": sum(1 for x in items if x.get("media_type") == "movie"),
        "nb_series": sum(1 for x in items if x.get("media_type") == "tv"),
        "maj_ts": d.get("maj_ts", 0),
        "url": "https://www.france.tv/films/",
    }


def importer_catalogue_francetv_auto(forcer: bool = False) -> dict[str, Any]:
    """Importe le catalogue réel France TV (films et séries) depuis les flux RSC officiels france.tv."""
    with _verrou_francetv:
        data_exist = _lire_donnees_francetv()
        maintenant = time.time()
        existants = data_exist.get("items") or []
        if not forcer and existants and (maintenant - float(data_exist.get("maj_ts") or 0.0)) < 6 * 3600:
            nf = sum(1 for x in existants if x.get("media_type") == "movie")
            ns = sum(1 for x in existants if x.get("media_type") == "tv")
            return {"ok": True, "deja_a_jour": True, "total": len(existants), "nb_films": nf, "nb_series": ns}

        hdrs = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept-Language": "fr-FR,fr;q=0.9",
        }
        pages_films = (
            "/films/",
            "/films/films-comedie/",
            "/films/films-drame/",
            "/films/films-suspense/",
            "/films/films-d-animation/",
            "/films/courts-metrages/",
            "/films/toutes-les-videos/",
        )
        pages_series = (
            "/series-et-fictions/",
            "/series-et-fictions/series-policieres/",
            "/series-et-fictions/series-drame/",
            "/series-et-fictions/series-comedie/",
            "/series-et-fictions/series-thriller/",
            "/series-et-fictions/series-animees/",
        )

        items: list[dict[str, Any]] = []
        vus_urls: set[str] = set()
        erreurs: list[str] = []

        def _collecter(client: httpx.Client, chemin: str, mtype: str) -> None:
            try:
                r = client.get("https://www.france.tv" + chemin)
                r.raise_for_status()
            except Exception as ex_page:
                erreurs.append(f"{chemin}: {ex_page}")
                return

            for c in _extraire_contents_rsc_francetv(r.text):
                rel_u = str(c.get("url") or "").strip()
                ctype = str(c.get("type") or "").strip().lower()
                if not rel_u.startswith("/"):
                    continue
                if mtype == "movie":
                    if ctype != "video" or not rel_u.startswith("/films/") or rel_u.startswith("/films/rencontre-s/"):
                        continue
                else:
                    if ctype != "program" or rel_u.startswith("/collection/"):
                        continue

                url_canon = "https://www.france.tv" + rel_u
                if url_canon in vus_urls:
                    continue
                titre = _nettoyer_texte_tf1plus(c.get("title"))
                if not titre:
                    continue
                vus_urls.add(url_canon)

                slug = rel_u.rstrip("/").rsplit("/", 1)[-1]
                if slug.endswith(".html"):
                    slug = slug[:-5]
                annee = ""
                for champ_an in (c.get("year"), c.get("caption"), c.get("broadcastBeginDate")):
                    m_an = re.search(r"\b(19\d{2}|20\d{2})\b", str(champ_an or ""))
                    if m_an:
                        annee = m_an.group(1)
                        break

                imgs = c.get("images") if isinstance(c.get("images"), dict) else {}
                img_exp = imgs.get("expanded") if isinstance(imgs.get("expanded"), dict) else {}
                img_base = imgs.get("base") if isinstance(imgs.get("base"), dict) else {}
                image = str(
                    img_exp.get("x1")
                    or img_base.get("x2")
                    or img_base.get("x1")
                    or ""
                ).strip()

                cat_obj = c.get("category") if isinstance(c.get("category"), dict) else {}
                categorie = _nettoyer_texte_tf1plus(cat_obj.get("label")) or ("France TV · Série" if mtype == "tv" else "France TV · Film")
                chaine = _nettoyer_texte_tf1plus(c.get("channel")) or "france.tv"
                synopsis = _nettoyer_texte_tf1plus(c.get("description") or c.get("subtitle"))
                duree_min = _duree_iso_en_minutes(c.get("duration"))
                items.append({
                    "slug": slug,
                    "titre": titre,
                    "media_type": mtype,
                    "annee": annee,
                    "duree_min": duree_min,
                    "synopsis": synopsis,
                    "categorie": categorie,
                    "chaine": chaine,
                    "image": image,
                    "backdrop": image,
                    "url": url_canon,
                })

        try:
            with httpx.Client(trust_env=False, timeout=18.0, headers=hdrs, follow_redirects=True) as client:
                for p in pages_films:
                    _collecter(client, p, "movie")
                for p in pages_series:
                    _collecter(client, p, "tv")
        except Exception as ex:
            log.warning("Guide TV : échec import France TV : %s", ex)
            nf_ex = sum(1 for x in existants if x.get("media_type") == "movie")
            ns_ex = sum(1 for x in existants if x.get("media_type") == "tv")
            return {"ok": False, "erreur": str(ex), "total": len(existants), "nb_films": nf_ex, "nb_series": ns_ex}

        if items:
            FICHIER_FRANCETV.parent.mkdir(parents=True, exist_ok=True)
            tmp = FICHIER_FRANCETV.with_suffix(".tmp")
            payload = {
                "maj_ts": int(maintenant),
                "total": len(items),
                "items": items,
            }
            tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            os.replace(tmp, FICHIER_FRANCETV)
            _cache_compteurs_streaming.clear()
            nf = sum(1 for x in items if x.get("media_type") == "movie")
            ns = sum(1 for x in items if x.get("media_type") == "tv")
            log.info("Guide TV France TV réel : %d programmes importés (%d films, %d séries)", len(items), nf, ns)
            return {"ok": True, "total": len(items), "nb_films": nf, "nb_series": ns}

        nf_ex = sum(1 for x in existants if x.get("media_type") == "movie")
        ns_ex = sum(1 for x in existants if x.get("media_type") == "tv")
        return {
            "ok": False,
            "erreur": "; ".join(erreurs) if erreurs else "Aucun programme France TV extrait",
            "total": len(existants),
            "nb_films": nf_ex,
            "nb_series": ns_ex,
        }


def catalogue_francetv_formate(type_media: str = "all", recherche: str = "") -> list[dict]:
    """Renvoie les fiches réelles France TV formatées pour la grille du Guide TV."""
    data = _lire_donnees_francetv()
    q_norm = _normaliser_titre_plex(recherche) if recherche else ""
    sortie = []
    for it in (data.get("items") or []):
        mtype = it.get("media_type") or "movie"
        if type_media == "movie" and mtype != "movie":
            continue
        if type_media == "tv" and mtype != "tv":
            continue
        if q_norm and q_norm not in _normaliser_titre_plex(it.get("titre") or ""):
            continue
        url_f = it.get("url") or "https://www.france.tv/films/"
        slug = it.get("slug") or f"item_{len(sortie)}"
        chaine = it.get("chaine") or "france.tv"
        sortie.append({
            "id": f"francetv_{mtype}_{slug}",
            "tmdb_id": 0,
            "media_type": mtype,
            "titre": it.get("titre") or "",
            "synopsis": it.get("synopsis") or f"Disponible gratuitement sur France TV ({chaine}).",
            "annee": it.get("annee") or "",
            "duree_min": int(it.get("duree_min") or 0),
            "note": 0,
            "categorie": it.get("categorie") or "France TV",
            "chaine_francetv": chaine,
            "image": it.get("image") or "",
            "image_hd": it.get("image") or "",
            "backdrop": it.get("backdrop") or it.get("image") or "",
            "source": "francetv",
            "est_francetv": True,
            "francetv_disponible": True,
            "francetv_url": url_f,
            "direct_url": url_f,
            "lien_direct": url_f,
            "streaming_fr": [{
                "id": ID_FRANCETV,
                "nom": "France TV",
                "mode": "Gratuit",
                "url": url_f,
                "logo": "icones/streaming/plat-236.png",
            }],
        })
    return sortie


def _annoter_disponibilite_francetv(items: list[dict]) -> None:
    """Remplace les faux positifs TMDb France TV par le vrai lien direct si le titre existe sur france.tv."""
    if not items:
        return
    ftv_items = _lire_donnees_francetv().get("items") or []
    if not ftv_items:
        importer_catalogue_francetv_auto(forcer=False)
        ftv_items = _lire_donnees_francetv().get("items") or []
    _annoter_disponibilite_catalogue_local(
        items=items,
        source_tag="francetv",
        provider_id=ID_FRANCETV,
        nom_plat="France TV",
        mode_plat="Gratuit",
        url_defaut="https://www.france.tv/films/",
        cle_dispo="francetv_disponible",
        cle_url="francetv_url",
        logo_rel="icones/streaming/plat-236.png",
        locaux=ftv_items,
    )


def _date_fr_vers_iso(date_fr: str) -> str:
    """Convertit une date JJ/MM/AAAA (ou AAAA-MM-JJ) en format ISO triable AAAA-MM-JJ."""
    s = str(date_fr or "").strip()
    if len(s) >= 10 and s[2] == "/" and s[5] == "/":
        return f"{s[6:10]}-{s[3:5]}-{s[0:2]}"
    if len(s) >= 10 and s[4] == "-" and s[7] == "-":
        return s[:10]
    return ""


def _lire_donnees_cafeyn() -> dict:
    try:
        if FICHIER_CAFEYN.is_file():
            d = json.loads(FICHIER_CAFEYN.read_text(encoding="utf-8"))
            if isinstance(d, dict) and isinstance(d.get("items"), list):
                return d
    except Exception:
        pass
    return {"maj_ts": 0, "nb_magazines": 0, "nb_journaux": 0, "total": 0, "items": []}


def synchroniser_cafeyn(items_bruts: list[dict], remplacer: bool = False) -> dict:
    """Reçoit et enregistre les magazines & journaux envoyés par le script Cafeyn Sync (cafeyn-sync.user.js)."""
    maintenant = time.time()
    exist = {} if remplacer else {
        int(it.get("publication_id") or 0): it
        for it in (_lire_donnees_cafeyn().get("items") or [])
        if int(it.get("publication_id") or 0) > 0
    }
    ajoutes = 0
    for raw in (items_bruts or []):
        pid = int(raw.get("publication_id") or raw.get("publicationId") or 0)
        titre = (raw.get("titre") or raw.get("title") or "").strip()
        if not pid or not titre:
            continue
        est_journal = (raw.get("type_presse") == "journal") or (raw.get("media_type") == "tv")
        entree = {
            "publication_id": pid,
            "issue_id": int(raw.get("issue_id") or raw.get("id") or 0),
            "titre": titre,
            "image": (raw.get("image") or raw.get("cover") or "").strip(),
            "date_parution": (raw.get("date_parution") or "").strip(),
            "annee": (raw.get("annee") or "").strip(),
            "categorie": (raw.get("categorie") or ("Journaux & Régions" if est_journal else "Magazines")).strip(),
            "media_type": "tv" if est_journal else "movie",
            "type_presse": "journal" if est_journal else "magazine",
            "url": (raw.get("url") or "https://www.cafeyn.co/fr/newsstand").strip(),
        }
        if pid not in exist:
            ajoutes += 1
        exist[pid] = entree

    liste = list(exist.values())
    liste.sort(key=lambda x: (_date_fr_vers_iso(x.get("date_parution") or ""), x.get("titre") or ""), reverse=True)
    nb_mag = sum(1 for it in liste if (it.get("media_type") or "movie") == "movie")
    nb_jrn = sum(1 for it in liste if (it.get("media_type") or "movie") == "tv")
    payload = {
        "maj_ts": int(maintenant),
        "total": len(liste),
        "nb_magazines": nb_mag,
        "nb_journaux": nb_jrn,
        "items": liste,
    }
    FICHIER_CAFEYN.parent.mkdir(parents=True, exist_ok=True)
    FICHIER_CAFEYN.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    _cache_compteurs_streaming.clear()
    log.info("Guide TV Cafeyn sync script : %d titres (%d ajoutés, %d magazines, %d journaux)", len(liste), ajoutes, nb_mag, nb_jrn)
    return {"ok": True, "ajoutes": ajoutes, "total": len(liste), "nb_magazines": nb_mag, "nb_journaux": nb_jrn}


def importer_catalogue_cafeyn_auto(forcer: bool = False) -> dict:
    """Synchronise automatiquement les magazines et journaux inclus sur Cafeyn via le navigateur (arrière-plan)."""
    data_act = _lire_donnees_cafeyn()
    maintenant = time.time()
    if not forcer and data_act.get("items") and (maintenant - float(data_act.get("maj_ts") or 0.0)) < 6 * 3600:
        return {
            "ok": True,
            "total": len(data_act["items"]),
            "nb_magazines": int(data_act.get("nb_magazines") or 0),
            "nb_journaux": int(data_act.get("nb_journaux") or 0),
            "cache": True,
        }
    if not callable(_fournisseur_cafeyn_auto):
        return {"ok": False, "erreur": "Fournisseur Cafeyn non initialisé."}
    try:
        res = _fournisseur_cafeyn_auto()
        items = (res or {}).get("items") or []
        if items:
            items.sort(key=lambda x: (_date_fr_vers_iso(x.get("date_parution") or ""), x.get("titre") or ""), reverse=True)
            nb_mag = sum(1 for it in items if (it.get("media_type") or "movie") == "movie")
            nb_jrn = sum(1 for it in items if (it.get("media_type") or "movie") == "tv")
            payload = {
                "maj_ts": int(maintenant),
                "total": len(items),
                "nb_magazines": nb_mag,
                "nb_journaux": nb_jrn,
                "items": items,
            }
            FICHIER_CAFEYN.parent.mkdir(parents=True, exist_ok=True)
            FICHIER_CAFEYN.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
            _cache_compteurs_streaming.clear()
            log.info("Guide TV Cafeyn : %d titres synchronisés (%d magazines, %d journaux)", len(items), nb_mag, nb_jrn)
            return {"ok": True, "total": len(items), "nb_magazines": nb_mag, "nb_journaux": nb_jrn}
        return {"ok": False, "erreur": (res or {}).get("erreur") or "Aucune publication Cafeyn récupérée (connecte-toi sur cafeyn.co)."}
    except Exception as e:
        log.warning("Guide TV Cafeyn synchro : %s", e)
        return {"ok": False, "erreur": str(e)}


def catalogue_cafeyn_formate(type_media: str = "all", recherche: str = "") -> list[dict]:
    """Renvoie les magazines et journaux Cafeyn formatés pour la grille du Guide TV."""
    data = _lire_donnees_cafeyn()
    q_norm = _normaliser_titre_plex(recherche) if recherche else ""
    aujourdhui_fr = time.strftime("%d/%m/%Y")
    sortie = []
    for it in (data.get("items") or []):
        mtype = it.get("media_type") or "movie"  # movie = Magazine, tv = Journal
        if type_media in ("movie", "magazine") and mtype != "movie":
            continue
        if type_media in ("tv", "journal") and mtype != "tv":
            continue
        if q_norm:
            cible = _normaliser_titre_plex((it.get("titre") or "") + " " + (it.get("categorie") or ""))
            if q_norm not in cible:
                continue
        url_c = it.get("url") or "https://www.cafeyn.co/fr/newsstand"
        est_journal = mtype == "tv"
        date_txt = it.get("date_parution") or ""
        cat_txt = it.get("categorie") or ("Presse Quotidienne" if est_journal else "Magazine")
        pid = int(it.get("publication_id") or 0)
        issue_id = int(it.get("issue_id") or 0)
        sortie.append({
            "id": f"cafeyn_{pid}",
            "publication_id": pid,
            "issue_id": issue_id,
            "tmdb_id": 0,
            "media_type": mtype,
            "type_presse": "journal" if est_journal else "magazine",
            "titre": it.get("titre") or "",
            "synopsis": f"{'Journal' if est_journal else 'Magazine'} inclus sur Cafeyn — Catégorie : {cat_txt}" + (f" · Parution du {date_txt}." if date_txt else "."),
            "annee": date_txt or (it.get("annee") or ""),
            "date_parution": date_txt,
            "est_du_jour": bool(date_txt and date_txt == aujourdhui_fr),
            "duree_min": 0,
            "note": 0,
            "categorie": cat_txt,
            "image": it.get("image") or "",
            "image_hd": it.get("image") or "",
            "backdrop": it.get("image") or "",
            "source": "cafeyn",
            "est_cafeyn": True,
            "cafeyn_url": url_c,
            "direct_url": url_c,
            "lien_direct": url_c,
            "streaming_fr": [{
                "id": ID_CAFEYN,
                "nom": "Cafeyn",
                "mode": "Presse incluse",
                "url": url_c,
                "logo": "icones/streaming/plat-9903.png",
            }],
        })
    sortie.sort(key=lambda x: (_date_fr_vers_iso(x.get("date_parution") or ""), x.get("titre") or ""), reverse=True)
    return sortie


def resoudre_favoris_presse_cafeyn(items_favoris: list[dict], rafraichir_si_obsolete: bool = False) -> tuple[list[dict], bool]:
    """Met à jour dynamiquement les journaux & magazines favoris vers leur dernière parution du jour."""
    if not isinstance(items_favoris, list):
        return [], False

    data_caf = _lire_donnees_cafeyn()
    date_jour_iso = time.strftime("%Y-%m-%d")
    aujourdhui_fr = time.strftime("%d/%m/%Y")
    maj_ts = int(data_caf.get("maj_ts") or 0)
    cache_du_jour = bool(maj_ts and time.strftime("%Y-%m-%d", time.localtime(maj_ts)) == date_jour_iso)
    if rafraichir_si_obsolete and (not data_caf.get("items") or not cache_du_jour):
        importer_catalogue_cafeyn_auto(forcer=True)
        data_caf = _lire_donnees_cafeyn()

    par_pid: dict[int, dict] = {}
    par_titre: dict[str, dict] = {}
    for it in (data_caf.get("items") or []):
        pid = int(it.get("publication_id") or 0)
        if pid > 0:
            prec_p = par_pid.get(pid)
            if not prec_p or _date_fr_vers_iso(it.get("date_parution") or "") >= _date_fr_vers_iso(prec_p.get("date_parution") or ""):
                par_pid[pid] = it
        t_norm = _normaliser_titre_plex(it.get("titre") or "")
        if t_norm:
            prec_t = par_titre.get(t_norm)
            if not prec_t or _date_fr_vers_iso(it.get("date_parution") or "") >= _date_fr_vers_iso(prec_t.get("date_parution") or ""):
                par_titre[t_norm] = it

    cfg_auto_global = bool(config_guidetv().get("auto_journal_du_jour", True))
    sortie = []
    modifie = False

    for raw in items_favoris:
        if not isinstance(raw, dict):
            continue
        fav = dict(raw)
        cle_str = str(fav.get("cle") or "")
        type_fav = str(fav.get("type") or "").lower()
        est_presse = bool(
            fav.get("est_cafeyn")
            or type_fav in ("journal", "magazine")
            or cle_str.startswith("cafeyn_")
            or "cafeyn.co" in str(fav.get("url") or "")
        )
        if est_presse:
            fav["est_cafeyn"] = True
            pid = int(fav.get("publication_id") or 0)
            if not pid and cle_str.startswith("cafeyn_"):
                suffixe = cle_str.split("_", 1)[1]
                if suffixe.isdigit():
                    pid = int(suffixe)
            match = par_pid.get(pid) if pid > 0 else None
            if not match:
                match = par_titre.get(_normaliser_titre_plex(fav.get("titre") or ""))

            suivi_auto_indiv = fav.get("auto_journal_du_jour")
            if type_fav == "journal" and suivi_auto_indiv is None:
                suivi_auto_indiv = True
                fav["auto_journal_du_jour"] = True

            if match and suivi_auto_indiv is not False and (cfg_auto_global or type_fav != "journal"):
                nouveau_pid = int(match.get("publication_id") or pid or 0)
                nouvel_issue = int(match.get("issue_id") or 0)
                nouvelle_date = (match.get("date_parution") or "").strip()
                nouvelle_url = (match.get("url") or fav.get("url") or "").strip()
                nouvelle_img = (match.get("image") or fav.get("image") or "").strip()

                if (
                    (nouvelle_url and nouvelle_url != fav.get("url"))
                    or (nouvelle_date and nouvelle_date != fav.get("date_parution"))
                    or (nouvel_issue and nouvel_issue != int(fav.get("issue_id") or 0))
                ):
                    modifie = True

                if nouveau_pid > 0:
                    fav["publication_id"] = nouveau_pid
                if nouvel_issue > 0:
                    fav["issue_id"] = nouvel_issue
                if nouvelle_date:
                    fav["date_parution"] = nouvelle_date
                if nouvelle_url:
                    fav["url"] = nouvelle_url
                if nouvelle_img:
                    fav["image"] = nouvelle_img

            fav["est_du_jour"] = bool((fav.get("date_parution") or "").strip() == aujourdhui_fr)

        sortie.append(fav)

    return sortie, modifie


def lister_journaux_du_jour(items_favoris: list[dict] | None = None, forcer_sync: bool = False) -> dict:
    """Retourne les journaux du jour (Cafeyn) et l'état des journaux favoris mis à jour."""
    if forcer_sync:
        importer_catalogue_cafeyn_auto(forcer=True)

    data_caf = _lire_donnees_cafeyn()
    cfg = config_guidetv()
    auto_journal = bool(cfg.get("auto_journal_du_jour", True))
    date_jour = time.strftime("%d/%m/%Y")
    date_jour_iso = time.strftime("%Y-%m-%d")
    maj_ts = int(data_caf.get("maj_ts") or 0)
    cache_est_du_jour = bool(maj_ts and time.strftime("%Y-%m-%d", time.localtime(maj_ts)) == date_jour_iso)

    tous_journaux = catalogue_cafeyn_formate(type_media="journal")
    du_jour = [j for j in tous_journaux if j.get("date_parution") == date_jour]
    date_effective = date_jour if du_jour else (tous_journaux[0].get("date_parution") if tous_journaux else "")

    favs_enrichis, _ = resoudre_favoris_presse_cafeyn(items_favoris or [], rafraichir_si_obsolete=False)
    favoris_journaux = [f for f in favs_enrichis if f.get("type") == "journal"]

    return {
        "ok": True,
        "date_jour": date_jour,
        "date_effective": date_effective,
        "nb_du_jour": len(du_jour),
        "journaux_du_jour": du_jour,
        "favoris_journaux": favoris_journaux,
        "auto_journal_du_jour": auto_journal,
        "cache_maj_ts": maj_ts,
        "cache_est_du_jour": cache_est_du_jour,
    }


def catalogue_streaming(type_media: str = "movie", provider_ids: list[int] | None = None, page: int = 1) -> dict:
    """Récupère les films ou séries populaires disponibles en streaming selon les abonnements."""
    if provider_ids == [ID_CAFEYN] or (provider_ids and ID_CAFEYN in provider_ids and len(provider_ids) == 1):
        data_caf = _lire_donnees_cafeyn()
        if not (data_caf.get("items") or []) or (time.time() - float(data_caf.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_cafeyn_auto(forcer=False)
            data_caf = _lire_donnees_cafeyn()
        res_caf = catalogue_cafeyn_formate(type_media=type_media)
        return {
            "ok": True,
            "source": "cafeyn",
            "est_presse": True,
            "type_media": "all" if type_media == "all" else ("tv" if type_media in ("tv", "journal") else "movie"),
            "nb_magazines": int(data_caf.get("nb_magazines") or 0),
            "nb_journaux": int(data_caf.get("nb_journaux") or 0),
            "total_resultats": len(res_caf),
            "resultats": res_caf,
        }
    if provider_ids == [ID_RAKUTEN_AVOD] or (provider_ids and ID_RAKUTEN_AVOD in provider_ids and len(provider_ids) == 1):
        data_rak = _lire_donnees_rakuten()
        if not (data_rak.get("items") or []) or (time.time() - float(data_rak.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_rakuten_auto(forcer=False)
        res_rak = catalogue_rakuten_formate(type_media=type_media)
        _annoter_disponibilite_plex(res_rak)
        return {
            "ok": True,
            "source": "rakuten",
            "type_media": "all" if type_media == "all" else ("tv" if type_media == "tv" else "movie"),
            "total_resultats": len(res_rak),
            "resultats": res_rak,
        }
    if provider_ids == [ID_TF1PLUS] or (provider_ids and ID_TF1PLUS in provider_ids and len(provider_ids) == 1):
        data_tf1 = _lire_donnees_tf1plus()
        if not (data_tf1.get("items") or []) or (time.time() - float(data_tf1.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_tf1plus_auto(forcer=False)
        res_tf1 = catalogue_tf1plus_formate(type_media=type_media)
        _annoter_disponibilite_plex(res_tf1)
        return {
            "ok": True,
            "source": "tf1plus",
            "type_media": "all" if type_media == "all" else ("tv" if type_media == "tv" else "movie"),
            "total_catalogue": len(res_tf1),
            "total_resultats": len(res_tf1),
            "resultats": res_tf1,
        }
    if provider_ids == [ID_FRANCETV] or (provider_ids and ID_FRANCETV in provider_ids and len(provider_ids) == 1):
        data_ftv = _lire_donnees_francetv()
        if not (data_ftv.get("items") or []) or (time.time() - float(data_ftv.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_francetv_auto(forcer=False)
        res_ftv = catalogue_francetv_formate(type_media=type_media)
        _annoter_disponibilite_plex(res_ftv)
        return {
            "ok": True,
            "source": "francetv",
            "type_media": "all" if type_media == "all" else ("tv" if type_media == "tv" else "movie"),
            "total_catalogue": len(res_ftv),
            "total_resultats": len(res_ftv),
            "resultats": res_ftv,
        }
    if provider_ids == [ID_MOLOTOV] or (provider_ids and ID_MOLOTOV in provider_ids and len(provider_ids) == 1):
        data_mol = _lire_donnees_molotov()
        if not (data_mol.get("items") or []) or (time.time() - float(data_mol.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_molotov_auto(forcer=False)
        res_mol = catalogue_molotov_formate(type_media=type_media)
        _annoter_disponibilite_plex(res_mol)
        _annoter_disponibilite_freecine(res_mol)
        return {
            "ok": True,
            "source": "molotov",
            "type_media": "all" if type_media == "all" else ("tv" if type_media == "tv" else "movie"),
            "total_resultats": len(res_mol),
            "resultats": res_mol,
        }

    if provider_ids == [ID_FREECINE] or (provider_ids and ID_FREECINE in provider_ids and len(provider_ids) == 1):
        # Synchronisation automatique transparente si vide ou plus de 6 h
        data_fc = _lire_donnees_freecine()
        if not (data_fc.get("items") or []) or (time.time() - float(data_fc.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_freecine_auto(forcer=False)
        res_fc = catalogue_freecine_formate(type_media=type_media)
        _annoter_disponibilite_plex(res_fc)
        return {
            "ok": True,
            "source": "freecine",
            "type_media": "tv" if type_media == "tv" else "movie",
            "total_resultats": len(res_fc),
            "resultats": res_fc,
        }

    if provider_ids == [538] or (provider_ids and 538 in provider_ids and len(provider_ids) == 1):
        try:
            import pilote
            return pilote.medias_plex_catalogue(type_media=type_media)
        except Exception:
            try:
                import service.pilote as pilote
                return pilote.medias_plex_catalogue(type_media=type_media)
            except Exception as e:
                return {"ok": False, "erreur": str(e), "resultats": []}

    cfg = config_guidetv()
    cle_tmdb = cfg.get("cle_tmdb", "")
    if not cle_tmdb:
        return {"ok": False, "erreur": "Clé TMDb non configurée", "resultats": []}

    abos = provider_ids if provider_ids is not None else cfg.get("abonnements", [8, 119, 337, 381, 350, 1899, 538, ID_FREECINE])
    if not abos:
        abos = [8, 119, 337]

    endpoint = "tv" if type_media == "tv" else "movie"
    url = f"https://api.themoviedb.org/3/discover/{endpoint}"
    headers, params = _entetes_et_params_tmdb(cle_tmdb)
    tmdb_abos = [i for i in abos if i not in (538, ID_FREECINE, ID_RAKUTEN_AVOD, ID_MOLOTOV, ID_CAFEYN, ID_TF1PLUS, ID_FRANCETV)]
    if not tmdb_abos:
        tmdb_abos = [8, 119, 337]
    params.update({
        "watch_region": "FR",
        "with_watch_providers": "|".join(str(i) for i in tmdb_abos),
        "sort_by": "popularity.desc",
        "language": "fr-FR",
        "page": max(1, page),
    })
    est_requete_vod_payante = bool(provider_ids) and all(int(i) in IDS_VOD_PAYANTES_CONNUS for i in provider_ids)
    if est_requete_vod_payante:
        params["with_watch_monetization_types"] = "rent|buy"
    elif bool(cfg.get("sans_vod_payante", True)):
        params["with_watch_monetization_types"] = "flatrate|free|ads"

    try:
        with httpx.Client(timeout=6.0) as client:
            r = client.get(url, headers=headers, params=params)
            if not r.is_success:
                return {"ok": False, "erreur": f"TMDb HTTP {r.status_code}", "resultats": []}
            data = r.json()
            items = []
            for item in data.get("results", []):
                poster = item.get("poster_path")
                backdrop = item.get("backdrop_path")
                titre = item.get("title") or item.get("name") or ""
                date_pub = item.get("release_date") or item.get("first_air_date") or ""
                annee = date_pub[:4] if len(date_pub) >= 4 else ""
                items.append({
                    "id": f"tmdb_{endpoint}_{item.get('id')}",
                    "tmdb_id": item.get("id"),
                    "titre": titre,
                    "titre_original": item.get("original_title") or item.get("original_name") or "",
                    "media_type": endpoint,
                    "synopsis": item.get("overview") or "Aucun synopsis disponible.",
                    "note": round(item.get("vote_average", 0), 1),
                    "vote_count": item.get("vote_count", 0),
                    "date": date_pub,
                    "annee": annee,
                    "image_hd": f"https://image.tmdb.org/t/p/w500{poster}" if poster else (f"https://image.tmdb.org/t/p/w780{backdrop}" if backdrop else ""),
                    "backdrop": f"https://image.tmdb.org/t/p/w780{backdrop}" if backdrop else "",
                    "streaming_fr": [],
                })

            _enrichir_streaming_parallele(items, cle_tmdb, max_items=20)

            # Si l'utilisateur a filtré sur une plateforme précise non-VOD (ex. TF1+, M6+, Arte…),
            # écarter les faux positifs TMDb qui n'y sont qu'en location/achat payant (rent/buy)
            if provider_ids and len(tmdb_abos) == 1 and not est_requete_vod_payante and bool(cfg.get("sans_vod_payante", True)):
                pid_cible = int(tmdb_abos[0])
                items_verifies = [
                    it for it in items
                    if any(int(p.get("id") or 0) == pid_cible for p in (it.get("streaming_fr") or []))
                ]
                if items_verifies:
                    items = items_verifies

            # Si l'utilisateur est abonné à son serveur Plex (538) — injecté uniquement en page 1
            if page == 1 and 538 in abos and (provider_ids is None or 538 in provider_ids):
                try:
                    import pilote
                    plex_res = pilote.medias_plex_catalogue(type_media=type_media)
                except Exception:
                    try:
                        import service.pilote as pilote
                        plex_res = pilote.medias_plex_catalogue(type_media=type_media)
                    except Exception:
                        plex_res = {}
                if plex_res.get("ok") and plex_res.get("resultats"):
                    items = plex_res["resultats"] + items

            _annoter_disponibilite_plex(items)
            _annoter_disponibilite_freecine(items)
            _annoter_disponibilite_tf1plus(items)
            _annoter_disponibilite_francetv(items)
            if page == 1 and ID_FREECINE in abos and (provider_ids is None or ID_FREECINE in provider_ids):
                fc_extra = catalogue_freecine_formate(type_media=type_media)[:10]
                deja_t = {_normaliser_titre_plex(x.get("titre", "")) for x in items}
                for fc in fc_extra:
                    if _normaliser_titre_plex(fc.get("titre", "")) not in deja_t:
                        items.append(fc)
            if page == 1 and ID_TF1PLUS in abos and provider_ids is None:
                data_tf1_page = _lire_donnees_tf1plus()
                if not (data_tf1_page.get("items") or []):
                    importer_catalogue_tf1plus_auto(forcer=False)
                tf1_extra = catalogue_tf1plus_formate(type_media=type_media)[:10]
                deja_t = {_normaliser_titre_plex(x.get("titre", "")) for x in items}
                for tf1_it in tf1_extra:
                    tn = _normaliser_titre_plex(tf1_it.get("titre", ""))
                    if tn not in deja_t:
                        deja_t.add(tn)
                        items.append(tf1_it)
            if page == 1 and ID_FRANCETV in abos and provider_ids is None:
                data_ftv_page = _lire_donnees_francetv()
                if not (data_ftv_page.get("items") or []):
                    importer_catalogue_francetv_auto(forcer=False)
                ftv_extra = catalogue_francetv_formate(type_media=type_media)[:10]
                deja_t = {_normaliser_titre_plex(x.get("titre", "")) for x in items}
                for ftv_it in ftv_extra:
                    tn = _normaliser_titre_plex(ftv_it.get("titre", ""))
                    if tn not in deja_t:
                        deja_t.add(tn)
                        items.append(ftv_it)
            return {
                "ok": True,
                "type_media": endpoint,
                "page": data.get("page", page),
                "total_pages": data.get("total_pages", 1),
                "total_catalogue": int(data.get("total_results") or len(items)),
                "total_resultats": len(items),
                "resultats": items,
            }
    except Exception as e:
        log.warning("Guide TV : erreur catalogue streaming : %s", e)
        return {"ok": False, "erreur": str(e), "resultats": []}


_cache_compteurs_streaming: dict[str, tuple[float, dict]] = {}


def compteurs_streaming(provider_ids: list[int] | None = None) -> dict:
    """Retourne le nombre réel de films et séries disponibles pour un service précis ou tous les abonnements actifs."""
    cfg = config_guidetv()
    sans_vod = bool(cfg.get("sans_vod_payante", True))
    abos = provider_ids if provider_ids is not None else cfg.get("abonnements", [8, 119, 337, 381, 350, 1899, 300, 1967, 9901, 9902])
    abos_norm = sorted({int(x) for x in abos if str(x).isdigit()})
    cle_cache = f"{int(sans_vod)}:" + ",".join(str(x) for x in abos_norm)
    maintenant = time.time()
    entree = _cache_compteurs_streaming.get(cle_cache)
    if entree and (maintenant - entree[0]) < 900:
        return entree[1]

    def _compter_local(items: list[dict]) -> tuple[int, int]:
        nf = sum(1 for it in items if (it.get("media_type") or "movie") == "movie")
        ns = sum(1 for it in items if (it.get("media_type") or "movie") == "tv")
        return nf, ns

    # Cas service autonome unique (Cafeyn Presse, Rakuten TV PUB, Free Ciné, Molotov Gratuit, Plex)
    if abos_norm == [ID_CAFEYN]:
        data_caf = _lire_donnees_cafeyn()
        if not (data_caf.get("items") or []):
            importer_catalogue_cafeyn_auto(forcer=False)
            data_caf = _lire_donnees_cafeyn()
        nm = int(data_caf.get("nb_magazines") or 0)
        nj = int(data_caf.get("nb_journaux") or 0)
        if not nm and not nj and (data_caf.get("items") or []):
            nm, nj = _compter_local(data_caf.get("items") or [])
        res = {
            "ok": True,
            "films": nm,
            "series": nj,
            "magazines": nm,
            "journaux": nj,
            "total": nm + nj,
            "source": "cafeyn",
            "est_presse": True,
        }
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    if abos_norm == [ID_RAKUTEN_AVOD]:
        data_rak = _lire_donnees_rakuten()
        if not (data_rak.get("items") or []):
            importer_catalogue_rakuten_auto(forcer=False)
            data_rak = _lire_donnees_rakuten()
        nf, ns = _compter_local(data_rak.get("items") or [])
        res = {"ok": True, "films": nf, "series": ns, "total": nf + ns, "source": "rakuten"}
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    if abos_norm == [ID_TF1PLUS]:
        data_tf1 = _lire_donnees_tf1plus()
        if not (data_tf1.get("items") or []) or (maintenant - float(data_tf1.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_tf1plus_auto(forcer=False)
            data_tf1 = _lire_donnees_tf1plus()
        nf, ns = _compter_local(data_tf1.get("items") or [])
        res = {"ok": True, "films": nf, "series": ns, "total": nf + ns, "source": "tf1plus"}
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    if abos_norm == [ID_FRANCETV]:
        data_ftv = _lire_donnees_francetv()
        if not (data_ftv.get("items") or []) or (maintenant - float(data_ftv.get("maj_ts") or 0.0)) > 6 * 3600:
            importer_catalogue_francetv_auto(forcer=False)
            data_ftv = _lire_donnees_francetv()
        nf, ns = _compter_local(data_ftv.get("items") or [])
        res = {"ok": True, "films": nf, "series": ns, "total": nf + ns, "source": "francetv"}
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    if abos_norm == [ID_FREECINE]:
        data_fc = _lire_donnees_freecine()
        if not (data_fc.get("items") or []):
            importer_catalogue_freecine_auto(forcer=False)
            data_fc = _lire_donnees_freecine()
        nf, ns = _compter_local(data_fc.get("items") or [])
        res = {"ok": True, "films": nf, "series": ns, "total": nf + ns, "source": "freecine"}
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    if abos_norm == [ID_MOLOTOV]:
        data_mol = _lire_donnees_molotov()
        if not (data_mol.get("items") or []):
            importer_catalogue_molotov_auto(forcer=False)
            data_mol = _lire_donnees_molotov()
        nf, ns = _compter_local(data_mol.get("items") or [])
        res = {"ok": True, "films": nf, "series": ns, "total": nf + ns, "source": "molotov"}
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    if abos_norm == [538]:
        nf, ns = 0, 0
        try:
            try:
                import pilote
            except Exception:
                import service.pilote as pilote
            r_f = pilote.medias_plex_catalogue(type_media="movie")
            r_s = pilote.medias_plex_catalogue(type_media="tv")
            nf = len(r_f.get("resultats") or []) if isinstance(r_f, dict) else 0
            ns = len(r_s.get("resultats") or []) if isinstance(r_s, dict) else 0
        except Exception:
            pass
        res = {"ok": True, "films": nf, "series": ns, "total": nf + ns, "source": "plex"}
        _cache_compteurs_streaming[cle_cache] = (maintenant, res)
        return res

    # Cas TMDb (plateforme précise ou cumul de tous les abonnements)
    nb_films = 0
    nb_series = 0
    cle_tmdb = cfg.get("cle_tmdb", "")
    tmdb_abos = [i for i in abos_norm if i not in (538, ID_FREECINE, ID_RAKUTEN_AVOD, ID_MOLOTOV, ID_CAFEYN, ID_TF1PLUS, ID_FRANCETV)]

    if cle_tmdb and tmdb_abos:
        headers, base_params = _entetes_et_params_tmdb(cle_tmdb)
        prov_str = "|".join(str(i) for i in tmdb_abos)

        def _fetch_total(endpoint: str) -> int:
            params = dict(base_params)
            params.update({
                "watch_region": "FR",
                "with_watch_providers": prov_str,
                "language": "fr-FR",
                "page": 1,
            })
            est_req_vod = bool(provider_ids) and all(int(i) in IDS_VOD_PAYANTES_CONNUS for i in provider_ids)
            if est_req_vod:
                params["with_watch_monetization_types"] = "rent|buy"
            elif sans_vod:
                params["with_watch_monetization_types"] = "flatrate|free|ads"
            try:
                with httpx.Client(timeout=5.0) as client:
                    r = client.get(f"https://api.themoviedb.org/3/discover/{endpoint}", headers=headers, params=params)
                    if r.is_success:
                        return int(r.json().get("total_results") or 0)
            except Exception:
                pass
            return 0

        with ThreadPoolExecutor(max_workers=2) as pool:
            f_m = pool.submit(_fetch_total, "movie")
            f_t = pool.submit(_fetch_total, "tv")
            nb_films += f_m.result()
            nb_series += f_t.result()

    # Si mode "Tous mes abonnements", ajouter les catalogues locaux/autonomes cochés
    if provider_ids is None:
        if ID_FREECINE in abos_norm:
            nf, ns = _compter_local((_lire_donnees_freecine().get("items") or []))
            nb_films += nf
            nb_series += ns
        if ID_RAKUTEN_AVOD in abos_norm:
            nf, ns = _compter_local((_lire_donnees_rakuten().get("items") or []))
            nb_films += nf
            nb_series += ns
        if ID_MOLOTOV in abos_norm:
            nf, ns = _compter_local((_lire_donnees_molotov().get("items") or []))
            nb_films += nf
            nb_series += ns
        if ID_TF1PLUS in abos_norm:
            data_tf1_loc = _lire_donnees_tf1plus()
            if not (data_tf1_loc.get("items") or []):
                importer_catalogue_tf1plus_auto(forcer=False)
                data_tf1_loc = _lire_donnees_tf1plus()
            nf, ns = _compter_local((data_tf1_loc.get("items") or []))
            nb_films += nf
            nb_series += ns
        if ID_FRANCETV in abos_norm:
            data_ftv_loc = _lire_donnees_francetv()
            if not (data_ftv_loc.get("items") or []):
                importer_catalogue_francetv_auto(forcer=False)
                data_ftv_loc = _lire_donnees_francetv()
            nf, ns = _compter_local((data_ftv_loc.get("items") or []))
            nb_films += nf
            nb_series += ns
        if 538 in abos_norm:
            try:
                try:
                    import pilote
                except Exception:
                    import service.pilote as pilote
                r_f = pilote.medias_plex_catalogue(type_media="movie")
                r_s = pilote.medias_plex_catalogue(type_media="tv")
                nb_films += len(r_f.get("resultats") or []) if isinstance(r_f, dict) else 0
                nb_series += len(r_s.get("resultats") or []) if isinstance(r_s, dict) else 0
            except Exception:
                pass

    res = {"ok": True, "films": nb_films, "series": nb_series, "total": nb_films + nb_series, "source": "tmdb"}
    _cache_compteurs_streaming[cle_cache] = (maintenant, res)
    return res


def rechercher_tmdb(requete: str) -> dict:
    """Recherche multi-critères : films, séries ou acteurs avec leur filmographie complète."""
    requete = (requete or "").strip()
    if not requete:
        return {"ok": True, "requete": "", "resultats": [], "personnes": []}

    cfg = config_guidetv()
    cle_tmdb = cfg.get("cle_tmdb", "")
    if not cle_tmdb:
        return {"ok": False, "erreur": "Clé TMDb non configurée", "resultats": [], "personnes": []}

    headers, params = _entetes_et_params_tmdb(cle_tmdb)
    params.update({
        "query": requete,
        "language": "fr-FR",
        "page": 1,
    })

    try:
        with httpx.Client(timeout=6.0) as client:
            r = client.get("https://api.themoviedb.org/3/search/multi", headers=headers, params=params)
            if not r.is_success:
                return {"ok": False, "erreur": f"TMDb HTTP {r.status_code}", "resultats": [], "personnes": []}
            data = r.json()
            raw_results = data.get("results", [])

            personnes = []
            fictions = []

            for item in raw_results:
                mtype = item.get("media_type")
                if mtype == "person":
                    pid = item.get("id")
                    pnom = item.get("name")
                    photo = item.get("profile_path")
                    dept = item.get("known_for_department") or "Acteur"
                    filmographie = []
                    try:
                        rc = client.get(
                            f"https://api.themoviedb.org/3/person/{pid}/combined_credits",
                            headers=headers,
                            params={"language": "fr-FR"},
                            timeout=4.0
                        )
                        if rc.is_success:
                            cast = rc.json().get("cast", [])
                            cast.sort(key=lambda x: (1 if x.get("poster_path") else 0, x.get("vote_count", 0), x.get("popularity", 0)), reverse=True)
                            for c in cast[:20]:
                                cposter = c.get("poster_path")
                                cback = c.get("backdrop_path")
                                cdate = c.get("release_date") or c.get("first_air_date") or ""
                                filmographie.append({
                                    "tmdb_id": c.get("id"),
                                    "media_type": c.get("media_type", "movie"),
                                    "titre": c.get("title") or c.get("name") or "",
                                    "role": c.get("character") or "",
                                    "annee": cdate[:4] if len(cdate) >= 4 else "",
                                    "note": round(c.get("vote_average", 0), 1),
                                    "synopsis": c.get("overview") or "",
                                    "image_hd": f"https://image.tmdb.org/t/p/w500{cposter}" if cposter else (f"https://image.tmdb.org/t/p/w780{cback}" if cback else ""),
                                    "backdrop": f"https://image.tmdb.org/t/p/w780{cback}" if cback else "",
                                })
                    except Exception as ep:
                        log.debug("Erreur credits pour %s : %s", pnom, ep)

                    personnes.append({
                        "id": pid,
                        "nom": pnom,
                        "departement": dept,
                        "image": f"https://image.tmdb.org/t/p/w342{photo}" if photo else "",
                        "filmographie": filmographie,
                    })
                elif mtype in ("movie", "tv"):
                    poster = item.get("poster_path")
                    backdrop = item.get("backdrop_path")
                    titre = item.get("title") or item.get("name") or ""
                    date_pub = item.get("release_date") or item.get("first_air_date") or ""
                    annee = date_pub[:4] if len(date_pub) >= 4 else ""
                    fictions.append({
                        "id": f"tmdb_{mtype}_{item.get('id')}",
                        "tmdb_id": item.get("id"),
                        "titre": titre,
                        "titre_original": item.get("original_title") or item.get("original_name") or "",
                        "media_type": mtype,
                        "synopsis": item.get("overview") or "Aucun synopsis disponible.",
                        "note": round(item.get("vote_average", 0), 1),
                        "vote_count": item.get("vote_count", 0),
                        "date": date_pub,
                        "annee": annee,
                        "image_hd": f"https://image.tmdb.org/t/p/w500{poster}" if poster else (f"https://image.tmdb.org/t/p/w780{backdrop}" if backdrop else ""),
                        "backdrop": f"https://image.tmdb.org/t/p/w780{backdrop}" if backdrop else "",
                        "streaming_fr": [],
                    })

            # Si on a cherché un acteur, intégrer ses films/séries majeurs avec vraies jaquettes dans la grille
            if personnes and personnes[0].get("filmographie"):
                deja_ids = {(f.get("media_type"), f.get("tmdb_id")) for f in fictions}
                for film_act in personnes[0]["filmographie"][:14]:
                    cle_f = (film_act.get("media_type"), film_act.get("tmdb_id"))
                    if not film_act.get("image_hd") or cle_f in deja_ids:
                        continue
                    deja_ids.add(cle_f)
                    fictions.append({
                        "id": f"tmdb_{film_act['media_type']}_{film_act['tmdb_id']}",
                        "tmdb_id": film_act["tmdb_id"],
                        "titre": film_act["titre"],
                        "titre_original": film_act["titre"],
                        "media_type": film_act["media_type"],
                        "synopsis": film_act.get("synopsis") or f"Avec {personnes[0]['nom']}" + (f" ({film_act['role']})" if film_act.get("role") else "") + ".",
                        "note": film_act.get("note", 0.0),
                        "vote_count": 100,
                        "date": film_act.get("annee", ""),
                        "annee": film_act.get("annee", ""),
                        "image_hd": film_act["image_hd"],
                        "backdrop": film_act.get("backdrop", ""),
                        "streaming_fr": [],
                    })

            # Prioriser les fiches avec jaquette HD et notes/votes
            fictions.sort(key=lambda x: (1 if (x.get("image_hd") or x.get("backdrop")) else 0, x.get("vote_count", 0)), reverse=True)
            fictions = fictions[:20]

            # Enrichir les plateformes de streaming FR en parallèle pour tous les résultats
            _enrichir_streaming_parallele(fictions, cle_tmdb, max_items=20)
            _annoter_disponibilite_plex(fictions)
            _annoter_disponibilite_freecine(fictions)
            _annoter_disponibilite_molotov(fictions)
            _annoter_disponibilite_tf1plus(fictions)
            _annoter_disponibilite_francetv(fictions)
            fc_trouves = catalogue_freecine_formate(type_media="all", recherche=requete)[:6]
            mol_trouves = catalogue_molotov_formate(type_media="all", recherche=requete)[:6]
            rak_trouves = catalogue_rakuten_formate(type_media="all", recherche=requete)[:6]
            tf1_trouves = catalogue_tf1plus_formate(type_media="all", recherche=requete)[:6]
            ftv_trouves = catalogue_francetv_formate(type_media="all", recherche=requete)[:6]
            if fc_trouves or mol_trouves or rak_trouves or tf1_trouves or ftv_trouves:
                titres_f = {_normaliser_titre_plex(f.get("titre", "")) for f in fictions}
                for item_gratuit in reversed(fc_trouves + mol_trouves + rak_trouves + tf1_trouves + ftv_trouves):
                    tn = _normaliser_titre_plex(item_gratuit.get("titre", ""))
                    if tn not in titres_f:
                        titres_f.add(tn)
                        fictions.insert(0, item_gratuit)

            # Recherche concomitante dans la médiathèque locale Plex (sans dupliquer les films déjà présents)
            try:
                import pilote
                plex_res = pilote.medias_plex_catalogue(type_media="all", recherche=requete, limite=10)
            except Exception:
                try:
                    import service.pilote as pilote
                    plex_res = pilote.medias_plex_catalogue(type_media="all", recherche=requete, limite=10)
                except Exception:
                    plex_res = {}

            if plex_res.get("ok") and plex_res.get("resultats"):
                titres_deja = {_normaliser_titre_plex(f.get("titre", "")) for f in fictions}
                for it in reversed(plex_res["resultats"]):
                    if _normaliser_titre_plex(it.get("titre", "")) in titres_deja:
                        continue
                    fictions.insert(0, {
                        "id": it["id"],
                        "tmdb_id": None,
                        "plex_id": it.get("plex_id"),
                        "titre": it["titre"],
                        "titre_original": it.get("titre_original", it["titre"]),
                        "media_type": it.get("type", "movie"),
                        "synopsis": it.get("resume") or "Sur votre serveur Plex personnel.",
                        "note": it.get("note", 0.0),
                        "vote_count": 1,
                        "date": it.get("annee", ""),
                        "annee": it.get("annee", ""),
                        "image_hd": it.get("affiche", ""),
                        "backdrop": it.get("backdrop", ""),
                        "streaming_fr": it.get("streaming_fr", []),
                        "est_plex_local": True,
                        "plex_disponible": True,
                        "plex_url": it.get("lien_direct", ""),
                        "lien_direct": it.get("lien_direct", "")
                    })

            return {
                "ok": True,
                "requete": requete,
                "total": len(fictions) + len(personnes),
                "personnes": personnes,
                "resultats": fictions,
            }
    except Exception as e:
        log.warning("Guide TV : erreur recherche TMDb : %s", e)
        return {"ok": False, "erreur": str(e), "resultats": [], "personnes": []}


def details_tmdb(tmdb_id: int, type_media: str = "movie") -> dict | None:
    """Récupère les détails complets (acteurs, streaming, bande-annonce) d'un film ou d'une série."""
    cfg = config_guidetv()
    cle_tmdb = cfg.get("cle_tmdb", "")
    if not cle_tmdb:
        return None

    headers, params = _entetes_et_params_tmdb(cle_tmdb)
    params["language"] = "fr-FR"
    params["append_to_response"] = "credits,videos,watch/providers"

    try:
        url = f"https://api.themoviedb.org/3/{type_media}/{tmdb_id}"
        with httpx.Client(timeout=5.0) as client:
            r = client.get(url, headers=headers, params=params)
            if not r.is_success:
                return None
            data = r.json()
            poster = data.get("poster_path")
            backdrop = data.get("backdrop_path")
            titre = data.get("title") or data.get("name") or ""
            date_pub = data.get("release_date") or data.get("first_air_date") or ""
            genres = [g.get("name") for g in data.get("genres", [])]

            cast = []
            for c in data.get("credits", {}).get("cast", [])[:10]:
                cphoto = c.get("profile_path")
                cast.append({
                    "id": c.get("id"),
                    "nom": c.get("name"),
                    "role": c.get("character"),
                    "photo": f"https://image.tmdb.org/t/p/w185{cphoto}" if cphoto else ""
                })

            wp_fr = data.get("watch/providers", {}).get("results", {}).get("FR", {})
            streaming = []
            for p in wp_fr.get("flatrate", []):
                streaming.append({
                    "id": p.get("provider_id"),
                    "nom": p.get("provider_name"),
                    "logo": f"https://image.tmdb.org/t/p/w92{p.get('logo_path')}" if p.get("logo_path") else ""
                })
            streaming = _filtrer_plateformes_actives(streaming)
            streaming = _enrichir_canal_plus(streaming)

            bande_annonce = None
            for v in data.get("videos", {}).get("results", []):
                if v.get("site") == "YouTube" and v.get("type") in ("Trailer", "Teaser"):
                    bande_annonce = {
                        "nom": v.get("name"),
                        "key": v.get("key"),
                        "url": f"https://www.youtube.com/watch?v={v.get('key')}"
                    }
                    break

            det = {
                "id": f"tmdb_{type_media}_{tmdb_id}",
                "tmdb_id": tmdb_id,
                "media_type": type_media,
                "titre": titre,
                "titre_original": data.get("original_title") or data.get("original_name") or "",
                "synopsis": data.get("overview") or "",
                "note": round(data.get("vote_average", 0), 1),
                "vote_count": data.get("vote_count", 0),
                "date": date_pub,
                "annee": date_pub[:4] if len(date_pub) >= 4 else "",
                "duree_min": data.get("runtime") or (data.get("episode_run_time", [0])[0] if data.get("episode_run_time") else 0),
                "genres": genres,
                "image_hd": f"https://image.tmdb.org/t/p/w500{poster}" if poster else "",
                "backdrop": f"https://image.tmdb.org/t/p/w1280{backdrop}" if backdrop else "",
                "cast": cast,
                "streaming_fr": streaming,
                "bande_annonce": bande_annonce,
            }
            _annoter_disponibilite_tf1plus([det])
            _annoter_disponibilite_francetv([det])
            return det
    except Exception as e:
        log.warning("Guide TV : erreur détails TMDb (%s/%d) : %s", type_media, tmdb_id, e)
        return None


def programme_par_id(id_prog: str) -> dict | None:
    """Retrouve un programme par son identifiant unique et enrichit avec TMDb si clé présente."""
    if not id_prog:
        return None

    # Si c'est un identifiant TMDb (ex: tmdb_movie_27205 ou tmdb_tv_1399)
    if id_prog.startswith("tmdb_"):
        morceaux = id_prog.split("_")
        if len(morceaux) >= 3 and morceaux[2].isdigit():
            mtype = morceaux[1]
            mid = int(morceaux[2])
            det = details_tmdb(mid, mtype)
            if det:
                return det

    if id_prog.startswith("fbx_") and id_prog in _cache_freebox_epg["par_id"]:
        prog = dict(_cache_freebox_epg["par_id"][id_prog])
        cfg = config_guidetv()
        cle_tmdb = cfg.get("cle_tmdb", "")
        if cle_tmdb:
            enrichir_programme_tmdb(prog, cle_tmdb)
        return prog

    tous = charger_programmes()
    for p in tous:
        if p["id"] == id_prog:
            prog = dict(p)
            cfg = config_guidetv()
            cle_tmdb = cfg.get("cle_tmdb", "")
            if cle_tmdb:
                enrichir_programme_tmdb(prog, cle_tmdb)
            return prog
    return None


def actualiser_guide(forcer: bool = True) -> dict:
    """Force le re-téléchargement du flux XMLTV et réinitialise les caches mémoire (TNT + Freebox EPG + Pluto TV + Rakuten TV)."""
    _cache_pluto_epg["ts"] = 0.0
    _cache_pluto_epg["chaines"] = []
    _cache_rakuten_live["ts"] = 0.0
    _cache_rakuten_live["chaines"] = []
    _cache_freebox_epg["ts_chaines"] = 0.0
    _cache_freebox_epg["slots"] = {}
    succes = telecharger_xmltv(forcer=forcer)
    if succes:
        _cache_memoire["xml_mtime"] = 0.0
        _cache_memoire["programmes"] = []
        progs = charger_programmes()
        pluto = programmes_pluto_en_direct(forcer=True)
        rakuten = programmes_rakuten_en_direct(forcer=True)
        return {
            "ok": True,
            "nb_programmes": len(progs),
            "nb_pluto_direct": len(pluto),
            "nb_rakuten_direct": len(rakuten),
            "date": datetime.now().isoformat(),
        }
    return {"ok": False, "erreur": "Échec du téléchargement du guide XMLTV"}

