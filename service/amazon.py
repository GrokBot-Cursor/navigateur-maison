"""Module Amazon & Surveillance des prix pour le Navigateur Maison.

Fournit :
- Stockage persistant des articles Amazon surveillés dans config/amazon-suivi.json.
- Extraction d'ASIN depuis n'importe quelle URL Amazon (amazon.fr, amazon.com, amzn.eu...).
- Récupération du titre, prix actuel et image produit (serveur + mise à jour directe depuis le script).
- Historique des prix, calcul du prix le plus bas, de l'évolution et alerte de prix cible atteint.
"""

from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger("pilote.amazon")

RACINE = Path(__file__).resolve().parent.parent
FICHIER_AMAZON_SUIVI = RACINE / "config" / "amazon-suivi.json"

ENTETES_AMAZON = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}


def extraire_asin(url_ou_asin: str) -> str | None:
    """Extrait l'identifiant ASIN (10 caractères alphanumériques) d'une URL Amazon ou d'un code brut."""
    txt = (url_ou_asin or "").strip()
    if not txt:
        return None
    if re.fullmatch(r"[A-Z0-9]{10}", txt, re.I):
        return txt.upper()
    motifs = [
        r"/(?:dp|gp/product|gp/aw/d|exec/obidos/ASIN)/([A-Z0-9]{10})(?:[/?#]|$)",
        r"[?&]asin=([A-Z0-9]{10})(?:&|$)",
    ]
    for m in motifs:
        res = re.search(m, txt, re.I)
        if res:
            return res.group(1).upper()
    return None


def _extraire_domaine(url: str) -> str:
    m = re.search(r"https?://(?:www\.)?(amazon\.[a-z.]{2,6})", url or "", re.I)
    return m.group(1).lower() if m else "amazon.fr"


def _parser_prix(texte: str | float | int | None) -> float | None:
    """Convertit une chaîne de prix ('49,99 €', '1 299,00€', '29.95') en float."""
    if texte is None:
        return None
    if isinstance(texte, (int, float)):
        v = float(texte)
        return round(v, 2) if v > 0 else None
    s = str(texte).strip().replace("\u00a0", "").replace("\u202f", "").replace(" ", "")
    m = re.search(r"(\d+(?:[.,]\d{1,2})?)", s)
    if not m:
        return None
    try:
        v = float(m.group(1).replace(",", "."))
        return round(v, 2) if v > 0 else None
    except ValueError:
        return None


def charger_suivi() -> dict[str, Any]:
    if not FICHIER_AMAZON_SUIVI.is_file():
        return {"articles": []}
    try:
        data = json.loads(FICHIER_AMAZON_SUIVI.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("articles"), list):
            return data
    except Exception as e:
        log.warning("Amazon : lecture suivi impossible : %s", e)
    return {"articles": []}


