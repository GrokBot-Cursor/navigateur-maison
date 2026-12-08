# -*- coding: utf-8 -*-
"""
Exportateur des extensions Chrome Web Store pour la compilation V1 de Navigateur Maison.

- Copie proprement les extensions Web Store installées dans profil/Default/Extensions/
  (Tampermonkey, AdGuard, 1Password, etc.) vers extensions-webstore/<id>/ sans _metadata/
  et sans aucune donnée personnelle (cookies, coffre, historique).
- Copie CyberGhost depuis profil-cyberghost/ vers extensions-webstore-cyberghost/.
- Exporte via CDP les scripts Tampermonkey actuellement installés (tampermonkey-seed.json
  + sources .user.js) et les réglages propres d'AdGuard (adguard-seed.json).
"""

import asyncio
import datetime
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

try:
    import websockets
except ImportError:
    websockets = None


ID_TAMPERMONKEY = "gcalenpjmijncebpfijmoaglllgpjagf"
ID_ADGUARD = "bgnkhhnnamicmpeenaelnjfhikgbkllg"
ID_CYBERGHOST = "ffbkglfijbcbgblgflchnbphjdllaogb"

RESERVES_WEBSTORE = {
    "tampermonkey-scripts",
    "tampermonkey-seed.json",
    "adguard-seed.json",
    "webstore-index.json",
}


def _cle_tri_version(nom: str) -> list[int]:
    return [int(x) if x.isdigit() else 0 for x in re.split(r"[._-]", nom or "")]


def _derniere_version_ext(dossier_id: Path) -> Path | None:
    if not dossier_id.is_dir():
        return None
    candidats = [
        d for d in dossier_id.iterdir()
        if d.is_dir() and (d / "manifest.json").is_file()
    ]
    if not candidats:
        return None
    candidats.sort(key=lambda p: _cle_tri_version(p.name), reverse=True)
    return candidats[0]


def _nom_lisible_manifest(ext_dir: Path, defaut: str) -> str:
    man_path = ext_dir / "manifest.json"
    try:
        m = json.loads(man_path.read_text(encoding="utf-8"))
        nom = str(m.get("name") or defaut)
        if nom.startswith("__MSG_") and nom.endswith("__"):
            cle = nom[6:-2]
            for loc in ("fr", "en", "en_US"):
                lf = ext_dir / "_locales" / loc / "messages.json"
                if lf.is_file():
                    msgs = json.loads(lf.read_text(encoding="utf-8"))
                    for mk, mv in msgs.items():
                        if mk.lower() == cle.lower() and isinstance(mv, dict) and mv.get("message"):
                            return str(mv["message"])
        return nom
    except Exception:
        return defaut


def _copier_sans_metadata(src: Path, dst: Path) -> None:
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("_metadata"))


def _slug_fichier(nom: str, fallback: str) -> str:
    s = re.sub(r"[^\w\-.]+", "-", (nom or "").strip().lower(), flags=re.ASCII)
    s = re.sub(r"-{2,}", "-", s).strip("-.")
    return (s[:72] or fallback) + ".user.js"


def _cdp_lister_cibles(port: int = 9222) -> list[dict]:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=2.5) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return []


async def _cdp_eval_sw(ext_id: str, expr: str, port: int = 9222) -> dict | None:
    if websockets is None:
        return None
    cibles = _cdp_lister_cibles(port)
    sw = next(
        (c for c in cibles if c.get("type") == "service_worker" and ext_id in (c.get("url") or "")),
        None,
    )
    if not sw or not sw.get("webSocketDebuggerUrl"):
        return None
    async with websockets.connect(sw["webSocketDebuggerUrl"], max_size=30_000_000) as ws:
        await ws.send(json.dumps({
            "id": 1,
            "method": "Runtime.evaluate",
            "params": {"expression": expr, "awaitPromise": True, "returnByValue": True},
        }))
        while True:
            msg = json.loads(await ws.recv())
            if msg.get("id") == 1:
                if "error" in msg:
                    return None
                return msg.get("result", {}).get("result", {}).get("value")


