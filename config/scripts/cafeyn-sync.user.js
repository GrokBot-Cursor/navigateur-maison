// ==UserScript==
// @name         Cafeyn Sync — Tous les Magazines & Journaux (Guide TV)
// @namespace    NavigateurMaison
// @version      1.2.0
// @description  Récupère automatiquement l'intégralité des magazines et journaux disponibles sur Cafeyn et les synchronise avec le Guide TV du Navigateur Maison (pilule déplaçable, masquable et bascule Mode Lecture Auto).
// @author       Navigateur Maison
// @match        https://www.cafeyn.co/*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;
  if (document.getElementById('nm-cafeyn-sync-host')) return;

  const SERVICE_URL = 'http://127.0.0.1:9223';
  const CLE_POS = 'nm_cafeyn_sync_pos_v1';
  const CLE_MASQUE = 'nm_cafeyn_sync_masque_v1';
  const CLE_LECTURE_AUTO = 'nm_cafeyn_mode_lecture_auto_v1';

  function lireStockage(cle) {
    try { return window.localStorage.getItem(cle); } catch (_) { return null; }
  }

  function ecrireStockage(cle, valeur) {
    try {
      if (valeur === null) window.localStorage.removeItem(cle);
      else window.localStorage.setItem(cle, String(valeur));
    } catch (_) {}
  }

  function appelLocal(methode, chemin, donnees, timeoutMs) {
    return new Promise(function (resolve, reject) {
      const urlCible = SERVICE_URL + chemin;
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: methode,
          url: urlCible,
          headers: { 'Content-Type': 'application/json' },
          data: donnees ? JSON.stringify(donnees) : undefined,
          timeout: timeoutMs || 65000,
          onload: function (res) {
            try {
              resolve(JSON.parse(res.responseText || '{}'));
            } catch (_) {
              reject(new Error('Réponse invalide (HTTP ' + res.status + ')'));
            }
          },
          onerror: function () { reject(new Error('Service local 127.0.0.1:9223 inaccessible')); },
          ontimeout: function () { reject(new Error('Délai dépassé lors de la synchro Cafeyn')); }
        });
      } else {
        fetch(urlCible, {
          method: methode,
          headers: { 'Content-Type': 'application/json' },
          body: donnees ? JSON.stringify(donnees) : undefined
        })
          .then(function (r) { return r.json(); })
          .then(resolve)
          .catch(reject);
      }
    });
  }

  // Pilule flottante déplaçable et masquable en bas à gauche sur Cafeyn
  const hote = document.createElement('div');
  hote.id = 'nm-cafeyn-sync-host';
  hote.style.cssText = 'position:fixed; left:16px; bottom:16px; z-index:2147483640;';
  const shadow = hote.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      .pilule {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        background: rgba(22, 24, 28, 0.92);
        border: 1px solid rgba(14, 165, 233, 0.55);
        color: #e7e9ea;
        border-radius: 999px;
        padding: 3px 6px 3px 8px;
        font: 600 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
        user-select: none;
        touch-action: none;
        transition: border-color 0.15s, box-shadow 0.15s;
      }
      .pilule:hover {
        border-color: #38bdf8;
      }
      .pilule.en-glisse {
        cursor: grabbing !important;
        border-color: #38bdf8;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65);
      }
      .pilule.en-glisse * {
        cursor: grabbing !important;
      }
      .grip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px 3px;
        color: #9ca3af;
        font-size: 12px;
        line-height: 1;
        letter-spacing: -1px;
        cursor: grab;
        border-radius: 999px;
      }
      .grip:hover {
        color: #e7e9ea;
      }
      .btn-sync {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: transparent;
        border: 0;
        color: #e7e9ea;
        border-radius: 999px;
        padding: 5px 8px;
        font: inherit;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
      }
      .btn-sync:hover {
        background: #0ea5e9;
        color: #fff;
      }
      .btn-sync:disabled {
        opacity: 0.72;
        cursor: wait;
      }
      .tag {
        font-size: 11px;
        color: #38bdf8;
        font-weight: 700;
      }
      .btn-sync:hover .tag { color: #fff; }
      .btn-lecture-auto {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #9ca3af;
        border-radius: 999px;
        padding: 4px 8px;
        margin-left: 2px;
        font: 700 11px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        cursor: pointer;
        transition: background 0.15s, color 0.15s, border-color 0.15s;
      }
      .btn-lecture-auto.actif {
        background: rgba(14, 165, 233, 0.2);
        border-color: rgba(56, 189, 248, 0.65);
        color: #38bdf8;
      }
      .btn-lecture-auto:hover {
        background: #0ea5e9;
        border-color: #38bdf8;
        color: #ffffff;
      }
      .btn-fermer {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        margin-left: 2px;
        background: rgba(255, 255, 255, 0.06);
        border: 0;
        border-radius: 999px;
        color: #9ca3af;
        font-size: 13px;
        font-weight: 700;
        line-height: 1;
        cursor: pointer;
        transition: background 0.14s, color 0.14s;
      }
      .btn-fermer:hover {
        background: rgba(239, 68, 68, 0.85);
        color: #ffffff;
      }
    </style>
    <div class="pilule" id="pilule">
      <span class="grip" id="btn-grip" title="Glisser pour déplacer (Alt+Maj+G pour afficher/masquer)" aria-label="Déplacer">⋮⋮</span>
      <button type="button" class="btn-sync" id="btn-sync" title="Synchroniser tous les magazines et journaux Cafeyn dans le Guide TV">
        <span>📰 Guide TV</span>
        <span class="tag" id="sync-txt">…</span>
      </button>
      <button type="button" class="btn-lecture-auto" id="btn-mode-lecture-auto" title="Activer automatiquement le mode lecture sur Cafeyn (Alt+Maj+L)">📖 Auto</button>
      <button type="button" class="btn-fermer" id="btn-fermer" title="Masquer ce bouton (Alt+Maj+G pour réafficher)" aria-label="Masquer">×</button>
    </div>
  `;

  (document.body || document.documentElement).appendChild(hote);

  const pilule = shadow.getElementById('pilule');
  const btn = shadow.getElementById('btn-sync');
  const btnLectureAuto = shadow.getElementById('btn-mode-lecture-auto');
  const btnFermer = shadow.getElementById('btn-fermer');
  const txt = shadow.getElementById('sync-txt');
  let enCours = false;
  let enAppui = false;
  let aGlisse = false;
  let departMouseX = 0;
  let departMouseY = 0;
  let departElX = 16;
  let departElY = 16;
  let bloquerClicJusqua = 0;

  function appliquerPosition(x, y) {
    const r = hote.getBoundingClientRect();
    const w = r.width || pilule.offsetWidth || 200;
    const h = r.height || pilule.offsetHeight || 34;
    const minMarge = 8;
    const maxX = Math.max(minMarge, window.innerWidth - w - minMarge);
    const maxY = Math.max(minMarge, window.innerHeight - h - minMarge);
    const nx = Math.round(Math.min(Math.max(x, minMarge), maxX));
    const ny = Math.round(Math.min(Math.max(y, minMarge), maxY));
    hote.style.left = nx + 'px';
    hote.style.top = ny + 'px';
    hote.style.bottom = 'auto';
    hote.style.right = 'auto';
    return { x: nx, y: ny };
  }

  function chargerPosition() {
    const brut = lireStockage(CLE_POS);
    if (!brut) return;
    try {
      const p = JSON.parse(brut);
      if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
        appliquerPosition(Number(p.x), Number(p.y));
      }
    } catch (_) {}
  }

  if (lireStockage(CLE_MASQUE) === '1') {
    hote.style.display = 'none';
  } else {
    chargerPosition();
  }

  pilule.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    if (e.target && typeof e.target.closest === 'function' && e.target.closest('#btn-fermer')) return;
    const r = hote.getBoundingClientRect();
    enAppui = true;
    aGlisse = false;
    departMouseX = e.clientX;
    departMouseY = e.clientY;
    departElX = r.left;
    departElY = r.top;
  });

  window.addEventListener('pointermove', function (e) {
    if (!enAppui) return;
    const dx = e.clientX - departMouseX;
    const dy = e.clientY - departMouseY;
    if (!aGlisse && (dx * dx + dy * dy) >= 25) {
      aGlisse = true;
      pilule.classList.add('en-glisse');
    }
    if (aGlisse) {
      e.preventDefault();
      appliquerPosition(departElX + dx, departElY + dy);
    }
  });

  function terminerGlisse() {
    if (!enAppui) return;
    enAppui = false;
    pilule.classList.remove('en-glisse');
    if (aGlisse) {
      const r = hote.getBoundingClientRect();
      const pos = appliquerPosition(r.left, r.top);
      ecrireStockage(CLE_POS, JSON.stringify(pos));
      bloquerClicJusqua = Date.now() + 350;
      aGlisse = false;
    }
  }

  window.addEventListener('pointerup', terminerGlisse);
  window.addEventListener('pointercancel', terminerGlisse);
  window.addEventListener('resize', function () {
    if (hote.style.display !== 'none' && lireStockage(CLE_POS)) {
      chargerPosition();
    }
  });

  btnFermer.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    hote.style.display = 'none';
    ecrireStockage(CLE_MASQUE, '1');
  });

  window.addEventListener('keydown', function (e) {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'g' || e.key === 'G' || e.code === 'KeyG')) {
      e.preventDefault();
      const etaitMasque = (hote.style.display === 'none');
      if (etaitMasque) {
        hote.style.display = 'block';
        ecrireStockage(CLE_MASQUE, '0');
        chargerPosition();
      } else {
        hote.style.display = 'none';
        ecrireStockage(CLE_MASQUE, '1');
      }
    }
  });

  async function lancerSynchro(auto) {
    if (enCours) return;
    enCours = true;
    btn.disabled = true;
    txt.textContent = '⏳ Synchro complète…';
    try {
      const rep = await appelLocal('POST', '/guidetv/cafeyn/synchroniser', {}, 75000);
      if (rep && rep.ok) {
        txt.textContent = `✓ ${rep.nb_magazines || 0} mag · ${rep.nb_journaux || 0} journaux`;
      } else if (!auto) {
        txt.textContent = '⚠ ' + ((rep && rep.erreur) || 'Erreur');
      }
    } catch (_) {
      if (!auto) txt.textContent = '⚠ Service local HS';
    } finally {
      enCours = false;
      btn.disabled = false;
    }
  }

  btn.addEventListener('click', function () {
    if (Date.now() < bloquerClicJusqua) return;
    lancerSynchro(false);
  });

  function majUiModeLectureAuto(forceActif) {
    if (!btnLectureAuto) return;
    const actif = (typeof forceActif === 'boolean') ? forceActif : (lireStockage(CLE_LECTURE_AUTO) !== '0');
    btnLectureAuto.classList.toggle('actif', actif);
    btnLectureAuto.textContent = actif ? '📖 Auto' : '📖 Off';
    btnLectureAuto.title = actif
      ? 'Mode lecture automatique Cafeyn : ON (cliquer ou Alt+Maj+L pour désactiver)'
      : 'Mode lecture automatique Cafeyn : OFF (cliquer ou Alt+Maj+L pour activer)';
  }

  if (btnLectureAuto) {
    majUiModeLectureAuto();
    btnLectureAuto.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() < bloquerClicJusqua) return;
      if (window.__nmCafeynModeLectureAutoCharge) {
        window.dispatchEvent(new CustomEvent('nm-cafeyn-mode-lecture-toggle'));
      } else {
        const suiv = lireStockage(CLE_LECTURE_AUTO) === '0';
        ecrireStockage(CLE_LECTURE_AUTO, suiv ? '1' : '0');
        majUiModeLectureAuto(suiv);
        window.dispatchEvent(new CustomEvent('nm-cafeyn-mode-lecture-change', { detail: { actif: suiv } }));
      }
    });
  }

  window.addEventListener('nm-cafeyn-mode-lecture-change', function (e) {
    const val = (e && e.detail && typeof e.detail.actif === 'boolean') ? e.detail.actif : undefined;
    majUiModeLectureAuto(val);
  });

  // Vérifier l'état au chargement ; synchro auto uniquement hors lecteur (/fr/reader/) si cache vide ou > 12 h
  const estDansLecteur = /\/reader\//i.test(location.pathname);
  appelLocal('GET', '/guidetv/cafeyn/etat', null, 6000)
    .then(function (rep) {
      if (rep && rep.ok && rep.total > 0) {
        txt.textContent = `${rep.nb_magazines || 0} mag · ${rep.nb_journaux || 0} journaux`;
        const ageSec = (Date.now() / 1000) - Number(rep.maj_ts || 0);
        if (!estDansLecteur && ageSec > 12 * 3600) {
          lancerSynchro(true);
        }
      } else if (!estDansLecteur) {
        lancerSynchro(true);
      } else {
        txt.textContent = 'Synchro';
      }
    })
    .catch(function () {
      txt.textContent = 'Synchro';
    });
})();
