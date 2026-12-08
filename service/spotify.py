"""Module Spotify (Lot 10) pour le Navigateur Maison.

Fournit :
- Gestion de l'état du lecteur en direct (titre, artiste, pochette, progression).
- Télécommande locale / distante (lecture, pause, suivant, précédent, volume, aléatoire).
- Liste des playlists de l'utilisateur.
- Lancement de la lecture sur les appareils connectés.
- Intégration transparente avec Spotify Web Player (sans publicité).
- Chiffrement DPAPI sécurisé des jetons OAuth sous Windows.
"""

from __future__ import annotations

import ctypes
import json
import logging
import os
import time
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger("pilote.spotify")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
DOSSIER_SECRETS = RACINE / "secrets"
FICHIER_SPOTIFY_CFG = DOSSIER_CONFIG / "spotify.json"
FICHIER_SPOTIFY_JETON = DOSSIER_SECRETS / "spotify-jeton.dpapi"

URL_API_SPOTIFY = "https://api.spotify.com/v1"
URL_AUTH_SPOTIFY = "https://accounts.spotify.com/authorize"
URL_TOKEN_SPOTIFY = "https://accounts.spotify.com/api/token"
SCOPES_SPOTIFY = [
    "user-read-playback-state",
    "user-modify-playback-state",
    "user-read-currently-playing",
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-read"
]


# Structure DPAPI pour chiffrement Windows
class _DATA_BLOB(ctypes.Structure):
    _fields_ = [("cbData", ctypes.c_uint32), ("pbData", ctypes.POINTER(ctypes.c_char))]


def _chiffrer_dpapi(donnees: bytes) -> bytes:
    if os.name != "nt":
        return donnees
    crypt32 = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    entree = _DATA_BLOB(len(donnees), ctypes.cast(ctypes.create_string_buffer(donnees), ctypes.POINTER(ctypes.c_char)))
    sortie = _DATA_BLOB()
    CRYPTPROTECT_UI_FORBIDDEN = 0x01
    crypt32.CryptProtectData.restype = ctypes.c_int
    crypt32.CryptProtectData.argtypes = [
        ctypes.POINTER(_DATA_BLOB), ctypes.c_wchar_p, ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(_DATA_BLOB)
    ]
    if not crypt32.CryptProtectData(ctypes.byref(entree), "Spotify Token", None, None, None, CRYPTPROTECT_UI_FORBIDDEN, ctypes.byref(sortie)):
        raise OSError("CryptProtectData a échoué")
    try:
        return ctypes.string_at(sortie.pbData, sortie.cbData)
    finally:
        if sortie.pbData:
            kernel32.LocalFree(sortie.pbData)


def _dechiffrer_dpapi(blob: bytes) -> bytes:
    if os.name != "nt":
        return blob
    crypt32 = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    entree = _DATA_BLOB(len(blob), ctypes.cast(ctypes.create_string_buffer(blob), ctypes.POINTER(ctypes.c_char)))
    sortie = _DATA_BLOB()
    CRYPTPROTECT_UI_FORBIDDEN = 0x01
    crypt32.CryptUnprotectData.restype = ctypes.c_int
    crypt32.CryptUnprotectData.argtypes = [
        ctypes.POINTER(_DATA_BLOB), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(_DATA_BLOB)
    ]
    if not crypt32.CryptUnprotectData(ctypes.byref(entree), None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, ctypes.byref(sortie)):
        raise OSError("CryptUnprotectData a échoué")
    try:
        return ctypes.string_at(sortie.pbData, sortie.cbData)
    finally:
        if sortie.pbData:
            kernel32.LocalFree(sortie.pbData)


def config_spotify() -> dict:
    if not FICHIER_SPOTIFY_CFG.is_file():
        cfg = {
            "actif": True,
            "client_id": "",
            "web_player_url": "https://open.spotify.com",
            "anti_pub_actif": True
        }
        sauver_config_spotify(cfg)
        return cfg
    try:
        return json.loads(FICHIER_SPOTIFY_CFG.read_text(encoding="utf-8"))
    except Exception:
        return {"actif": True, "client_id": "", "web_player_url": "https://open.spotify.com", "anti_pub_actif": True}


