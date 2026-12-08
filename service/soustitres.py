# -*- coding: utf-8 -*-
"""
Navigateur maison — Sous-titres instantanés & Traduction en direct pour vidéos.

Deux modes complémentaires :
1. Transcription directe d'un bloc WAV envoyé depuis le navigateur (captureStream).
2. Repli automatique par capture audio système WASAPI Loopback (Windows) lorsque
   la politique CORS d'un lecteur vidéo rend captureStream silencieux.

Moteur local : Faster-Whisper (CPU int8, détection automatique de langue)
Traduction : Google Translate (endpoint dict-chrome-ex) avec cache mémoire.
"""

from __future__ import annotations

import base64
import collections
import io
import logging
import queue
import threading
import time
import wave
from typing import Any

import httpx
import numpy as np

log = logging.getLogger("navigateur.soustitres")

NOMS_LANGUES_FR: dict[str, str] = {
    "en": "anglais",
    "fr": "français",
    "es": "espagnol",
    "de": "allemand",
    "it": "italien",
    "pt": "portugais",
    "nl": "néerlandais",
    "ru": "russe",
    "ja": "japonais",
    "ko": "coréen",
    "zh": "chinois",
    "ar": "arabe",
    "pl": "polonais",
    "tr": "turc",
    "sv": "suédois",
    "da": "danois",
    "no": "norvégien",
    "fi": "finnois",
    "uk": "ukrainien",
    "cs": "tchèque",
    "ro": "roumain",
    "el": "grec",
    "he": "hébreu",
    "hi": "hindi",
    "id": "indonésien",
    "vi": "vietnamien",
    "th": "thaï",
}

# Phrases parasites fréquentes de Whisper sur musique / silence
_HALLUCINATIONS = {
    "thank you",
    "thank you.",
    "thanks for watching",
    "thanks for watching.",
    "thanks for watching!",
    "thank you for watching",
    "thank you for watching.",
    "subscribe",
    "sous-titres réalisés para la communauté d'amara.org",
    "sous-titres réalisés par la communauté d'amara.org",
    "sous-titrage société radio-canada",
    "merci d'avoir regardé",
    "merci d'avoir regardé.",
    "you",
    "you.",
    "...",
    ".",
    "mbc",
    "bye.",
    "bye",
}

_verrou_modele = threading.Lock()
_modele_whisper = None
_nom_modele = "tiny"

_verrou_modele_dictee = threading.Lock()
_modele_dictee = None
_nom_modele_dictee_actif = ""

_verrou_cache_trad = threading.Lock()
_cache_trad: collections.OrderedDict[str, str] = collections.OrderedDict()


def nom_langue_fr(code: str) -> str:
    c = (code or "").strip().lower().split("-")[0]
    return NOMS_LANGUES_FR.get(c, c or "détection…")


def _obtenir_modele():
    """Charge paresseusement Faster-Whisper en CPU int8 (thread-safe)."""
    global _modele_whisper
    if _modele_whisper is not None:
        return _modele_whisper
    with _verrou_modele:
        if _modele_whisper is not None:
            return _modele_whisper
        from faster_whisper import WhisperModel

        log.info("Chargement du modèle Faster-Whisper (%s, cpu/int8)...", _nom_modele)
        t0 = time.monotonic()
        _modele_whisper = WhisperModel(_nom_modele, device="cpu", compute_type="int8", cpu_threads=6)
        log.info("Modèle Faster-Whisper prêt en %.2fs", time.monotonic() - t0)
        return _modele_whisper


def _obtenir_modele_dictee():
    """Charge le modèle Faster-Whisper haute précision pour la dictée vocale (small -> repli base -> repli tiny)."""
    global _modele_dictee, _nom_modele_dictee_actif
    if _modele_dictee is not None:
        return _modele_dictee, _nom_modele_dictee_actif
    with _verrou_modele_dictee:
        if _modele_dictee is not None:
            return _modele_dictee, _nom_modele_dictee_actif
        from faster_whisper import WhisperModel

        for candidat in ("small", "base"):
            try:
                t0 = time.monotonic()
                log.info("Chargement du modèle Faster-Whisper dictée (%s, cpu/int8)...", candidat)
                _modele_dictee = WhisperModel(candidat, device="cpu", compute_type="int8", cpu_threads=8)
                _nom_modele_dictee_actif = candidat
                log.info("Modèle Faster-Whisper dictée (%s) prêt en %.2fs", candidat, time.monotonic() - t0)
                return _modele_dictee, _nom_modele_dictee_actif
            except Exception as e:
                log.warning("Chargement modèle dictée %s impossible (%s), essai suivant…", candidat, e)

        _modele_dictee = _obtenir_modele()
        _nom_modele_dictee_actif = _nom_modele
        return _modele_dictee, _nom_modele_dictee_actif


