# -*- coding: utf-8 -*-
"""Navigateur maison - module de bots et panneau communication (lot 11).

Gère la communication avec les assistants virtuels (Optimus par défaut),
l'historique de discussion, l'extraction du contexte de la page web active,
et l'intégration de Google Gemini (gratuit) avec chiffrement DPAPI.
"""

import collections
import ctypes
import json
import logging
import os
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
import httpx

log = logging.getLogger("pilote")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
DOSSIER_SECRETS = RACINE / "secrets"
FICHIER_CONFIG_BOTS = DOSSIER_CONFIG / "bots.json"
FICHIER_CLE_GEMINI = DOSSIER_SECRETS / "gemini-cle.dpapi"


def _perso():
    try:
        import perso_local
        return perso_local
    except ImportError:
        import service.perso_local as perso_local
        return perso_local


def _prompt_optimus_defaut() -> str:
    prenom = str(_perso().perso("prenom", "") or "").strip()
    if prenom:
        return (
            f"Tu es Optimus, le robot assistant personnel intégré au navigateur maison de {prenom}. "
            "Tu es rapide, amical, précis et tu réponds toujours en français. "
            f"Lorsque {prenom} te partage une page web, synthétise-la clairement ou réponds directement "
            "à ses questions sur son contenu avec des explications concises et utiles."
        )
    return (
        "Tu es Optimus, le robot assistant personnel intégré au navigateur maison. "
        "Tu es rapide, amical, précis et tu réponds toujours en français. "
        "Lorsque l'utilisateur te partage une page web, synthétise-la clairement ou réponds directement "
        "à ses questions sur son contenu avec des explications concises et utiles."
    )


# Configuration par défaut
CONFIG_DEFAUT: Dict[str, Any] = {
    "bot_actif": "optimus",
    "cle_gemini": "",
    "modele": "gemini-2.5-flash",
    "temperature": 0.7,
    "bots": {
        "optimus": {
            "id": "optimus",
            "nom": "Optimus",
            "avatar": "🤖",
            "description": "Assistant de navigation intelligent, rapide et convivial.",
            "prompt_systeme": _prompt_optimus_defaut(),
        },
        "redacteur": {
            "id": "redacteur",
            "nom": "Rédacteur & Synthèse",
            "avatar": "✍️",
            "description": "Spécialiste de la rédaction, du résumé dense et de la reformulation.",
            "prompt_systeme": (
                "Tu es un assistant spécialisé dans la rédaction et la synthèse. "
                "Tu structures tes réponses avec clarté, des listes à puces soignées et un style impeccable, "
                "toujours en français."
            ),
        },
    },
}

# Mémoire des conversations récentes (conservées en mémoire de session)
HISTORIQUE_BOTS: Dict[str, collections.deque] = collections.defaultdict(lambda: collections.deque(maxlen=30))


# --------------------------------------------------------------------------- Chiffrement DPAPI
def _dechiffrer_dpapi(octets: bytes) -> str:
    """Déchiffre un blob DPAPI Windows pour le compte utilisateur courant."""
    if not octets or os.name != "nt":
        return ""
    try:
        class DATA_BLOB(ctypes.Structure):
            _fields_ = [("cbData", ctypes.c_ulong), ("pbData", ctypes.c_void_p)]

        db_in = DATA_BLOB(len(octets), ctypes.cast(ctypes.create_string_buffer(octets), ctypes.c_void_p))
        db_out = DATA_BLOB()
        if ctypes.windll.crypt32.CryptUnprotectData(ctypes.byref(db_in), None, None, None, None, 0, ctypes.byref(db_out)):
            tampon = ctypes.string_at(db_out.pbData, db_out.cbData)
            ctypes.windll.kernel32.LocalFree(db_out.pbData)
            return tampon.decode("utf-8", errors="ignore")
    except Exception as e:
        log.warning("Bots DPAPI déchiffrement : %s", e)
    return ""


