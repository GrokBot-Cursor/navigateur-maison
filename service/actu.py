"""Module d'actualités pour le Navigateur Maison (Lot 13).
Gestion des flux RSS (Univers Freebox, Le Monde, Tech), tendances France (Google Trends)
et comptes choisis sans aucune API payante.
"""

from __future__ import annotations

import email.utils
import hashlib
import html
import json
import logging
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
import xml.etree.ElementTree as ET

import httpx

log = logging.getLogger("navigateur.actu")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
FICHIER_ACTU_CFG = DOSSIER_CONFIG / "actu.json"

_cache_flux: dict[str, Any] = {"articles": [], "expire": 0.0}
_cache_tendances: dict[str, Any] = {"tendances": [], "expire": 0.0}
_cache_comptes: dict[str, Any] = {"comptes": [], "expire": 0.0}
_fournisseur_x_home = None

UA_NAVIGATEUR = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


def definir_fournisseur_x_home(fn) -> None:
    """Enregistre le lecteur CDP de https://x.com/home fourni par pilote.py."""
    global _fournisseur_x_home
    _fournisseur_x_home = fn


def charger_config_actu() -> dict[str, Any]:
    """Charge la configuration des sources d'actualités et tendances."""
    if not FICHIER_ACTU_CFG.is_file():
        return {
            "sources": [],
            "comptes": [],
            "tendances": {"url": "https://trends.google.fr/trending/rss?geo=FR", "actif": True},
            "cache_duree_secondes": 600,
        }
    try:
        return json.loads(FICHIER_ACTU_CFG.read_text(encoding="utf-8"))
    except Exception as e:
        log.warning("Actu : erreur lecture config actu.json : %s", e)
        return {"sources": [], "comptes": [], "cache_duree_secondes": 600}


def sauver_config_actu(nouvelle_cfg: dict[str, Any]):
    """Sauvegarde la configuration des sources d'actualités."""
    FICHIER_ACTU_CFG.write_text(json.dumps(nouvelle_cfg, indent=2, ensure_ascii=False), encoding="utf-8")
    # Invalide le cache pour rechargement immédiat
    _cache_flux["expire"] = 0.0
    _cache_tendances["expire"] = 0.0
    _cache_comptes["expire"] = 0.0


def _nettoyer_texte(texte: str | None, max_len: int = 240) -> str:
    """Retire les balises HTML et décode les entités d'un texte."""
    if not texte:
        return ""
    # Retire balises HTML
    propre = re.sub(r"<[^>]+>", " ", texte)
    # Décode les entités HTML (&amp;, &#8217;, etc.)
    propre = html.unescape(propre)
    # Normalise les espaces
    propre = re.sub(r"\s+", " ", propre).strip()
    if len(propre) > max_len:
        propre = propre[:max_len].rstrip() + "..."
    return propre


def _extraire_image(item: ET.Element, description_brute: str) -> str | None:
    """Tente d'extraire une URL d'illustration depuis un élément RSS item."""
    # 1. Enclosure
    enclosure = item.find("enclosure")
    if enclosure is not None:
        url = enclosure.get("url")
        enc_type = enclosure.get("type", "")
        if url and ("image" in enc_type or url.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))):
            return url

    # 2. Balises media:content ou media:thumbnail (avec ou sans namespace)
    for elem in item:
        tag_lower = elem.tag.lower()
        if "thumbnail" in tag_lower or "content" in tag_lower:
            url = elem.get("url")
            if url and ("image" in elem.get("type", "") or url.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))):
                return url

    # 3. Première balise <img> dans la description ou content
    if description_brute:
        m = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', description_brute, re.IGNORECASE)
        if m:
            img_url = m.group(1)
            if not img_url.endswith((".gif", "favicon.ico")):
                return img_url

    return None


def _formater_date_relative(timestamp_epoch: float) -> str:
    """Renvoie une date relative lisible en français."""
    if not timestamp_epoch:
        return "Récemment"
    diff = time.time() - timestamp_epoch
    if diff < 60:
        return "À l'instant"
    elif diff < 3600:
        minutes = max(1, int(diff / 60))
        return f"Il y a {minutes} min"
    elif diff < 86400:
        heures = int(diff / 3600)
        return f"Il y a {heures} h"
    else:
        dt = datetime.fromtimestamp(timestamp_epoch, tz=timezone.utc)
        return dt.strftime("%d/%m %H:%M")


