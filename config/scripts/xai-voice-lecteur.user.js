// ==UserScript==
// @name         Lecteur Vocal xAI Studio (Sélection, Petit HP, Page entière & REC Auto/Zone + Infos Flux)
// @namespace    NavigateurMaison
// @version      1.8.8
// @description  Intègre le bouton HP rouge « Lire la page », la compatibilité avec les bulles OCR multi-voix, la file d'attente d'articles mémorisés, le rabat latéral portefeuille, le mini-lecteur vocal et l'enregistreur vidéo/audio avec détection du lecteur, infos flux (résolution, débit Mbps) et chrono 5s.
// @author       Navigateur Maison
// @match        *://*/*
// @match        file:///*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  // Ne pas s'afficher sur xAI Studio lui-même ni dans les iframes
  if (window.self !== window.top) return;
  if (/^console\.x\.ai$/i.test(location.hostname)) return;

  const SERVICE_URL = 'http://127.0.0.1:9223';
  const SVG_HP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0;"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
  const SVG_HP_DOCK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
  const SVG_MIC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>';
  const SVG_PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style="display:block;margin-left:2px;"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const SVG_PAUSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style="display:block;"><rect x="6" y="4" width="4.2" height="16" rx="1.4"/><rect x="13.8" y="4" width="4.2" height="16" rx="1.4"/></svg>';
  const SVG_STOP = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" style="display:block;"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  const SVG_REC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="display:block;"><circle cx="12" cy="12" r="6.5"/></svg>';
  const SVG_MINI = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M4.5 16.5a7.5 7.5 0 0 1 15 0z"/><path d="M9 11.5c.8-1.2 1.8-1.8 3-1.8s2.2.6 3 1.8"/></svg>';
  const SVG_FILE_LISTE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="14" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><polygon points="16 15 22 18.5 16 22 16 15" fill="currentColor" stroke="none"/></svg>';
  const SVG_POUBELLE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
  const SVG_SPEAK = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><circle cx="9.5" cy="8.5" r="3.5"/><path d="M4.5 19.5c0-3.2 2.2-5 5-5s5 1.8 5 5"/><path d="M16.5 8.5a4 4 0 0 1 0 5.5"/><path d="M19.2 6a7.5 7.5 0 0 1 0 10.5"/></svg>';
  const SVG_CC = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><line x1="8" y1="9.5" x2="16" y2="9.5"/><line x1="8" y1="12.5" x2="14" y2="12.5"/><line x1="8" y1="15.5" x2="12.5" y2="15.5"/></svg>';
  const SVG_CLOSE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="display:block;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const SVG_CHEVRON_UP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="18 15 12 9 6 15"/></svg>';
  const SVG_CHEVRON_DOWN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="6 9 12 15 18 9"/></svg>';
  const SVG_FOLD_RIGHT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>';
  const SVG_UNFOLD_LEFT = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="15 18 9 12 15 6"/></svg>';
  const VOIX_DEFAUT = [
    { nom: 'Google Femme — Français', langue: 'French', moteur: 'google' },
    { nom: 'Google Homme — Français', langue: 'French', moteur: 'google' },
    { nom: 'Google Femme — Canadien', langue: 'French (CA)', moteur: 'google' },
    { nom: 'Google Homme — Canadien', langue: 'French (CA)', moteur: 'google' },
    { nom: 'Google Femme — US', langue: 'English (US)', moteur: 'google' },
    { nom: 'Google Homme — US', langue: 'English (US)', moteur: 'google' }
  ];

  let configVoix = {
    voix_fr: 'Google Femme — Français',
    voix_en: 'Google Femme — US',
    voix_liste: VOIX_DEFAUT
  };
  let texteSelectionne = '';
  let dernierTexteLu = '';
  let texteSurvol = '';
  let blocSurvol = null;
  let menuOuvert = false;
  let timerSelection = null;
  let timerMasquerHp = null;

  // Options d'enchaînement automatique & visibilité permanente des petits micros/haut-parleurs
  let autoEnchainer = localStorage.getItem('nm_xai_auto_enchainer') === '1';
  let hpToujoursVisibles = localStorage.getItem('nm_hp_toujours_visibles') === '1';
  let dockPortefeuillePermanent = localStorage.getItem('nm_xai_portefeuille_perm') !== '0';
  let dockPortefeuilleActif = dockPortefeuillePermanent;
  let utilisateurADeplieCettePage = false;
  let elementEnCoursDeLecture = null;
  let boutonEnCoursDeLecture = null;

  // Appel sécurisé au service local (contourne CORS / Private Network Access)
  function appelService(methode, chemin, donnees, timeoutMs) {
    return new Promise(function (resolve, reject) {
      const urlCible = SERVICE_URL + chemin;
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: methode,
          url: urlCible,
          headers: { 'Content-Type': 'application/json' },
          data: donnees ? JSON.stringify(donnees) : undefined,
          timeout: timeoutMs || 60000,
          onload: function (res) {
            try {
              resolve(JSON.parse(res.responseText || '{}'));
            } catch (_) {
              reject(new Error('Réponse invalide du service local (HTTP ' + res.status + ')'));
            }
          },
          onerror: function () { reject(new Error('Service local inaccessible (127.0.0.1:9223)')); },
          ontimeout: function () { reject(new Error('Délai dépassé lors de la génération audio xAI')); }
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

  let configGeminiVoix = null;
  function geminiCafeynActif() {
    if (!configGeminiVoix || !/(^|\.)cafeyn\.co$/i.test(location.hostname)) return false;
    let local = null;
    try { local = localStorage.getItem('nm_cafeyn_gemini'); } catch (_) {}
    if (local === '1') return true;
    if (local === '0') return false;
    return !!configGeminiVoix.cafeyn_actif;
  }
  function chargerConfigGeminiVoix() {
    if (!/(^|\.)cafeyn\.co$/i.test(location.hostname)) return;
    appelService('GET', '/voix/gemini/config', null, 6000)
      .then(function (rep) { if (rep && rep.ok && rep.config) { configGeminiVoix = rep.config; try { remplirMenuVoix(); } catch (_) {} } })
      .catch(function () {});
  }
  function chargerConfigVoix() {
    chargerConfigGeminiVoix();
    appelService('GET', '/voix/xai/config', null, 6000)
      .then(function (rep) {
        if (rep && rep.ok && rep.config) {
          configVoix = rep.config;
          if (!Array.isArray(configVoix.voix_liste) || !configVoix.voix_liste.length) {
            configVoix.voix_liste = VOIX_DEFAUT;
          }
          remplirMenuVoix();
          if (typeof configVoix.dock_portefeuille_permanent === 'boolean') {
            dockPortefeuillePermanent = configVoix.dock_portefeuille_permanent;
            try {
              localStorage.setItem('nm_xai_portefeuille_perm', dockPortefeuillePermanent ? '1' : '0');
            } catch (_) {}
            if (typeof appliquerEtatPortefeuille === 'function') {
              appliquerEtatPortefeuille(utilisateurADeplieCettePage ? dockPortefeuilleActif : dockPortefeuillePermanent);
            }
          }
        }
      })
      .catch(function () {});
  }

  // Styles légers pour les petits boutons HP intégrés dans YouTube / X
  const styleInline = document.createElement('style');
  styleInline.textContent = `
    .nm-hp-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      width: 30px;
      height: 30px;
      padding: 0;
      margin-left: 6px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: #d1d5db;
      cursor: pointer;
      vertical-align: middle;
      transition: background 0.15s, color 0.15s, border-color 0.15s, transform 0.12s;
    }
    .nm-hp-inline:hover {
      background: rgba(29, 155, 240, 0.18);
      border-color: rgba(29, 155, 240, 0.65);
      color: #ffffff;
      transform: scale(1.06);
    }
    .nm-hp-inline.en-cours {
      color: #1d9bf0;
      border-color: #1d9bf0;
    }
  `;
  (document.head || document.documentElement).appendChild(styleInline);

  // Conteneur isolé via Shadow DOM pour la bulle de sélection, le petit HP au survol et le mini-lecteur
  const hote = document.createElement('div');
  hote.id = 'nm-xai-voice-host';
  hote.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; z-index:2147483647; pointer-events:none;';
  const shadow = hote.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
- { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      .hp-survol {
        position: fixed;
        display: none;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: #16181c;
        border: 1px solid #38444d;
        color: #e7e9ea;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.48);
        cursor: pointer;
        pointer-events: auto;
        padding: 0;
        transition: background 0.15s, border-color 0.15s, transform 0.12s;
      }
      .hp-survol.visible { display: inline-flex; }
      .hp-survol:hover {
        background: #1d9bf0;
        border-color: #1d9bf0;
        color: #fff;
        transform: scale(1.08);
      }

      .bulle {
        position: fixed;
        display: none;
        align-items: stretch;
        background: #16181c;
        border: 1px solid #38444d;
        border-radius: 999px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
        pointer-events: auto;
        overflow: visible;
        user-select: none;
      }
      .bulle.visible { display: inline-flex; }
      .bulle-btn {
        background: transparent;
        border: none;
        color: #f1f5f9;
        padding: 6px 11px;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border-radius: 999px 0 0 999px;
        transition: background 0.15s;
      }
      .bulle-btn:hover { background: #262b33; }
      .bulle-fleche {
        background: transparent;
        border: none;
        border-left: 1px solid #2f3336;
        color: #9ca3af;
        padding: 6px 9px;
        font-size: 11px;
        cursor: pointer;
        border-radius: 0 999px 999px 0;
        transition: background 0.15s, color 0.15s;
      }
      .bulle-fleche:hover { background: #262b33; color: #fff; }
      .menu-voix {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        min-width: 225px;
        max-height: 290px;
        overflow-y: auto;
        background: #16181c;
        border: 1px solid #38444d;
        border-radius: 10px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
        padding: 5px;
        display: none;
        flex-direction: column;
        gap: 2px;
      }
      .menu-voix.ouvert { display: flex; }
      .voix-item {
        background: transparent;
        border: none;
        color: #e7e9ea;
        text-align: left;
        padding: 7px 10px;
        border-radius: 7px;
        font-size: 12px;
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }
      .voix-item:hover { background: #262b33; }
      .voix-tag {
        font-size: 10px;
        color: #8b949e;
        background: #0d0f12;
        border: 1px solid #2f3336;
        padding: 1px 6px;
        border-radius: 999px;
        white-space: nowrap;
      }

      /* Barre verticale unifiée (Voix xAI + Sous-titres vidéo + REC) — style capsule gris & blanc */
      .dock-wrap {
        position: fixed;
        right: 14px;
        top: 50%;
        transform: translateY(-50%);
        display: none;
        align-items: center;
        gap: 10px;
        pointer-events: none;
        user-select: none;
        transition: right 0.18s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .dock-wrap.visible { display: flex; }
      .dock-wrap.portefeuille {
        right: 0;
        gap: 0;
      }
      .dock-wrap.portefeuille .dock-vert,
      .dock-wrap.portefeuille .lecteur {
        display: none !important;
      }
      .dock-languette {
        display: none;
        width: 12px;
        height: 68px;
        padding: 0;
        border-radius: 9px 0 0 9px;
        background: rgba(36, 36, 39, 0.92);
        border: 1px solid rgba(255, 255, 255, 0.24);
        border-right: 0;
        color: #e4e4e7;
        box-shadow: -2px 6px 18px rgba(0, 0, 0, 0.58);
        backdrop-filter: blur(10px);
        pointer-events: auto;
        cursor: pointer;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 4px;
        transition: width 0.15s ease, background 0.15s ease, border-color 0.15s ease;
        position: relative;
      }
      .dock-wrap.portefeuille .dock-languette {
        display: flex;
      }
      .dock-languette:hover {
        width: 18px;
        background: rgba(56, 56, 62, 0.98);
        border-color: rgba(255, 255, 255, 0.52);
        color: #ffffff;
      }
      .dock-languette-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: #60a5fa;
        display: none;
        box-shadow: 0 0 6px rgba(96, 165, 250, 0.85);
      }
      .dock-languette.perm .dock-languette-dot {
        display: block;
      }
      .dock-languette.lecture .dock-languette-dot {
        display: block;
        background: #22c55e;
        box-shadow: 0 0 7px rgba(34, 197, 94, 0.95);
      }
      .dock-languette.en-rec .dock-languette-dot {
        display: block;
        background: #ef4444;
        box-shadow: 0 0 7px rgba(239, 68, 68, 0.95);
      }
      .dock-close.perm-actif {
        color: #93c5fd;
        background: rgba(59, 130, 246, 0.18);
      }
      .lecteur-portefeuille {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-top: 7px;
        margin-top: 2px;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        font-size: 11px;
        color: #d4d4d8;
      }
      .lecteur-portefeuille-lbl {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        user-select: none;
      }
      .lecteur-portefeuille-lbl input {
        accent-color: #ffffff;
        cursor: pointer;
        margin: 0;
      }
      .dock-toast-flash {
        position: fixed;
        right: 22px;
        bottom: 22px;
        z-index: 2147483647;
        background: rgba(34, 34, 37, 0.96);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.22);
        border-radius: 999px;
        padding: 8px 14px;
        font-size: 12px;
        font-weight: 600;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.62);
        backdrop-filter: blur(12px);
        pointer-events: none;
        display: none;
      }
      .dock-toast-flash.visible { display: block; }

      .dock-vert {
        width: 54px;
        padding: 7px 6px;
        border-radius: 999px;
        background: rgba(36, 36, 39, 0.96);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.62);
        backdrop-filter: blur(14px);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 9px;
        pointer-events: auto;
      }
      .dock-btn {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: #3a3a3d;
        color: #ffffff;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        position: relative;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
      }
      .dock-btn:hover {
        background: #4e4e53;
        border-color: rgba(255, 255, 255, 0.34);
        transform: scale(1.04);
      }
      .dock-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
        transform: none;
      }
      .dock-btn.play-main {
        width: 42px;
        height: 42px;
        background: #3a3a3d;
        border-color: rgba(255, 255, 255, 0.18);
        color: #ffffff;
      }
      .dock-btn.play-main.pret,
      .dock-btn.actif {
        background: #ffffff;
        border-color: #ffffff;
        color: #18181b;
      }
      .dock-btn.play-main.pret:hover,
      .dock-btn.actif:hover {
        background: #e4e4e7;
        border-color: #e4e4e7;
      }
      .dock-btn.voix-avatar {
        background: #2f2f32;
        border: 1.5px solid rgba(255, 255, 255, 0.48);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.02em;
        color: #ffffff;
      }
      .dock-btn.voix-avatar.ouvert {
        background: #ffffff;
        border-color: #ffffff;
        color: #18181b;
      }

      /* Bouton Enregistrement Vidéo / Audio Onglet ou Zone (REC) + Menu */
      .rec-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .dock-btn.rec-dock {
        color: #fca5a5;
        border-color: rgba(248, 113, 113, 0.4);
      }
      .dock-btn.rec-dock:hover {
        background: #991b1b;
        border-color: #ffffff;
        color: #ffffff;
      }
      .dock-btn.rec-dock.en-cours {
        background: #dc2626;
        border-color: #ffffff;
        color: #ffffff;
        box-shadow: 0 0 0 2.5px rgba(239, 68, 68, 0.4), 0 4px 14px rgba(220, 38, 38, 0.6);
        animation: nmRecPulse 1.4s infinite;
      }
      .dock-tag.tag-rec {
        background: #7f1d1d;
        border-color: rgba(255, 255, 255, 0.42);
        color: #ffffff;
        font-size: 7.5px;
      }
      @keyframes nmRecPulse {
        0%, 100% { box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.45), 0 4px 14px rgba(220, 38, 38, 0.6); }
        50% { box-shadow: 0 0 0 5px rgba(239, 68, 68, 0.15), 0 4px 14px rgba(220, 38, 38, 0.8); }
      }
      .dock-vert.minimise .rec-wrap {
        display: none;
      }
      .dock-vert.minimise .rec-wrap.actif-min {
        display: inline-flex;
      }

      /* Menu choix REC + Encart infos flux (résolution, débit, FPS, audio) */
      .rec-menu {
        position: absolute;
        right: 52px;
        top: 50%;
        transform: translateY(-50%);
        background: rgba(20, 20, 24, 0.98);
        border: 1px solid rgba(255, 255, 255, 0.24);
        border-radius: 14px;
        padding: 8px;
        display: none;
        flex-direction: column;
        gap: 5px;
        min-width: 265px;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.78);
        backdrop-filter: blur(14px);
        pointer-events: auto;
        z-index: 2147483647;
      }
      .rec-menu.ouvert { display: flex; }
      .rec-flux-panel {
        background: #111114;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 9px;
        padding: 7px 10px;
        font-size: 11px;
        color: #d4d4d8;
        display: flex;
        flex-direction: column;
        gap: 3px;
        margin-bottom: 2px;
      }
      .rec-flux-panel[hidden] { display: none; }
      .rec-flux-titre {
        font-weight: 800;
        font-size: 10.5px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #93c5fd;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .rec-flux-grid {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 2px 8px;
        font-variant-numeric: tabular-nums;
      }
      .rec-flux-k { color: #a1a1aa; }
      .rec-flux-v { color: #ffffff; font-weight: 600; text-align: right; }

      .rec-menu-btn {
        background: transparent;
        border: none;
        color: #f4f4f5;
        font-size: 12px;
        font-weight: 600;
        padding: 8px 11px;
        border-radius: 8px;
        text-align: left;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        white-space: nowrap;
      }
      .rec-menu-btn[hidden] { display: none; }
      .rec-menu-btn:hover {
        background: #dc2626;
        color: #ffffff;
      }
      .rec-menu-btn.auto-vid {
        background: rgba(220, 38, 38, 0.16);
        border: 1px solid rgba(239, 68, 68, 0.42);
      }
      .rec-menu-btn.auto-vid:hover {
        background: #dc2626;
        border-color: #ffffff;
      }
      .rec-menu-badge {
        font-size: 10px;
        background: rgba(255, 255, 255, 0.14);
        padding: 2px 6px;
        border-radius: 999px;
      }

      /* Aperçu du cadre lecteur vidéo au survol du bouton */
      .rec-preview-box {
        position: fixed;
        border: 3px solid #ef4444;
        background: rgba(239, 68, 68, 0.12);
        box-shadow: 0 0 24px rgba(239, 68, 68, 0.55), inset 0 0 20px rgba(239, 68, 68, 0.25);
        border-radius: 6px;
        pointer-events: none;
        z-index: 2147483646;
        display: none;
      }
      .rec-preview-label {
        position: absolute;
        top: 10px;
        left: 10px;
        background: #dc2626;
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
        padding: 3px 9px;
        border-radius: 6px;
      }

      /* Compte à rebours géant 5s avant le démarrage de la capture */
      .rec-countdown-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        display: none;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }
      .rec-countdown-overlay.actif { display: flex; }
      .rec-countdown-card {
        background: rgba(20, 20, 24, 0.9);
        border: 2px solid #ef4444;
        border-radius: 24px;
        padding: 22px 36px;
        text-align: center;
        color: #ffffff;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.75);
        backdrop-filter: blur(10px);
        pointer-events: auto;
      }
      .rec-countdown-num {
        font-size: 64px;
        font-weight: 900;
        line-height: 1;
        color: #ef4444;
        margin-bottom: 6px;
      }
      .rec-countdown-txt {
        font-size: 13px;
        font-weight: 600;
        color: #e4e4e7;
        margin-bottom: 10px;
      }
      .rec-countdown-cancel {
        background: #3f3f46;
        border: 1px solid rgba(255,255,255,0.2);
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        padding: 4px 12px;
        border-radius: 999px;
        cursor: pointer;
      }
      .rec-countdown-cancel:hover { background: #dc2626; }

      /* Overlay de sélection de zone à enregistrer */
      .rec-zone-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        background: rgba(0, 0, 0, 0.45);
        cursor: crosshair;
        pointer-events: auto;
        display: none;
      }
      .rec-zone-overlay.actif { display: block; }
      .rec-zone-bandeau {
        position: fixed;
        top: 18px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(24, 24, 27, 0.96);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 999px;
        padding: 8px 18px;
        font-size: 13px;
        font-weight: 600;
        box-shadow: 0 10px 30px rgba(0,0,0,0.65);
        pointer-events: none;
        white-space: nowrap;
      }
      .rec-zone-box {
        position: fixed;
        border: 2px dashed #ef4444;
        background: rgba(239, 68, 68, 0.12);
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.38);
        pointer-events: none;
        display: none;
      }
      .rec-zone-dim {
        position: absolute;
        bottom: -24px;
        right: 0;
        background: #dc2626;
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 6px;
        white-space: nowrap;
      }

      .dock-tag {
        position: absolute;
        bottom: -2px;
        right: -2px;
        background: #1a1a1c;
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 999px;
        padding: 1px 4px;
        font-size: 8.5px;
        font-weight: 800;
        line-height: 1.1;
      }
      .dock-close {
        width: 34px;
        height: 30px;
        border: 0;
        background: transparent;
        color: #a1a1aa;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        border-radius: 999px;
        transition: color 0.14s, background 0.14s;
      }
      .dock-close:hover {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.1);
      }
      .dock-vert.minimise {
        gap: 4px;
        padding: 6px 6px 5px;
      }
      .dock-vert.minimise .dock-repliable {
        display: none;
      }

      /* Tiroir latéral détaillé (ouvert à la demande depuis la barre verticale) */
      .lecteur {
        width: 340px;
        max-width: calc(100vw - 90px);
        background: rgba(34, 34, 37, 0.97);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 16px;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(14px);
        color: #ffffff;
        pointer-events: auto;
        display: none;
        flex-direction: column;
        overflow: hidden;
      }
      .lecteur.ouvert { display: flex; }
      .lecteur-entete {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 10px 13px;
        background: #1c1c1e;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      .lecteur-titre {
        font-size: 12.5px;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 7px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }
      .lecteur-fermer {
        background: transparent;
        border: none;
        color: #a1a1aa;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 6px;
      }
      .lecteur-fermer:hover { background: #3a3a3d; color: #fff; }
      .lecteur-corps {
        padding: 11px 13px;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .lecteur-extrait {
        font-size: 12px;
        color: #d4d4d8;
        background: #1c1c1e;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        padding: 7px 10px;
        max-height: 62px;
        overflow: hidden;
        line-height: 1.4;
      }
      .lecteur-statut {
        font-size: 11.5px;
        color: #d4d4d8;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .lecteur-statut.err { color: #fca5a5; }
      .lecteur-statut.ok { color: #ffffff; }
      .spinner {
        width: 15px;
        height: 15px;
        border: 2px solid rgba(255, 255, 255, 0.25);
        border-top-color: #ffffff;
        border-radius: 50%;
        animation: nmSpin 0.8s linear infinite;
        flex-shrink: 0;
      }
      @keyframes nmSpin { to { transform: rotate(360deg); } }
      audio {
        width: 100%;
        height: 34px;
        outline: none;
      }
      .lecteur-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .lecteur-select {
        flex: 1;
        min-width: 145px;
        background: #323235;
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #ffffff;
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 11.5px;
        outline: none;
      }
      .lecteur-select option { background: #252527; color: #ffffff; }
      .lecteur-pilule {
        background: #3a3a3d;
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #ffffff;
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
      }
      .lecteur-pilule:hover { background: #4d4d52; }
      .lecteur-pilule:disabled { opacity: 0.45; cursor: not-allowed; }

      /* Bouton HP rouge Lire la page intégré dans la barre verticale principale */
      .dock-btn.hp-page-dock {
        background: #dc2626;
        border-color: rgba(255, 255, 255, 0.34);
        color: #ffffff;
        box-shadow: 0 4px 14px rgba(220, 38, 38, 0.45);
      }
      .dock-btn.hp-page-dock:hover {
        background: #b91c1c;
        border-color: #ffffff;
      }
      .dock-btn.hp-page-dock.actif,
      .dock-btn.hp-page-dock.chargement {
        background: #ef4444;
        border-color: #ffffff;
        color: #ffffff;
        box-shadow: 0 0 0 2.5px rgba(239, 68, 68, 0.35), 0 4px 14px rgba(220, 38, 38, 0.55);
      }
      .dock-btn.hp-page-dock.pause {
        background: #991b1b;
        border-color: rgba(255, 255, 255, 0.65);
        color: #ffffff;
      }
      .dock-tag.tag-page {
        background: #7f1d1d;
        border-color: rgba(255, 255, 255, 0.42);
        color: #ffffff;
        font-size: 7.5px;
      }
      .dock-btn.hp-page-stop-dock {
        width: 34px;
        height: 34px;
        background: #1c1c1e;
        border-color: rgba(239, 68, 68, 0.68);
        color: #fca5a5;
      }
      .dock-btn.hp-page-stop-dock[hidden] { display: none; }
      .dock-btn.hp-page-stop-dock:hover {
        background: #dc2626;
        border-color: #ffffff;
        color: #ffffff;
      }
      .dock-vert.minimise .dock-btn.hp-page-dock.actif,
      .dock-vert.minimise .dock-btn.hp-page-dock.chargement,
      .dock-vert.minimise .dock-btn.hp-page-dock.pause,
      .dock-vert.minimise .dock-btn.hp-file-dock:not([hidden]),
      .dock-vert.minimise .dock-btn.hp-file-vider-dock:not([hidden]) {
        display: inline-flex;
      }

      /* Bouton bleu Lire les articles mémorisés (file d'attente) */
      .dock-btn.hp-file-dock {
        background: #0284c7;
        border-color: rgba(255, 255, 255, 0.34);
        color: #ffffff;
        box-shadow: 0 4px 14px rgba(14, 165, 233, 0.42);
      }
      .dock-btn.hp-file-dock[hidden] { display: none; }
      .dock-btn.hp-file-dock:hover {
        background: #0369a1;
        border-color: #ffffff;
      }
      .dock-btn.hp-file-dock.actif,
      .dock-btn.hp-file-dock.chargement {
        background: #0ea5e9;
        border-color: #ffffff;
        color: #ffffff;
        box-shadow: 0 0 0 2.5px rgba(56, 189, 248, 0.38), 0 4px 14px rgba(14, 165, 233, 0.55);
      }
      .dock-btn.hp-file-dock.pause {
        background: #075985;
        border-color: rgba(255, 255, 255, 0.65);
        color: #ffffff;
      }
      .dock-tag.tag-file {
        background: #0c4a6e;
        border-color: rgba(255, 255, 255, 0.45);
        color: #ffffff;
        font-size: 8px;
      }

      /* Touche Poubelle pour vider les articles mémorisés directement depuis le dock */
      .dock-btn.hp-file-vider-dock {
        width: 34px;
        height: 34px;
        background: #1c1c1e;
        border-color: rgba(248, 113, 113, 0.58);
        color: #fca5a5;
      }
      .dock-btn.hp-file-vider-dock[hidden] { display: none; }
      .dock-btn.hp-file-vider-dock:hover {
        background: #dc2626;
        border-color: #ffffff;
        color: #ffffff;
      }

      /* Bloc Articles mémorisés dans le tiroir latéral */
      .lecteur-file-box {
        background: #1c1c1e;
        border: 1px solid rgba(56, 189, 248, 0.32);
        border-radius: 10px;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .lecteur-file-box[hidden] { display: none; }
      .lecteur-file-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11.5px;
        font-weight: 700;
        color: #bae6fd;
      }
      .lecteur-file-btns {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .lecteur-file-btn {
        background: #0ea5e9;
        border: 1px solid rgba(255, 255, 255, 0.25);
        color: #ffffff;
        border-radius: 999px;
        padding: 3px 9px;
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .lecteur-file-btn:hover { background: #0284c7; }
      .lecteur-file-btn.sec {
        background: #2f3035;
        color: #d4d4d8;
      }
      .lecteur-file-btn.sec:hover { background: #dc2626; color: #ffffff; }
      .file-liste {
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-height: 145px;
        overflow-y: auto;
      }
      .file-item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 7px;
        background: #27272a;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 7px;
        font-size: 11px;
        color: #e4e4e7;
      }
      .file-item.en-cours {
        border-color: #22c55e;
        background: rgba(34, 197, 94, 0.14);
      }
      .file-item.lu {
        opacity: 0.72;
      }
      .file-item-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        height: 18px;
        border-radius: 999px;
        background: #0ea5e9;
        color: #ffffff;
        font-size: 10px;
        font-weight: 800;
        flex-shrink: 0;
      }
      .file-item.en-cours .file-item-num { background: #22c55e; }
      .file-item.lu .file-item-num { background: #1e3a5f; }
      .file-item-titre {
        flex: 1;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .file-item-etat {
        font-size: 9.5px;
        color: #93c5fd;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .file-item.en-cours .file-item-etat { color: #86efac; }
      .file-item-suppr {
        background: transparent;
        border: 0;
        color: #a1a1aa;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        padding: 0 3px;
        line-height: 1;
        border-radius: 4px;
        flex-shrink: 0;
      }
      .file-item-suppr:hover { background: #dc2626; color: #ffffff; }
    </style>

    <button type="button" class="hp-survol" id="btn-hp-survol" title="Lire ce texte avec xAI Studio (EN → Google Femme — US)">${SVG_HP}</button>

    <div class="bulle" id="bulle">
      <button type="button" class="bulle-btn" id="btn-lire" title="Lire la sélection avec xAI Studio (auto FR / English → Google Femme — US)">${SVG_HP}<span>Lire</span></button>
      <button type="button" class="bulle-fleche" id="btn-menu" title="Choisir une voix xAI">▾</button>
      <div class="menu-voix" id="menu-voix"></div>
    </div>

    <div class="dock-wrap${dockPortefeuilleActif ? ' portefeuille' : ''}" id="dock-wrap">
      <div class="lecteur" id="lecteur">
        <div class="lecteur-entete">
          <div class="lecteur-titre" id="lecteur-titre">${SVG_HP}<span>Lecteur Vocal xAI</span></div>
          <button type="button" class="lecteur-fermer" id="btn-fermer-tiroir" title="Replier le panneau">×</button>
        </div>
        <div class="lecteur-corps">
          <div class="lecteur-extrait" id="lecteur-extrait">Cliquez sur un petit HP ou sélectionnez un texte pour lancer la lecture vocale xAI.</div>
          <div class="lecteur-statut" id="lecteur-statut"></div>
          <audio id="lecteur-audio" controls hidden></audio>
          <div class="lecteur-file-box" id="lecteur-file-box" hidden>
            <div class="lecteur-file-head">
              <span id="lecteur-file-titre">Articles mémorisés (0)</span>
              <div class="lecteur-file-btns">
                <button type="button" class="lecteur-file-btn" id="btn-file-lancer" title="Lire tous les articles sélectionnés à la suite">▶ Lire tout</button>
                <button type="button" class="lecteur-file-btn sec" id="btn-file-vider" title="Vider la sélection d'articles">Vider</button>
              </div>
            </div>
            <div class="file-liste" id="lecteur-file-liste"></div>
          </div>
          <div class="lecteur-actions">
            <select class="lecteur-select" id="lecteur-select-voix" title="Relire avec une autre voix"></select>
            <button type="button" class="lecteur-pilule" id="btn-seg-prec" title="Partie précédente" hidden>‹</button>
            <button type="button" class="lecteur-pilule" id="btn-seg-suiv" title="Partie suivante" hidden>›</button>
            <button type="button" class="lecteur-pilule" id="btn-traduire-lire" title="Traduire et lire dans l'autre langue" hidden>FR / EN</button>
            <button type="button" class="lecteur-pilule" id="btn-vitesse" title="Changer la vitesse de lecture">1×</button>
            <a class="lecteur-pilule" id="btn-dl" download="xai-voice.mp3" hidden>MP3</a>
          </div>
          <div class="lecteur-portefeuille">
            <label class="lecteur-portefeuille-lbl" title="Si coché, la barre vocale démarre rabattue en languette (12 px) sur toutes les pages">
              <input type="checkbox" id="chk-dock-portefeuille-perm"${dockPortefeuillePermanent ? ' checked' : ''}>
              <span>Portefeuille permanent (toutes pages)</span>
            </label>
            <button type="button" class="lecteur-pilule" id="btn-dock-rabattre-temp" title="Rabattre temporairement la barre sur le bord droit">»</button>
          </div>
        </div>
      </div>

      <div class="dock-vert" id="dock-vert" title="Glisser pour déplacer verticalement">
        <button type="button" class="dock-btn play-main" id="btn-mini-play" title="Lecture / Pause (Voix xAI)">${SVG_PLAY}</button>
        <button type="button" class="dock-btn dock-repliable hp-page-dock" id="btn-hp-page-rouge" title="Lire toute la page en continu avec xAI Studio (sans rechargement entre les lignes)">${SVG_HP}<span class="dock-tag tag-page" id="hp-page-lbl">PAGE</span></button>
        <button type="button" class="dock-btn hp-page-stop-dock" id="btn-hp-page-stop" title="Arrêter la lecture complète" hidden>${SVG_STOP}</button>
        <button type="button" class="dock-btn" id="btn-cafeyn-mini" title="Lire sur Google Mini" hidden>${SVG_MINI}<span class="dock-tag" id="tag-cafeyn-mini">MINI</span></button>
        <button type="button" class="dock-btn hp-file-dock" id="btn-hp-file-lire" title="Lire les articles mémorisés à la suite" hidden>${SVG_FILE_LISTE}<span class="dock-tag tag-file" id="hp-file-lbl">0</span></button>
        <button type="button" class="dock-btn hp-file-vider-dock" id="btn-hp-file-vider" title="Effacer tous les articles mémorisés" aria-label="Effacer tous les articles mémorisés" hidden>${SVG_POUBELLE}</button>
        <button type="button" class="dock-btn dock-repliable${autoEnchainer ? ' actif' : ''}" id="btn-dock-autolire" title="Auto-Lire : ${autoEnchainer ? 'ON' : 'OFF'} — enchaîner la lecture des paragraphes">${SVG_HP_DOCK}<span class="dock-tag" id="dock-tag-auto">${autoEnchainer ? 'ON' : 'OFF'}</span></button>
        <button type="button" class="dock-btn dock-repliable${hpToujoursVisibles ? ' actif' : ''}" id="btn-dock-hp-vis" title="Haut-parleurs sur la page : ${hpToujoursVisibles ? 'Toujours visibles (ON)' : 'Au survol uniquement (OFF)'}">${SVG_MIC}<span class="dock-tag" id="dock-tag-hp">${hpToujoursVisibles ? 'ON' : 'OFF'}</span></button>
        <button type="button" class="dock-btn voix-avatar dock-repliable" id="btn-reduire" title="Voix xAI active — cliquer pour ouvrir les réglages">xAI</button>
        <button type="button" class="dock-btn dock-repliable" id="btn-mini-trad" title="Traduire et lire dans l'autre langue (FR ↔ EN)" disabled>${SVG_SPEAK}<span class="dock-tag" id="dock-tag-lang">FR</span></button>
        <button type="button" class="dock-btn dock-repliable" id="btn-dock-st" title="Sous-titres vidéo en direct : OFF">${SVG_CC}</button>
        <div class="rec-wrap" id="rec-wrap">
          <button type="button" class="dock-btn rec-dock" id="btn-dock-rec" title="Enregistrer (chrono 5s) & Infos flux : Clic = menu choix · Clic droit = zone">${SVG_REC}<span class="dock-tag tag-rec" id="dock-tag-rec">REC</span></button>
          <div class="rec-menu" id="rec-menu">
            <div class="rec-flux-panel" id="rec-flux-panel" hidden>
              <div class="rec-flux-titre"><span>📊 Flux du lecteur détecté</span><span id="rec-flux-badge">HD</span></div>
              <div class="rec-flux-grid" id="rec-flux-grid"></div>
            </div>
            <button type="button" class="rec-menu-btn auto-vid" id="btn-rec-video-auto" hidden><span>🎬 Lecteur vidéo auto</span><span class="rec-menu-badge">5s</span></button>
            <button type="button" class="rec-menu-btn" id="btn-rec-plein"><span>🖥 Onglet entier</span><span class="rec-menu-badge">5s</span></button>
            <button type="button" class="rec-menu-btn" id="btn-rec-zone"><span>✂️ Sélectionner une zone</span><span class="rec-menu-badge">5s</span></button>
          </div>
        </div>
        <button type="button" class="dock-close${dockPortefeuillePermanent ? ' perm-actif' : ''}" id="btn-dock-portefeuille" title="${dockPortefeuillePermanent ? 'Rabattre en portefeuille (clic = temporaire · clic droit = permanent ACTIF toutes pages)' : 'Rabattre en portefeuille sur le bord droit (clic = temporaire · clic droit = permanent toutes pages)'}">${SVG_FOLD_RIGHT}</button>
        <button type="button" class="dock-close" id="btn-dock-minimiser" title="Minimiser verticalement la barre">${SVG_CHEVRON_UP}</button>
        <button type="button" class="dock-close dock-repliable" id="btn-fermer" title="Arrêter / Masquer la barre">${SVG_CLOSE}</button>
      </div>

      <button type="button" class="dock-languette${dockPortefeuillePermanent ? ' perm' : ''}" id="btn-dock-languette" title="${dockPortefeuillePermanent ? 'Déplier la barre vocale (clic) · Rabat permanent ACTIF (clic droit pour désactiver)' : 'Déplier la barre vocale (clic) · Rabat temporaire (clic droit pour activer en permanent)'}">
        <span class="dock-languette-dot" aria-hidden="true"></span>
        ${SVG_UNFOLD_LEFT}
      </button>
    </div>

    <div class="rec-preview-box" id="rec-preview-box"><span class="rec-preview-label">Zone du lecteur vidéo détectée</span></div>

    <div class="rec-zone-overlay" id="rec-zone-overlay">
      <div class="rec-zone-bandeau">Tracez un rectangle sur la zone à enregistrer (Échap pour annuler)</div>
      <div class="rec-zone-box" id="rec-zone-box"><span class="rec-zone-dim" id="rec-zone-dim"></span></div>
    </div>

    <div class="rec-countdown-overlay" id="rec-countdown-overlay">
      <div class="rec-countdown-card">
        <div class="rec-countdown-num" id="rec-countdown-num">5</div>
        <div class="rec-countdown-txt" id="rec-countdown-txt">Démarrage de l'enregistrement…</div>
        <button type="button" class="rec-countdown-cancel" id="rec-countdown-cancel">Annuler</button>
      </div>
    </div>

    <div class="dock-toast-flash" id="dock-toast-flash"></div>
    <div id="nm-mini-cafeyn" hidden>
      <style>
        #nm-mini-cafeyn { pointer-events: auto; position: fixed; right: 78px; top: 120px; z-index: 2147483647; width: 250px; background: #0c0c0c; color: #f2f2f2;
          border: 1px solid #fff; border-radius: 12px; padding: 12px; font: 13px system-ui, sans-serif; box-shadow: 0 8px 28px rgba(0,0,0,.6); }
        #nm-mini-cafeyn[hidden] { display: none; }
        #nm-mini-cafeyn, #nm-mini-cafeyn * { pointer-events: auto; }
        #nm-mini-cafeyn button { background: #1a1a1a; color: #fff; border: 1px solid #fff; border-radius: 8px; padding: 6px 10px; cursor: pointer; font: inherit; }
        #nm-mini-cafeyn button.clair { background: #fff; color: #000; }
        #nm-mini-cafeyn button[hidden] { display: none; }
        #nm-mini-cafeyn .nm-mini-x { border: none; background: transparent; font-size: 15px; padding: 0 4px; }
      </style>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b id="nm-mini-nom">Enceinte Cast</b><button type="button" class="nm-mini-x" id="nm-mini-x" aria-label="Fermer">✕</button></div>
      <div id="nm-mini-info" style="color:#bdbdbd;margin-bottom:8px">Prêt à lire sur le Mini</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="clair" id="nm-mini-lire">▶ Lire sur le Mini</button>
        <button type="button" id="nm-mini-pause" hidden>⏸ Pause</button>
        <button type="button" id="nm-mini-suiv" title="Paragraphe suivant" hidden>⏭ Suivant</button>
        <button type="button" id="nm-mini-stop" title="Arrêter la lecture sur le Mini" hidden>■ Arrêter</button>
      </div>
      <label style="display:flex;justify-content:space-between;margin-top:10px;font-size:12px"><span>Préchargement</span><output id="nm-mini-pc-val">6 s</output></label>
      <input type="range" id="nm-mini-pc" min="1" max="10" step="1" value="6" style="width:100%;accent-color:#fff" title="Secondes d'avance : la suite de la voix est prête avant d'être lue">
      <div id="nm-mini-diag" hidden style="font-size:11px;color:#9a9a9a;margin-top:4px"></div>
    </div>
  `;

  (document.body || document.documentElement).appendChild(hote);

  const btnHpPageRouge = shadow.getElementById('btn-hp-page-rouge');
  const btnHpPageStop = shadow.getElementById('btn-hp-page-stop');
  const btnHpFileLire = shadow.getElementById('btn-hp-file-lire');
  const btnHpFileVider = shadow.getElementById('btn-hp-file-vider');
  const btnHpSurvol = shadow.getElementById('btn-hp-survol');
  const bulle = shadow.getElementById('bulle');
  const btnLire = shadow.getElementById('btn-lire');
  const btnMenu = shadow.getElementById('btn-menu');
  const menuVoix = shadow.getElementById('menu-voix');
  const dockWrap = shadow.getElementById('dock-wrap');
  const dockVert = shadow.getElementById('dock-vert');
  const lecteur = shadow.getElementById('lecteur');
  const lecteurTitre = shadow.getElementById('lecteur-titre');
  const lecteurExtrait = shadow.getElementById('lecteur-extrait');
  const lecteurStatut = shadow.getElementById('lecteur-statut');
  const lecteurAudio = shadow.getElementById('lecteur-audio');
  const lecteurFileBox = shadow.getElementById('lecteur-file-box');
  const lecteurFileTitre = shadow.getElementById('lecteur-file-titre');
  const btnFileLancer = shadow.getElementById('btn-file-lancer');
  const btnFileVider = shadow.getElementById('btn-file-vider');
  const lecteurFileListe = shadow.getElementById('lecteur-file-liste');
  const selectVoix = shadow.getElementById('lecteur-select-voix');
  const btnSegPrec = shadow.getElementById('btn-seg-prec');
  const btnSegSuiv = shadow.getElementById('btn-seg-suiv');
  const btnTraduireLire = shadow.getElementById('btn-traduire-lire');
  const btnVitesse = shadow.getElementById('btn-vitesse');
  const btnDl = shadow.getElementById('btn-dl');
  const btnMiniPlay = shadow.getElementById('btn-mini-play');
  const btnDockAutolire = shadow.getElementById('btn-dock-autolire');
  const btnDockHpVis = shadow.getElementById('btn-dock-hp-vis');
  const dockTagAuto = shadow.getElementById('dock-tag-auto');
  const dockTagHp = shadow.getElementById('dock-tag-hp');
  const btnMiniTrad = shadow.getElementById('btn-mini-trad');
  const dockTagLang = shadow.getElementById('dock-tag-lang');
  const btnReduire = shadow.getElementById('btn-reduire');
  const btnFermerTiroir = shadow.getElementById('btn-fermer-tiroir');
  const btnDockSt = shadow.getElementById('btn-dock-st');
  const recWrap = shadow.getElementById('rec-wrap');
  const btnDockRec = shadow.getElementById('btn-dock-rec');
  const recMenu = shadow.getElementById('rec-menu');
  const recFluxPanel = shadow.getElementById('rec-flux-panel');
  const recFluxBadge = shadow.getElementById('rec-flux-badge');
  const recFluxGrid = shadow.getElementById('rec-flux-grid');
  const btnRecVideoAuto = shadow.getElementById('btn-rec-video-auto');
  const btnRecPlein = shadow.getElementById('btn-rec-plein');
  const btnRecZone = shadow.getElementById('btn-rec-zone');
  const recPreviewBox = shadow.getElementById('rec-preview-box');
  const recZoneOverlay = shadow.getElementById('rec-zone-overlay');
  const recZoneBox = shadow.getElementById('rec-zone-box');
  const recZoneDim = shadow.getElementById('rec-zone-dim');
  const recCountdownOverlay = shadow.getElementById('rec-countdown-overlay');
  const recCountdownNum = shadow.getElementById('rec-countdown-num');
  const recCountdownTxt = shadow.getElementById('rec-countdown-txt');
  const recCountdownCancel = shadow.getElementById('rec-countdown-cancel');
  const btnDockPortefeuille = shadow.getElementById('btn-dock-portefeuille');
  const btnDockLanguette = shadow.getElementById('btn-dock-languette');
  const chkDockPortefeuillePerm = shadow.getElementById('chk-dock-portefeuille-perm');
  const btnDockRabattreTemp = shadow.getElementById('btn-dock-rabattre-temp');
  const dockToastFlash = shadow.getElementById('dock-toast-flash');
  const btnDockMinimiser = shadow.getElementById('btn-dock-minimiser');
  const btnFermer = shadow.getElementById('btn-fermer');

  const vitesses = [1, 1.25, 1.5, 0.85];
  let idxVitesse = 0;
  let derniereLangueLue = 'fr';
  let audioPret = false;
  let audioEnChargement = false;
  let aVideosPage = false;
  let stActifPage = false;
  let masqueManuellement = false;
  let genLectureId = 0;
  let ocrLectureIdActif = null;
  const cacheAudioOcr = new Map();
  const prefetchesAudio = new Map();
  const lecturePageEtat = {
    actif: false,
    mode: 'page',
    segments: [],
    index: 0,
    voix: 'auto',
    ocrReqId: null,
    titreBase: 'Page entière',
    chronoFin: 0,
    dernierDelaiMs: null
  };

  let fileArticles = [];
  let compteurFileId = 0;
  const fileLectureEtat = {
    actif: false,
    preparationArticle: false,
    indexArticle: 0,
    voix: 'auto'
  };

  function majUiHpPageRouge() {
    if (!btnHpPageRouge) return;
    const enModePage = lecturePageEtat.actif && lecturePageEtat.mode === 'page';
    const enModeContinu = lecturePageEtat.actif && (lecturePageEtat.mode === 'page' || lecturePageEtat.mode === 'file');
    const enModeFile = fileLectureEtat.actif || (lecturePageEtat.actif && lecturePageEtat.mode === 'file');
    const total = lecturePageEtat.segments.length;
    const badgeMulti = total > 1 ? ((lecturePageEtat.index + 1) + '/' + total) : '';

    if (!enModePage) {
      btnHpPageRouge.classList.remove('actif', 'chargement', 'pause');
      btnHpPageRouge.innerHTML = SVG_HP + '<span class="dock-tag tag-page" id="hp-page-lbl">PAGE</span>';
      btnHpPageRouge.title = 'Lire toute la page en continu avec xAI Studio (sans rechargement entre les lignes)';
    } else if (audioEnChargement) {
      const partTxt = badgeMulti || '…';
      btnHpPageRouge.classList.add('chargement');
      btnHpPageRouge.classList.remove('actif', 'pause');
      btnHpPageRouge.innerHTML = '<span class="spinner"></span><span class="dock-tag tag-page" id="hp-page-lbl">' + partTxt + '</span>';
      btnHpPageRouge.title = 'Préparation de la lecture continue (' + (badgeMulti || 'chargement') + ')';
    } else if (audioPret && !lecteurAudio.paused) {
      const partTxt = badgeMulti || 'ON';
      btnHpPageRouge.classList.add('actif');
      btnHpPageRouge.classList.remove('chargement', 'pause');
      btnHpPageRouge.innerHTML = SVG_PAUSE + '<span class="dock-tag tag-page" id="hp-page-lbl">' + partTxt + '</span>';
      btnHpPageRouge.title = 'Mettre en pause la lecture complète (' + partTxt + ')';
    } else {
      const partTxt = badgeMulti || 'II';
      btnHpPageRouge.classList.add('pause');
      btnHpPageRouge.classList.remove('chargement', 'actif');
      btnHpPageRouge.innerHTML = SVG_PLAY + '<span class="dock-tag tag-page" id="hp-page-lbl">' + partTxt + '</span>';
      btnHpPageRouge.title = 'Reprendre la lecture complète (' + partTxt + ')';
    }

    if (btnHpPageStop) {
      btnHpPageStop.hidden = !(enModeContinu || enModeFile);
    }

    if (btnHpFileLire) {
      const nbFile = fileArticles.length;
      btnHpFileLire.hidden = nbFile === 0 && !enModeFile;
      if (btnHpFileVider) {
        btnHpFileVider.hidden = (nbFile === 0);
        btnHpFileVider.title = nbFile > 0
          ? ('Effacer les ' + nbFile + ' article(s) mémorisé(s)')
          : 'Effacer tous les articles mémorisés';
      }
      if (!enModeFile) {
        btnHpFileLire.classList.remove('actif', 'chargement', 'pause');
        btnHpFileLire.innerHTML = SVG_FILE_LISTE + '<span class="dock-tag tag-file" id="hp-file-lbl">' + nbFile + '</span>';
        btnHpFileLire.title = nbFile > 0
          ? ('Lire les ' + nbFile + ' article(s) mémorisé(s) les uns après les autres')
          : 'File de lecture vide';
      } else if (fileLectureEtat.preparationArticle || audioEnChargement) {
        const idxTxt = (fileLectureEtat.indexArticle + 1) + '/' + Math.max(1, nbFile);
        btnHpFileLire.classList.add('chargement');
        btnHpFileLire.classList.remove('actif', 'pause');
        btnHpFileLire.innerHTML = '<span class="spinner"></span><span class="dock-tag tag-file" id="hp-file-lbl">' + idxTxt + '</span>';
        btnHpFileLire.title = 'Préparation de l\'article ' + idxTxt + '…';
      } else if (audioPret && !lecteurAudio.paused) {
        const idxTxt = (fileLectureEtat.indexArticle + 1) + '/' + Math.max(1, nbFile);
        btnHpFileLire.classList.add('actif');
        btnHpFileLire.classList.remove('chargement', 'pause');
        btnHpFileLire.innerHTML = SVG_PAUSE + '<span class="dock-tag tag-file" id="hp-file-lbl">' + idxTxt + '</span>';
        btnHpFileLire.title = 'Mettre en pause la file d\'articles (' + idxTxt + ')';
      } else {
        const idxTxt = (fileLectureEtat.indexArticle + 1) + '/' + Math.max(1, nbFile);
        btnHpFileLire.classList.add('pause');
        btnHpFileLire.classList.remove('chargement', 'actif');
        btnHpFileLire.innerHTML = SVG_PLAY + '<span class="dock-tag tag-file" id="hp-file-lbl">' + idxTxt + '</span>';
        btnHpFileLire.title = 'Reprendre la file d\'articles (' + idxTxt + ')';
      }
    }

    const multiSeg = lecturePageEtat.actif && total > 1;
    const peutNavFile = enModeFile && fileArticles.length > 1;
    const estAuToutDebut = (!multiSeg || lecturePageEtat.index <= 0) && (!peutNavFile || fileLectureEtat.indexArticle <= 0);
    const estALaTouteFin = (!multiSeg || lecturePageEtat.index >= total - 1) && (!peutNavFile || fileLectureEtat.indexArticle >= fileArticles.length - 1);
    if (btnSegPrec) {
      btnSegPrec.hidden = !(multiSeg || peutNavFile);
      btnSegPrec.disabled = !(multiSeg || peutNavFile) || estAuToutDebut;
    }
    if (btnSegSuiv) {
      btnSegSuiv.hidden = !(multiSeg || peutNavFile);
      btnSegSuiv.disabled = !(multiSeg || peutNavFile) || estALaTouteFin;
    }
  }

  function arreterLecturePageComplete() {
    lecturePageEtat.actif = false;
    lecturePageEtat.segments = [];
    lecturePageEtat.index = 0;
    lecturePageEtat.ocrReqId = null;
    fileLectureEtat.actif = false;
    fileLectureEtat.preparationArticle = false;
    fileArticles.forEach(function (it) {
      if (it.statut === 'en_cours') it.statut = 'attente';
    });
    document.querySelectorAll('.nm-ocr-en-lecture').forEach(function (n) {
      n.classList.remove('nm-ocr-en-lecture');
    });
    notifierOcrAudio('NM_OCR_BULLE_FIN', {});
    majUiHpPageRouge();
    if (typeof synchroniserBadgesFileDOM === 'function') synchroniserBadgesFileDOM();
    if (typeof rendreListeFileTiroir === 'function') rendreListeFileTiroir();
  }

  function notifierOcrAudio(type, payload) {
    try {
      window.postMessage(Object.assign({ source: 'nm-barre-verticale', type: type }, payload || {}), '*');
    } catch (_) {}
  }

  function initialesVoix(nom) {
    const clean = String(nom || '').replace(/\(.*?\)|·.*$/g, '').trim();
    const mots = clean.split(/[\s-]+/).filter(Boolean);
    if (!mots.length) return 'xAI';
    if (mots.length === 1) return mots[0].slice(0, 2).toUpperCase();
    return (mots[0][0] + mots[1][0]).toUpperCase();
  }

  function afficherToastDock(msg) {
    if (!dockToastFlash) return;
    dockToastFlash.textContent = msg;
    dockToastFlash.classList.add('visible');
    clearTimeout(dockToastFlash._tm);
    dockToastFlash._tm = setTimeout(function () {
      dockToastFlash.classList.remove('visible');
    }, 2600);
  }

  function appliquerEtatPortefeuille(actif) {
    dockPortefeuilleActif = Boolean(actif);
    if (dockWrap) dockWrap.classList.toggle('portefeuille', dockPortefeuilleActif);
    if (dockPortefeuilleActif) {
      if (lecteur) lecteur.classList.remove('ouvert');
      if (btnReduire) btnReduire.classList.remove('ouvert');
    }
    if (btnDockPortefeuille) {
      btnDockPortefeuille.classList.toggle('perm-actif', Boolean(dockPortefeuillePermanent));
      btnDockPortefeuille.title = dockPortefeuillePermanent
        ? 'Rabattre en portefeuille (clic = temporaire · clic droit = permanent ACTIF toutes pages)'
        : 'Rabattre en portefeuille sur le bord droit (clic = temporaire · clic droit = permanent toutes pages)';
    }
    if (btnDockLanguette) {
      btnDockLanguette.classList.toggle('perm', Boolean(dockPortefeuillePermanent));
      btnDockLanguette.title = dockPortefeuillePermanent
        ? 'Déplier la barre vocale (clic) · Rabat permanent ACTIF (clic droit pour désactiver)'
        : 'Déplier la barre vocale (clic) · Rabat temporaire (clic droit pour activer en permanent)';
    }
    if (chkDockPortefeuillePerm) {
      chkDockPortefeuillePerm.checked = Boolean(dockPortefeuillePermanent);
    }
  }

  function definirPortefeuillePermanent(val) {
    dockPortefeuillePermanent = Boolean(val);
    utilisateurADeplieCettePage = !dockPortefeuillePermanent;
    try {
      localStorage.setItem('nm_xai_portefeuille_perm', dockPortefeuillePermanent ? '1' : '0');
    } catch (_) {}
    appliquerEtatPortefeuille(dockPortefeuillePermanent);
    afficherToastDock(dockPortefeuillePermanent
      ? '▶ Barre vocale : rabat portefeuille permanent activé (toutes les pages)'
      : '◀ Barre vocale : rabat permanent désactivé (dépliée par défaut)');
    appelService('POST', '/voix/xai/config', {
      dock_portefeuille_permanent: dockPortefeuillePermanent
    }, 8000).catch(function () {});
  }

  function majVisibiliteDock() {
    const doitAfficher = !masqueManuellement;
    dockWrap.classList.toggle('visible', doitAfficher);
  }

  function declencherTraductionLecture() {
    if (!dernierTexteLu) return;
    const cible = derniereLangueLue === 'en' ? 'fr' : 'en';
    lancerLecture(dernierTexteLu, 'auto', null, cible);
  }

  if (btnTraduireLire) btnTraduireLire.addEventListener('click', declencherTraductionLecture);
  if (btnMiniTrad) btnMiniTrad.addEventListener('click', declencherTraductionLecture);

  function majBtnMiniPlay() {
    if (btnDockLanguette) {
      btnDockLanguette.classList.toggle('lecture', Boolean(audioPret && !lecteurAudio.paused));
    }
    if (btnMiniPlay) {
      if (audioEnChargement) {
        btnMiniPlay.innerHTML = '<span class="spinner"></span>';
        btnMiniPlay.classList.remove('pret');
      } else {
        btnMiniPlay.classList.toggle('pret', audioPret);
        btnMiniPlay.innerHTML = (audioPret && !lecteurAudio.paused) ? SVG_PAUSE : SVG_PLAY;
        btnMiniPlay.title = audioPret
          ? (lecteurAudio.paused ? 'Reprendre la lecture vocale xAI' : 'Mettre en pause la lecture vocale xAI')
          : 'Lire le texte sélectionné avec xAI Studio';
      }
    }
    majUiHpPageRouge();
  }
  lecteurAudio.addEventListener('play', function () {
    majBtnMiniPlay();
    if (ocrLectureIdActif !== null) {
      notifierOcrAudio('NM_OCR_PLAYING', { id: ocrLectureIdActif });
    }
  });
  lecteurAudio.addEventListener('pause', majBtnMiniPlay);
  lecteurAudio.addEventListener('ended', function () {
    if (lecturePageEtat.actif && lecturePageEtat.index + 1 < lecturePageEtat.segments.length) {
      lecturePageEtat.index += 1;
      jouerSegmentCourant(genLectureId);
      return;
    }
    if (lecturePageEtat.actif && lecturePageEtat.mode === 'file') {
      const itemFini = fileArticles[fileLectureEtat.indexArticle];
      if (itemFini) itemFini.statut = 'lu';
      synchroniserBadgesFileDOM();
      rendreListeFileTiroir();

      if (fileLectureEtat.indexArticle + 1 < fileArticles.length) {
        lecturePageEtat.chronoFin = performance.now();
        fileLectureEtat.indexArticle += 1;
        jouerArticleFile(fileLectureEtat.indexArticle, ++genLectureId);
        return;
      }

      const nbTotalFile = fileArticles.length;
      arreterLecturePageComplete();
      if (lecteurStatut) {
        lecteurStatut.className = 'lecteur-statut ok';
        lecteurStatut.textContent = '✓ Lecture des ' + nbTotalFile + ' article(s) terminée';
      }
      majBtnMiniPlay();
      retirerSurbrillanceLecture();
      return;
    }
    const modeWasPage = lecturePageEtat.actif;
    const totalWasPage = lecturePageEtat.segments.length;
    const modePage = lecturePageEtat.mode;
    if (modeWasPage && autoEnchainer && modePage === 'page' && estLecteurCafeyn() && enchaineArticleCafeynSuivant()) {
      return;
    }
    if (modeWasPage) {
      arreterLecturePageComplete();
      if (lecteurStatut) {
        lecteurStatut.className = 'lecteur-statut ok';
        lecteurStatut.textContent = totalWasPage > 1
          ? ('✓ Lecture complète terminée (' + totalWasPage + '/' + totalWasPage + ')')
          : '✓ Lecture terminée';
      }
    }
    majBtnMiniPlay();
    if (ocrLectureIdActif !== null) {
      const idFini = ocrLectureIdActif;
      ocrLectureIdActif = null;
      notifierOcrAudio('NM_OCR_FIN', { id: idFini, ok: true });
    }
    if (!modeWasPage && autoEnchainer && elementEnCoursDeLecture) {
      enchainerParagrapheSuivant();
    } else {
      retirerSurbrillanceLecture();
    }
  });
  lecteurAudio.addEventListener('error', function () {
    if (lecturePageEtat.actif) {
      arreterLecturePageComplete();
      majBtnMiniPlay();
    }
    if (ocrLectureIdActif !== null) {
      const idErr = ocrLectureIdActif;
      ocrLectureIdActif = null;
      notifierOcrAudio('NM_OCR_FIN', { id: idErr, ok: false, erreur: 'Erreur lecture élément audio' });
    }
    retirerSurbrillanceLecture();
  });

  if (btnMiniPlay) {
    btnMiniPlay.addEventListener('click', function () {
      if (audioEnChargement) return;
      if (audioPret) {
        if (lecteurAudio.paused) lecteurAudio.play().catch(function () {});
        else lecteurAudio.pause();
        return;
      }
      const sel = (window.getSelection ? window.getSelection().toString() : '').trim();
      if (sel.length >= 4) {
        lancerLecture(sel, 'auto');
      } else {
        const ouv = lecteur.classList.toggle('ouvert');
        btnReduire.classList.toggle('ouvert', ouv);
        majVisibiliteDock();
      }
    });
  }
  if (btnReduire) {
    btnReduire.addEventListener('click', function () {
      const ouv = lecteur.classList.toggle('ouvert');
      btnReduire.classList.toggle('ouvert', ouv);
      majVisibiliteDock();
    });
  }
  if (btnFermerTiroir) {
    btnFermerTiroir.addEventListener('click', function () {
      lecteur.classList.remove('ouvert');
      btnReduire.classList.remove('ouvert');
      majVisibiliteDock();
    });
  }
  if (btnDockPortefeuille) {
    btnDockPortefeuille.addEventListener('click', function () {
      utilisateurADeplieCettePage = false;
      appliquerEtatPortefeuille(true);
    });
    btnDockPortefeuille.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
      definirPortefeuillePermanent(!dockPortefeuillePermanent);
    });
  }
  if (btnDockRabattreTemp) {
    btnDockRabattreTemp.addEventListener('click', function () {
      utilisateurADeplieCettePage = false;
      appliquerEtatPortefeuille(true);
    });
  }
  if (chkDockPortefeuillePerm) {
    chkDockPortefeuillePerm.addEventListener('change', function () {
      definirPortefeuillePermanent(Boolean(chkDockPortefeuillePerm.checked));
    });
  }
  if (btnDockLanguette) {
    let dragLang = false, movedLang = false, startYLang = 0, origTopLang = 0;
    btnDockLanguette.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0) return;
      dragLang = true;
      movedLang = false;
      const r = dockWrap.getBoundingClientRect();
      startYLang = ev.clientY;
      origTopLang = r.top + r.height / 2;
      ev.preventDefault();
    });
    window.addEventListener('mousemove', function (ev) {
      if (!dragLang) return;
      if (Math.abs(ev.clientY - startYLang) > 5) movedLang = true;
      if (!movedLang) return;
      const nt = Math.max(120, Math.min(window.innerHeight - 120, origTopLang + (ev.clientY - startYLang)));
      dockWrap.style.top = Math.round(nt) + 'px';
      dockWrap.style.transform = 'translateY(-50%)';
    });
    window.addEventListener('mouseup', function () { dragLang = false; });
    btnDockLanguette.addEventListener('click', function () {
      if (movedLang) { movedLang = false; return; }
      utilisateurADeplieCettePage = true;
      appliquerEtatPortefeuille(false);
    });
    btnDockLanguette.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
      definirPortefeuillePermanent(!dockPortefeuillePermanent);
    });
  }
  if (btnDockMinimiser) {
    btnDockMinimiser.addEventListener('click', function () {
      const estMin = dockVert.classList.toggle('minimise');
      btnDockMinimiser.innerHTML = estMin ? SVG_CHEVRON_DOWN : SVG_CHEVRON_UP;
      btnDockMinimiser.title = estMin ? 'Déplier la barre verticale' : 'Minimiser verticalement la barre';
      if (estMin) {
        lecteur.classList.remove('ouvert');
        if (btnReduire) btnReduire.classList.remove('ouvert');
      }
    });
  }

  // Auto-Lire (enchaînement automatique des paragraphes)
  if (btnDockAutolire) {
    btnDockAutolire.addEventListener('click', function () {
      autoEnchainer = !autoEnchainer;
      localStorage.setItem('nm_xai_auto_enchainer', autoEnchainer ? '1' : '0');
      btnDockAutolire.classList.toggle('actif', autoEnchainer);
      btnDockAutolire.title = autoEnchainer
        ? 'Auto-Lire : ON — enchaîner la lecture des paragraphes'
        : 'Auto-Lire : OFF — cliquer pour activer l\'enchaînement automatique';
      if (dockTagAuto) dockTagAuto.textContent = autoEnchainer ? 'ON' : 'OFF';

      if (autoEnchainer && (!audioPret || lecteurAudio.paused)) {
        demarrerLectureDepuisPremierVisible();
      }
    });
  }

  // Visibilité permanente des haut-parleurs sur les textes
  if (btnDockHpVis) {
    btnDockHpVis.addEventListener('click', function () {
      hpToujoursVisibles = !hpToujoursVisibles;
      localStorage.setItem('nm_hp_toujours_visibles', hpToujoursVisibles ? '1' : '0');
      btnDockHpVis.classList.toggle('actif', hpToujoursVisibles);
      btnDockHpVis.title = hpToujoursVisibles
        ? 'Haut-parleurs sur la page : Toujours visibles (ON)'
        : 'Haut-parleurs sur la page : Au survol uniquement (OFF)';
      if (dockTagHp) dockTagHp.textContent = hpToujoursVisibles ? 'ON' : 'OFF';

      actualiserHpPagePermanents();
    });
  }

  // Synchronisation Sous-titres vidéo (via window.postMessage avec l'extension traducteur)
  function majBtnSousTitresDock() {
    if (!btnDockSt) return;
    btnDockSt.classList.toggle('actif', stActifPage);
    btnDockSt.title = stActifPage
      ? 'Sous-titres vidéo : ON — cliquer pour arrêter'
      : 'Sous-titres vidéo : OFF — cliquer pour démarrer';
  }
  if (btnDockSt) {
    btnDockSt.addEventListener('click', function () {
      window.postMessage({ source: 'nm-barre-verticale', type: 'NM_ST_TOGGLE' }, '*');
    });
  }

  // Détection automatique de la plus grande balise <video> visible + mesures techniques (résolution, débit, FPS)
  let prevByteCount = 0;
  let prevByteTime = 0;
  let lastMeasuredMbps = null;

  function detecterLecteurVideoPage() {
    const videos = Array.from(document.querySelectorAll('video'));
    let meilleur = null;
    let maxAire = 0;

    for (let i = 0; i < videos.length; i++) {
      const v = videos[i];
      const cs = getComputedStyle(v);
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') === 0) continue;
      const r = v.getBoundingClientRect();
      if (r.width < 160 || r.height < 100) continue;
      if (r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) continue;

      let x = Math.max(0, r.left);
      let y = Math.max(0, r.top);
      let w = Math.min(window.innerWidth, r.right) - x;
      let h = Math.min(window.innerHeight, r.bottom) - y;

      if (v.videoWidth && v.videoHeight && w > 0 && h > 0) {
        const videoRatio = v.videoWidth / v.videoHeight;
        const boxRatio = w / h;
        if (Math.abs(videoRatio - boxRatio) > 0.05) {
          if (boxRatio > videoRatio) {
            const realW = h * videoRatio;
            x += (w - realW) / 2;
            w = realW;
          } else {
            const realH = w / videoRatio;
            y += (h - realH) / 2;
            h = realH;
          }
        }
      }

      const aire = w * h;
      if (aire > maxAire) {
        maxAire = aire;
        meilleur = {
          videoEl: v,
          rect: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }
        };
      }
    }
    return meilleur;
  }

  function actualiserInfosFluxMenu() {
    if (!recFluxPanel || !recFluxGrid || !recFluxBadge) return;
    const det = detecterLecteurVideoPage();
    if (!det || !det.videoEl) {
      recFluxPanel.hidden = true;
      return;
    }
    const v = det.videoEl;
    const vw = v.videoWidth || 0;
    const vh = v.videoHeight || 0;

    // Label qualité (4K, 1080p, 720p, SD)
    let qual = 'SD';
    if (vh >= 2160 || vw >= 3840) qual = '4K UHD';
    else if (vh >= 1080 || vw >= 1920) qual = '1080p FHD';
    else if (vh >= 720 || vw >= 1280) qual = '720p HD';
    else if (vh >= 480) qual = '480p';
    recFluxBadge.textContent = qual;

    // Estimation du débit vidéo via webkitVideoDecodedByteCount
    const now = performance.now();
    const bytes = (v.webkitVideoDecodedByteCount || 0) + (v.webkitAudioDecodedByteCount || 0);
    if (bytes > 0) {
      if (prevByteTime > 0 && bytes > prevByteCount && (now - prevByteTime) >= 400) {
        const dt = (now - prevByteTime) / 1000;
        const dBytes = bytes - prevByteCount;
        lastMeasuredMbps = ((dBytes * 8) / 1000000 / dt).toFixed(2);
      }
      prevByteCount = bytes;
      prevByteTime = now;
    }

    // Images affichées / perdues
    let framesTxt = 'N/A';
    if (typeof v.getVideoPlaybackQuality === 'function') {
      const q = v.getVideoPlaybackQuality();
      framesTxt = `${q.totalVideoFrames} img (${q.droppedVideoFrames} perdues)`;
    }

    // Statut Audio
    const audioTracksCount = (v.audioTracks && v.audioTracks.length) ? v.audioTracks.length : 1;
    const audioTxt = v.muted ? 'Muet' : `Actif (${Math.round((v.volume || 1) * 100)}% · ${audioTracksCount} piste)`;

    // Protocole / source (HLS m3u8, DASH mpd, Blob/MSE DRM)
    const src = v.currentSrc || v.src || '';
    let fluxType = 'Flux direct';
    if (src.startsWith('blob:')) fluxType = 'MSE / Streaming adaptatif';
    else if (src.includes('.m3u8')) fluxType = 'HLS (.m3u8)';
    else if (src.includes('.mpd')) fluxType = 'MPEG-DASH (.mpd)';

    recFluxGrid.innerHTML = `
      <span class="rec-flux-k">Résolution flux :</span><span class="rec-flux-v">${vw ? vw + ' × ' + vh + ' px' : 'Chargement…'}</span>
      <span class="rec-flux-k">Cadre écran :</span><span class="rec-flux-v">${det.rect.w} × ${det.rect.h} px</span>
      <span class="rec-flux-k">Débit mesuré :</span><span class="rec-flux-v">${lastMeasuredMbps ? lastMeasuredMbps + ' Mbps' : 'Calcul en cours…'}</span>
      <span class="rec-flux-k">Images :</span><span class="rec-flux-v">${framesTxt}</span>
      <span class="rec-flux-k">Audio :</span><span class="rec-flux-v">${audioTxt}</span>
      <span class="rec-flux-k">Transport :</span><span class="rec-flux-v">${fluxType}</span>
    `;
    recFluxPanel.hidden = false;
  }

  // Enregistrement Vidéo & Audio (Menu choix Lecteur auto / Onglet / Zone + Chrono 5s avant démarrage)
  (function initEnregistreurOnglet() {
    if (!btnDockRec || !recMenu) return;
    let recInstance = null;
    let recStream = null;
    let recChunks = [];
    let recTimer = null;
    let recSec = 0;
    let cropAnimId = null;
    let hiddenVideo = null;
    let countdownTimer = null;
    let fluxRefreshTimer = null;

    function cacherApercuVideo() {
      if (recPreviewBox) recPreviewBox.style.display = 'none';
    }

    function fermerRecMenu() {
      recMenu.classList.remove('ouvert');
      cacherApercuVideo();
      if (fluxRefreshTimer) {
        clearInterval(fluxRefreshTimer);
        fluxRefreshTimer = null;
      }
    }

    function fmtRec(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return m + ':' + s;
    }

    function stopRec() {
      cacherApercuVideo();
      if (fluxRefreshTimer) {
        clearInterval(fluxRefreshTimer);
        fluxRefreshTimer = null;
      }
      if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
      }
      if (recCountdownOverlay) recCountdownOverlay.classList.remove('actif');
      if (cropAnimId) {
        cancelAnimationFrame(cropAnimId);
        cropAnimId = null;
      }
      if (hiddenVideo) {
        try { hiddenVideo.pause(); hiddenVideo.srcObject = null; } catch (_) {}
        hiddenVideo = null;
      }
      if (recInstance && recInstance.state !== 'inactive') {
        try { recInstance.stop(); } catch (_) {}
      }
      if (recStream) {
        recStream.getTracks().forEach(function (t) { t.stop(); });
      }
      clearInterval(recTimer);
      recInstance = null;
      recStream = null;
      recSec = 0;
      btnDockRec.classList.remove('en-cours');
      if (recWrap) recWrap.classList.remove('actif-min');
      btnDockRec.innerHTML = SVG_REC + '<span class="dock-tag tag-rec" id="dock-tag-rec">REC</span>';
      btnDockRec.title = 'Enregistrer (chrono 5s) & Infos flux : Clic = menu choix · Clic droit = zone';
      if (btnDockLanguette) btnDockLanguette.classList.remove('en-rec');
    }

    function lancerCompteARebours(secondes, labelMode) {
      return new Promise(function (resolve) {
        if (!recCountdownOverlay || !recCountdownNum) {
          resolve(true);
          return;
        }
        let restant = secondes;
        recCountdownNum.textContent = String(restant);
        if (recCountdownTxt) recCountdownTxt.textContent = labelMode + ' dans ' + restant + 's…';
        recCountdownOverlay.classList.add('actif');

        const onCancel = () => {
          clearInterval(countdownTimer);
          countdownTimer = null;
          recCountdownOverlay.classList.remove('actif');
          if (recCountdownCancel) recCountdownCancel.removeEventListener('click', onCancel);
          resolve(false);
        };
        if (recCountdownCancel) recCountdownCancel.addEventListener('click', onCancel);

        countdownTimer = setInterval(function () {
          restant -= 1;
          if (restant <= 0) {
            clearInterval(countdownTimer);
            countdownTimer = null;
            recCountdownOverlay.classList.remove('actif');
            if (recCountdownCancel) recCountdownCancel.removeEventListener('click', onCancel);
            resolve(true);
          } else {
            recCountdownNum.textContent = String(restant);
            if (recCountdownTxt) recCountdownTxt.textContent = labelMode + ' dans ' + restant + 's…';
          }
        }, 1000);
      });
    }

    async function startRec(cropRect, labelCapture) {
      fermerRecMenu();
      try {
        recStream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 60 } },
          audio: true,
          preferCurrentTab: true
        });

        recStream.getVideoTracks()[0].onended = stopRec;

        const okGo = await lancerCompteARebours(5, labelCapture || (cropRect ? 'Capture de la zone' : 'Capture de l\'onglet'));
        if (!okGo || !recStream) {
          stopRec();
          afficherToastDock('Enregistrement annulé');
          return;
        }

        let streamToRecord = recStream;

        if (cropRect && cropRect.w >= 20 && cropRect.h >= 20) {
          hiddenVideo = document.createElement('video');
          hiddenVideo.muted = true;
          hiddenVideo.playsInline = true;
          hiddenVideo.srcObject = recStream;
          await hiddenVideo.play();

          const vw = hiddenVideo.videoWidth || window.innerWidth;
          const vh = hiddenVideo.videoHeight || window.innerHeight;
          const scaleX = vw / window.innerWidth;
          const scaleY = vh / window.innerHeight;

          const sx = Math.max(0, Math.round(cropRect.x * scaleX));
          const sy = Math.max(0, Math.round(cropRect.y * scaleY));
          const sw = Math.min(vw - sx, Math.round(cropRect.w * scaleX));
          const sh = Math.min(vh - sy, Math.round(cropRect.h * scaleY));

          const canvas = document.createElement('canvas');
          canvas.width = sw % 2 === 0 ? sw : sw - 1;
          canvas.height = sh % 2 === 0 ? sh : sh - 1;
          const ctx = canvas.getContext('2d');

          const drawLoop = () => {
            if (!hiddenVideo || hiddenVideo.paused || hiddenVideo.ended) return;
            ctx.drawImage(hiddenVideo, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
            cropAnimId = requestAnimationFrame(drawLoop);
          };
          drawLoop();

          const canvasStream = canvas.captureStream(60);
          recStream.getAudioTracks().forEach(t => canvasStream.addTrack(t));
          streamToRecord = canvasStream;
        }

        const mimeType = MediaRecorder.isTypeSupported('video/webm; codecs=vp9,opus')
          ? 'video/webm; codecs=vp9,opus'
          : 'video/webm';

        recChunks = [];
        recInstance = new MediaRecorder(streamToRecord, {
          mimeType: mimeType,
          videoBitsPerSecond: 8000000
        });

        recInstance.ondataavailable = function (e) {
          if (e.data && e.data.size > 0) recChunks.push(e.data);
        };

        recInstance.onstop = function () {
          if (!recChunks.length) return;
          const blob = new Blob(recChunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const dateStr = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
          const titreClean = (document.title || 'onglet').slice(0, 28).replace(/[^a-zA-Z0-9_-]/g, '_');
          const suffixeZone = cropRect ? '-lecteur' : '';
          a.href = url;
          a.download = 'capture-' + titreClean + suffixeZone + '-' + dateStr + '.webm';
          (document.body || document.documentElement).appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          afficherToastDock(cropRect ? '✓ Vidéo du cadre sauvegardée (.webm)' : '✓ Vidéo sauvegardée (.webm)');
        };

        recInstance.start(1000);
        btnDockRec.classList.add('en-cours');
        if (recWrap) recWrap.classList.add('actif-min');
        btnDockRec.innerHTML = SVG_STOP + '<span class="dock-tag tag-rec">00:00</span>';
        btnDockRec.title = 'Enregistrement en cours — cliquer pour arrêter et télécharger';
        if (btnDockLanguette) btnDockLanguette.classList.add('en-rec');

        recTimer = setInterval(function () {
          recSec++;
          const tag = btnDockRec.querySelector('.tag-rec');
          if (tag) tag.textContent = fmtRec(recSec);
        }, 1000);
      } catch (err) {
        stopRec();
        if (err && err.name !== 'NotAllowedError') {
          afficherToastDock('⚠ Capture impossible : ' + (err.message || 'erreur'));
        }
      }
    }

    function selectionnerZoneEtEnregistrer() {
      fermerRecMenu();
      if (!recZoneOverlay || !recZoneBox) return;
      recZoneOverlay.classList.add('actif');
      recZoneBox.style.display = 'none';

      let startX = 0, startY = 0, selecting = false;

      const cleanup = () => {
        recZoneOverlay.classList.remove('actif');
        recZoneBox.style.display = 'none';
        recZoneOverlay.removeEventListener('mousedown', onDown);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onKey);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') {
          cleanup();
          afficherToastDock('Sélection de zone annulée');
        }
      };

      const onDown = (e) => {
        if (e.button !== 0) return;
        selecting = true;
        startX = e.clientX;
        startY = e.clientY;
        recZoneBox.style.left = startX + 'px';
        recZoneBox.style.top = startY + 'px';
        recZoneBox.style.width = '0px';
        recZoneBox.style.height = '0px';
        recZoneBox.style.display = 'block';
      };

      const onMove = (e) => {
        if (!selecting) return;
        const x = Math.min(startX, e.clientX);
        const y = Math.min(startY, e.clientY);
        const w = Math.abs(e.clientX - startX);
        const h = Math.abs(e.clientY - startY);
        recZoneBox.style.left = x + 'px';
        recZoneBox.style.top = y + 'px';
        recZoneBox.style.width = w + 'px';
        recZoneBox.style.height = h + 'px';
        if (recZoneDim) recZoneDim.textContent = Math.round(w) + ' × ' + Math.round(h) + ' px';
      };

      const onUp = (e) => {
        if (!selecting) return;
        selecting = false;
        const x = Math.min(startX, e.clientX);
        const y = Math.min(startY, e.clientY);
        const w = Math.abs(e.clientX - startX);
        const h = Math.abs(e.clientY - startY);
        cleanup();
        if (w >= 30 && h >= 30) {
          startRec({ x, y, w, h }, 'Capture de la zone');
        } else {
          afficherToastDock('Zone trop petite (minimum 30×30 px)');
        }
      };

      recZoneOverlay.addEventListener('mousedown', onDown);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      window.addEventListener('keydown', onKey);
    }

    btnDockRec.addEventListener('click', function (e) {
      e.stopPropagation();
      if ((recInstance && recInstance.state === 'recording') || countdownTimer) {
        stopRec();
        return;
      }
      if (e.shiftKey) {
        selectionnerZoneEtEnregistrer();
        return;
      }
      const det = detecterLecteurVideoPage();
      if (btnRecVideoAuto) {
        btnRecVideoAuto.hidden = !det;
      }
      const seraOuvert = !recMenu.classList.contains('ouvert');
      recMenu.classList.toggle('ouvert', seraOuvert);
      if (seraOuvert) {
        actualiserInfosFluxMenu();
        fluxRefreshTimer = setInterval(actualiserInfosFluxMenu, 1000);
      } else {
        fermerRecMenu();
      }
    });

    btnDockRec.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if ((recInstance && recInstance.state === 'recording') || countdownTimer) {
        stopRec();
      } else {
        selectionnerZoneEtEnregistrer();
      }
    });

    if (btnRecVideoAuto) {
      btnRecVideoAuto.addEventListener('mouseenter', function () {
        const det = detecterLecteurVideoPage();
        if (det && det.rect && recPreviewBox) {
          recPreviewBox.style.left = det.rect.x + 'px';
          recPreviewBox.style.top = det.rect.y + 'px';
          recPreviewBox.style.width = det.rect.w + 'px';
          recPreviewBox.style.height = det.rect.h + 'px';
          recPreviewBox.style.display = 'block';
        }
      });
      btnRecVideoAuto.addEventListener('mouseleave', cacherApercuVideo);
      btnRecVideoAuto.addEventListener('click', function (e) {
        e.stopPropagation();
        const det = detecterLecteurVideoPage();
        if (det && det.rect) {
          startRec(det.rect, 'Capture du lecteur vidéo');
        } else {
          afficherToastDock('Aucun lecteur vidéo visible détecté');
          fermerRecMenu();
        }
      });
    }

    if (btnRecPlein) {
      btnRecPlein.addEventListener('click', function (e) {
        e.stopPropagation();
        startRec(null, 'Capture de l\'onglet');
      });
    }

    if (btnRecZone) {
      btnRecZone.addEventListener('click', function (e) {
        e.stopPropagation();
        selectionnerZoneEtEnregistrer();
      });
    }

    document.addEventListener('click', function (e) {
      if (!recWrap.contains(e.target)) fermerRecMenu();
    });
  })();

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.source !== 'nm-traducteur') return;
    if (ev.data.type === 'NM_ST_ETAT') {
      stActifPage = Boolean(ev.data.actif);
      const vidAvant = aVideosPage;
      aVideosPage = Boolean(ev.data.aVideos);
      if (aVideosPage && !vidAvant) masqueManuellement = false;
      majBtnSousTitresDock();
      majVisibiliteDock();
    } else if (ev.data.type === 'NM_OCR_LIRE') {
      const idReq = ev.data.id;
      const txt = String(ev.data.texte || '').trim();
      const voix = String(ev.data.voix || 'auto').trim() || 'auto';
      notifierOcrAudio('NM_OCR_ACK', { id: idReq });
      if (!txt) {
        notifierOcrAudio('NM_OCR_FIN', { id: idReq, ok: false, erreur: 'Texte vide' });
        return;
      }
      if (txt.length > 1450) {
        lancerLectureSegments(txt, voix, idReq, 'OCR Français');
      } else {
        lancerLecture(txt, voix, null, null, idReq);
      }
    } else if (ev.data.type === 'NM_OCR_STOP') {
      genLectureId += 1;
      if (ocrLectureIdActif !== null) {
        const idStop = ocrLectureIdActif;
        ocrLectureIdActif = null;
        notifierOcrAudio('NM_OCR_FIN', { id: idStop, ok: false, annule: true });
      }
      lecteurAudio.pause();
      audioEnChargement = false;
      arreterLecturePageComplete();
      majBtnMiniPlay();
    } else if (ev.data.type === 'NM_OCR_LIRE_PAGE_BULLES') {
      const okBulles = lancerLecturePageComplete();
      notifierOcrAudio('NM_OCR_PAGE_ACK', { ok: Boolean(okBulles) });
    }
  });
  setTimeout(function () {
    try { window.postMessage({ source: 'nm-barre-verticale', type: 'NM_ST_PING' }, '*'); } catch (_) {}
  }, 500);

  // Déplacement vertical libre à la souris sur la capsule
  if (dockVert) {
    let dragV = false, startY = 0, origTop = 0;
    dockVert.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0 || ev.target.closest('button')) return;
      dragV = true;
      const r = dockWrap.getBoundingClientRect();
      startY = ev.clientY;
      origTop = r.top + r.height / 2;
      ev.preventDefault();
    });
    window.addEventListener('mousemove', function (ev) {
      if (!dragV) return;
      const nt = Math.max(120, Math.min(window.innerHeight - 120, origTop + (ev.clientY - startY)));
      dockWrap.style.top = Math.round(nt) + 'px';
      dockWrap.style.transform = 'translateY(-50%)';
    });
    window.addEventListener('mouseup', function () { dragV = false; });
  }

  // Raccourci clavier Alt + B pour afficher/masquer ou déplier la barre à tout moment
  document.addEventListener('keydown', function (e) {
    if (e.altKey && e.key.toLowerCase() === 'b') {
      masqueManuellement = false;
      majVisibiliteDock();
      if (dockPortefeuilleActif) {
        utilisateurADeplieCettePage = true;
        appliquerEtatPortefeuille(false);
      }
    }
  });

  document.addEventListener('fullscreenchange', function () {
    const cible = document.fullscreenElement || document.body || document.documentElement;
    if (hote && hote.parentNode !== cible) {
      try { cible.appendChild(hote); } catch (_) {}
    }
  });

  function aliasesVoix(v) {
    const n = [v && v.nom];
    if (v && Array.isArray(v.noms_precedents)) n.push.apply(n, v.noms_precedents);
    return n.filter(Boolean);
  }
  function nomsVoixCorrespondent(a, b) {
    const n = function (s) { return String(s || '').replace(/[\s.…]+$/g, '').trim().toLowerCase(); };
    a = n(a); b = n(b);
    if (!a || !b) return false;
    if (a === b) return true;
    const pref = function (x, y) { return x.startsWith(y) && (x.length === y.length || ' (-–—,'.indexOf(x.charAt(y.length)) >= 0); };
    return pref(a, b) || pref(b, a);
  }
  function nomVoixActuel(val, liste) {
    if (!val || String(val).toLowerCase() === 'auto') return null;
    const hit = (liste || []).find(function (v) {
      return aliasesVoix(v).some(function (a) { return nomsVoixCorrespondent(a, val); });
    });
    return hit ? hit.nom : null;
  }
  function remplirMenuVoix() {
    const liste = (configVoix && configVoix.voix_liste && configVoix.voix_liste.length) ? configVoix.voix_liste : VOIX_DEFAUT;
    menuVoix.innerHTML = '';

    const btnAuto = document.createElement('button');
    btnAuto.type = 'button';
    btnAuto.className = 'voix-item';
    btnAuto.innerHTML = '<span>✨ Auto (FR / EN)</span><span class="voix-tag">Auto</span>';
    btnAuto.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btnAuto.addEventListener('click', function () {
      fermerBulle();
      lancerLecture(texteSelectionne, 'auto');
    });
    menuVoix.appendChild(btnAuto);

    if (configGeminiVoix && /(^|\.)cafeyn\.co$/i.test(location.hostname)) {
      const btnGem = document.createElement('button');
      btnGem.type = 'button';
      btnGem.className = 'voix-item';
      const actifGem = geminiCafeynActif();
      btnGem.innerHTML = '<span>✨ Préparer avec Gemini : ' + (actifGem ? 'oui' : 'non') + '</span><span class="voix-tag">Gemini</span>';
      btnGem.addEventListener('mousedown', function (e) { e.preventDefault(); });
      btnGem.addEventListener('click', function (e) {
        e.stopPropagation();
        try { localStorage.setItem('nm_cafeyn_gemini', actifGem ? '0' : '1'); } catch (_) {}
        remplirMenuVoix();
      });
      menuVoix.appendChild(btnGem);
    }

    liste.forEach(function (v) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'voix-item';
      const estDefFr = !!(configVoix && (v.nom === configVoix.voix_fr || aliasesVoix(v).some(function (a) { return nomsVoixCorrespondent(a, configVoix.voix_fr); })));
      const estGoogle = v.moteur === 'google' || String(v.nom || '').indexOf('Google ') === 0;
      const tag = estGoogle ? ('Google · ' + (v.langue || 'Gratuit')) : (v.langue || '');
      b.innerHTML = `<span>${v.nom.replace(/</g, '&lt;')}${estDefFr ? ' ★' : ''}</span><span class="voix-tag">${tag.replace(/</g, '&lt;')}</span>`;
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        fermerBulle();
        lancerLecture(texteSelectionne, v.nom);
      });
      menuVoix.appendChild(b);
    });

    const valAvant = selectVoix.value;
    selectVoix.innerHTML = '<option value="auto">✨ Auto (FR / EN)</option>';
    const grpXai = document.createElement('optgroup');
    grpXai.label = 'xAI Studio';
    const grpGoogle = document.createElement('optgroup');
    grpGoogle.label = 'Google (Gratuit)';
    liste.forEach(function (v) {
      const opt = document.createElement('option');
      opt.value = v.nom;
      opt.textContent = v.langue ? `${v.nom} (${v.langue})` : v.nom;
      if (v.moteur === 'google' || String(v.nom || '').indexOf('Google ') === 0) {
        grpGoogle.appendChild(opt);
      } else {
        grpXai.appendChild(opt);
      }
    });
    if (grpXai.children.length) selectVoix.appendChild(grpXai);
    if (grpGoogle.children.length) selectVoix.appendChild(grpGoogle);
    const valCible = nomVoixActuel(valAvant, liste) || valAvant;
    if (valCible && Array.from(selectVoix.options).some(function (o) { return o.value === valCible; })) selectVoix.value = valCible;
    else selectVoix.value = 'auto';
  }

  function fermerBulle() {
    bulle.classList.remove('visible');
    menuVoix.classList.remove('ouvert');
    menuOuvert = false;
  }

  function positionnerBulle() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      fermerBulle();
      return;
    }
    const txt = (sel.toString() || '').trim();
    if (txt.length < 8) {
      fermerBulle();
      return;
    }
    const elActif = document.activeElement;
    if (elActif && (elActif.tagName === 'INPUT' || elActif.tagName === 'TEXTAREA' || elActif.isContentEditable)) {
      fermerBulle();
      return;
    }

    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      fermerBulle();
      return;
    }

    texteSelectionne = txt;
    const x = Math.min(Math.max(12, rect.left + rect.width / 2 - 48), window.innerWidth - 130);
    const y = rect.top > 56 ? (rect.top - 42) : Math.min(window.innerHeight - 54, rect.bottom + 10);
    bulle.style.left = Math.round(x) + 'px';
    bulle.style.top = Math.round(y) + 'px';
    bulle.classList.add('visible');
  }

  async function requeterAudioTts(texte, voix, traduireVers) {
    const cleCache = !traduireVers ? ((geminiCafeynActif() ? 'gem::' : '') + (voix || 'auto') + '::' + texte) : '';
    if (cleCache) {
      const cache = cacheAudioOcr.get(cleCache);
      if (cache) return cache;
      const enVol = prefetchesAudio.get(cleCache);
      if (enVol) return enVol;
    }

    const payload = { texte: texte, voix: voix || 'auto' };
    if (traduireVers === 'fr' || traduireVers === 'en') payload.traduire_vers = traduireVers;

    const viaGemini = !traduireVers && geminiCafeynActif();
    const promBase = viaGemini
      ? appelService('POST', '/voix/passage/lire', {
          texte: texte,
          voix: voix || 'auto',
          voix2: (configGeminiVoix && configGeminiVoix.voix2_defaut) || '',
          gemini: true,
          prompt_id: (configGeminiVoix && configGeminiVoix.prompt_defaut) || 'prompt-spacexai-voice',
          livre: 'cafeyn',
          delai_gemini_s: (configGeminiVoix && configGeminiVoix.delai_gemini_s) || 35
        }, 150000).then(function (rep) {
          if (rep && rep.ok && rep.audio_b64) { rep.texte_lu = rep.texte_lu || texte; return rep; }
          return appelService('POST', '/voix/xai/lire', payload, 65000);
        }, function () { return appelService('POST', '/voix/xai/lire', payload, 65000); })
      : appelService('POST', '/voix/xai/lire', payload, 65000);
    const prom = promBase
      .then(function (rep) {
        if (rep && rep.ok && rep.audio_b64 && cleCache) {
          cacheAudioOcr.set(cleCache, rep);
          if (cacheAudioOcr.size > 40) {
            const firstK = cacheAudioOcr.keys().next().value;
            if (firstK) cacheAudioOcr.delete(firstK);
          }
        }
        return rep;
      })
      .finally(function () {
        if (cleCache) prefetchesAudio.delete(cleCache);
      });

    if (cleCache) prefetchesAudio.set(cleCache, prom);
    return prom;
  }

  function appliquerReponseAudioTts(rep, opts) {
    const o = opts || {};
    const mime = rep.mime || 'audio/mpeg';
    const dataUrl = 'data:' + mime + ';base64,' + rep.audio_b64;
    derniereLangueLue = rep.langue === 'en' ? 'en' : 'fr';
    if (rep.texte_lu) {
      lecteurExtrait.textContent = rep.texte_lu.length > 180 ? rep.texte_lu.slice(0, 180) + '…' : rep.texte_lu;
    }
    const nomVoix = rep.voix || 'xAI Voice';
    const suffixeTitre = o.suffixeTitre ? (' · ' + o.suffixeTitre) : '';
    lecteurTitre.innerHTML = `${SVG_HP}<span>${(nomVoix + suffixeTitre).replace(/</g, '&lt;')}</span>`;
    if (btnReduire) {
      btnReduire.textContent = initialesVoix(nomVoix);
      btnReduire.title = nomVoix + ' — cliquer pour ouvrir/fermer les réglages';
    }
    lecteurStatut.className = 'lecteur-statut ok';
    const libLang = derniereLangueLue === 'en' ? (rep.traduit ? 'Traduit en anglais' : 'Anglais · auto') : (rep.traduit ? 'Traduit en français' : 'Français');
    lecteurStatut.textContent = o.statutPret || (`✓ Audio prêt (${libLang})`);
    if (btnTraduireLire) {
      btnTraduireLire.hidden = false;
      btnTraduireLire.disabled = Boolean(o.desactiverTrad);
      btnTraduireLire.textContent = derniereLangueLue === 'en' ? '→ FR' : '→ EN';
      btnTraduireLire.title = derniereLangueLue === 'en'
        ? 'Traduire en français et lire avec ta voix française'
        : 'Traduire en anglais et lire avec Google Femme — US';
    }
    if (btnMiniTrad) {
      btnMiniTrad.disabled = Boolean(o.desactiverTrad);
      btnMiniTrad.title = derniereLangueLue === 'en'
        ? 'Traduire en français et lire avec ta voix française'
        : 'Traduire en anglais et lire avec Google Femme — US';
    }
    if (dockTagLang) {
      dockTagLang.textContent = derniereLangueLue === 'en' ? 'FR' : 'EN';
    }
    audioPret = true;
    lecteurAudio.src = dataUrl;
    lecteurAudio.playbackRate = vitesses[idxVitesse];
    lecteurAudio.hidden = false;
    btnDl.href = dataUrl;
    btnDl.hidden = false;
    majBtnMiniPlay();
    majVisibiliteDock();

    if (lecturePageEtat.chronoFin) {
      const ms = Math.round(performance.now() - lecturePageEtat.chronoFin);
      lecturePageEtat.dernierDelaiMs = ms;
      lecturePageEtat.chronoFin = 0;
      try { console.info('[cafeyn-voix] transition : ' + ms + ' ms'); } catch (_) {}
    }
    const promPlay = lecteurAudio.play();
    if (promPlay && typeof promPlay.catch === 'function') {
      promPlay.catch(function (errPlay) {
        if (ocrLectureIdActif !== null && ocrLectureIdActif === o.ocrReqId) {
          const idE = ocrLectureIdActif;
          ocrLectureIdActif = null;
          notifierOcrAudio('NM_OCR_FIN', { id: idE, ok: false, erreur: String((errPlay && errPlay.message) || errPlay) });
        }
      });
    }
  }

  async function lancerLecture(texte, voix, btnOrigine, traduireVers, ocrReqId) {
    const t = (texte || '').trim();
    if (!t) return;
    if (!traduireVers) dernierTexteLu = t;
    if (lecturePageEtat.actif || fileLectureEtat.actif) arreterLecturePageComplete();

    const monGen = ++genLectureId;
    if (ocrLectureIdActif !== null && ocrLectureIdActif !== ocrReqId) {
      const idPrec = ocrLectureIdActif;
      ocrLectureIdActif = null;
      notifierOcrAudio('NM_OCR_FIN', { id: idPrec, ok: false, annule: true });
    }
    ocrLectureIdActif = ocrReqId !== undefined && ocrReqId !== null ? ocrReqId : null;

    if (btnOrigine) btnOrigine.classList.add('en-cours');
    masqueManuellement = false;
    audioEnChargement = true;
    audioPret = false;
    majBtnMiniPlay();
    majVisibiliteDock();

    lecteurExtrait.textContent = t.length > 180 ? t.slice(0, 180) + '…' : t;
    lecteurTitre.innerHTML = `${SVG_HP}<span>${(traduireVers === 'en' ? 'Traduction EN…' : (traduireVers === 'fr' ? 'Traduction FR…' : (voix && voix !== 'auto' ? 'xAI · ' + voix : 'Lecteur Vocal xAI'))).replace(/</g, '&lt;')}</span>`;
    lecteurStatut.className = 'lecteur-statut';
    lecteurStatut.innerHTML = `<span class="spinner"></span><span>${traduireVers ? ('Traduction en ' + (traduireVers === 'en' ? 'anglais' : 'français') + ' & génération audio…') : 'Génération audio xAI Studio en arrière-plan…'}</span>`;
    lecteurAudio.pause();
    lecteurAudio.hidden = true;
    if (btnMiniTrad) btnMiniTrad.disabled = true;
    if (btnTraduireLire) btnTraduireLire.disabled = true;
    btnDl.hidden = true;

    try {
      const rep = await requeterAudioTts(t, voix, traduireVers);
      if (monGen !== genLectureId) return;
      audioEnChargement = false;
      if (rep && rep.ok && rep.audio_b64) {
        appliquerReponseAudioTts(rep, { ocrReqId: ocrReqId });
        if (autoEnchainer) prechargerParagrapheSuivantAuto();
      } else {
        const msgErr = (rep && rep.erreur) || 'Erreur de génération audio.';
        lecteurStatut.className = 'lecteur-statut err';
        lecteurStatut.textContent = '⚠ ' + msgErr;
        lecteurTitre.innerHTML = `${SVG_HP}<span>⚠ Erreur audio</span>`;
        if (btnTraduireLire) btnTraduireLire.disabled = false;
        if (btnMiniTrad) btnMiniTrad.disabled = !dernierTexteLu;
        majBtnMiniPlay();
        if (ocrLectureIdActif !== null && ocrLectureIdActif === ocrReqId) {
          const idE = ocrLectureIdActif;
          ocrLectureIdActif = null;
          notifierOcrAudio('NM_OCR_FIN', { id: idE, ok: false, erreur: msgErr });
        }
      }
    } catch (err) {
      if (monGen !== genLectureId) return;
      audioEnChargement = false;
      const msgErr = String((err && err.message) || err);
      lecteurStatut.className = 'lecteur-statut err';
      lecteurStatut.textContent = '⚠ ' + msgErr;
      lecteurTitre.innerHTML = `${SVG_HP}<span>⚠ Erreur audio</span>`;
      if (btnTraduireLire) btnTraduireLire.disabled = false;
      if (btnMiniTrad) btnMiniTrad.disabled = !dernierTexteLu;
      majBtnMiniPlay();
      if (ocrLectureIdActif !== null && ocrLectureIdActif === ocrReqId) {
        const idE = ocrLectureIdActif;
        ocrLectureIdActif = null;
        notifierOcrAudio('NM_OCR_FIN', { id: idE, ok: false, erreur: msgErr });
      }
    } finally {
      if (btnOrigine) btnOrigine.classList.remove('en-cours');
    }
  }

  // ------------------------------------------------------------------ Lecture page entière en continu
  const SELECTEUR_EXCLUSION_PAGE = 'script, style, noscript, svg, template, nav, header, footer, aside, button, select, textarea, input, [role="navigation"], [role="banner"], [role="contentinfo"], [role="dialog"], [aria-hidden="true"], #nm-xai-voice-host, #nm-cafeyn-sync-host, #nm-cafeyn-lecture-toast, .nm-hp-btn-groupe, .nm-hp-page-btn, .nm-hp-queue-btn, #nav-ocr-barre, #nav-ocr-calques, #nav-ocr-panneau-fr, #nav-ocr-bulle-unique, #nav-ocr-bu-prog, .nav-ocr-bloc-trad, .nav-ocr-actions-ext, .nav-ocr-menu-voix-pop, .ac-articlebutton, [class*="articlebutton"], .ac-article-footer, .ac-topbar, .or-topbar, .or-summary-pages, .or-articlecard';

  function estNoeudTexteValide(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest(SELECTEUR_EXCLUSION_PAGE)) return false;
    const cs = getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.05) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    return true;
  }

  function nettoyerTexteBloc(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.nm-hp-btn-groupe, .nm-hp-page-btn, .nm-hp-queue-btn, .nm-hp-inline, button, nav, script, style, svg, [aria-hidden="true"], .ac-articlebutton, [class*="articlebutton"]').forEach(function (n) {
      n.remove();
    });
    return String(clone.innerText || clone.textContent || '').replace(/[\s\u00A0]+/g, ' ').trim();
  }

  function ajouterPonctuationSiAbsente(txt) {
    const s = String(txt || '').trim();
    if (!s) return '';
    return /[.!?…:;»"')\]—–]$/.test(s) ? s : (s + '.');
  }

  function activerModeTexteCafeyn(forcer) {
    if (!/(^|\.)cafeyn\.co$/i.test(location.hostname)) return false;
    const b = document.querySelector('button.or-floatingbutton[data-testid="smart-reader"]');
    if (!b || document.querySelector('.or-summary') || articleCafeynVisible()) return false;
    if (!forcer) {
      const cle = 'nm-cafeyn-texte-auto';
      let faits = [];
      try { faits = JSON.parse(sessionStorage.getItem(cle) || '[]'); } catch (_) { faits = []; }
      if (faits.indexOf(location.pathname) >= 0) return false;
      faits.push(location.pathname);
      try { sessionStorage.setItem(cle, JSON.stringify(faits.slice(-30))); } catch (_) {}
    }
    b.click();
    return true;
  }
  (function initModeTexteCafeynAuto() {
    if (!/(^|\.)cafeyn\.co$/i.test(location.hostname)) return;
    setInterval(function () {
      if (/\/reader\//i.test(location.pathname)) activerModeTexteCafeyn(false);
    }, 1500);
  })();

  function blocsCafeynComplets(ac) {
    const racine = ac.querySelector('.ac-article-content') || ac;
    const exclu = 'button, nav, script, style, svg, [aria-hidden="true"], .ac-articlebutton, [class*="articlebutton"], .ac-article-footer, #nm-xai-voice-host';
    const sortie = [];
    function ajouter(el) {
      const clone = el.cloneNode(true);
      clone.querySelectorAll(exclu).forEach(function (n) { n.remove(); });
      let txt = String(clone.textContent || '').replace(/[\s\u00A0]+/g, ' ').trim();
      txt = txt.replace(/^\+\s+/, '');
      if (txt.length < 3) return;
      if (sortie.length && sortie[sortie.length - 1] === txt) return;
      sortie.push(txt);
    }
    ac.querySelectorAll('.ac-article-title, .ac-article-heading').forEach(function (el) {
      if (!racine.contains(el) && !el.closest(exclu)) ajouter(el);
    });
    racine.querySelectorAll('p, h1, h2, h3, h4, blockquote, li, div').forEach(function (el) {
      if (el.closest(exclu)) return;
      if (el.tagName === 'DIV') {
        if (el.querySelector('p, h1, h2, h3, h4, blockquote, li, div')) return;
      } else if (el.querySelector('p, h1, h2, h3, h4, blockquote, li')) {
        return;
      }
      ajouter(el);
    });
    return sortie.map(ajouterPonctuationSiAbsente);
  }

  function extraireTexteCompletPage() {
    const vusElements = [];
    const morceaux = [];
    const dejaVuTexte = new Set();

    function pousserBloc(el, minLen) {
      if (!estNoeudTexteValide(el)) return;
      for (let i = 0; i < vusElements.length; i++) {
        if (vusElements[i] === el || vusElements[i].contains(el)) return;
      }
      const txt = nettoyerTexteBloc(el);
      if (txt.length < (minLen || 3)) return;
      if (morceaux.length && morceaux[morceaux.length - 1] === txt) return;
      if (dejaVuTexte.has(txt) && txt.length < 140) return;
      vusElements.push(el);
      dejaVuTexte.add(txt);
      morceaux.push(ajouterPonctuationSiAbsente(txt));
    }

    const acArticles = Array.from(document.querySelectorAll('.or-article-container .ac-article, .ac-article'));
    const acVisible = acArticles.find(function (el) {
      if (!el.isConnected) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 120 && r.height > 80 && (el.innerText || '').trim().length >= 80;
    });

    if (acVisible) {
      const selCafeyn = '.ac-article-title, .ac-article-heading, .ac-article-quote, .ac-article-paragraphtitle, .ac-article-paragraph, .ac-article-section p, .ac-article-section h1, .ac-article-section h2, .ac-article-section h3, .ac-article-section blockquote, .ac-article-section li';
      acVisible.querySelectorAll(selCafeyn).forEach(function (el) {
        pousserBloc(el, 3);
      });
      let complets = [];
      try { complets = blocsCafeynComplets(acVisible); } catch (_) { complets = []; }
      const longA = morceaux.join(' ').length;
      const longB = complets.join(' ').length;
      if (complets.length && longB > longA * 1.03) {
        return { texte: complets.join('\n\n'), estPageImageCafeyn: false, nbBlocs: complets.length, nbCar: longB };
      }
      if (morceaux.length) {
        return { texte: morceaux.join('\n\n'), estPageImageCafeyn: false, nbBlocs: morceaux.length, nbCar: longA };
      }
    }

    const estCafeynLecteur = /(^|\.)cafeyn\.co$/i.test(location.hostname) && /\/reader\//i.test(location.pathname);
    if (estCafeynLecteur) {
      return { texte: '', estPageImageCafeyn: true, nbBlocs: 0 };
    }

    const candidatsRacine = Array.from(document.querySelectorAll('article, main, [role="main"], .article-content, .article-body, .post-content, .entry-content, .story-body, .contenu, #content, #main-content'));
    let racine = null;
    let meilleurScore = 0;
    candidatsRacine.forEach(function (cand) {
      if (!estNoeudTexteValide(cand)) return;
      const len = nettoyerTexteBloc(cand).length;
      if (len >= 180 && len > meilleurScore) {
        meilleurScore = len;
        racine = cand;
      }
    });
    if (!racine) racine = document.body || document.documentElement;

    const blocsCandidats = racine ? Array.from(racine.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, dd, figcaption, pre, div')) : [];
    blocsCandidats.forEach(function (el) {
      if (!estNoeudTexteValide(el)) return;
      const tag = el.tagName;
      if (tag === 'DIV') {
        const aSousBlocs = el.querySelector('p, h1, h2, h3, h4, li, blockquote, dd, pre');
        if (aSousBlocs) return;
        const sousDivTexte = Array.from(el.querySelectorAll('div')).some(function (d) {
          return (d.innerText || '').trim().length >= 12;
        });
        if (sousDivTexte) return;
        pousserBloc(el, 18);
      } else {
        const sousBloc = el.querySelector('p, blockquote, h1, h2, h3, h4, dd, pre');
        if (sousBloc && (sousBloc.innerText || '').trim().length >= 12) return;
        pousserBloc(el, 3);
      }
    });

    let resultat = morceaux.join('\n\n');
    if (resultat.length < 80 && racine) {
      const brut = nettoyerTexteBloc(racine);
      if (brut.length >= 40) {
        resultat = ajouterPonctuationSiAbsente(brut);
      }
    }
    return { texte: resultat, estPageImageCafeyn: false, nbBlocs: morceaux.length };
  }

  function decouperTexteEnSegments(texte, maxPremier, maxSuivants) {
    const limite1 = maxPremier || 1100;
    const limiteN = maxSuivants || 1550;
    const brut = String(texte || '').trim();
    if (!brut) return [];

    const paragraphes = brut.split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean);
    const unites = [];

    paragraphes.forEach(function (p) {
      if (p.length <= limiteN) {
        unites.push({ txt: p, finParagraphe: true });
        return;
      }
      const phrases = p.split(/(?<=[.!?…])\s+/).map(function (s) { return s.trim(); }).filter(Boolean);
      phrases.forEach(function (ph, idxPh) {
        const estFinP = idxPh === phrases.length - 1;
        if (ph.length <= limiteN) {
          unites.push({ txt: ph, finParagraphe: estFinP });
          return;
        }
        const mots = ph.split(/\s+/);
        let morceau = '';
        mots.forEach(function (mot) {
          if (mot.length > limiteN) {
            if (morceau) {
              unites.push({ txt: morceau.trim(), finParagraphe: false });
              morceau = '';
            }
            for (let k = 0; k < mot.length; k += limiteN) {
              unites.push({ txt: mot.slice(k, k + limiteN), finParagraphe: false });
            }
            return;
          }
          if (!morceau) morceau = mot;
          else if (morceau.length + 1 + mot.length <= limiteN) morceau += ' ' + mot;
          else {
            unites.push({ txt: morceau.trim(), finParagraphe: false });
            morceau = mot;
          }
        });
        if (morceau) unites.push({ txt: morceau.trim(), finParagraphe: estFinP });
      });
    });

    const segments = [];
    let courant = '';
    unites.forEach(function (u) {
      const lim = segments.length === 0 ? limite1 : limiteN;
      if (!courant) {
        courant = u.txt;
      } else {
        const sep = ' ';
        if (courant.length + sep.length + u.txt.length <= lim) {
          courant += sep + u.txt;
        } else {
          segments.push(courant.trim());
          courant = u.txt;
        }
      }
    });
    if (courant.trim()) segments.push(courant.trim());
    return segments;
  }

  function texteSegment(seg) {
    if (!seg) return '';
    return typeof seg === 'string' ? seg : String(seg.texte || '').trim();
  }

  function voixSegment(seg) {
    if (seg && typeof seg === 'object' && seg.voix) return String(seg.voix);
    return lecturePageEtat.voix || 'auto';
  }

  function prechargerSegment(idx) {
    if (!lecturePageEtat.actif) return;
    if (idx < 0 || idx >= lecturePageEtat.segments.length) return;
    const seg = lecturePageEtat.segments[idx];
    const txt = texteSegment(seg);
    if (!txt) return;
    requeterAudioTts(txt, voixSegment(seg), null).catch(function () {});
  }

  function collecterBullesOcrTraduites(voixDefaut) {
    const res = [];
    const panneauUnique = document.getElementById('nav-ocr-bulle-unique');
    if (panneauUnique) {
      const items = Array.from(panneauUnique.querySelectorAll('.nav-ocr-bu-item'));
      items.forEach(function (el, i) {
        if (el.dataset.inclus === '0') return;
        const txt = String(el.dataset.trad || '').trim();
        if (!txt) return;
        const idxAttr = parseInt(el.dataset.buIndex || String(i), 10);
        res.push({
          texte: txt,
          voix: (el.dataset.voix && el.dataset.voix.trim()) ? el.dataset.voix.trim() : (voixDefaut || 'auto'),
          titre: 'Bulle ' + (i + 1),
          el: el,
          buIndex: isNaN(idxAttr) ? i : idxAttr
        });
      });
      if (res.length) return res;
    }

    const calques = document.getElementById('nav-ocr-calques');
    if (calques && calques.style.opacity !== '0') {
      const boites = Array.from(calques.querySelectorAll('.nav-ocr-bloc-trad')).filter(function (b) {
        if (!b.isConnected) return false;
        const cs = getComputedStyle(b);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        return Boolean(String(b.dataset.trad || '').trim());
      });
      boites.sort(function (a, b) {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (Math.abs(ra.top - rb.top) > 28) return ra.top - rb.top;
        return ra.left - rb.left;
      });
      boites.forEach(function (b, i) {
        const txt = String(b.dataset.trad || '').trim();
        res.push({
          texte: txt,
          voix: (b.dataset.voix && b.dataset.voix.trim()) ? b.dataset.voix.trim() : (voixDefaut || 'auto'),
          titre: 'Bulle ' + (i + 1),
          el: b,
          buIndex: i
        });
      });
    }
    return res;
  }

  async function jouerSegmentCourant(monGen) {
    if (!lecturePageEtat.actif || monGen !== genLectureId) return;
    const idx = lecturePageEtat.index;
    const total = lecturePageEtat.segments.length;
    const segObj = lecturePageEtat.segments[idx];
    const segTxt = texteSegment(segObj);
    const segVoix = voixSegment(segObj);
    if (!segTxt) return;

    document.querySelectorAll('.nm-ocr-en-lecture').forEach(function (n) {
      n.classList.remove('nm-ocr-en-lecture');
    });
    if (segObj && typeof segObj === 'object') {
      if (segObj.el && segObj.el.isConnected) {
        segObj.el.classList.add('nm-ocr-en-lecture');
        try { segObj.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      }
      if (typeof segObj.buIndex === 'number') {
        notifierOcrAudio('NM_OCR_BULLE_ACTIVE', { index: segObj.buIndex, voix: segVoix });
      }
    }

    masqueManuellement = false;
    audioEnChargement = true;
    audioPret = false;
    majBtnMiniPlay();
    majVisibiliteDock();

    const etiquettePart = (segObj && typeof segObj === 'object' && segObj.titre)
      ? (segObj.titre + (total > 1 ? (' (' + (idx + 1) + '/' + total + ')') : ''))
      : (total > 1 ? ('Partie ' + (idx + 1) + '/' + total) : 'Texte complet');
    const infoVoix = (segVoix && segVoix !== 'auto') ? (' · ' + segVoix) : '';
    lecteurExtrait.textContent = segTxt.length > 180 ? segTxt.slice(0, 180) + '…' : segTxt;
    lecteurTitre.innerHTML = `${SVG_HP}<span>${(lecturePageEtat.titreBase + ' · ' + etiquettePart).replace(/</g, '&lt;')}</span>`;
    lecteurStatut.className = 'lecteur-statut';
    lecteurStatut.innerHTML = `<span class="spinner"></span><span>Préparation ${(etiquettePart + infoVoix).replace(/</g, '&lt;')} (suivant préchargé)…</span>`;
    lecteurAudio.pause();
    lecteurAudio.hidden = true;
    if (btnMiniTrad) btnMiniTrad.disabled = true;
    if (btnTraduireLire) btnTraduireLire.disabled = true;
    btnDl.hidden = true;

    try {
      const rep = await requeterAudioTts(segTxt, segVoix, null);
      if (monGen !== genLectureId || !lecturePageEtat.actif) return;
      audioEnChargement = false;
      if (rep && rep.ok && rep.audio_b64) {
        const statutMsg = total > 1
          ? (`✓ Lecture continue · ${etiquettePart}${infoVoix}${idx + 1 < total ? ' (suivant préchargé)' : ' (fin)'}`)
          : (`✓ Audio prêt (${segVoix && segVoix !== 'auto' ? segVoix : 'texte complet'})`);
        appliquerReponseAudioTts(rep, {
          ocrReqId: lecturePageEtat.ocrReqId,
          suffixeTitre: etiquettePart,
          statutPret: statutMsg,
          desactiverTrad: true
        });
        if (idx + 1 < total) {
          prechargerSegment(idx + 1);
        } else {
          prechargerSuiteCafeyn(segVoix);
        }
      } else {
        const msgErr = (rep && rep.erreur) || 'Erreur de génération audio.';
        arreterLecturePageComplete();
        lecteurStatut.className = 'lecteur-statut err';
        lecteurStatut.textContent = '⚠ ' + msgErr;
        lecteurTitre.innerHTML = `${SVG_HP}<span>⚠ Erreur audio</span>`;
        majBtnMiniPlay();
        if (ocrLectureIdActif !== null) {
          const idE = ocrLectureIdActif;
          ocrLectureIdActif = null;
          notifierOcrAudio('NM_OCR_FIN', { id: idE, ok: false, erreur: msgErr });
        }
      }
    } catch (err) {
      if (monGen !== genLectureId) return;
      audioEnChargement = false;
      const msgErr = String((err && err.message) || err);
      arreterLecturePageComplete();
      lecteurStatut.className = 'lecteur-statut err';
      lecteurStatut.textContent = '⚠ ' + msgErr;
      lecteurTitre.innerHTML = `${SVG_HP}<span>⚠ Erreur audio</span>`;
      majBtnMiniPlay();
      if (ocrLectureIdActif !== null) {
        const idE = ocrLectureIdActif;
        ocrLectureIdActif = null;
        notifierOcrAudio('NM_OCR_FIN', { id: idE, ok: false, erreur: msgErr });
      }
    }
  }

  function lancerLectureSegmentsPersonnalises(items, titreBase, indexDepart, modeForce) {
    const segmentsFinal = [];
    (items || []).forEach(function (it, idxItem) {
      const t = String((it && it.texte) || '').trim();
      if (!t) return;
      const morceaux = t.length > 1550 ? decouperTexteEnSegments(t, 1100, 1550) : [t];
      morceaux.forEach(function (m, idxM) {
        segmentsFinal.push({
          texte: m,
          voix: (it && it.voix) ? it.voix : 'auto',
          titre: (it && it.titre) ? (morceaux.length > 1 ? (it.titre + ' · part ' + (idxM + 1)) : it.titre) : ('Bulle ' + (idxItem + 1)),
          el: (it && it.el) ? it.el : null,
          buIndex: (it && typeof it.buIndex === 'number') ? it.buIndex : idxItem
        });
      });
    });
    if (!segmentsFinal.length) return false;

    dernierTexteLu = segmentsFinal.map(function (s) { return s.texte; }).join('\n\n');
    retirerSurbrillanceLecture();

    const monGen = ++genLectureId;
    if (ocrLectureIdActif !== null) {
      const idPrec = ocrLectureIdActif;
      ocrLectureIdActif = null;
      notifierOcrAudio('NM_OCR_FIN', { id: idPrec, ok: false, annule: true });
    }

    lecturePageEtat.actif = true;
    lecturePageEtat.mode = modeForce || 'page';
    lecturePageEtat.segments = segmentsFinal;
    lecturePageEtat.index = Math.max(0, Math.min(segmentsFinal.length - 1, indexDepart || 0));
    lecturePageEtat.voix = segmentsFinal[0].voix || 'auto';
    lecturePageEtat.ocrReqId = null;
    lecturePageEtat.titreBase = titreBase || 'Bulles traduites';

    jouerSegmentCourant(monGen);
    return true;
  }

  function lancerLectureSegments(texte, voix, ocrReqId, titreBase, indexDepart, modeForce) {
    const t = String(texte || '').trim();
    if (!t) return false;
    const segments = decouperTexteEnSegments(t, 1100, 1550);
    if (!segments.length) return false;

    dernierTexteLu = t;
    retirerSurbrillanceLecture();

    const monGen = ++genLectureId;
    if (ocrLectureIdActif !== null && ocrLectureIdActif !== ocrReqId) {
      const idPrec = ocrLectureIdActif;
      ocrLectureIdActif = null;
      notifierOcrAudio('NM_OCR_FIN', { id: idPrec, ok: false, annule: true });
    }
    ocrLectureIdActif = (ocrReqId !== undefined && ocrReqId !== null) ? ocrReqId : null;

    lecturePageEtat.actif = true;
    lecturePageEtat.mode = modeForce || ((ocrReqId !== undefined && ocrReqId !== null) ? 'segments' : 'page');
    lecturePageEtat.segments = segments;
    lecturePageEtat.index = Math.max(0, Math.min(segments.length - 1, indexDepart || 0));
    lecturePageEtat.voix = voix || 'auto';
    lecturePageEtat.ocrReqId = ocrLectureIdActif;
    lecturePageEtat.titreBase = titreBase || 'Page entière';

    jouerSegmentCourant(monGen);
    return true;
  }

  function lancerLecturePageComplete() {
    fileLectureEtat.actif = false;
    fileLectureEtat.preparationArticle = false;
    const voixChoisie = (selectVoix && selectVoix.value) ? selectVoix.value : 'auto';

    const bullesOcr = collecterBullesOcrTraduites(voixChoisie);
    if (bullesOcr.length > 0) {
      return lancerLectureSegmentsPersonnalises(bullesOcr, 'Bulles traduites', 0, 'page');
    }

    const ext = extraireTexteCompletPage();
    if (!ext || !ext.texte || ext.texte.length < 20) {
      const modeTexteActive = Boolean(ext && ext.estPageImageCafeyn && activerModeTexteCafeyn(true));
      masqueManuellement = false;
      majVisibiliteDock();
      lecteur.classList.add('ouvert');
      if (btnReduire) btnReduire.classList.add('ouvert');
      lecteurTitre.innerHTML = `${SVG_HP}<span>Page entière</span>`;
      lecteurStatut.className = 'lecteur-statut err';
      lecteurStatut.textContent = modeTexteActive
        ? 'Mode texte Cafeyn activé : ouvre un article puis relance la lecture.'
        : ext && ext.estPageImageCafeyn
        ? '⚠ Page Cafeyn en mode image : ouvrez l\'article texte ou utilisez OCR (FR sans traduction).'
        : '⚠ Aucun texte exploitable détecté sur cette page.';
      return false;
    }
    return lancerLectureSegments(ext.texte, voixChoisie, null, 'Page entière', 0);
  }

  window.addEventListener('nm-xai-voice-lire', function (e) {
    const detail = (e && e.detail) || {};
    if (detail.texte) lancerLecture(detail.texte, detail.voix || 'auto');
  });

  // ------------------------------------------------------------------ Petit HP intégré sur YouTube
  function injecterHpYouTube() {
    if (!/(^|\.)youtube\.com$/i.test(location.hostname)) return;

    const commentaires = document.querySelectorAll('ytd-comment-view-model, ytd-comment-renderer');
    for (let i = 0; i < commentaires.length; i++) {
      const c = commentaires[i];
      if (c.dataset.nmHpOk) continue;
      const toolbar = c.querySelector('#toolbar');
      const texteEl = c.querySelector('#content-text');
      if (!toolbar || !texteEl) continue;
      c.dataset.nmHpOk = '1';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nm-hp-inline';
      btn.title = 'Lire ce commentaire avec xAI Studio (EN → Google Femme — US)';
      btn.innerHTML = SVG_HP;
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        const t = (texteEl.innerText || texteEl.textContent || '').trim();
        if (t) lancerLecture(t, 'auto', btn);
      });
      toolbar.appendChild(btn);
    }

    const desc = document.querySelector('#description-inline-expander, ytd-text-inline-expander');
    if (desc && !desc.dataset.nmHpOk) {
      const txtDesc = (desc.innerText || '').trim();
      if (txtDesc.length >= 25) {
        desc.dataset.nmHpOk = '1';
        const btnD = document.createElement('button');
        btnD.type = 'button';
        btnD.className = 'nm-hp-inline';
        btnD.style.cssText = 'position:absolute; top:8px; right:8px; z-index:5;';
        btnD.title = 'Lire la description avec xAI Studio';
        btnD.innerHTML = SVG_HP;
        if (getComputedStyle(desc).position === 'static') desc.style.position = 'relative';
        btnD.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          const t = (desc.innerText || '').trim();
          if (t) lancerLecture(t, 'auto', btnD);
        });
        desc.appendChild(btnD);
      }
    }
  }

  // ------------------------------------------------------------------ Petit HP intégré sur X / Twitter
  function injecterHpX() {
    if (!/(^|\.)(x\.com|twitter\.com)$/i.test(location.hostname)) return;
    const tweets = document.querySelectorAll('article[data-testid="tweet"]');
    for (let i = 0; i < tweets.length; i++) {
      const tw = tweets[i];
      if (tw.dataset.nmHpOk) continue;
      const barre = tw.querySelector('[role="group"]');
      const txtEl = tw.querySelector('[data-testid="tweetText"]');
      if (!barre || !txtEl) continue;
      tw.dataset.nmHpOk = '1';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nm-hp-inline';
      btn.title = 'Lire ce post avec xAI Studio (EN → Google Femme — US)';
      btn.innerHTML = SVG_HP;
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        const t = (txtEl.innerText || '').trim();
        if (t) lancerLecture(t, 'auto', btn);
      });
      barre.appendChild(btn);
    }
  }

  function scannerHpIntegres() {
    injecterHpYouTube();
    injecterHpX();
  }

  // ------------------------------------------------------------------ Lecture continue & HP + mémorisation visibles en permanence
  function injecterStylesPage() {
    if (document.getElementById('nm-xai-style-page')) return;
    const st = document.createElement('style');
    st.id = 'nm-xai-style-page';
    st.textContent = `
      .nm-hp-btn-groupe {
        display: inline-flex !important;
        align-items: center !important;
        gap: 4px !important;
        float: right !important;
        margin: 0 0 6px 10px !important;
        vertical-align: middle !important;
        position: relative !important;
        z-index: 12 !important;
        user-select: none !important;
      }
      .nm-hp-page-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 26px !important;
        height: 26px !important;
        border-radius: 50% !important;
        background: #16181c !important;
        border: 1px solid rgba(255, 255, 255, 0.24) !important;
        color: #e7e9ea !important;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.45) !important;
        cursor: pointer !important;
        padding: 0 !important;
        float: right !important;
        margin: 0 0 6px 10px !important;
        vertical-align: middle !important;
        z-index: 10 !important;
        user-select: none !important;
        transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
      }
      .nm-hp-btn-groupe .nm-hp-page-btn {
        float: none !important;
        margin: 0 !important;
      }
      .nm-hp-page-btn:hover {
        background: #ffffff !important;
        color: #18181b !important;
        border-color: #ffffff !important;
        transform: scale(1.08) !important;
      }
      .nm-hp-page-btn.en-lecture {
        background: #1d9bf0 !important;
        color: #ffffff !important;
        border-color: #1d9bf0 !important;
        box-shadow: 0 0 12px rgba(29, 155, 240, 0.6) !important;
      }
      .nm-hp-page-btn.en-cours {
        background: #3f3f46 !important;
        border-color: rgba(255, 255, 255, 0.5) !important;
      }
      .nm-hp-queue-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 26px !important;
        height: 26px !important;
        border-radius: 50% !important;
        background: #16181c !important;
        border: 1px solid rgba(56, 189, 248, 0.48) !important;
        color: #38bdf8 !important;
        font: 800 13px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.45) !important;
        cursor: pointer !important;
        padding: 0 !important;
        user-select: none !important;
        transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
      }
      .nm-hp-queue-btn:hover {
        background: #0ea5e9 !important;
        color: #ffffff !important;
        border-color: #ffffff !important;
        transform: scale(1.08) !important;
      }
      .nm-hp-queue-btn.memorise {
        background: #0ea5e9 !important;
        color: #ffffff !important;
        border-color: #38bdf8 !important;
        font-size: 11px !important;
      }
      .nm-hp-queue-btn.en-lecture-file {
        background: #22c55e !important;
        color: #ffffff !important;
        border-color: #86efac !important;
        box-shadow: 0 0 12px rgba(34, 197, 94, 0.65) !important;
      }
      .nm-hp-queue-btn.deja-lu {
        background: #1e3a5f !important;
        color: #bae6fd !important;
        border-color: #38bdf8 !important;
      }
      .nm-article-memorise {
        outline: 2px solid rgba(14, 165, 233, 0.55) !important;
        outline-offset: 2px !important;
        border-radius: 8px !important;
      }
      .nm-paragraphe-en-lecture {
        position: relative !important;
        outline: 2px solid rgba(29, 155, 240, 0.75) !important;
        outline-offset: 4px !important;
        border-radius: 6px !important;
        background-color: rgba(29, 155, 240, 0.08) !important;
        transition: outline 0.2s ease, background-color 0.2s ease !important;
      }
      .nm-ocr-en-lecture {
        outline: 2px solid #f4212e !important;
        outline-offset: 2px !important;
        box-shadow: 0 0 16px rgba(244, 33, 46, 0.45) !important;
      }
      body.nm-hp-page-masque .nm-hp-btn-groupe,
      body.nm-hp-page-masque .nm-hp-page-btn,
      body.nm-hp-page-masque .nm-hp-queue-btn {
        display: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function bloquerPropagationCafeyn(btn) {
    if (!btn) return;
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (evtName) {
      btn.addEventListener(evtName, function (ev) {
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      });
    });
  }

  function normaliserTitreArticle(txt) {
    return String(txt || '').replace(/[\s\u00A0]+/g, ' ').trim().toLowerCase();
  }

  function extraireTitreCarteCafeyn(card) {
    if (!card) return 'Article Cafeyn';
    const elT = card.querySelector('.or-articlecard-title') || card.querySelector('h1, h2, h3, p');
    const txt = elT ? nettoyerTexteBloc(elT) : nettoyerTexteBloc(card);
    const propre = txt || 'Article Cafeyn';
    return propre.length > 72 ? propre.slice(0, 72) + '…' : propre;
  }

  function extraireTitreBloc(el) {
    const txt = nettoyerTexteBloc(el);
    if (!txt) return 'Paragraphe sélectionné';
    return txt.length > 68 ? txt.slice(0, 68) + '…' : txt;
  }

  function trouverItemDansFile(el, kind, titreNorm) {
    for (let i = 0; i < fileArticles.length; i++) {
      const it = fileArticles[i];
      if (el && (it.cardEl === el || it.el === el)) return i;
      if (kind === 'cafeyn_card' && it.kind === 'cafeyn_card' && titreNorm && it.titreNorm === titreNorm) {
        if (el && !it.cardEl) it.cardEl = el;
        return i;
      }
    }
    return -1;
  }

  function synchroniserBadgesFileDOM() {
    document.querySelectorAll('.nm-article-memorise').forEach(function (node) {
      node.classList.remove('nm-article-memorise');
    });

    const boutonsQ = document.querySelectorAll('.nm-hp-queue-btn');
    for (let i = 0; i < boutonsQ.length; i++) {
      const b = boutonsQ[i];
      const fid = b.dataset.nmFileId || '';
      const kind = b.dataset.nmKind || 'bloc';
      const titreNorm = b.dataset.nmTitreNorm || '';
      let idx = -1;
      if (fid) {
        idx = fileArticles.findIndex(function (it) { return it.id === fid; });
      }
      if (idx === -1) {
        const refEl = b._nmTargetEl || b.closest('.or-articlecard') || b.parentElement;
        idx = trouverItemDansFile(refEl, kind, titreNorm);
      }

      b.classList.remove('memorise', 'en-lecture-file', 'deja-lu');
      if (idx >= 0) {
        const it = fileArticles[idx];
        b.dataset.nmFileId = it.id;
        b.classList.add('memorise');
        if (it.statut === 'en_cours') {
          b.classList.add('en-lecture-file');
          b.textContent = String(idx + 1);
          b.title = 'En cours de lecture (' + (idx + 1) + '/' + fileArticles.length + ') : ' + it.titre + ' — cliquer pour retirer';
        } else if (it.statut === 'lu') {
          b.classList.add('deja-lu');
          b.textContent = '✓';
          b.title = 'Déjà lu (' + (idx + 1) + '/' + fileArticles.length + ') : ' + it.titre + ' — cliquer pour retirer';
        } else {
          b.textContent = String(idx + 1);
          b.title = 'Mémorisé #' + (idx + 1) + ' : ' + it.titre + ' — cliquer pour retirer';
        }
        const cibleVis = it.cardEl || it.el;
        if (cibleVis && cibleVis.isConnected) {
          cibleVis.classList.add('nm-article-memorise');
        }
      } else {
        b.dataset.nmFileId = '';
        b.textContent = '+';
        b.title = kind === 'cafeyn_card'
          ? 'Mémoriser cet article pour le lire à la suite avec xAI'
          : 'Mémoriser ce texte dans la liste de lecture continue';
      }
    }
  }

  function rendreListeFileTiroir() {
    if (!lecteurFileBox || !lecteurFileListe || !lecteurFileTitre) return;
    const nb = fileArticles.length;
    lecteurFileBox.hidden = nb === 0;
    lecteurFileTitre.textContent = 'Articles mémorisés (' + nb + ')';
    lecteurFileListe.innerHTML = '';

    if (!nb) return;
    fileArticles.forEach(function (it, idx) {
      const row = document.createElement('div');
      row.className = 'file-item' + (it.statut === 'en_cours' ? ' en-cours' : (it.statut === 'lu' ? ' lu' : ''));

      const numSpan = document.createElement('span');
      numSpan.className = 'file-item-num';
      numSpan.textContent = it.statut === 'lu' ? '✓' : String(idx + 1);

      const titreSpan = document.createElement('span');
      titreSpan.className = 'file-item-titre';
      titreSpan.title = it.titre;
      titreSpan.textContent = it.titre;

      const etatSpan = document.createElement('span');
      etatSpan.className = 'file-item-etat';
      etatSpan.textContent = it.statut === 'en_cours' ? '▶ en cours' : (it.statut === 'lu' ? '✓ lu' : (it.kind === 'cafeyn_card' ? 'article' : 'bloc'));

      const btnSuppr = document.createElement('button');
      btnSuppr.type = 'button';
      btnSuppr.className = 'file-item-suppr';
      btnSuppr.title = 'Retirer cet article de la file';
      btnSuppr.textContent = '×';
      btnSuppr.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        retirerArticleDeFile(it.id);
      });

      row.appendChild(numSpan);
      row.appendChild(titreSpan);
      row.appendChild(etatSpan);
      row.appendChild(btnSuppr);
      lecteurFileListe.appendChild(row);
    });
  }

  function retirerArticleDeFile(id) {
    const idx = fileArticles.findIndex(function (it) { return it.id === id; });
    if (idx === -1) return;
    const etaitEnCours = fileLectureEtat.actif && fileLectureEtat.indexArticle === idx;
    fileArticles.splice(idx, 1);

    if (fileArticles.length === 0) {
      if (fileLectureEtat.actif) {
        stopperCompletementLecture();
      } else {
        majUiHpPageRouge();
        synchroniserBadgesFileDOM();
        rendreListeFileTiroir();
      }
      return;
    }

    if (fileLectureEtat.actif) {
      if (idx < fileLectureEtat.indexArticle) {
        fileLectureEtat.indexArticle -= 1;
      } else if (etaitEnCours) {
        if (fileLectureEtat.indexArticle >= fileArticles.length) {
          stopperCompletementLecture();
          return;
        }
        jouerArticleFile(fileLectureEtat.indexArticle, ++genLectureId);
      }
    }

    majUiHpPageRouge();
    synchroniserBadgesFileDOM();
    rendreListeFileTiroir();
  }

  function viderFileArticles() {
    const nbAvant = fileArticles.length;
    fileArticles = [];
    if (fileLectureEtat.actif || (lecturePageEtat.actif && lecturePageEtat.mode === 'file')) {
      stopperCompletementLecture();
    } else {
      majUiHpPageRouge();
      synchroniserBadgesFileDOM();
      rendreListeFileTiroir();
    }
    if (nbAvant > 0 && lecteurStatut) {
      lecteurStatut.className = 'lecteur-statut ok';
      lecteurStatut.textContent = '✓ ' + nbAvant + ' article(s) mémorisé(s) effacé(s)';
    }
    return nbAvant;
  }

  function basculerArticleDansFile(opts) {
    const el = opts.el;
    const kind = opts.kind || 'bloc';
    const titre = opts.titre || 'Article';
    const titreNorm = opts.titreNorm || normaliserTitreArticle(titre);
    const idxExistant = trouverItemDansFile(el, kind, titreNorm);

    if (idxExistant >= 0) {
      retirerArticleDeFile(fileArticles[idxExistant].id);
      return false;
    }

    const nouvelItem = {
      id: 'art_' + (++compteurFileId),
      kind: kind,
      titre: titre,
      titreNorm: titreNorm,
      cardEl: kind === 'cafeyn_card' ? el : null,
      el: kind === 'bloc' ? el : null,
      texte: kind === 'bloc' ? nettoyerTexteBloc(el) : '',
      texteCache: null,
      statut: 'attente'
    };
    fileArticles.push(nouvelItem);
    masqueManuellement = false;
    majVisibiliteDock();
    majUiHpPageRouge();
    synchroniserBadgesFileDOM();
    rendreListeFileTiroir();
    return true;
  }

  function attendreDelai(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function ouvrirEtExtraireArticleCafeyn(item, monGen) {
    if (item.texteCache && item.texteCache.length >= 60) {
      return { texte: item.texteCache, complet: true };
    }

    const trouverAcVisible = function () {
      const acs = document.querySelectorAll('.or-article-container .ac-article, .ac-article');
      for (let i = 0; i < acs.length; i++) {
        const a = acs[i];
        if (!a.isConnected) continue;
        const cs = getComputedStyle(a);
        if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = a.getBoundingClientRect();
        if (r.width > 120 && r.height > 80) return a;
      }
      return null;
    };

    let texteAvant = '';
    const acOuvert = trouverAcVisible();
    if (acOuvert) {
      texteAvant = nettoyerTexteBloc(acOuvert);
      const btnRetour = document.querySelector('.ac-topbar button, .ac-topbar [role="button"], .ac-article-header button');
      if (btnRetour) {
        btnRetour.click();
        for (let t = 0; t < 8; t++) {
          await attendreDelai(150);
          if (monGen !== genLectureId || !fileLectureEtat.actif) return null;
          if (!trouverAcVisible()) break;
        }
      }
    }

    let carte = (item.cardEl && item.cardEl.isConnected) ? item.cardEl : null;
    if (!carte) {
      const cartes = Array.from(document.querySelectorAll('.or-articlecard'));
      carte = cartes.find(function (c) {
        return normaliserTitreArticle(extraireTitreCarteCafeyn(c)) === item.titreNorm;
      }) || null;
      if (carte) item.cardEl = carte;
    }

    const texteFallback = carte ? nettoyerTexteBloc(carte) : (item.titre || '');
    if (!carte) {
      return { texte: texteFallback, complet: false };
    }

    try { carte.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (_) {}
    const cibleClic = carte.querySelector('.or-articlecard-title') || carte;
    cibleClic.click();
    if (cibleClic !== carte) {
      setTimeout(function () {
        if (monGen === genLectureId && fileLectureEtat.actif && !trouverAcVisible()) {
          try { carte.click(); } catch (_) {}
        }
      }, 180);
    }

    const motsTitre = (item.titreNorm || '').split(/\s+/).filter(function (w) { return w.length >= 4; }).slice(0, 3);
    const debut = Date.now();
    while (Date.now() - debut < 6500) {
      await attendreDelai(150);
      if (monGen !== genLectureId || !fileLectureEtat.actif) return null;
      const ac = trouverAcVisible();
      if (!ac) continue;
      const ext = extraireTexteCompletPage();
      if (ext && ext.texte && ext.texte.length >= 60) {
        const normExt = normaliserTitreArticle(ext.texte);
        const titreMatch = !motsTitre.length || motsTitre.every(function (m) { return normExt.includes(m); });
        if (!texteAvant || ext.texte !== texteAvant || titreMatch) {
          await attendreDelai(200);
          if (monGen !== genLectureId || !fileLectureEtat.actif) return null;
          const extFinal = extraireTexteCompletPage();
          const finalTxt = (extFinal && extFinal.texte && extFinal.texte.length >= 60) ? extFinal.texte : ext.texte;
          item.texteCache = finalTxt;
          return { texte: finalTxt, complet: true };
        }
      }
    }

    return { texte: texteFallback, complet: false };
  }

  async function jouerArticleFile(idxArticle, monGen) {
    if (!fileLectureEtat.actif || monGen !== genLectureId) return;
    if (idxArticle < 0 || idxArticle >= fileArticles.length) {
      arreterLecturePageComplete();
      return;
    }

    fileLectureEtat.indexArticle = idxArticle;
    fileLectureEtat.preparationArticle = true;
    fileArticles.forEach(function (it, idx) {
      if (idx === idxArticle) it.statut = 'en_cours';
      else if (it.statut === 'en_cours') it.statut = idx < idxArticle ? 'lu' : 'attente';
    });

    const item = fileArticles[idxArticle];
    masqueManuellement = false;
    majVisibiliteDock();
    majUiHpPageRouge();
    synchroniserBadgesFileDOM();
    rendreListeFileTiroir();

    const titreBase = 'Article ' + (idxArticle + 1) + '/' + fileArticles.length + ' — ' + item.titre;
    lecteurTitre.innerHTML = `${SVG_HP}<span>${titreBase.replace(/</g, '&lt;')}</span>`;
    lecteurExtrait.textContent = item.titre;
    lecteurStatut.className = 'lecteur-statut';
    lecteurStatut.innerHTML = `<span class="spinner"></span><span>Chargement article ${idxArticle + 1}/${fileArticles.length}…</span>`;
    lecteurAudio.pause();
    lecteurAudio.hidden = true;
    btnDl.hidden = true;

    let texteArticle = '';
    if (item.kind === 'cafeyn_card') {
      const resCaf = await ouvrirEtExtraireArticleCafeyn(item, monGen);
      if (!resCaf || monGen !== genLectureId || !fileLectureEtat.actif) return;
      texteArticle = resCaf.texte || '';
    } else {
      if (item.el && item.el.isConnected) {
        try { item.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
        texteArticle = nettoyerTexteBloc(item.el) || item.texte || '';
      } else {
        texteArticle = item.texte || '';
      }
    }

    if (monGen !== genLectureId || !fileLectureEtat.actif) return;
    fileLectureEtat.preparationArticle = false;

    if (!texteArticle || texteArticle.length < 10) {
      item.statut = 'lu';
      if (idxArticle + 1 < fileArticles.length) {
        jouerArticleFile(idxArticle + 1, ++genLectureId);
      } else {
        arreterLecturePageComplete();
        lecteurStatut.className = 'lecteur-statut err';
        lecteurStatut.textContent = '⚠ Aucun texte exploitable trouvé dans cet article.';
      }
      return;
    }

    const voixChoisie = (selectVoix && selectVoix.value) ? selectVoix.value : (fileLectureEtat.voix || 'auto');
    const lanceOk = lancerLectureSegments(texteArticle, voixChoisie, null, titreBase, 0, 'file');
    if (lanceOk && item.kind === 'bloc' && item.el && item.el.isConnected) {
      elementEnCoursDeLecture = item.el;
      item.el.classList.add('nm-paragraphe-en-lecture');
    }
    majUiHpPageRouge();
    synchroniserBadgesFileDOM();
    rendreListeFileTiroir();
  }

  function lancerLectureFileArticles() {
    if (!fileArticles.length) return false;
    let indexDepart = fileArticles.findIndex(function (it) { return it.statut !== 'lu'; });
    if (indexDepart === -1) {
      fileArticles.forEach(function (it) { it.statut = 'attente'; });
      indexDepart = 0;
    }

    retirerSurbrillanceLecture();
    fileLectureEtat.actif = true;
    fileLectureEtat.voix = (selectVoix && selectVoix.value) ? selectVoix.value : 'auto';
    fileLectureEtat.indexArticle = indexDepart;

    const monGen = ++genLectureId;
    jouerArticleFile(indexDepart, monGen);
    return true;
  }

  function estElementLisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('nav, header, footer, button, a, input, textarea, select, [contenteditable="true"], #nm-xai-voice-host, #nm-cafeyn-sync-host, #nm-cafeyn-lecture-toast, .nav-ocr-dock, #nav-ocr-bulle-unique, #nav-ocr-bu-prog, .nav-ocr-actions-ext, .nav-ocr-menu-voix-pop, #dock-wrap')) return false;
    const txt = (el.innerText || '').trim();
    if (txt.length < 40) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 100 || r.height < 16) return false;
    return true;
  }

  function listerParagraphesLisibles() {
    const selecteurs = 'article p, main p, .post-content p, .article-content p, .entry-content p, .contenu p, p, blockquote, dd, .comment-body, .post-content';
    const candidats = Array.from(document.querySelectorAll(selecteurs));
    const resultat = [];
    const vus = new Set();
    for (let i = 0; i < candidats.length; i++) {
      const el = candidats[i];
      if (vus.has(el)) continue;
      if (estElementLisible(el)) {
        vus.add(el);
        resultat.push(el);
      }
    }
    return resultat;
  }

  function retirerSurbrillanceLecture() {
    if (elementEnCoursDeLecture) {
      elementEnCoursDeLecture.classList.remove('nm-paragraphe-en-lecture');
    }
    if (boutonEnCoursDeLecture) {
      boutonEnCoursDeLecture.classList.remove('en-lecture');
    }
    document.querySelectorAll('.nm-ocr-en-lecture').forEach(function (n) {
      n.classList.remove('nm-ocr-en-lecture');
    });
    elementEnCoursDeLecture = null;
    boutonEnCoursDeLecture = null;
  }

  function lancerLectureBloc(el, btnAssocie, elTexteSource) {
    const sourceTexte = elTexteSource || el;
    if (!el || !sourceTexte) return;
    retirerSurbrillanceLecture();
    elementEnCoursDeLecture = el;
    boutonEnCoursDeLecture = btnAssocie || el.querySelector('.nm-hp-page-btn');
    el.classList.add('nm-paragraphe-en-lecture');
    if (boutonEnCoursDeLecture) boutonEnCoursDeLecture.classList.add('en-lecture');

    const texte = nettoyerTexteBloc(sourceTexte);
    if (texte) {
      lancerLecture(texte, 'auto', boutonEnCoursDeLecture);
    }
  }

  function estLecteurCafeyn() {
    return /(^|\.)cafeyn\.co$/i.test(location.hostname) && /\/reader\//i.test(location.pathname);
  }
  function articleCafeynVisible() {
    const acs = document.querySelectorAll('.or-article-container .ac-article, .ac-article');
    for (let i = 0; i < acs.length; i++) {
      const a = acs[i];
      if (!a.isConnected) continue;
      const cs = getComputedStyle(a);
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = a.getBoundingClientRect();
      if (r.width > 120 && r.height > 80) return a;
    }
    return null;
  }
  function titreArticleCafeynOuvert() {
    const ac = articleCafeynVisible();
    if (!ac) return '';
    const h = ac.querySelector('.ac-article-title, .ac-article-heading, h1, h2, h3');
    return normaliserTitreArticle(h ? (h.innerText || h.textContent) : '');
  }
  function carteCafeynSuivante() {
    const cartes = Array.from(document.querySelectorAll('.or-articlecard'));
    if (!cartes.length) return null;
    const titre = titreArticleCafeynOuvert();
    if (!titre) return null;
    const idx = cartes.findIndex(function (c) {
      return normaliserTitreArticle(extraireTitreCarteCafeyn(c)) === titre;
    });
    if (idx < 0) return null;
    return cartes[idx + 1] || null;
  }
  function itemDepuisCarteCafeyn(carte) {
    if (!carte) return null;
    const titre = extraireTitreCarteCafeyn(carte) || 'Article suivant';
    return {
      id: 'art_auto_' + (++compteurFileId),
      kind: 'cafeyn_card',
      titre: titre,
      titreNorm: normaliserTitreArticle(titre),
      cardEl: carte,
      el: null,
      texte: '',
      texteCache: null,
      statut: 'attente'
    };
  }
  function textePremierSegment(texte, voix) {
    const segs = decouperTexteEnSegments(texte, 1100, 1550);
    return segs[0] ? { texte: (typeof segs[0] === 'string' ? segs[0] : segs[0].txt || segs[0].texte || ''), voix: voix || 'auto' } : null;
  }
  function prechargerParagrapheSuivantAuto() {
    if (!autoEnchainer || !elementEnCoursDeLecture) return;
    const liste = listerParagraphesLisibles();
    let idx = liste.indexOf(elementEnCoursDeLecture);
    if (idx < 0) return;
    const el = liste[idx + 1];
    if (!el) return;
    const t = nettoyerTexteBloc(el);
    if (!t) return;
    const voix = (selectVoix && selectVoix.value) ? selectVoix.value : 'auto';
    requeterAudioTts(t, voix, null).catch(function () {});
  }
  function prechargerSuiteCafeyn(voix) {
    const v = voix || (selectVoix && selectVoix.value) || 'auto';
    if (lecturePageEtat.mode === 'file' && fileLectureEtat.actif) {
      const suiv = fileArticles[fileLectureEtat.indexArticle + 1];
      const txt = suiv && (suiv.texteCache || suiv.texte);
      if (txt && txt.length >= 20) {
        const prem = textePremierSegment(txt, v);
        if (prem) requeterAudioTts(prem.texte, prem.voix, null).catch(function () {});
      }
      return;
    }
    if (!autoEnchainer || !estLecteurCafeyn()) return;
    const carte = carteCafeynSuivante();
    if (!carte) return;
    const titre = normaliserTitreArticle(extraireTitreCarteCafeyn(carte));
    const acs = document.querySelectorAll('.ac-article');
    for (let i = 0; i < acs.length; i++) {
      const ac = acs[i];
      if (ac === articleCafeynVisible()) continue;
      const h = ac.querySelector('.ac-article-title, .ac-article-heading, h1, h2, h3');
      const tNorm = normaliserTitreArticle(h ? (h.innerText || '') : '');
      if (titre && tNorm && tNorm === titre) {
        const sel = '.ac-article-title, .ac-article-heading, .ac-article-quote, .ac-article-paragraphtitle, .ac-article-paragraph, .ac-article-section p, .ac-article-section h1, .ac-article-section h2, .ac-article-section h3, .ac-article-section blockquote, .ac-article-section li';
        const morceaux = [];
        ac.querySelectorAll(sel).forEach(function (el) {
          const t = (el.innerText || '').trim();
          if (t) morceaux.push(t);
        });
        if (morceaux.join('\n\n').length >= 60) {
          const prem = textePremierSegment(morceaux.join('\n\n'), v);
          if (prem) requeterAudioTts(prem.texte, prem.voix, null).catch(function () {});
        }
        return;
      }
    }
  }
  function enchaineArticleCafeynSuivant() {
    const carte = carteCafeynSuivante();
    if (!carte) return false;
    const item = itemDepuisCarteCafeyn(carte);
    lecturePageEtat.chronoFin = performance.now();
    const monGen = ++genLectureId;
    lecturePageEtat.actif = true;
    lecturePageEtat.mode = 'page';
    fileLectureEtat.actif = true;
    (async function () {
      const res = await ouvrirEtExtraireArticleCafeyn(item, monGen);
      if (monGen !== genLectureId || !lecturePageEtat.actif) return;
      fileLectureEtat.actif = false;
      const texte = (res && res.texte) || '';
      if (!texte || texte.length < 20) {
        if (!enchaineArticleCafeynSuivant()) {
          arreterLecturePageComplete();
          if (lecteurStatut) {
            lecteurStatut.className = 'lecteur-statut ok';
            lecteurStatut.textContent = '✓ Enchaînement terminé (fin des articles)';
          }
        }
        return;
      }
      const voix = lecturePageEtat.voix || ((selectVoix && selectVoix.value) ? selectVoix.value : 'auto');
      lancerLectureSegments(texte, voix, null, item.titre, 0, 'page');
    })();
    return true;
  }

  function enchainerParagrapheSuivant() {
    const liste = listerParagraphesLisibles();
    if (!liste.length) {
      retirerSurbrillanceLecture();
      return;
    }
    let idxActuel = liste.indexOf(elementEnCoursDeLecture);
    if (idxActuel === -1 && elementEnCoursDeLecture) {
      idxActuel = liste.findIndex(function (item) {
        return (elementEnCoursDeLecture.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      }) - 1;
    }

    const idxSuivant = idxActuel + 1;
    if (idxSuivant >= 0 && idxSuivant < liste.length) {
      const elSuivant = liste[idxSuivant];
      retirerSurbrillanceLecture();
      elementEnCoursDeLecture = elSuivant;
      elSuivant.classList.add('nm-paragraphe-en-lecture');
      boutonEnCoursDeLecture = elSuivant.querySelector('.nm-hp-page-btn');
      if (boutonEnCoursDeLecture) boutonEnCoursDeLecture.classList.add('en-lecture');

      elSuivant.scrollIntoView({ behavior: 'smooth', block: 'center' });
      lecturePageEtat.chronoFin = performance.now();
      const texte = nettoyerTexteBloc(elSuivant);
      if (texte) {
        const voix = (selectVoix && selectVoix.value) ? selectVoix.value : 'auto';
        lancerLecture(texte, voix, boutonEnCoursDeLecture);
      }
    } else {
      retirerSurbrillanceLecture();
      if (lecteurStatut) {
        lecteurStatut.className = 'lecteur-statut ok';
        lecteurStatut.textContent = '✓ Enchaînement terminé (fin du texte)';
      }
    }
  }

  function demarrerLectureDepuisPremierVisible() {
    const liste = listerParagraphesLisibles();
    if (!liste.length) return;
    const vH = window.innerHeight;
    let cible = liste.find(function (el) {
      const r = el.getBoundingClientRect();
      return r.bottom > 80 && r.top < vH * 0.7;
    });
    if (!cible) cible = liste[0];
    if (cible) {
      cible.scrollIntoView({ behavior: 'smooth', block: 'center' });
      lancerLectureBloc(cible);
    }
  }

  function creerGroupeHpEtQueue(opts) {
    const groupe = document.createElement('span');
    groupe.className = 'nm-hp-btn-groupe';

    const btnHp = document.createElement('button');
    btnHp.type = 'button';
    btnHp.className = 'nm-hp-page-btn';
    btnHp.title = opts.titreHp || 'Lire ce texte avec xAI Studio (EN → Google Femme — US)';
    btnHp.innerHTML = SVG_HP;
    bloquerPropagationCafeyn(btnHp);
    btnHp.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      lancerLectureBloc(opts.blocHighlight, btnHp, opts.blocTexte);
    });

    const btnQueue = document.createElement('button');
    btnQueue.type = 'button';
    btnQueue.className = 'nm-hp-queue-btn';
    btnQueue.dataset.nmKind = opts.kind;
    btnQueue.dataset.nmTitreNorm = opts.titreNorm;
    btnQueue._nmTargetEl = opts.elCibleQueue;
    btnQueue.textContent = '+';
    btnQueue.title = opts.kind === 'cafeyn_card'
      ? 'Mémoriser cet article pour le lire à la suite avec xAI'
      : 'Mémoriser ce texte dans la liste de lecture continue';
    bloquerPropagationCafeyn(btnQueue);
    btnQueue.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      const titreActuel = opts.kind === 'cafeyn_card'
        ? extraireTitreCarteCafeyn(opts.elCibleQueue)
        : extraireTitreBloc(opts.elCibleQueue);
      basculerArticleDansFile({
        el: opts.elCibleQueue,
        kind: opts.kind,
        titre: titreActuel,
        titreNorm: normaliserTitreArticle(titreActuel)
      });
    });

    groupe.appendChild(btnHp);
    groupe.appendChild(btnQueue);
    return groupe;
  }

  function actualiserHpPagePermanents() {
    if (estSiteIntegre) return;
    injecterStylesPage();
    if (!document.body) return;

    if (!hpToujoursVisibles) {
      document.body.classList.add('nm-hp-page-masque');
      return;
    }
    document.body.classList.remove('nm-hp-page-masque');

    const estCafeynPage = /(^|\.)cafeyn\.co$/i.test(location.hostname);

    if (estCafeynPage) {
      const cartes = document.querySelectorAll('.or-articlecard');
      for (let i = 0; i < cartes.length; i++) {
        const card = cartes[i];
        if (!card.isConnected) continue;
        if (card.querySelector('.nm-hp-btn-groupe') || card.dataset.nmHpCardOk === '1') continue;
        const r = card.getBoundingClientRect();
        if (r.width < 100 || r.height < 24) continue;
        if (nettoyerTexteBloc(card).length < 12) continue;

        const ancre = card.querySelector('.or-articlecard-title') || card.querySelector('p') || card;
        if (!ancre || ancre.querySelector('.nm-hp-btn-groupe, .nm-hp-page-btn')) continue;

        card.querySelectorAll('.nm-hp-btn-groupe, .nm-hp-page-btn, .nm-hp-queue-btn').forEach(function (oldB) {
          oldB.remove();
        });

        card.dataset.nmHpCardOk = '1';
        const titreCarte = extraireTitreCarteCafeyn(card);
        const groupe = creerGroupeHpEtQueue({
          kind: 'cafeyn_card',
          elCibleQueue: card,
          blocHighlight: card,
          blocTexte: card,
          titreNorm: normaliserTitreArticle(titreCarte),
          titreHp: 'Lire ce résumé avec xAI Studio (cliquez sur + pour mémoriser l\'article complet)'
        });
        ancre.insertBefore(groupe, ancre.firstChild);
      }
    }

    const paragraphes = listerParagraphesLisibles();
    for (let i = 0; i < paragraphes.length; i++) {
      const p = paragraphes[i];
      if (estCafeynPage && p.closest('.or-articlecard')) continue;
      if (p.querySelector('.nm-hp-btn-groupe, .nm-hp-page-btn')) continue;

      const titreBloc = extraireTitreBloc(p);
      const groupe = creerGroupeHpEtQueue({
        kind: 'bloc',
        elCibleQueue: p,
        blocHighlight: p,
        blocTexte: p,
        titreNorm: normaliserTitreArticle(titreBloc),
        titreHp: 'Lire ce paragraphe avec xAI Studio (EN → Google Femme — US)'
      });
      p.insertBefore(groupe, p.firstChild);
    }

    synchroniserBadgesFileDOM();
  }

  // ------------------------------------------------------------------ Petit HP discret au survol d'un texte
  const estSiteIntegre = /(^|\.)(youtube\.com|x\.com|twitter\.com)$/i.test(location.hostname);

  if (!estSiteIntegre) {
    document.addEventListener('mouseover', function (e) {
      if (e.target === hote || (e.composedPath && e.composedPath().includes(hote))) {
        clearTimeout(timerMasquerHp);
        return;
      }
      const el = e.target && e.target.closest ? e.target.closest('p, blockquote, dd, .comment-body, .post-content') : null;
      if (!el || el.closest('nav, header, footer, button, a, input, textarea, [contenteditable="true"]')) return;
      const txt = (el.innerText || '').trim();
      if (txt.length < 45) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 18 || rect.top < 0 || rect.top > window.innerHeight - 30) return;

      clearTimeout(timerMasquerHp);
      blocSurvol = el;
      texteSurvol = txt;
      const x = rect.right + 36 < window.innerWidth ? (rect.right + 6) : Math.max(8, rect.left - 34);
      const y = Math.min(Math.max(8, rect.top + 2), window.innerHeight - 36);
      btnHpSurvol.style.left = Math.round(x) + 'px';
      btnHpSurvol.style.top = Math.round(y) + 'px';
      btnHpSurvol.classList.add('visible');
    }, true);

    document.addEventListener('mouseout', function (e) {
      if (!blocSurvol) return;
      if (e.relatedTarget === hote || (e.relatedTarget && blocSurvol.contains(e.relatedTarget))) return;
      clearTimeout(timerMasquerHp);
      timerMasquerHp = setTimeout(function () {
        btnHpSurvol.classList.remove('visible');
      }, 350);
    }, true);

    btnHpSurvol.addEventListener('mouseenter', function () { clearTimeout(timerMasquerHp); });
    btnHpSurvol.addEventListener('mouseleave', function () {
      timerMasquerHp = setTimeout(function () { btnHpSurvol.classList.remove('visible'); }, 250);
    });
    btnHpSurvol.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (blocSurvol) {
        lancerLectureBloc(blocSurvol);
      } else if (texteSurvol) {
        lancerLecture(texteSurvol, 'auto');
      }
    });
  }

  // Événements de la bulle de sélection & du lecteur
  btnLire.addEventListener('mousedown', function (e) { e.preventDefault(); });
  btnLire.addEventListener('click', function () {
    fermerBulle();
    lancerLecture(texteSelectionne, 'auto');
  });

  btnMenu.addEventListener('mousedown', function (e) { e.preventDefault(); });
  btnMenu.addEventListener('click', function (e) {
    e.stopPropagation();
    menuOuvert = !menuOuvert;
    menuVoix.classList.toggle('ouvert', menuOuvert);
    if (menuOuvert) chargerConfigVoix();
  });

  if (btnHpPageRouge) {
    btnHpPageRouge.addEventListener('click', function () {
      if (lecturePageEtat.actif && lecturePageEtat.mode === 'page') {
        if (audioEnChargement) return;
        if (audioPret) {
          if (lecteurAudio.paused) lecteurAudio.play().catch(function () {});
          else lecteurAudio.pause();
          return;
        }
      }
      lancerLecturePageComplete();
    });
  }

  if (btnHpFileLire) {
    btnHpFileLire.addEventListener('click', function () {
      if (lecturePageEtat.actif && lecturePageEtat.mode === 'file') {
        if (fileLectureEtat.preparationArticle || audioEnChargement) return;
        if (audioPret) {
          if (lecteurAudio.paused) lecteurAudio.play().catch(function () {});
          else lecteurAudio.pause();
          return;
        }
      }
      lancerLectureFileArticles();
    });
  }

  if (btnHpFileVider) {
    btnHpFileVider.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      viderFileArticles();
    });
  }

  if (btnFileLancer) {
    btnFileLancer.addEventListener('click', function () {
      lancerLectureFileArticles();
    });
  }

  if (btnFileVider) {
    btnFileVider.addEventListener('click', function () {
      viderFileArticles();
    });
  }

  function stopperCompletementLecture() {
    genLectureId += 1;
    if (ocrLectureIdActif !== null) {
      const idStop = ocrLectureIdActif;
      ocrLectureIdActif = null;
      notifierOcrAudio('NM_OCR_FIN', { id: idStop, ok: false, annule: true });
    }
    lecteurAudio.pause();
    audioPret = false;
    audioEnChargement = false;
    arreterLecturePageComplete();
    retirerSurbrillanceLecture();
    majBtnMiniPlay();
  }

  if (btnHpPageStop) {
    btnHpPageStop.addEventListener('click', function () {
      stopperCompletementLecture();
      if (lecteurStatut) {
        lecteurStatut.className = 'lecteur-statut';
        lecteurStatut.textContent = 'Lecture arrêtée.';
      }
    });
  }

  if (btnSegPrec) {
    btnSegPrec.addEventListener('click', function () {
      if (!lecturePageEtat.actif) return;
      if (lecturePageEtat.index > 0) {
        const monGen = ++genLectureId;
        lecturePageEtat.index -= 1;
        jouerSegmentCourant(monGen);
      } else if (lecturePageEtat.mode === 'file' && fileLectureEtat.actif && fileLectureEtat.indexArticle > 0) {
        jouerArticleFile(fileLectureEtat.indexArticle - 1, ++genLectureId);
      }
    });
  }

  if (btnSegSuiv) {
    btnSegSuiv.addEventListener('click', function () {
      if (!lecturePageEtat.actif) return;
      if (lecturePageEtat.index + 1 < lecturePageEtat.segments.length) {
        const monGen = ++genLectureId;
        lecturePageEtat.index += 1;
        jouerSegmentCourant(monGen);
      } else if (lecturePageEtat.mode === 'file' && fileLectureEtat.actif && fileLectureEtat.indexArticle + 1 < fileArticles.length) {
        const itemCur = fileArticles[fileLectureEtat.indexArticle];
        if (itemCur) itemCur.statut = 'lu';
        jouerArticleFile(fileLectureEtat.indexArticle + 1, ++genLectureId);
      }
    });
  }

  btnFermer.addEventListener('click', function () {
    stopperCompletementLecture();
    masqueManuellement = true;
    lecteur.classList.remove('ouvert');
    if (btnReduire) btnReduire.classList.remove('ouvert');
    majVisibiliteDock();
  });

  btnVitesse.addEventListener('click', function () {
    idxVitesse = (idxVitesse + 1) % vitesses.length;
    const v = vitesses[idxVitesse];
    lecteurAudio.playbackRate = v;
    btnVitesse.textContent = v + '×';
  });

  selectVoix.addEventListener('change', function () {
    if (lecturePageEtat.actif && lecturePageEtat.segments.length) {
      const monGen = ++genLectureId;
      lecturePageEtat.voix = selectVoix.value || 'auto';
      const segAct = lecturePageEtat.segments[lecturePageEtat.index];
      if (segAct && typeof segAct === 'object') {
        segAct.voix = lecturePageEtat.voix;
      }
      jouerSegmentCourant(monGen);
    } else if (dernierTexteLu) {
      lancerLecture(dernierTexteLu, selectVoix.value);
    }
  });

  document.addEventListener('mouseup', function (e) {
    if (e.target === hote || (e.composedPath && e.composedPath().includes(hote))) return;
    clearTimeout(timerSelection);
    timerSelection = setTimeout(positionnerBulle, 80);
  });

  document.addEventListener('keyup', function (e) {
    if (e.key === 'Escape') {
      fermerBulle();
      btnHpSurvol.classList.remove('visible');
    }
    if (e.shiftKey) {
      clearTimeout(timerSelection);
      timerSelection = setTimeout(positionnerBulle, 120);
    }
  });

  document.addEventListener('mousedown', function (e) {
    if (e.target === hote || (e.composedPath && e.composedPath().includes(hote))) return;
    fermerBulle();
  });

  remplirMenuVoix();
  chargerConfigVoix();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) chargerConfigVoix(); });
  scannerHpIntegres();
  if (estSiteIntegre) {
    let timerScan = null;
    const obs = new MutationObserver(function () {
      clearTimeout(timerScan);
      timerScan = setTimeout(scannerHpIntegres, 350);
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  } else {
    injecterStylesPage();
    actualiserHpPagePermanents();
    let timerScanPage = null;
    const obsPage = new MutationObserver(function () {
      if (!hpToujoursVisibles) return;
      clearTimeout(timerScanPage);
      timerScanPage = setTimeout(actualiserHpPagePermanents, 400);
    });
    obsPage.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  /* ---------------------------------------------------------------- Lire sur Google Mini (Cafeyn) */
  (function initMiniCafeyn() {
    if (!/(^|\.)cafeyn\.co$/i.test(location.hostname)) return;
    const bouton = shadow.getElementById('btn-cafeyn-mini');
    const panneau = shadow.getElementById('nm-mini-cafeyn');
    if (!bouton || !panneau) return;
    bouton.hidden = false;
    const info = shadow.getElementById('nm-mini-info');
    const curseur = shadow.getElementById('nm-mini-pc');
    const valeur = shadow.getElementById('nm-mini-pc-val');
    const diag = shadow.getElementById('nm-mini-diag');
    const btnLire = shadow.getElementById('nm-mini-lire');
    const btnPause = shadow.getElementById('nm-mini-pause');
    const btnSuiv = shadow.getElementById('nm-mini-suiv');
    const btnStop = shadow.getElementById('nm-mini-stop');
    const m = { uuid: '', nom: 'Enceinte Cast', etat: null, t: 0, charge: false };
    m.msg = ''; m.msgJusque = 0;
    function dire(t) { m.msg = t; m.msgJusque = Date.now() + 10000; info.textContent = t; }
    function actif() { return !!(m.etat && m.etat.actif); }
    function peindre() {
      const e = m.etat || {};
      const on = actif();
      bouton.classList.toggle('actif', on);
      shadow.getElementById('tag-cafeyn-mini').textContent = on ? (e.mode === 'pause' ? 'PAUSE' : 'ON') : 'MINI';
      shadow.getElementById('nm-mini-nom').textContent = m.nom;
      const textes = { demarrage: 'Connexion au Mini…', preparation: 'Préparation de la voix…', lecture: 'Lecture en cours', pause: 'En pause', fin: 'Fin de l\u2019article', arret: 'Arrêté' };
      let txt = e.mode === 'erreur' ? ('Erreur : ' + (e.erreur || 'lecture impossible')) : (textes[e.mode] || 'Prêt');
      if (!e.mode || e.mode === 'arret') txt = 'Prêt à lire sur le Mini';
      if (on && e.titre) txt += ' · ' + e.titre.slice(0, 40);
      if (m.msg && Date.now() < m.msgJusque) txt = m.msg;
      info.textContent = txt;
      btnLire.textContent = on ? '▶ Lire cet article ici' : '▶ Lire sur le Mini';
      btnPause.hidden = !on;
      btnPause.textContent = e.mode === 'pause' ? '▶ Reprendre' : '⏸ Pause';
      btnSuiv.hidden = !on;
      btnStop.hidden = !on;
      diag.hidden = !on;
      if (on) diag.textContent = (e.pret_s != null ? e.pret_s + ' s d\u2019avance' : '') + (e.precharge_effectif ? ' · visé ' + e.precharge_effectif + ' s' : '') + ' · ' + (e.trous || 0) + ' trou' + ((e.trous || 0) > 1 ? 's' : '');
      if (e.precharge_s && shadow.activeElement !== curseur && String(curseur.value) !== String(e.precharge_s)) {
        curseur.value = e.precharge_s;
        valeur.textContent = e.precharge_s + ' s';
      }
    }
    async function rafraichir() {
      clearTimeout(m.t);
      try { m.etat = await appelService('POST', '/voix/xai/cast/etat', {}, 8000); } catch (_) {}
      peindre();
      if (!panneau.hidden || actif()) m.t = setTimeout(rafraichir, 2500);
    }
    async function charger() {
      try {
        const r = await appelService('POST', '/voix/xai/cast/appareils', {}, 8000);
        const a = (r.appareils || [])[0];
        if (a) { m.uuid = a.uuid; m.nom = a.nom_affiche || m.nom; }
        if (r.etat) m.etat = r.etat;
        m.charge = true;
      } catch (_) { info.textContent = 'Service local injoignable'; }
      try {
        const p = await appelService('POST', '/voix/xai/cast/prefs-lire', {}, 8000);
        if (p && p.precharge_s) { curseur.value = p.precharge_s; valeur.textContent = p.precharge_s + ' s'; }
      } catch (_) {}
    }
    async function commande(action) {
      try {
        const r = await appelService('POST', '/voix/xai/cast/commande', { action: action }, 15000);
        if (r && r.ok === false) info.textContent = r.erreur || 'Commande impossible';
      } catch (e) { info.textContent = 'Mini : ' + (e.message || 'échec'); }
      rafraichir();
    }
    async function lire() {
      try {
        if (!articleCafeynVisible() && activerModeTexteCafeyn(true)) {
          dire('Mode texte Cafeyn activé : ouvre un article puis relance la lecture.');
          return;
        }
        const ext = extraireTexteCompletPage();
        if (!ext || !ext.texte) {
          dire((ext && ext.estPageImageCafeyn) ? 'Page en mode image : ouvre un article en mode texte.' : 'Aucun texte à lire sur cette page.');
          return;
        }
        const blocs = ext.texte.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        const nbCar = blocs.join('').length;
        const titre = (titreArticleCafeynOuvert() || document.title || 'Cafeyn').slice(0, 120);
        if (!m.uuid) await charger();
        const voix = (selectVoix && selectVoix.value) ? selectVoix.value : 'auto';
        dire('Envoi de l\u2019article : ' + blocs.length + ' blocs, ' + nbCar + ' caractères…');
        const r = await appelService('POST', '/voix/xai/cast/lire-texte', { uuid: m.uuid || '', blocs: blocs, titre: titre, voix: voix }, 20000);
        if (r && r.ok === false) dire(r.erreur || 'Lecture impossible sur le Mini');
        else dire('Lecture lancée · ' + blocs.length + ' blocs · ' + nbCar + ' caractères');
      } catch (e) {
        dire('Mini : ' + ((e && e.message) || 'échec'));
        try { console.warn('[cafeyn-mini]', e); } catch (_) {}
      }
      rafraichir();
    }
    bouton.addEventListener('click', function (ev) {
      ev.stopPropagation();
      panneau.hidden = !panneau.hidden;
      bouton.classList.toggle('ouvert', !panneau.hidden);
      if (!panneau.hidden) charger().then(rafraichir);
    });
    shadow.getElementById('nm-mini-x').addEventListener('click', function () { panneau.hidden = true; bouton.classList.remove('ouvert'); });
    btnLire.addEventListener('click', lire);
    btnPause.addEventListener('click', function () { commande(m.etat && m.etat.mode === 'pause' ? 'reprendre' : 'pause'); });
    btnSuiv.addEventListener('click', function () { commande('suivant'); });
    btnStop.addEventListener('click', function () { commande('arreter'); });
    let minuteurPc = 0;
    curseur.addEventListener('input', function () {
      const v = Number(curseur.value) || 6;
      valeur.textContent = v + ' s';
      clearTimeout(minuteurPc);
      minuteurPc = setTimeout(function () { appelService('POST', '/voix/xai/cast/prefs', { precharge_s: v }, 8000).catch(function () { info.textContent = 'Réglage non enregistré'; }); }, 350);
    });
    charger().then(rafraichir);
  })();
  majVisibiliteDock();
})();