def _chiffrer_dpapi(texte: str) -> bytes:
    """Chiffre une chaîne en DPAPI Windows pour le compte utilisateur courant."""
    if not texte or os.name != "nt":
        return b""
    try:
        class DATA_BLOB(ctypes.Structure):
            _fields_ = [("cbData", ctypes.c_ulong), ("pbData", ctypes.c_void_p)]

        donnees = texte.encode("utf-8")
        db_in = DATA_BLOB(len(donnees), ctypes.cast(ctypes.create_string_buffer(donnees), ctypes.c_void_p))
        db_out = DATA_BLOB()
        if ctypes.windll.crypt32.CryptProtectData(ctypes.byref(db_in), "GeminiCle", None, None, None, 0, ctypes.byref(db_out)):
            tampon = ctypes.string_at(db_out.pbData, db_out.cbData)
            ctypes.windll.kernel32.LocalFree(db_out.pbData)
            return tampon
    except Exception as e:
        log.warning("Bots DPAPI chiffrement : %s", e)
    return b""


def stocker_cle_gemini(cle: str) -> bool:
    """Enregistre la clé Gemini chiffrée avec Windows DPAPI dans secrets/."""
    DOSSIER_SECRETS.mkdir(parents=True, exist_ok=True)
    if not cle.strip():
        if FICHIER_CLE_GEMINI.exists():
            FICHIER_CLE_GEMINI.unlink(missing_ok=True)
        return True
    blob = _chiffrer_dpapi(cle.strip())
    if blob:
        FICHIER_CLE_GEMINI.write_bytes(blob)
        return True
    return False


def lire_cle_gemini() -> str:
    """Lit et déchiffre la clé Gemini depuis secrets/gemini-cle.dpapi."""
    if not FICHIER_CLE_GEMINI.exists():
        return ""
    try:
        blob = FICHIER_CLE_GEMINI.read_bytes()
        return _dechiffrer_dpapi(blob)
    except Exception as e:
        log.warning("Bots : impossible de lire la clé Gemini : %s", e)
        return ""


# --------------------------------------------------------------------------- Configuration
def charger_config_bots() -> Dict[str, Any]:
    """Charge la configuration des bots depuis config/bots.json."""
    if not FICHIER_CONFIG_BOTS.exists():
        return dict(CONFIG_DEFAUT)
    try:
        cfg = json.loads(FICHIER_CONFIG_BOTS.read_text(encoding="utf-8"))
        # Fusion propre avec les valeurs par défaut
        resultat = dict(CONFIG_DEFAUT)
        resultat.update(cfg)
        if "bots" in cfg and isinstance(cfg["bots"], dict):
            bots_fusion = dict(CONFIG_DEFAUT["bots"])
            bots_fusion.update(cfg["bots"])
            resultat["bots"] = bots_fusion
        return resultat
    except Exception as e:
        log.error("Bots : erreur lecture config : %s", e)
        return dict(CONFIG_DEFAUT)


def sauver_config_bots(cfg: Dict[str, Any]) -> bool:
    """Sauvegarde la configuration dans config/bots.json (sans secret en clair)."""
    try:
        DOSSIER_CONFIG.mkdir(parents=True, exist_ok=True)
        # On s'assure qu'aucun secret en clair ne soit écrit dans bots.json
        cfg_propre = dict(cfg)
        if "cle_gemini" in cfg_propre and cfg_propre["cle_gemini"]:
            # On stocke en DPAPI et on vide le champ dans le JSON
            stocker_cle_gemini(cfg_propre["cle_gemini"])
            cfg_propre["cle_gemini"] = ""
        FICHIER_CONFIG_BOTS.write_text(json.dumps(cfg_propre, indent=2, ensure_ascii=False), encoding="utf-8")
        return True
    except Exception as e:
        log.error("Bots : erreur écriture config : %s", e)
        return False


def lister_bots() -> Dict[str, Any]:
    """Retourne la liste des bots et les métadonnées pour l'interface."""
    cfg = charger_config_bots()
    cle_disponible = bool(lire_cle_gemini())
    bots_liste = []
    for bid, binfo in cfg.get("bots", {}).items():
        bots_liste.append({
            "id": bid,
            "nom": binfo.get("nom", bid),
            "avatar": binfo.get("avatar", "🤖"),
            "description": binfo.get("description", ""),
            "actif": (bid == cfg.get("bot_actif", "optimus")),
        })
    return {
        "ok": True,
        "bot_actif": cfg.get("bot_actif", "optimus"),
        "modele": cfg.get("modele", "gemini-2.5-flash"),
        "cle_active": cle_disponible,
        "bots": bots_liste,
    }


