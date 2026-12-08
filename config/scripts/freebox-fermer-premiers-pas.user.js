// ==UserScript==
// @name         Freebox OS — Fermer « Premiers pas » automatiquement
// @namespace    https://navigateur.maison/
// @version      1.0
// @description  Ferme automatiquement la fenêtre « Premiers pas / Bienvenue dans votre Freebox » qui réapparaît lors de la connexion automatique API (X-Fbx-App-Auth).
// @author       Navigateur Maison
// @match        http://mafreebox.freebox.fr/*
// @match        https://mafreebox.freebox.fr/*
// @match        http://192.168.1.254/*
// @match        https://192.168.1.254/*
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  function fermerPremiersPas() {
    const fenetres = document.querySelectorAll('.x-window, [role="dialog"]');
    for (const w of fenetres) {
      const txt = (w.innerText || '').trim();
      if (!/Premiers pas/i.test(txt) || !/Bienvenue dans votre Freebox/i.test(txt)) continue;

      // Cliquer sur le bouton « Fermer » ou la croix ExtJS de la fenêtre
      const cibleBtn = Array.from(w.querySelectorAll('a, button, .x-btn, [role="button"]')).find((el) => {
        const t = (el.innerText || '').trim().toLowerCase();
        return t === 'fermer' || t.startsWith('fermer ');
      });
      const croix = w.querySelector('.x-tool-close, .x-tool-img.x-tool-close');
      if (cibleBtn) {
        cibleBtn.click();
        return true;
      }
      if (croix) {
        croix.click();
        return true;
      }
      w.style.display = 'none';
      return true;
    }
    return false;
  }

  if (fermerPremiersPas()) return;

  const obs = new MutationObserver(() => {
    if (fermerPremiersPas()) {
      obs.disconnect();
    }
  });
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
  }
  const timer = setInterval(() => {
    if (fermerPremiersPas()) {
      clearInterval(timer);
      obs.disconnect();
    }
  }, 400);
  setTimeout(() => {
    clearInterval(timer);
    obs.disconnect();
  }, 15000);
})();