def prechauffer_modele_dictee_async() -> None:
    """Précharge le modèle de dictée vocale en arrière-plan au démarrage du service."""
    def _worker():
        try:
            _obtenir_modele_dictee()
        except Exception:
            pass

    threading.Thread(target=_worker, name="whisper-dictee-prechauffe", daemon=True).start()


def transcrire_dictee_wav(wav_octets: bytes, langue: str = "fr") -> dict[str, Any]:
    """Transcrit une dictée vocale WAV PCM 16 kHz mono avec haute précision française via Faster-Whisper."""
    t0 = time.monotonic()
    arr = _decoder_wav_en_float32_16k(wav_octets)
    if arr is None or len(arr) < 3200:
        return {"ok": False, "texte": "", "erreur": "Enregistrement trop court. Parlez un instant près du micro."}

    rms = float(np.sqrt(np.mean(arr * arr)))
    if rms < 0.0025:
        return {"ok": False, "texte": "", "erreur": "Aucune parole détectée (niveau micro silencieux). Vérifiez votre micro."}

    # Normalisation douce si le micro capte faiblement pour maximiser la fidélité Whisper
    pic = float(np.max(np.abs(arr)))
    if 0.0025 < pic < 0.25:
        gain = min(0.80 / pic, 6.0)
        arr = np.clip(arr * gain, -1.0, 1.0).astype(np.float32, copy=False)

    lang_court = (langue or "fr").strip().lower().split("-")[0] or "fr"
    modele, nom_actif = _obtenir_modele_dictee()

    prompt_fr = (
        "Transcription vocale en français naturel avec ponctuation et accents corrects."
        if lang_court == "fr"
        else None
    )

    def _lancer_passe(avec_vad: bool) -> str:
        kwargs: dict[str, Any] = {
            "language": lang_court,
            "beam_size": 5,
            "best_of": 5,
            "temperature": 0.0,
            "vad_filter": avec_vad,
            "condition_on_previous_text": False,
        }
        if avec_vad:
            kwargs["vad_parameters"] = {"min_silence_duration_ms": 500, "speech_pad_ms": 250}
        if prompt_fr:
            kwargs["initial_prompt"] = prompt_fr
        segs, _info = modele.transcribe(arr, **kwargs)
        morceaux: list[str] = []
        for s in segs:
            txt_s = (s.text or "").strip()
            if not txt_s:
                continue
            if txt_s.lower().strip(" ♪[]()") in _HALLUCINATIONS:
                continue
            if txt_s.startswith("[") and txt_s.endswith("]"):
                continue
            morceaux.append(txt_s)
        return " ".join(morceaux).strip()

    texte = _lancer_passe(avec_vad=True)
    if not texte and rms >= 0.008:
        texte = _lancer_passe(avec_vad=False)

    if not texte or texte.lower() in _HALLUCINATIONS:
        return {
            "ok": False,
            "texte": "",
            "erreur": "Aucune parole reconnue dans l'enregistrement. Parlez distinctement près du micro.",
            "moteur": f"faster-whisper-{nom_actif}",
            "duree_ms": int((time.monotonic() - t0) * 1000),
        }

    return {
        "ok": True,
        "texte": texte,
        "moteur": f"faster-whisper-{nom_actif}",
        "langue": lang_court,
        "duree_ms": int((time.monotonic() - t0) * 1000),
    }


