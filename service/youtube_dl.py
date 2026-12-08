# -*- coding: utf-8 -*-
"""
Module de téléchargement YouTube local (vidéo MP4 multi-résolutions, sous-titres FR/EN, audio MP3).
S'appuie sur yt-dlp et ffmpeg installés localement (100 % gratuit, hors-ligne après téléchargement).
"""

from __future__ import annotations

import os
import shutil
import threading
import time
import uuid
from pathlib import Path
from typing import Any


_JOBS: dict[str, dict[str, Any]] = {}
_LOCK = threading.Lock()


def _source_depuis_url(url: str) -> str:
    """Identifie la plateforme prise en charge : 'youtube', 'twitter' ou ''."""
    u = (url or "").strip().lower()
    if "youtube.com" in u or "youtu.be" in u:
        return "youtube"
    if "x.com/" in u or "twitter.com/" in u:
        return "twitter"
    return ""


def dossier_telechargements_youtube(source: str = "youtube") -> Path:
    """Retourne (et crée si besoin) le dossier Téléchargements/YouTube ou Téléchargements/Twitter-X."""
    sous = "Twitter-X" if source == "twitter" else "YouTube"
    d = Path.home() / "Downloads" / sous
    d.mkdir(parents=True, exist_ok=True)
    return d


def _trouver_ffmpeg() -> str | None:
    ff = shutil.which("ffmpeg")
    if ff:
        return ff
    candidat = Path.home() / "AppData" / "Local" / "Microsoft" / "WinGet" / "Links" / "ffmpeg.exe"
    if candidat.is_file():
        return str(candidat)
    return None


def analyser_formats(url: str) -> dict[str, Any]:
    """Interroge yt-dlp (sans télécharger) pour lister les résolutions et sous-titres disponibles (YouTube & X/Twitter)."""
    import yt_dlp

    url_propre = (url or "").strip()
    source = _source_depuis_url(url_propre)
    if not source:
        return {"ok": False, "erreur": "URL YouTube ou X/Twitter invalide"}

    opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
    }
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url_propre, download=False)
        if not isinstance(info, dict):
            return {"ok": False, "erreur": "Impossible de lire les informations de la vidéo"}

        hauteurs: set[int] = set()
        for f in info.get("formats") or []:
            h = f.get("height")
            vcodec = f.get("vcodec") or "none"
            if isinstance(h, int) and h >= 144 and vcodec != "none":
                # Regrouper sur les paliers standards
                for palier in (2160, 1440, 1080, 720, 480, 360, 240):
                    if abs(h - palier) <= 40:
                        hauteurs.add(palier)
                        break

        resolutions = sorted(hauteurs, reverse=True)
        if not resolutions:
            resolutions = [1080, 720, 480, 360]

        st_manuels = list((info.get("subtitles") or {}).keys())
        st_auto = list((info.get("automatic_captions") or {}).keys())
        langues_st: list[str] = []
        for code in ("fr", "en", "es", "de", "it"):
            if code in st_manuels or code in st_auto or any(k.startswith(code + "-") for k in st_manuels + st_auto):
                langues_st.append(code)

        return {
            "ok": True,
            "source": source,
            "titre": info.get("title") or ("Vidéo X/Twitter" if source == "twitter" else "Vidéo YouTube"),
            "duree": int(info.get("duration") or 0),
            "resolutions": resolutions,
            "sous_titres_dispo": langues_st,
            "ffmpeg_ok": bool(_trouver_ffmpeg()),
            "dossier": str(dossier_telechargements_youtube(source)),
        }
    except Exception as e:
        return {"ok": False, "erreur": str(e)}


def _maj_job(job_id: str, **champs: Any) -> None:
    with _LOCK:
        if job_id in _JOBS:
            _JOBS[job_id].update(champs)


