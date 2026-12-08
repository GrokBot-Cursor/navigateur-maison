"""Lecture vocale des livres et magazines (PDF, epub) sur un Google Mini, via Chromecast.

Module du Navigateur maison, branché sur pilote.py (port 9223). Il ne code aucun secret.

Principe, sans ouvrir de port sur le réseau (le pare-feu Windows bloque Python en entrée) :
  1. un Edge dédié et caché (profil cache\\cast-audio-edge, port DevTools 9238) lit l'audio ;
  2. le pilote envoie l'onglet de cet Edge vers le Mini (Cast.startTabMirroring), comme le Chromecast
     de Direct TV, mais dans un Edge séparé : la TV et le Mini ne se gênent pas ;
  3. le pilote fabrique la voix avec la même route que le lecteur (/voix/xai/lire, voix gratuite),
     paragraphe par paragraphe, avec préchargement du suivant. Aucun appel Gemini.

Le Mini est reconnu par son UUID Cast (jamais par son nom), grâce à config\\cast-appareils.json
(fichier perso, exclu du build).

Une seule lecture Mini à la fois. La lecture tourne dans un fil du pilote : elle continue même si
l'utilisateur change de livre ou d'onglet sur le PC.
"""
from __future__ import annotations

import base64
import json
import re
import subprocess
import threading
import time
import urllib.request
from concurrent.futures import Future, ThreadPoolExecutor
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

PORT_CDP_AUDIO = 9238
NOM_PROFIL = "cast-audio-edge"

_C: Dict[str, Any] = {
    "racine": None, "SessionCDP": None, "evaluer": None, "texte_chapitre": None,
    "generer_audio": None, "log": None, "pids_profil": None, "no_window": 0,
}
_verrou = threading.RLock()
_courante: Optional["_Lecture"] = None
_derniere_fin: Dict[str, Any] = {}


def configurer(racine: Path, session_cdp, evaluer: Callable, texte_chapitre: Callable,
               generer_audio: Callable, journal, pids_profil: Callable, no_window: int = 0) -> None:
    _C.update(racine=Path(racine), SessionCDP=session_cdp, evaluer=evaluer, texte_chapitre=texte_chapitre,
              generer_audio=generer_audio, log=journal, pids_profil=pids_profil, no_window=no_window)


def _log(niveau: str, msg: str, *a) -> None:
    lg = _C.get("log")
    if lg:
        getattr(lg, niveau)("Cast Mini : " + msg, *a)


# ----------------------------------------------------------------------------- appareils (config perso)
def _norm_uuid(u: str) -> str:
    return re.sub(r"[^0-9a-f]", "", str(u or "").lower())


def _cle_sink(sid: str, nom: str = "") -> str:
    """Identifiant stable d'un appareil Cast : UUID 32 hex si présent, sinon 'nom:<nom>'."""
    brut = str(sid or "").strip()
    if brut.startswith("nom:"):
        return brut.lower()
    u = _norm_uuid(brut.split(":", 1)[-1] if ":" in brut else brut)
    if len(u) == 32:
        return u
    n = str(nom or "").strip().lower()
    return ("nom:" + n) if n else ""


def appareils_config() -> List[dict]:
    """Appareils Chromecast audio autorisés pour la lecture des livres (config\\cast-appareils.json)."""
    f = Path(_C["racine"]) / "config" / "cast-appareils.json"
    try:
        brut = json.loads(f.read_text(encoding="utf-8-sig"))
    except Exception:  # noqa: BLE001
        brut = {}
    res = []
    for a in (brut.get("appareils") or []):
        u = _norm_uuid(a.get("uuid"))
        if len(u) == 32 and a.get("audio", True):
            res.append({"uuid": u, "nom_affiche": str(a.get("nom_affiche") or "Google Mini"), "ip": str(a.get("ip") or "")})
    return res


def _castv2_varint(n: int) -> bytes:
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def _castv2_message(ns: str, payload: dict) -> bytes:
    import struct

    def _fstr(fnum: int, s: str) -> bytes:
        b = s.encode("utf-8")
        return bytes([(fnum << 3) | 2]) + _castv2_varint(len(b)) + b

    body = (
        b"\x08\x00"
        + _fstr(2, "sender-0")
        + _fstr(3, "receiver-0")
        + _fstr(4, ns)
        + b"\x28\x00"
        + _fstr(6, json.dumps(payload, separators=(",", ":")))
    )
    return struct.pack(">I", len(body)) + body


def _castv2_echanger(ip: str, payload: dict, timeout: float = 3.0) -> dict:
    """Envoie une commande CastV2 (GET_STATUS / SET_VOLUME) sur le port 8009 TLS du Google Mini."""
    import socket
    import ssl
    import struct

    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection((ip, 8009), timeout=timeout) as sock:
        with ctx.wrap_socket(sock) as ss:
            ss.settimeout(timeout)
            ss.sendall(_castv2_message("urn:x-cast:com.google.cast.tp.connection", {"type": "CONNECT"}))
            ss.sendall(_castv2_message("urn:x-cast:com.google.cast.receiver", payload))
            for _ in range(4):
                hdr = ss.recv(4)
                if len(hdr) < 4:
                    break
                ln = struct.unpack(">I", hdr)[0]
                if ln <= 0 or ln > 65536:
                    break
                data = bytearray()
                while len(data) < ln:
                    chunk = ss.recv(ln - len(data))
                    if not chunk:
                        break
                    data.extend(chunk)
                txt = data.decode("utf-8", errors="ignore")
                idx = txt.find('{"requestId"')
                if idx < 0:
                    idx = txt.find('{"status"')
                if idx >= 0:
                    try:
                        return json.loads(txt[idx:])
                    except Exception:
                        pass
    return {}


def _ip_appareil(uuid: str = "") -> str:
    apps = appareils_config()
    u = _norm_uuid(uuid)
    if u:
        for a in apps:
            if a["uuid"] == u and a.get("ip"):
                return a["ip"]
    for a in apps:
        if a.get("ip"):
            return a["ip"]
    return ""


def volume_lire(uuid: str = "") -> dict:
    """Lit le volume matériel réel du Google Mini (0..100 %)."""
    ip = _ip_appareil(uuid)
    if not ip:
        return {"ok": False, "erreur": "Adresse IP du Google Mini absente dans cast-appareils.json"}
    try:
        rep = _castv2_echanger(ip, {"type": "GET_STATUS", "requestId": 1})
        vol = ((rep.get("status") or {}).get("volume") or {})
        niv = round(float(vol.get("level", 0.5)) * 100)
        return {"ok": True, "volume": max(0, min(100, niv)), "muet": bool(vol.get("muted", False))}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "erreur": str(e)[:160]}