def traduire_texte(texte: str, langue_source: str, langue_cible: str = "fr") -> str:
    """Traduit un segment de sous-titre avec Google Translate (avec cache mémoire)."""
    brut = (texte or "").strip()
    if not brut:
        return ""
    cible = (langue_cible or "fr").strip().lower()
    src = (langue_source or "auto").strip().lower().split("-")[0]
    if cible in ("", "orig", "original") or (src and src == cible):
        return brut

    cle = f"{src}:{cible}:{brut}"
    with _verrou_cache_trad:
        if cle in _cache_trad:
            _cache_trad.move_to_end(cle)
            return _cache_trad[cle]

    traduit = brut
    try:
        params = [
            ("client", "dict-chrome-ex"),
            ("sl", src or "auto"),
            ("tl", cible),
            ("q", brut),
        ]
        with httpx.Client(timeout=4.0) as client:
            r = client.get("https://translate.googleapis.com/translate_a/t", params=params)
            if r.is_success:
                data = r.json()
                if isinstance(data, list) and data:
                    premier = data[0]
                    if isinstance(premier, str) and premier.strip():
                        traduit = premier.strip()
                    elif isinstance(premier, list) and premier and isinstance(premier[0], str):
                        traduit = premier[0].strip()
    except Exception as e:
        log.debug("Traduction Google échouée : %s", e)

    with _verrou_cache_trad:
        _cache_trad[cle] = traduit
        if len(_cache_trad) > 2000:
            _cache_trad.popitem(last=False)
    return traduit