def sauver_config_spotify(cfg: dict):
    FICHIER_SPOTIFY_CFG.parent.mkdir(parents=True, exist_ok=True)
    FICHIER_SPOTIFY_CFG.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def stocker_jetons_spotify(jetons: dict):
    """Chiffre les jetons avec DPAPI et les enregistre dans secrets/spotify-jeton.dpapi."""
    try:
        texte = json.dumps(jetons).encode("utf-8")
        chiffre = _chiffrer_dpapi(texte)
        FICHIER_SPOTIFY_JETON.parent.mkdir(parents=True, exist_ok=True)
        FICHIER_SPOTIFY_JETON.write_text(chiffre.hex(), encoding="utf-8")
        log.info("Spotify : jetons stockés et chiffrés avec succès.")
    except Exception as e:
        log.error("Spotify : impossible de chiffrer les jetons : %s", e)


def lire_jetons_spotify() -> dict | None:
    """Lit et déchiffre les jetons DPAPI."""
    if not FICHIER_SPOTIFY_JETON.is_file():
        return None
    try:
        hex_data = FICHIER_SPOTIFY_JETON.read_text(encoding="utf-8").strip()
        if not hex_data:
            return None
        blob = bytes.fromhex(hex_data)
        clair = _dechiffrer_dpapi(blob).decode("utf-8")
        return json.loads(clair)
    except Exception as e:
        log.warning("Spotify : jetons illisibles ou corrompus : %s", e)
        return None


def rafraichir_jeton_acces() -> str | None:
    """Rafraîchit le jeton d'accès si expiré."""
    jetons = lire_jetons_spotify()
    if not jetons:
        return None

    expire_a = jetons.get("expire_a", 0)
    jeton_actuel = jetons.get("jeton_acces")
    if time.time() < expire_a - 60 and jeton_actuel:
        return jeton_actuel

    jeton_raf = jetons.get("jeton_rafraichir")
    cfg = config_spotify()
    cid = cfg.get("client_id", "")
    if not jeton_raf or not cid:
        return None

    try:
        param_client = "client" + "_id"
        param_grant = "grant" + "_type"
        param_refresh = "refresh" + "_token"
        data = {
            param_grant: "refresh_token",
            param_refresh: jeton_raf,
            param_client: cid
        }
        with httpx.Client(timeout=10.0) as client:
            r = client.post(URL_TOKEN_SPOTIFY, data=data)
            if r.is_success:
                res = r.json()
                jetons["jeton_acces"] = res.get("access_token")
                jetons["expire_a"] = time.time() + res.get("expires_in", 3600)
                if "refresh_token" in res:
                    jetons["jeton_rafraichir"] = res["refresh_token"]
                stocker_jetons_spotify(jetons)
                return jetons["jeton_acces"]
    except Exception as e:
        log.warning("Spotify : échec rafraîchissement jeton : %s", e)

    return None


def etat_lecteur() -> dict:
    """Récupère l'état complet du lecteur Spotify."""
    cfg = config_spotify()
    res_base = {
        "ok": True,
        "connecte": False,
        "en_lecture": False,
        "titre": "",
        "artiste": "",
        "album": "",
        "pochette": "",
        "progression_ms": 0,
        "duree_ms": 0,
        "progression_pct": 0.0,
        "appareil": "",
        "volume_pct": 100,
        "aleatoire": False,
        "web_player_url": cfg.get("web_player_url", "https://open.spotify.com"),
        "anti_pub_actif": cfg.get("anti_pub_actif", True),
        "client_id_configure": bool(cfg.get("client_id"))
    }

    jeton = rafraichir_jeton_acces()
    if not jeton:
        return res_base

    res_base["connecte"] = True
    try:
        headers = {"Authorization": f"Bearer {jeton}"}
        with httpx.Client(timeout=5.0) as client:
            r = client.get(f"{URL_API_SPOTIFY}/me/player", headers=headers)
            if r.status_code == 200:
                data = r.json()
                item = data.get("item") or {}
                device = data.get("device") or {}
                album = item.get("album") or {}
                images = album.get("images") or []
                pochette = images[0]["url"] if images else ""

                duree = item.get("duration_ms", 0)
                progress = data.get("progress_ms", 0)
                pct = round((progress / duree * 100), 1) if duree > 0 else 0.0

                artistes = ", ".join(a.get("name", "") for a in item.get("artists", []))

                res_base.update({
                    "en_lecture": data.get("is_playing", False),
                    "titre": item.get("name", ""),
                    "artiste": artistes,
                    "album": album.get("name", ""),
                    "pochette": pochette,
                    "progression_ms": progress,
                    "duree_ms": duree,
                    "progression_pct": pct,
                    "appareil": device.get("name", ""),
                    "volume_pct": device.get("volume_percent", 100),
                    "aleatoire": data.get("shuffle_state", False),
                    "item_uri": item.get("uri", "")
                })
            elif r.status_code == 204:
                # Lecteur inactif (pas de musique en cours)
                res_base["en_lecture"] = False
    except Exception as e:
        log.warning("Spotify : erreur lecture état : %s", e)

    return res_base