def volume_regler(uuid: str = "", volume: Optional[int] = None, muet: Optional[bool] = None) -> dict:
    """Règle le volume matériel réel du Google Mini (0..100 % et/ou muet) sur le port 8009."""
    ip = _ip_appareil(uuid)
    if not ip:
        return {"ok": False, "erreur": "Adresse IP du Google Mini absente dans cast-appareils.json"}
    corps_vol: dict = {}
    if volume is not None:
        v = max(0, min(100, int(volume)))
        corps_vol["level"] = round(v / 100.0, 2)
        if muet is None and v > 0:
            corps_vol["muted"] = False
    if muet is not None:
        corps_vol["muted"] = bool(muet)
    if not corps_vol:
        return volume_lire(uuid)
    try:
        rep = _castv2_echanger(ip, {"type": "SET_VOLUME", "volume": corps_vol, "requestId": 2})
        vol = ((rep.get("status") or {}).get("volume") or {})
        niv = round(float(vol.get("level", corps_vol.get("level", 0.5))) * 100)
        return {"ok": True, "volume": max(0, min(100, niv)), "muet": bool(vol.get("muted", corps_vol.get("muted", False)))}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "erreur": str(e)[:160]}


def enrichir_sinks(sinks: List[dict]) -> List[dict]:
    """Ajoute uuid, nom_affiche et audio aux appareils vus par Edge (correspondance par UUID Cast, jamais par nom)."""
    connus = {a["uuid"]: a for a in appareils_config()}
    sortie = []
    for s in sinks or []:
        d = dict(s)
        u = _norm_uuid(str(d.get("id") or "").split(":", 1)[-1])
        d["uuid"] = u
        if u in connus:
            d["nom_affiche"] = connus[u]["nom_affiche"]
            d["audio"] = True
        sortie.append(d)
    return sortie


# ----------------------------------------------------------------------------- texte du livre
_RE_NUM = re.compile(r"^(\d{1,3}|[IVXLCM]{1,8})([.)]\s*)?$", re.I)
_RE_TITRE = re.compile(r"^(chapitre|chapter|partie|part|libro|capitulo|capitolo|book|tome|section|sec\.?)\s+"
                       r"([0-9]{1,3}|[IVXLCM]{1,8}|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|one|two|three|four|five|seven|eight|nine|ten)\b[\s.:)\-–]*$", re.I)


def _titre_generique(t: str) -> bool:
    t = (t or "").strip()
    if not t or len(t) > 80:
        return False
    return bool(_RE_NUM.match(t) or _RE_TITRE.match(t))


def _decouper(texte: str, maxi: int = 700) -> List[str]:
    if len(texte) <= maxi:
        return [texte]
    res, reste = [], texte
    while len(reste) > maxi:
        coupe = reste.rfind(". ", 0, maxi)
        if coupe < maxi / 2:
            coupe = reste.rfind(" ", 0, maxi)
        if coupe < 1:
            coupe = maxi
        res.append(reste[:coupe + 1])
        reste = reste[coupe + 1:]
    if reste.strip():
        res.append(reste)
    return res


def _segments(texte: str) -> List[str]:
    segs: List[str] = []
    for p in re.split(r"\n\s*\n", texte or ""):
        p = p.strip()
        if not p or _titre_generique(p):
            continue
        segs.extend(x for x in _decouper(p) if x.strip())
    return segs


# ----------------------------------------------------------------------------- Edge dédié (audio)
def _chemin_edge() -> str:
    import os
    for c in (Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
              Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
              Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "Edge" / "Application" / "msedge.exe"):
        if c.is_file():
            return str(c)
    return ""


def _page_cdp() -> str:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{PORT_CDP_AUDIO}/json/list", timeout=1.2) as r:
            cibles = json.loads(r.read().decode("utf-8", "replace"))
        page = next((c for c in cibles if c.get("type") == "page" and c.get("webSocketDebuggerUrl")), None)
        return page["webSocketDebuggerUrl"] if page else ""
    except Exception:  # noqa: BLE001
        return ""


def _pids_edge_audio() -> List[int]:
    try:
        return list(_C["pids_profil"]("msedge.exe", NOM_PROFIL))
    except Exception:  # noqa: BLE001
        return []


# ----------------------------------------------------------------------------- fenêtre invisible
# Même méthode que les fenêtres cachées du navigateur maison : SW_HIDE dès la création du processus, puis
# fenêtre masquée (ShowWindow 0), style outil sans entrée dans la barre des tâches ni Alt-Tab, hors écran.
_pid_edge_audio = [0]
_pids_connus: set = set()


def _hwnds_edge_audio() -> List[int]:
    import ctypes
    from ctypes import wintypes
    if not _pid_edge_audio[0]:  # Edge repris sans l'avoir lancé : une seule recherche des pid du profil dédié
        _pid_edge_audio[0] = -1
        _pids_connus.update(_pids_edge_audio())
    pids = set(_pids_connus)
    if _pid_edge_audio[0] > 0:
        pids.add(_pid_edge_audio[0])
    if not pids:
        return []
    u32 = ctypes.windll.user32
    res: List[int] = []
    cb_t = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

    def _cb(hwnd, _lp):
        try:
            buf = ctypes.create_unicode_buffer(128)
            u32.GetClassNameW(hwnd, buf, 128)
            if buf.value.startswith("Chrome_WidgetWin_"):
                pid = wintypes.DWORD(0)
                u32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                if int(pid.value) in pids:
                    res.append(int(hwnd))
        except Exception:  # noqa: BLE001
            pass
        return True

    u32.EnumWindows(cb_t(_cb), 0)
    return res