def lancer_telechargement(
    url: str,
    mode: str = "video",
    resolution: str = "1080",
    sous_titres: str = "aucun",
    langue_st: str = "fr",
    bitrate_mp3: str = "320",
) -> dict[str, Any]:
    """Lance un téléchargement YouTube en arrière-plan et retourne un job_id pour suivre la progression."""
    import yt_dlp

    url_propre = (url or "").strip()
    source = _source_depuis_url(url_propre)
    if not source:
        return {"ok": False, "erreur": "URL YouTube ou X/Twitter invalide"}

    dossier = dossier_telechargements_youtube(source)
    ffmpeg_path = _trouver_ffmpeg()
    job_id = uuid.uuid4().hex[:12]

    with _LOCK:
        # Nettoyer les vieux jobs (> 30 min)
        now = time.time()
        vieux = [k for k, v in _JOBS.items() if now - v.get("cree_le", now) > 1800]
        for k in vieux:
            _JOBS.pop(k, None)
        _JOBS[job_id] = {
            "job_id": job_id,
            "ok": True,
            "statut": "demarrage",
            "message": "Préparation du téléchargement…",
            "pourcent": 0,
            "vitesse": "",
            "fichier": "",
            "dossier": str(dossier),
            "erreur": "",
            "cree_le": now,
        }

    def _worker():
        fichier_final = ""

        def _hook_dl(d: dict[str, Any]):
            st = d.get("status")
            if st == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                dl = d.get("downloaded_bytes") or 0
                pct = round((dl / total) * 100, 1) if total > 0 else 0
                vit = d.get("_speed_str") or ""
                _maj_job(
                    job_id,
                    statut="telechargement",
                    pourcent=min(99, pct),
                    vitesse=vit.strip(),
                    message=f"Téléchargement en cours… {pct:.0f} %" + (f" ({vit.strip()})" if vit.strip() else ""),
                )
            elif st == "finished":
                _maj_job(
                    job_id,
                    statut="conversion",
                    pourcent=99,
                    message="Conversion / assemblage final (ffmpeg)…",
                )

        def _hook_pp(d: dict[str, Any]):
            nonlocal fichier_final
            if d.get("status") == "finished":
                fp = (d.get("info_dict") or {}).get("filepath") or ""
                if fp:
                    fichier_final = fp

        try:
            opts: dict[str, Any] = {
                "outtmpl": str(dossier / "%(title).120s [%(id)s].%(ext)s"),
                "noplaylist": True,
                "quiet": True,
                "no_warnings": True,
                "windowsfilenames": True,
                "progress_hooks": [_hook_dl],
                "postprocessor_hooks": [_hook_pp],
            }
            if ffmpeg_path:
                opts["ffmpeg_location"] = str(Path(ffmpeg_path).parent)

            mode_clean = (mode or "video").strip().lower()
            if mode_clean == "mp3":
                br = bitrate_mp3 if bitrate_mp3 in ("128", "192", "256", "320") else "320"
                opts["format"] = "bestaudio/best"
                opts["postprocessors"] = [
                    {
                        "key": "FFmpegExtractAudio",
                        "preferredcodec": "mp3",
                        "preferredquality": br,
                    },
                    {"key": "FFmpegMetadata"},
                ]
            else:
                res_clean = (resolution or "best").strip().lower()
                if res_clean.isdigit():
                    h = int(res_clean)
                    opts["format"] = (
                        f"bestvideo[height<={h}][ext=mp4]+bestaudio[ext=m4a]/"
                        f"bestvideo[height<={h}]+bestaudio/"
                        f"best[height<={h}]/best"
                    )
                else:
                    opts["format"] = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"
                opts["merge_output_format"] = "mp4"

                st_mode = (sous_titres or "aucun").strip().lower()
                if st_mode in ("integres", "srt"):
                    lang = (langue_st or "fr").strip().lower()
                    opts["writesubtitles"] = True
                    opts["writeautomaticsub"] = True
                    opts["subtitleslangs"] = [lang, f"{lang}-orig", f"{lang}-FR"] if lang == "fr" else [lang]
                    opts["subtitlesformat"] = "srt/vtt/best"
                    pps = [{"key": "FFmpegSubtitlesConvertor", "format": "srt"}]
                    if st_mode == "integres":
                        pps.append({"key": "FFmpegEmbedSubtitle"})
                    opts["postprocessors"] = pps

            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url_propre, download=True)
                if not fichier_final and isinstance(info, dict):
                    cand = ydl.prepare_filename(info)
                    if mode_clean == "mp3":
                        cand = str(Path(cand).with_suffix(".mp3"))
                    else:
                        p_mp4 = Path(cand).with_suffix(".mp4")
                        cand = str(p_mp4 if p_mp4.is_file() else cand)
                    fichier_final = cand

            nom_final = Path(fichier_final).name if fichier_final else "Fichier enregistré"
            _maj_job(
                job_id,
                statut="termine",
                pourcent=100,
                fichier=nom_final,
                message=f"✓ Terminé : {nom_final}",
            )
        except Exception as e:
            _maj_job(
                job_id,
                ok=False,
                statut="erreur",
                erreur=str(e),
                message=f"Erreur : {e}",
            )

    threading.Thread(target=_worker, daemon=True, name=f"ytdl-{job_id}").start()
    return {"ok": True, "job_id": job_id, "dossier": str(dossier)}