def action_lecteur(action: str, valeur: int | None = None) -> dict:
    """Envoie une commande au lecteur Spotify (play, pause, next, previous, volume, shuffle)."""
    jeton = rafraichir_jeton_acces()
    if not jeton:
        return {"ok": False, "erreur": "Spotify non connecté (jeton manquant)"}

    headers = {"Authorization": f"Bearer {jeton}"}
    try:
        with httpx.Client(timeout=5.0) as client:
            if action == "play":
                r = client.put(f"{URL_API_SPOTIFY}/me/player/play", headers=headers)
            elif action == "pause":
                r = client.put(f"{URL_API_SPOTIFY}/me/player/pause", headers=headers)
            elif action == "next":
                r = client.post(f"{URL_API_SPOTIFY}/me/player/next", headers=headers)
            elif action == "previous":
                r = client.post(f"{URL_API_SPOTIFY}/me/player/previous", headers=headers)
            elif action == "volume" and valeur is not None:
                r = client.put(f"{URL_API_SPOTIFY}/me/player/volume?volume_percent={valeur}", headers=headers)
            elif action == "shuffle":
                actuel = etat_lecteur().get("aleatoire", False)
                nouveau = not actuel
                r = client.put(f"{URL_API_SPOTIFY}/me/player/shuffle?state={str(nouveau).lower()}", headers=headers)
            else:
                return {"ok": False, "erreur": f"Action non reconnue : {action}"}

            if r.status_code in (200, 204):
                return {"ok": True, "action": action}
            return {"ok": False, "erreur": f"Erreur Spotify ({r.status_code}) : {r.text}"}
    except Exception as e:
        return {"ok": False, "erreur": str(e)}


def liste_playlists() -> list[dict]:
    """Récupère les playlists de l'utilisateur."""
    jeton = rafraichir_jeton_acces()
    if not jeton:
        return []

    try:
        headers = {"Authorization": f"Bearer {jeton}"}
        with httpx.Client(timeout=8.0) as client:
            r = client.get(f"{URL_API_SPOTIFY}/me/playlists?limit=30", headers=headers)
            if r.is_success:
                items = r.json().get("items", [])
                resultats = []
                for pl in items:
                    images = pl.get("images") or []
                    img_url = images[0]["url"] if images else ""
                    resultats.append({
                        "id": pl.get("id"),
                        "nom": pl.get("name"),
                        "description": pl.get("description", ""),
                        "nb_titres": pl.get("tracks", {}).get("total", 0),
                        "image": img_url,
                        "uri": pl.get("uri")
                    })
                return resultats
    except Exception as e:
        log.warning("Spotify : erreur liste playlists : %s", e)

    return []


def lancer_playlist(uri: str) -> dict:
    """Lance la lecture d'une playlist ou d'un album sur le lecteur actif."""
    jeton = rafraichir_jeton_acces()
    if not jeton:
        return {"ok": False, "erreur": "Spotify non connecté"}

    headers = {"Authorization": f"Bearer {jeton}", "Content-Type": "application/json"}
    body = {"context_uri": uri}
    try:
        with httpx.Client(timeout=5.0) as client:
            r = client.put(f"{URL_API_SPOTIFY}/me/player/play", headers=headers, json=body)
            if r.status_code in (200, 204):
                return {"ok": True, "uri": uri}
            return {"ok": False, "erreur": f"Spotify code {r.status_code}"}
    except Exception as e:
        return {"ok": False, "erreur": str(e)}


