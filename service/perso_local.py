# -*- coding: utf-8 -*-
"""Lecture centralisée de la configuration locale personnelle (config/perso-local.json).

Ce module est exclu des données personnelles : il ne contient aucune adresse IP,
aucun prénom, aucun identifiant de compte ni chemin local en dur.
Sur un PC tiers (Build V1 sans config/perso-local.json), chaque appel renvoie
proprement la valeur par défaut neutre sans erreur.
"""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any

_ICI = Path(__file__).resolve().parent
RACINE = _ICI.parent if (_ICI.parent / "config").is_dir() else _ICI.parent.parent
FICHIER_PERSO_LOCAL = RACINE / "config" / "perso-local.json"

_verrou = threading.Lock()
_cache: dict[str, Any] = {"mtime_ns": -1, "donnees": {}}


def charger_perso() -> dict[str, Any]:
    """Charge config/perso-local.json avec mise en cache basée sur mtime_ns.
    Retourne un dictionnaire vide si le fichier n'existe pas ou est illisible."""
    with _verrou:
        try:
            st = FICHIER_PERSO_LOCAL.stat()
            mtime_ns = st.st_mtime_ns
        except OSError:
            _cache["mtime_ns"] = -1
            _cache["donnees"] = {}
            return {}
        if mtime_ns == _cache["mtime_ns"]:
            return _cache["donnees"]
        try:
            brut = json.loads(FICHIER_PERSO_LOCAL.read_text(encoding="utf-8-sig"))
            donnees = brut if isinstance(brut, dict) else {}
        except Exception:
            donnees = {}
        _cache["mtime_ns"] = mtime_ns
        _cache["donnees"] = donnees
        return donnees


def tout_perso() -> dict[str, Any]:
    """Retourne une copie superficielle du dictionnaire personnel local."""
    return dict(charger_perso())


def perso(cle: str, defaut: Any = None) -> Any:
    """Lit une clé (simple ou imbriquée par points, ex. 'services.plex') dans config/perso-local.json.
    Retourne defaut si la clé ou le fichier est absent."""
    if not cle:
        return defaut
    courant: Any = charger_perso()
    for segment in str(cle).split("."):
        if isinstance(courant, dict) and segment in courant:
            courant = courant[segment]
        else:
            return defaut
    return defaut if courant is None else courant


def service_url(nom: str, defaut: str = "") -> str:
    """Retourne l'URL locale configurée pour un service (ex. 'plex', 'radarr'), sans slash final."""
    val = perso(f"services.{nom}", "")
    if isinstance(val, str) and val.strip():
        return val.strip().rstrip("/")
    return (defaut or "").strip().rstrip("/")
