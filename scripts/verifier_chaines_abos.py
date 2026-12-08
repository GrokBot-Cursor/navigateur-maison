#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vérification silencieuse des chaînes TV réellement incluses dans les abonnements Free TV (OQEE) et Canal+.

Exécutable en ligne de commande ou importable par service/pilote.py et service/guidetv.py.
Toutes les vérifications web passent par une cible CDP cachée (hidden=True) : zéro onglet visible.
Aucune donnée personnelle (jeton, cookie, identifiant abonné) n'est enregistrée dans le fichier de cache.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import threading
import time
import unicodedata
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any

try:
    from websockets.sync.client import connect as ws_connect
except Exception:  # pragma: no cover
    ws_connect = None

RACINE = Path(__file__).resolve().parent.parent
FICHIER_DROITS_TV = RACINE / "config" / "droits_chaines_tv.json"

_RE_FLUX_TECHNIQUES_CANAL = re.compile(r"^(RELIN\d+|EVENT\s*EXPERT|TEST\b)", re.I)
_RE_SUFFIXE_QUALITE = re.compile(r"\b(hd|sd|fhd|uhd|tnt)\b")
_RE_FREEBOX_UUID = re.compile(r"(\d+)$")

_ALIAS_CHAINES: dict[str, str] = {
    "canal+": "canal+",
    "canal plus": "canal+",
    "canal+ cinema": "canal+ cinema",
    "canal+ cinemas": "canal+ cinema",
    "canal+ cinema s": "canal+ cinema",
    "canal+ sport 360": "canal+ sport 360",
    "canal+ sport360": "canal+ sport 360",
    "canal+ grand ecran": "canal+ grand ecran",
    "canal+ box office": "canal+ box office",
    "canal+ docs": "canal+ docs",
    "canal+ kids": "canal+ kids",
    "canal+ foot": "canal+ foot",
    "canal+ sport": "canal+ sport",
    "canal+ series": "canal+ series",
    "france2": "france 2",
    "france3": "france 3",
    "france4": "france 4",
    "france5": "france 5",
    "franceinfo": "france info",
    "france info": "france info",
    "bfmtv": "bfm tv",
    "bfm tv": "bfm tv",
    "lequipe": "l equipe",
    "l equipe": "l equipe",
    "la chaine lequipe": "l equipe",
    "rmc life": "rmc life",
    "cherie 25": "rmc life",
    "rmc life cherie 25": "rmc life",
    "serieclub": "serie club",
    "serie club": "serie club",
    "13e rue": "13eme rue",
    "13eme rue": "13eme rue",
    "13 eme rue": "13eme rue",
    "scifi": "syfy",
    "syfy": "syfy",
    "rtl 9": "rtl9",
    "rtl9": "rtl9",
    "lcp public senat": "lcp",
    "public senat": "lcp",
    "lcp": "lcp",
    "cine+ ocs": "cine+ ocs",
    "cine+ frisson": "cine+ frisson",
    "cine+ emotion": "cine+ emotion",
    "cine+ family": "cine+ family",
    "cine+ festival": "cine+ festival",
    "cine+ classic": "cine+ classic",
    "ocs": "ocs",
    "ocs max": "ocs",
    "paris premiere": "paris premiere",
    "teva": "teva",
    "tf1 series films": "tf1 series films",
    "rmc decouverte": "rmc decouverte",
    "rmc story": "rmc story",
    "bein sports 1": "bein sports 1",
    "bein sports 2": "bein sports 2",
    "bein sports 3": "bein sports 3",
    "eurosport 1": "eurosport 1",
    "eurosport 2": "eurosport 2",
}

_verrou_fichier = threading.Lock()
_cache_mem: dict[str, Any] = {
    "mtime": None,
    "donnees": {},
    "index": None,
}


def extraire_freebox_id(uuid_ou_id: Any) -> int:
    """Extrait l'identifiant numérique Freebox depuis 'uuid-webtv-NNN' ou un entier."""
    if isinstance(uuid_ou_id, int):
        return max(0, uuid_ou_id)
    s = str(uuid_ou_id or "").strip()
    if not s:
        return 0
    if s.isdigit():
        return int(s)
    m = _RE_FREEBOX_UUID.search(s)
    return int(m.group(1)) if m else 0


