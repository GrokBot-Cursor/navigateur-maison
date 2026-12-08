// ==UserScript==
// @name         Cafeyn — Mode Lecture Automatique
// @namespace    NavigateurMaison
// @version      1.0.0
// @description  Détecte le bouton Mode lecture / Mode article sur Cafeyn et l'active automatiquement à l'ouverture d'une publication.
// @author       Navigateur Maison
// @match        https://www.cafeyn.co/*
// @grant        none
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;
  if (window.__nmCafeynModeLectureAutoCharge) return;
  window.__nmCafeynModeLectureAutoCharge = true;

  const CLE_AUTO = 'nm_cafeyn_mode_lecture_auto_v1';
  const DELAI_VERIF_MS = 500;
  const DELAI_RETRY_MS = 700;
  const MAX_TENTATIVES = 4;

  const issuesTraitees = new Set();
  const issuesDesactiveesManuellement = new Set();

  let dernierChemin = '';
  let timerActivation = null;
  let timerToast = null;
  let tentativeEnCours = false;
  let tokenRun = 0;

  function lireActif() {
    try {
      return window.localStorage.getItem(CLE_AUTO) !== '0';
    } catch (_) {
      return true;
    }
  }

  function ecrireActif(actif) {
    try {
      window.localStorage.setItem(CLE_AUTO, actif ? '1' : '0');
    } catch (_) {}
    try {
      window.dispatchEvent(new CustomEvent('nm-cafeyn-mode-lecture-change', {
        detail: { actif: Boolean(actif) }
      }));
    } catch (_) {}
  }

  function estDansLecteurCafeyn() {
    return /\/reader\//i.test(location.pathname || '');
  }

  function estElementVisible(el, minW, minH) {
    if (!el || !el.isConnected) return false;
    const cs = getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.1) {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width >= (minW || 1) && r.height >= (minH || 1);
  }

  function estSplashVisible() {
    const splashes = document.querySelectorAll('.or-splashscreen');
    for (let i = 0; i < splashes.length; i++) {
      const sp = splashes[i];
      if (!sp.isConnected) continue;
      if (sp.classList.contains('or-splashscreen-hidden')) continue;
      if (estElementVisible(sp, 50, 50)) return true;
    }
    return false;
  }

  function estModeLectureActif() {
    // 1. Vue article texte ouverte au premier plan
    const articles = document.querySelectorAll('.or-article-container .ac-article, .ac-article');
    for (let i = 0; i < articles.length; i++) {
      if (estElementVisible(articles[i], 120, 80)) return true;
    }

    // 2. Liste d'articles (.or-summary-pages / .or-articlecard) réellement devant le scan (.or-page)
    const cartes = Array.from(document.querySelectorAll('.or-articlecard'));
    const auMoinsUneCarteVisible = cartes.some(function (c) {
      if (!estElementVisible(c, 80, 30)) return false;
      const r = c.getBoundingClientRect();
      return r.bottom > 40 && r.top < window.innerHeight - 20 && r.right > 20 && r.left < window.innerWidth - 20;
    });
    if (!auMoinsUneCarteVisible) return false;

    const w = Math.max(window.innerWidth || 0, 300);
    const h = Math.max(window.innerHeight || 0, 300);
    const points = [
      [Math.round(w * 0.35), Math.round(h * 0.45)],
      [Math.round(w * 0.5), Math.round(h * 0.5)],
      [Math.round(w * 0.65), Math.round(h * 0.55)]
    ];
    for (let i = 0; i < points.length; i++) {
      const topEl = document.elementFromPoint(points[i][0], points[i][1]);
      if (topEl && topEl.closest('.or-summary-pages, .or-summary, .or-articlecard')) {
        return true;
      }
    }
    return false;
  }

  function trouverBoutonModeLecture() {
    // Sélecteur prioritaire du bouton flottant Mode lecture / Smart Reading Cafeyn
    const prioritaires = Array.from(document.querySelectorAll('.or-floatingbutton, button.or-floatingbutton, [class*="or-floatingbutton"]'));
    for (let i = 0; i < prioritaires.length; i++) {
      const btn = prioritaires[i];
      if (btn.closest('#nm-cafeyn-sync-host, #nm-cafeyn-lecture-toast, #nm-xai-voice-host, .nm-hp-btn-groupe')) continue;
      if (btn.closest('.ac-articlebutton, [class*="articlebutton"]')) continue;
      if (estElementVisible(btn, 24, 24)) return btn;
    }

    // Fallback dans le lecteur Cafeyn sur les attributs sémantiques
    const conteneur = document.querySelector('.or-reader, .or-app') || document.body;
    if (!conteneur) return null;
    const candidats = Array.from(conteneur.querySelectorAll('button, [role="button"]'));
    const reMotCle = /(lecture|article|smart|summary|sommaire)/i;
    for (let i = 0; i < candidats.length; i++) {
      const b = candidats[i];
      if (b.closest('#nm-cafeyn-sync-host, #nm-cafeyn-lecture-toast, #nm-xai-voice-host, .nm-hp-btn-groupe')) continue;
      if (b.matches('.ac-articlebutton, [class*="articlebutton"]') || b.closest('.ac-articlebutton, [class*="articlebutton"]')) continue;
      if (!estElementVisible(b, 24, 24)) continue;
      const meta = [
        b.getAttribute('aria-label') || '',
        b.getAttribute('title') || '',
        b.getAttribute('data-testid') || '',
        typeof b.className === 'string' ? b.className : ''
      ].join(' ');
      if (reMotCle.test(meta)) return b;
    }
    return null;
  }

  function afficherToast(message, avecBoutonDesactiver) {
    let host = document.getElementById('nm-cafeyn-lecture-toast');
    if (!host) {
      host = document.createElement('div');
      host.id = 'nm-cafeyn-lecture-toast';
      host.style.cssText = 'position:fixed; right:18px; bottom:18px; z-index:2147483641; pointer-events:none;';
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.innerHTML = `
        <style>
          .toast {
            pointer-events: auto;
            display: inline-flex;
            align-items: center;
            gap: 10px;
            background: rgba(22, 24, 28, 0.94);
            border: 1px solid rgba(56, 189, 248, 0.55);
            color: #e7e9ea;
            border-radius: 999px;
            padding: 8px 12px;
            font: 600 12px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
          }
          .btn-off {
            background: rgba(239, 68, 68, 0.16);
            border: 1px solid rgba(239, 68, 68, 0.45);
            color: #fca5a5;
            border-radius: 999px;
            padding: 4px 9px;
            font: 700 11px/1 inherit;
            cursor: pointer;
          }
          .btn-off:hover {
            background: #dc2626;
            color: #ffffff;
            border-color: #dc2626;
          }
        </style>
        <div class="toast" id="toast-box">
          <span id="toast-msg"></span>
          <button type="button" class="btn-off" id="toast-btn-off" hidden>Désactiver</button>
        </div>
      `;
      (document.body || document.documentElement).appendChild(host);
      const btnOff = shadow.getElementById('toast-btn-off');
      if (btnOff) {
        btnOff.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          ecrireActif(false);
          const ch = location.pathname || '';
          if (ch) issuesDesactiveesManuellement.add(ch);
          afficherToast('Mode lecture automatique désactivé (Alt+Maj+L)', false);
        });
      }
    }

    const msgEl = host.shadowRoot && host.shadowRoot.getElementById('toast-msg');
    const btnOff = host.shadowRoot && host.shadowRoot.getElementById('toast-btn-off');
    if (msgEl) msgEl.textContent = message;
    if (btnOff) btnOff.hidden = !avecBoutonDesactiver;
    host.style.display = 'block';

    clearTimeout(timerToast);
    timerToast = setTimeout(function () {
      if (host) host.style.display = 'none';
    }, 3500);
  }

  async function attendreMs(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function executerActivation(cheminCible) {
    if (tentativeEnCours) return;
    if (!lireActif() || !estDansLecteurCafeyn()) return;
    if (issuesTraitees.has(cheminCible) || issuesDesactiveesManuellement.has(cheminCible)) return;

    const monToken = ++tokenRun;
    tentativeEnCours = true;
    try {
      for (let essai = 0; essai < MAX_TENTATIVES; essai++) {
        if (monToken !== tokenRun) return;
        if (!lireActif() || (location.pathname || '') !== cheminCible) return;
        if (issuesDesactiveesManuellement.has(cheminCible)) return;

        if (estModeLectureActif()) {
          issuesTraitees.add(cheminCible);
          return;
        }

        if (!estSplashVisible()) {
          const btn = trouverBoutonModeLecture();
          if (btn) {
            btn.click();
            await attendreMs(DELAI_VERIF_MS);
            if (monToken !== tokenRun || (location.pathname || '') !== cheminCible) return;
            if (estModeLectureActif()) {
              issuesTraitees.add(cheminCible);
              afficherToast('📖 Mode lecture activé automatiquement', true);
              return;
            }
          }
        }

        if (essai < MAX_TENTATIVES - 1) {
          await attendreMs(DELAI_RETRY_MS);
        }
      }
      // Marquer l'issue comme traitée après épuisement des tentatives pour éviter toute boucle
      if ((location.pathname || '') === cheminCible) {
        issuesTraitees.add(cheminCible);
      }
    } finally {
      if (monToken === tokenRun) {
        tentativeEnCours = false;
      }
    }
  }

  function planifierVerification(delaiMs) {
    if (!estDansLecteurCafeyn() || !lireActif()) return;
    const ch = location.pathname || '';
    if (!ch || issuesTraitees.has(ch) || issuesDesactiveesManuellement.has(ch)) return;
    clearTimeout(timerActivation);
    timerActivation = setTimeout(function () {
      executerActivation(ch);
    }, typeof delaiMs === 'number' ? delaiMs : 350);
  }

  function verifierChangementRoute() {
    const ch = location.pathname || '';
    if (ch !== dernierChemin) {
      dernierChemin = ch;
      tokenRun += 1;
      tentativeEnCours = false;
      clearTimeout(timerActivation);
      if (estDansLecteurCafeyn() && lireActif() && !issuesTraitees.has(ch) && !issuesDesactiveesManuellement.has(ch)) {
        planifierVerification(450);
      }
    } else if (estDansLecteurCafeyn() && lireActif() && !issuesTraitees.has(ch) && !issuesDesactiveesManuellement.has(ch) && !tentativeEnCours) {
      planifierVerification(300);
    }
  }

  // Enregistrement du retour manuel utilisateur en mode page scannée (anti-boucle)
  document.addEventListener('click', function (e) {
    if (!e || !e.isTrusted || !estDansLecteurCafeyn()) return;
    const cible = e.target && e.target.closest
      ? e.target.closest('.or-floatingbutton, [class*="or-floatingbutton"], .ac-topbar button, .ac-topbar [role="button"], .or-topbar button, .or-topbar [role="button"]')
      : null;
    if (!cible) return;
    if (cible.closest('#nm-cafeyn-sync-host, #nm-cafeyn-lecture-toast, #nm-xai-voice-host')) return;
    if (estModeLectureActif()) {
      const ch = location.pathname || '';
      if (ch) {
        issuesDesactiveesManuellement.add(ch);
        issuesTraitees.add(ch);
      }
    }
  }, true);

  // Suivi complet de la navigation SPA Cafeyn
  const wrapHistory = function (fnOrig) {
    return function () {
      const ret = fnOrig.apply(this, arguments);
      setTimeout(verifierChangementRoute, 60);
      return ret;
    };
  };
  try {
    if (history && typeof history.pushState === 'function') {
      history.pushState = wrapHistory(history.pushState);
    }
    if (history && typeof history.replaceState === 'function') {
      history.replaceState = wrapHistory(history.replaceState);
    }
  } catch (_) {}
  window.addEventListener('popstate', function () {
    setTimeout(verifierChangementRoute, 60);
  });
  setInterval(verifierChangementRoute, 600);

  // Raccourci Alt+Maj+L pour activer / désactiver le mode lecture automatique
  function basculerModeAuto() {
    const nouveau = !lireActif();
    ecrireActif(nouveau);
    afficherToast(
      nouveau ? '📖 Mode lecture automatique : ON (Alt+Maj+L)' : '📖 Mode lecture automatique : OFF (Alt+Maj+L)',
      false
    );
    if (nouveau && estDansLecteurCafeyn()) {
      const ch = location.pathname || '';
      if (ch && !issuesDesactiveesManuellement.has(ch)) {
        issuesTraitees.delete(ch);
        planifierVerification(200);
      }
    }
  }

  window.addEventListener('keydown', function (e) {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'l' || e.key === 'L' || e.code === 'KeyL')) {
      e.preventDefault();
      basculerModeAuto();
    }
  });

  window.addEventListener('nm-cafeyn-mode-lecture-toggle', function () {
    basculerModeAuto();
  });

  // Observation légère du montage du lecteur Svelte
  const obs = new MutationObserver(function () {
    if (!estDansLecteurCafeyn() || !lireActif()) return;
    const ch = location.pathname || '';
    if (!ch || issuesTraitees.has(ch) || issuesDesactiveesManuellement.has(ch) || tentativeEnCours) return;
    planifierVerification(300);
  });
  obs.observe(document.body || document.documentElement, { childList: true, subtree: true });

  // Émettre l'état initial et lancer une première détection si déjà dans /reader/
  ecrireActif(lireActif());
  verifierChangementRoute();
})();
