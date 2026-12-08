# -*- coding: utf-8 -*-
"""Navigateur maison - module YouTube et actions intelligentes (lot 12).

Permet de résumer une vidéo YouTube ou de préparer des commentaires
personnalisés avec Optimus et Google Gemini (gratuit).
Respecte scrupuleusement le choix de l'utilisateur : publication uniquement
sur clic explicite de l'utilisateur.
"""

import html
import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx

log = logging.getLogger("pilote")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
FICHIER_CONFIG_YOUTUBE = DOSSIER_CONFIG / "youtube.json"


def _perso():
    try:
        import perso_local
        return perso_local
    except ImportError:
        import service.perso_local as perso_local
        return perso_local

CONFIG_DEFAUT: Dict[str, Any] = {
    "ton_defaut": "constructif",
    "longueur_resume": "standard",
    "inclure_horodatages": True,
    "tons_disponibles": {
        "constructif": "Constructif et pertinent, soulignant un point marquant avec réflexion",
        "chaleureux": "Enthousiaste et encourageant envers le créateur de la vidéo",
        "question": "Curieux et stimulant, posant une question pertinente en lien avec le sujet",
    },
}


def _bots_mod():
    """Import dynamique du module bots pour accéder à Gemini et au moteur local."""
    try:
        import bots
        return bots
    except ImportError:
        import service.bots as bots
        return bots


def charger_config_youtube() -> Dict[str, Any]:
    """Charge la configuration YouTube."""
    if not FICHIER_CONFIG_YOUTUBE.exists():
        return dict(CONFIG_DEFAUT)
    try:
        cfg = json.loads(FICHIER_CONFIG_YOUTUBE.read_text(encoding="utf-8"))
        res = dict(CONFIG_DEFAUT)
        res.update(cfg)
        return res
    except Exception as e:
        log.warning("YouTube : erreur lecture config : %s", e)
        return dict(CONFIG_DEFAUT)


def sauver_config_youtube(cfg: Dict[str, Any]) -> bool:
    """Sauvegarde la configuration YouTube."""
    try:
        DOSSIER_CONFIG.mkdir(parents=True, exist_ok=True)
        FICHIER_CONFIG_YOUTUBE.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")
        return True
    except Exception as e:
        log.error("YouTube : erreur écriture config : %s", e)
        return False


def extraire_id_youtube(url: str) -> str:
    """Extrait l'identifiant vidéo YouTube (11 caractères) depuis une URL watch, shorts ou youtu.be."""
    if not url:
        return ""
    for pat in (
        r"(?:v=|/shorts/|/embed/|youtu\.be/)([A-Za-z0-9_-]{11})",
    ):
        m = re.search(pat, url)
        if m:
            return m.group(1)
    return ""


def extraire_infos_youtube_url(url: str) -> Dict[str, str]:
    """Récupère le titre, la chaîne, la description et les sous-titres d'une vidéo YouTube depuis son URL."""
    vid = extraire_id_youtube(url)
    if not vid:
        return {}
    url_propre = f"https://www.youtube.com/watch?v={vid}"
    titre = ""
    chaine = ""
    description = ""
    transcript = ""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
    }
    try:
        with httpx.Client(timeout=12.0, follow_redirects=True, headers=headers) as client:
            # 1. oEmbed officiel (fiable pour titre + chaîne)
            try:
                ro = client.get("https://www.youtube.com/oembed", params={"url": url_propre, "format": "json"})
                if ro.is_success:
                    jo = ro.json()
                    titre = (jo.get("title") or "").strip()
                    chaine = (jo.get("author_name") or "").strip()
            except Exception:
                pass

            # 2. Page YouTube pour ytInitialPlayerResponse (description complète + pistes de sous-titres)
            r = client.get(url_propre, cookies={"CONSENT": "PENDING+999"})
            if r.is_success:
                page_txt = r.text
                m_pr = re.search(r"ytInitialPlayerResponse\s*=\s*(\{.+?\})\s*;\s*(?:var|const|let|<\/script>)", page_txt, re.S)
                if m_pr:
                    try:
                        pr = json.loads(m_pr.group(1))
                        vd = pr.get("videoDetails") or {}
                        if not titre:
                            titre = (vd.get("title") or "").strip()
                        if not chaine:
                            chaine = (vd.get("author") or "").strip()
                        description = (vd.get("shortDescription") or "").strip()

                        # Extraction des sous-titres disponibles (FR prioritaire, sinon EN, sinon 1ère piste)
                        tracks = (((pr.get("captions") or {}).get("playerCaptionsTracklistRenderer") or {}).get("captionTracks")) or []
                        if tracks:
                            choisie = None
                            for code_pref in ("fr", "en"):
                                for t in tracks:
                                    if (t.get("languageCode") or "").lower().startswith(code_pref):
                                        choisie = t
                                        break
                                if choisie:
                                    break
                            if not choisie:
                                choisie = tracks[0]
                            base_url = choisie.get("baseUrl") or ""
                            if base_url:
                                rt = client.get(base_url)
                                if rt.is_success and rt.text:
                                    morceaux = re.findall(r"<text[^>]*>(.*?)</text>", rt.text, re.S)
                                    if morceaux:
                                        transcript = " ".join(
                                            html.unescape(re.sub(r"<[^>]+>", "", m)).replace("\n", " ").strip()
                                            for m in morceaux
                                        )
                                        transcript = re.sub(r"\s+", " ", transcript).strip()
                    except Exception:
                        pass
                if not titre:
                    mt = re.search(r"<title>(.*?)</title>", page_txt, re.S | re.I)
                    if mt:
                        titre = html.unescape(mt.group(1)).replace(" - YouTube", "").strip()
    except Exception as e:
        log.warning("YouTube extraction URL %s : %s", url_propre, e)

    return {
        "url": url_propre,
        "titre": titre or f"Vidéo YouTube ({vid})",
        "chaine": chaine,
        "description": description,
        "transcript": transcript,
    }