def _masquer_fenetres() -> int:
    import os
    if os.name != "nt":
        return 0
    import ctypes
    from ctypes import wintypes
    u32 = ctypes.windll.user32
    gwl_ex, tool, app = -20, 0x00000080, 0x00040000
    flags = 0x0004 | 0x0010 | 0x0020 | 0x0080  # NOZORDER | NOACTIVATE | FRAMECHANGED | HIDEWINDOW
    get_l = getattr(u32, "GetWindowLongPtrW", u32.GetWindowLongW)
    set_l = getattr(u32, "SetWindowLongPtrW", u32.SetWindowLongW)
    get_l.restype = ctypes.c_ssize_t
    set_l.restype = ctypes.c_ssize_t
    set_l.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_ssize_t]
    get_l.argtypes = [wintypes.HWND, ctypes.c_int]
    nb = 0
    for h in _hwnds_edge_audio():
        try:
            u32.ShowWindow(wintypes.HWND(h), 0)
            ex = get_l(wintypes.HWND(h), gwl_ex)
            nouv = (ex | tool) & ~app
            if nouv != ex:
                set_l(wintypes.HWND(h), gwl_ex, nouv)
            u32.SetWindowPos(wintypes.HWND(h), wintypes.HWND(0), -32000, -32000, 400, 300, flags)
            u32.ShowWindow(wintypes.HWND(h), 0)
            nb += 1
        except Exception:  # noqa: BLE001
            pass
    return nb


_verrou_edge = threading.Lock()


def _assurer_edge() -> str:
    with _verrou_edge:
        return _assurer_edge_sans_verrou()