def exporter_extensions_locales(racine: Path) -> dict:
    """Copie Tampermonkey, AdGuard, 1Password et CyberGhost hors _metadata/."""
    dst_ws = racine / "extensions-webstore"
    dst_ws.mkdir(parents=True, exist_ok=True)

    src_ext_root = racine / "profil" / "Default" / "Extensions"
    ids_copies: set[str] = set()
    infos_exts: list[dict] = []

    if src_ext_root.is_dir():
        for d_id in sorted(src_ext_root.iterdir()):
            if not d_id.is_dir() or d_id.name.lower() == "temp":
                continue
            ver_dir = _derniere_version_ext(d_id)
            if not ver_dir:
                continue
            cible = dst_ws / d_id.name
            _copier_sans_metadata(ver_dir, cible)
            ids_copies.add(d_id.name)
            try:
                ver_txt = str(json.loads((cible / "manifest.json").read_text(encoding="utf-8")).get("version") or ver_dir.name)
            except Exception:
                ver_txt = ver_dir.name
            infos_exts.append({
                "id": d_id.name,
                "version": ver_txt,
                "nom": _nom_lisible_manifest(cible, d_id.name),
            })

    # Supprimer les anciennes extensions retirées du profil (hors fichiers seed/scripts)
    for item in list(dst_ws.iterdir()):
        if item.name in RESERVES_WEBSTORE:
            continue
        if item.is_dir() and item.name not in ids_copies:
            shutil.rmtree(item, ignore_errors=True)

    # Extension CyberGhost (profil isolé)
    cg_ok = False
    dst_cg_root = racine / "extensions-webstore-cyberghost"
    src_cg_dir = _derniere_version_ext(racine / "profil-cyberghost" / "Default" / "Extensions" / ID_CYBERGHOST)
    if not src_cg_dir:
        src_cg_dir = _derniere_version_ext(src_ext_root / ID_CYBERGHOST)
    if src_cg_dir:
        dst_cg_root.mkdir(parents=True, exist_ok=True)
        _copier_sans_metadata(src_cg_dir, dst_cg_root / ID_CYBERGHOST)
        cg_ok = True

    return {"extensions": infos_exts, "cyberghost": cg_ok}


def exporter_tampermonkey_cdp(dst_ws: Path, port: int = 9222) -> dict:
    """Exporte via CDP les scripts Tampermonkey actuellement installés (sans @st#* ni historique privé)."""
    seed_path = dst_ws / "tampermonkey-seed.json"
    scripts_dir = dst_ws / "tampermonkey-scripts"

    if websockets is None or not _cdp_lister_cibles(port):
        if seed_path.is_file():
            try:
                ex = json.loads(seed_path.read_text(encoding="utf-8"))
                return {"source": "cache", "scripts": ex.get("scripts") or []}
            except Exception:
                pass
        return {"source": "absent", "scripts": []}

    expr = r"""(async () => {
        const all = await chrome.storage.local.get(null);
        const uuids = [];
        for (const k of Object.keys(all)) {
            if (k.startsWith('!extdb.@meta#')) {
                uuids.push(k.slice('!extdb.@meta#'.length));
            }
        }
        const entries = {};
        const scripts = [];
        for (const u of uuids) {
            const metaKey = '!extdb.@meta#' + u;
            const srcKey = '!extdb.@source#' + u;
            const reKey = '!extdb.@re#' + u;
            const uidKey = '!extdb.@uid#' + u;
            const metaVal = all[metaKey];
            const srcVal = all[srcKey];
            const code = typeof srcVal === 'string'
                ? srcVal
                : (srcVal && typeof srcVal.value === 'string' ? srcVal.value : '');
            if (!code) continue;
            entries[metaKey] = metaVal;
            entries[srcKey] = srcVal;
            if (Object.prototype.hasOwnProperty.call(all, reKey)) entries[reKey] = all[reKey];
            if (Object.prototype.hasOwnProperty.call(all, uidKey)) entries[uidKey] = all[uidKey];
            const mv = (metaVal && metaVal.value) ? metaVal.value : (metaVal || {});
            scripts.push({
                uuid: u,
                nom: String(mv.name || u),
                version: String(mv.version || ''),
                enabled: mv.enabled !== false,
                position: mv.position || 0,
                code: code
            });
        }
        return { scripts, entries };
    })()"""

    try:
        res = asyncio.run(_cdp_eval_sw(ID_TAMPERMONKEY, expr, port=port))
    except Exception:
        res = None

    if not isinstance(res, dict) or "entries" not in res:
        if seed_path.is_file():
            try:
                ex = json.loads(seed_path.read_text(encoding="utf-8"))
                return {"source": "cache", "scripts": ex.get("scripts") or []}
            except Exception:
                pass
        return {"source": "indisponible", "scripts": []}

    # Réécriture propre de tampermonkey-scripts/ pour refléter uniquement les scripts conservés
    if scripts_dir.exists():
        shutil.rmtree(scripts_dir)
    scripts_dir.mkdir(parents=True, exist_ok=True)

    meta_scripts = []
    noms_vus: set[str] = set()
    for sc in sorted(res.get("scripts") or [], key=lambda x: (x.get("position") or 0, x.get("nom") or "")):
        nom_fich = _slug_fichier(sc.get("nom") or "", sc.get("uuid") or "script")
        while nom_fich in noms_vus:
            nom_fich = nom_fich.replace(".user.js", f"-{str(sc.get('uuid') or '')[:6]}.user.js")
        noms_vus.add(nom_fich)
        (scripts_dir / nom_fich).write_text(sc.get("code") or "", encoding="utf-8")
        meta_scripts.append({
            "uuid": sc.get("uuid"),
            "nom": sc.get("nom"),
            "version": sc.get("version"),
            "enabled": bool(sc.get("enabled", True)),
            "fichier": nom_fich,
        })

    payload = {
        "version": 1,
        "date": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "scripts": meta_scripts,
        "storage_entries": res.get("entries") or {},
    }
    seed_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {"source": "cdp", "scripts": meta_scripts}