def sauver_suivi(data: dict[str, Any]) -> None:
    FICHIER_AMAZON_SUIVI.parent.mkdir(parents=True, exist_ok=True)
    FICHIER_AMAZON_SUIVI.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def recuperer_infos_amazon(url_ou_asin: str) -> dict[str, Any]:
    """Tente de récupérer le titre, le prix et l'image d'un produit Amazon côté serveur."""
    asin = extraire_asin(url_ou_asin)
    domaine = _extraire_domaine(url_ou_asin)
    url = f"https://www.{domaine}/dp/{asin}" if asin else url_ou_asin.strip()

    resultat: dict[str, Any] = {
        "ok": False,
        "asin": asin or "",
        "url": url,
        "domaine": domaine,
        "titre": "",
        "prix": None,
        "image": "",
        "erreur": None,
    }
    if not url.startswith("http"):
        resultat["erreur"] = "URL ou ASIN Amazon invalide"
        return resultat

    try:
        with httpx.Client(timeout=12.0, follow_redirects=True, headers=ENTETES_AMAZON) as client:
            r = client.get(url)
            if not asin:
                asin = extraire_asin(str(r.url))
                if asin:
                    resultat["asin"] = asin
                    resultat["domaine"] = _extraire_domaine(str(r.url))
                    resultat["url"] = f"https://www.{resultat['domaine']}/dp/{asin}"
            html = r.text
            if "captcha" in html.lower() or "validatecaptcha" in html.lower():
                resultat["erreur"] = "Page protégée par contrôle Amazon (ouvrez la fiche produit sur Amazon pour synchroniser automatiquement son prix)"
                return resultat

            # Titre produit
            m_titre = re.search(r'id=["\']productTitle["\'][^>]*>(.*?)<', html, re.S | re.I)
            if not m_titre:
                m_titre = re.search(r'<title>(.*?)</title>', html, re.S | re.I)
            if m_titre:
                t = re.sub(r"\s+", " ", m_titre.group(1)).strip()
                t = re.sub(r"\s*:\s*Amazon\.[a-z.]+.*$", "", t, flags=re.I)
                resultat["titre"] = t[:180]

            # Prix (plusieurs sélecteurs fréquents d'Amazon)
            prix = None
            motifs_prix = [
                r'"priceAmount"\s*:\s*"?(\d+(?:\.\d{1,2})?)"?',
                r'class=["\'][^"\']*a-price-whole[^"\']*["\'][^>]*>([\d\s.,]+)<.*?class=["\'][^"\']*a-price-fraction[^"\']*["\'][^>]*>(\d{2})<',
                r'class=["\'][^"\']*a-offscreen[^"\']*["\'][^>]*>([^<]*\d+[.,]\d{2}[^<]*)<',
            ]
            for idx, mp in enumerate(motifs_prix):
                m_p = re.search(mp, html, re.S | re.I)
                if m_p:
                    if idx == 1:
                        entier = re.sub(r"[^\d]", "", m_p.group(1))
                        prix = _parser_prix(f"{entier}.{m_p.group(2)}")
                    else:
                        prix = _parser_prix(m_p.group(1))
                    if prix:
                        break
            resultat["prix"] = prix

            # Image principale
            m_img = re.search(r'"hiRes"\s*:\s*"(https://m\.media-amazon\.com/images/[^"]+)"', html)
            if not m_img:
                m_img = re.search(r'"large"\s*:\s*"(https://m\.media-amazon\.com/images/[^"]+)"', html)
            if not m_img:
                m_img = re.search(r'id=["\']landingImage["\'][^>]+src=["\'](https://[^"\']+)["\']', html, re.I)
            if m_img:
                resultat["image"] = m_img.group(1)

            resultat["ok"] = bool(resultat["titre"] or resultat["prix"] is not None)
            return resultat
    except Exception as e:
        resultat["erreur"] = str(e)
        return resultat


def lister_articles() -> list[dict[str, Any]]:
    data = charger_suivi()
    articles = data.get("articles") or []
    resultats = []
    for a in articles:
        item = dict(a)
        p_act = item.get("prix_actuel")
        p_ini = item.get("prix_initial")
        p_cib = item.get("prix_cible")
        variation_pct = None
        if p_act is not None and p_ini is not None and p_ini > 0:
            variation_pct = round(((p_act - p_ini) / p_ini) * 100, 1)
        item["variation_pct"] = variation_pct
        item["objectif_atteint"] = bool(p_act is not None and p_cib is not None and p_act <= p_cib)
        resultats.append(item)
    return resultats