def normaliser_nom_chaine(nom: str) -> str:
    """Normalise un nom de chaîne TV pour faire correspondre XMLTV, Freebox OS, OQEE et Canal+."""
    s = str(nom or "").strip()
    if not s:
        return ""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    s = re.sub(r"\(s\)", "s", s)
    # Normaliser les noms avec '+' accolé (ex. CANAL+SPORT360 -> canal+ sport360)
    s = re.sub(r"([a-z0-9])\+", r"\1+ ", s)
    s = re.sub(r"\+([a-z0-9])", r"+ \1", s)
    s = re.sub(r"[^a-z0-9+]+", " ", s).strip()
    s = _RE_SUFFIXE_QUALITE.sub("", s)
    s = re.sub(r"\s+", " ", s).strip()
    if not s:
        return ""
    if s in _ALIAS_CHAINES:
        return _ALIAS_CHAINES[s]
    sans_espace_plus = s.replace("+ ", "+")
    if sans_espace_plus in _ALIAS_CHAINES:
        return _ALIAS_CHAINES[sans_espace_plus]
    # Gérer les suffixes numériques collés de type canal+sport360 -> canal+ sport 360
    s_sep = re.sub(r"([a-z])(\d)", r"\1 \2", s)
    s_sep = re.sub(r"\s+", " ", s_sep).strip()
    return _ALIAS_CHAINES.get(s_sep, s)


def _nettoyer_logo_oqee(url: str) -> str:
    u = str(url or "").strip()
    return u.replace("w%d", "w128") if u else ""


def _nettoyer_logo_canal(url: str) -> str:
    u = str(url or "").strip()
    if not u:
        return ""
    return u.replace("{resolutionXY}", "128x128").replace("{imageQualityPercentage}", "85")


def _http_devtools_json(port: int, chemin: str, timeout: float = 3.0) -> Any:
    req = urllib.request.Request(f"http://127.0.0.1:{int(port)}{chemin}")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


class _SessionCibleCachee:
    """Session DevTools synchrone sur une cible 100 % invisible (hidden=True)."""

    def __init__(self, port: int = 9222, url: str = "about:blank", timeout: float = 20.0):
        self.port = int(port)
        self.url = url
        self.timeout = timeout
        self.ws = None
        self.tid: str | None = None
        self.session_id: str | None = None
        self._seq = 0
        self._events: list[dict] = []

    def __enter__(self) -> "_SessionCibleCachee":
        if ws_connect is None:
            raise RuntimeError("Module websockets indisponible dans l'environnement Python.")
        ver = _http_devtools_json(self.port, "/json/version", timeout=2.5)
        ws_url = ver.get("webSocketDebuggerUrl")
        if not ws_url:
            raise RuntimeError(f"Navigateur CDP introuvable sur le port {self.port}")
        opts = dict(max_size=None, open_timeout=self.timeout, close_timeout=2)
        try:
            self.ws = ws_connect(ws_url, proxy=None, **opts)
        except TypeError:
            self.ws = ws_connect(ws_url, **opts)

        try:
            rep = self.appeler("Target.createTarget", {"url": self.url, "hidden": True}, session_id="")
        except Exception:
            rep = self.appeler("Target.createTarget", {"url": self.url, "background": True}, session_id="")
        self.tid = (rep or {}).get("targetId")
        if not self.tid:
            raise RuntimeError("Impossible de créer une cible CDP invisible")

        att = self.appeler("Target.attachToTarget", {"targetId": self.tid, "flatten": True}, session_id="")
        self.session_id = (att or {}).get("sessionId")
        if not self.session_id:
            raise RuntimeError("Impossible de s'attacher à la cible CDP invisible")
        return self

    def appeler(self, methode: str, params: dict | None = None, timeout: float = 15.0, session_id: str | None = None) -> dict:
        self._seq += 1
        mid = self._seq
        paquet: dict[str, Any] = {"id": mid, "method": methode, "params": params or {}}
        sid = self.session_id if session_id is None else session_id
        if sid:
            paquet["sessionId"] = sid
        self.ws.send(json.dumps(paquet))
        fin = time.monotonic() + max(0.5, timeout)
        while time.monotonic() < fin:
            reste = max(0.05, fin - time.monotonic())
            try:
                brut = self.ws.recv(timeout=reste)
            except TimeoutError:
                continue
            msg = json.loads(brut)
            if msg.get("id") == mid:
                if "error" in msg:
                    err = msg["error"].get("message") or str(msg["error"])
                    raise RuntimeError(f"Erreur CDP {methode}: {err}")
                return msg.get("result") or {}
            if "method" in msg:
                self._events.append(msg)
        raise TimeoutError(f"Délai dépassé sur CDP {methode}")

    def prochain_evenement(self, timeout: float = 0.35) -> dict | None:
        for idx, ev in enumerate(self._events):
            if ev.get("sessionId") == self.session_id:
                return self._events.pop(idx)
        fin = time.monotonic() + max(0.05, timeout)
        while time.monotonic() < fin:
            reste = max(0.05, fin - time.monotonic())
            try:
                msg = json.loads(self.ws.recv(timeout=reste))
            except TimeoutError:
                return None
            if "method" in msg:
                if msg.get("sessionId") == self.session_id:
                    return msg
                self._events.append(msg)
        return None

    def evaluer(self, expression: str, timeout: float = 12.0) -> Any:
        res = self.appeler(
            "Runtime.evaluate",
            {"expression": expression, "returnByValue": True, "awaitPromise": True},
            timeout=timeout,
        )
        if res.get("exceptionDetails"):
            raise RuntimeError("Erreur JavaScript lors du contrôle silencieux")
        return (res.get("result") or {}).get("value")

    def fermer(self) -> None:
        if self.ws and self.tid:
            try:
                self.appeler("Target.closeTarget", {"targetId": self.tid}, timeout=4.0, session_id="")
            except Exception:
                pass
        if self.ws:
            try:
                self.ws.close()
            except Exception:
                pass
        self.ws = None
        self.tid = None
        self.session_id = None

    def __exit__(self, *args) -> None:
        self.fermer()


