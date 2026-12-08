// ==UserScript==
// @name YouTube Sans Pub
// @description Supprime et saute instantanément les publicités vidéo et bannières sur YouTube.
// @version 1.0.0
// @match *://*.youtube.com/*
// @run-at document-start
// @world MAIN
// ==/UserScript==

(function () {
  'use strict';

  // 1. Injection CSS pour masquer immédiatement les encarts publicitaires
  const style = document.createElement('style');
  style.id = 'maison-anti-pub-yt';
  style.textContent = `
    ytd-ad-slot-renderer,
    #masthead-ad,
    ytd-banner-promo-renderer,
    ytd-in-feed-ad-layout-renderer,
    ytd-statement-banner-renderer,
    .ytp-ad-overlay-container,
    .ytp-ad-message-container,
    ytd-promoted-video-renderer,
    ytd-display-ad-renderer,
    #player-ads,
    tp-yt-paper-dialog:has(#feedback),
    ytd-enforcement-message-view-model {
      display: none !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  // 2. Nettoyage de l'objet ytInitialPlayerResponse
  function nettoyerDonnees(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    delete obj.adPlacements;
    delete obj.playerAds;
    delete obj.adSlots;
    return obj;
  }

  let playerResponse = window.ytInitialPlayerResponse;
  Object.defineProperty(window, 'ytInitialPlayerResponse', {
    configurable: true,
    enumerable: true,
    get() { return playerResponse; },
    set(val) { playerResponse = nettoyerDonnees(val); }
  });

  // Interception de JSON.parse pour nettoyer les réponses reçues en cours de lecture
  const parseOriginal = JSON.parse;
  JSON.parse = function (...args) {
    const res = parseOriginal.apply(this, args);
    return nettoyerDonnees(res);
  };

  // 3. Surveillance active du lecteur vidéo pour sauter les pubs vidéo instantanément
  function surveillerLecteur() {
    const video = document.querySelector('video.html5-main-video');
    const player = document.querySelector('#movie_player') || document.querySelector('.html5-video-player');

    if (player && video) {
      const estPub = player.classList.contains('ad-showing') ||
                     player.classList.contains('ad-interrupting') ||
                     document.querySelector('.ytp-ad-player-overlay');

      if (estPub) {
        video.muted = true;
        video.playbackRate = 16.0;
        if (Number.isFinite(video.duration) && video.duration > 0) {
          video.currentTime = video.duration;
        }

        const boutonsSkip = [
          '.ytp-ad-skip-button',
          '.ytp-ad-skip-button-modern',
          '.ytp-skip-ad-button',
          '.ytp-ad-skip-button-slot button',
          'button.ytp-ad-skip-button-modern'
        ];
        for (const sel of boutonsSkip) {
          const btn = document.querySelector(sel);
          if (btn) {
            btn.click();
            break;
          }
        }
      }
    }

    // Gestion du popup anti-bloqueur éventuel
    const popupBloqueur = document.querySelector('ytd-enforcement-message-view-model');
    if (popupBloqueur) {
      const modal = popupBloqueur.closest('tp-yt-paper-dialog') || popupBloqueur;
      modal.remove();
      if (video && video.paused) {
        video.play().catch(() => {});
      }
    }
  }

  setInterval(surveillerLecteur, 250);
})();