def ajouter_ou_maj_article(
    url_ou_asin: str,
    titre: str = "",
    prix: float | str | None = None,
    prix_cible: float | str | None = None,
    image: str = "",
) -> dict[str, Any]:
    """Ajoute un nouvel article Amazon à surveiller ou met à jour un article existant."""
    asin = extraire_asin(url_ou_asin)
    domaine = _extraire_domaine(url_ou_asin)
    prix_val = _parser_prix(prix)
    cible_val = _parser_prix(prix_cible)
    titre_propre = (titre or "").strip()[:180]
    image_propre = (image or "").strip()

    # Si l'appelant n'a pas fourni le titre ou le prix (ex: ajout manuel par URL), on tente la lecture serveur
    if not titre_propre or prix_val is None or not asin:
        infos = recuperer_infos_amazon(url_ou_asin)
        if not asin and infos.get("asin"):
            asin = infos["asin"]
        if infos.get("domaine"):
            domaine = infos["domaine"]
        if not titre_propre and infos.get("titre"):
            titre_propre = infos["titre"]
        if prix_val is None and infos.get("prix") is not None:
            prix_val = infos["prix"]
        if not image_propre and infos.get("image"):
            image_propre = infos["image"]

    if not asin:
        return {"ok": False, "erreur": "Impossible de détecter le code produit Amazon (ASIN) dans cette adresse."}

    url_propre = f"https://www.{domaine}/dp/{asin}"
    maintenant_iso = datetime.now().strftime("%d/%m/%Y %H:%M")
    maintenant_ts = int(time.time())

    data = charger_suivi()
    articles = data.get("articles") or []
    existant = next((a for a in articles if a.get("asin") == asin), None)

    if existant:
        if titre_propre:
            existant["titre"] = titre_propre
        if image_propre:
            existant["image"] = image_propre
        if cible_val is not None:
            existant["prix_cible"] = cible_val
        if prix_val is not None:
            existant["prix_actuel"] = prix_val
            if existant.get("prix_initial") is None:
                existant["prix_initial"] = prix_val
            pmin = existant.get("prix_min")
            existant["prix_min"] = prix_val if pmin is None else min(pmin, prix_val)
            pmax = existant.get("prix_max")
            existant["prix_max"] = prix_val if pmax is None else max(pmax, prix_val)
            hist = existant.setdefault("historique", [])
            if not hist or hist[-1].get("prix") != prix_val:
                hist.append({"ts": maintenant_ts, "date": maintenant_iso, "prix": prix_val})
                existant["historique"] = hist[-50:]
        existant["derniere_verif"] = maintenant_iso
        existant["url"] = url_propre
        article_final = existant
    else:
        article_final = {
            "asin": asin,
            "titre": titre_propre or f"Article Amazon ({asin})",
            "url": url_propre,
            "domaine": domaine,
            "image": image_propre,
            "prix_initial": prix_val,
            "prix_actuel": prix_val,
            "prix_min": prix_val,
            "prix_max": prix_val,
            "prix_cible": cible_val,
            "ajoute_le": maintenant_iso,
            "derniere_verif": maintenant_iso,
            "historique": [{"ts": maintenant_ts, "date": maintenant_iso, "prix": prix_val}] if prix_val is not None else [],
        }
        articles.insert(0, article_final)

    data["articles"] = articles
    sauver_suivi(data)
    return {"ok": True, "article": article_final, "articles": lister_articles()}


def supprimer_article(asin: str) -> dict[str, Any]:
    code = (asin or "").strip().upper()
    data = charger_suivi()
    avant = len(data.get("articles") or [])
    data["articles"] = [a for a in (data.get("articles") or []) if (a.get("asin") or "").upper() != code]
    sauver_suivi(data)
    return {"ok": True, "supprime": len(data["articles"]) < avant, "articles": lister_articles()}


def actualiser_tous_les_prix() -> dict[str, Any]:
    """Revérifie le prix actuel de tous les articles Amazon surveillés."""
    data = charger_suivi()
    articles = data.get("articles") or []
    maj_count = 0
    maintenant_iso = datetime.now().strftime("%d/%m/%Y %H:%M")
    maintenant_ts = int(time.time())

    for a in articles:
        infos = recuperer_infos_amazon(a.get("url") or a.get("asin") or "")
        if infos.get("titre") and (not a.get("titre") or a["titre"].startswith("Article Amazon (")):
            a["titre"] = infos["titre"]
        if infos.get("image") and not a.get("image"):
            a["image"] = infos["image"]
        if infos.get("prix") is not None:
            p = infos["prix"]
            a["prix_actuel"] = p
            if a.get("prix_initial") is None:
                a["prix_initial"] = p
            a["prix_min"] = p if a.get("prix_min") is None else min(a["prix_min"], p)
            a["prix_max"] = p if a.get("prix_max") is None else max(a["prix_max"], p)
            hist = a.setdefault("historique", [])
            if not hist or hist[-1].get("prix") != p:
                hist.append({"ts": maintenant_ts, "date": maintenant_iso, "prix": p})
                a["historique"] = hist[-50:]
            maj_count += 1
        a["derniere_verif"] = maintenant_iso

    data["articles"] = articles
    sauver_suivi(data)
    return {"ok": True, "nb_actualises": maj_count, "articles": lister_articles()}