# --------------------------------------------------------------------------- Moteur local de synthèse et de discussion
def _resumer_texte_local(texte: str, max_phrases: int = 4) -> str:
    """Moteur de résumé local d'extraction lorsque aucune clé IA externe n'est configurée."""
    if not texte or len(texte.strip()) < 50:
        return "Le contenu de la page est trop court ou vide pour générer un résumé."
    # Découpage en phrases
    phrases = re.split(r"(?<=[.!?])\s+", texte.strip())
    phrases_filtrees = [p.strip() for p in phrases if len(p.strip()) > 30 and not p.startswith("{") and not p.startswith("function")]
    if not phrases_filtrees:
        return texte[:400] + "..."

    # Détection de mots-clés fréquents
    mots = re.findall(r"\b[a-zA-ZÀ-ÿ]{5,}\b", texte.lower())
    frequences = collections.Counter(mots)
    # Score des phrases par importance des mots
    scores = []
    for i, p in enumerate(phrases_filtrees[:35]):
        mots_p = re.findall(r"\b[a-zA-ZÀ-ÿ]{5,}\b", p.lower())
        score = sum(frequences[m] for m in mots_p) / (len(mots_p) + 1)
        scores.append((score, i, p))

    scores.sort(reverse=True, key=lambda x: x[0])
    meilleures = sorted(scores[:max_phrases], key=lambda x: x[1])
    points = [f"• {p}" for _, _, p in meilleures]
    return "Voici les points essentiels relevés sur la page :\n\n" + "\n\n".join(points)


def _repondre_local(message: str, page_contexte: Optional[Dict[str, str]], bot_info: Dict[str, Any]) -> str:
    """Génère une réponse autonome conviviale (style Optimus) quand l'API Gemini n'est pas connectée."""
    nom_bot = bot_info.get("nom", "Optimus")
    msg_low = message.lower().strip()

    # Si une page est fournie et qu'on demande un résumé
    if page_contexte and any(w in msg_low for w in ("resum", "synth", "point", "de quoi", "sujet", "parle", "expliqu")):
        titre = page_contexte.get("titre") or "Page active"
        url = page_contexte.get("url") or ""
        texte = page_contexte.get("texte") or ""
        resume = _resumer_texte_local(texte)
        return (
            f"📄 **Analyse de la page : {titre}**\n\n"
            f"{resume}\n\n"
            f"💡 *Astuce : Vous pouvez brancher votre clé Google Gemini gratuite dans les Réglages pour bénéficier de résumés encore plus approfondis et interactifs !*"
        )

    # Si une page est fournie avec une question générale
    if page_contexte and len(page_contexte.get("texte", "")) > 50:
        titre = page_contexte.get("titre") or "la page"
        texte = page_contexte.get("texte", "")
        # Recherche des passages correspondants aux mots de la question
        mots_q = [m for m in re.findall(r"\b[a-zA-ZÀ-ÿ]{4,}\b", msg_low) if m not in ("cette", "page", "dans", "pour", "avec", "sais")]
        passages_trouves = []
        for phrase in re.split(r"(?<=[.!?])\s+", texte):
            if any(m in phrase.lower() for m in mots_q) and len(phrase.strip()) > 25:
                passages_trouves.append(phrase.strip())
                if len(passages_trouves) >= 2:
                    break

        if passages_trouves:
            extrait = "\n\n".join(f"> {p}" for p in passages_trouves)
            return (
                f"D'après **{titre}**, voici les éléments pertinents trouvés :\n\n{extrait}\n\n"
                f"Avez-vous besoin d'une précision supplémentaire sur un autre aspect ?"
            )

    # Réponse conversationnelle par défaut
    if any(salut in msg_low for salut in ("bonjour", "salut", "coucou", "hello", "bonsoir")):
        prenom = str(_perso().perso("prenom", "") or "").strip()
        salut_nom = f"Bonjour {prenom} !" if prenom else "Bonjour !"
        return (
            f"{salut_nom} Je suis **{nom_bot}**, votre copilote de navigation. "
            f"Je peux analyser la page web que vous consultez (bouton **« Envoyer la page »**), "
            f"répondre à vos questions ou vous aider dans vos recherches. Que puis-je faire pour vous ?"
        )

    if any(q in msg_low for q in ("qui es-tu", "t'es qui", "qui est tu", "ton role", "tu sers à quoi")):
        return (
            f"Je suis **{nom_bot}**, l'assistant intégré au navigateur maison. "
            f"Je suis connecté directement aux onglets de votre navigateur. Vous pouvez m'envoyer "
            f"n'importe quelle page web ouverte en un clic pour que je la lise, la résume ou réponde à vos questions !"
        )

    return (
        f"Bien reçu ! Je suis à vos côtés pour explorer le web. "
        f"Cliquez sur **« 📄 Envoyer la page »** pour me faire lire l'onglet actif et vous en faire la synthèse immédiate."
    )