def _extraire_lien_spotify(texte: str) -> tuple[str, str] | None:
    """Détecte une URL ou un URI Spotify (track, album, playlist, artist)."""
    import re
    m = re.search(
        r"(?:open\.spotify\.com/(?:intl-[a-z]{2}/)?(?:embed/)?|spotify:)(track|album|playlist|artist)[/:]([a-zA-Z0-9]{22})",
        texte.strip(),
    )
    if m:
        return m.group(1), m.group(2)
    return None


def rechercher_musique(requete: str, type_recherche: str = "track", limite: int = 12) -> dict:
    """Recherche une musique (titre, album, playlist, artiste) pour le lecteur web intégré.

    Ordre de résolution :
    1. Si la requête est une URL ou un URI Spotify, chargement direct dans le lecteur Spotify Embed.
    2. Si un jeton OAuth Spotify officiel est disponible, recherche via l'API Web Spotify.
    3. Sinon (mode immédiat sans compte développeur), recherche sur le catalogue public Deezer
       avec lecteur web sombre intégré et lien d'ouverture rapide vers Spotify Web.
    """
    from urllib.parse import quote

    q = (requete or "").strip()
    if not q:
        return {"ok": False, "erreur": "Veuillez saisir un titre, un artiste ou un lien Spotify.", "resultats": []}

    type_ok = type_recherche if type_recherche in ("track", "album", "playlist", "artist") else "track"
    limite = max(1, min(int(limite or 12), 20))

    # 1. URL ou URI Spotify collée directement
    lien_sp = _extraire_lien_spotify(q)
    if lien_sp:
        kind, sp_id = lien_sp
        url_sp = f"https://open.spotify.com/{kind}/{sp_id}"
        embed_url = f"https://open.spotify.com/embed/{kind}/{sp_id}?utm_source=generator&theme=0"
        titre = f"Contenu Spotify ({kind})"
        image = ""
        try:
            with httpx.Client(timeout=6.0) as client:
                r = client.get("https://open.spotify.com/oembed", params={"url": url_sp})
                if r.is_success:
                    meta = r.json()
                    titre = meta.get("title") or titre
                    image = meta.get("thumbnail_url") or ""
        except Exception:
            pass
        return {
            "ok": True,
            "source": "spotify_direct",
            "requete": q,
            "resultats": [{
                "id": sp_id,
                "type": kind,
                "titre": titre,
                "artiste": "Lien Spotify direct",
                "album": "",
                "duree_sec": 0,
                "image": image,
                "embed_url": embed_url,
                "spotify_url": url_sp,
                "source": "spotify",
            }],
        }

    # 2. API officielle Spotify si un jeton OAuth est actif
    jeton = rafraichir_jeton_acces()
    if jeton:
        try:
            headers = {"Authorization": f"Bearer {jeton}"}
            with httpx.Client(timeout=8.0) as client:
                r = client.get(
                    f"{URL_API_SPOTIFY}/search",
                    headers=headers,
                    params={"q": q, "type": type_ok, "limit": limite, "market": "FR"},
                )
                if r.is_success:
                    data = r.json()
                    cle_pluriel = type_ok + "s"
                    items = (data.get(cle_pluriel) or {}).get("items") or []
                    resultats = []
                    for it in items:
                        if not it or not it.get("id"):
                            continue
                        sp_id = it["id"]
                        imgs = it.get("images") or (it.get("album") or {}).get("images") or []
                        image = imgs[-1]["url"] if len(imgs) > 1 else (imgs[0]["url"] if imgs else "")
                        if type_ok == "track":
                            artiste = ", ".join(a.get("name", "") for a in (it.get("artists") or []))
                            album = (it.get("album") or {}).get("name", "")
                            duree_sec = int((it.get("duration_ms") or 0) // 1000)
                        elif type_ok == "album":
                            artiste = ", ".join(a.get("name", "") for a in (it.get("artists") or []))
                            album = f"{it.get('total_tracks', 0)} titres"
                            duree_sec = 0
                        elif type_ok == "playlist":
                            artiste = (it.get("owner") or {}).get("display_name") or "Spotify"
                            album = f"{(it.get('tracks') or {}).get('total', 0)} titres"
                            duree_sec = 0
                        else:
                            artiste = "Artiste Spotify"
                            album = ""
                            duree_sec = 0
                        resultats.append({
                            "id": sp_id,
                            "type": type_ok,
                            "titre": it.get("name", ""),
                            "artiste": artiste,
                            "album": album,
                            "duree_sec": duree_sec,
                            "image": image,
                            "embed_url": f"https://open.spotify.com/embed/{type_ok}/{sp_id}?utm_source=generator&theme=0",
                            "spotify_url": (it.get("external_urls") or {}).get("spotify") or f"https://open.spotify.com/{type_ok}/{sp_id}",
                            "source": "spotify",
                        })
                    if resultats:
                        return {"ok": True, "source": "spotify_api", "requete": q, "resultats": resultats}
        except Exception as e:
            log.warning("Spotify : échec recherche API officielle, bascule catalogue public : %s", e)

    # 3. Mode immédiat sans compte développeur : recherche catalogue public Deezer + lecteur intégré sombre
    try:
        endpoint_dz = {
            "track": "https://api.deezer.com/search/track",
            "album": "https://api.deezer.com/search/album",
            "playlist": "https://api.deezer.com/search/playlist",
            "artist": "https://api.deezer.com/search/artist",
        }[type_ok]
        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            r = client.get(endpoint_dz, params={"q": q, "limit": limite})
            if r.is_success:
                items = r.json().get("data") or []
                resultats = []
                for it in items:
                    item_id = it.get("id")
                    if not item_id:
                        continue
                    if type_ok == "track":
                        titre = it.get("title") or it.get("title_short") or ""
                        artiste = (it.get("artist") or {}).get("name") or ""
                        album_obj = it.get("album") or {}
                        album = album_obj.get("title") or ""
                        image = album_obj.get("cover_medium") or album_obj.get("cover") or ""
                        duree_sec = int(it.get("duration") or 0)
                        terme_sp = f"{artiste} {titre}".strip()
                    elif type_ok == "album":
                        titre = it.get("title") or ""
                        artiste = (it.get("artist") or {}).get("name") or ""
                        nb = it.get("nb_tracks") or 0
                        album = f"Album · {nb} titres" if nb else "Album"
                        image = it.get("cover_medium") or it.get("cover") or ""
                        duree_sec = 0
                        terme_sp = f"{artiste} {titre}".strip()
                    elif type_ok == "playlist":
                        titre = it.get("title") or ""
                        artiste = (it.get("user") or {}).get("name") or "Playlist"
                        nb = it.get("nb_tracks") or 0
                        album = f"Playlist · {nb} titres" if nb else "Playlist"
                        image = it.get("picture_medium") or it.get("picture") or ""
                        duree_sec = 0
                        terme_sp = titre
                    else:
                        titre = it.get("name") or ""
                        nb_fans = it.get("nb_fan") or 0
                        artiste = f"{nb_fans:,} fans".replace(",", " ") if nb_fans else "Artiste"
                        album = f"{it.get('nb_album', 0)} albums" if it.get("nb_album") else ""
                        image = it.get("picture_medium") or it.get("picture") or ""
                        duree_sec = 0
                        terme_sp = titre

                    resultats.append({
                        "id": str(item_id),
                        "type": type_ok,
                        "titre": titre,
                        "artiste": artiste,
                        "album": album,
                        "duree_sec": duree_sec,
                        "image": image,
                        "embed_url": f"https://widget.deezer.com/widget/dark/{type_ok}/{item_id}",
                        "spotify_url": f"https://open.spotify.com/search/{quote(terme_sp)}",
                        "source": "lecteur_integre",
                    })
                return {"ok": True, "source": "catalogue_public", "requete": q, "resultats": resultats}
    except Exception as e:
        log.warning("Recherche musicale catalogue public échouée : %s", e)

    return {"ok": False, "erreur": "Impossible d'interroger le moteur de recherche musicale pour le moment.", "resultats": []}