def _assurer_edge_sans_verrou() -> str:
    ws = _page_cdp()
    if ws:
        return ws
    exe = _chemin_edge()
    if not exe:
        raise RuntimeError("Microsoft Edge introuvable pour la lecture sur le Mini.")
    for pid in _pids_edge_audio():  # seulement les orphelins de CE profil dédié
        try:
            subprocess.run(["taskkill", "/F", "/PID", str(pid)], capture_output=True, creationflags=_C["no_window"], timeout=3)
        except Exception:  # noqa: BLE001
            pass
    profil = Path(_C["racine"]) / "cache" / NOM_PROFIL
    profil.mkdir(parents=True, exist_ok=True)
    si = None
    if _C["no_window"] is not None:
        try:
            si = subprocess.STARTUPINFO()
            si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            si.wShowWindow = 0  # SW_HIDE dès la création du processus
        except Exception:  # noqa: BLE001
            si = None
    proc = subprocess.Popen([
        exe, f"--user-data-dir={profil}", "--remote-debugging-address=127.0.0.1",
        f"--remote-debugging-port={PORT_CDP_AUDIO}", "--remote-allow-origins=*",
        "--no-first-run", "--no-default-browser-check", "--hide-crash-restore-bubble",
        "--load-media-router-component-extension=1", "--autoplay-policy=no-user-gesture-required",
        "--window-position=-32000,-32000", "--window-size=400,300",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows", "about:blank",
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=_C["no_window"], startupinfo=si)
    _pid_edge_audio[0] = proc.pid
    _pids_connus.clear()
    fin = time.monotonic() + 25.0
    while time.monotonic() < fin:
        _masquer_fenetres()
        ws = _page_cdp()
        if ws:
            for _ in range(4):
                _masquer_fenetres()
                time.sleep(0.2)
            return ws
        time.sleep(0.15)
    raise RuntimeError("Edge (lecture Mini) n'a pas démarré à temps.")


def _fermer_edge(sc=None, sink: str = "") -> None:
    try:
        if sc is not None:
            if sink:
                try:
                    sc.appeler("Cast.stopCasting", {"sinkName": sink}, timeout=2.0)
                except Exception:  # noqa: BLE001
                    pass
            try:
                sc.appeler("Browser.close", {}, timeout=2.0)
            except Exception:  # noqa: BLE001
                pass
    finally:
        fin = time.monotonic() + 3.0
        while time.monotonic() < fin and _pids_edge_audio():
            time.sleep(0.25)
        for pid in _pids_edge_audio():
            try:
                subprocess.run(["taskkill", "/F", "/PID", str(pid)], capture_output=True, creationflags=_C["no_window"], timeout=3)
            except Exception:  # noqa: BLE001
                pass


# Lecteur audio dans la page de l'Edge dédié (JS fixe, écrit ici ; seules des données sont passées en paramètre).
_JS_DEF = """if(!window.__liora||window.__liora.v!==4){const C=new (window.AudioContext||window.webkitAudioContext)();
let q=[],fin=0,gen=0,err='',chain=Promise.resolve(),enpause=false;
function purge(){gen++;q.forEach(function(x){x.s.onended=null;try{x.s.stop();}catch(e){}try{x.s.disconnect();}catch(e){}});q=[];fin=0;}
window.__liora={v:4,
enfiler:function(b64,id){const g=gen;const bin=atob(b64),u=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);
chain=chain.then(function(){return C.decodeAudioData(u.buffer);}).then(function(buf){if(g!==gen)return;const s=C.createBufferSource();s.buffer=buf;s.connect(C.destination);
const t0=Math.max(C.currentTime+0.04,fin);s.start(t0);fin=t0+buf.duration;q.push({id:id,s:s,t0:t0,t1:fin});}).catch(function(e){err='decode '+String(e);});
return 'ok';},
purge:function(){purge();C.resume();enpause=false;return 'ok';},
pause:function(){enpause=true;C.suspend();return 'ok';},
reprendre:function(){enpause=false;C.resume();return 'ok';},
stop:function(){purge();enpause=false;C.resume();return 'ok';},
etat:function(){const now=C.currentTime;q=q.filter(function(x){return x.t1>now-1;});
return JSON.stringify({now:now,fin:fin,err:err,pause:enpause,ctx:C.state,q:q.map(function(x){return {id:x.id,t0:x.t0,t1:x.t1};})});}
};document.title='Lecture Mini (Navigateur maison)';}"""


def _js(appel: str) -> str:
    return "(function(){" + _JS_DEF + " return " + appel + ";})()"


# ----------------------------------------------------------------------------- Edge chaud (découverte rapide)
# La découverte Cast d'un Edge qui vient de démarrer peut durer une minute. Un gardien garde donc l'Edge dédié
# ouvert avec Cast.enable pendant 15 min après la dernière utilisation (ouverture du panneau ou lecture).
DELAI_CHAUD = 900.0
_chaud: Dict[str, Any] = {"dernier": 0.0, "fil": None, "sinks": {}}


def _lecture_active() -> bool:
    c = _courante
    return c is not None and c.mode in ("demarrage", "preparation", "lecture", "pause")


def _garder() -> None:
    sc = None
    try:
        sc = _C["SessionCDP"](_assurer_edge(), timeout=12.0)
        sc.appeler("Cast.enable", {}, timeout=4.0)
        dernier_masque = 0.0
        while True:
            if _lecture_active():
                _chaud["dernier"] = time.time()
            elif time.time() - _chaud["dernier"] > DELAI_CHAUD:
                break
            if time.monotonic() - dernier_masque > 2.0:
                dernier_masque = time.monotonic()
                _masquer_fenetres()
            ev = sc.prochain_evenement(timeout=1.0)
            if ev and ev.get("method") == "Cast.sinksUpdated":
                maj_sinks = dict(_chaud.get("sinks") or {})
                for s in (ev.get("params") or {}).get("sinks") or []:
                    nom_s = str(s.get("name") or "").strip()
                    cle_s = _cle_sink(str(s.get("id") or ""), nom_s)
                    if cle_s and nom_s:
                        maj_sinks[cle_s] = nom_s
                _chaud["sinks"] = maj_sinks
    except Exception as e:  # noqa: BLE001
        _log("warning", "Edge chaud arrêté : %s", str(e)[:120])
    finally:
        _chaud["fil"] = None
        _chaud["sinks"] = {}
        if not _lecture_active():
            _fermer_edge(sc)
        try:
            if sc is not None:
                sc.fermer()
        except Exception:  # noqa: BLE001
            pass


def prechauffer() -> None:
    """Démarre (ou prolonge) l'Edge chaud. Non bloquant."""
    _chaud["dernier"] = time.time()
    with _verrou:
        f = _chaud.get("fil")
        if f is not None and f.is_alive():
            return
        f = threading.Thread(target=_garder, name="cast-mini-chaud", daemon=True)
        _chaud["fil"] = f
        f.start()


def detectes() -> List[str]:
    """UUID des appareils vus par l'Edge chaud."""
    return list(_chaud.get("sinks", {}).keys())


def enregistrer_sinks(sinks: List[dict]) -> None:
    """Enregistre tous les appareils Chromecast/DIAL découverts sur le réseau."""
    if not sinks:
        return
    table = dict(_chaud.get("sinks") or {})
    for s in sinks:
        sid = str((s or {}).get("id") or (s or {}).get("uuid") or "")
        nom = str((s or {}).get("name") or (s or {}).get("nom_affiche") or "").strip()
        cle = _cle_sink(sid, nom)
        if cle and nom:
            table[cle] = nom
    _chaud["sinks"] = table


def appareils_disponibles(sinks_externes: Optional[List[dict]] = None) -> List[dict]:
    """Fusionne les appareils configurés (cast-appareils.json) et tous les appareils Chromecast détectés sur le réseau."""
    if sinks_externes:
        enregistrer_sinks(sinks_externes)
    vus = dict(_chaud.get("sinks") or {})
    res: List[dict] = []
    deja: set = set()
    noms_deja: set = set()
    for a in appareils_config():
        u = a["uuid"]
        deja.add(u)
        noms_deja.add(a["nom_affiche"].strip().lower())
        res.append({
            "uuid": u,
            "nom_affiche": a["nom_affiche"],
            "detecte": (u in vus) or (("nom:" + a["nom_affiche"].strip().lower()) in vus),
            "configure": True,
            "a_volume": bool(a.get("ip")),
        })
    for cle, nom in vus.items():
        if not cle or cle in deja:
            continue
        if nom.strip().lower() in noms_deja:
            continue
        deja.add(cle)
        noms_deja.add(nom.strip().lower())
        res.append({
            "uuid": cle,
            "nom_affiche": nom or "Enceinte Google",
            "detecte": True,
            "configure": False,
            "a_volume": False,
        })
    return res


def _fin_lecture(sc, sink: str) -> None:
    f = _chaud.get("fil")
    if f is not None and f.is_alive():
        try:
            if sc is not None and sink:
                sc.appeler("Cast.stopCasting", {"sinkName": sink}, timeout=2.0)
        except Exception:  # noqa: BLE001
            pass
        try:
            _C["evaluer"](sc, _js("window.__liora.stop()"), 3.0)
        except Exception:  # noqa: BLE001
            pass
        return
    _fermer_edge(sc, sink)


# ----------------------------------------------------------------------------- réglages (préchargement)
PRECHARGE_DEFAUT = 6
_prefs_cache: Dict[str, Any] = {"t": 0.0, "v": PRECHARGE_DEFAUT}


def _fichier_prefs() -> Path:
    return Path(_C["racine"]) / "config" / "cast-mini-prefs.json"


def precharge() -> int:
    """Préchargement en secondes (1 à 10), enregistré dans config\\cast-mini-prefs.json."""
    if time.monotonic() - _prefs_cache["t"] > 3.0:
        v = PRECHARGE_DEFAUT
        try:
            v = int(json.loads(_fichier_prefs().read_text(encoding="utf-8-sig")).get("precharge_s", PRECHARGE_DEFAUT))
        except Exception:  # noqa: BLE001
            pass
        _prefs_cache.update(t=time.monotonic(), v=max(1, min(10, v)))
    return int(_prefs_cache["v"])


def regler_precharge(secondes: int) -> dict:
    try:
        v = max(1, min(10, int(round(float(secondes)))))
    except Exception:  # noqa: BLE001
        return {"ok": False, "erreur": "Valeur invalide (1 à 10 secondes)."}
    f = _fichier_prefs()
    try:
        f.parent.mkdir(parents=True, exist_ok=True)
        try:
            brut = json.loads(f.read_text(encoding="utf-8-sig"))
            if not isinstance(brut, dict):
                brut = {}
        except Exception:  # noqa: BLE001
            brut = {}
        brut["precharge_s"] = v
        f.write_text(json.dumps(brut, ensure_ascii=False, indent=1), encoding="utf-8")
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "erreur": "Réglage non enregistré : " + str(e)[:120]}
    _prefs_cache.update(t=time.monotonic(), v=v)
    return {"ok": True, "precharge_s": v}