_JS_EXTRACTION_DROITS_OQEE = r"""(() => {
    const rawTok = localStorage.getItem('TV_RIGHTS_TOKEN');
    const rawSp = localStorage.getItem('SERVICE_PLAN');
    if (!rawTok || !rawSp) return { pret: false };

    let parsedTok = {}, parsedSp = {};
    try { parsedTok = JSON.parse(rawTok) || {}; } catch (_) { return { pret: false }; }
    try { parsedSp = JSON.parse(rawSp) || {}; } catch (_) { return { pret: false }; }

    const jwt = (parsedTok.data && parsedTok.data.token) || '';
    const sp = parsedSp.data || {};
    const chs = sp.channels || {};
    const cl = Array.isArray(sp.channel_list) ? sp.channel_list : [];
    const packs = sp.packs || {};
    if (!jwt || !Object.keys(chs).length || !cl.length) return { pret: false };

    let payload = {};
    try {
        const b64 = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        payload = JSON.parse(atob(b64)) || {};
    } catch (_) {
        return { pret: false };
    }

    const rights = payload.rights || {};
    const userPacks = new Set((rights.packs || []).map(Number));
    const userChs = new Set((rights.channels || []).map(Number));
    const canalChs = (payload.canal_rights && payload.canal_rights.channels) || {};

    // IMPORTANT : TV_RIGHTS_TOKEN.rights.packs référence p.external_id dans SERVICE_PLAN.packs (pas p.id)
    const packsInclus = [];
    const packChIds = new Set();
    for (const p of Object.values(packs)) {
        if (!p || typeof p !== 'object') continue;
        const extId = Number(p.external_id);
        const packId = Number(p.id);
        const matchPack = (Number.isFinite(extId) && userPacks.has(extId))
            || (!Number.isFinite(extId) && Number.isFinite(packId) && userPacks.has(packId));
        if (matchPack) {
            if (p.name) packsInclus.push(String(p.name));
            if (Array.isArray(p.channels)) {
                for (const chId of p.channels) {
                    const nId = Number(chId);
                    if (nId > 0) packChIds.add(nId);
                }
            }
        }
    }

    const disponibles = [];
    const indisponibles = [];
    const vus = new Set();

    for (const entry of cl) {
        if (!entry || (entry.type !== 'channel' && entry.type !== 'regional_channel')) continue;
        const cid = Number(entry.channel_id || 0);
        const num = Number(entry.number || 0);
        if (!cid || vus.has(cid)) continue;
        const c = chs[String(cid)];
        if (!c || typeof c !== 'object') continue;
        vus.add(cid);

        const fbx = Number(c.freebox_id || 0);
        const cpId = Number(c.canalplus_id || 0);
        const isFromCanal = Boolean(c.from_canalplus);
        let typeAcces = '';
        let accessible = false;

        if (isFromCanal) {
            if (fbx && Object.prototype.hasOwnProperty.call(canalChs, String(fbx))) {
                accessible = true;
                typeAcces = 'canal_inclus';
            } else {
                typeAcces = 'hors_abonnement';
            }
        } else if (c.free_access !== false) {
            accessible = true;
            typeAcces = 'gratuit';
        } else if (packChIds.has(cid) || (fbx && packChIds.has(fbx))) {
            accessible = true;
            typeAcces = 'pack';
        } else if (userChs.has(cid) || (fbx && userChs.has(fbx))) {
            accessible = true;
            typeAcces = 'option';
        } else {
            typeAcces = 'hors_abonnement';
        }

        const item = {
            num: num,
            oqee_id: cid,
            freebox_id: fbx,
            canalplus_id: cpId,
            nom: String(c.name || '').trim(),
            logo: String(c.icon_dark || c.icon_light || ''),
            type_acces: typeAcces
        };
        if (accessible) disponibles.push(item);
        else indisponibles.push(item);
    }

    disponibles.sort((a, b) => (a.num || 99999) - (b.num || 99999));
    indisponibles.sort((a, b) => (a.num || 99999) - (b.num || 99999));

    return {
        pret: true,
        packs_inclus: packsInclus,
        disponibles,
        indisponibles
    };
})()"""