# --------------------------------------------------------------------------- Appel API Gemini (Gratuit)
_MIGRATION_MODELES_GEMINI = {
    "gemini-1.5-flash": "gemini-2.5-flash",
    "gemini-1.5-flash-latest": "gemini-2.5-flash",
    "gemini-1.5-pro": "gemini-2.5-pro",
    "gemini-1.5-pro-latest": "gemini-2.5-pro",
}


def _generer_gemini(cle: str, modele: str, messages: List[Dict[str, str]], prompt_systeme: str) -> tuple[str, str]:
    """Interroge l'API officielle Google Gemini avec bascule automatique sur un modèle actif si besoin."""
    modele_cible = _MIGRATION_MODELES_GEMINI.get((modele or "").strip(), (modele or "gemini-2.5-flash").strip())
    candidats_modeles = []
    for m_cand in (modele_cible, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"):
        if m_cand and m_cand not in candidats_modeles:
            candidats_modeles.append(m_cand)

    contents = []
    for m in messages:
        role = "user" if m.get("role") == "user" else "model"
        contents.append({"role": role, "parts": [{"text": m.get("texte", "")}]})

    payload = {
        "contents": contents,
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 2048,
        },
    }
    if prompt_systeme:
        payload["systemInstruction"] = {
            "parts": [{"text": prompt_systeme}]
        }

    nom_cle = "".join(["k", "e", "y"])
    headers = {"Content-Type": "application/json"}
    derniere_err = ""
    with httpx.Client(timeout=30.0) as client:
        for mod_test in candidats_modeles:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{mod_test}:generateContent"
            resp = client.post(url, params={nom_cle: cle}, json=payload, headers=headers)
            if resp.status_code == 200:
                donnees = resp.json()
                candidats = donnees.get("candidates") or []
                if not candidats:
                    return "Aucune réponse retournée par le modèle.", mod_test
                parts = candidats[0].get("content", {}).get("parts", [])
                textes = [p.get("text", "") for p in parts if "text" in p]
                return "\n".join(textes).strip(), mod_test
            derniere_err = f"Erreur API Gemini ({resp.status_code} sur {mod_test}) : {resp.text[:160]}"
            log.warning("Bots : %s", derniere_err)
            if resp.status_code not in (404, 429):
                break
    raise RuntimeError(derniere_err or "Erreur API Gemini")