# ----------------------------------------------------------------------------- une lecture
class _Lecture:
    """Lecture continue sans trou.

    Le pilote prépare la voix en avance (cache) et la pousse dans l'Edge dédié, qui programme les segments bout à bout
    sur l'horloge audio (WebAudio) : aucun silence entre deux lignes ni entre deux chapitres. Le fil principal ne fait que
    surveiller la file : quand il reste moins de `precharge` secondes d'audio prêt, il lance la fabrication du segment
    suivant (texte du chapitre suivant compris, déjà récupéré en tâche de fond)."""

    def __init__(self, uuid: str, nom_affiche: str, source: dict, titre: str, chapitre: int, para: int, voix: str):
        self.uuid, self.nom_affiche, self.source, self.titre = uuid, nom_affiche, source, titre
        self.livre_id = str(source.get("id") or "")
        self.chapitre, self.para, self.voix = max(0, int(chapitre)), max(0, int(para)), voix or "auto"
        self.nb = 0
        self.nb_para = 0
        self.titre_chap = ""
        self.mode = "demarrage"  # demarrage | preparation | lecture | pause | fin | erreur | arret
        self.erreur = ""
        self.pos = 0.0
        self.duree = 0.0
        self.pret = 0.0
        self.gen_moy = 0.0
        self.trous = 0
        self.debut = time.time()
        self.stop = threading.Event()
        self.en_pause = False
        self.verrou_cdp = threading.Lock()
        self.verrou_etat = threading.RLock()
        self.sc = None
        self.sink_name = ""
        self.session_miroir = False
        self.relances = 0
        self._t_perdu = 0.0
        self.pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="cast-voix")
        self.pool_txt = ThreadPoolExecutor(max_workers=1, thread_name_prefix="cast-texte")
        self.textes: Dict[int, Future] = {}
        self.epoch = 0
        self.fut: Optional[Future] = None
        self.pn, self.pi = self.chapitre, self.para  # prochain segment à fabriquer
        self.fin_texte = False
        self.compteur = 0
        self.meta: Dict[int, dict] = {}
        self.demarre = False
        self.sous_alimente = False
        self.fil = threading.Thread(target=self._executer, name="cast-mini", daemon=True)

    # -- CDP
    def _eval(self, expression: str, timeout: float = 15.0):
        with self.verrou_cdp:
            return _C["evaluer"](self.sc, expression, timeout)

    def _drainer(self) -> None:
        with self.verrou_cdp:
            while self.sc.evenements:
                ev = self.sc.evenements.popleft()
                if ev.get("method") == "Cast.sinksUpdated":
                    for s in (ev.get("params") or {}).get("sinks") or []:
                        if _norm_uuid(str(s.get("id") or "").split(":", 1)[-1]) == self.uuid:
                            self.session_miroir = bool(s.get("session"))

    def _ouvrir(self) -> None:
        ws = _assurer_edge()
        self.sc = _C["SessionCDP"](ws, timeout=12.0)
        self._eval(_js("'ok'"))
        with self.verrou_cdp:
            self.sc.appeler("Cast.enable", {}, timeout=4.0)
        sink = None
        fin = time.monotonic() + 90.0  # la découverte Cast d'un Edge froid peut prendre une minute
        while time.monotonic() < fin and not sink and not self.stop.is_set():
            with self.verrou_cdp:
                ev = self.sc.prochain_evenement(timeout=0.4)
            if ev and ev.get("method") == "Cast.sinksUpdated":
                for s in (ev.get("params") or {}).get("sinks") or []:
                    nom_s = str(s.get("name") or "").strip()
                    cle_s = _cle_sink(str(s.get("id") or ""), nom_s)
                    if cle_s == self.uuid or (nom_s and nom_s.lower() == self.nom_affiche.strip().lower()):
                        sink = s
            if not sink and _chaud["sinks"].get(self.uuid):
                sink = {"name": _chaud["sinks"][self.uuid]}  # déjà vu par l'Edge chaud
        if not sink:
            raise RuntimeError("Google Mini introuvable sur le réseau (vérifie qu'il est branché et sur le Wi-Fi).")
        self.sink_name = str(sink.get("name") or "")
        self._miroir()

    def _miroir(self) -> None:
        with self.verrou_cdp:
            self.sc.appeler("Cast.startTabMirroring", {"sinkName": self.sink_name}, timeout=10.0)
        self.session_miroir = True
        self._t_perdu = 0.0

    # -- texte et voix (tâches de fond)
    def _lire_chapitre(self, n: int) -> dict:
        if self.source.get("type") == "texte":
            blocs = [str(b) for b in (self.source.get("blocs") or []) if str(b).strip()]
            rep = {"ok": True, "nb": 1, "titre": self.titre, "texte": "\n\n".join(blocs)}
        else:
            rep = _C["texte_chapitre"](self.livre_id, n)
        if not rep or not rep.get("ok"):
            raise RuntimeError(str((rep or {}).get("erreur") or "Texte du livre indisponible."))
        return {"nb": int(rep.get("nb") or 1), "titre": str(rep.get("titre") or ""), "segs": _segments(rep.get("texte") or "")}

    def _chapitre(self, n: int) -> dict:
        with self.verrou_etat:
            f = self.textes.get(n)
            if f is None:
                f = self.pool_txt.submit(self._lire_chapitre, n)
                self.textes[n] = f
        return f.result(timeout=150)

    def _generer(self, texte: str) -> dict:
        voix = self.voix
        if voix.lower().startswith("win:"):
            voix = "auto"  # les voix Windows tournent dans la page du PC, pas dans le pilote
        rep = _C["generer_audio"](texte, voix)
        if not rep or not rep.get("ok") or not rep.get("audio_b64"):
            raise RuntimeError("Voix : " + str((rep or {}).get("erreur") or "échec"))
        return rep

    def _produire(self, epoch: int, n: int, i: int) -> dict:
        """Fabrique le segment (n, i) : texte du chapitre (déjà en cache si possible) puis voix."""
        t0 = time.monotonic()
        nb = 1
        while True:
            ch = self._chapitre(n)
            nb = ch["nb"]
            if i < len(ch["segs"]):
                break
            n, i = n + 1, 0
            if n >= nb:
                return {"epoch": epoch, "fin": True}
        if n + 1 < nb:  # le chapitre suivant se prépare pendant qu'on lit celui-ci
            with self.verrou_etat:
                if (n + 1) not in self.textes:
                    self.textes[n + 1] = self.pool_txt.submit(self._lire_chapitre, n + 1)
                for k in [k for k in self.textes if k < n]:
                    self.textes.pop(k, None)
        audio = self._generer(ch["segs"][i])
        return {"epoch": epoch, "n": n, "i": i, "nb": nb, "titre": ch["titre"], "nb_para": len(ch["segs"]),
                "audio": audio, "suivant": (n, i + 1), "dt": time.monotonic() - t0}

    def _cible_precharge(self) -> float:
        return max(float(precharge()), min(40.0, 1.6 * self.gen_moy))

    # -- une passe de surveillance
    def _accepter(self, res: dict) -> None:
        with self.verrou_etat:
            if res.get("epoch") != self.epoch:
                return  # résultat d'avant un saut : ignoré
            if res.get("fin"):
                self.fin_texte = True
                return
            self.compteur += 1
            ident = self.compteur
            self.meta[ident] = {"n": res["n"], "i": res["i"], "nb": res["nb"], "titre": res["titre"], "nb_para": res["nb_para"]}
            self.pn, self.pi = res["suivant"]
            dt = float(res.get("dt") or 0)
            self.gen_moy = dt if not self.gen_moy else (0.6 * self.gen_moy + 0.4 * dt)
        self._eval(_js("window.__liora.enfiler(" + json.dumps(res["audio"]["audio_b64"]) + "," + str(ident) + ")"), 30.0)
        _log("info", "segment %d prêt (chap. %d, ligne %d) en %.1f s, préchargement visé %.0f s", ident, res["n"], res["i"], dt, self._cible_precharge())

    def _passe(self) -> bool:
        """Retourne True quand la lecture est terminée."""
        st = json.loads(self._eval(_js("window.__liora.etat()")) or "{}")
        if st.get("err"):
            raise RuntimeError("Audio : " + str(st["err"])[:120])
        now, fin_audio = float(st.get("now") or 0), float(st.get("fin") or 0)
        file_ = st.get("q") or []
        courant = next((x for x in file_ if x["t0"] <= now < x["t1"]), None)
        self.pret = max(0.0, fin_audio - now) if file_ else 0.0
        with self.verrou_etat:
            if courant and courant["id"] in self.meta:
                m = self.meta[courant["id"]]
                self.chapitre, self.para, self.nb, self.nb_para, self.titre_chap = m["n"], m["i"], m["nb"], m["nb_para"], m["titre"]
                self.pos, self.duree = max(0.0, now - courant["t0"]), courant["t1"] - courant["t0"]
                self.demarre = True
            attente_fut = self.fut
        # résultat prêt ?
        if attente_fut is not None and attente_fut.done():
            self.fut = None
            self._accepter(attente_fut.result())
        # faut-il fabriquer la suite ?
        if self.fut is None and not self.fin_texte and self.pret < self._cible_precharge():
            with self.verrou_etat:
                self.fut = self.pool.submit(self._produire, self.epoch, self.pn, self.pi)
        # mode et trous
        if not courant and self.demarre and not self.en_pause and not self.fin_texte:
            if not self.sous_alimente:
                self.sous_alimente = True
                self.trous += 1
                _log("warning", "file audio vide : trou n°%d (voix trop lente, augmente le préchargement)", self.trous)
        else:
            self.sous_alimente = False
        self.mode = "pause" if self.en_pause else ("lecture" if courant else "preparation")
        if self.fin_texte and self.fut is None and not file_:
            return True
        if self.fin_texte and self.fut is None and file_ and fin_audio - now <= 0.05:
            return True
        self._drainer()
        if not self.session_miroir and not self.en_pause and self.demarre:
            self._t_perdu = (self._t_perdu or time.monotonic())
            if time.monotonic() - self._t_perdu > 6.0:
                if self.relances >= 3:
                    raise RuntimeError("Le Mini a quitté la diffusion.")
                self.relances += 1
                _log("warning", "diffusion perdue, nouvelle tentative %d", self.relances)
                self._miroir()
        else:
            self._t_perdu = 0.0
        return False

    def _charger_piste_audio(self, index: int, pos: float = 0.0, jouer: bool = True) -> None:
        """Charge et lance une piste précise du livre audio dans l'onglet Edge miroré."""
        pistes = self.source.get("pistes") or [{"url": str(self.source.get("url") or ""), "titre": self.titre}]
        idx = max(0, min(len(pistes) - 1, int(index)))
        piste = pistes[idx]
        url = str(piste.get("url") or "")
        pos_cible = max(0.0, float(pos or 0.0))
        with self.verrou_etat:
            self.nb = len(pistes)
            self.chapitre = idx
            self.titre_chap = str(piste.get("titre") or "")
            self.pos = pos_cible
            self.duree = 0.0
            self.en_pause = not jouer
            self.mode = "pause" if not jouer else "preparation"
        js_init = (
            "(function(){"
            "window.__nmCastGen=(window.__nmCastGen||0)+1;"
            "var g=window.__nmCastGen;"
            "var old=document.getElementById('nm-cast-file');"
            "if(old){try{old.onended=null;old.onerror=null;old.onloadedmetadata=null;old.pause();old.src='';old.remove();}catch(_){}}"
            "var a=document.createElement('audio');"
            "a.id='nm-cast-file';a.preload='auto';"
            "a.src=" + json.dumps(url) + ";"
            "window.__nmCastErr='';"
            "a.onerror=function(){if(g!==window.__nmCastGen)return;window.__nmCastErr=a.error?('Erreur audio (code '+a.error.code+(a.error.message?' : '+a.error.message:'')+')'):'Erreur lecture fichier audio';};"
            "a.onloadedmetadata=function(){if(g!==window.__nmCastGen)return;try{if(" + str(round(pos_cible, 2)) + ">0 && isFinite(a.duration)){a.currentTime=Math.min(" + str(round(pos_cible, 2)) + ",Math.max(0,a.duration-1));}}catch(_){}};"
            "document.body.appendChild(a);"
            + ("a.play().catch(function(e){if(g===window.__nmCastGen && (!e || e.name!=='AbortError'))window.__nmCastErr=String(e);});" if jouer else "")
            + "return 'ok';"
            "})()"
        )
        self._eval(_js(js_init), 15.0)
        _log("info", "piste audio %d/%d chargée (%s)", idx + 1, len(pistes), self.titre_chap or url[-40:])

    def _demarrer_audio_direct(self) -> None:
        """Crée un lecteur <audio> HTML5 dans l'onglet Edge miroré pour diffuser directement un livre audio (mono ou multi-pistes)."""
        idx = int(self.source.get("chapitre") or self.chapitre or 0)
        pos = max(0.0, float(self.source.get("position") or 0.0))
        self._charger_piste_audio(idx, pos=pos, jouer=True)
        self.demarre = True

    def _passe_audio_direct(self) -> bool:
        """Surveille le lecteur <audio> HTML5 dans l'onglet Edge miroré et enchaîne automatiquement les pistes."""
        js_etat = (
            "(function(){"
            "var a=document.getElementById('nm-cast-file');"
            "if(!a)return JSON.stringify({err:'Lecteur audio absent'});"
            "return JSON.stringify({t:a.currentTime||0,d:isFinite(a.duration)?a.duration:0,paused:!!a.paused,ended:!!a.ended,ready:a.readyState||0,err:window.__nmCastErr||''});"
            "})()"
        )
        st = json.loads(self._eval(_js(js_etat)) or "{}")
        if st.get("err"):
            raise RuntimeError(str(st["err"])[:160])
        self.pos = float(st.get("t") or 0.0)
        self.duree = float(st.get("d") or 0.0)
        self.pret = max(0.0, self.duree - self.pos) if self.duree > 0 else 0.0
        if st.get("ended"):
            pistes = self.source.get("pistes") or []
            if self.chapitre + 1 < len(pistes):
                _log("info", "fin de la piste %d/%d, passage automatique à la suivante", self.chapitre + 1, len(pistes))
                self._charger_piste_audio(self.chapitre + 1, pos=0.0, jouer=True)
                return False
            return True
        if not self.en_pause and st.get("paused") and int(st.get("ready") or 0) < 2:
            self.mode = "preparation"
        else:
            self.mode = "pause" if (self.en_pause or st.get("paused")) else "lecture"
        self._drainer()
        if not self.session_miroir and not self.en_pause:
            self._t_perdu = (self._t_perdu or time.monotonic())
            if time.monotonic() - self._t_perdu > 6.0:
                if self.relances >= 3:
                    raise RuntimeError("Le Mini a quitté la diffusion.")
                self.relances += 1
                self._miroir()
        else:
            self._t_perdu = 0.0
        return False

    def _executer(self) -> None:
        fin_naturelle = False
        est_audio_direct = self.source.get("type") == "audio_url"
        try:
            self._ouvrir()
            self.mode = "preparation"
            if est_audio_direct:
                self._demarrer_audio_direct()
            while not self.stop.is_set():
                if est_audio_direct:
                    if self._passe_audio_direct():
                        fin_naturelle = True
                        break
                else:
                    if self._passe():
                        fin_naturelle = True
                        break
                time.sleep(0.25)
            self.mode = "fin" if fin_naturelle else "arret"
        except Exception as e:  # noqa: BLE001
            if not self.stop.is_set():
                self.erreur = str(e)[:220]
                self.mode = "erreur"
                _log("warning", "arrêt sur erreur : %s", self.erreur)
            else:
                self.mode = "arret"
        finally:
            if est_audio_direct and self.sc is not None:
                try:
                    self._eval(_js("(function(){var a=document.getElementById('nm-cast-file');if(a){a.pause();a.src='';a.remove();}})()"), 4.0)
                except Exception:  # noqa: BLE001
                    pass
            self.pool.shutdown(wait=False, cancel_futures=True)
            self.pool_txt.shutdown(wait=False, cancel_futures=True)
            _fin_lecture(self.sc, self.sink_name)
            try:
                if self.sc is not None:
                    self.sc.fermer()
            except Exception:  # noqa: BLE001
                pass
            self.t_fin = time.monotonic()
            global _derniere_fin
            _derniere_fin = self.etat()

    # -- sauts (suivant / précédent)
    def _sauter(self, n: int, i: int) -> None:
        with self.verrou_etat:
            self.epoch += 1
            self.fut = None
            self.pn, self.pi = n, i
            self.fin_texte = False
            self.meta.clear()
            self.demarre = False
            self.sous_alimente = False
            self.en_pause = False
        self._eval(_js("window.__liora.purge()"))

    # -- commandes
    def commande(self, action: str, valeur: Optional[float] = None) -> dict:
        if self.mode in ("fin", "erreur", "arret"):
            return {"ok": False, "erreur": "Aucune lecture en cours sur le Mini."}
        est_audio_direct = self.source.get("type") == "audio_url"
        try:
            if action == "pause":
                self.en_pause = True
                self.mode = "pause"
                if est_audio_direct:
                    self._eval(_js("(function(){var a=document.getElementById('nm-cast-file');if(a)a.pause();})()"))
                else:
                    self._eval(_js("window.__liora.pause()"))
            elif action == "reprendre":
                self.en_pause = False
                self.mode = "lecture"
                if est_audio_direct:
                    self._eval(_js("(function(){var a=document.getElementById('nm-cast-file');if(a)a.play();})()"))
                else:
                    self._eval(_js("window.__liora.reprendre()"))
            elif action == "aller":
                if not est_audio_direct:
                    return {"ok": False, "erreur": "Déplacement précis réservé aux livres audio."}
                cible_s = max(0.0, float(valeur or 0.0))
                self._eval(_js(
                    f"(function(){{var a=document.getElementById('nm-cast-file');if(a){{"
                    f"var d=isFinite(a.duration)?a.duration:1e9;"
                    f"a.currentTime=Math.max(0,Math.min(d,{round(cible_s, 2)}));"
                    f"}}}})()"
                ))
                self.pos = cible_s
                return {"ok": True, "etat": self.etat()}
            elif action in ("piste", "chapitre"):
                if not est_audio_direct:
                    return {"ok": False, "erreur": "Changement de piste réservé aux livres audio."}
                pistes = self.source.get("pistes") or []
                if not pistes:
                    return {"ok": False, "erreur": "Aucune piste disponible."}
                cible_idx = max(0, min(len(pistes) - 1, int(round(float(valeur or 0)))))
                self._charger_piste_audio(cible_idx, pos=0.0, jouer=True)
                return {"ok": True, "etat": self.etat()}
            elif action in ("piste_suivante", "piste_precedente"):
                if not est_audio_direct:
                    return {"ok": False, "erreur": "Changement de piste réservé aux livres audio."}
                pistes = self.source.get("pistes") or []
                n = self.chapitre + (1 if action == "piste_suivante" else -1)
                if n < 0:
                    return {"ok": False, "erreur": "C'est déjà la première piste."}
                if n >= len(pistes):
                    return {"ok": False, "erreur": "C'est déjà la dernière piste."}
                self._charger_piste_audio(n, pos=0.0, jouer=not self.en_pause)
                return {"ok": True, "etat": self.etat()}
            elif action in ("suivant", "precedent"):
                if est_audio_direct:
                    delta = 30 if action == "suivant" else -30
                    self._eval(_js(f"(function(){{var a=document.getElementById('nm-cast-file');if(a){{a.currentTime=Math.max(0,Math.min(isFinite(a.duration)?a.duration:1e9,(a.currentTime||0)+({delta})));}}}})()"))
                    self.pos = max(0.0, self.pos + delta)
                    return {"ok": True, "etat": self.etat()}
                if self.nb > 1:  # livre : de chapitre en chapitre
                    n = self.chapitre + (1 if action == "suivant" else -1)
                    if n < 0:
                        return {"ok": False, "erreur": "C'est déjà le premier chapitre."}
                    if n >= self.nb:
                        return {"ok": False, "erreur": "C'est déjà le dernier chapitre."}
                    self._sauter(n, 0)
                else:  # texte unique (article) : de paragraphe en paragraphe
                    i = self.para + (1 if action == "suivant" else -1)
                    if i < 0:
                        i = 0
                    if self.nb_para and i >= self.nb_para:
                        return {"ok": False, "erreur": "C'est déjà la fin du texte."}
                    self._sauter(self.chapitre, i)
                self.mode = "preparation"
            elif action == "arreter":
                self.stop.set()
            else:
                return {"ok": False, "erreur": "Commande inconnue."}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "erreur": str(e)[:160]}
        return {"ok": True, "etat": self.etat()}

    def etat(self) -> dict:
        return {
            "actif": self.mode in ("demarrage", "preparation", "lecture", "pause"),
            "mode": self.mode, "erreur": self.erreur, "uuid": self.uuid, "nom_affiche": self.nom_affiche,
            "livre_id": self.livre_id, "source": self.source.get("type", "livre"), "titre": self.titre,
            "chapitre": self.chapitre, "nb": self.nb, "titre_chapitre": self.titre_chap, "para": self.para,
            "nb_para": self.nb_para, "position": round(self.pos, 1), "duree": round(self.duree, 1),
            "precharge_s": precharge(), "precharge_effectif": round(self._cible_precharge(), 1),
            "pret_s": round(self.pret, 1), "gen_moy_s": round(self.gen_moy, 1), "trous": self.trous,
        }