def verifier_droits_freetv(port: int = 9222) -> dict[str, Any]:
    """Vérifie silencieusement les chaînes incluses sur tv.free.fr (OQEE) sans ouvrir d'onglet visible."""
    try:
        with _SessionCibleCachee(port=port, url="https://tv.free.fr/home/channels", timeout=20.0) as s:
            s.appeler("Page.enable", {}, timeout=5.0)
            fin = time.monotonic() + 8.0
            donnees = None
            while time.monotonic() < fin:
                try:
                    res = s.evaluer(_JS_EXTRACTION_DROITS_OQEE, timeout=8.0)
                except Exception:
                    res = None
                if isinstance(res, dict) and res.get("pret"):
                    donnees = res
                    break
                time.sleep(0.5)

            if not donnees:
                return {"ok": False, "connecte": False, "erreur": "TV_RIGHTS_TOKEN ou SERVICE_PLAN indisponible"}

            dispo = []
            for ch in donnees.get("disponibles") or []:
                nom = str(ch.get("nom") or "").strip()
                if not nom:
                    continue
                dispo.append({
                    "num": int(ch.get("num") or 0),
                    "oqee_id": int(ch.get("oqee_id") or 0),
                    "freebox_id": int(ch.get("freebox_id") or 0),
                    "canalplus_id": int(ch.get("canalplus_id") or 0),
                    "nom": nom,
                    "nom_norm": normaliser_nom_chaine(nom),
                    "logo": _nettoyer_logo_oqee(ch.get("logo") or ""),
                    "type_acces": str(ch.get("type_acces") or "gratuit"),
                })

            indispo = []
            for ch in donnees.get("indisponibles") or []:
                nom = str(ch.get("nom") or "").strip()
                if not nom:
                    continue
                indispo.append({
                    "num": int(ch.get("num") or 0),
                    "oqee_id": int(ch.get("oqee_id") or 0),
                    "freebox_id": int(ch.get("freebox_id") or 0),
                    "canalplus_id": int(ch.get("canalplus_id") or 0),
                    "nom": nom,
                    "nom_norm": normaliser_nom_chaine(nom),
                    "type_acces": "hors_abonnement",
                })

            if not dispo:
                return {"ok": False, "connecte": False, "erreur": "Aucune chaîne Free TV accessible détectée"}

            return {
                "ok": True,
                "connecte": True,
                "packs_inclus": donnees.get("packs_inclus") or [],
                "nb_disponibles": len(dispo),
                "nb_indisponibles": len(indispo),
                "disponibles": dispo,
                "indisponibles": indispo,
            }
    except Exception as ex:
        return {"ok": False, "connecte": False, "erreur": str(ex)[:160]}


