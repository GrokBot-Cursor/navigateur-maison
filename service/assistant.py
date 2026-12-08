"""Module pour l'assistant de premier démarrage et le compagnon du Navigateur Maison (Lot 14 + extension N1–N11).
Permet de guider l'utilisateur lors de sa première utilisation ou à la demande
pour configurer son environnement (agent IA d'aide, services, NAS, box TV, abonnements,
mots de passe, anti-pub, livres/Cafeyn, dossier vocal, voix, aide, outils audio FFmpeg).
Toutes les étapes sont facultatives et sautables sans bloquer la navigation.
Aucun secret ni chemin personnel n'est stocké en dur.
"""

from __future__ import annotations

import json
import logging
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

log = logging.getLogger("navigateur.assistant")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
DOSSIER_SECRETS = RACINE / "secrets"
FICHIER_ASSISTANT_CFG = DOSSIER_CONFIG / "assistant.json"

# Fichiers de détection des services (lecture seule)
FICHIER_FREEBOX_JETON = DOSSIER_SECRETS / "freebox-jeton.dpapi"
FICHIER_GEMINI_CLE = DOSSIER_SECRETS / "gemini-cle.dpapi"
FICHIER_SPOTIFY_CLE = DOSSIER_SECRETS / "spotify-cle.dpapi"
FICHIER_TMDB_CLE = DOSSIER_SECRETS / "tmdb-cle.dpapi"

# Exceptions anti-pub recommandées par défaut (plateformes qui se bloquent si les pubs/pisteurs sont coupés)
EXCEPTIONS_ANTIPUB_DEFAUT = [
    {"domaine": "tv.free.fr", "libelle": "Free TV / OQEE (direct et replay)"},
    {"domaine": "oqee.tv", "libelle": "OQEE TV (interface et lecteur)"},
    {"domaine": "canalplus.com", "libelle": "myCANAL / Canal+ (lecteur DRM)"},
    {"domaine": "tf1.fr", "libelle": "TF1+ (lecteur vidéo avec pub)"},
    {"domaine": "6play.fr", "libelle": "M6+ / 6play (lecteur vidéo)"},
    {"domaine": "m6plus.fr", "libelle": "M6+ (nouveau domaine)"},
]

_CREATION_SANS_FENETRE = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def _config_defaut() -> dict[str, Any]:
    """Retourne la structure par défaut (sans donnée personnelle ni secret)."""
    return {
        "complete": False,
        "date_completion": None,
        "etapes": {
            "profil": True,
            "freebox": False,
            "gemini": False,
            "spotify": False,
            "tmdb": False,
        },
        "etapes_statuts": {},
        "agent_ia_actif": False,
        "mode_aide": "manuel",
        "agent": "aucun",
        "agent_nom": "",
        "compagnon_actif": True,
        "inventaire": {},
        "nas": {"type": "aucun", "chemin": "", "test_ok": False},
        "box_tv": {"box": "", "forfait_freebox": "", "abonnements": []},
        "gestionnaire_mdp": {"outil": "aucun", "nom_autre": ""},
        "antipub": {"mode": "conserver", "exceptions": []},
        "lecteurs": {"livres": True, "cafeyn": True},
        "dossier_vocal": {"chemin": ""},
        "voix": {"mode": "conserver"},
        "aide": {"page_aide": True, "tuto_audio": True, "proposee": False},
        "outils_audio": {"statut": "inconnu"},
    }


def charger_config_assistant() -> dict[str, Any]:
    """Charge l'état d'avancement et les préférences non secrètes de l'assistant."""
    base = _config_defaut()
    if not FICHIER_ASSISTANT_CFG.is_file():
        return base
    try:
        lu = json.loads(FICHIER_ASSISTANT_CFG.read_text(encoding="utf-8"))
        if isinstance(lu, dict):
            for k, v in lu.items():
                if isinstance(v, dict) and isinstance(base.get(k), dict):
                    fusion = dict(base[k])
                    fusion.update(v)
                    base[k] = fusion
                else:
                    base[k] = v
        return base
    except Exception as e:
        log.warning("Assistant : erreur lecture assistant.json : %s", e)
        return base