# ----------------------------------------------------------------------------- API du module
def _resoudre_appareil(uuid: str) -> tuple[str, str]:
    """Résout un appareil (UUID ou 'nom:...') parmi config\\cast-appareils.json et les appareils détectés sur le réseau."""
    connus = {a["uuid"]: a["nom_affiche"] for a in appareils_disponibles()}
    u = _cle_sink(uuid) if str(uuid or "").strip() else (next(iter(connus), ""))
    if u in connus:
        return u, connus[u]
    return "", ""


def demarrer(uuid: str, livre_id: str = "", chapitre: int = 0, para: int = 0, voix: str = "auto", titre: str = "",
             blocs: Optional[List[str]] = None) -> dict:
    """Lance la lecture d'un livre (livre_id) ou d'un texte déjà extrait (blocs, ex. un article Cafeyn)."""
    global _courante
    u, nom_app = _resoudre_appareil(uuid)
    if not u:
        return {"ok": False, "erreur": "Appareil introuvable : lance une recherche sur le réseau ou ajoute-le dans config\\cast-appareils.json."}
    if blocs is not None:
        blocs = [str(b).strip() for b in blocs if str(b).strip()]
        if not blocs:
            return {"ok": False, "erreur": "Aucun texte à lire."}
        source = {"type": "texte", "blocs": blocs, "id": "texte:" + (titre or "")[:60]}
    else:
        if not (livre_id or "").strip():
            return {"ok": False, "erreur": "Aucun livre indiqué."}
        source = {"type": "livre", "id": livre_id}
    with _verrou:
        if _courante is not None and _courante.mode in ("demarrage", "preparation", "lecture", "pause"):
            _courante.stop.set()
            _courante.fil.join(timeout=12)
        lecture = _Lecture(u, nom_app, source, titre or "", chapitre, para, voix)
        lecture._t_perdu = 0.0
        _courante = lecture
        lecture.fil.start()
    prechauffer()
    return {"ok": True, "etat": lecture.etat()}