def _parser_initlivetv_canal(data: dict) -> tuple[list[dict], list[dict]]:
    out = ((data or {}).get("ServiceResponse") or {}).get("OutData") or {}
    groups = ((out.get("PDS") or {}).get("ChannelsGroups") or {}).get("ChannelsGroup") or []
    dispo_par_id: dict[int, dict] = {}
    indispo_par_id: dict[int, dict] = {}

    for grp in groups:
        gtype = str(grp.get("GroupType") or "")
        if gtype not in ("1", "2"):
            continue
        for ch in grp.get("Channels") or []:
            if not isinstance(ch, dict):
                continue
            nom = str(ch.get("Name") or "").strip()
            if not nom or _RE_FLUX_TECHNIQUES_CANAL.search(nom):
                continue
            try:
                cid = int(ch.get("EpgId") or 0)
            except Exception:
                cid = 0
            try:
                num = int(ch.get("NumZap") or ch.get("Nb") or 0)
            except Exception:
                num = 0
            if not cid:
                continue
            entree = {
                "num": num,
                "canal_id": cid,
                "nom": nom,
                "nom_norm": normaliser_nom_chaine(nom),
                "logo": _nettoyer_logo_canal(ch.get("LogoUrl") or ""),
            }
            if gtype == "1":
                dispo_par_id.setdefault(cid, entree)
            else:
                indispo_par_id.setdefault(cid, {
                    "num": num,
                    "canal_id": cid,
                    "nom": nom,
                    "nom_norm": normaliser_nom_chaine(nom),
                })

    dispo = sorted(dispo_par_id.values(), key=lambda x: (x["num"] or 99999, x["nom"]))
    indispo = [v for k, v in sorted(indispo_par_id.items(), key=lambda kv: (kv[1]["num"] or 99999, kv[1]["nom"])) if k not in dispo_par_id]
    return dispo, indispo


def _parser_page114075_canal(data: dict) -> tuple[list[dict], list[dict]]:
    dispo = []
    indispo = []
    vus_dispo: set[int] = set()
    for idx, ch in enumerate(data.get("channels") or [], start=1):
        if not isinstance(ch, dict):
            continue
        nom = str(ch.get("Name") or ch.get("title") or "").strip()
        cid = int(ch.get("epgID") or 0)
        if not nom or not cid or cid in vus_dispo or _RE_FLUX_TECHNIQUES_CANAL.search(nom):
            continue
        vus_dispo.add(cid)
        dispo.append({
            "num": idx,
            "canal_id": cid,
            "nom": nom,
            "nom_norm": normaliser_nom_chaine(nom),
            "logo": _nettoyer_logo_canal(ch.get("URLLogoChannel") or ""),
        })

    vus_ind: set[int] = set()
    for ch in data.get("discoverChannels") or []:
        if not isinstance(ch, dict):
            continue
        nom = str(ch.get("Name") or ch.get("title") or "").strip()
        cid = int(ch.get("epgID") or 0)
        if not nom or not cid or cid in vus_dispo or cid in vus_ind or _RE_FLUX_TECHNIQUES_CANAL.search(nom):
            continue
        vus_ind.add(cid)
        indispo.append({
            "num": 0,
            "canal_id": cid,
            "nom": nom,
            "nom_norm": normaliser_nom_chaine(nom),
        })
    return dispo, indispo