def _telecharger_univers_freebox(nom_source: str, icone: str, categorie: str) -> list[dict[str, Any]]:
    """Récupère les derniers articles directement depuis https://www.universfreebox.com/ (API WP + repli RSS)."""
    url_wp = "https://www.universfreebox.com/wp-json/wp/v2/posts?per_page=18&_embed=1"
    headers = {"User-Agent": UA_NAVIGATEUR, "Accept": "application/json"}
    articles: list[dict[str, Any]] = []
    try:
        with httpx.Client(trust_env=False, timeout=10.0, follow_redirects=True, headers=headers) as client:
            r = client.get(url_wp)
            if r.is_success:
                data = r.json()
                if isinstance(data, list):
                    for post in data:
                        titre = _nettoyer_texte(((post.get("title") or {}).get("rendered") or ""), max_len=200)
                        lien = str(post.get("link") or "").strip()
                        if not titre or not lien:
                            continue
                        desc = _nettoyer_texte(((post.get("excerpt") or {}).get("rendered") or ""), max_len=240)
                        image = None
                        emb = post.get("_embedded") or {}
                        medias = emb.get("wp:featuredmedia") or []
                        if isinstance(medias, list) and medias and isinstance(medias[0], dict):
                            m0 = medias[0]
                            sizes = ((m0.get("media_details") or {}).get("sizes") or {})
                            for cle_sz in ("medium_large", "medium", "large", "full"):
                                if cle_sz in sizes and isinstance(sizes[cle_sz], dict) and sizes[cle_sz].get("source_url"):
                                    image = sizes[cle_sz]["source_url"]
                                    break
                            if not image:
                                image = m0.get("source_url")
                        ts = 0.0
                        date_lisible = "Récemment"
                        date_iso = post.get("date_gmt") or post.get("date") or ""
                        if date_iso:
                            try:
                                dt = datetime.fromisoformat(str(date_iso).replace("Z", "+00:00"))
                                if dt.tzinfo is None:
                                    dt = dt.replace(tzinfo=timezone.utc)
                                ts = dt.timestamp()
                                date_lisible = _formater_date_relative(ts)
                            except Exception:
                                pass
                        articles.append({
                            "id": hashlib.md5(lien.encode("utf-8")).hexdigest()[:12],
                            "titre": titre,
                            "lien": lien,
                            "description": desc,
                            "image": image,
                            "source": nom_source or "Univers Freebox",
                            "source_icone": icone or "https://www.universfreebox.com/favicon.ico",
                            "categorie": categorie or "Freebox",
                            "date": date_lisible,
                            "timestamp": ts,
                        })
                    if articles:
                        return articles
    except Exception as e:
        log.warning("Actu Univers Freebox WP API erreur : %s", e)
    return _telecharger_rss("https://www.universfreebox.com/feed", nom_source or "Univers Freebox", icone, categorie or "Freebox")


def _telecharger_rss(url: str, nom_source: str, icone: str, categorie: str) -> list[dict[str, Any]]:
    """Télécharge et extrait les articles d'un flux RSS unique."""
    articles = []
    headers = {"User-Agent": UA_NAVIGATEUR, "Accept": "application/rss+xml, application/xml, text/xml, */*"}
    try:
        with httpx.Client(trust_env=False, timeout=8.0, follow_redirects=True, headers=headers) as client:
            r = client.get(url)
            if not r.is_success:
                log.warning("Actu RSS : échec HTTP %d pour %s", r.status_code, url)
                return []
            root = ET.fromstring(r.text)
    except Exception as e:
        log.warning("Actu RSS : erreur parsing %s : %s", url, e)
        return []

    items = root.findall(".//item")
    for item in items[:25]:
        titre_el = item.find("title")
        lien_el = item.find("link")
        desc_el = item.find("description")
        date_el = item.find("pubDate")

        titre = (titre_el.text or "").strip() if titre_el is not None else ""
        titre = html.unescape(titre)
        if titre.endswith(" - X"):
            titre = titre[:-4].strip()
        lien = (lien_el.text or "").strip() if lien_el is not None else ""
        if not titre or not lien:
            continue

        desc_raw = desc_el.text if desc_el is not None and desc_el.text else ""
        description = _nettoyer_texte(desc_raw)
        image = _extraire_image(item, desc_raw)

        ts = 0.0
        date_lisible = "Récemment"
        if date_el is not None and date_el.text:
            try:
                dt = email.utils.parsedate_to_datetime(date_el.text)
                ts = dt.timestamp()
                date_lisible = _formater_date_relative(ts)
            except Exception:
                date_lisible = date_el.text[:16]

        article_id = hashlib.md5(lien.encode("utf-8")).hexdigest()[:12]

        articles.append({
            "id": article_id,
            "titre": titre,
            "lien": lien,
            "description": description,
            "image": image,
            "source": nom_source,
            "source_icone": icone,
            "categorie": categorie,
            "date": date_lisible,
            "timestamp": ts,
        })
    return articles