def resumer_video(
    titre: str = "",
    chaine: str = "",
    description: str = "",
    transcript: str = "",
    url: str = "",
    instructions: Optional[str] = None,
) -> Dict[str, Any]:
    """Génère un résumé complet et structuré de la vidéo YouTube."""
    if url and (not transcript or len(description.strip()) < 40 or not titre):
        infos = extraire_infos_youtube_url(url)
        if not titre:
            titre = infos.get("titre", "")
        if not chaine:
            chaine = infos.get("chaine", "")
        if len(description.strip()) < len(infos.get("description", "")):
            description = infos.get("description", "")
        if not transcript and infos.get("transcript"):
            transcript = infos.get("transcript", "")

    bots = _bots_mod()
    cle_gemini = bots.lire_cle_gemini()
    cfg_bots = bots.charger_config_bots()
    modele = cfg_bots.get("modele", "gemini-2.5-flash")

    # Préparation du contexte vidéo
    contexte = [
        f"TITRE DE LA VIDÉO : {titre}",
        f"CHAÎNE : {chaine or 'Non spécifiée'}",
    ]
    if description:
        contexte.append(f"DESCRIPTION :\n{description[:2000]}")
    if transcript:
        contexte.append(f"TRANSCRIPTION DES PAROLES :\n{transcript[:10000]}")

    contexte_texte = "\n\n".join(contexte)
    demande = (
        instructions
        or "Fais un résumé clair et percutant de cette vidéo YouTube en français. "
        "Structure ta réponse avec : 1) Le sujet principal en 2 phrases, 2) Les 4 ou 5 points clés essentiels sous forme de puces, 3) La conclusion ou le message à retenir."
    )

    prenom = str(_perso().perso("prenom", "") or "").strip()
    pour_qui = f" pour le navigateur maison de {prenom}" if prenom else " pour le navigateur maison"
    prompt_systeme = (
        f"Tu es Optimus, spécialiste de l'analyse et du résumé de vidéos YouTube{pour_qui}. "
        "Tu rédiges des synthèses claires, agréables à lire, sans fioritures inutiles, toujours en français."
    )

    if cle_gemini:
        try:
            messages = [{"role": "user", "texte": f"{contexte_texte}\n\n---\nDemande : {demande}"}]
            res_gem = bots._generer_gemini(cle_gemini, modele, messages, prompt_systeme)
            reponse, modele_utilise = res_gem if isinstance(res_gem, tuple) else (res_gem, modele)
            return {
                "ok": True,
                "titre": titre,
                "resume": reponse,
                "source": f"gemini ({modele_utilise})",
            }
        except Exception as e:
            log.warning("YouTube résumé Gemini : %s, repli local", e)

    # Repli sur le moteur local si pas de clé Gemini
    texte_a_analyser = transcript or description or titre
    resume_local = bots._resumer_texte_local(texte_a_analyser, max_phrases=4)
    reponse_locale = (
        f"🎥 **Résumé de la vidéo : {titre}**" + (f" ({chaine})" if chaine else "") + "\n\n"
        f"{resume_local}\n\n"
        f"💡 *Astuce : Ajoute ta clé API gratuite Google AI Studio (AIza…) dans les Réglages d'Optimus pour un résumé IA complet en français.*"
    )
    return {
        "ok": True,
        "titre": titre,
        "resume": reponse_locale,
        "source": "local",
    }