def demarrer_audio(
    uuid: str,
    livre_id: str,
    url: str,
    position: float = 0.0,
    titre: str = "",
    pistes: Optional[List[dict]] = None,
    chapitre: int = 0,
) -> dict:
    """Lance la lecture directe d'un livre audio (fichier unique ou liste de pistes MP3/M4B) sur le Google Mini."""
    global _courante
    u, nom_app = _resoudre_appareil(uuid)
    if not u:
        return {"ok": False, "erreur": "Appareil introuvable : lance une recherche sur le réseau ou ajoute-le dans config\\cast-appareils.json."}
    liste_pistes: List[dict] = []
    for p in (pistes or []):
        p_url = str((p or {}).get("url") or "").strip()
        if p_url:
            liste_pistes.append({
                "id": str((p or {}).get("id") or ""),
                "titre": str((p or {}).get("titre") or ""),
                "url": p_url,
            })
    if not liste_pistes:
        if not (url or "").strip():
            return {"ok": False, "erreur": "URL du fichier audio manquante."}
        liste_pistes = [{"id": livre_id, "titre": titre or "Livre audio", "url": url}]
    idx = max(0, min(len(liste_pistes) - 1, int(chapitre or 0)))
    source = {
        "type": "audio_url",
        "id": livre_id,
        "url": liste_pistes[idx]["url"],
        "pistes": liste_pistes,
        "chapitre": idx,
        "position": max(0.0, float(position or 0.0)),
    }
    with _verrou:
        if _courante is not None and _courante.mode in ("demarrage", "preparation", "lecture", "pause"):
            _courante.stop.set()
            _courante.fil.join(timeout=12)
        lecture = _Lecture(u, nom_app, source, titre or "Livre audio", idx, 0, "audio")
        lecture.nb = len(liste_pistes)
        lecture.titre_chap = str(liste_pistes[idx].get("titre") or "")
        lecture._t_perdu = 0.0
        _courante = lecture
        lecture.fil.start()
    prechauffer()
    return {"ok": True, "etat": lecture.etat()}


def commande(action: str, valeur: Optional[float] = None) -> dict:
    with _verrou:
        lecture = _courante
    if lecture is None:
        return {"ok": False, "erreur": "Aucune lecture sur le Mini."}
    return lecture.commande(action, valeur=valeur)


def etat() -> dict:
    with _verrou:
        lecture = _courante
    if lecture is None:
        return dict(_derniere_fin) if _derniere_fin else {"actif": False, "mode": "arret"}
    e = lecture.etat()
    # une erreur ou une fin ne reste pas collée dans les panneaux : au bout de 20 s l'état redevient « arrêté »
    t_fin = getattr(lecture, "t_fin", 0.0)
    if e.get("mode") in ("erreur", "fin") and t_fin and time.monotonic() - t_fin > 20.0:
        e = dict(e, mode="arret", erreur="")
    return e