def verifier_droits_canalplus(port: int = 9222) -> dict[str, Any]:
    """Vérifie silencieusement les chaînes incluses sur canalplus.com/live/ sans ouvrir d'onglet visible."""
    try:
        with _SessionCibleCachee(port=port, url="about:blank", timeout=25.0) as s:
            s.appeler("Page.enable", {}, timeout=5.0)
            s.appeler("Network.enable", {"maxTotalBufferSize": 50_000_000, "maxResourceBufferSize": 20_000_000}, timeout=5.0)
            s.appeler("Page.navigate", {"url": "https://www.canalplus.com/live/"}, timeout=12.0)

            suivi: dict[str, dict[str, Any]] = {}
            fin = time.monotonic() + 10.5
            fin_apres_init: float | None = None
            data_init: dict | None = None
            data_page: dict | None = None

            while time.monotonic() < fin:
                if fin_apres_init and time.monotonic() >= fin_apres_init:
                    break
                ev = s.prochain_evenement(timeout=0.35)
                if not ev:
                    continue
                meth = ev.get("method")
                params = ev.get("params") or {}
                rid = params.get("requestId")

                if meth == "Network.responseReceived" and rid:
                    resp = params.get("response") or {}
                    u = resp.get("url") or ""
                    status = int(resp.get("status") or 0)
                    # Ignorer les réponses pré-vol OPTIONS ou les erreurs HTTP
                    if status == 200 and ("InitLiveTV" in u or "114075.json" in u):
                        suivi[rid] = {"url": u, "kind": "init" if "InitLiveTV" in u else "page"}
                elif meth == "Network.loadingFinished" and rid and rid in suivi:
                    meta = suivi.pop(rid)
                    try:
                        body_rep = s.appeler("Network.getResponseBody", {"requestId": rid}, timeout=6.0)
                        body = (body_rep or {}).get("body") or ""
                        if not body.strip():
                            continue
                        parsed = json.loads(body)
                        if meta["kind"] == "init" and (parsed.get("ServiceResponse") or {}).get("OutData"):
                            data_init = parsed
                            if fin_apres_init is None:
                                fin_apres_init = time.monotonic() + 0.6
                        elif meta["kind"] == "page" and ("channels" in parsed or "discoverChannels" in parsed):
                            data_page = parsed
                    except Exception:
                        continue

            dispo: list[dict] = []
            indispo: list[dict] = []
            source_api = ""

            if data_init:
                dispo, indispo = _parser_initlivetv_canal(data_init)
                if dispo:
                    source_api = "InitLiveTV"

            if not dispo and data_page:
                dispo, indispo = _parser_page114075_canal(data_page)
                if dispo:
                    source_api = "page114075"

            if not dispo:
                return {"ok": False, "connecte": False, "erreur": "Flux InitLiveTV / 114075.json Canal+ non reçu (session expirée ?)"}

            return {
                "ok": True,
                "connecte": True,
                "source_api": source_api,
                "nb_disponibles": len(dispo),
                "nb_indisponibles": len(indispo),
                "disponibles": dispo,
                "indisponibles": indispo,
            }
    except Exception as ex:
        return {"ok": False, "connecte": False, "erreur": str(ex)[:160]}