def obtenir_flux(categorie: str | None = None, recherche: str | None = None, limite: int = 40) -> list[dict[str, Any]]:
    """Récupère l'ensemble des articles agrégés depuis tous les flux actifs avec mise en cache."""
    global _cache_flux
    maintenant = time.monotonic()

    if not _cache_flux["articles"] or maintenant >= _cache_flux["expire"]:
        cfg = charger_config_actu()
        sources = [s for s in cfg.get("sources", []) if s.get("actif", True)]
        tous_articles = []

        for s in sources:
            url = s.get("url")
            nom = s.get("nom", "Source")
            ico = s.get("icone", "")
            cat = s.get("categorie", "Général")
            if not url:
                continue
            if "universfreebox.com" in url.lower():
                arts = _telecharger_univers_freebox(nom, ico, cat)
            else:
                arts = _telecharger_rss(url, nom, ico, cat)
            tous_articles.extend(arts)

        # Ajout des vrais posts en direct depuis https://x.com/home via la session X du navigateur
        if callable(_fournisseur_x_home):
            try:
                posts_x = _fournisseur_x_home() or []
                if isinstance(posts_x, list) and posts_x:
                    tous_articles.extend(posts_x)
            except Exception as ex:
                log.warning("Actu X.com/home erreur : %s", ex)

        # Déduplication par lien + tri du plus récent au plus ancien
        vus_liens: set[str] = set()
        dedup: list[dict[str, Any]] = []
        tous_articles.sort(key=lambda a: a.get("timestamp", 0.0), reverse=True)
        for a in tous_articles:
            lk = a.get("lien") or a.get("id") or ""
            if lk and lk in vus_liens:
                continue
            if lk:
                vus_liens.add(lk)
            dedup.append(a)

        ttl = cfg.get("cache_duree_secondes", 600)
        _cache_flux["articles"] = dedup
        _cache_flux["expire"] = maintenant + ttl

    articles = list(_cache_flux["articles"])

    if categorie and categorie.lower() not in ("tous", "tout", ""):
        articles = [a for a in articles if a.get("categorie", "").lower() == categorie.lower()]
        if recherche:
            mots = recherche.lower().split()
            articles = [
                a for a in articles
                if any(m in a.get("titre", "").lower() or m in a.get("description", "").lower() for m in mots)
            ]
        return articles[:limite]

    if recherche:
        mots = recherche.lower().split()
        articles = [
            a for a in articles
            if any(m in a.get("titre", "").lower() or m in a.get("description", "").lower() for m in mots)
        ]
        return articles[:limite]

    # Sans filtre de catégorie : garantir une bonne représentation équilibrée (Freebox, X, Tech, Actu)
    par_cat: dict[str, list[dict[str, Any]]] = {}
    for a in articles:
        c = (a.get("categorie") or "Autre").lower()
        par_cat.setdefault(c, []).append(a)
    selection: list[dict[str, Any]] = []
    deja: set[str] = set()
    for c_liste in par_cat.values():
        for it in c_liste[:15]:
            aid = it.get("id") or it.get("lien") or ""
            if aid not in deja:
                deja.add(aid)
                selection.append(it)
    for it in articles:
        if len(selection) >= limite:
            break
        aid = it.get("id") or it.get("lien") or ""
        if aid not in deja:
            deja.add(aid)
            selection.append(it)
    selection.sort(key=lambda a: a.get("timestamp", 0.0), reverse=True)
    return selection[:limite]


