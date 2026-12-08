// ==UserScript==
// @name         VOD Confort — Muet automatique pendant les coupures pub
// @namespace    NavigateurMaison
// @version      1.0.0
// @description  Coupe automatiquement le son et tamise l'écran pendant les coupures publicitaires sur Free TV / OQEE, Pluto TV, Rakuten TV, Molotov, TF1+ et M6+, puis rétablit le son dès la reprise du programme (sans bloquer ni contourner le lecteur).
// @author       Navigateur Maison
// @match        https://tv.free.fr/*
// @match        https://*.oqee.tv/*
// @match        https://pluto.tv/*
// @match        https://*.pluto.tv/*
// @match        https://www.rakuten.tv/*
// @match        https://app.molotov.tv/*
// @match        https://www.tf1.fr/*
// @match        https://www.m6plus.fr/*
// @grant        none
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;

  let enPub = false;
  let muteParScript = false;
  let ignoreParUtilisateur = false;
  let badgeEl = null;
  let videosTamisees = new Set();

  function assurerBadge() {
    if (badgeEl && badgeEl.isConnected) return badgeEl;
    badgeEl = document.createElement('div');
    badgeEl.id = 'nm-vod-muet-badge';
    badgeEl.style.cssText = 'position:fixed; top:14px; left:50%; transform:translateX(-50%); z-index:2147483646; display:none; align-items:center; gap:8px; background:rgba(34,34,37,0.95); color:#ffffff; border:1px solid rgba(255,255,255,0.16); border-radius:999px; padding:6px 12px; font:600 12px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif; box-shadow:0 10px 28px rgba(0,0,0,0.6); backdrop-filter:blur(12px);';
    badgeEl.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg><span>Coupure pub — son coupé</span><button type="button" id="nm-vod-retablir" style="height:24px; padding:0 9px; border-radius:999px; border:1px solid rgba(255,255,255,0.18); background:#3a3a3d; color:#fff; font:600 11px system-ui,sans-serif; cursor:pointer;">Rétablir</button>';
    (document.fullscreenElement || document.documentElement).appendChild(badgeEl);
    badgeEl.querySelector('#nm-vod-retablir').addEventListener('click', function () {
      ignoreParUtilisateur = true;
      retablirLecture();
    });
    return badgeEl;
  }

  function estIndicateurPubVisible() {
    // 1. Sélecteurs courants de bandeaux publicitaires visibles dans les lecteurs VOD
    const sels = [
      '[class*="ad-countdown" i]',
      '[class*="ad-badge" i]',
      '[class*="ad-label" i]',
      '[class*="ad-indicator" i]',
      '[class*="ad-break" i]',
      '[class*="adBreak" i]',
      '[class*="ad-overlay" i]',
      '[data-testid*="ad-badge" i]',
      '[data-testid*="ad-countdown" i]',
      '[data-testid*="advertisement" i]',
      '.ad-showing',
      '.vjs-ad-playing'
    ];
    for (let i = 0; i < sels.length; i++) {
      const el = document.querySelector(sels[i]);
      if (el) {
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        if (r.width > 12 && r.height > 10 && st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity || '1') > 0.05) {
          return true;
        }
      }
    }

    // 2. Détection visuelle d'un court bandeau texte « Publicité » / « Annonce » superposé au lecteur vidéo
    const videos = Array.from(document.querySelectorAll('video')).filter(function (v) {
      const r = v.getBoundingClientRect();
      return r.width >= 260 && r.height >= 150 && !v.paused;
    });
    if (!videos.length) return false;
    const vRect = videos[0].getBoundingClientRect();

    const candidats = document.querySelectorAll('span, div, p');
    for (let i = 0; i < candidats.length; i++) {
      const el = candidats[i];
      if (el.childElementCount > 2) continue;
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 42) continue;
      if (!/^(?:publicit[eé]|annonce|pub\s*[•·:\-\d]|ad\s*\d+\s*\/\s*\d+|sponsor)/i.test(txt)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 15 || r.height < 10) continue;
      // Doit être superposé dans le cadre du lecteur vidéo
      if (r.left >= vRect.left - 10 && r.right <= vRect.right + 10 && r.top >= vRect.top - 10 && r.bottom <= vRect.bottom + 10) {
        return true;
      }
    }
    return false;
  }

  function appliquerMuetPub() {
    const videos = document.querySelectorAll('video');
    videos.forEach(function (v) {
      if (!v.muted) {
        v.dataset.nmEtaitNonMuet = '1';
        v.muted = true;
        muteParScript = true;
      }
      if (!videosTamisees.has(v)) {
        v.dataset.nmFiltreOrig = v.style.filter || '';
        v.style.filter = 'brightness(0.22)';
        videosTamisees.add(v);
      }
    });
    const b = assurerBadge();
    const cibleParent = document.fullscreenElement || document.documentElement;
    if (b.parentNode !== cibleParent) cibleParent.appendChild(b);
    b.style.display = 'flex';
  }

  function retablirLecture() {
    const videos = document.querySelectorAll('video');
    videos.forEach(function (v) {
      if (muteParScript && v.dataset.nmEtaitNonMuet === '1') {
        v.muted = false;
        delete v.dataset.nmEtaitNonMuet;
      }
      if (videosTamisees.has(v)) {
        v.style.filter = v.dataset.nmFiltreOrig || '';
        delete v.dataset.nmFiltreOrig;
        videosTamisees.delete(v);
      }
    });
    muteParScript = false;
    if (badgeEl) badgeEl.style.display = 'none';
  }

  setInterval(function () {
    const pubMaintenant = estIndicateurPubVisible();
    if (pubMaintenant) {
      if (!enPub) {
        enPub = true;
        ignoreParUtilisateur = false;
      }
      if (!ignoreParUtilisateur) {
        appliquerMuetPub();
      }
    } else if (enPub) {
      enPub = false;
      ignoreParUtilisateur = false;
      retablirLecture();
    }
  }, 500);
})();