def preparer_commentaire(
    titre: str = "",
    chaine: str = "",
    description: str = "",
    transcript: str = "",
    url: str = "",
    ton: str = "constructif",
    langue: str = "fr",
    idees: str = "",
) -> Dict[str, Any]:
    """Prépare une proposition de commentaire pertinent pour YouTube (langue au choix + idées utilisateur)."""
    if url and (not transcript or len(description.strip()) < 40 or not titre):
        infos = extraire_infos_youtube_url(url)
        if not titre:
            titre = infos.get("titre", "")
        if not chaine:
            chaine = infos.get("chaine", "")
        if len(description.strip()) < len(infos.get("description", "")):
            description = infos.get("description", "")
        if not transcript and infos.get("transcript"):
            transcript = infos.get("transcript", "")

    bots = _bots_mod()
    cle_gemini = bots.lire_cle_gemini()
    cfg_bots = bots.charger_config_bots()
    modele = cfg_bots.get("modele", "gemini-2.5-flash")

    consignes_ton = {
        "constructif": "un commentaire pertinent, intelligent et constructif qui rebondit sur une idée forte de la vidéo.",
        "chaleureux": "un commentaire très chaleureux, encourageant et bienveillant remerciant le créateur pour ce partage.",
        "question": "un commentaire qui pose une question ouverte et intelligente pour susciter le débat avec la communauté.",
    }
    langues_lib = {
        "fr": "en français",
        "en": "en anglais américain (US)",
        "de": "en allemand",
        "es": "en espagnol",
        "zh": "en chinois simplifié",
        "ja": "en japonais",
    }
    code_lang = (langue or "fr").strip().lower()
    if code_lang not in langues_lib:
        code_lang = "fr"
    lib_langue = langues_lib[code_lang]
    style = consignes_ton.get(ton, consignes_ton["constructif"])
    idees_propres = (idees or "").strip()[:1200]
    bloc_idees = (
        f" Idées de l'utilisateur à intégrer en priorité dans le commentaire : « {idees_propres} »."
        if idees_propres else ""
    )

    contexte = f"Titre : {titre}\nChaîne : {chaine}\nExtrait du contenu : {(transcript or description)[:3000]}"
    demande = (
        f"À partir de cette vidéo YouTube, rédige une proposition de commentaire YouTube naturel {lib_langue}. "
        f"Ton attendu : {style}{bloc_idees} "
        f"Règles strictes : Rédige uniquement le texte du commentaire {lib_langue} (pas d'introduction 'Voici un commentaire', pas de guillemets autour). "
        f"Reste authentique, concis (2 à 4 phrases maximum) et sympa."
    )

    prenom = str(_perso().perso("prenom", "") or "").strip()
    dest = f"pour {prenom}" if prenom else "pour l'utilisateur"
    prompt_systeme = (
        f"Tu es Optimus, assistant de navigation. Tu rédiges d'excellents commentaires YouTube authentiques et vivants {lib_langue} {dest}."
    )

    if cle_gemini:
        try:
            messages = [{"role": "user", "texte": f"{contexte}\n\n---\n{demande}"}]
            res_gem = bots._generer_gemini(cle_gemini, modele, messages, prompt_systeme)
            reponse, modele_utilise = res_gem if isinstance(res_gem, tuple) else (res_gem, modele)
            commentaire_texte = reponse.strip().strip('"').strip("'")
            return {
                "ok": True,
                "commentaire": commentaire_texte,
                "ton": ton,
                "langue": code_lang,
                "source": f"gemini ({modele_utilise})",
            }
        except Exception as e:
            log.warning("YouTube commentaire Gemini : %s, repli local", e)

    # Proposition locale par défaut
    if idees_propres:
        txt = idees_propres
    elif ton == "chaleureux":
        txt = f"Superbe vidéo, très clair et agréable à suivre ! Merci à {chaine or 'l auteur'} pour ce partage de qualité."
    elif ton == "question":
        txt = f"Merci pour cette vidéo sur « {titre} ». Que penses-tu de l'évolution de ce domaine dans les prochains mois ?"
    else:
        txt = f"Très bonne analyse sur « {titre} ». Les explications sont précises et vont droit au but, merci pour ce travail !"

    return {
        "ok": True,
        "commentaire": txt,
        "ton": ton,
        "langue": code_lang,
        "source": "local",
    }
