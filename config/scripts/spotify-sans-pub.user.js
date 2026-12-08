// ==UserScript==
// @name         Spotify Sans Pub
// @namespace    https://navigateur.maison/
// @version      1.0.0
// @description  Suppression des publicités et bannières sur Spotify Web Player (lecture continue sans interruption)
// @author       Navigateur Maison
// @match        https://open.spotify.com/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  // Masquage des bannières visuelles et boutons de surclassement
  if (typeof GM_addStyle === 'function') {
    GM_addStyle(`
      div[data-testid="ad-banner"],
      .Root__top-bar-ad,
      [aria-label="Publicité"],
      [aria-label="Advertisement"],
      .upgrade-button,
      button[title="Passer à Premium"],
      a[href*="/premium"] {
        display: none !important;
      }
    `);
  }

  let audioMuted = false;
  let volumePrecedent = 1.0;

  function gererPublicite() {
    try {
      // Détection de l'élément audio de Spotify
      const audios = document.querySelectorAll('audio, video');
      const widget = document.querySelector('[data-testid="now-playing-widget"]');
      const titreEnCours = widget ? (widget.textContent || '').toLowerCase() : '';

      const estPub = titreEnCours.includes('publicité') ||
                    titreEnCours.includes('advertisement') ||
                    document.querySelector('[data-testid="track-info-advertiser"]');

      audios.forEach(function (media) {
        if (estPub) {
          if (!audioMuted) {
            volumePrecedent = media.volume || 1.0;
            media.volume = 0;
            media.muted = true;
            audioMuted = true;
          }
          // Accélération de l'annonce publicitaire pour la finir immédiatement
          try {
            media.playbackRate = 16.0;
            if (media.duration && !isNaN(media.duration)) {
              media.currentTime = media.duration;
            }
          } catch (e) {}
        } else if (audioMuted) {
          // Rétablissement du son dès la reprise du morceau
          media.playbackRate = 1.0;
          media.muted = false;
          media.volume = volumePrecedent;
          audioMuted = false;
        }
      });

      // Fermeture automatique des fenêtres contextuelles d'incitation Premium
      const boutonFermer = document.querySelector('[data-testid="banner-container"] button, div[role="dialog"] button[aria-label="Fermer"]');
      if (boutonFermer) {
        boutonFermer.click();
      }
    } catch (err) {
      // Ignorer les erreurs silencieusement
    }
  }

  // Surveillance continue toutes les 500 ms
  setInterval(gererPublicite, 500);
})();