def obtenir_tendances(limite: int = 12) -> list[dict[str, Any]]:
    """Récupère les sujets et recherches tendances en France via le flux officiel Google Trends France."""
    global _cache_tendances
    maintenant = time.monotonic()

    if _cache_tendances["tendances"] and maintenant < _cache_tendances["expire"]:
        return _cache_tendances["tendances"][:limite]

    cfg = charger_config_actu()
    t_cfg = cfg.get("tendances", {})
    url_trends = t_cfg.get("url", "https://trends.google.fr/trending/rss?geo=FR")

    tendances = []
    headers = {"User-Agent": "NavigateurMaison/1.0 (Windows; Tendances Reader)"}
    try:
        with httpx.Client(trust_env=False, timeout=6.0, follow_redirects=True, headers=headers) as client:
            r = client.get(url_trends)
            if r.is_success:
                root = ET.fromstring(r.text)
                items = root.findall(".//item")
                for it in items:
                    titre_el = it.find("title")
                    if titre_el is None or not titre_el.text:
                        continue
                    titre = html.unescape(titre_el.text.strip())

                    # Trafic approximatif (ex: 100K+)
                    trafic = ""
                    for ch in it:
                        if ch.tag.endswith("approx_traffic") and ch.text:
                            trafic = ch.text.strip()
                            break

                    # Lien d'exploration ou de recherche
                    lien = f"https://www.google.fr/search?q={titre.replace(' ', '+')}"

                    tendances.append({
                        "titre": titre,
                        "trafic": trafic,
                        "lien": lien,
                        "categorie": "Tendance France",
                    })
    except Exception as e:
        log.warning("Actu Tendances : erreur de récupération : %s", e)

    # Si hors ligne ou échec, tendances par défaut
    if not tendances:
        tendances = [
            {"titre": "Freebox Ultra", "trafic": "Top", "lien": "https://www.qwant.com/?q=Freebox+Ultra", "categorie": "Tech"},
            {"titre": "Wi-Fi 7", "trafic": "Top", "lien": "https://www.qwant.com/?q=WiFi+7", "categorie": "Tech"},
            {"titre": "Intelligence Artificielle", "trafic": "Populaire", "lien": "https://www.qwant.com/?q=Intelligence+Artificielle", "categorie": "Tech"},
            {"titre": "Sécurité & VPN", "trafic": "Recommandé", "lien": "https://www.qwant.com/?q=Wireguard+VPN", "categorie": "Réseau"},
        ]

    _cache_tendances["tendances"] = tendances
    _cache_tendances["expire"] = maintenant + 900  # 15 minutes
    return tendances[:limite]


def obtenir_comptes() -> list[dict[str, Any]]:
    """Récupère les profils des comptes suivis avec leur dernier post/actualité."""
    global _cache_comptes
    maintenant = time.monotonic()

    if _cache_comptes["comptes"] and maintenant < _cache_comptes["expire"]:
        return _cache_comptes["comptes"]

    cfg = charger_config_actu()
    comptes_cfg = cfg.get("comptes", [])
    resultats = []

    for c in comptes_cfg:
        compte = dict(c)
        feed_url = c.get("feed_url")
        dernier_message = ""
        dernier_lien = c.get("url", "")
        dernier_date = ""

        if feed_url:
            arts = _telecharger_rss(feed_url, c.get("nom", ""), "", "Compte")
            if arts:
                premier = arts[0]
                dernier_message = premier.get("titre", "")
                dernier_lien = premier.get("lien", dernier_lien)
                dernier_date = premier.get("date", "")
        elif "x.com" in c.get("url", "") or "twitter.com" in c.get("url", "") or c.get("handle"):
            handle = (c.get("handle") or "").lstrip("@") or c.get("url", "").rstrip("/").split("/")[-1]
            if handle:
                url_x = f"https://news.google.com/rss/search?q=site:x.com/{handle}&hl=fr&gl=FR&ceid=FR:fr"
                arts = _telecharger_rss(url_x, c.get("nom", ""), "", "𝕏")
                for a in arts:
                    t = a.get("titre", "")
                    if f"(@{handle})" in t and len(t) < 40:
                        continue
                    dernier_message = t
                    dernier_lien = a.get("lien", dernier_lien)
                    dernier_date = a.get("date", "")
                    break

        compte["dernier_post"] = dernier_message
        compte["dernier_lien"] = dernier_lien
        compte["date"] = dernier_date
        resultats.append(compte)

    _cache_comptes["comptes"] = resultats
    _cache_comptes["expire"] = maintenant + 600
    return resultats


def actualiser_tout() -> dict[str, Any]:
    """Force l'invalidation du cache et actualise immédiatement tous les flux."""
    _cache_flux["expire"] = 0.0
    _cache_tendances["expire"] = 0.0
    _cache_comptes["expire"] = 0.0

    flux = obtenir_flux()
    tendances = obtenir_tendances()
    comptes = obtenir_comptes()

    return {
        "ok": True,
        "articles_total": len(flux),
        "tendances_total": len(tendances),
        "comptes_total": len(comptes),
        "timestamp": time.time(),
    }