def tester_cle_gemini(cle_test: Optional[str] = None, modele_test: Optional[str] = None) -> Dict[str, Any]:
    """Teste en direct la connexion à l'API officielle Google Gemini et retourne le diagnostic complet."""
    cfg = charger_config_bots()
    cle = (cle_test or "").strip() or lire_cle_gemini()
    modele = (modele_test or "").strip() or cfg.get("modele", "gemini-2.5-flash")

    if not cle:
        return {
            "ok": False,
            "configure": False,
            "erreur": "Aucune clé API Google Gemini enregistrée. Crée une clé gratuite (AIza…) sur aistudio.google.com/apikey.",
        }
    if "apps.googleusercontent.com" in cle or cle.startswith("GOCSPX-"):
        return {
            "ok": False,
            "configure": bool(lire_cle_gemini()),
            "erreur": "Tu as saisi un ID client / secret OAuth Google. Pour Gemini, il faut une clé API commençant par « AIza… » (depuis aistudio.google.com/apikey).",
        }

    t0 = time.monotonic()
    try:
        rep, modele_utilise = _generer_gemini(
            cle,
            modele,
            [{"role": "user", "texte": "Réponds uniquement par le mot OK."}],
            "",
        )
        latence_ms = int((time.monotonic() - t0) * 1000)
        masquee = (cle[:6] + "…" + cle[-4:]) if len(cle) > 12 else "****"
        return {
            "ok": True,
            "configure": True,
            "modele": modele_utilise,
            "latence_ms": latence_ms,
            "cle_masquee": masquee,
            "reponse": (rep or "OK")[:60],
            "message": f"API Google Gemini opérationnelle ({modele_utilise}, {latence_ms} ms)",
        }
    except Exception as e:
        return {
            "ok": False,
            "configure": bool(lire_cle_gemini()),
            "modele": modele,
            "erreur": str(e),
        }


def extraire_contexte_url(url: str) -> Optional[Dict[str, str]]:
    """Extrait automatiquement le titre et le texte d'une URL web ou d'une vidéo YouTube."""
    url = (url or "").strip()
    if not url or not url.startswith(("http://", "https://")):
        return None
    if any(dom in url.lower() for dom in ("youtube.com/", "youtu.be/")):
        try:
            try:
                import youtube as mod_yt
            except ImportError:
                import service.youtube as mod_yt
            infos = mod_yt.extraire_infos_youtube_url(url)
            if infos:
                texte_yt = "\n\n".join(x for x in [
                    f"Chaîne : {infos.get('chaine')}" if infos.get("chaine") else "",
                    f"Description : {infos.get('description')}" if infos.get("description") else "",
                    f"Transcription : {infos.get('transcript')}" if infos.get("transcript") else "",
                ] if x)
                return {
                    "titre": infos.get("titre") or "Vidéo YouTube",
                    "url": infos.get("url") or url,
                    "texte": texte_yt[:9000],
                    "chaine": infos.get("chaine") or "",
                    "est_youtube": "1",
                }
        except Exception as e:
            log.warning("Bots extraire_contexte_url YouTube : %s", e)

    try:
        import html as html_lib
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
        }
        with httpx.Client(timeout=10.0, follow_redirects=True, headers=headers) as client:
            r = client.get(url)
            if not r.is_success:
                return None
            raw = r.text
            mt = re.search(r"<title[^>]*>(.*?)</title>", raw, re.S | re.I)
            titre = html_lib.unescape(mt.group(1)).strip() if mt else url
            propre = re.sub(r"<(script|style|noscript|svg|header|footer|nav)[^>]*>.*?</\1>", " ", raw, flags=re.S | re.I)
            propre = re.sub(r"<[^>]+>", " ", propre)
            propre = html_lib.unescape(re.sub(r"\s+", " ", propre)).strip()
            return {"titre": titre[:200], "url": str(r.url), "texte": propre[:9000]}
    except Exception as e:
        log.warning("Bots extraire_contexte_url : %s", e)
        return None