def _decoder_wav_en_float32_16k(wav_octets: bytes) -> np.ndarray:
    """Décode un fichier WAV PCM en tableau numpy float32 mono 16 kHz."""
    with wave.open(io.BytesIO(wav_octets), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        brut = wf.readframes(wf.getnframes())
    if not brut:
        return np.zeros(0, dtype=np.float32)
    if sw == 2:
        arr = np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 4:
        arr = np.frombuffer(brut, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        arr = (np.frombuffer(brut, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)
    if sr != 16000 and len(arr) > 1:
        n_out = max(1, int(round(len(arr) * 16000 / sr)))
        arr = np.interp(np.linspace(0, len(arr) - 1, n_out), np.arange(len(arr)), arr).astype(np.float32)
    return arr.astype(np.float32, copy=False)


def transcrire_tableau_16k(
    audio_16k: np.ndarray,
    langue_cible: str = "fr",
    langue_forcee: str = "",
) -> dict[str, Any]:
    """Transcrit un bloc audio float32 16 kHz et le traduit vers langue_cible."""
    t0 = time.monotonic()
    if audio_16k is None or len(audio_16k) < 4000:
        return {"ok": True, "silencieux": True, "texte": "", "texte_original": ""}

    rms = float(np.sqrt(np.mean(audio_16k * audio_16k)))
    if rms < 0.006:
        return {"ok": True, "silencieux": True, "texte": "", "texte_original": ""}

    modele = _obtenir_modele()
    kwargs: dict[str, Any] = {
        "beam_size": 1,
        "best_of": 1,
        "temperature": 0.0,
        "vad_filter": False,
        "condition_on_previous_text": False,
        "no_speech_threshold": 0.62,
        "compression_ratio_threshold": 2.2,
        "log_prob_threshold": -1.0,
    }
    if langue_forcee and langue_forcee != "auto":
        kwargs["language"] = langue_forcee

    segs, info = modele.transcribe(audio_16k, **kwargs)
    morceaux = []
    for s in segs:
        if getattr(s, "no_speech_prob", 0.0) > 0.68:
            continue
        txt_s = (s.text or "").strip()
        if not txt_s:
            continue
        if txt_s.lower().strip(" ♪[]()") in _HALLUCINATIONS:
            continue
        if txt_s.startswith("[") and txt_s.endswith("]"):
            continue
        morceaux.append(txt_s)

    texte_orig = " ".join(morceaux).strip()
    if not texte_orig or texte_orig.lower() in _HALLUCINATIONS:
        return {
            "ok": True,
            "silencieux": True,
            "texte": "",
            "texte_original": "",
            "duree_ms": int((time.monotonic() - t0) * 1000),
        }

    lang_src = (getattr(info, "language", "") or "en").lower()
    prob_lang = float(getattr(info, "language_probability", 0.0) or 0.0)
    texte_trad = traduire_texte(texte_orig, lang_src, langue_cible)

    return {
        "ok": True,
        "silencieux": False,
        "texte": texte_trad,
        "texte_original": texte_orig,
        "langue_source": lang_src,
        "langue_source_nom": nom_langue_fr(lang_src),
        "confiance_langue": round(prob_lang, 2),
        "langue_cible": langue_cible or "fr",
        "duree_ms": int((time.monotonic() - t0) * 1000),
    }


def transcrire_wav_base64(audio_b64: str, langue_cible: str = "fr", langue_forcee: str = "") -> dict[str, Any]:
    """Point d'entrée HTTP pour un bloc audio WAV base64 envoyé par le navigateur."""
    if not audio_b64:
        return {"ok": False, "erreur": "Flux audio vide"}
    if "," in audio_b64 and audio_b64.startswith("data:"):
        audio_b64 = audio_b64.split(",", 1)[1]
    wav_octets = base64.b64decode(audio_b64)
    arr = _decoder_wav_en_float32_16k(wav_octets)
    return transcrire_tableau_16k(arr, langue_cible=langue_cible, langue_forcee=langue_forcee)


# =============================================================================
# Repli universel : capture WASAPI Loopback Windows (quand CORS bloque captureStream)
# =============================================================================
class _GestionnaireLoopback:
    """Capture l'audio de sortie Windows (WASAPI Loopback) à la demande."""

    def __init__(self) -> None:
        self._verrou = threading.Lock()
        self._actif = False
        self._dernier_battement = 0.0
        self._langue_cible = "fr"
        self._seq = 0
        self._segments: collections.deque[dict[str, Any]] = collections.deque(maxlen=30)
        self._derniere_langue = ""
        self._derniere_langue_nom = ""
        self._peripherique = ""
        self._erreur = ""
        self._thread_capture: threading.Thread | None = None
        self._thread_worker: threading.Thread | None = None
        self._file_audio: queue.Queue[np.ndarray] = queue.Queue(maxsize=4)

    def battement(self, langue_cible: str = "fr", depuis_seq: int = 0) -> dict[str, Any]:
        maintenant = time.monotonic()
        with self._verrou:
            self._dernier_battement = maintenant
            if langue_cible:
                self._langue_cible = langue_cible.strip().lower()
            doit_demarrer = not self._actif
            if doit_demarrer:
                self._actif = True
                self._erreur = ""

        if doit_demarrer:
            self._demarrer_threads()

        with self._verrou:
            nouveaux = [s for s in self._segments if s["seq"] > depuis_seq]
            return {
                "ok": True,
                "actif": self._actif,
                "peripherique": self._peripherique,
                "erreur": self._erreur,
                "seq": self._seq,
                "langue_source": self._derniere_langue,
                "langue_source_nom": self._derniere_langue_nom,
                "segments": nouveaux,
            }

    def arreter(self) -> dict[str, Any]:
        with self._verrou:
            self._actif = False
        return {"ok": True, "actif": False}

    def etat(self) -> dict[str, Any]:
        with self._verrou:
            return {
                "actif": self._actif,
                "modele": _nom_modele,
                "modele_charge": _modele_whisper is not None,
                "peripherique": self._peripherique,
                "erreur": self._erreur,
                "seq": self._seq,
            }

    def _demarrer_threads(self) -> None:
        # Vide les anciens tampons audio
        while not self._file_audio.empty():
            try:
                self._file_audio.get_nowait()
            except queue.Empty:
                break

        self._thread_capture = threading.Thread(target=self._boucle_capture, name="st-loopback-cap", daemon=True)
        self._thread_worker = threading.Thread(target=self._boucle_transcription, name="st-loopback-stt", daemon=True)
        self._thread_capture.start()
        self._thread_worker.start()

    def _boucle_capture(self) -> None:
        try:
            import pyaudiowpatch as pyaudio
        except Exception as e:
            with self._verrou:
                self._erreur = f"pyaudiowpatch indisponible : {e}"
                self._actif = False
            return

        pa = pyaudio.PyAudio()
        stream = None
        try:
            wasapi = pa.get_host_api_info_by_type(pyaudio.paWASAPI)
            sortie_def = pa.get_device_info_by_index(wasapi["defaultOutputDevice"])
            lb = None
            for dev in pa.get_loopback_device_info_generator():
                if sortie_def["name"] in dev["name"]:
                    lb = dev
                    break
            if lb is None:
                for dev in pa.get_loopback_device_info_generator():
                    lb = dev
                    break
            if lb is None:
                with self._verrou:
                    self._erreur = "Aucun périphérique audio loopback Windows détecté"
                    self._actif = False
                return

            sr = int(lb["defaultSampleRate"])
            ch = max(1, int(lb["maxInputChannels"]))
            with self._verrou:
                self._peripherique = lb["name"]

            taille_bloc = max(256, int(sr * 0.1))  # 100 ms par lecture
            stream = pa.open(
                format=pyaudio.paInt16,
                channels=ch,
                rate=sr,
                input=True,
                input_device_index=int(lb["index"]),
                frames_per_buffer=taille_bloc,
            )

            tampon: list[np.ndarray] = []
            duree_tampon = 0.0
            a_parole = False
            duree_silence = 0.0

            while True:
                with self._verrou:
                    if not self._actif or (time.monotonic() - self._dernier_battement) > 7.5:
                        self._actif = False
                        break

                try:
                    raw = stream.read(taille_bloc, exception_on_overflow=False)
                except Exception:
                    time.sleep(0.05)
                    continue

                arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
                if ch > 1:
                    arr = arr.reshape(-1, ch).mean(axis=1)

                rms = float(np.sqrt(np.mean(arr * arr))) if len(arr) else 0.0
                if rms >= 0.008:
                    a_parole = True
                    duree_silence = 0.0
                else:
                    duree_silence += 0.1

                if a_parole:
                    tampon.append(arr)
                    duree_tampon += len(arr) / float(sr)

                # Coupe intelligemment dès une courte pause après 1,4s ou au max à 3,2s
                if a_parole and ((duree_tampon >= 1.4 and duree_silence >= 0.35) or duree_tampon >= 3.2):
                    complet = np.concatenate(tampon)
                    if sr != 16000 and len(complet) > 1:
                        n_out = max(1, int(round(len(complet) * 16000 / sr)))
                        complet_16k = np.interp(
                            np.linspace(0, len(complet) - 1, n_out),
                            np.arange(len(complet)),
                            complet,
                        ).astype(np.float32)
                    else:
                        complet_16k = complet.astype(np.float32, copy=False)

                    # Si la file est pleine, on évacue le plus vieux pour rester en temps réel
                    if self._file_audio.full():
                        try:
                            self._file_audio.get_nowait()
                        except queue.Empty:
                            pass
                    try:
                        self._file_audio.put_nowait(complet_16k)
                    except queue.Full:
                        pass

                    tampon = []
                    duree_tampon = 0.0
                    a_parole = False
                    duree_silence = 0.0
        except Exception as e:
            log.warning("Sous-titres loopback erreur : %s", e)
            with self._verrou:
                self._erreur = str(e)
                self._actif = False
        finally:
            if stream is not None:
                try:
                    stream.stop_stream()
                    stream.close()
                except Exception:
                    pass
            try:
                pa.terminate()
            except Exception:
                pass

    def _boucle_transcription(self) -> None:
        while True:
            with self._verrou:
                actif = self._actif
                cible = self._langue_cible
            if not actif:
                break
            try:
                bloc = self._file_audio.get(timeout=0.4)
            except queue.Empty:
                continue
            try:
                res = transcrire_tableau_16k(bloc, langue_cible=cible)
                if res.get("ok") and not res.get("silencieux") and res.get("texte"):
                    with self._verrou:
                        self._seq += 1
                        self._derniere_langue = res.get("langue_source", "")
                        self._derniere_langue_nom = res.get("langue_source_nom", "")
                        self._segments.append({
                            "seq": self._seq,
                            "texte": res["texte"],
                            "texte_original": res.get("texte_original", ""),
                            "langue_source": self._derniere_langue,
                            "langue_source_nom": self._derniere_langue_nom,
                            "langue_cible": cible,
                            "ts": time.time(),
                        })
            except Exception as e:
                log.warning("Sous-titres loopback STT erreur : %s", e)


loopback = _GestionnaireLoopback()