def statut_telechargement(job_id: str) -> dict[str, Any]:
    with _LOCK:
        job = _JOBS.get(job_id)
        if not job:
            return {"ok": False, "statut": "inconnu", "erreur": "Téléchargement introuvable"}
        return dict(job)


def ouvrir_dossier_youtube(source: str = "youtube") -> dict[str, Any]:
    d = dossier_telechargements_youtube(source)
    try:
        os.startfile(str(d))
        return {"ok": True, "dossier": str(d)}
    except Exception as e:
        return {"ok": False, "erreur": str(e)}


def mettre_a_jour_ytdlp() -> dict[str, Any]:
    """Met à jour yt-dlp dans l'environnement Python local (résout la majorité des changements YouTube)."""
    import subprocess
    import sys

    version_avant = ""
    try:
        import yt_dlp
        version_avant = getattr(yt_dlp.version, "__version__", "")
    except Exception:
        pass

    try:
        proc = subprocess.run(
            [sys.executable, "-m", "pip", "install", "--upgrade", "yt-dlp", "--quiet"],
            capture_output=True,
            text=True,
            timeout=90,
        )
        # Relire la version installée dans un sous-processus propre
        v_proc = subprocess.run(
            [sys.executable, "-c", "import yt_dlp; print(yt_dlp.version.__version__)"],
            capture_output=True,
            text=True,
            timeout=15,
        )
        version_apres = (v_proc.stdout or "").strip() or version_avant
        return {
            "ok": proc.returncode == 0,
            "version_avant": version_avant,
            "version_apres": version_apres,
            "erreur": (proc.stderr or "").strip() if proc.returncode != 0 else "",
        }
    except Exception as e:
        return {"ok": False, "version_avant": version_avant, "version_apres": version_avant, "erreur": str(e)}


def appliquer_correctif_fichier(racine: Path, cible: str, nouveau_code: str) -> dict[str, Any]:
    """Applique un correctif validé par l'utilisateur sur youtube_dl.py ou youtube-actions.js avec sauvegarde .bak."""
    from datetime import datetime

    cibles_autorisees = {
        "youtube_dl.py": racine / "service" / "youtube_dl.py",
        "youtube-actions.js": racine / "config" / "scripts" / "youtube-actions.user.js",
    }
    cle = (cible or "").strip()
    if cle not in cibles_autorisees:
        return {"ok": False, "erreur": f"Fichier cible non autorisé : {cle}"}

    code = (nouveau_code or "").strip()
    if len(code) < 100:
        return {"ok": False, "erreur": "Code proposé trop court ou incomplet (refusé par sécurité)."}

    # Vérification syntaxique obligatoire pour Python avant écriture
    if cle.endswith(".py"):
        try:
            compile(code, cle, "exec")
        except SyntaxError as se:
            return {"ok": False, "erreur": f"Erreur de syntaxe Python refusée : {se}"}

    chemin = cibles_autorisees[cle]
    horodatage = datetime.now().strftime("%Y%m%d-%H%M%S")
    sauvegarde = chemin.with_name(f"{chemin.name}.bak-{horodatage}")
    if chemin.is_file():
        sauvegarde.write_bytes(chemin.read_bytes())

    chemin.write_text(code + "\n", encoding="utf-8")
    if cle == "youtube-actions.js":
        gen = racine / "extensions" / "scripts" / "genere" / "youtube-actions.js"
        if gen.parent.is_dir():
            gen.write_text(code + "\n", encoding="utf-8")
    return {
        "ok": True,
        "cible": cle,
        "sauvegarde": sauvegarde.name,
    }