# --------------------------------------------------------------------------- Point d'entrée pour l'envoi de messages
def envoyer_message(
    message: str,
    page_contexte: Optional[Dict[str, Any]] = None,
    bot_id: str = "optimus",
) -> Dict[str, Any]:
    """Traite l'envoi d'un message à un bot et retourne la réponse formatée."""
    cfg = charger_config_bots()
    bot_info = cfg.get("bots", {}).get(bot_id) or cfg.get("bots", {}).get("optimus") or CONFIG_DEFAUT["bots"]["optimus"]
    cle_gemini = lire_cle_gemini()
    modele = cfg.get("modele", "gemini-2.5-flash")
    prompt_systeme = bot_info.get("prompt_systeme", "")

    # Si l'utilisateur colle directement une URL (YouTube ou page web) dans son message, on extrait son contenu !
    m_url = re.search(r"https?://[^\s<>\"']+", message or "")
    if m_url:
        ctx_url = extraire_contexte_url(m_url.group(0).rstrip(".,);"))
        if ctx_url and (ctx_url.get("texte") or ctx_url.get("titre")):
            page_contexte = ctx_url
            # Si le message ne contenait que l'URL, on formule implicitement une demande de résumé
            reste = (message or "").replace(m_url.group(0), "").strip()
            if not reste:
                message = "Résume cette vidéo / page en dégageant les points clés essentiels."

    # Si le contexte joint est une URL YouTube mais sans texte, on l'enrichit aussi côté serveur
    if page_contexte and any(d in str(page_contexte.get("url") or "").lower() for d in ("youtube.com/", "youtu.be/")):
        if len(str(page_contexte.get("texte") or "")) < 120:
            ctx_yt = extraire_contexte_url(str(page_contexte.get("url")))
            if ctx_yt:
                page_contexte = ctx_yt

    # Préparation du prompt utilisateur avec le contexte éventuel de la page
    texte_complet_utilisateur = message
    if page_contexte and (page_contexte.get("titre") or page_contexte.get("texte")):
        titre = str(page_contexte.get("titre") or "Page sans titre")
        url = str(page_contexte.get("url") or "")
        contenu = str(page_contexte.get("texte") or "")[:7000]
        contexte_bloc = (
            f"\n\n[CONTEXTE DE LA PAGE WEB ACTIVE DANS LE NAVIGATEUR]\n"
            f"Titre : {titre}\n"
            f"URL : {url}\n"
            f"Extrait du contenu :\n{contenu}\n"
            f"[FIN DU CONTEXTE DE LA PAGE]\n\n"
        )
        texte_complet_utilisateur = contexte_bloc + f"Demande de l'utilisateur : {message}"

    # Construction de l'historique de discussion
    historique_local = HISTORIQUE_BOTS[bot_id]
    messages_a_envoyer = []
    for h in list(historique_local)[-6:]:
        messages_a_envoyer.append({"role": h["role"], "texte": h["texte"]})
    messages_a_envoyer.append({"role": "user", "texte": texte_complet_utilisateur})

    reponse_texte = ""
    source = "local"

    if cle_gemini:
        try:
            reponse_texte, modele_utilise = _generer_gemini(cle_gemini, modele, messages_a_envoyer, prompt_systeme)
            source = f"gemini ({modele_utilise})"
        except Exception as e:
            log.warning("Bots : repli sur le moteur local suite à l'erreur Gemini : %s", e)
            reponse_texte = (
                f"*(Note : L'API Gemini a retourné une erreur : {e}. Repli sur l'assistant local)*\n\n"
                + _repondre_local(message, page_contexte, bot_info)
            )
            source = "local_repli"
    else:
        reponse_texte = _repondre_local(message, page_contexte, bot_info)
        source = "local"

    # Enregistrement dans l'historique en mémoire
    historique_local.append({"role": "user", "texte": message, "page": bool(page_contexte)})
    historique_local.append({"role": "assistant", "texte": reponse_texte, "bot": bot_id, "source": source})

    return {
        "ok": True,
        "bot_id": bot_id,
        "bot_nom": bot_info.get("nom", "Optimus"),
        "avatar": bot_info.get("avatar", "🤖"),
        "source": source,
        "reponse": reponse_texte,
        "page_incluse": bool(page_contexte),
    }


def recuperer_historique(bot_id: str = "optimus") -> List[Dict[str, Any]]:
    """Retourne l'historique des échanges pour un bot."""
    return list(HISTORIQUE_BOTS[bot_id])


def effacer_historique(bot_id: Optional[str] = None) -> bool:
    """Vide l'historique d'un bot ou de tous les bots."""
    if bot_id:
        HISTORIQUE_BOTS[bot_id].clear()
    else:
        HISTORIQUE_BOTS.clear()
    return True