def sauver_config_assistant(donnees: dict[str, Any]):
    """Sauvegarde l'état d'avancement de l'assistant (sans aucun secret)."""
    DOSSIER_CONFIG.mkdir(parents=True, exist_ok=True)
    FICHIER_ASSISTANT_CFG.write_text(
        json.dumps(donnees, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def enregistrer_preferences_assistant(maj: dict[str, Any]) -> dict[str, Any]:
    """Met à jour partiellement les préférences non secrètes de l'assistant."""
    cfg = charger_config_assistant()
    cles_autorisees = {
        "agent_ia_actif",
        "mode_aide",
        "agent",
        "agent_nom",
        "compagnon_actif",
        "inventaire",
        "nas",
        "box_tv",
        "gestionnaire_mdp",
        "antipub",
        "lecteurs",
        "dossier_vocal",
        "voix",
        "aide",
        "outils_audio",
        "etapes_statuts",
        "etapes",
    }
    for k, v in (maj or {}).items():
        if k not in cles_autorisees:
            continue
        if isinstance(v, dict) and isinstance(cfg.get(k), dict):
            fusion = dict(cfg[k])
            fusion.update(v)
            cfg[k] = fusion
        else:
            cfg[k] = v
    sauver_config_assistant(cfg)
    return {"ok": True, "preferences": cfg}


def _verifier_binaire_audio(chemin: str | None) -> dict[str, Any]:
    """Vérifie qu'un binaire ffmpeg ou ffprobe existe et répond à -version."""
    if not chemin:
        return {"present": False, "chemin": "", "version": ""}
    p = Path(chemin)
    if not p.is_file():
        return {"present": False, "chemin": "", "version": ""}
    try:
        res = subprocess.run(
            [str(p), "-version"],
            capture_output=True,
            text=True,
            timeout=4,
            creationflags=_CREATION_SANS_FENETRE,
        )
        if res.returncode == 0:
            premiere = (res.stdout or "").splitlines()[0].strip() if res.stdout else "OK"
            return {"present": True, "chemin": str(p), "version": premiere[:100]}
    except Exception as e:
        log.debug("Vérification binaire %s : %s", p, e)
    return {"present": False, "chemin": str(p), "version": ""}


def detecter_outils_audio() -> dict[str, Any]:
    """Détecte FFmpeg et ffprobe (C:\\ffmpeg\\bin, PATH / WinGet) sans rien installer ni modifier."""
    candidats_ffmpeg: list[str] = []
    candidats_ffprobe: list[str] = []

    # 1. C:\ffmpeg\bin
    c_bin = Path(r"C:\ffmpeg\bin")
    if (c_bin / "ffmpeg.exe").is_file():
        candidats_ffmpeg.append(str(c_bin / "ffmpeg.exe"))
    if (c_bin / "ffprobe.exe").is_file():
        candidats_ffprobe.append(str(c_bin / "ffprobe.exe"))

    # 2. PATH (inclut les liens WinGet Gyan.FFmpeg)
    w_ff = shutil.which("ffmpeg")
    w_fp = shutil.which("ffprobe")
    if w_ff and w_ff not in candidats_ffmpeg:
        candidats_ffmpeg.append(w_ff)
    if w_fp and w_fp not in candidats_ffprobe:
        candidats_ffprobe.append(w_fp)

    # 3. Dossier local WinGet Links si présent
    local_app = os.environ.get("LOCALAPPDATA", "")
    if local_app:
        wg_links = Path(local_app) / "Microsoft" / "WinGet" / "Links"
        for nom, liste in (("ffmpeg.exe", candidats_ffmpeg), ("ffprobe.exe", candidats_ffprobe)):
            cand = wg_links / nom
            if cand.is_file() and str(cand) not in liste:
                liste.append(str(cand))

    info_ff = {"present": False, "chemin": "", "version": ""}
    for c in candidats_ffmpeg:
        info = _verifier_binaire_audio(c)
        if info["present"]:
            info_ff = info
            break

    info_fp = {"present": False, "chemin": "", "version": ""}
    for c in candidats_ffprobe:
        info = _verifier_binaire_audio(c)
        if info["present"]:
            info_fp = info
            break

    if info_ff["present"] and info_fp["present"]:
        statut = "complets"
    elif info_ff["present"] or info_fp["present"]:
        statut = "partiel"
    else:
        statut = "absents"

    return {
        "ok": True,
        "statut": statut,
        "ffmpeg": info_ff,
        "ffprobe": info_fp,
    }


def installer_outils_audio() -> dict[str, Any]:
    """Installe FFmpeg et ffprobe (build gratuite Gyan.FFmpeg via WinGet) uniquement sur clic explicite."""
    avant = detecter_outils_audio()
    if avant["statut"] == "complets":
        return {
            "ok": True,
            "deja_presents": True,
            "message": "FFmpeg et ffprobe sont déjà installés et fonctionnels.",
            "detection": avant,
        }

    winget = shutil.which("winget")
    if not winget:
        return {
            "ok": False,
            "erreur": "WinGet n'est pas disponible sur ce PC. Téléchargez FFmpeg gratuitement depuis gyan.dev ou ffmpeg.org dans C:\\ffmpeg\\bin.",
            "detection": avant,
        }

    try:
        res = subprocess.run(
            [
                winget,
                "install",
                "--id",
                "Gyan.FFmpeg",
                "--exact",
                "--accept-package-agreements",
                "--accept-source-agreements",
                "--silent",
            ],
            capture_output=True,
            text=True,
            timeout=180,
            creationflags=_CREATION_SANS_FENETRE,
        )
        apres = detecter_outils_audio()
        if apres["statut"] == "complets":
            return {
                "ok": True,
                "deja_presents": False,
                "message": "FFmpeg et ffprobe ont été installés et vérifiés avec succès.",
                "detection": apres,
            }
        return {
            "ok": False,
            "erreur": (res.stderr or res.stdout or "Installation terminée mais binaires non détectés dans le PATH actuel (un redémarrage de session peut être nécessaire).")[:260],
            "detection": apres,
        }
    except subprocess.TimeoutExpired:
        return {
            "ok": False,
            "erreur": "L'installation via WinGet a dépassé le délai (3 min).",
            "detection": detecter_outils_audio(),
        }
    except Exception as e:
        return {
            "ok": False,
            "erreur": str(e),
            "detection": detecter_outils_audio(),
        }


def _chemin_est_sur(chemin: str) -> tuple[bool, str]:
    """Vérifie qu'un chemin saisi ne contient pas de traversée '..' ni de dossier système critique."""
    brut = (chemin or "").strip()
    if not brut:
        return False, "Chemin vide."
    # Refuser toute traversée relative '..'
    segments = brut.replace("/", "\\").split("\\")
    if any(seg == ".." for seg in segments):
        return False, "Chemin refusé : les segments « .. » sont interdits."
    if brut.startswith(("http://", "https://", "file://")):
        return False, "Veuillez saisir un chemin dossier local ou partage réseau (ex. \\\\Serveur\\Partage ou D:\\Livres)."
    return True, brut


def tester_acces_nas(chemin: str) -> dict[str, Any]:
    """Teste l'accès en lecture seule à un dossier local ou partage réseau NAS (aucune écriture)."""
    ok_sur, propre = _chemin_est_sur(chemin)
    if not ok_sur:
        return {"ok": False, "accessible": False, "erreur": propre}

    try:
        p = Path(propre)
        if not p.exists():
            return {
                "ok": False,
                "accessible": False,
                "chemin": propre,
                "erreur": "Dossier introuvable ou partage réseau inaccessible.",
            }
        if not p.is_dir():
            return {
                "ok": False,
                "accessible": False,
                "chemin": propre,
                "erreur": "Le chemin indiqué n'est pas un dossier.",
            }
        # Lecture seule : compter quelques entrées pour confirmer les droits de lecture
        nb = 0
        apercu: list[str] = []
        for entree in p.iterdir():
            nb += 1
            if len(apercu) < 5:
                apercu.append(entree.name)
            if nb >= 50:
                break
        return {
            "ok": True,
            "accessible": True,
            "chemin": str(p),
            "elements_detectes": nb,
            "apercu": apercu,
            "message": f"Accès lecture confirmé ({nb}+ élément(s) visible(s)).",
        }
    except PermissionError:
        return {
            "ok": False,
            "accessible": False,
            "chemin": propre,
            "erreur": "Accès refusé (droits de lecture insuffisants).",
        }
    except Exception as e:
        return {
            "ok": False,
            "accessible": False,
            "chemin": propre,
            "erreur": f"Impossible d'accéder au dossier : {e}",
        }


def creer_dossier_vocal(chemin_base: str, sous_dossier: str = "") -> dict[str, Any]:
    """Crée un dossier dédié pour la sauvegarde des livres/magazines vocaux, uniquement sur clic explicite."""
    ok_sur, base_propre = _chemin_est_sur(chemin_base)
    if not ok_sur:
        return {"ok": False, "erreur": base_propre}

    nom_sub = (sous_dossier or "").strip()
    if nom_sub:
        if any(c in nom_sub for c in ('..', '/', '\\', ':', '*', '?', '"', '<', '>', '|')):
            return {"ok": False, "erreur": "Nom de sous-dossier invalide."}

    cible = Path(base_propre) / nom_sub if nom_sub else Path(base_propre)
    # Bloquer les répertoires système Windows
    cible_low = str(cible).lower()
    for interdit in ("c:\\windows", "c:\\program files", "c:\\programdata"):
        if cible_low == interdit or cible_low.startswith(interdit + "\\"):
            return {"ok": False, "erreur": "Création interdite dans un dossier système Windows."}

    try:
        # Vérifier que le parent racine existe (pour éviter de créer n'importe où sur un partage mort)
        if nom_sub and not Path(base_propre).exists():
            return {"ok": False, "erreur": "Le dossier parent indiqué n'existe pas ou n'est pas joignable."}
        cible.mkdir(parents=True, exist_ok=True)
        return {
            "ok": True,
            "chemin": str(cible),
            "message": f"Dossier prêt : {cible}",
        }
    except Exception as e:
        return {"ok": False, "erreur": f"Impossible de créer le dossier : {e}"}


def etat_assistant() -> dict[str, Any]:
    """Inspecte en direct l'état des intégrations et préférences pour l'assistant."""
    cfg = charger_config_assistant()

    # Détection réelle sur le système (lecture seule)
    fbx_ok = FICHIER_FREEBOX_JETON.is_file() and FICHIER_FREEBOX_JETON.stat().st_size > 0
    gemini_ok = FICHIER_GEMINI_CLE.is_file() and FICHIER_GEMINI_CLE.stat().st_size > 0
    spotify_ok = FICHIER_SPOTIFY_CLE.is_file() and FICHIER_SPOTIFY_CLE.stat().st_size > 0
    tmdb_ok = FICHIER_TMDB_CLE.is_file() and FICHIER_TMDB_CLE.stat().st_size > 0

    etapes_reelles = {
        "profil": True,
        "freebox": fbx_ok,
        "gemini": gemini_ok,
        "spotify": spotify_ok,
        "tmdb": tmdb_ok,
    }

    return {
        "ok": True,
        "complete": bool(cfg.get("complete", False)),
        "date_completion": cfg.get("date_completion"),
        "services": etapes_reelles,
        "nombre_actifs": sum(1 for v in etapes_reelles.values() if v),
        "total_services": len(etapes_reelles),
        "preferences": cfg,
        "exceptions_antipub_defaut": EXCEPTIONS_ANTIPUB_DEFAUT,
    }


def valider_assistant(
    etapes: dict[str, Any] | None = None,
    preferences: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Marque l'assistant comme terminé avec horodatage, sans perdre les préférences existantes."""
    maintenant_iso = datetime.now(timezone.utc).isoformat()
    cfg = charger_config_assistant()
    etat_actuel = etat_assistant()
    nouvelles_etapes = dict(etat_actuel.get("services", {}))
    if isinstance(etapes, dict):
        nouvelles_etapes.update(etapes)

    if isinstance(preferences, dict):
        enregistrer_preferences_assistant(preferences)
        cfg = charger_config_assistant()

    cfg["complete"] = True
    cfg["date_completion"] = maintenant_iso
    cfg["etapes"] = nouvelles_etapes
    sauver_config_assistant(cfg)
    log.info("Assistant premier démarrage : complété avec succès (%s)", maintenant_iso)
    return {"ok": True, "complete": True, "date_completion": maintenant_iso}


def reinitialiser_assistant() -> dict[str, Any]:
    """Réinitialise l'état de complétion pour relancer l'assistant pas-à-pas, en conservant les préférences choisies."""
    cfg = charger_config_assistant()
    cfg["complete"] = False
    cfg["date_completion"] = None
    sauver_config_assistant(cfg)
    log.info("Assistant premier démarrage : réinitialisé à la demande")
    return {"ok": True, "complete": False}