def exporter_adguard_cdp(dst_ws: Path, port: int = 9222) -> dict:
    """Exporte proprement adguard-settings via CDP (sans télémétrie ni compteurs privés)."""
    seed_path = dst_ws / "adguard-seed.json"
    if websockets is None or not _cdp_lister_cibles(port):
        return {"ok": seed_path.is_file(), "source": "cache" if seed_path.is_file() else "absent"}

    expr = r"""(async () => {
        const res = await chrome.storage.local.get(['adguard-settings']);
        return res || {};
    })()"""

    try:
        res = asyncio.run(_cdp_eval_sw(ID_ADGUARD, expr, port=port))
    except Exception:
        res = None

    if not isinstance(res, dict) or "adguard-settings" not in res:
        return {"ok": seed_path.is_file(), "source": "cache" if seed_path.is_file() else "indisponible"}

    settings = res["adguard-settings"]
    if isinstance(settings, dict):
        settings = dict(settings)
        settings["allow-anonymized-usage-data"] = False
        for cle_privee in ("client-id", "telemetry-synthetic-id", "page-statistic", "filters-hit-count", "viewed-notification-time"):
            settings.pop(cle_privee, None)

    payload = {
        "version": 1,
        "date": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "adguard-settings": settings,
    }
    seed_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {"ok": True, "source": "cdp"}


def main() -> int:
    racine = Path(__file__).resolve().parent.parent
    dst_ws = racine / "extensions-webstore"

    infos_loc = exporter_extensions_locales(racine)
    infos_tm = exporter_tampermonkey_cdp(dst_ws)
    infos_ag = exporter_adguard_cdp(dst_ws)

    resume = {
        "date": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "extensions": infos_loc["extensions"],
        "cyberghost": infos_loc["cyberghost"],
        "tampermonkey_scripts": [
            {"nom": s.get("nom"), "version": s.get("version"), "enabled": s.get("enabled"), "fichier": s.get("fichier")}
            for s in (infos_tm.get("scripts") or [])
        ],
        "tampermonkey_source": infos_tm.get("source"),
        "adguard_seed": bool(infos_ag.get("ok")),
    }
    (dst_ws / "webstore-index.json").write_text(json.dumps(resume, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Extensions Web Store synchronisées : {len(infos_loc['extensions'])} extension(s)" + (" + CyberGhost" if infos_loc["cyberghost"] else ""))
    for ex in infos_loc["extensions"]:
        print(f"  - {ex['nom']} ({ex['id']} v{ex['version']})")
    tm_scripts = resume["tampermonkey_scripts"]
    print(f"Scripts Tampermonkey exportés ({infos_tm.get('source')}) : {len(tm_scripts)}")
    for sc in tm_scripts:
        print(f"  - {sc['nom']} v{sc['version']} ({'actif' if sc['enabled'] else 'inactif'})")
    print(f"Réglages AdGuard exportés ({infos_ag.get('source')}) : {'oui' if infos_ag.get('ok') else 'non'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