def charger_cache_droits() -> dict[str, Any]:
    """Lit le fichier config/droits_chaines_tv.json avec cache mémoire basé sur mtime."""
    try:
        st = FICHIER_DROITS_TV.stat()
        mtime = st.st_mtime
    except OSError:
        return {}

    if _cache_mem["mtime"] == mtime and isinstance(_cache_mem["donnees"], dict):
        return _cache_mem["donnees"]

    try:
        data = json.loads(FICHIER_DROITS_TV.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            return {}
        _cache_mem["mtime"] = mtime
        _cache_mem["donnees"] = data
        _cache_mem["index"] = _construire_index_droits(data)
        return data
    except Exception:
        return {}


def _construire_index_droits(cache: dict[str, Any]) -> dict[str, Any]:
    ftv = cache.get("freetv") or {}
    can = cache.get("canalplus") or {}
    ftv_ok = bool(ftv.get("ok") and (ftv.get("disponibles") or []))
    can_ok = bool(can.get("ok") and (can.get("disponibles") or []))

    ftv_fbx: set[int] = set()
    ftv_oqee: set[int] = set()
    ftv_noms: set[str] = set()
    ftv_ind_fbx: set[int] = set()
    ftv_ind_noms: set[str] = set()

    if ftv_ok:
        for ch in ftv.get("disponibles") or []:
            if ch.get("freebox_id"):
                ftv_fbx.add(int(ch["freebox_id"]))
            if ch.get("oqee_id"):
                ftv_oqee.add(int(ch["oqee_id"]))
            nn = ch.get("nom_norm") or normaliser_nom_chaine(ch.get("nom") or "")
            if nn:
                ftv_noms.add(nn)
        for ch in ftv.get("indisponibles") or []:
            if ch.get("freebox_id"):
                ftv_ind_fbx.add(int(ch["freebox_id"]))
            nn = ch.get("nom_norm") or normaliser_nom_chaine(ch.get("nom") or "")
            if nn:
                ftv_ind_noms.add(nn)

    can_ids: set[int] = set()
    can_noms: set[str] = set()
    can_ind_ids: set[int] = set()
    can_ind_noms: set[str] = set()

    if can_ok:
        for ch in can.get("disponibles") or []:
            if ch.get("canal_id"):
                can_ids.add(int(ch["canal_id"]))
            nn = ch.get("nom_norm") or normaliser_nom_chaine(ch.get("nom") or "")
            if nn:
                can_noms.add(nn)
        for ch in can.get("indisponibles") or []:
            if ch.get("canal_id"):
                can_ind_ids.add(int(ch["canal_id"]))
            nn = ch.get("nom_norm") or normaliser_nom_chaine(ch.get("nom") or "")
            if nn:
                can_ind_noms.add(nn)

    return {
        "ftv_ok": ftv_ok,
        "can_ok": can_ok,
        "ftv_fbx": ftv_fbx,
        "ftv_oqee": ftv_oqee,
        "ftv_noms": ftv_noms,
        "ftv_ind_fbx": ftv_ind_fbx,
        "ftv_ind_noms": ftv_ind_noms,
        "can_ids": can_ids,
        "can_noms": can_noms,
        "can_ind_ids": can_ind_ids,
        "can_ind_noms": can_ind_noms,
    }


def _obtenir_index(cache: dict[str, Any] | None = None) -> dict[str, Any]:
    if cache is not None:
        return _construire_index_droits(cache)
    donnees = charger_cache_droits()
    if _cache_mem["index"] is not None and donnees is _cache_mem["donnees"]:
        return _cache_mem["index"]
    return _construire_index_droits(donnees)


def evaluer_acces_chaine(
    nom: str = "",
    freebox_id: int = 0,
    oqee_id: int = 0,
    canal_id: int = 0,
    num: int = 0,
    cache: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Détermine si une chaîne est incluse sur Free TV, Canal+ ou les deux."""
    idx = _obtenir_index(cache)
    ftv_ok = idx["ftv_ok"]
    can_ok = idx["can_ok"]
    if not ftv_ok and not can_ok:
        return {
            "filtre_actif": False,
            "dispo_freetv": True,
            "dispo_canal": True,
            "accessible": True,
            "source_recommandee": "freetv",
        }

    nn = normaliser_nom_chaine(nom)
    fbx_i = int(freebox_id or 0)
    oq_i = int(oqee_id or 0)
    ca_i = int(canal_id or 0)

    if ftv_ok:
        dispo_ftv = (
            (fbx_i > 0 and fbx_i in idx["ftv_fbx"])
            or (oq_i > 0 and oq_i in idx["ftv_oqee"])
            or (bool(nn) and nn in idx["ftv_noms"])
        )
    else:
        dispo_ftv = False

    if can_ok:
        dispo_can = (ca_i > 0 and ca_i in idx["can_ids"]) or (bool(nn) and nn in idx["can_noms"])
    else:
        dispo_can = False

    if ftv_ok and can_ok:
        accessible = bool(dispo_ftv or dispo_can)
    elif ftv_ok:
        accessible = bool(dispo_ftv)
        # Laisser Canal+ inchangé visuellement si seule la vérification Free TV a réussi
        dispo_can = True
    else:
        accessible = bool(dispo_can)
        dispo_ftv = True

    if dispo_can and not dispo_ftv:
        src_rec = "canalplus"
    elif dispo_ftv and not dispo_can:
        src_rec = "freetv"
    elif nn.startswith("canal+") and dispo_can:
        src_rec = "canalplus"
    else:
        src_rec = "freetv"

    return {
        "filtre_actif": True,
        "dispo_freetv": bool(dispo_ftv),
        "dispo_canal": bool(dispo_can),
        "accessible": bool(accessible),
        "source_recommandee": src_rec,
    }


def resumer_droits(cache: dict[str, Any] | None = None) -> dict[str, Any]:
    """Retourne un résumé compact de l'état de vérification des chaînes d'abonnement."""
    c = cache if cache is not None else charger_cache_droits()
    ftv = c.get("freetv") or {}
    can = c.get("canalplus") or {}
    horo = float(c.get("horodatage") or 0.0)
    age_h = round(max(0.0, time.time() - horo) / 3600.0, 2) if horo > 0 else 9999.0
    ftv_ok = bool(ftv.get("ok") and (ftv.get("disponibles") or []))
    can_ok = bool(can.get("ok") and (can.get("disponibles") or []))
    return {
        "ok": bool(ftv_ok or can_ok),
        "date": c.get("date") or "",
        "horodatage": horo,
        "age_heures": age_h,
        "freetv_ok": ftv_ok,
        "freetv_nb": int(ftv.get("nb_disponibles") or len(ftv.get("disponibles") or [])),
        "freetv_masquees": int(ftv.get("nb_indisponibles") or len(ftv.get("indisponibles") or [])),
        "packs_free": list(ftv.get("packs_inclus") or []),
        "canal_ok": can_ok,
        "canal_nb": int(can.get("nb_disponibles") or len(can.get("disponibles") or [])),
        "canal_masquees": int(can.get("nb_indisponibles") or len(can.get("indisponibles") or [])),
    }


def verifier_tous_droits(port: int = 9222, source: str = "both", forcer: bool = False) -> dict[str, Any]:
    """Vérifie les chaînes disponibles sur Free TV et/ou Canal+, puis met à jour config/droits_chaines_tv.json."""
    src = (source or "both").strip().lower()
    existant = charger_cache_droits()
    if not forcer and existant:
        res_ex = resumer_droits(existant)
        if res_ex["ok"] and res_ex["age_heures"] < 12.0:
            return {"ok": True, "source": "cache", "droits": res_ex}

    with _verrou_fichier:
        nouveau: dict[str, Any] = {
            "version": 1,
            "horodatage": float(existant.get("horodatage") or 0.0),
            "date": existant.get("date") or "",
            "freetv": dict(existant.get("freetv") or {"ok": False}),
            "canalplus": dict(existant.get("canalplus") or {"ok": False}),
        }

        rep_ftv: dict[str, Any] | None = None
        rep_can: dict[str, Any] | None = None

        if src in ("both", "tous", "freetv", "free", "oqee"):
            rep_ftv = verifier_droits_freetv(port=port)
            if rep_ftv.get("ok") and (rep_ftv.get("disponibles") or []):
                nouveau["freetv"] = rep_ftv

        if src in ("both", "tous", "canalplus", "canal"):
            rep_can = verifier_droits_canalplus(port=port)
            if rep_can.get("ok") and (rep_can.get("disponibles") or []):
                nouveau["canalplus"] = rep_can

        au_moins_un_ok = bool(
            (rep_ftv and rep_ftv.get("ok"))
            or (rep_can and rep_can.get("ok"))
            or (nouveau["freetv"].get("ok") or nouveau["canalplus"].get("ok"))
        )
        if (rep_ftv and rep_ftv.get("ok")) or (rep_can and rep_can.get("ok")):
            nouveau["horodatage"] = time.time()
            nouveau["date"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            FICHIER_DROITS_TV.parent.mkdir(parents=True, exist_ok=True)
            tmp = FICHIER_DROITS_TV.with_suffix(".tmp")
            tmp.write_text(json.dumps(nouveau, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            os.replace(tmp, FICHIER_DROITS_TV)
            _cache_mem["mtime"] = None
            _cache_mem["index"] = None

        resume = resumer_droits(nouveau)
        return {
            "ok": au_moins_un_ok,
            "source": "cdp",
            "droits": resume,
            "freetv_check": {
                "ok": bool(rep_ftv and rep_ftv.get("ok")),
                "erreur": (rep_ftv or {}).get("erreur", ""),
            } if rep_ftv is not None else None,
            "canalplus_check": {
                "ok": bool(rep_can and rep_can.get("ok")),
                "erreur": (rep_can or {}).get("erreur", ""),
            } if rep_can is not None else None,
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="Vérification silencieuse des chaînes TV abonnées (Free TV & Canal+)")
    parser.add_argument("--port", type=int, default=9222, help="Port DevTools Chromium (défaut: 9222)")
    parser.add_argument("--source", choices=("both", "freetv", "canalplus"), default="both", help="Source à vérifier")
    parser.add_argument("--forcer", action="store_true", help="Forcer la revérification même si le cache est récent")
    args = parser.parse_args()

    res = verifier_tous_droits(port=args.port, source=args.source, forcer=args.forcer or True)
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0 if res.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
