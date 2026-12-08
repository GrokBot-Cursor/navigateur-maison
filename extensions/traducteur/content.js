// Navigateur maison — Content script : Traduction temps réel (Google Translate), Sous-titres vidéo FR & Relais Amazon

(function () {
  'use strict';
  if (window.__NAV_TRADUCTEUR_CHARGE__) return;
  window.__NAV_TRADUCTEUR_CHARGE__ = true;

  // ============================================================================
  // 1. Traduction en temps réel de la page active
  // ============================================================================
  const originauxTexte = new WeakMap();
  const noeudsTraduits = new Set();
  let pageTraduite = false;
  let observateurTrad = null;
  let fileAttenteNoeuds = new Set();
  let timerLot = null;

  const BALISES_IGNOREES = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT', 'SVG', 'CANVAS', 'IFRAME']);

  function estNoeudTraduisible(node) {
    if (!node || node.nodeType !== Node.TEXT_NODE) return false;
    const parent = node.parentElement;
    if (!parent) return false;
    if (BALISES_IGNOREES.has(parent.tagName)) return false;
    if (parent.closest('#nav-trad-bandeau, #nav-trad-bulle, #nav-st-overlay, [contenteditable="true"], .notranslate')) return false;
    const txt = (node.nodeValue || '').trim();
    if (txt.length < 2 || /^[\d\s.,:%€$£+\-–—/()[\]!?@#&*•·]+$/.test(txt)) return false;
    return true;
  }

  function collecterNoeudsTexte(racine) {
    const liste = [];
    if (!racine) return liste;
    const walker = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, null);
    let cur;
    while ((cur = walker.nextNode())) {
      if (estNoeudTraduisible(cur)) {
        liste.push(cur);
      }
    }
    return liste;
  }

  function afficherBandeauTrad(texteStatut) {
    let b = document.getElementById('nav-trad-bandeau');
    if (!b) {
      b = document.createElement('div');
      b.id = 'nav-trad-bandeau';
      b.style.cssText = 'position:fixed; top:12px; right:12px; z-index:2147483647; background:#16181c; color:#e7e9ea; border:1px solid #4285f4; border-radius:999px; padding:7px 14px; font-family:system-ui,sans-serif; font-size:12px; display:flex; align-items:center; gap:10px; box-shadow:0 6px 24px rgba(0,0,0,0.65);';
      b.innerHTML = `
        <span style="font-weight:700; color:#8ab4f8;">🌐 Google Translate</span>
        <span id="nav-trad-bandeau-msg"></span>
        <button type="button" id="nav-trad-btn-orig" style="background:#2f3336; color:#fff; border:0; border-radius:999px; padding:4px 10px; font-size:11px; cursor:pointer; font-weight:600;">Original</button>
        <button type="button" id="nav-trad-btn-fermer" style="background:none; color:#9ca3af; border:0; font-size:14px; cursor:pointer; padding:0 2px;">✕</button>
      `;
      document.documentElement.appendChild(b);
      b.querySelector('#nav-trad-btn-orig').addEventListener('click', restaurerPage);
      b.querySelector('#nav-trad-btn-fermer').addEventListener('click', function () { b.remove(); });
    }
    const msg = b.querySelector('#nav-trad-bandeau-msg');
    if (msg) msg.textContent = texteStatut;
  }

  async function traduireNoeuds(noeuds, cible) {
    if (!noeuds.length) return;
    const TAILLE_LOT = 20;
    for (let i = 0; i < noeuds.length; i += TAILLE_LOT) {
      if (!pageTraduite) break;
      const tranche = noeuds.slice(i, i + TAILLE_LOT).filter(function (n) { return n.isConnected; });
      if (!tranche.length) continue;
      const textes = tranche.map(function (n) {
        if (!originauxTexte.has(n)) originauxTexte.set(n, n.nodeValue);
        return (originauxTexte.get(n) || '').trim();
      });
      try {
        const rep = await chrome.runtime.sendMessage({ type: 'TRADUIRE_LOT', textes: textes, cible: cible || 'fr' });
        if (rep && rep.ok && Array.isArray(rep.traductions)) {
          tranche.forEach(function (n, idx) {
            const trad = rep.traductions[idx];
            if (typeof trad === 'string' && trad.trim() && n.isConnected) {
              const orig = originauxTexte.get(n) || '';
              const pref = (orig.match(/^\s*/) || [''])[0];
              const suff = (orig.match(/\s*$/) || [''])[0];
              n.nodeValue = pref + trad.trim() + suff;
              noeudsTraduits.add(n);
            }
          });
        }
      } catch (_) {}
    }
  }

  async function traduirePageEnTempsReel(cible) {
    pageTraduite = true;
    afficherBandeauTrad('Traduction en cours…');
    const noeuds = collecterNoeudsTexte(document.body);
    await traduireNoeuds(noeuds, cible || 'fr');
    if (pageTraduite) {
      afficherBandeauTrad('Page traduite en français');
      demarrerObservateurTrad(cible || 'fr');
    }
  }

  function demarrerObservateurTrad(cible) {
    if (observateurTrad) observateurTrad.disconnect();
    observateurTrad = new MutationObserver(function (mutations) {
      if (!pageTraduite) return;
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType === Node.TEXT_NODE) {
            if (estNoeudTraduisible(node) && !noeudsTraduits.has(node)) fileAttenteNoeuds.add(node);
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            collecterNoeudsTexte(node).forEach(function (tn) {
              if (!noeudsTraduits.has(tn)) fileAttenteNoeuds.add(tn);
            });
          }
        });
      });
      if (fileAttenteNoeuds.size > 0) {
        clearTimeout(timerLot);
        timerLot = setTimeout(function () {
          const batch = Array.from(fileAttenteNoeuds);
          fileAttenteNoeuds.clear();
          traduireNoeuds(batch, cible);
        }, 350);
      }
    });
    if (document.body) {
      observateurTrad.observe(document.body, { childList: true, subtree: true });
    }
  }

  function restaurerPage() {
    pageTraduite = false;
    if (observateurTrad) {
      observateurTrad.disconnect();
      observateurTrad = null;
    }
    noeudsTraduits.forEach(function (n) {
      if (n.isConnected && originauxTexte.has(n)) {
        n.nodeValue = originauxTexte.get(n);
      }
    });
    noeudsTraduits.clear();
    const b = document.getElementById('nav-trad-bandeau');
    if (b) b.remove();
  }

  function afficherBulleTraduction(original, traduit) {
    let bulle = document.getElementById('nav-trad-bulle');
    if (bulle) bulle.remove();
    bulle = document.createElement('div');
    bulle.id = 'nav-trad-bulle';
    bulle.style.cssText = 'position:fixed; bottom:20px; right:20px; z-index:2147483647; max-width:420px; background:#16181c; color:#e7e9ea; border:1px solid #4285f4; border-radius:12px; padding:14px 16px; font-family:system-ui,sans-serif; font-size:13px; box-shadow:0 10px 30px rgba(0,0,0,0.75);';
    bulle.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong style="color:#8ab4f8; font-size:12px;">🌐 Traduction française (Google Translate)</strong>
        <button type="button" id="nav-bulle-fermer" style="background:none; border:0; color:#9ca3af; font-size:16px; cursor:pointer;">✕</button>
      </div>
      <div id="nav-bulle-trad-texte" style="line-height:1.45; color:#fff; margin-bottom:8px;"></div>
      <div id="nav-bulle-orig-texte" style="font-size:11px; color:#9ca3af; border-top:1px solid #2f3336; padding-top:6px;"></div>
    `;
    bulle.querySelector('#nav-bulle-trad-texte').textContent = traduit || '';
    bulle.querySelector('#nav-bulle-orig-texte').textContent = 'Original : ' + (original || '').slice(0, 200);
    bulle.querySelector('#nav-bulle-fermer').addEventListener('click', function () { bulle.remove(); });
    document.documentElement.appendChild(bulle);
  }

  // ============================================================================
  // 2. Sous-titres instantanés & Traduction en direct (fenêtre flottante + audio)
  // ============================================================================
  let sousTitresFrActifs = false;
  let langueCibleSt = 'fr';
  let fermeParUtilisateur = false;
  let timerScanVideos = null;
  let videoActive = null;
  let urlVideoActive = '';
  let dernierTexteNatifTs = 0;

  // État fenêtre flottante Shadow DOM
  let stHost = null;
  let stShadow = null;
  let stBoite = null;
  let stElLangSrc = null;
  let stSelectDst = null;
  let stElTexte = null;
  let stBtnAgrandir = null;
  let stBtnVoix = null;
  let stSelectVoixMode = null;
  let stVoixActive = false;
  let stVoixMode = 'rapide'; // 'rapide' (locale temps réel) ou 'perso' (voix perso préchargée hors LIVE)
  let stDernierTexteLu = '';
  let stFileVoixPerso = [];
  let stLecturePersoEnCours = false;
  let stAudioPerso = null;
  let stModeEtendu = false;
  let stHistorique = [];

  const ICONE_VOIX_ON_SVG =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>' +
    '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>' +
    '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>' +
    '</svg>';

  const ICONE_VOIX_OFF_SVG =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>' +
    '<line x1="23" y1="9" x2="17" y2="15"/>' +
    '<line x1="17" y1="9" x2="23" y2="15"/>' +
    '</svg>';

  function choisirVoixRapide(langCode) {
    if (!window.speechSynthesis) return null;
    const voix = window.speechSynthesis.getVoices() || [];
    if (!voix.length) return null;
    const pref = String(langCode || 'fr').toLowerCase().slice(0, 2);
    const locales = voix.filter(function (v) {
      return v.localService && (v.lang || '').toLowerCase().startsWith(pref);
    });
    if (locales.length) {
      // Préférer Denise / Hortense / Paul / Julie sur Windows (voix locales ultra-rapides)
      const prio = locales.find(function (v) { return /denise|henri|hortense|julie|paul|natural/i.test(v.name || ''); });
      return prio || locales[0];
    }
    const toutes = voix.filter(function (v) {
      return (v.lang || '').toLowerCase().startsWith(pref);
    });
    return toutes[0] || voix.find(function (v) { return v.localService; }) || voix[0];
  }

  function estVideoEnDirect() {
    const videos = Array.from(document.querySelectorAll('video'));
    const v = videos.find(function (el) { return !el.paused && el.readyState >= 2; }) || videos[0];
    if (!v) return false;
    if (!isFinite(v.duration) || v.duration === 0) return true;
    // Badge LIVE YouTube / X
    if (document.querySelector('.ytp-live-badge[disabled="false"], .ytp-live')) return true;
    return false;
  }

  function couperVoixSousTitres() {
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (_) {}
    stFileVoixPerso = [];
    stLecturePersoEnCours = false;
    if (stAudioPerso) {
      try { stAudioPerso.pause(); stAudioPerso.src = ''; } catch (_) {}
      stAudioPerso = null;
    }
  }

  function lireVoixLocaleRapide(propre) {
    if (!window.speechSynthesis) return;
    try {
      // Ne jamais accumuler de retard en temps réel : si une phrase précédente traîne, on la remplace
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
      const code = (langueCibleSt && langueCibleSt !== 'orig') ? langueCibleSt : 'fr';
      const langMap = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT' };
      const u = new SpeechSynthesisUtterance(propre);
      u.lang = langMap[code] || 'fr-FR';
      const v = choisirVoixRapide(code);
      if (v) u.voice = v;
      u.rate = 1.22; // Légèrement vif pour suivre le direct sans retard
      u.pitch = 1.0;
      u.volume = 1.0;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function depilerVoixPerso() {
    if (stLecturePersoEnCours || !stVoixActive || !stFileVoixPerso.length) return;
    stLecturePersoEnCours = true;
    const item = stFileVoixPerso.shift();
    item.promesse.then(function (rep) {
      if (!stVoixActive) { stLecturePersoEnCours = false; return; }
      if (rep && rep.ok && rep.audio_b64) {
        const mime = rep.mime || 'audio/mpeg';
        const audio = new Audio('data:' + mime + ';base64,' + rep.audio_b64);
        stAudioPerso = audio;
        const fin = function () {
          stAudioPerso = null;
          stLecturePersoEnCours = false;
          depilerVoixPerso();
        };
        audio.onended = fin;
        audio.onerror = fin;
        audio.play().catch(fin);
      } else {
        // Repli immédiat sur la voix locale rapide si la voix perso échoue
        stLecturePersoEnCours = false;
        lireVoixLocaleRapide(item.texte);
        depilerVoixPerso();
      }
    }).catch(function () {
      stLecturePersoEnCours = false;
      lireVoixLocaleRapide(item.texte);
      depilerVoixPerso();
    });
  }

  function lireSousTitreTempsReel(texte) {
    if (!stVoixActive) return;
    const propre = (texte || '').replace(/\s+/g, ' ').trim();
    if (!propre || propre.length < 2 || propre === stDernierTexteLu) return;
    stDernierTexteLu = propre;

    // En LIVE : toujours la voix locale rapide (latence ~0 ms). Hors LIVE : voix perso préchargée si choisie.
    if (stVoixMode === 'perso' && !estVideoEnDirect()) {
      // Préchargement en avance (buffer max 3 phrases pour rester fluide sans retard excessif)
      while (stFileVoixPerso.length >= 3) stFileVoixPerso.shift();
      const prom = chrome.runtime.sendMessage({
        type: 'ST_VOIX_PERSO_LIRE',
        texte: propre,
        voix: 'auto'
      }).catch(function () { return { ok: false }; });
      stFileVoixPerso.push({ texte: propre, promesse: prom });
      depilerVoixPerso();
      return;
    }

    lireVoixLocaleRapide(propre);
  }

  function majBoutonVoixSt() {
    if (!stBtnVoix) return;
    const enLive = estVideoEnDirect();
    stBtnVoix.innerHTML = (stVoixActive ? ICONE_VOIX_ON_SVG : ICONE_VOIX_OFF_SVG) +
      '<span>' + (stVoixActive ? 'Voix (ON)' : 'Voix') + '</span>';
    stBtnVoix.classList.toggle('actif', stVoixActive);
    stBtnVoix.title = stVoixActive
      ? (stVoixMode === 'perso' && !enLive
          ? 'Lecture vocale ACTIVE (voix personnalisée préchargée) — cliquer pour couper'
          : 'Lecture vocale temps réel ACTIVE (voix locale rapide) — cliquer pour couper')
      : 'Activer la lecture vocale temps réel';
    if (stSelectVoixMode) {
      stSelectVoixMode.hidden = !stVoixActive;
      const optPerso = stSelectVoixMode.querySelector('option[value="perso"]');
      if (optPerso) {
        optPerso.disabled = enLive;
        optPerso.textContent = enLive ? 'Voix perso (hors LIVE)' : 'Voix perso (préchargée)';
      }
      if (enLive && stVoixMode === 'perso') {
        stSelectVoixMode.value = 'rapide';
      } else {
        stSelectVoixMode.value = stVoixMode;
      }
    }
  }

  // État capture audio (captureStream prioritaire + bascule auto WASAPI Loopback)
  let audioCtx = null;
  let audioSource = null;
  let audioProc = null;
  let audioGainZero = null;
  let audioStream = null;
  let audioTampons = [];
  let audioDureeSec = 0;
  let audioAParole = false;
  let audioSilenceSec = 0;
  let audioMaxRms = 0;
  let audioDebutCaptureTs = 0;
  let audioEnvoiEnCours = false;
  let modeLoopbackActif = false;
  let timerLoopback = null;
  let loopbackSeq = 0;
  let loopbackEnCours = false;

  const pistesObservees = new WeakSet();
  const videosEcoutees = new WeakSet();

  const ICONE_TRAD_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">' +
    '<rect x="2" y="3" width="11" height="11" rx="2"/>' +
    '<path d="M5.5 9.5h4M7.5 6.5v3M6 12c1.8-.8 3-2.2 3.5-3.5"/>' +
    '<rect x="11" y="10" width="11" height="11" rx="2" fill="rgba(18,19,22,0.95)"/>' +
    '<path d="M14.2 18.2l2.3-5.4 2.3 5.4M14.9 16.6h3.2"/>' +
    '</svg>';

  function assurerFenetreSousTitres() {
    if (stHost && stHost.isConnected) {
      rattacherFenetrePleinEcran();
      return;
    }
    if (stHost) {
      try { stHost.remove(); } catch (_) {}
    }

    stHost = document.createElement('div');
    stHost.id = 'nav-st-live-host';
    stHost.className = 'notranslate';
    stHost.style.cssText = 'position:fixed; bottom:24px; left:50%; transform:translateX(-50%); z-index:2147483647; pointer-events:auto;';

    stShadow = stHost.attachShadow({ mode: 'open' });
    stShadow.innerHTML = `
      <style>
        :host { all: initial; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
        .boite {
          width: min(740px, 92vw);
          background: rgba(16, 17, 20, 0.88);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.22);
          border-radius: 12px;
          box-shadow: 0 12px 38px rgba(0, 0, 0, 0.72);
          padding: 10px 16px 14px 16px;
          box-sizing: border-box;
          user-select: none;
        }
        .entete {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
          cursor: grab;
        }
        .entete:active { cursor: grabbing; }
        .gauche {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          min-width: 0;
          font-size: 13px;
          color: #e8eaed;
        }
        .libelle {
          font-size: 13px;
          color: #e8eaed;
          white-space: nowrap;
        }
        .pilule-lang {
          display: inline-flex;
          align-items: center;
          padding: 3px 12px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.72);
          background: rgba(255, 255, 255, 0.06);
          color: #ffffff;
          font-size: 13px;
          line-height: 1.3;
          white-space: nowrap;
        }
        .fleche {
          color: #d1d5db;
          font-size: 14px;
          font-weight: 600;
        }
        .select-dst {
          appearance: none;
          -webkit-appearance: none;
          background: rgba(255, 255, 255, 0.06) url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path fill='%23ffffff' d='M0 0l5 6 5-6z'/></svg>") no-repeat right 11px center;
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.72);
          border-radius: 999px;
          padding: 3px 28px 3px 12px;
          font-size: 13px;
          line-height: 1.3;
          cursor: pointer;
          outline: none;
          font-family: inherit;
        }
        .select-dst option {
          background: #181a1f;
          color: #ffffff;
        }
        .droite {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .btn-ico {
          background: transparent;
          border: 0;
          color: #e8eaed;
          width: 26px;
          height: 26px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 15px;
          padding: 0;
        }
        .btn-ico:hover {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }
        .btn-arreter-st {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          height: 26px;
          padding: 0 10px;
          border-radius: 999px;
          border: 1px solid rgba(244, 33, 46, 0.65);
          background: rgba(244, 33, 46, 0.18);
          color: #fecdd3;
          font-size: 11.5px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }
        .btn-arreter-st:hover {
          background: #f4212e;
          border-color: #f4212e;
          color: #fff;
        }
        .btn-voix-st {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.22);
          color: #d4d8dd;
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s, color 0.15s;
        }
        .btn-voix-st:hover {
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }
        .btn-voix-st.actif {
          background: #ffffff;
          border-color: #ffffff;
          color: #101114;
        }
        .corps {
          font-size: 21px;
          line-height: 1.4;
          font-weight: 400;
          color: #ffffff;
          text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
          min-height: 58px;
          max-height: 88px;
          overflow-y: auto;
          scrollbar-width: none;
          user-select: text;
          word-break: break-word;
        }
        .corps::-webkit-scrollbar { display: none; }
        .corps.etendu {
          max-height: 210px;
        }
        .attente {
          color: #b0b7c3;
          font-size: 16px;
          font-style: italic;
        }
      </style>
      <div class="boite" id="st-boite">
        <div class="entete" id="st-entete" title="Glisser pour déplacer les sous-titres">
          <div class="gauche">
            ${ICONE_TRAD_SVG}
            <span class="libelle">Traduction :</span>
            <span class="pilule-lang" id="st-lang-src">détection automatique…</span>
            <span class="fleche">→</span>
            <select class="select-dst" id="st-lang-dst" title="Langue des sous-titres">
              <option value="fr">français</option>
              <option value="en">anglais</option>
              <option value="es">espagnol</option>
              <option value="de">allemand</option>
              <option value="it">italien</option>
              <option value="pt">portugais</option>
              <option value="orig">original (sans traduction)</option>
            </select>
          </div>
          <div class="droite">
            <button type="button" class="btn-voix-st" id="st-btn-voix" title="Activer la lecture vocale temps réel">${ICONE_VOIX_OFF_SVG}<span>Voix</span></button>
            <select class="select-dst" id="st-select-voix-mode" title="Mode de voix (voix perso préchargée disponible hors LIVE)" hidden style="max-width:155px; font-size:11px; padding:3px 22px 3px 8px;">
              <option value="rapide">Rapide (Live)</option>
              <option value="perso">Voix perso (préchargée)</option>
            </select>
            <button type="button" class="btn-arreter-st" id="st-btn-arreter" title="Arrêter le sous-titrage des vidéos">⏹ Arrêter</button>
            <button type="button" class="btn-ico" id="st-btn-agrandir" title="Agrandir / Réduire">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/>
                <line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>
              </svg>
            </button>
            <button type="button" class="btn-ico" id="st-btn-fermer" title="Masquer les sous-titres pour cette page">✕</button>
          </div>
        </div>
        <div class="corps" id="st-texte"><span class="attente">Écoute de la vidéo en cours…</span></div>
      </div>
    `;

    stBoite = stShadow.getElementById('st-boite');
    stElLangSrc = stShadow.getElementById('st-lang-src');
    stSelectDst = stShadow.getElementById('st-lang-dst');
    stElTexte = stShadow.getElementById('st-texte');
    stBtnAgrandir = stShadow.getElementById('st-btn-agrandir');
    stBtnVoix = stShadow.getElementById('st-btn-voix');
    stSelectVoixMode = stShadow.getElementById('st-select-voix-mode');
    const stEntete = stShadow.getElementById('st-entete');
    const stBtnFermer = stShadow.getElementById('st-btn-fermer');

    majBoutonVoixSt();
    if (stBtnVoix) {
      stBtnVoix.addEventListener('click', function () {
        stVoixActive = !stVoixActive;
        majBoutonVoixSt();
        if (!stVoixActive) {
          couperVoixSousTitres();
        } else if (stHistorique.length) {
          stDernierTexteLu = '';
          lireSousTitreTempsReel(stHistorique[stHistorique.length - 1]);
        }
      });
    }
    if (stSelectVoixMode) {
      stSelectVoixMode.addEventListener('change', function () {
        stVoixMode = stSelectVoixMode.value === 'perso' ? 'perso' : 'rapide';
        couperVoixSousTitres();
        majBoutonVoixSt();
      });
    }

    stSelectDst.value = langueCibleSt || 'fr';
    stSelectDst.addEventListener('change', function () {
      langueCibleSt = stSelectDst.value || 'fr';
      chrome.runtime.sendMessage({ type: 'SET_LANGUE_SOUS_TITRES', cible: langueCibleSt }).catch(function () {});
    });

    stBtnAgrandir.addEventListener('click', function () {
      stModeEtendu = !stModeEtendu;
      stElTexte.classList.toggle('etendu', stModeEtendu);
      stElTexte.scrollTop = stElTexte.scrollHeight;
    });

    const stBtnArreter = stShadow.getElementById('st-btn-arreter');
    if (stBtnArreter) {
      stBtnArreter.addEventListener('click', function () {
        chrome.runtime.sendMessage({ type: 'SET_ETAT_SOUS_TITRES', actif: false }).catch(function () {});
        appliquerSousTitresFr(false);
      });
    }

    stBtnFermer.addEventListener('click', function () {
      fermeParUtilisateur = true;
      arreterCaptureSousTitres(true);
      majBoutonFlottantSousTitres();
    });

    // Déplacement libre à la souris depuis la barre d'en-tête
    let enGlissement = false;
    let decX = 0;
    let decY = 0;
    stEntete.addEventListener('mousedown', function (e) {
      if (e.target.closest('select, button')) return;
      enGlissement = true;
      const rect = stHost.getBoundingClientRect();
      stHost.style.left = rect.left + 'px';
      stHost.style.top = rect.top + 'px';
      stHost.style.bottom = 'auto';
      stHost.style.transform = 'none';
      decX = e.clientX - rect.left;
      decY = e.clientY - rect.top;
      e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
      if (!enGlissement || !stHost) return;
      const maxX = Math.max(0, window.innerWidth - stHost.offsetWidth);
      const maxY = Math.max(0, window.innerHeight - stHost.offsetHeight);
      const nx = Math.min(maxX, Math.max(0, e.clientX - decX));
      const ny = Math.min(maxY, Math.max(0, e.clientY - decY));
      stHost.style.left = nx + 'px';
      stHost.style.top = ny + 'px';
    });
    window.addEventListener('mouseup', function () {
      enGlissement = false;
    });

    rattacherFenetrePleinEcran();
  }

  function rattacherFenetrePleinEcran() {
    if (!stHost) return;
    const cibleParent = document.fullscreenElement || document.documentElement;
    if (stHost.parentNode !== cibleParent) {
      cibleParent.appendChild(stHost);
    }
  }
  document.addEventListener('fullscreenchange', rattacherFenetrePleinEcran);

  function masquerFenetreSousTitres() {
    couperVoixSousTitres();
    if (stHost) {
      try { stHost.remove(); } catch (_) {}
      stHost = null;
      stShadow = null;
      stBoite = null;
      stElLangSrc = null;
      stSelectDst = null;
      stElTexte = null;
      stBtnVoix = null;
      stSelectVoixMode = null;
    }
  }

  function ajouterLigneSousTitre(texte, langueSourceNom) {
    const propre = (texte || '').replace(/\s+/g, ' ').trim();
    if (!propre) return;
    assurerFenetreSousTitres();
    if (langueSourceNom && stElLangSrc) {
      stElLangSrc.textContent = langueSourceNom + ' (détecté automatiquement)';
    }
    if (stHistorique.length && stHistorique[stHistorique.length - 1] === propre) return;
    stHistorique.push(propre);
    if (stHistorique.length > 10) stHistorique.shift();
    if (stElTexte) {
      stElTexte.textContent = stHistorique.slice(stModeEtendu ? -8 : -3).join(' ');
      stElTexte.scrollTop = stElTexte.scrollHeight;
    }
    if (stVoixActive) {
      lireSousTitreTempsReel(propre);
    }
  }

  function afficherStatutSousTitre(msg) {
    if (!stElTexte || stHistorique.length > 0) return;
    stElTexte.innerHTML = '';
    const sp = document.createElement('span');
    sp.className = 'attente';
    sp.textContent = msg;
    stElTexte.appendChild(sp);
  }

  // Encodage WAV PCM 16 kHz mono depuis tableaux Float32
  function encoderWavBase6416k(morceaux, sampleRateOrig) {
    let total = 0;
    for (let i = 0; i < morceaux.length; i++) total += morceaux[i].length;
    if (!total) return '';
    const brut = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < morceaux.length; i++) {
      brut.set(morceaux[i], off);
      off += morceaux[i].length;
    }
    const ratio = sampleRateOrig / 16000;
    const nOut = Math.max(1, Math.round(brut.length / ratio));
    const pcm = new Int16Array(nOut);
    for (let i = 0; i < nOut; i++) {
      const idx = Math.min(brut.length - 1, Math.floor(i * ratio));
      const s = Math.max(-1, Math.min(1, brut[idx]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    const buf = new ArrayBuffer(44 + pcm.length * 2);
    const view = new DataView(buf);
    const ecrireStr = function (pos, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
    };
    ecrireStr(0, 'RIFF');
    view.setUint32(4, 36 + pcm.length * 2, true);
    ecrireStr(8, 'WAVE');
    ecrireStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 16000, true);
    view.setUint32(28, 16000 * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ecrireStr(36, 'data');
    view.setUint32(40, pcm.length * 2, true);
    let p = 44;
    for (let i = 0; i < pcm.length; i++, p += 2) {
      view.setInt16(p, pcm[i], true);
    }

    const bytes = new Uint8Array(buf);
    let bin = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(bin);
  }

  function libererAudioContextCapture() {
    try { if (audioProc) audioProc.disconnect(); } catch (_) {}
    try { if (audioSource) audioSource.disconnect(); } catch (_) {}
    try { if (audioGainZero) audioGainZero.disconnect(); } catch (_) {}
    try { if (audioCtx && audioCtx.state !== 'closed') audioCtx.close(); } catch (_) {}
    audioProc = null;
    audioSource = null;
    audioGainZero = null;
    audioCtx = null;
    audioStream = null;
    audioTampons = [];
    audioDureeSec = 0;
    audioAParole = false;
    audioSilenceSec = 0;
    audioMaxRms = 0;
  }

  function arreterLoopback() {
    couperVoixSousTitres();
    modeLoopbackActif = false;
    if (timerLoopback) {
      clearInterval(timerLoopback);
      timerLoopback = null;
    }
    chrome.runtime.sendMessage({ type: 'ST_LOOPBACK_ARRETER' }).catch(function () {});
  }

  function demarrerModeLoopback() {
    if (modeLoopbackActif || !sousTitresFrActifs || fermeParUtilisateur) return;
    libererAudioContextCapture();
    modeLoopbackActif = true;
    afficherStatutSousTitre('Écoute audio en cours (détection de la langue)…');

    const poll = async function () {
      if (!modeLoopbackActif || !sousTitresFrActifs || fermeParUtilisateur || document.visibilityState !== 'visible') return;
      if (loopbackEnCours) return;
      loopbackEnCours = true;
      try {
        const rep = await chrome.runtime.sendMessage({
          type: 'ST_LOOPBACK_BATTEMENT',
          langue_cible: langueCibleSt,
          depuis_seq: loopbackSeq
        });
        if (rep && rep.ok) {
          if (typeof rep.seq === 'number' && rep.seq > loopbackSeq) {
            loopbackSeq = rep.seq;
          }
          if (rep.langue_source_nom && stElLangSrc) {
            stElLangSrc.textContent = rep.langue_source_nom + ' (détecté automatiquement)';
          }
          if (Array.isArray(rep.segments) && rep.segments.length) {
            // Si un sous-titre natif vient de s'afficher il y a < 4s, on évite le doublon
            if (Date.now() - dernierTexteNatifTs > 4000) {
              rep.segments.forEach(function (seg) {
                ajouterLigneSousTitre(seg.texte, seg.langue_source_nom);
              });
            }
          } else if (rep.erreur) {
            afficherStatutSousTitre('⚠ ' + rep.erreur);
          }
        }
      } catch (_) {
      } finally {
        loopbackEnCours = false;
      }
    };

    poll();
    timerLoopback = setInterval(poll, 750);
  }

  function demarrerCapturePourVideo(video) {
    if (!video || !sousTitresFrActifs || fermeParUtilisateur) return;
    assurerFenetreSousTitres();
    arreterLoopback();
    libererAudioContextCapture();

    // Tenter d'abord la capture audio directe du flux vidéo (zéro perturbation du son)
    try {
      const capFn = video.captureStream || video.mozCaptureStream;
      if (typeof capFn !== 'function') {
        demarrerModeLoopback();
        return;
      }
      const stream = capFn.call(video);
      const pistesAudio = stream ? stream.getAudioTracks() : [];
      if (!pistesAudio || pistesAudio.length === 0) {
        demarrerModeLoopback();
        return;
      }

      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }
      audioStream = new MediaStream(pistesAudio);
      audioSource = audioCtx.createMediaStreamSource(audioStream);
      audioProc = audioCtx.createScriptProcessor(4096, 1, 1);
      audioGainZero = audioCtx.createGain();
      audioGainZero.gain.value = 0;

      audioSource.connect(audioProc);
      audioProc.connect(audioGainZero);
      audioGainZero.connect(audioCtx.destination);

      audioDebutCaptureTs = Date.now();
      audioMaxRms = 0;
      const sr = audioCtx.sampleRate || 48000;

      audioProc.onaudioprocess = function (ev) {
        if (!sousTitresFrActifs || fermeParUtilisateur || !videoActive || videoActive.paused || videoActive.ended) return;
        const canal = ev.inputBuffer.getChannelData(0);
        let somme = 0;
        for (let i = 0; i < canal.length; i++) somme += canal[i] * canal[i];
        const rms = Math.sqrt(somme / canal.length);
        if (rms > audioMaxRms) audioMaxRms = rms;

        // Si après 2,4s de vidéo audible le flux captureStream reste totalement silencieux (CORS strict),
        // basculer automatiquement sur la capture WASAPI Loopback Windows !
        if (Date.now() - audioDebutCaptureTs > 2400 && audioMaxRms < 0.0004 && !videoActive.muted && videoActive.volume > 0) {
          demarrerModeLoopback();
          return;
        }

        const dureeBloc = canal.length / sr;
        if (rms >= 0.008) {
          audioAParole = true;
          audioSilenceSec = 0;
        } else {
          audioSilenceSec += dureeBloc;
        }

        if (audioAParole) {
          audioTampons.push(new Float32Array(canal));
          audioDureeSec += dureeBloc;
        }

        if (audioAParole && ((audioDureeSec >= 1.4 && audioSilenceSec >= 0.35) || audioDureeSec >= 3.0)) {
          const aEnvoyer = audioTampons;
          audioTampons = [];
          audioDureeSec = 0;
          audioAParole = false;
          audioSilenceSec = 0;

          if (audioEnvoiEnCours || Date.now() - dernierTexteNatifTs < 4000) return;
          audioEnvoiEnCours = true;
          const b64 = encoderWavBase6416k(aEnvoyer, sr);
          chrome.runtime.sendMessage({
            type: 'ST_TRANSCRIRE_WAV',
            audio_b64: b64,
            langue_cible: langueCibleSt
          }).then(function (rep) {
            if (rep && rep.ok && !rep.silencieux && rep.texte && sousTitresFrActifs && !fermeParUtilisateur) {
              ajouterLigneSousTitre(rep.texte, rep.langue_source_nom);
            }
          }).catch(function () {}).finally(function () {
            audioEnvoiEnCours = false;
          });
        }
      };
    } catch (_) {
      demarrerModeLoopback();
    }
  }

  function arreterCaptureSousTitres(masquerBoite) {
    libererAudioContextCapture();
    arreterLoopback();
    videoActive = null;
    if (masquerBoite) {
      stHistorique = [];
      masquerFenetreSousTitres();
    }
  }

  function connecterPistesHtml5(video) {
    if (!video || !video.textTracks || video.textTracks.length === 0) return;
    let pisteCible = null;
    for (let i = 0; i < video.textTracks.length; i++) {
      const tr = video.textTracks[i];
      if (tr.kind !== 'subtitles' && tr.kind !== 'captions') continue;
      if (!pisteCible) pisteCible = tr;
      const lang = (tr.language || tr.label || '').toLowerCase();
      if (lang.startsWith(langueCibleSt)) {
        pisteCible = tr;
        break;
      }
    }
    if (!pisteCible || pistesObservees.has(pisteCible)) return;
    pistesObservees.add(pisteCible);
    try { pisteCible.mode = 'hidden'; } catch (_) {}
    pisteCible.addEventListener('cuechange', async function () {
      if (!sousTitresFrActifs || fermeParUtilisateur) return;
      const cues = pisteCible.activeCues;
      if (!cues || !cues.length) return;
      const brut = Array.from(cues).map(function (c) { return (c.text || '').replace(/<[^>]+>/g, '').trim(); }).filter(Boolean).join(' ');
      if (!brut) return;
      dernierTexteNatifTs = Date.now();
      const langPiste = (pisteCible.language || '').toLowerCase();
      if (langueCibleSt === 'orig' || (langPiste && langPiste.startsWith(langueCibleSt))) {
        ajouterLigneSousTitre(brut, langPiste || '');
        return;
      }
      try {
        const rep = await chrome.runtime.sendMessage({ type: 'TRADUIRE_LOT', textes: [brut], cible: langueCibleSt });
        if (sousTitresFrActifs && !fermeParUtilisateur && rep && rep.ok && rep.traductions && rep.traductions[0]) {
          ajouterLigneSousTitre(rep.traductions[0], langPiste || 'sous-titres');
        }
      } catch (_) {}
    });
  }

  function trouverVideoEnLecture() {
    if (document.visibilityState !== 'visible') return null;
    const videos = document.querySelectorAll('video');
    let meilleure = null;
    let meilleureAire = 0;
    for (let i = 0; i < videos.length; i++) {
      const v = videos[i];
      if (v.paused || v.ended || v.readyState < 2) continue;
      if (v.muted || v.volume === 0) continue;
      const rect = v.getBoundingClientRect();
      if (rect.width < 140 || rect.height < 100) continue;
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
      const aire = rect.width * rect.height;
      if (aire > meilleureAire) {
        meilleureAire = aire;
        meilleure = v;
      }
    }
    return meilleure;
  }

  function verifierVideosActives() {
    if (!sousTitresFrActifs || fermeParUtilisateur) return;
    document.querySelectorAll('video').forEach(function (v) {
      if (!videosEcoutees.has(v)) {
        videosEcoutees.add(v);
        v.addEventListener('play', verifierVideosActives);
        v.addEventListener('volumechange', verifierVideosActives);
        v.addEventListener('pause', function () {
          setTimeout(verifierVideosActives, 250);
        });
        v.addEventListener('ended', function () {
          setTimeout(verifierVideosActives, 250);
        });
      }
    });

    const vEnCours = trouverVideoEnLecture();
    if (!vEnCours) {
      if (videoActive) {
        // Pause propre : on coupe l'audio/loopback mais on laisse la boîte visible 4s si la pause est brève
        libererAudioContextCapture();
        arreterLoopback();
        videoActive = null;
      }
      return;
    }

    connecterPistesHtml5(vEnCours);

    const cleCourante = (vEnCours.currentSrc || '') + '|' + location.href;
    if (vEnCours !== videoActive || cleCourante !== urlVideoActive) {
      if (cleCourante !== urlVideoActive) {
        stHistorique = [];
        if (stElTexte) afficherStatutSousTitre('Écoute de la vidéo en cours…');
      }
      videoActive = vEnCours;
      urlVideoActive = cleCourante;
      demarrerCapturePourVideo(vEnCours);
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') {
      libererAudioContextCapture();
      arreterLoopback();
      videoActive = null;
    } else if (sousTitresFrActifs && !fermeParUtilisateur) {
      verifierVideosActives();
    }
  });
  window.addEventListener('beforeunload', function () {
    if (modeLoopbackActif) {
      chrome.runtime.sendMessage({ type: 'ST_LOOPBACK_ARRETER' }).catch(function () {});
    }
  });

  // Pont Sous-titres <-> Barre verticale unifiée (xai-voice-lecteur)
  function aUneVideoSurLaPage() {
    try {
      const vids = document.querySelectorAll('video');
      for (let i = 0; i < vids.length; i++) {
        const r = vids[i].getBoundingClientRect();
        if (r.width >= 180 && r.height >= 100) return true;
      }
    } catch (_) {}
    return false;
  }

  function majBoutonFlottantSousTitres() {
    if (window.self !== window.top) return;
    // Supprimer définitivement l'ancienne pilule horizontale en bas à gauche si présente
    const ancien = document.getElementById('nm-st-toggle-host');
    if (ancien) { try { ancien.remove(); } catch (_) {} }
    const estActifVisible = Boolean(sousTitresFrActifs && !fermeParUtilisateur);
    try {
      window.postMessage({
        source: 'nm-traducteur',
        type: 'NM_ST_ETAT',
        actif: estActifVisible,
        aVideos: aUneVideoSurLaPage()
      }, '*');
    } catch (_) {}
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.source !== 'nm-barre-verticale') return;
    if (ev.data.type === 'NM_ST_PING') {
      majBoutonFlottantSousTitres();
    } else if (ev.data.type === 'NM_ST_TOGGLE') {
      const actifActuel = Boolean(sousTitresFrActifs && !fermeParUtilisateur);
      const nouvelEtat = (typeof ev.data.force === 'boolean') ? ev.data.force : !actifActuel;
      fermeParUtilisateur = false;
      chrome.runtime.sendMessage({ type: 'SET_ETAT_SOUS_TITRES', actif: nouvelEtat }).catch(function () {});
      appliquerSousTitresFr(nouvelEtat, langueCibleSt);
    } else if (ev.data.type === 'NM_OUVRIR_MENU_OCR') {
      ouvrirMenuFlottantOcrVide();
    }
  });
  setInterval(majBoutonFlottantSousTitres, 2200);

  function appliquerSousTitresFr(actif, cibleOptionnelle) {
    if (cibleOptionnelle) langueCibleSt = cibleOptionnelle;
    sousTitresFrActifs = Boolean(actif);
    if (sousTitresFrActifs) fermeParUtilisateur = false;
    clearInterval(timerScanVideos);

    if (!sousTitresFrActifs) {
      arreterCaptureSousTitres(true);
      majBoutonFlottantSousTitres();
      return;
    }

    majBoutonFlottantSousTitres();
    verifierVideosActives();
    timerScanVideos = setInterval(verifierVideosActives, 1000);
  }

  // Initialisation de l'état des sous-titres en direct au chargement de chaque page
  chrome.runtime.sendMessage({ type: 'GET_ETAT_SOUS_TITRES' }).then(function (rep) {
    if (rep && rep.cible) langueCibleSt = rep.cible;
    if (rep && rep.actif) appliquerSousTitresFr(true, rep.cible);
    else majBoutonFlottantSousTitres();
  }).catch(function () {});

  // ============================================================================
  // 3. Relais Amazon (depuis le userscript amazon-suivi-prix, le menu clic droit, ou synchro auto des articles suivis)
  // ============================================================================
  window.addEventListener('message', async function (ev) {
    if (ev.source !== window || !ev.data || ev.data.type !== 'NAV_MAISON_AMAZON_SUIVRE') return;
    try {
      const rep = await chrome.runtime.sendMessage({ type: 'AMAZON_SUIVRE_PRODUIT', payload: ev.data.payload });
      window.postMessage({ type: 'NAV_MAISON_AMAZON_REPONSE', ok: Boolean(rep && rep.ok), erreur: rep && rep.erreur }, '*');
    } catch (err) {
      window.postMessage({ type: 'NAV_MAISON_AMAZON_REPONSE', ok: false, erreur: String(err) }, '*');
    }
  });

  // Synchronisation automatique silencieuse si la fiche produit Amazon visitée est déjà surveillée
  async function syncAutoSiProduitAmazonSurveille() {
    if (!/(^|\.)amazon\.(fr|com)$/i.test(location.hostname)) return;
    const m = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i);
    if (!m) return;
    const asin = m[1].toUpperCase();
    try {
      const repListe = await chrome.runtime.sendMessage({ type: 'AMAZON_LISTER_PRODUITS' });
      const arts = (repListe && repListe.articles) || [];
      if (!arts.some(function (a) { return (a.asin || '').toUpperCase() === asin; })) return;

      const titreEl = document.querySelector('#productTitle');
      const titre = titreEl ? titreEl.textContent.trim().replace(/\s+/g, ' ') : '';
      const imgEl = document.querySelector('#landingImage, #imgBlkFront, #main-image');
      const image = imgEl ? (imgEl.getAttribute('data-old-hires') || imgEl.src || '') : '';
      let prix = null;
      const sels = [
        '#corePriceDisplay_desktop_feature_div .a-price .a-offscreen',
        '#corePrice_feature_div .a-price .a-offscreen',
        '.apexPriceToPay .a-offscreen',
        '#price_inside_buybox',
        '#priceblock_ourprice',
        '#priceblock_dealprice',
        '.a-price .a-offscreen'
      ];
      for (let i = 0; i < sels.length; i++) {
        const el = document.querySelector(sels[i]);
        if (el && el.textContent) {
          const mp = el.textContent.replace(/[\u00a0\u202f\s]/g, '').match(/(\d+(?:[.,]\d{1,2})?)/);
          if (mp) {
            const v = parseFloat(mp[1].replace(',', '.'));
            if (v > 0) { prix = v; break; }
          }
        }
      }
      if (titre || prix !== null) {
        await chrome.runtime.sendMessage({
          type: 'AMAZON_SUIVRE_PRODUIT',
          payload: { asin: asin, url: location.origin + '/dp/' + asin, titre: titre, prix: prix, image: image }
        });
      }
    } catch (_) {}
  }
  setTimeout(syncAutoSiProduitAmazonSurveille, 1800);

  async function extraireEtSuivreAmazon(lienOptionnel) {
    const urlCible = lienOptionnel || location.href;
    const titreEl = document.querySelector('#productTitle');
    const titre = !lienOptionnel && titreEl ? titreEl.textContent.trim().replace(/\s+/g, ' ') : '';
    const imgEl = !lienOptionnel ? document.querySelector('#landingImage, #imgBlkFront') : null;
    const image = imgEl ? (imgEl.getAttribute('data-old-hires') || imgEl.src || '') : '';
    let prix = null;
    if (!lienOptionnel) {
      const sel = document.querySelector('#corePriceDisplay_desktop_feature_div .a-price .a-offscreen, #corePrice_feature_div .a-price .a-offscreen, .apexPriceToPay .a-offscreen');
      if (sel && sel.textContent) {
        const m = sel.textContent.replace(/[\u00a0\u202f\s]/g, '').match(/(\d+(?:[.,]\d{1,2})?)/);
        if (m) prix = parseFloat(m[1].replace(',', '.'));
      }
    }
    const rep = await chrome.runtime.sendMessage({
      type: 'AMAZON_SUIVRE_PRODUIT',
      payload: { url: urlCible, titre: titre, prix: prix, image: image }
    });
    if (rep && rep.ok) {
      afficherBulleTraduction(urlCible, '✅ Article ajouté à la surveillance des prix Amazon dans Navigateur Maison !');
    } else {
      afficherBulleTraduction(urlCible, '⚠️ ' + ((rep && rep.erreur) || 'Impossible d’ajouter cet article.'));
    }
  }

  // ============================================================================
  // 4. Auto-lecture Plex lorsqu'un film est ouvert depuis le bouton "▶ PLAY PLEX"
  // ============================================================================
  function lancerAutoPlayPlexSiDemande() {
    if (!location.pathname.startsWith('/web/') || !location.search.includes('nav_play=1')) return;
    let essais = 0;
    const timer = setInterval(function () {
      essais += 1;
      if (essais > 40) {
        clearInterval(timer);
        return;
      }
      const btnPlay = document.querySelector(
        'button[data-testid="preplay-play"], button[aria-label="Lire"], button[aria-label="Play"], button[title="Lire"], button[title="Play"]'
      );
      if (btnPlay && btnPlay.offsetParent !== null) {
        clearInterval(timer);
        setTimeout(function () {
          try { btnPlay.click(); } catch (_) {}
        }, 250);
      }
    }, 300);
  }
  lancerAutoPlayPlexSiDemande();

  // ============================================================================
  // 5. Auto-recherche sur Canal+, Canal VOD, Orange VOD, Disney+, TF1+ et France TV (?nav_search=...)
  // ============================================================================
  function lancerAutoRechercheStreaming() {
    if (!location.search || !location.search.includes('nav_search=')) return;
    const hote = location.hostname.toLowerCase();
    // Ne jamais interférer avec M6+ : son routeur gère nativement ?query=...
    if (!/(canalplus\.com|orange\.fr|disneyplus\.com|tf1\.fr|france\.tv)$/i.test(hote)) return;

    const params = new URLSearchParams(location.search);
    const terme = (params.get('nav_search') || '').replace(/[\u00a0\u202f]+/g, ' ').trim();
    if (!terme) return;

    const estDisney = /disneyplus\.com$/i.test(hote);
    const estTf1 = /tf1\.fr$/i.test(hote);
    const estFranceTv = /france\.tv$/i.test(hote);

    const selChamp = estDisney
      ? 'input#searchInput, input[type="search"], input[placeholder*="Titre" i], input[placeholder*="Title" i]'
      : (estTf1
        ? 'input[data-testid="search-bar-input"], input[placeholder*="Programme, vidéo, film" i], input[type="search"]'
        : (estFranceTv
          ? 'input[type="search"], input[placeholder*="Un film, une série" i]'
          : 'input[type="search"], input[placeholder*="Recherch" i], input[aria-label*="Recherch" i], input[name*="search" i], input[name*="query" i], input[data-testid*="search" i]'));

    const selLoupe = estDisney
      ? 'a[data-testid="navigation-item-search"], a[href*="/browse/search"], a[aria-label*="RECHERCHE" i]'
      : (estTf1
        ? 'button[data-testid="header-search-btn"], a[href$="#search"], button[aria-label*="Recherch" i]'
        : (estFranceTv
          ? 'a[href*="/recherche"], button[aria-label*="Recherch" i]'
          : 'button[aria-label*="Recherch" i], a[aria-label*="Recherch" i], [data-testid*="search" i], button[title*="Recherch" i], .search-button, [class*="SearchButton"], [class*="search-icon"]'));

    const estElementVisible = function (el) {
      if (!el) return false;
      try {
        if (el.offsetParent !== null) return true;
        const rect = el.getBoundingClientRect();
        return rect.width > 30 && rect.height > 14;
      } catch (_) {
        return false;
      }
    };

    const estChampValide = function (el) {
      if (!el || el.tagName !== 'INPUT') return false;
      const type = (el.type || '').toLowerCase();
      if (type === 'checkbox' || type === 'radio' || type === 'hidden' || type === 'submit' || type === 'button') return false;
      const eid = (el.id || '').toLowerCase();
      if (eid === 'vendor-search-handler' || eid.startsWith('ot-')) return false;
      if (el.closest && el.closest('#onetrust-consent-sdk, #onetrust-pc-sdk, [id*="didomi" i], [class*="cookie" i]')) return false;
      return estElementVisible(el);
    };

    // Parcours DOM classique + shadowRoot ouverts pour les Web Components (Disney+)
    const queryDeep = function (selecteurs, filtreFn) {
      const visiter = function (racine) {
        if (!racine || !racine.querySelectorAll) return null;
        try {
          const direct = Array.from(racine.querySelectorAll(selecteurs));
          for (let i = 0; i < direct.length; i++) {
            if (!filtreFn || filtreFn(direct[i])) return direct[i];
          }
          const enfants = racine.querySelectorAll('*');
          for (let i = 0; i < enfants.length; i++) {
            if (enfants[i].shadowRoot) {
              const trouve = visiter(enfants[i].shadowRoot);
              if (trouve) return trouve;
            }
          }
        } catch (_) {}
        return null;
      };
      return visiter(document);
    };

    const appliquerValeur = function (champ) {
      champ.focus();
      const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      if (desc && desc.set) {
        desc.set.call(champ, terme);
      } else {
        champ.value = terme;
      }
      try {
        champ.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: terme }));
      } catch (_) {
        champ.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      }
      champ.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      setTimeout(function () {
        champ.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, composed: true }));
        champ.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, composed: true }));
        if (champ.form && !estFranceTv) {
          try { champ.form.requestSubmit(); } catch (_) {}
        }
      }, 250);
    };

    let cliqueLoupe = false;
    let essais = 0;
    let relanceHydratationFaite = false;

    const remplirEtValider = function (champ) {
      try {
        appliquerValeur(champ);
        // Vérification anti-réinitialisation après hydratation SPA (une seule relance max)
        setTimeout(function () {
          if (relanceHydratationFaite) return;
          relanceHydratationFaite = true;
          try {
            const cible = (document.contains(champ) && estChampValide(champ))
              ? champ
              : queryDeep(selChamp, estChampValide);
            if (cible && (cible.value || '').trim() !== terme) {
              appliquerValeur(cible);
            }
          } catch (_) {}
        }, 900);
      } catch (_) {}
    };

    const timer = setInterval(function () {
      essais += 1;
      if (essais > 65) {
        clearInterval(timer);
        return;
      }
      const champ = queryDeep(selChamp, estChampValide);
      if (champ) {
        clearInterval(timer);
        remplirEtValider(champ);
        return;
      }
      if (!cliqueLoupe) {
        const loupe = queryDeep(selLoupe, function (el) {
          return !(el.closest && el.closest('#onetrust-consent-sdk, #onetrust-pc-sdk, [id*="didomi" i]')) && estElementVisible(el);
        });
        if (loupe) {
          cliqueLoupe = true;
          try { loupe.click(); } catch (_) {}
        }
      }
    }, 350);
  }
  lancerAutoRechercheStreaming();

  // ============================================================================
  // 6. Synchronisation automatique du catalogue Free Ciné (tv.free.fr / oqee.tv)
  // ============================================================================
  function initSynchroFreeCine() {
    if (!/(^|\.)(tv\.free\.fr|oqee\.tv)$/i.test(location.hostname)) return;
    const urlsDejaEnvoyees = new Set();
    let timerScanFc = null;
    let envoiEnCours = false;

    function afficherToastFreeCine(nbAjoutes, total) {
      let t = document.getElementById('nav-fc-toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'nav-fc-toast';
        t.style.cssText = 'position:fixed; bottom:18px; right:18px; z-index:2147483646; background:#16181c; color:#fff; border:1px solid #cd001a; border-radius:999px; padding:7px 14px; font-family:system-ui,sans-serif; font-size:12px; font-weight:700; box-shadow:0 6px 24px rgba(0,0,0,0.65);';
        document.documentElement.appendChild(t);
      }
      t.textContent = '🎬 Free Ciné : +' + nbAjoutes + ' titre(s) synchronisé(s) dans Guide TV (' + total + ' au total)';
      clearTimeout(t._timer);
      t._timer = setTimeout(function () { try { t.remove(); } catch (_) {} }, 3800);
    }

    function extraireFichesFreeCine() {
      const links = Array.from(document.querySelectorAll('a[href]'));
      const nouveaux = [];
      for (let i = 0; i < links.length; i++) {
        const link = links[i];
        const href = link.href || '';
        if (!href || urlsDejaEnvoyees.has(href)) continue;
        if (
          !href.includes('/vod/')
          && !href.includes('/program/')
          && !href.includes('/oqee_cine/')
          && !href.includes('/free_cine/')
          && !href.includes('/movie/')
          && !href.includes('/series/')
        ) {
          continue;
        }
        const img = link.querySelector('img');
        const titre = (
          link.getAttribute('aria-label')
          || link.getAttribute('title')
          || (img && img.getAttribute('alt'))
          || link.innerText
          || ''
        ).replace(/\s+/g, ' ').trim();
        if (!titre || titre.length < 2) continue;

        let image = (img && (img.currentSrc || img.src)) || '';
        if (!image) {
          const bgEl = link.querySelector('[style*="background-image"]');
          if (bgEl && bgEl.style && bgEl.style.backgroundImage) {
            const mBg = bgEl.style.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
            if (mBg) image = mBg[1];
          }
        }
        urlsDejaEnvoyees.add(href);
        nouveaux.push({ titre: titre, url: href, image: image });
      }
      return nouveaux;
    }

    async function scannerEtEnvoyer() {
      if (envoiEnCours) return;
      const nouveaux = extraireFichesFreeCine();
      if (!nouveaux.length) return;
      envoiEnCours = true;
      try {
        const rep = await chrome.runtime.sendMessage({ type: 'FREECINE_SYNC', items: nouveaux });
        if (rep && rep.ok && rep.ajoutes > 0) {
          afficherToastFreeCine(rep.ajoutes, rep.total || rep.ajoutes);
        }
      } catch (_) {
      } finally {
        envoiEnCours = false;
      }
    }

    const planifierScan = function () {
      clearTimeout(timerScanFc);
      timerScanFc = setTimeout(scannerEtEnvoyer, 1200);
    };

    planifierScan();
    window.addEventListener('scroll', planifierScan, { passive: true });
    if (document.body) {
      const obsFc = new MutationObserver(planifierScan);
      obsFc.observe(document.body, { childList: true, subtree: true });
    }
  }
  initSynchroFreeCine();

  // ============================================================================
  // 5. Traduction visuelle de zones de texte dans une image (OCR -> FR façon Google)
  //    + Menu flottant unifié moderne gris charbon / icônes blanches SVG (style Google IA)
  //    + Lecture vocale xAI Studio avec choix individuel par bulle (zéro superposition texte)
  //    + Mode Bulle unique (toute la page) compatible avec « Lire la page entière »
  // ============================================================================
  const OCR_SVG_SPARK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="#ffffff" aria-hidden="true"><path d="M12 2l2.1 6.4L20.5 10.5l-6.4 2.1L12 19l-2.1-6.4-6.4-2.1 6.4-2.1z"/></svg>';
  const OCR_SVG_GLOBE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>';
  const OCR_SVG_ZONE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2"/></svg>';
  const OCR_SVG_AUTO = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
  const OCR_SVG_HP = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>';
  const OCR_SVG_BULLE_UNIQUE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 14a3 3 0 0 1-3 3H8l-5 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z"/><line x1="8" y1="8.5" x2="16" y2="8.5"/><line x1="8" y1="12" x2="14" y2="12"/></svg>';
  const OCR_SVG_EYE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
  const OCR_SVG_COPY = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>';
  const OCR_SVG_GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  const OCR_SVG_CLOSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const OCR_SVG_TRASH = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
  const OCR_SVG_FEMME = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4.5"/><line x1="12" y1="13" x2="12" y2="21"/><line x1="9" y1="17.5" x2="15" y2="17.5"/></svg>';
  const OCR_SVG_HOMME = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="14" r="4.8"/><line x1="13.6" y1="10.4" x2="20" y2="4"/><polyline points="15 4 20 4 20 9"/></svg>';
  const OCR_SVG_STOP = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  const OCR_SVG_PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const OCR_SVG_WAIT = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" class="nav-ocr-spin" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const OCR_SVG_CHEVRON_UP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>';
  const OCR_SVG_CHEVRON_DOWN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const OCR_SVG_CHEVRON_MINI = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const OCR_SVG_FOLD_LEFT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></svg>';
  const OCR_SVG_UNFOLD_RIGHT = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

  const OCR_SLOTS = ['femme1', 'femme2', 'homme1', 'homme2'];
  const OCR_SLOT_META = {
    femme1: { label: 'Femme 1', num: '1', svg: OCR_SVG_FEMME, bord: 'rgba(163, 230, 53, 0.72)' },
    femme2: { label: 'Femme 2', num: '2', svg: OCR_SVG_FEMME, bord: 'rgba(244, 114, 182, 0.75)' },
    homme1: { label: 'Homme 1', num: '1', svg: OCR_SVG_HOMME, bord: 'rgba(125, 211, 252, 0.75)' },
    homme2: { label: 'Homme 2', num: '2', svg: OCR_SVG_HOMME, bord: 'rgba(251, 191, 36, 0.72)' }
  };

  let ocrAudioActuel = null;
  let ocrAudioCtx = null;
  let ocrSourceNodeActuel = null;
  let ocrBtnHpActif = null;
  let ocrRequeteId = 0;

  function debloquerAudioCtxOcr() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!ocrAudioCtx || ocrAudioCtx.state === 'closed') {
        ocrAudioCtx = new Ctx();
      }
      if (ocrAudioCtx.state === 'suspended') {
        ocrAudioCtx.resume().catch(function () {});
      }
      return ocrAudioCtx;
    } catch (_) {
      return null;
    }
  }

  let ocrAutoActif = false;
  let ocrAutoLireActif = false;
  let ocrBulleUniqueActif = localStorage.getItem('nav_ocr_bulle_unique') === '1';
  let ocrTimerAuto = null;
  let ocrTimerChangement = null;
  let ocrUrlActive = '';
  let ocrTraductionEnCours = false;
  let ocrBuScanEnCours = false;
  let ocrBuAnnule = false;
  let ocrDerniereSignatureImg = '';
  let ocrDernierRect = null;
  let ocrPositionMenuTop = null;
  let ocrBarreMinimisee = false;
  let ocrPortefeuilleActif = true;
  let ocrPortefeuillePermanent = true;
  let ocrPortefeuilleDepliePage = false;
  let ocrFileAutoLire = [];
  let ocrPairesBulles = [];
  let ocrRafPlacement = null;
  let ocrEcouteursPlacementInit = false;
  let ocrFormatBulles = localStorage.getItem('nav_ocr_format_bulles') || 'autofit';
  const ocrCacheAudio = new Map();

  let ocrCfgVoixPartagee = {
    voix_femme1: 'Google Femme — Français',
    voix_femme2: 'Google Femme — Canadien',
    voix_homme1: 'Google Homme — Français',
    voix_homme2: 'Google Homme — Canadien',
    slot_defaut: 'femme1',
    voix_fr: [
      'Google Femme — Français',
      'Google Homme — Français',
      'Google Femme — Canadien',
      'Google Homme — Canadien',
      'Google Femme — US',
      'Google Homme — US'
    ]
  };

  async function chargerCfgVoixOcr() {
    try {
      const repVoix = await chrome.runtime.sendMessage({ type: 'OCR_GET_VOIX_CONFIG' });
      if (repVoix && repVoix.ok) {
        if (repVoix.voix_femme1 || repVoix.voix_femme) ocrCfgVoixPartagee.voix_femme1 = repVoix.voix_femme1 || repVoix.voix_femme;
        if (repVoix.voix_femme2) ocrCfgVoixPartagee.voix_femme2 = repVoix.voix_femme2;
        if (repVoix.voix_homme1 || repVoix.voix_homme) ocrCfgVoixPartagee.voix_homme1 = repVoix.voix_homme1 || repVoix.voix_homme;
        if (repVoix.voix_homme2) ocrCfgVoixPartagee.voix_homme2 = repVoix.voix_homme2;
        if (OCR_SLOTS.includes(repVoix.slot_defaut)) ocrCfgVoixPartagee.slot_defaut = repVoix.slot_defaut;
        else if (repVoix.genre_defaut === 'homme') ocrCfgVoixPartagee.slot_defaut = 'homme1';
        if (typeof repVoix.auto_actif === 'boolean') ocrAutoActif = repVoix.auto_actif;
        if (typeof repVoix.auto_lire === 'boolean') ocrAutoLireActif = repVoix.auto_lire;
        if (typeof repVoix.bulle_unique === 'boolean') {
          ocrBulleUniqueActif = repVoix.bulle_unique;
          localStorage.setItem('nav_ocr_bulle_unique', ocrBulleUniqueActif ? '1' : '0');
        }
        if (typeof repVoix.portefeuille_permanent === 'boolean') {
          ocrPortefeuillePermanent = repVoix.portefeuille_permanent;
          if (ocrPortefeuillePermanent && !ocrPortefeuilleDepliePage) {
            ocrPortefeuilleActif = true;
          }
          if (typeof synchroniserUiPortefeuilleOcr === 'function') {
            synchroniserUiPortefeuilleOcr();
          }
        }
        if (Array.isArray(repVoix.voix_fr) && repVoix.voix_fr.length) ocrCfgVoixPartagee.voix_fr = repVoix.voix_fr;
      }
    } catch (_) {}
    return ocrCfgVoixPartagee;
  }

  function obtenirVoixPourSlot(slot) {
    if (slot === 'femme2') return ocrCfgVoixPartagee.voix_femme2;
    if (slot === 'homme1' || slot === 'homme') return ocrCfgVoixPartagee.voix_homme1;
    if (slot === 'homme2') return ocrCfgVoixPartagee.voix_homme2;
    return ocrCfgVoixPartagee.voix_femme1;
  }

  function afficherStatutVocalOcr(msg, estErreur) {
    const el = document.getElementById('nav-ocr-statut-vocal');
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? 'inline-block' : 'none';
    el.style.color = estErreur ? '#fca5a5' : '#86efac';
  }

  function assurerStylesOcr() {
    if (document.getElementById('nav-ocr-styles')) return;
    const st = document.createElement('style');
    st.id = 'nav-ocr-styles';
    st.textContent = [
      '@keyframes navOcrSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '.nav-ocr-spin { animation: navOcrSpin 0.85s linear infinite; display: block; }',
      /* Mini-barre d'actions STRICTEMENT EXTERNE à la bulle (jamais superposée au texte traduit) */
      '.nav-ocr-actions-ext { position: fixed; display: inline-flex; align-items: center; gap: 3px; padding: 2px 3px; border-radius: 10px; background: rgba(24, 24, 27, 0.94); border: 1px solid rgba(255, 255, 255, 0.22); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.58); pointer-events: auto; user-select: none; z-index: 2147483647; transition: border-color 0.14s, box-shadow 0.14s; }',
      '.nav-ocr-actions-ext.surbrillance { border-color: rgba(255, 255, 255, 0.72); box-shadow: 0 0 0 1px rgba(255,255,255,0.4), 0 6px 16px rgba(0,0,0,0.68); }',
      '.nav-ocr-bloc-trad.nm-ocr-paire-hover { box-shadow: 0 0 0 2px rgba(255,255,255,0.72), 0 4px 18px rgba(0,0,0,0.6) !important; }',
      '.nav-ocr-bloc-trad.nm-ocr-en-lecture { outline: 2px solid #f4212e !important; box-shadow: 0 0 14px rgba(244,33,46,0.45) !important; }',
      '.nav-ocr-bloc-trad::-webkit-scrollbar { width: 4px; }',
      '.nav-ocr-bloc-trad::-webkit-scrollbar-track { background: transparent; }',
      '.nav-ocr-bloc-trad::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.35); border-radius: 4px; }',
      '.nav-ocr-bloc-trad::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.6); }',
      '.nav-ocr-btn-mini { min-width: 24px; height: 22px; padding: 0 5px; border-radius: 7px; border: 1px solid rgba(255,255,255,0.16); background: #38383b; color: #ffffff; display: inline-flex; align-items: center; justify-content: center; gap: 2px; cursor: pointer; font: 700 10.5px/1 system-ui,sans-serif; transition: background 0.14s, border-color 0.14s, transform 0.1s; box-shadow: 0 1px 4px rgba(0,0,0,0.35); }',
      '.nav-ocr-btn-mini:hover { background: #4c4c50; border-color: rgba(255,255,255,0.4); transform: scale(1.04); }',
      '.nav-ocr-btn-voix-pop { min-width: 18px; width: 18px; padding: 0; }',
      '.nav-ocr-btn-hp.en-cours { background: #525257; border-color: rgba(255,255,255,0.55); }',
      '.nav-ocr-btn-hp.lecture { background: #ffffff; color: #18181b; border-color: #ffffff; }',
      /* Menu contextuel rapide de choix de voix directe par bulle */
      '.nav-ocr-menu-voix-pop { position: fixed; z-index: 2147483647; width: 224px; max-height: 270px; overflow-y: auto; background: rgba(24, 24, 27, 0.98); color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 12px; padding: 5px; box-shadow: 0 14px 36px rgba(0, 0, 0, 0.72); display: flex; flex-direction: column; gap: 2px; pointer-events: auto; font: 600 11.5px/1.25 system-ui, -apple-system, sans-serif; }',
      '.nav-ocr-menu-voix-sep { height: 1px; background: rgba(255, 255, 255, 0.12); margin: 3px 4px; }',
      '.nav-ocr-menu-voix-opt { width: 100%; border: 0; border-radius: 7px; background: transparent; color: #e4e4e7; padding: 6px 8px; text-align: left; display: flex; align-items: center; justify-content: space-between; gap: 6px; cursor: pointer; font: 600 11.5px/1.2 system-ui, sans-serif; }',
      '.nav-ocr-menu-voix-opt:hover { background: rgba(255, 255, 255, 0.12); color: #ffffff; }',
      '.nav-ocr-menu-voix-opt.actif { background: #ffffff; color: #18181b; font-weight: 700; }',
      /* Capsule verticale à GAUCHE (style symétrique de la barre verticale xAI Studio à droite) */
      '#nav-ocr-barre.nav-ocr-dock { position: fixed; left: 14px; top: 50%; transform: translateY(-50%); z-index: 2147483647; display: flex; align-items: center; gap: 10px; pointer-events: none; user-select: none; font: 600 12px/1 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; transition: left 0.18s cubic-bezier(0.22, 1, 0.36, 1); }',
      '#nav-ocr-barre.nav-ocr-dock.portefeuille { left: 0; gap: 0; }',
      '#nav-ocr-barre.nav-ocr-dock.portefeuille .nav-ocr-vert, #nav-ocr-barre.nav-ocr-dock.portefeuille .nav-ocr-drawer { display: none !important; }',
      '.nav-ocr-languette { display: none; width: 12px; height: 68px; padding: 0; border-radius: 0 9px 9px 0; background: rgba(36, 36, 39, 0.92); border: 1px solid rgba(255, 255, 255, 0.24); border-left: 0; color: #e4e4e7; box-shadow: 2px 6px 18px rgba(0, 0, 0, 0.58); backdrop-filter: blur(10px); pointer-events: auto; cursor: pointer; align-items: center; justify-content: center; flex-direction: column; gap: 4px; transition: width 0.15s ease, background 0.15s ease, border-color 0.15s ease; }',
      '#nav-ocr-barre.nav-ocr-dock.portefeuille .nav-ocr-languette { display: flex; }',
      '.nav-ocr-languette:hover { width: 18px; background: rgba(56, 56, 62, 0.98); border-color: rgba(255, 255, 255, 0.52); color: #ffffff; }',
      '.nav-ocr-languette-dot { width: 5px; height: 5px; border-radius: 50%; background: #60a5fa; display: none; box-shadow: 0 0 6px rgba(96, 165, 250, 0.85); }',
      '.nav-ocr-languette.perm .nav-ocr-languette-dot { display: block; }',
      '.nav-ocr-vmini.perm-actif { color: #93c5fd; background: rgba(59, 130, 246, 0.18); }',
      '.nav-ocr-chk-wrap { display: flex; align-items: center; gap: 7px; padding: 6px 9px; border-radius: 10px; background: #2c2c30; border: 1px solid rgba(255, 255, 255, 0.12); color: #e5e7eb; font-size: 11.5px; cursor: pointer; user-select: none; }',
      '.nav-ocr-chk-wrap input { accent-color: #ffffff; cursor: pointer; margin: 0; flex-shrink: 0; }',
      '.nav-ocr-perm-hint { font-size: 10.5px; color: #9ca3af; line-height: 1.35; }',
      '.nav-ocr-vert { width: 54px; padding: 7px 6px; border-radius: 999px; background: rgba(36, 36, 39, 0.96); border: 1px solid rgba(255, 255, 255, 0.16); box-shadow: 0 14px 36px rgba(0, 0, 0, 0.62); backdrop-filter: blur(14px); display: flex; flex-direction: column; align-items: center; gap: 7px; pointer-events: auto; cursor: grab; max-height: 92vh; overflow-y: auto; scrollbar-width: none; }',
      '.nav-ocr-vert::-webkit-scrollbar { display: none; }',
      '.nav-ocr-vert:active { cursor: grabbing; }',
      '.nav-ocr-vert.minimise { gap: 6px; padding: 6px; }',
      '.nav-ocr-vert.minimise .nav-ocr-repliable { display: none !important; }',
      '.nav-ocr-vbtn { position: relative; width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.12); background: #3a3a3d; color: #ffffff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease; }',
      '.nav-ocr-vbtn:hover { background: #4e4e53; border-color: rgba(255, 255, 255, 0.34); transform: scale(1.04); }',
      '.nav-ocr-vbtn.primaire { width: 40px; height: 40px; background: #ffffff; border-color: #ffffff; color: #18181b; }',
      '.nav-ocr-vbtn.primaire:hover { background: #e8eaed; }',
      '.nav-ocr-vbtn.actif { background: #ffffff; border-color: #ffffff; color: #18181b; }',
      '.nav-ocr-vbtn.actif:hover { background: #e8eaed; }',
      '.nav-ocr-vtag { position: absolute; bottom: -2px; right: -2px; background: #18181b; color: #ffffff; border: 1px solid rgba(255,255,255,0.28); font: 800 8.5px/1 system-ui,sans-serif; padding: 2px 4px; border-radius: 999px; letter-spacing: 0.2px; pointer-events: none; }',
      '.nav-ocr-vbtn.actif .nav-ocr-vtag { background: #18181b; color: #ffffff; border-color: #18181b; }',
      '.nav-ocr-vmini { width: 32px; height: 24px; flex-shrink: 0; border-radius: 999px; border: 0; background: transparent; color: #b5b5bc; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; transition: background 0.14s, color 0.14s; }',
      '.nav-ocr-vmini:hover { background: rgba(255, 255, 255, 0.12); color: #ffffff; }',
      /* Tiroir latéral des 4 voix dépliable vers la droite */
      '.nav-ocr-drawer { display: none; flex-direction: column; gap: 8px; width: 256px; padding: 12px; border-radius: 16px; background: rgba(34, 34, 37, 0.97); border: 1px solid rgba(255, 255, 255, 0.15); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65); backdrop-filter: blur(14px); color: #ffffff; pointer-events: auto; }',
      '.nav-ocr-drawer.ouvert { display: flex; }',
      '.nav-ocr-drawer-head { display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; font-weight: 700; color: #ffffff; padding-bottom: 4px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); }',
      '.nav-ocr-select-wrap { display: flex; align-items: center; gap: 8px; background: #2c2c30; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; padding: 5px 9px; color: #e5e7eb; font-size: 11.5px; }',
      '.nav-ocr-barre-select { flex: 1; min-width: 0; background: transparent; color: #ffffff; border: 0; font: 600 11.5px system-ui,sans-serif; cursor: pointer; outline: none; }',
      '.nav-ocr-barre-select option { background: #262628; color: #ffffff; }',
      '.nav-ocr-statut { font-size: 11.5px; color: #d1d5db; padding: 4px 8px; background: rgba(255,255,255,0.06); border-radius: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      /* Capsule de consigne moderne gris charbon & blanc (mode Tracer une zone) */
      '#nav-ocr-sel-consigne { position: fixed !important; top: 18px !important; left: 50% !important; transform: translateX(-50%) !important; background: rgba(36, 36, 39, 0.96) !important; color: #f4f4f5 !important; border: 1px solid rgba(255, 255, 255, 0.16) !important; border-radius: 999px !important; padding: 6px 8px 6px 14px !important; font: 600 12.5px/1 system-ui, -apple-system, Segoe UI, Roboto, sans-serif !important; display: inline-flex !important; align-items: center !important; gap: 10px !important; box-shadow: 0 14px 36px rgba(0, 0, 0, 0.62) !important; backdrop-filter: blur(14px) !important; pointer-events: auto !important; z-index: 2147483647 !important; }',
      '#nav-ocr-sel-consigne .nav-ocr-sel-ic { width: 28px !important; height: 28px !important; border-radius: 50% !important; background: #3a3a3d !important; color: #ffffff !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; flex-shrink: 0 !important; }',
      '#nav-ocr-sel-consigne .nav-ocr-sel-txt { color: #e8eaed !important; white-space: nowrap !important; letter-spacing: 0.1px !important; }',
      '#nav-ocr-sel-tout { all: unset; box-sizing: border-box !important; height: 32px !important; padding: 0 13px !important; border-radius: 999px !important; background: #ffffff !important; color: #18181b !important; border: 1px solid #ffffff !important; font: 700 12px/1 system-ui, -apple-system, Segoe UI, Roboto, sans-serif !important; display: inline-flex !important; align-items: center !important; gap: 6px !important; cursor: pointer !important; white-space: nowrap !important; transition: background 0.15s ease, transform 0.1s ease !important; }',
      '#nav-ocr-sel-tout:hover { background: #e4e6ea !important; transform: scale(1.03) !important; }',
      '#nav-ocr-sel-mode { all: unset; box-sizing: border-box !important; height: 32px !important; padding: 0 11px !important; border-radius: 999px !important; background: #3a3a3d !important; color: #f4f4f5 !important; border: 1px solid rgba(255, 255, 255, 0.22) !important; font: 700 11.5px/1 system-ui, -apple-system, Segoe UI, Roboto, sans-serif !important; display: inline-flex !important; align-items: center !important; gap: 5px !important; cursor: pointer !important; white-space: nowrap !important; transition: background 0.15s ease, color 0.15s ease, transform 0.1s ease !important; }',
      '#nav-ocr-sel-mode:hover { background: #505056 !important; }',
      '#nav-ocr-sel-mode.actif { background: #ffffff !important; color: #18181b !important; border-color: #ffffff !important; }',
      '#nav-ocr-sel-annuler { all: unset; box-sizing: border-box !important; width: 32px !important; height: 32px !important; border-radius: 50% !important; background: #3a3a3d !important; color: #ffffff !important; border: 1px solid rgba(255, 255, 255, 0.14) !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; cursor: pointer !important; transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease !important; }',
      '#nav-ocr-sel-annuler:hover { background: #505056 !important; border-color: rgba(255, 255, 255, 0.34) !important; transform: scale(1.04) !important; }',
      /* Panneau flottant de capture OCR en français (sans traduction) */
      '#nav-ocr-panneau-fr { position: fixed; z-index: 2147483647; width: 420px; max-width: calc(100vw - 96px); background: rgba(34, 34, 37, 0.97); color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 14px; box-shadow: 0 18px 44px rgba(0, 0, 0, 0.68); backdrop-filter: blur(14px); display: flex; flex-direction: column; overflow: hidden; pointer-events: auto; font: 600 12.5px/1.4 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }',
      '.nav-ocr-fr-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; background: #1c1c1e; border-bottom: 1px solid rgba(255, 255, 255, 0.1); cursor: grab; user-select: none; }',
      '.nav-ocr-fr-head:active { cursor: grabbing; }',
      '.nav-ocr-fr-titre { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 700; color: #ffffff; min-width: 0; }',
      '.nav-ocr-fr-meta { font-size: 11px; color: #a1a1aa; font-weight: 600; margin-left: auto; white-space: nowrap; }',
      '.nav-ocr-fr-corps { padding: 11px 12px; display: flex; flex-direction: column; gap: 9px; }',
      '.nav-ocr-fr-textarea { width: 100%; min-height: 120px; max-height: 44vh; resize: vertical; box-sizing: border-box; background: #161618; color: #f4f4f5; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 10px; padding: 9px 10px; font: 500 13px/1.5 "Segoe UI", system-ui, sans-serif; outline: none; }',
      '.nav-ocr-fr-textarea:focus { border-color: rgba(255, 255, 255, 0.42); }',
      '.nav-ocr-fr-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }',
      '.nav-ocr-fr-btn { height: 32px; padding: 0 11px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.16); background: #3a3a3d; color: #ffffff; font: 700 11.5px/1 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; transition: background 0.14s, color 0.14s, border-color 0.14s; }',
      '.nav-ocr-fr-btn:hover { background: #4e4e53; border-color: rgba(255, 255, 255, 0.34); }',
      '.nav-ocr-fr-btn.primaire { background: #ffffff; color: #18181b; border-color: #ffffff; }',
      '.nav-ocr-fr-btn.primaire:hover { background: #e4e4e7; }',
      '.nav-ocr-fr-btn.en-cours { background: #525257; border-color: rgba(255, 255, 255, 0.55); }',
      '.nav-ocr-fr-btn.lecture { background: #ffffff; color: #18181b; border-color: #ffffff; }',
      /* Panneau unifié « Bulle unique » (toute la page + choix/cochage voix par bulle + compatible Lire la page) */
      '#nav-ocr-bu-prog { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647; background: rgba(24, 24, 27, 0.96); color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 999px; padding: 7px 10px 7px 14px; font: 600 12.5px/1 system-ui, -apple-system, sans-serif; display: flex; align-items: center; gap: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65); backdrop-filter: blur(12px); pointer-events: auto; }',
      '#nav-ocr-bu-prog-stop { height: 26px; padding: 0 11px; border-radius: 999px; border: 1px solid rgba(244,33,46,0.6); background: rgba(244,33,46,0.2); color: #fecaca; font: 700 11px/1 system-ui, sans-serif; cursor: pointer; }',
      '#nav-ocr-bu-prog-stop:hover { background: #f4212e; color: #ffffff; }',
      '#nav-ocr-bulle-unique { position: fixed; right: 86px; top: 52px; z-index: 2147483647; width: 495px; max-width: calc(100vw - 172px); max-height: 78vh; min-width: 340px; min-height: 220px; resize: both; overflow: hidden; background: rgba(24, 24, 27, 0.97); color: #f4f4f5; border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 16px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75); backdrop-filter: blur(16px); display: flex; flex-direction: column; pointer-events: auto; font: 500 13px/1.42 "Segoe UI", system-ui, -apple-system, sans-serif; }',
      '#nav-ocr-bulle-unique.replie { height: auto !important; min-height: 0 !important; max-height: none; resize: none; }',
      '#nav-ocr-bulle-unique.replie .nav-ocr-bu-toolbar, #nav-ocr-bulle-unique.replie .nav-ocr-bu-liste { display: none; }',
      '.nav-ocr-bu-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; background: #18181b; border-bottom: 1px solid rgba(255, 255, 255, 0.12); cursor: grab; user-select: none; flex-shrink: 0; }',
      '.nav-ocr-bu-head:active { cursor: grabbing; }',
      '.nav-ocr-bu-titre { display: flex; align-items: center; gap: 7px; font: 700 13px/1.2 system-ui, sans-serif; color: #ffffff; min-width: 0; }',
      '.nav-ocr-bu-badge { font: 700 11px/1 system-ui, sans-serif; color: #d4d4d8; background: rgba(255, 255, 255, 0.1); padding: 3px 8px; border-radius: 999px; white-space: nowrap; }',
      '.nav-ocr-bu-head-btns { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }',
      '.nav-ocr-bu-hbtn { height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.18); background: #2e2e33; color: #ffffff; font: 700 11.5px/1 system-ui, sans-serif; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; transition: background 0.14s, border-color 0.14s, color 0.14s; }',
      '.nav-ocr-bu-hbtn:hover { background: #43434a; border-color: rgba(255, 255, 255, 0.36); }',
      '.nav-ocr-bu-hbtn.rouge { background: #dc2626; border-color: #ef4444; color: #ffffff; }',
      '.nav-ocr-bu-hbtn.rouge:hover { background: #ef4444; }',
      '.nav-ocr-bu-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 12px; background: rgba(34, 34, 38, 0.9); border-bottom: 1px solid rgba(255, 255, 255, 0.08); font-size: 11.5px; color: #a1a1aa; flex-shrink: 0; }',
      '.nav-ocr-bu-tout-lbl { display: inline-flex; align-items: center; gap: 6px; color: #e4e4e7; font-weight: 600; cursor: pointer; user-select: none; }',
      '.nav-ocr-bu-liste { flex: 1; min-height: 0; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }',
      '.nav-ocr-bu-liste::-webkit-scrollbar { width: 6px; }',
      '.nav-ocr-bu-liste::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.25); border-radius: 999px; }',
      '.nav-ocr-bu-item { background: #232327; border: 1px solid rgba(255, 255, 255, 0.12); border-left-width: 3px; border-radius: 11px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; transition: opacity 0.15s, border-color 0.15s, background 0.15s; }',
      '.nav-ocr-bu-item.inactif { opacity: 0.45; }',
      '.nav-ocr-bu-item.nm-ocr-en-lecture { background: rgba(244, 33, 46, 0.14); border-color: #f4212e !important; box-shadow: 0 0 14px rgba(244, 33, 46, 0.35); }',
      '.nav-ocr-bu-item-head { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }',
      '.nav-ocr-bu-check { width: 15px; height: 15px; accent-color: #ffffff; cursor: pointer; margin: 0; flex-shrink: 0; }',
      '.nav-ocr-bu-num { font: 800 11px/1 system-ui, sans-serif; color: #d4d4d8; background: rgba(255,255,255,0.08); padding: 3px 6px; border-radius: 6px; flex-shrink: 0; }',
      '.nav-ocr-bu-swatch { width: 11px; height: 11px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.48); flex-shrink: 0; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.22); }',
      '.nav-ocr-bu-slots { display: inline-flex; align-items: center; gap: 3px; }',
      '.nav-ocr-bu-slot-btn { height: 22px; padding: 0 6px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.14); background: #323237; color: #d4d4d8; font: 700 10.5px/1 system-ui, sans-serif; display: inline-flex; align-items: center; gap: 2px; cursor: pointer; transition: background 0.12s, color 0.12s, border-color 0.12s; }',
      '.nav-ocr-bu-slot-btn:hover { background: #46464d; color: #ffffff; }',
      '.nav-ocr-bu-slot-btn.actif { background: #ffffff; color: #18181b; border-color: #ffffff; }',
      '.nav-ocr-bu-select { flex: 1; min-width: 118px; height: 22px; padding: 0 6px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.16); background: #18181b; color: #f4f4f5; font: 600 11px/1 system-ui, sans-serif; cursor: pointer; outline: none; }',
      '.nav-ocr-bu-select option { background: #1c1c20; color: #ffffff; }',
      '.nav-ocr-bu-texte { color: #ffffff; font: 500 13.5px/1.45 "Segoe UI", system-ui, sans-serif; user-select: text; white-space: pre-wrap; word-break: break-word; padding: 2px 2px 0; }',
      '.nav-ocr-bu-orig { font-size: 11px; color: #a1a1aa; border-top: 1px dashed rgba(255,255,255,0.08); padding-top: 4px; user-select: text; }'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function definirEtatBtnAudioOcr(btn, etat) {
    if (!btn) return;
    btn.classList.toggle('en-cours', etat === 'chargement');
    btn.classList.toggle('lecture', etat === 'lecture');
    if (btn.classList.contains('nav-ocr-fr-btn')) {
      if (etat === 'chargement') btn.innerHTML = OCR_SVG_WAIT + '<span>Génération…</span>';
      else if (etat === 'lecture') btn.innerHTML = OCR_SVG_STOP + '<span>Arrêter</span>';
      else btn.innerHTML = OCR_SVG_HP + '<span>Écouter</span>';
      return;
    }
    if (etat === 'chargement') btn.innerHTML = OCR_SVG_WAIT;
    else if (etat === 'lecture') btn.innerHTML = OCR_SVG_STOP;
    else btn.innerHTML = OCR_SVG_HP;
  }

  function arreterAudioOcr() {
    ocrRequeteId += 1;
    ocrFileAutoLire = [];
    try {
      window.postMessage({ source: 'nm-traducteur', type: 'NM_OCR_STOP' }, '*');
    } catch (_) {}
    if (ocrSourceNodeActuel) {
      try {
        ocrSourceNodeActuel.onended = null;
        ocrSourceNodeActuel.stop();
        ocrSourceNodeActuel.disconnect();
      } catch (_) {}
      ocrSourceNodeActuel = null;
    }
    if (ocrAudioActuel) {
      try {
        ocrAudioActuel.pause();
        ocrAudioActuel.currentTime = 0;
      } catch (_) {}
      ocrAudioActuel = null;
    }
    if (ocrBtnHpActif) {
      definirEtatBtnAudioOcr(ocrBtnHpActif, 'repos');
      ocrBtnHpActif = null;
    }
    document.querySelectorAll('.nm-ocr-en-lecture').forEach(function (n) {
      n.classList.remove('nm-ocr-en-lecture');
    });
  }

  function lireViaScriptXai(texte, voix, btnHp, reqId) {
    return new Promise(function (resolve) {
      const msgId = 'ocr_' + reqId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      let ackRecu = false;
      let fini = false;
      let timerAck = null;
      let timerMax = null;

      function nettoyer(resultat) {
        if (fini) return;
        fini = true;
        clearTimeout(timerAck);
        clearTimeout(timerMax);
        window.removeEventListener('message', onMsg);
        resolve(resultat);
      }

      function onMsg(ev) {
        if (ev.source !== window || !ev.data || ev.data.source !== 'nm-barre-verticale') return;
        if (ev.data.id !== msgId) return;
        if (ev.data.type === 'NM_OCR_ACK') {
          ackRecu = true;
          clearTimeout(timerAck);
        } else if (ev.data.type === 'NM_OCR_PLAYING') {
          if (reqId !== ocrRequeteId) return;
          definirEtatBtnAudioOcr(btnHp, 'lecture');
          afficherStatutVocalOcr('🔊 ' + voix, false);
        } else if (ev.data.type === 'NM_OCR_FIN') {
          if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
          definirEtatBtnAudioOcr(btnHp, 'repos');
          if (ev.data.erreur && !ev.data.annule) {
            afficherStatutVocalOcr('⚠️ ' + ev.data.erreur, true);
          } else {
            afficherStatutVocalOcr('');
          }
          nettoyer({ prisEnCharge: true, ok: Boolean(ev.data.ok) });
        }
      }

      window.addEventListener('message', onMsg);
      timerAck = setTimeout(function () {
        if (!ackRecu) nettoyer({ prisEnCharge: false, ok: false });
      }, 550);
      timerMax = setTimeout(function () {
        if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
        definirEtatBtnAudioOcr(btnHp, 'repos');
        afficherStatutVocalOcr('');
        nettoyer({ prisEnCharge: true, ok: false });
      }, 180000);

      try {
        window.postMessage({
          source: 'nm-traducteur',
          type: 'NM_OCR_LIRE',
          id: msgId,
          texte: texte,
          voix: voix
        }, '*');
      } catch (_) {
        nettoyer({ prisEnCharge: false, ok: false });
      }
    });
  }

  async function lireUneBullePromesse(cible, btnHp, reqId) {
    if (reqId !== ocrRequeteId || !btnHp) return false;
    const estBoiteDom = Boolean(cible && cible.nodeType === 1);
    if (estBoiteDom && !cible.isConnected) return false;

    const texteALire = estBoiteDom
      ? (cible.dataset.trad || '').trim()
      : String((cible && cible.texte) || '').trim();
    if (!texteALire) return false;
    const slotBrut = estBoiteDom ? cible.dataset.slot : (cible && cible.slot);
    const slot = OCR_SLOTS.includes(slotBrut) ? slotBrut : ocrCfgVoixPartagee.slot_defaut;
    const voixExplicite = estBoiteDom
      ? (cible.dataset.voix || '').trim()
      : String((cible && cible.voix) || '').trim();
    const voixExacte = (voixExplicite && voixExplicite.toLowerCase() !== 'auto')
      ? voixExplicite
      : obtenirVoixPourSlot(slot);

    if (ocrBtnHpActif && ocrBtnHpActif !== btnHp) {
      definirEtatBtnAudioOcr(ocrBtnHpActif, 'repos');
    }
    ocrBtnHpActif = btnHp;
    definirEtatBtnAudioOcr(btnHp, 'chargement');
    afficherStatutVocalOcr('🎙️ ' + voixExacte + '…', false);

    // Voie principale : déléguer au script Lecteur Vocal xAI Studio (xai-voice-lecteur.user.js)
    const resScript = await lireViaScriptXai(texteALire, voixExacte, btnHp, reqId);
    if (resScript && resScript.prisEnCharge) {
      return resScript.ok;
    }
    if (reqId !== ocrRequeteId) return false;

    // Repli si le userscript xAI Studio n'est pas injecté sur cette page : appel direct via background.js
    const cleCache = voixExacte + '::' + texteALire;
    let b64Audio = ocrCacheAudio.get(cleCache) || '';

    if (!b64Audio) {
      try {
        const repAudio = await chrome.runtime.sendMessage({
          type: 'OCR_LIRE_VOIX',
          texte: texteALire,
          slot: slot,
          voix: voixExacte
        });
        if (reqId !== ocrRequeteId) return false;
        if (!repAudio || !repAudio.ok || !repAudio.audio_b64) {
          definirEtatBtnAudioOcr(btnHp, 'repos');
          if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
          afficherStatutVocalOcr('⚠️ ' + ((repAudio && repAudio.erreur) || 'Erreur audio xAI'), true);
          return false;
        }
        b64Audio = repAudio.audio_b64;
        ocrCacheAudio.set(cleCache, b64Audio);
        if (ocrCacheAudio.size > 40) {
          const firstKey = ocrCacheAudio.keys().next().value;
          if (firstKey) ocrCacheAudio.delete(firstKey);
        }
      } catch (err) {
        if (reqId !== ocrRequeteId) return false;
        definirEtatBtnAudioOcr(btnHp, 'repos');
        if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
        afficherStatutVocalOcr('⚠️ ' + String(err), true);
        return false;
      }
    }

    if (reqId !== ocrRequeteId) return false;

    let octets;
    try {
      const bin = atob(b64Audio);
      octets = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
    } catch (_) {
      definirEtatBtnAudioOcr(btnHp, 'repos');
      if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
      afficherStatutVocalOcr('⚠️ Audio base64 invalide', true);
      return false;
    }

    const ctxAudio = debloquerAudioCtxOcr();
    if (ctxAudio) {
      try {
        if (ctxAudio.state === 'suspended') {
          await Promise.race([
            ctxAudio.resume().catch(function () {}),
            new Promise(function (r) { setTimeout(r, 300); })
          ]);
        }
        if (ctxAudio.state === 'running') {
          const copieBuf = octets.buffer.slice(0);
          const audioBuf = await ctxAudio.decodeAudioData(copieBuf);
          if (reqId !== ocrRequeteId) return false;

          return await new Promise(function (resolve) {
            const srcNode = ctxAudio.createBufferSource();
            srcNode.buffer = audioBuf;
            srcNode.connect(ctxAudio.destination);
            ocrSourceNodeActuel = srcNode;
            definirEtatBtnAudioOcr(btnHp, 'lecture');
            afficherStatutVocalOcr('🔊 ' + voixExacte, false);

            let fini = false;
            const terminer = function (okFin) {
              if (fini) return;
              fini = true;
              if (ocrSourceNodeActuel === srcNode) ocrSourceNodeActuel = null;
              if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
              definirEtatBtnAudioOcr(btnHp, 'repos');
              afficherStatutVocalOcr('');
              resolve(okFin);
            };
            srcNode.onended = function () { terminer(true); };
            srcNode.start(0);
          });
        }
      } catch (_) {}
    }

    if (reqId !== ocrRequeteId) return false;

    const lireAvecBaliseAudio = function (srcUrl) {
      return new Promise(function (resolve) {
        let el = document.getElementById('nav-ocr-audio-el');
        if (!el) {
          el = document.createElement('audio');
          el.id = 'nav-ocr-audio-el';
          el.style.display = 'none';
          el.preload = 'auto';
          (document.body || document.documentElement).appendChild(el);
        }
        ocrAudioActuel = el;
        definirEtatBtnAudioOcr(btnHp, 'lecture');
        afficherStatutVocalOcr('🔊 ' + voixExacte, false);

        let fini = false;
        const terminer = function (okFin, msgErr) {
          if (fini) return;
          fini = true;
          el.onended = null;
          el.onerror = null;
          if (ocrAudioActuel === el) ocrAudioActuel = null;
          if (ocrBtnHpActif === btnHp) ocrBtnHpActif = null;
          definirEtatBtnAudioOcr(btnHp, 'repos');
          afficherStatutVocalOcr(msgErr || '', Boolean(msgErr));
          resolve(okFin);
        };

        el.onended = function () { terminer(true); };
        el.onerror = function () { terminer(false, ''); };
        el.src = srcUrl;
        const prom = el.play();
        if (prom && typeof prom.catch === 'function') {
          prom.catch(function (err) {
            terminer(false, '⚠️ ' + String((err && err.message) || err));
          });
        }
      });
    };

    const dataUri = 'data:audio/mpeg;base64,' + b64Audio;
    const okData = await lireAvecBaliseAudio(dataUri);
    if (okData || reqId !== ocrRequeteId) return okData;

    let blobUrl = '';
    try {
      blobUrl = URL.createObjectURL(new Blob([octets], { type: 'audio/mpeg' }));
      return await lireAvecBaliseAudio(blobUrl);
    } finally {
      if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch (_) {} }
    }
  }

  async function lancerSequenceBulles(listeItems, forcerSansAutoLire) {
    debloquerAudioCtxOcr();
    arreterAudioOcr();
    const reqId = ocrRequeteId;
    for (let i = 0; i < listeItems.length; i++) {
      if (reqId !== ocrRequeteId) break;
      const item = listeItems[i];
      if (!item || !item.boite || !item.btnHp || !item.boite.isConnected) continue;
      item.boite.classList.add('nm-ocr-en-lecture');
      await lireUneBullePromesse(item.boite, item.btnHp, reqId);
      item.boite.classList.remove('nm-ocr-en-lecture');
      if (reqId !== ocrRequeteId || (!forcerSansAutoLire && !ocrAutoLireActif)) break;
      if (i + 1 < listeItems.length) {
        await new Promise(function (r) { setTimeout(r, 220); });
      }
    }
  }

  function trouverGrandeImageVisible() {
    let bestImg = null;
    let bestRect = null;
    let bestArea = 0;
    const imgs = document.querySelectorAll('img');
    for (let i = 0; i < imgs.length; i++) {
      const im = imgs[i];
      if (!im.complete || (im.naturalWidth || 0) < 220 || (im.naturalHeight || 0) < 180) continue;
      const r = im.getBoundingClientRect();
      if (r.width < 260 || r.height < 220) continue;
      const visL = Math.max(0, r.left);
      const visT = Math.max(0, r.top);
      const visR = Math.min(window.innerWidth, r.right);
      const visB = Math.min(window.innerHeight, r.bottom);
      const visW = visR - visL;
      const visH = visB - visT;
      if (visW < 220 || visH < 180) continue;
      const area = visW * visH;
      if (area > bestArea) {
        bestArea = area;
        bestImg = im;
        bestRect = { left: visL, top: visT, width: visW, height: visH };
      }
    }
    if (!bestImg || !bestRect) return null;
    const sig = (bestImg.currentSrc || bestImg.src || '') + '|' + Math.round(bestRect.width) + 'x' + Math.round(bestRect.height);
    return { img: bestImg, rect: bestRect, sig: sig };
  }

  function signatureImagePrincipalePage() {
    const info = trouverGrandeImageVisible();
    return info ? info.sig : '';
  }

  function arreterSurveillanceAutoOcr() {
    clearInterval(ocrTimerAuto);
    ocrTimerAuto = null;
  }

  function fermerMenuVoixPopOcr() {
    document.querySelectorAll('.nav-ocr-menu-voix-pop').forEach(function (el) { el.remove(); });
  }

  function effacerCalquesOcrSeulement() {
    ocrBuAnnule = true;
    arreterAudioOcr();
    fermerMenuVoixPopOcr();
    ocrPairesBulles = [];
    document.querySelectorAll('#nav-ocr-calques, #nav-ocr-panneau-fr, #nav-ocr-bulle-unique, #nav-ocr-bu-prog, .nav-ocr-bloc-trad, .nav-ocr-actions-ext').forEach(function (el) {
      el.remove();
    });
    clearInterval(ocrTimerChangement);
    ocrTimerChangement = null;
  }

  function surveillerChangementImagePourEffacer() {
    clearInterval(ocrTimerChangement);
    ocrUrlActive = location.href;
    const sigInit = signatureImagePrincipalePage();
    ocrTimerChangement = setInterval(function () {
      const calq = document.getElementById('nav-ocr-calques');
      if (!calq) {
        clearInterval(ocrTimerChangement);
        ocrTimerChangement = null;
        return;
      }
      const sigMaintenant = signatureImagePrincipalePage();
      const urlChangee = location.href !== ocrUrlActive;
      const imgChangee = Boolean(sigInit && sigMaintenant && sigMaintenant !== sigInit);
      if (urlChangee || imgChangee) {
        effacerCalquesOcrSeulement();
        if (ocrAutoActif) {
          ocrDerniereSignatureImg = '';
          setTimeout(verifierEtAutoTraduireImage, 250);
        }
      }
    }, 450);
  }

  function obtenirRectTraduireIci() {
    const grande = trouverGrandeImageVisible();
    if (grande && grande.rect) return grande.rect;
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  function verifierEtAutoTraduireImage() {
    if (!ocrAutoActif || ocrTraductionEnCours || ocrBuScanEnCours) return;
    if (document.getElementById('nav-ocr-selecteur')) return;
    const info = trouverGrandeImageVisible();
    if (!info || !info.sig) return;
    if (info.sig !== ocrDerniereSignatureImg) {
      ocrDerniereSignatureImg = info.sig;
      if (ocrBulleUniqueActif) {
        traduireTouteLaPageEnBulleUnique();
      } else {
        capturerEtTraduireZone(info.rect);
      }
    }
  }

  function demarrerSurveillanceAutoGlobale(forcerImmediat) {
    arreterSurveillanceAutoOcr();
    if (!ocrAutoActif) return;
    if (forcerImmediat) {
      ocrDerniereSignatureImg = '';
      setTimeout(verifierEtAutoTraduireImage, 120);
    }
    ocrTimerAuto = setInterval(verifierEtAutoTraduireImage, 900);
  }

  function fermerOverlayOcr(garderEtatAuto) {
    effacerCalquesOcrSeulement();
    if (!garderEtatAuto) {
      if (ocrAutoActif) {
        ocrAutoActif = false;
        arreterSurveillanceAutoOcr();
        chrome.runtime.sendMessage({ type: 'OCR_SET_VOIX_CONFIG', auto_actif: false }).catch(function () {});
      }
    }
    document.querySelectorAll('#nav-ocr-selecteur, #nav-ocr-calques, #nav-ocr-panneau-fr, #nav-ocr-bulle-unique, #nav-ocr-bu-prog, #nav-ocr-barre, .nav-ocr-bloc-trad, .nav-ocr-actions-ext, .nav-ocr-menu-voix-pop').forEach(function (el) {
      el.remove();
    });
  }

  // Placement géométrique garanti SANS superposition entre .nav-ocr-actions-ext et les textes traduits
  function aireIntersectionRects(a, b) {
    const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return xOverlap * yOverlap;
  }

  function positionnerActionsExternesBulles(paires) {
    if (!Array.isArray(paires) || !paires.length) return;
    const calques = document.getElementById('nav-ocr-calques');
    if (!calques) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const GAP = 4;

    const visibles = paires.filter(function (it) {
      if (!it || !it.boite || !it.actions || !it.boite.isConnected || !it.actions.isConnected) return false;
      if (it.boite.style.display === 'none') {
        it.actions.style.display = 'none';
        return false;
      }
      it.actions.style.display = 'inline-flex';
      return true;
    });

    const boitesRects = visibles.map(function (it) {
      return it.boite.getBoundingClientRect();
    });
    const actionsPlacees = [];

    visibles.forEach(function (it, idx) {
      const br = boitesRects[idx];
      const act = it.actions;
      act.style.visibility = 'hidden';
      const ar = act.getBoundingClientRect();
      const aw = Math.max(54, Math.ceil(ar.width || 78));
      const ah = Math.max(24, Math.ceil(ar.height || 26));

      const clampX = function (x) {
        return Math.max(4, Math.min(vw - aw - 4, x));
      };
      const clampY = function (y) {
        return Math.max(4, Math.min(vh - ah - 4, y));
      };

      // Positions strictement extérieures au rectangle de la bulle (dessus, dessous, droite, gauche)
      const candidats = [
        { l: clampX(br.right - aw), t: br.top - ah - GAP },
        { l: clampX(br.right - aw), t: br.bottom + GAP },
        { l: clampX(br.left), t: br.top - ah - GAP },
        { l: clampX(br.left), t: br.bottom + GAP },
        { l: br.right + GAP, t: clampY(br.top) },
        { l: br.left - aw - GAP, t: clampY(br.top) }
      ];

      let meilleur = candidats[0];
      let meilleurScore = Infinity;

      for (let c = 0; c < candidats.length; c++) {
        const cand = candidats[c];
        const r = { left: cand.l, top: cand.t, right: cand.l + aw, bottom: cand.t + ah };
        let score = c * 0.1;

        // Interdiction absolue de toucher sa propre bulle de texte
        const airePropre = aireIntersectionRects(r, br);
        if (airePropre > 0) score += 1000000 + airePropre * 1000;

        // Éviter de déborder hors de l'écran ou sous les barres latérales
        if (r.top < 4 || r.bottom > vh - 4 || r.left < 4 || r.right > vw - 4) score += 250000;
        if (r.left < 74 || r.right > vw - 74) score += 120;

        // Éviter toute autre bulle OCR visible
        for (let j = 0; j < boitesRects.length; j++) {
          if (j === idx) continue;
          const aAutre = aireIntersectionRects(r, boitesRects[j]);
          if (aAutre > 0) score += 20000 + aAutre * 100;
        }

        // Éviter de recouvrir une autre mini-capsule déjà placée
        for (let k = 0; k < actionsPlacees.length; k++) {
          const aAct = aireIntersectionRects(r, actionsPlacees[k]);
          if (aAct > 0) score += 400 + aAct * 10;
        }

        if (score < meilleurScore) {
          meilleurScore = score;
          meilleur = cand;
        }
      }

      act.style.left = Math.round(meilleur.l) + 'px';
      act.style.top = Math.round(meilleur.t) + 'px';
      act.style.visibility = 'visible';
      actionsPlacees.push({
        left: meilleur.l,
        top: meilleur.t,
        right: meilleur.l + aw,
        bottom: meilleur.t + ah
      });
    });
  }

  function planifierPlacementActionsExternes() {
    if (ocrRafPlacement) return;
    ocrRafPlacement = requestAnimationFrame(function () {
      ocrRafPlacement = null;
      positionnerActionsExternesBulles(ocrPairesBulles);
    });
  }

  if (!ocrEcouteursPlacementInit) {
    ocrEcouteursPlacementInit = true;
    window.addEventListener('resize', planifierPlacementActionsExternes, { passive: true });
    document.addEventListener('click', function (ev) {
      if (!ev.target || !ev.target.closest('.nav-ocr-menu-voix-pop, .nav-ocr-btn-voix-pop')) {
        fermerMenuVoixPopOcr();
      }
    }, true);
    window.addEventListener('message', function (ev) {
      if (ev.source !== window || !ev.data || ev.data.source !== 'nm-barre-verticale') return;
      const panneau = document.getElementById('nav-ocr-bulle-unique');
      if (ev.data.type === 'NM_OCR_BULLE_ACTIVE') {
        if (!panneau) return;
        const idx = ev.data.index;
        panneau.querySelectorAll('.nav-ocr-bu-item.nm-ocr-en-lecture').forEach(function (n) {
          n.classList.remove('nm-ocr-en-lecture');
        });
        const cible = panneau.querySelector('.nav-ocr-bu-item[data-bu-index="' + idx + '"]');
        if (cible) {
          cible.classList.add('nm-ocr-en-lecture');
          try { cible.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
      } else if (ev.data.type === 'NM_OCR_BULLE_FIN') {
        document.querySelectorAll('.nm-ocr-en-lecture').forEach(function (n) {
          n.classList.remove('nm-ocr-en-lecture');
        });
      }
    });
  }

  function ouvrirMenuVoixPopPourBulle(ancreBtn, boite, onChangement) {
    fermerMenuVoixPopOcr();
    const menu = document.createElement('div');
    menu.className = 'nav-ocr-menu-voix-pop';

    const voixActuelle = (boite.dataset.voix && boite.dataset.voix.trim()) || obtenirVoixPourSlot(boite.dataset.slot);

    // 4 raccourcis de rôles (F1 / F2 / H1 / H2)
    OCR_SLOTS.forEach(function (sl) {
      const m = OCR_SLOT_META[sl];
      const vSlot = obtenirVoixPourSlot(sl);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nav-ocr-menu-voix-opt' + (boite.dataset.slot === sl && boite.dataset.voix === vSlot ? ' actif' : '');
      b.innerHTML = '<span>' + (sl.startsWith('femme') ? '♀' : '♂') + m.num + ' · ' + m.label + ' (' + vSlot.replace(/</g, '&lt;') + ')</span><span>' + (boite.dataset.slot === sl && boite.dataset.voix === vSlot ? '✓' : '') + '</span>';
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        boite.dataset.slot = sl;
        boite.dataset.voix = vSlot;
        boite.dataset.voixManuelle = '0';
        fermerMenuVoixPopOcr();
        if (typeof onChangement === 'function') onChangement();
      });
      menu.appendChild(b);
    });

    const sep = document.createElement('div');
    sep.className = 'nav-ocr-menu-voix-sep';
    menu.appendChild(sep);

    // Toutes les voix disponibles pour cocher une voix précise sur cette bulle
    ocrCfgVoixPartagee.voix_fr.forEach(function (nomVoix) {
      const b = document.createElement('button');
      b.type = 'button';
      const estActif = voixActuelle === nomVoix;
      b.className = 'nav-ocr-menu-voix-opt' + (estActif ? ' actif' : '');
      b.innerHTML = '<span>' + nomVoix.replace(/</g, '&lt;') + '</span><span>' + (estActif ? '✓' : '') + '</span>';
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        boite.dataset.voix = nomVoix;
        boite.dataset.voixManuelle = '1';
        fermerMenuVoixPopOcr();
        if (typeof onChangement === 'function') onChangement();
      });
      menu.appendChild(b);
    });

    document.documentElement.appendChild(menu);
    const ar = ancreBtn.getBoundingClientRect();
    const mw = menu.offsetWidth || 224;
    const mh = menu.offsetHeight || 220;
    const ml = Math.max(8, Math.min(window.innerWidth - mw - 8, ar.right - mw));
    const mt = (ar.bottom + 4 + mh <= window.innerHeight - 8)
      ? (ar.bottom + 4)
      : Math.max(8, ar.top - mh - 4);
    menu.style.left = Math.round(ml) + 'px';
    menu.style.top = Math.round(mt) + 'px';
  }

  function styleCouleurDepuisRgb(r, g, b) {
    const ri = Math.max(0, Math.min(255, Math.round(r)));
    const gi = Math.max(0, Math.min(255, Math.round(g)));
    const bi = Math.max(0, Math.min(255, Math.round(b)));
    const lum = 0.299 * ri + 0.587 * gi + 0.114 * bi;
    return {
      bg: `rgba(${ri}, ${gi}, ${bi}, 0.96)`,
      fg: lum > 145 ? '#111111' : '#ffffff',
      r: ri,
      g: gi,
      b: bi,
      lum: lum
    };
  }

  function echantillonnerCouleurFond(ctx, x, y, w, h, imgW, imgH) {
    try {
      // Échantillonnage intérieur par histogramme (mode) pour capter la vraie couleur de la bulle (pas le noir des lettres ni l'extérieur)
      const x1 = Math.max(0, Math.floor(x - 2));
      const y1 = Math.max(0, Math.floor(y - 2));
      const x2 = Math.min(imgW - 1, Math.ceil(x + w + 2));
      const y2 = Math.min(imgH - 1, Math.ceil(y + h + 2));
      const stepX = Math.max(1, Math.floor((x2 - x1) / 11));
      const stepY = Math.max(1, Math.floor((y2 - y1) / 5));
      const bins = new Map();
      const pts = [];
      for (let py = y1; py <= y2; py += stepY) {
        for (let px = x1; px <= x2; px += stepX) {
          const d = ctx.getImageData(px, py, 1, 1).data;
          const k = (d[0] >> 4) + '_' + (d[1] >> 4) + '_' + (d[2] >> 4);
          bins.set(k, (bins.get(k) || 0) + 1);
          pts.push([d[0], d[1], d[2]]);
        }
      }
      if (pts.length > 0) {
        let bestKey = '';
        let bestCnt = -1;
        bins.forEach(function (cnt, k) {
          if (cnt > bestCnt) { bestCnt = cnt; bestKey = k; }
        });
        const ps = bestKey.split('_');
        const cr = (parseInt(ps[0], 10) * 16) + 8;
        const cg = (parseInt(ps[1], 10) * 16) + 8;
        const cb = (parseInt(ps[2], 10) * 16) + 8;
        let sr = 0, sg = 0, sb = 0, n = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          if (Math.hypot(p[0] - cr, p[1] - cg, p[2] - cb) <= 28) {
            sr += p[0]; sg += p[1]; sb += p[2]; n++;
          }
        }
        if (n > 0) return styleCouleurDepuisRgb(sr / n, sg / n, sb / n);
        return styleCouleurDepuisRgb(cr, cg, cb);
      }
    } catch (_) {}
    return styleCouleurDepuisRgb(20, 22, 26);
  }

  function styleCouleurDepuisBloc(b, ctx, x, y, w, h, imgW, imgH) {
    if (b && Array.isArray(b.bg_rgb) && b.bg_rgb.length >= 3) {
      return styleCouleurDepuisRgb(b.bg_rgb[0], b.bg_rgb[1], b.bg_rgb[2]);
    }
    return echantillonnerCouleurFond(ctx, x, y, w, h, imgW, imgH);
  }

  function infosCouleurRgb(r, g, b) {
    const rf = r / 255, gf = g / 255, bf = b / 255;
    const cmax = Math.max(rf, gf, bf);
    const cmin = Math.min(rf, gf, bf);
    const delta = cmax - cmin;
    const chroma = delta * 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    let hue = 0;
    if (delta > 1e-6) {
      if (cmax === rf) hue = 60 * (((gf - bf) / delta) % 6);
      else if (cmax === gf) hue = 60 * (((bf - rf) / delta) + 2);
      else hue = 60 * (((rf - gf) / delta) + 4);
      if (hue < 0) hue += 360;
    }
    return { chroma: chroma, lum: lum, hue: hue };
  }

  function couleursBulleProches(c1, c2) {
    const dRgb = Math.hypot(c1.r - c2.r, c1.g - c2.g, c1.b - c2.b);
    if (dRgb > 34) return false;
    const i1 = infosCouleurRgb(c1.r, c1.g, c1.b);
    const i2 = infosCouleurRgb(c2.r, c2.g, c2.b);
    if ((i1.chroma < 16 && i2.chroma >= 20) || (i2.chroma < 16 && i1.chroma >= 20)) return false;
    if (Math.abs(i1.lum - i2.lum) > 45) return false;
    if (i1.chroma >= 18 && i2.chroma >= 18) {
      let dh = Math.abs(i1.hue - i2.hue);
      if (dh > 180) dh = 360 - dh;
      if (dh > 26) return false;
    }
    return true;
  }

  function preferencesSlotPourCouleur(r, g, b) {
    const inf = infosCouleurRgb(r, g, b);
    if (inf.chroma >= 18) {
      // Rose / violet / magenta / rouge chaud -> Femme 2 puis Femme 1
      if ((r > g + 10 && b >= g) || (r > g + 22 && r > b + 12)) {
        return ['femme2', 'femme1', 'homme2', 'homme1'];
      }
      // Vert / vert menthe pastel -> Femme 1 puis Femme 2
      if (g > r + 8 && g >= b - 4) {
        return ['femme1', 'femme2', 'homme2', 'homme1'];
      }
      // Jaune / orange / crème pastel -> Femme 1 puis Homme 2 puis Femme 2
      if (r > b + 18 && g > b + 10) {
        return ['femme1', 'homme2', 'femme2', 'homme1'];
      }
      // Bleu / cyan -> Homme 1 puis Homme 2
      if (b > r + 10) {
        return ['homme1', 'homme2', 'femme1', 'femme2'];
      }
    }
    // Blanc / gris / neutre / sombre
    return ['homme1', 'homme2', 'femme1', 'femme2'];
  }

  function attribuerVoixEtSlotsParCouleur(stylesCouleurs) {
    const n = Array.isArray(stylesCouleurs) ? stylesCouleurs.length : 0;
    if (!n) return [];
    const listeVoix = (ocrCfgVoixPartagee && Array.isArray(ocrCfgVoixPartagee.voix_fr) && ocrCfgVoixPartagee.voix_fr.length)
      ? ocrCfgVoixPartagee.voix_fr
      : ['Google Femme — Français', 'Google Femme — Canadien', 'Google Homme — Français', 'Google Homme — Canadien'];

    if (n === 1) {
      const c0 = stylesCouleurs[0] || styleCouleurDepuisRgb(255, 255, 255);
      const inf0 = infosCouleurRgb(c0.r, c0.g, c0.b);
      const sl0 = inf0.chroma >= 18 ? preferencesSlotPourCouleur(c0.r, c0.g, c0.b)[0] : ocrCfgVoixPartagee.slot_defaut;
      return [{ slot: sl0, voix: obtenirVoixPourSlot(sl0), voixManuelle: '0' }];
    }

    // 1. Clustering perceptuel strict des couleurs de bulles
    const clusters = [];
    const clusterDeBloc = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const c = stylesCouleurs[i] || styleCouleurDepuisRgb(255, 255, 255);
      let meilleurIdx = -1;
      let meilleureDist = 34;
      for (let k = 0; k < clusters.length; k++) {
        const cl = clusters[k];
        const moy = { r: cl.sr / cl.n, g: cl.sg / cl.n, b: cl.sb / cl.n };
        if (!couleursBulleProches(c, moy)) continue;
        const dist = Math.hypot(c.r - moy.r, c.g - moy.g, c.b - moy.b);
        if (dist < meilleureDist) {
          meilleureDist = dist;
          meilleurIdx = k;
        }
      }
      if (meilleurIdx >= 0) {
        clusters[meilleurIdx].sr += c.r;
        clusters[meilleurIdx].sg += c.g;
        clusters[meilleurIdx].sb += c.b;
        clusters[meilleurIdx].n += 1;
        clusterDeBloc[i] = meilleurIdx;
      } else {
        clusters.push({ sr: c.r, sg: c.g, sb: c.b, n: 1, slot: ocrCfgVoixPartagee.slot_defaut, voix: '', voixManuelle: '0' });
        clusterDeBloc[i] = clusters.length - 1;
      }
    }

    // 2. Assigner une VOIX RÉELLEMENT DISTINCTE à chaque couleur différente (groupes colorés prioritaires)
    const ordreClusters = clusters.map(function (cl, idx) {
      const r = cl.sr / cl.n, g = cl.sg / cl.n, b = cl.sb / cl.n;
      const inf = infosCouleurRgb(r, g, b);
      return { idx: idx, r: r, g: g, b: b, chroma: inf.chroma, freq: cl.n };
    }).sort(function (a, b) {
      if (Math.abs(b.chroma - a.chroma) > 8) return b.chroma - a.chroma;
      if (b.freq !== a.freq) return b.freq - a.freq;
      return a.idx - b.idx;
    });

    const voixUtilisees = new Set();
    for (let i = 0; i < ordreClusters.length; i++) {
      const item = ordreClusters[i];
      const prefs = preferencesSlotPourCouleur(item.r, item.g, item.b);
      let slotChoisi = prefs.find(function (s) { return !voixUtilisees.has(obtenirVoixPourSlot(s)); });
      if (!slotChoisi) {
        slotChoisi = OCR_SLOTS.find(function (s) { return !voixUtilisees.has(obtenirVoixPourSlot(s)); });
      }
      if (slotChoisi) {
        const v = obtenirVoixPourSlot(slotChoisi);
        clusters[item.idx].slot = slotChoisi;
        clusters[item.idx].voix = v;
        clusters[item.idx].voixManuelle = '0';
        voixUtilisees.add(v);
      } else {
        // Plus de 4 couleurs distinctes : attribuer une autre voix disponible pour éviter les doublons
        const slFallback = prefs[0] || OCR_SLOTS[item.idx % OCR_SLOTS.length];
        const vLibre = listeVoix.find(function (v) { return !voixUtilisees.has(v); });
        clusters[item.idx].slot = slFallback;
        clusters[item.idx].voix = vLibre || listeVoix[item.idx % listeVoix.length] || obtenirVoixPourSlot(slFallback);
        clusters[item.idx].voixManuelle = vLibre ? '1' : '0';
        if (vLibre) voixUtilisees.add(vLibre);
      }
    }

    return clusterDeBloc.map(function (cIdx) {
      const cl = clusters[cIdx];
      return { slot: cl.slot, voix: cl.voix, voixManuelle: cl.voixManuelle };
    });
  }

  function attribuerSlotsParCouleur(blocs, stylesCouleurs) {
    return attribuerVoixEtSlotsParCouleur(stylesCouleurs).map(function (a) { return a.slot; });
  }

  function afficherToastOcr(msg) {
    let t = document.getElementById('nav-ocr-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'nav-ocr-toast';
      t.style.cssText = 'position:fixed; top:14px; left:50%; transform:translateX(-50%); z-index:2147483647; background:rgba(38,38,40,0.96); color:#ffffff; border:1px solid rgba(255,255,255,0.16); border-radius:999px; padding:9px 16px; font:600 13px system-ui,-apple-system,Segoe UI,Roboto,sans-serif; display:flex; align-items:center; gap:9px; box-shadow:0 12px 32px rgba(0,0,0,0.6); backdrop-filter:blur(12px); pointer-events:none;';
      document.documentElement.appendChild(t);
    }
    t.textContent = msg;
    return t;
  }

  function afficherToastFlashOcr(msg, dureeMs) {
    let f = document.getElementById('nav-ocr-toast-flash');
    if (!f) {
      f = document.createElement('div');
      f.id = 'nav-ocr-toast-flash';
      f.style.cssText = 'position:fixed; bottom:22px; left:22px; z-index:2147483647; background:rgba(34,34,37,0.96); color:#ffffff; border:1px solid rgba(255,255,255,0.22); border-radius:999px; padding:8px 14px; font:600 12px system-ui,-apple-system,Segoe UI,Roboto,sans-serif; box-shadow:0 10px 28px rgba(0,0,0,0.62); backdrop-filter:blur(12px); pointer-events:none;';
      document.documentElement.appendChild(f);
    }
    f.textContent = msg;
    clearTimeout(f._tm);
    f._tm = setTimeout(function () { try { f.remove(); } catch (_) {} }, dureeMs || 2600);
  }

  function synchroniserUiPortefeuilleOcr() {
    const barre = document.getElementById('nav-ocr-barre');
    if (!barre) return;
    barre.classList.toggle('portefeuille', Boolean(ocrPortefeuilleActif));
    const lang = barre.querySelector('#nav-ocr-languette');
    if (lang) {
      lang.classList.toggle('perm', Boolean(ocrPortefeuillePermanent));
      lang.title = (ocrPortefeuillePermanent
        ? 'Déplier la barre OCR (clic) · Rabat permanent ACTIF (clic droit pour désactiver)'
        : 'Déplier la barre OCR (clic) · Rabat temporaire (clic droit pour activer en permanent)');
    }
    const btnPort = barre.querySelector('#nav-ocr-btn-portefeuille');
    if (btnPort) {
      btnPort.classList.toggle('perm-actif', Boolean(ocrPortefeuillePermanent));
      btnPort.title = ocrPortefeuillePermanent
        ? 'Rabattre en portefeuille (clic = temporaire · clic droit = permanent ACTIF sur toutes les pages)'
        : 'Rabattre en portefeuille sur le bord gauche (clic = temporaire · clic droit = permanent toutes pages)';
    }
    const chk = barre.querySelector('#nav-ocr-chk-portefeuille-perm');
    if (chk) chk.checked = Boolean(ocrPortefeuillePermanent);
    if (ocrPortefeuilleActif) {
      const dr = barre.querySelector('#nav-ocr-drawer-voix');
      const br = barre.querySelector('#nav-ocr-btn-reglages');
      if (dr) dr.classList.remove('ouvert');
      if (br) br.classList.remove('actif');
    }
  }

  // Dock vertical gauche partagé (#nav-ocr-barre) entre tous les modes OCR
  function monterBarreOcrGauche(opts) {
    const o = opts || {};
    const anc = document.getElementById('nav-ocr-barre');
    if (anc) anc.remove();

    const sansTraduction = Boolean(o.sansTraduction);
    const avecBasculer = Boolean(o.avecBasculer);
    const avecCopier = Boolean(o.avecCopier);
    if (ocrPortefeuillePermanent && !ocrPortefeuilleDepliePage) {
      ocrPortefeuilleActif = true;
    }

    const barre = document.createElement('div');
    barre.id = 'nav-ocr-barre';
    barre.className = 'nav-ocr-dock' + (ocrPortefeuilleActif ? ' portefeuille' : '');
    if (ocrPositionMenuTop !== null) {
      barre.style.top = Math.round(ocrPositionMenuTop) + 'px';
    }
    barre.innerHTML = `
      <button type="button" id="nav-ocr-languette" class="nav-ocr-languette${ocrPortefeuillePermanent ? ' perm' : ''}" title="${ocrPortefeuillePermanent ? 'Déplier la barre OCR (clic) · Rabat permanent ACTIF (clic droit pour désactiver)' : 'Déplier la barre OCR (clic) · Rabat temporaire (clic droit pour activer en permanent)'}">
        <span class="nav-ocr-languette-dot" aria-hidden="true"></span>
        ${OCR_SVG_UNFOLD_RIGHT}
      </button>
      <div class="nav-ocr-vert${ocrBarreMinimisee ? ' minimise' : ''}" id="nav-ocr-vert" title="Glisser verticalement pour déplacer la barre OCR">
        <button type="button" id="nav-ocr-btn-ici" class="nav-ocr-vbtn primaire" title="${ocrBulleUniqueActif ? 'Traduire toute la page dans une seule bulle' : 'Traduire l\'image affichée ici'}">${OCR_SVG_GLOBE}</button>
        <button type="button" id="nav-ocr-btn-nouveau" class="nav-ocr-vbtn nav-ocr-repliable" title="Tracer une nouvelle zone à traduire">${OCR_SVG_ZONE}</button>
        <button type="button" id="nav-ocr-btn-zone-fr" class="nav-ocr-vbtn nav-ocr-repliable${sansTraduction ? ' actif' : ''}" title="Capturer une zone de texte en français (OCR sans traduction)">${OCR_SVG_ZONE}<span class="nav-ocr-vtag">FR</span></button>
        <button type="button" id="nav-ocr-btn-auto" class="nav-ocr-vbtn nav-ocr-repliable${ocrAutoActif ? ' actif' : ''}" title="Auto : ${ocrAutoActif ? 'ON' : 'OFF'} — retraduire automatiquement quand l'image change">${OCR_SVG_AUTO}<span class="nav-ocr-vtag" id="nav-ocr-tag-auto">${ocrAutoActif ? 'ON' : 'OFF'}</span></button>
        <button type="button" id="nav-ocr-btn-autolire" class="nav-ocr-vbtn nav-ocr-repliable${ocrAutoLireActif ? ' actif' : ''}" title="Auto-Lire : ${ocrAutoLireActif ? 'ON' : 'OFF'} — lire automatiquement les bulles traduites">${OCR_SVG_HP}<span class="nav-ocr-vtag" id="nav-ocr-tag-lire">${ocrAutoLireActif ? 'ON' : 'OFF'}</span></button>
        <button type="button" id="nav-ocr-btn-bulle-unique" class="nav-ocr-vbtn nav-ocr-repliable${ocrBulleUniqueActif ? ' actif' : ''}" title="Bulle unique (toute la page) : ${ocrBulleUniqueActif ? 'ON' : 'OFF'} — traduire toute la page dans une seule bulle avec choix de voix">${OCR_SVG_BULLE_UNIQUE}<span class="nav-ocr-vtag" id="nav-ocr-tag-bulle-unique">${ocrBulleUniqueActif ? 'ON' : 'OFF'}</span></button>
        ${avecBasculer ? `<button type="button" id="nav-ocr-btn-basculer" class="nav-ocr-vbtn nav-ocr-repliable" title="Afficher l'image originale / traduite">${OCR_SVG_EYE}</button>` : ''}
        <button type="button" id="nav-ocr-btn-effacer" class="nav-ocr-vbtn nav-ocr-repliable" title="Effacer les bulles OCR affichées (touche Suppr)">${OCR_SVG_TRASH}</button>
        ${avecCopier ? `<button type="button" id="nav-ocr-btn-copier" class="nav-ocr-vbtn nav-ocr-repliable" title="Copier toute la traduction">${OCR_SVG_COPY}</button>` : ''}
        <button type="button" id="nav-ocr-btn-reglages" class="nav-ocr-vbtn nav-ocr-repliable" title="Choisir les 4 voix OCR (Femme 1/2, Homme 1/2)">${OCR_SVG_GEAR}</button>
        <button type="button" id="nav-ocr-btn-portefeuille" class="nav-ocr-vmini${ocrPortefeuillePermanent ? ' perm-actif' : ''}" title="${ocrPortefeuillePermanent ? 'Rabattre en portefeuille (clic = temporaire · clic droit = permanent ACTIF sur toutes les pages)' : 'Rabattre en portefeuille sur le bord gauche (clic = temporaire · clic droit = permanent toutes pages)'}">${OCR_SVG_FOLD_LEFT}</button>
        <button type="button" id="nav-ocr-btn-minimiser" class="nav-ocr-vmini" title="${ocrBarreMinimisee ? 'Déplier la barre verticale OCR' : 'Minimiser verticalement la barre OCR'}">${ocrBarreMinimisee ? OCR_SVG_CHEVRON_DOWN : OCR_SVG_CHEVRON_UP}</button>
        <button type="button" id="nav-ocr-btn-fermer" class="nav-ocr-vmini nav-ocr-repliable" title="Fermer la barre OCR">${OCR_SVG_CLOSE}</button>
      </div>
      <div class="nav-ocr-drawer" id="nav-ocr-drawer-voix">
        <div class="nav-ocr-drawer-head">
          <span>${OCR_SVG_SPARK} Traduction OCR</span>
          <button type="button" id="nav-ocr-btn-fermer-tiroir" class="nav-ocr-vmini" title="Fermer le volet des voix">${OCR_SVG_CLOSE}</button>
        </div>
        <span id="nav-ocr-statut-vocal" class="nav-ocr-statut" style="display:none;"></span>
        <label class="nav-ocr-select-wrap" title="Voix Femme 1">${OCR_SVG_FEMME}<span>F1</span><select id="nav-ocr-sel-femme1" class="nav-ocr-barre-select"></select></label>
        <label class="nav-ocr-select-wrap" title="Voix Femme 2">${OCR_SVG_FEMME}<span>F2</span><select id="nav-ocr-sel-femme2" class="nav-ocr-barre-select"></select></label>
        <label class="nav-ocr-select-wrap" title="Voix Homme 1">${OCR_SVG_HOMME}<span>H1</span><select id="nav-ocr-sel-homme1" class="nav-ocr-barre-select"></select></label>
        <label class="nav-ocr-select-wrap" title="Voix Homme 2">${OCR_SVG_HOMME}<span>H2</span><select id="nav-ocr-sel-homme2" class="nav-ocr-barre-select"></select></label>
        <div style="border-top:1px solid rgba(255,255,255,0.12); margin:6px 0 2px; padding-top:6px; font-size:11px; font-weight:700; color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          ${OCR_SVG_ZONE}<span>Dimensions des bulles</span>
        </div>
        <label class="nav-ocr-select-wrap" title="Format et ajustement du texte dans les rectangles OCR">
          <select id="nav-ocr-sel-format" class="nav-ocr-barre-select">
            <option value="autofit">✨ Ajusté au cadre (police auto + défilement)</option>
            <option value="scroll_strict">📜 Rectangle strict + barre défilement</option>
            <option value="hauteur_libre">↔️ Hauteur libre (sans défilement)</option>
          </select>
        </label>
        <div style="border-top:1px solid rgba(255,255,255,0.12); margin:6px 0 2px; padding-top:6px; font-size:11px; font-weight:700; color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          ${OCR_SVG_FOLD_LEFT}<span>Rabat latéral portefeuille</span>
        </div>
        <label class="nav-ocr-chk-wrap" title="Si coché, la barre OCR démarre rabattue en languette (12 px) sur toutes les pages">
          <input type="checkbox" id="nav-ocr-chk-portefeuille-perm"${ocrPortefeuillePermanent ? ' checked' : ''}>
          <span>Toujours rabattu (toutes pages)</span>
        </label>
        <div class="nav-ocr-perm-hint">Clic sur « = rabat temporaire · Clic droit sur « = permanent ON/OFF</div>
      </div>
    `;
    document.documentElement.appendChild(barre);

    const languette = barre.querySelector('#nav-ocr-languette');
    const capsuleVert = barre.querySelector('#nav-ocr-vert');
    const drawerVoix = barre.querySelector('#nav-ocr-drawer-voix');
    const btnReglages = barre.querySelector('#nav-ocr-btn-reglages');
    const btnPortefeuille = barre.querySelector('#nav-ocr-btn-portefeuille');
    const chkPortefeuillePerm = barre.querySelector('#nav-ocr-chk-portefeuille-perm');
    const btnMinimiser = barre.querySelector('#nav-ocr-btn-minimiser');
    const btnFermerTiroir = barre.querySelector('#nav-ocr-btn-fermer-tiroir');

    if (capsuleVert) {
      let dragV = false, startY = 0, origTop = 0;
      capsuleVert.addEventListener('mousedown', function (ev) {
        if (ev.button !== 0 || ev.target.closest('button')) return;
        dragV = true;
        const r = barre.getBoundingClientRect();
        startY = ev.clientY;
        origTop = r.top + r.height / 2;
        ev.preventDefault();
      });
      document.addEventListener('mousemove', function (ev) {
        if (!dragV || !barre.isConnected) return;
        const nt = Math.max(120, Math.min(window.innerHeight - 120, origTop + (ev.clientY - startY)));
        barre.style.top = Math.round(nt) + 'px';
        ocrPositionMenuTop = Math.round(nt);
      });
      document.addEventListener('mouseup', function () { dragV = false; });
    }

    function basculerModePortefeuillePermanent() {
      ocrPortefeuillePermanent = !ocrPortefeuillePermanent;
      if (ocrPortefeuillePermanent) {
        ocrPortefeuilleActif = true;
        ocrPortefeuilleDepliePage = false;
      } else {
        ocrPortefeuilleActif = false;
      }
      synchroniserUiPortefeuilleOcr();
      chrome.runtime.sendMessage({ type: 'OCR_SET_VOIX_CONFIG', portefeuille_permanent: ocrPortefeuillePermanent }).catch(function () {});
      afficherToastFlashOcr(ocrPortefeuillePermanent
        ? '◀ Barre OCR : rabat portefeuille permanent activé (toutes les pages)'
        : '▶ Barre OCR : rabat permanent désactivé (dépliée par défaut)');
    }

    if (languette) {
      let dragLang = false, movedLang = false, startYLang = 0, origTopLang = 0;
      languette.addEventListener('mousedown', function (ev) {
        if (ev.button !== 0) return;
        dragLang = true;
        movedLang = false;
        const r = barre.getBoundingClientRect();
        startYLang = ev.clientY;
        origTopLang = r.top + r.height / 2;
        ev.preventDefault();
      });
      document.addEventListener('mousemove', function (ev) {
        if (!dragLang || !barre.isConnected) return;
        if (Math.abs(ev.clientY - startYLang) > 5) movedLang = true;
        if (!movedLang) return;
        const nt = Math.max(120, Math.min(window.innerHeight - 120, origTopLang + (ev.clientY - startYLang)));
        barre.style.top = Math.round(nt) + 'px';
        ocrPositionMenuTop = Math.round(nt);
      });
      document.addEventListener('mouseup', function () { dragLang = false; });
      languette.addEventListener('click', function () {
        if (movedLang) { movedLang = false; return; }
        ocrPortefeuilleActif = false;
        ocrPortefeuilleDepliePage = true;
        synchroniserUiPortefeuilleOcr();
      });
      languette.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        basculerModePortefeuillePermanent();
      });
    }

    if (btnPortefeuille) {
      btnPortefeuille.addEventListener('click', function () {
        ocrPortefeuilleActif = true;
        ocrPortefeuilleDepliePage = false;
        synchroniserUiPortefeuilleOcr();
      });
      btnPortefeuille.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        basculerModePortefeuillePermanent();
      });
    }

    if (chkPortefeuillePerm) {
      chkPortefeuillePerm.addEventListener('change', function () {
        ocrPortefeuillePermanent = Boolean(chkPortefeuillePerm.checked);
        ocrPortefeuilleActif = ocrPortefeuillePermanent;
        ocrPortefeuilleDepliePage = !ocrPortefeuillePermanent;
        synchroniserUiPortefeuilleOcr();
        chrome.runtime.sendMessage({ type: 'OCR_SET_VOIX_CONFIG', portefeuille_permanent: ocrPortefeuillePermanent }).catch(function () {});
        afficherToastFlashOcr(ocrPortefeuillePermanent
          ? '◀ Barre OCR : rabat portefeuille permanent activé (toutes les pages)'
          : '▶ Barre OCR : rabat permanent désactivé (dépliée par défaut)');
      });
    }

    if (btnMinimiser && capsuleVert) {
      btnMinimiser.addEventListener('click', function () {
        ocrBarreMinimisee = capsuleVert.classList.toggle('minimise');
        btnMinimiser.innerHTML = ocrBarreMinimisee ? OCR_SVG_CHEVRON_DOWN : OCR_SVG_CHEVRON_UP;
        btnMinimiser.title = ocrBarreMinimisee ? 'Déplier la barre verticale OCR' : 'Minimiser verticalement la barre OCR';
        if (ocrBarreMinimisee) {
          drawerVoix.classList.remove('ouvert');
          btnReglages.classList.remove('actif');
        }
      });
    }
    if (btnFermerTiroir) {
      btnFermerTiroir.addEventListener('click', function () {
        drawerVoix.classList.remove('ouvert');
        btnReglages.classList.remove('actif');
      });
    }
    btnReglages.addEventListener('click', function () {
      const ouv = drawerVoix.classList.toggle('ouvert');
      btnReglages.classList.toggle('actif', ouv);
    });

    function peuplerSelect(sel, val) {
      if (!sel) return;
      sel.innerHTML = '';
      ocrCfgVoixPartagee.voix_fr.forEach(function (nom) {
        const opt = document.createElement('option');
        opt.value = nom;
        opt.textContent = nom;
        sel.appendChild(opt);
      });
      sel.value = val;
    }

    const mappingSelects = [
      ['#nav-ocr-sel-femme1', 'voix_femme1'],
      ['#nav-ocr-sel-femme2', 'voix_femme2'],
      ['#nav-ocr-sel-homme1', 'voix_homme1'],
      ['#nav-ocr-sel-homme2', 'voix_homme2']
    ];
    mappingSelects.forEach(function (pair) {
      const sel = barre.querySelector(pair[0]);
      const cle = pair[1];
      peuplerSelect(sel, ocrCfgVoixPartagee[cle]);
      if (sel) {
        sel.addEventListener('change', function () {
          ocrCfgVoixPartagee[cle] = sel.value;
          const msg = { type: 'OCR_SET_VOIX_CONFIG' };
          msg[cle] = sel.value;
          chrome.runtime.sendMessage(msg).catch(function () {});
          if (typeof o.onVoixConfigChange === 'function') o.onVoixConfigChange();
        });
      }
    });

    const selFormat = barre.querySelector('#nav-ocr-sel-format');
    if (selFormat) {
      selFormat.value = ocrFormatBulles;
      selFormat.addEventListener('change', function () {
        ocrFormatBulles = selFormat.value;
        localStorage.setItem('nav_ocr_format_bulles', ocrFormatBulles);
      });
    }

    barre.querySelector('#nav-ocr-btn-ici').addEventListener('click', function () {
      debloquerAudioCtxOcr();
      if (ocrBulleUniqueActif) {
        traduireTouteLaPageEnBulleUnique();
      } else {
        capturerEtTraduireZone(obtenirRectTraduireIci());
      }
    });
    barre.querySelector('#nav-ocr-btn-nouveau').addEventListener('click', function () {
      demarrerSelectionImage('zone');
    });
    barre.querySelector('#nav-ocr-btn-zone-fr').addEventListener('click', function () {
      demarrerSelectionImage('zone_fr');
    });

    const btnAuto = barre.querySelector('#nav-ocr-btn-auto');
    btnAuto.addEventListener('click', function () {
      ocrAutoActif = !ocrAutoActif;
      btnAuto.classList.toggle('actif', ocrAutoActif);
      btnAuto.title = 'Auto : ' + (ocrAutoActif ? 'ON' : 'OFF') + " — retraduire automatiquement quand l'image change";
      const tagA = barre.querySelector('#nav-ocr-tag-auto');
      if (tagA) tagA.textContent = ocrAutoActif ? 'ON' : 'OFF';
      chrome.runtime.sendMessage({ type: 'OCR_SET_VOIX_CONFIG', auto_actif: ocrAutoActif }).catch(function () {});
      if (ocrAutoActif) demarrerSurveillanceAutoGlobale(Boolean(o.autoImmediat));
      else arreterSurveillanceAutoOcr();
    });

    const btnAutoLire = barre.querySelector('#nav-ocr-btn-autolire');
    btnAutoLire.addEventListener('click', function () {
      debloquerAudioCtxOcr();
      ocrAutoLireActif = !ocrAutoLireActif;
      btnAutoLire.classList.toggle('actif', ocrAutoLireActif);
      btnAutoLire.title = 'Auto-Lire : ' + (ocrAutoLireActif ? 'ON' : 'OFF') + ' — lire automatiquement les bulles traduites';
      const tagL = barre.querySelector('#nav-ocr-tag-lire');
      if (tagL) tagL.textContent = ocrAutoLireActif ? 'ON' : 'OFF';
      chrome.runtime.sendMessage({ type: 'OCR_SET_VOIX_CONFIG', auto_lire: ocrAutoLireActif }).catch(function () {});
      if (ocrAutoLireActif && typeof o.onAutoLireActive === 'function') {
        o.onAutoLireActive();
      } else if (!ocrAutoLireActif) {
        arreterAudioOcr();
      }
    });

    const btnBulleUnique = barre.querySelector('#nav-ocr-btn-bulle-unique');
    btnBulleUnique.addEventListener('click', function () {
      debloquerAudioCtxOcr();
      ocrBulleUniqueActif = !ocrBulleUniqueActif;
      localStorage.setItem('nav_ocr_bulle_unique', ocrBulleUniqueActif ? '1' : '0');
      btnBulleUnique.classList.toggle('actif', ocrBulleUniqueActif);
      btnBulleUnique.title = 'Bulle unique (toute la page) : ' + (ocrBulleUniqueActif ? 'ON' : 'OFF') + ' — traduire toute la page dans une seule bulle avec choix de voix';
      const tagU = barre.querySelector('#nav-ocr-tag-bulle-unique');
      if (tagU) tagU.textContent = ocrBulleUniqueActif ? 'ON' : 'OFF';
      const btnIci = barre.querySelector('#nav-ocr-btn-ici');
      if (btnIci) btnIci.title = ocrBulleUniqueActif ? 'Traduire toute la page dans une seule bulle' : 'Traduire l\'image affichée ici';
      chrome.runtime.sendMessage({ type: 'OCR_SET_VOIX_CONFIG', bulle_unique: ocrBulleUniqueActif }).catch(function () {});

      if (ocrBulleUniqueActif) {
        traduireTouteLaPageEnBulleUnique();
      } else {
        const pan = document.getElementById('nav-ocr-bulle-unique');
        if (pan) pan.remove();
        ocrBuAnnule = true;
      }
    });

    if (avecBasculer) {
      const btnBasc = barre.querySelector('#nav-ocr-btn-basculer');
      if (btnBasc && typeof o.onBasculer === 'function') {
        btnBasc.addEventListener('click', function () { o.onBasculer(btnBasc); });
      }
    }
    barre.querySelector('#nav-ocr-btn-effacer').addEventListener('click', function () {
      effacerCalquesOcrSeulement();
    });
    if (avecCopier) {
      const btnCop = barre.querySelector('#nav-ocr-btn-copier');
      if (btnCop && typeof o.onCopier === 'function') {
        btnCop.addEventListener('click', function () { o.onCopier(btnCop); });
      }
    }
    barre.querySelector('#nav-ocr-btn-fermer').addEventListener('click', function () {
      fermerOverlayOcr(false);
    });

    return barre;
  }

  function trouverGouttiereHorizontale(ctx, sw, sh, yMin, yMax) {
    const debut = Math.max(1, Math.min(sh - 2, Math.floor(yMin)));
    const fin = Math.max(debut, Math.min(sh - 2, Math.floor(yMax)));
    let meilleurY = Math.round((debut + fin) * 0.5);
    let minVar = Infinity;
    const stepX = Math.max(4, Math.floor(sw / 36));
    for (let y = debut; y <= fin; y += 6) {
      let sr = 0, sg = 0, sb = 0, n = 0;
      const ech = [];
      for (let x = 0; x < sw; x += stepX) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        sr += d[0]; sg += d[1]; sb += d[2];
        ech.push([d[0], d[1], d[2]]);
        n++;
      }
      if (!n) continue;
      const mr = sr / n, mg = sg / n, mb = sb / n;
      let v = 0;
      for (let i = 0; i < ech.length; i++) {
        const p = ech[i];
        v += Math.abs(p[0] - mr) + Math.abs(p[1] - mg) + Math.abs(p[2] - mb);
      }
      if (v < minVar) {
        minVar = v;
        meilleurY = y;
      }
    }
    return meilleurY;
  }

  // Découpe/OCR d'une image déjà chargée sur un canvas hors écran (mode Bulle unique multi-images)
  async function extraireBlocsCanvasOcr(canvasSrc) {
    const blocsOut = [];
    const ctxSrc = canvasSrc.getContext('2d', { willReadFrequently: true });
    const sw = canvasSrc.width;
    const sh = canvasSrc.height;
    if (sw < 60 || sh < 40) return blocsOut;

    const MAX_SLICE_H = 3600;
    const tranches = [];
    if (sh <= MAX_SLICE_H) {
      tranches.push({ sy: 0, sh: sh });
    } else {
      let y = 0;
      while (y < sh) {
        if (sh - y <= MAX_SLICE_H) {
          tranches.push({ sy: y, sh: sh - y });
          break;
        }
        const yCoupe = trouverGouttiereHorizontale(ctxSrc, sw, sh, y + MAX_SLICE_H - 360, y + MAX_SLICE_H);
        const h = Math.max(400, yCoupe - y);
        tranches.push({ sy: y, sh: h });
        y += h;
      }
    }

    for (let tIdx = 0; tIdx < tranches.length; tIdx++) {
      if (ocrBuAnnule) break;
      const tr = tranches[tIdx];
      let dataUrl = '';
      if (tranches.length === 1) {
        dataUrl = (sw * tr.sh > 400000) ? canvasSrc.toDataURL('image/jpeg', 0.90) : canvasSrc.toDataURL('image/png');
      } else {
        const sub = document.createElement('canvas');
        sub.width = sw;
        sub.height = tr.sh;
        sub.getContext('2d', { willReadFrequently: true }).drawImage(canvasSrc, 0, tr.sy, sw, tr.sh, 0, 0, sw, tr.sh);
        dataUrl = (sw * tr.sh > 400000) ? sub.toDataURL('image/jpeg', 0.90) : sub.toDataURL('image/png');
      }

      const rep = await chrome.runtime.sendMessage({
        type: 'OCR_TRADUIRE_IMAGE',
        image_data_url: dataUrl,
        langue_cible: 'fr',
        sans_traduction: false,
        langue_ocr: ''
      });
      if (!rep || !rep.ok || !Array.isArray(rep.blocs) || !rep.blocs.length) continue;

      const echX = sw / Math.max(1, rep.w || sw);
      const echY = tr.sh / Math.max(1, rep.h || tr.sh);
      rep.blocs.forEach(function (b) {
        const trad = String(b.traduction || b.texte || '').trim();
        const orig = String(b.texte || '').trim();
        if (!trad) return;
        const styleCol = styleCouleurDepuisBloc(b, ctxSrc, b.x * echX, tr.sy + b.y * echY, b.w * echX, b.h * echY, sw, sh);
        blocsOut.push({
          orig: orig,
          trad: trad,
          couleur: styleCol,
          bg_rgb: b.bg_rgb || [styleCol.r, styleCol.g, styleCol.b]
        });
      });
    }
    return blocsOut;
  }

  function chargerDataUrlDansCanvas(dataUrl) {
    return new Promise(function (resolve, reject) {
      const im = new Image();
      im.onload = function () {
        const w = im.naturalWidth || im.width;
        const h = im.naturalHeight || im.height;
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        cv.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0);
        resolve(cv);
      };
      im.onerror = reject;
      im.src = dataUrl;
    });
  }

  function afficherPanneauBulleUnique(items) {
    const ancPan = document.getElementById('nav-ocr-bulle-unique');
    if (ancPan) ancPan.remove();

    const panneau = document.createElement('div');
    panneau.id = 'nav-ocr-bulle-unique';

    const entete = document.createElement('div');
    entete.className = 'nav-ocr-bu-head';
    entete.title = 'Glisser pour déplacer le panneau Bulle unique';
    entete.innerHTML = `
      <div class="nav-ocr-bu-titre">${OCR_SVG_BULLE_UNIQUE}<span>Toute la page — Bulle unique</span><span class="nav-ocr-bu-badge" id="nav-ocr-bu-count">${items.length} bulle(s)</span></div>
      <div class="nav-ocr-bu-head-btns">
        <button type="button" id="nav-ocr-bu-lire-tout" class="nav-ocr-bu-hbtn rouge" title="Lire toutes les bulles cochées avec la voix de chaque bulle (compatible Lire la page)">${OCR_SVG_PLAY}<span>Lire tout</span></button>
        <button type="button" id="nav-ocr-bu-copier" class="nav-ocr-bu-hbtn" title="Copier toutes les bulles traduites">${OCR_SVG_COPY}</button>
        <button type="button" id="nav-ocr-bu-replier" class="nav-ocr-vmini" title="Replier / Déplier">${OCR_SVG_CHEVRON_UP}</button>
        <button type="button" id="nav-ocr-bu-fermer" class="nav-ocr-vmini" title="Fermer ce panneau">${OCR_SVG_CLOSE}</button>
      </div>
    `;

    const toolbar = document.createElement('div');
    toolbar.className = 'nav-ocr-bu-toolbar';
    toolbar.innerHTML = `
      <label class="nav-ocr-bu-tout-lbl"><input type="checkbox" id="nav-ocr-bu-tout-chk" checked> Tout cocher</label>
      <span>Cochez une voix par bulle · compatible « Lire la page »</span>
    `;

    const liste = document.createElement('div');
    liste.className = 'nav-ocr-bu-liste';

    const majItemCallbacks = [];
    const listeBtnPlay = [];

    items.forEach(function (it, idx) {
      const slotInit = OCR_SLOTS.includes(it.slot) ? it.slot : ocrCfgVoixPartagee.slot_defaut;
      const voixInit = (it.voix && ocrCfgVoixPartagee.voix_fr.includes(it.voix)) ? it.voix : obtenirVoixPourSlot(slotInit);
      const metaInit = OCR_SLOT_META[slotInit] || OCR_SLOT_META.femme1;

      const card = document.createElement('div');
      card.className = 'nav-ocr-bu-item';
      card.dataset.buIndex = String(idx);
      card.dataset.orig = it.orig || '';
      card.dataset.trad = it.trad || '';
      card.dataset.slot = slotInit;
      card.dataset.voix = voixInit;
      card.dataset.voixManuelle = it.voixManuelle === '1' ? '1' : '0';
      card.dataset.inclus = '1';
      card.style.borderLeftColor = metaInit.bord;

      const itemHead = document.createElement('div');
      itemHead.className = 'nav-ocr-bu-item-head';

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'nav-ocr-bu-check';
      chk.checked = true;
      chk.title = 'Inclure cette bulle dans « Lire la page entière »';
      chk.addEventListener('change', function () {
        card.dataset.inclus = chk.checked ? '1' : '0';
        card.classList.toggle('inactif', !chk.checked);
      });

      const badgeNum = document.createElement('span');
      badgeNum.className = 'nav-ocr-bu-num';
      badgeNum.textContent = '#' + (idx + 1);

      let pastilleCouleur = null;
      const colBulle = it.couleur || (Array.isArray(it.bg_rgb) && it.bg_rgb.length >= 3 ? styleCouleurDepuisRgb(it.bg_rgb[0], it.bg_rgb[1], it.bg_rgb[2]) : null);
      if (colBulle) {
        pastilleCouleur = document.createElement('span');
        pastilleCouleur.className = 'nav-ocr-bu-swatch';
        pastilleCouleur.style.background = `rgb(${colBulle.r}, ${colBulle.g}, ${colBulle.b})`;
        pastilleCouleur.title = `Couleur détectée de la bulle : rgb(${colBulle.r}, ${colBulle.g}, ${colBulle.b})`;
      }

      const slotsWrap = document.createElement('div');
      slotsWrap.className = 'nav-ocr-bu-slots';
      const slotBtns = {};

      const selVoix = document.createElement('select');
      selVoix.className = 'nav-ocr-bu-select';
      selVoix.title = 'Choisir une voix spécifique pour cette bulle';
      ocrCfgVoixPartagee.voix_fr.forEach(function (nomV) {
        const opt = document.createElement('option');
        opt.value = nomV;
        opt.textContent = nomV;
        selVoix.appendChild(opt);
      });
      selVoix.value = voixInit;

      const btnHp = document.createElement('button');
      btnHp.type = 'button';
      btnHp.className = 'nav-ocr-btn-mini nav-ocr-btn-hp';
      btnHp.innerHTML = OCR_SVG_HP;
      btnHp.title = 'Écouter cette bulle avec ' + voixInit;

      function rafraichirCarte(forcerDepuisSlot) {
        const sl = OCR_SLOTS.includes(card.dataset.slot) ? card.dataset.slot : 'femme1';
        const m = OCR_SLOT_META[sl] || OCR_SLOT_META.femme1;
        if (forcerDepuisSlot || card.dataset.voixManuelle !== '1') {
          const vSlot = obtenirVoixPourSlot(sl);
          card.dataset.voix = vSlot;
          if (selVoix.value !== vSlot && ocrCfgVoixPartagee.voix_fr.includes(vSlot)) {
            selVoix.value = vSlot;
          }
        }
        const vAct = card.dataset.voix || obtenirVoixPourSlot(sl);
        card.style.borderLeftColor = m.bord;
        OCR_SLOTS.forEach(function (sKey) {
          if (slotBtns[sKey]) {
            slotBtns[sKey].classList.toggle('actif', sKey === sl && card.dataset.voix === obtenirVoixPourSlot(sKey));
          }
        });
        btnHp.title = 'Écouter la bulle #' + (idx + 1) + ' avec ' + vAct;
      }

      OCR_SLOTS.forEach(function (sKey) {
        const meta = OCR_SLOT_META[sKey];
        const sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'nav-ocr-bu-slot-btn';
        sb.innerHTML = (sKey.startsWith('femme') ? '♀' : '♂') + meta.num;
        sb.title = meta.label + ' : ' + obtenirVoixPourSlot(sKey);
        sb.addEventListener('click', function (ev) {
          ev.stopPropagation();
          card.dataset.slot = sKey;
          card.dataset.voixManuelle = '0';
          rafraichirCarte(true);
        });
        slotBtns[sKey] = sb;
        slotsWrap.appendChild(sb);
      });

      selVoix.addEventListener('change', function () {
        card.dataset.voix = selVoix.value;
        card.dataset.voixManuelle = '1';
        rafraichirCarte(false);
      });

      btnHp.addEventListener('mousedown', function (ev) {
        ev.preventDefault();
        debloquerAudioCtxOcr();
      });
      btnHp.addEventListener('click', async function (ev) {
        ev.stopPropagation();
        if (ocrBtnHpActif === btnHp) {
          arreterAudioOcr();
          afficherStatutVocalOcr('');
          return;
        }
        arreterAudioOcr();
        const reqId = ocrRequeteId;
        card.classList.add('nm-ocr-en-lecture');
        await lireUneBullePromesse(card, btnHp, reqId);
        card.classList.remove('nm-ocr-en-lecture');
      });

      rafraichirCarte(false);
      majItemCallbacks.push(function () {
        OCR_SLOTS.forEach(function (sKey) {
          if (slotBtns[sKey]) slotBtns[sKey].title = OCR_SLOT_META[sKey].label + ' : ' + obtenirVoixPourSlot(sKey);
        });
        rafraichirCarte(false);
      });
      listeBtnPlay.push({ boite: card, btnHp: btnHp });

      itemHead.appendChild(chk);
      itemHead.appendChild(badgeNum);
      if (pastilleCouleur) itemHead.appendChild(pastilleCouleur);
      itemHead.appendChild(slotsWrap);
      itemHead.appendChild(selVoix);
      itemHead.appendChild(btnHp);

      const corpsTxt = document.createElement('div');
      corpsTxt.className = 'nav-ocr-bu-texte';
      corpsTxt.textContent = it.trad || '';

      card.appendChild(itemHead);
      card.appendChild(corpsTxt);
      if (it.orig && it.orig.trim() && it.orig.trim() !== (it.trad || '').trim()) {
        const origDiv = document.createElement('div');
        origDiv.className = 'nav-ocr-bu-orig';
        origDiv.textContent = it.orig;
        card.appendChild(origDiv);
      }
      liste.appendChild(card);
    });

    panneau.appendChild(entete);
    panneau.appendChild(toolbar);
    panneau.appendChild(liste);
    document.documentElement.appendChild(panneau);

    // Drag libre de la fenêtre Bulle unique
    let dragBu = false, sX = 0, sY = 0, oL = 0, oT = 0;
    entete.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0 || ev.target.closest('button')) return;
      dragBu = true;
      const r = panneau.getBoundingClientRect();
      panneau.style.right = 'auto';
      panneau.style.left = Math.round(r.left) + 'px';
      panneau.style.top = Math.round(r.top) + 'px';
      sX = ev.clientX; sY = ev.clientY;
      oL = r.left; oT = r.top;
      ev.preventDefault();
    });
    document.addEventListener('mousemove', function (ev) {
      if (!dragBu || !panneau.isConnected) return;
      const nl = Math.max(8, Math.min(window.innerWidth - panneau.offsetWidth - 8, oL + (ev.clientX - sX)));
      const nt = Math.max(8, Math.min(window.innerHeight - 60, oT + (ev.clientY - sY)));
      panneau.style.left = Math.round(nl) + 'px';
      panneau.style.top = Math.round(nt) + 'px';
    });
    document.addEventListener('mouseup', function () { dragBu = false; });

    const chkTout = toolbar.querySelector('#nav-ocr-bu-tout-chk');
    chkTout.addEventListener('change', function () {
      const etat = chkTout.checked;
      liste.querySelectorAll('.nav-ocr-bu-item').forEach(function (card) {
        card.dataset.inclus = etat ? '1' : '0';
        card.classList.toggle('inactif', !etat);
        const c = card.querySelector('.nav-ocr-bu-check');
        if (c) c.checked = etat;
      });
    });

    const btnReplier = entete.querySelector('#nav-ocr-bu-replier');
    btnReplier.addEventListener('click', function () {
      const rep = panneau.classList.toggle('replie');
      btnReplier.innerHTML = rep ? OCR_SVG_CHEVRON_DOWN : OCR_SVG_CHEVRON_UP;
    });
    entete.querySelector('#nav-ocr-bu-fermer').addEventListener('click', function () {
      arreterAudioOcr();
      panneau.remove();
    });

    const btnCopier = entete.querySelector('#nav-ocr-bu-copier');
    btnCopier.addEventListener('click', async function () {
      const lignes = [];
      liste.querySelectorAll('.nav-ocr-bu-item').forEach(function (card) {
        if (card.dataset.inclus === '0') return;
        const t = (card.dataset.trad || '').trim();
        if (t) lignes.push(t);
      });
      try {
        await navigator.clipboard.writeText(lignes.join('\n\n'));
        btnCopier.textContent = '✓ Copié';
        setTimeout(function () { if (btnCopier.isConnected) btnCopier.innerHTML = OCR_SVG_COPY; }, 1300);
      } catch (_) {}
    });

    const btnLireTout = entete.querySelector('#nav-ocr-bu-lire-tout');
    btnLireTout.addEventListener('click', function () {
      debloquerAudioCtxOcr();
      let ack = false;
      const onAck = function (ev) {
        if (ev.source === window && ev.data && ev.data.source === 'nm-barre-verticale' && ev.data.type === 'NM_OCR_PAGE_ACK') {
          ack = true;
          window.removeEventListener('message', onAck);
        }
      };
      window.addEventListener('message', onAck);
      try {
        window.postMessage({ source: 'nm-traducteur', type: 'NM_OCR_LIRE_PAGE_BULLES' }, '*');
      } catch (_) {}
      setTimeout(function () {
        window.removeEventListener('message', onAck);
        if (!ack) {
          const actifs = listeBtnPlay.filter(function (p) { return p.boite.dataset.inclus !== '0'; });
          if (actifs.length) lancerSequenceBulles(actifs, true);
        }
      }, 450);
    });

    monterBarreOcrGauche({
      sansTraduction: false,
      avecBasculer: false,
      avecCopier: true,
      autoImmediat: false,
      onVoixConfigChange: function () {
        majItemCallbacks.forEach(function (fn) { fn(); });
      },
      onCopier: async function (btn) {
        const lignes = [];
        liste.querySelectorAll('.nav-ocr-bu-item').forEach(function (card) {
          if (card.dataset.inclus !== '0' && card.dataset.trad) lignes.push(card.dataset.trad);
        });
        try {
          await navigator.clipboard.writeText(lignes.join('\n\n'));
          btn.classList.add('actif');
          setTimeout(function () { btn.classList.remove('actif'); }, 1200);
        } catch (_) {}
      }
    });

    if (ocrAutoLireActif) {
      btnLireTout.click();
    }
  }

  async function traduireTouteLaPageEnBulleUnique() {
    if (ocrBuScanEnCours || ocrTraductionEnCours) return;
    ocrBuScanEnCours = true;
    ocrBuAnnule = false;
    assurerStylesOcr();
    await chargerCfgVoixOcr();
    arreterAudioOcr();
    document.querySelectorAll('#nav-ocr-calques, #nav-ocr-panneau-fr, #nav-ocr-bulle-unique, #nav-ocr-bu-prog, .nav-ocr-bloc-trad, .nav-ocr-actions-ext').forEach(function (el) {
      el.remove();
    });

    const prog = document.createElement('div');
    prog.id = 'nav-ocr-bu-prog';
    prog.innerHTML = `${OCR_SVG_WAIT}<span id="nav-ocr-bu-prog-txt">Analyse de toute la page pour Bulle unique…</span><button type="button" id="nav-ocr-bu-prog-stop">Annuler</button>`;
    document.documentElement.appendChild(prog);
    const progTxt = prog.querySelector('#nav-ocr-bu-prog-txt');
    prog.querySelector('#nav-ocr-bu-prog-stop').addEventListener('click', function () {
      ocrBuAnnule = true;
      prog.remove();
    });

    const scrollOrigY = window.scrollY;
    let aScrolle = false;
    try {
      // 1. Repérer toutes les grandes images/canvas sur l'ensemble de la page (BD, webtoon, articles illustrés)
      const candidats = [];
      document.querySelectorAll('img').forEach(function (im) {
        if (!im.complete) return;
        const nw = im.naturalWidth || 0;
        const nh = im.naturalHeight || 0;
        const r = im.getBoundingClientRect();
        if (nw >= 220 && nh >= 160 && r.width >= 180 && r.height >= 140) {
          candidats.push({ kind: 'img', el: im, topAbs: r.top + window.scrollY, leftAbs: r.left + window.scrollX });
        }
      });
      document.querySelectorAll('canvas').forEach(function (cv) {
        const r = cv.getBoundingClientRect();
        if (cv.width >= 260 && cv.height >= 200 && r.width >= 200 && r.height >= 160) {
          candidats.push({ kind: 'canvas', el: cv, topAbs: r.top + window.scrollY, leftAbs: r.left + window.scrollX });
        }
      });
      candidats.sort(function (a, b) {
        if (Math.abs(a.topAbs - b.topAbs) > 20) return a.topAbs - b.topAbs;
        return a.leftAbs - b.leftAbs;
      });
      const listeImgs = candidats.slice(0, 40);

      const tousBlocs = [];
      const dejaVusBord = new Set();

      for (let i = 0; i < listeImgs.length; i++) {
        if (ocrBuAnnule) break;
        if (progTxt) progTxt.textContent = 'Bulle unique : analyse image ' + (i + 1) + ' / ' + listeImgs.length + '…';
        const c = listeImgs[i];
        let blocsImg = [];

        if (c.kind === 'canvas') {
          try {
            blocsImg = await extraireBlocsCanvasOcr(c.el);
          } catch (_) {}
        } else {
          const srcUrl = c.el.currentSrc || c.el.src || '';
          let chargeViaBg = false;
          if (srcUrl) {
            try {
              const repFetch = await chrome.runtime.sendMessage({ type: 'OCR_FETCH_IMAGE_DATAURL', url: srcUrl });
              if (repFetch && repFetch.ok && repFetch.dataUrl) {
                const cv = await chargerDataUrlDansCanvas(repFetch.dataUrl);
                blocsImg = await extraireBlocsCanvasOcr(cv);
                chargeViaBg = true;
              }
            } catch (_) {}
          }
          // Repli par scroll + capture visible si fetch direct impossible
          if (!chargeViaBg && !ocrBuAnnule) {
            try {
              aScrolle = true;
              c.el.scrollIntoView({ behavior: 'instant', block: 'center' });
              await new Promise(function (r) { setTimeout(r, 170); });
              const rVis = c.el.getBoundingClientRect();
              const vL = Math.max(0, rVis.left);
              const vT = Math.max(0, rVis.top);
              const vR = Math.min(window.innerWidth, rVis.right);
              const vB = Math.min(window.innerHeight, rVis.bottom);
              if (vR - vL >= 120 && vB - vT >= 100) {
                const cap = await chrome.runtime.sendMessage({ type: 'CAPTURER_ONGLET_VISIBLE' });
                if (cap && cap.ok && cap.dataUrl) {
                  const fullCv = await chargerDataUrlDansCanvas(cap.dataUrl);
                  const rx = fullCv.width / Math.max(1, window.innerWidth);
                  const ry = fullCv.height / Math.max(1, window.innerHeight);
                  const subCv = document.createElement('canvas');
                  subCv.width = Math.max(10, Math.round((vR - vL) * rx));
                  subCv.height = Math.max(10, Math.round((vB - vT) * ry));
                  subCv.getContext('2d', { willReadFrequently: true }).drawImage(
                    fullCv,
                    Math.round(vL * rx), Math.round(vT * ry), subCv.width, subCv.height,
                    0, 0, subCv.width, subCv.height
                  );
                  blocsImg = await extraireBlocsCanvasOcr(subCv);
                }
              }
            } catch (_) {}
          }
        }

        blocsImg.forEach(function (b) {
          const cleDedup = b.trad.toLowerCase().replace(/\s+/g, ' ').trim();
          if (!cleDedup) return;
          if (tousBlocs.length && dejaVusBord.has(cleDedup)) return;
          dejaVusBord.add(cleDedup);
          tousBlocs.push(b);
        });
      }

      if (aScrolle) {
        window.scrollTo(0, scrollOrigY);
      }

      // 2. Repli texte HTML si aucun bloc image trouvé (ex. article textuel)
      if (!tousBlocs.length && !ocrBuAnnule) {
        if (progTxt) progTxt.textContent = 'Bulle unique : traduction des paragraphes de la page…';
        const racine = document.querySelector('article, main, [role="main"], #content') || document.body;
        const textesBruts = [];
        const vusTxt = new Set();
        if (racine) {
          racine.querySelectorAll('h1, h2, h3, p, blockquote, li').forEach(function (el) {
            if (el.closest('#nav-ocr-barre, #nav-ocr-bulle-unique, #nm-xai-voice-host, nav, header, footer, button, script, style')) return;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
            if (t.length < 18 || vusTxt.has(t)) return;
            vusTxt.add(t);
            textesBruts.push(t);
          });
        }
        const selection = textesBruts.slice(0, 60);
        if (selection.length) {
          const repLot = await chrome.runtime.sendMessage({ type: 'TRADUIRE_LOT', textes: selection, cible: 'fr' });
          const trads = (repLot && repLot.ok && Array.isArray(repLot.traductions)) ? repLot.traductions : selection;
          selection.forEach(function (orig, idx) {
            const tr = String(trads[idx] || orig).trim();
            const sl = idx % 2 === 0 ? ocrCfgVoixPartagee.slot_defaut : 'homme1';
            tousBlocs.push({
              orig: orig,
              trad: tr,
              slot: sl,
              voix: obtenirVoixPourSlot(sl)
            });
          });
        }
      }

      prog.remove();
      if (ocrBuAnnule) return;

      if (!tousBlocs.length) {
        const t = afficherToastOcr('Aucun texte ou bulle détecté sur cette page.');
        setTimeout(function () { t.remove(); }, 3000);
        monterBarreOcrGauche({ sansTraduction: false, avecBasculer: false, avecCopier: false, autoImmediat: true });
        return;
      }

      // Clustering couleur GLOBAL sur l'ensemble des bulles de toute la page (cohérence multi-planches garantie)
      const stylesGlobaux = tousBlocs.map(function (b) {
        if (b.couleur) return b.couleur;
        if (Array.isArray(b.bg_rgb) && b.bg_rgb.length >= 3) return styleCouleurDepuisRgb(b.bg_rgb[0], b.bg_rgb[1], b.bg_rgb[2]);
        return styleCouleurDepuisRgb(255, 255, 255);
      });
      const assignationsGlobales = attribuerVoixEtSlotsParCouleur(stylesGlobaux);
      tousBlocs.forEach(function (b, idxB) {
        const ass = assignationsGlobales[idxB];
        if (ass) {
          b.slot = ass.slot;
          b.voix = ass.voix;
          b.voixManuelle = ass.voixManuelle;
        }
      });

      afficherPanneauBulleUnique(tousBlocs);
    } finally {
      if (prog && prog.parentNode) prog.remove();
      ocrBuScanEnCours = false;
    }
  }

  async function capturerEtTraduireZone(rectCss, options) {
    if (ocrTraductionEnCours) return;
    const sansTraduction = Boolean(options && options.sansTraduction);
    ocrTraductionEnCours = true;
    ocrDernierRect = rectCss;
    fermerOverlayOcr(true);
    try {
      await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });

      const cap = await chrome.runtime.sendMessage({ type: 'CAPTURER_ONGLET_VISIBLE' });
      if (!cap || !cap.ok || !cap.dataUrl) {
        const t = afficherToastOcr('Impossible de capturer l’écran sur cette page.');
        setTimeout(function () { t.remove(); }, 3000);
        return;
      }

      const barreAttente = afficherToastOcr(sansTraduction ? '✨ Capture OCR Gemini du texte français…' : '✨ Analyse OCR Gemini & traduction en français…');

      const img = new Image();
      img.src = cap.dataUrl;
      await new Promise(function (res, rej) { img.onload = res; img.onerror = rej; });

      const ratioX = img.naturalWidth / Math.max(1, window.innerWidth);
      const ratioY = img.naturalHeight / Math.max(1, window.innerHeight);

      const sx = Math.max(0, Math.round(rectCss.left * ratioX));
      const sy = Math.max(0, Math.round(rectCss.top * ratioY));
      const sw = Math.min(img.naturalWidth - sx, Math.max(10, Math.round(rectCss.width * ratioX)));
      const sh = Math.min(img.naturalHeight - sy, Math.max(10, Math.round(rectCss.height * ratioY)));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const cropDataUrl = (sw * sh > 400000) ? canvas.toDataURL('image/jpeg', 0.90) : canvas.toDataURL('image/png');

      const rep = await chrome.runtime.sendMessage({
        type: 'OCR_TRADUIRE_IMAGE',
        image_data_url: cropDataUrl,
        langue_cible: 'fr',
        sans_traduction: sansTraduction,
        langue_ocr: sansTraduction ? 'fr' : ''
      });
      barreAttente.remove();

      if (!rep || !rep.ok) {
        const t = afficherToastOcr('⚠️ ' + ((rep && rep.erreur) || 'Erreur OCR'));
        setTimeout(function () { t.remove(); }, 3500);
        return;
      }

      const blocs = Array.isArray(rep.blocs) ? rep.blocs : [];
      if (!blocs.length) {
        const t = afficherToastOcr('Aucun texte détecté dans cette zone.');
        setTimeout(function () { t.remove(); }, 2800);
        return;
      }

      assurerStylesOcr();
      await chargerCfgVoixOcr();

      // Si le mode Bulle unique est ON (et pas OCR FR seul), afficher dans une seule bulle unifiée !
      if (!sansTraduction && ocrBulleUniqueActif) {
        const stylesUniq = blocs.map(function (b) {
          return styleCouleurDepuisBloc(b, ctx, b.x, b.y, b.w, b.h, sw, sh);
        });
        const assignUniq = attribuerVoixEtSlotsParCouleur(stylesUniq);
        const itemsUniq = blocs.map(function (b, idxB) {
          const ass = assignUniq[idxB] || { slot: ocrCfgVoixPartagee.slot_defaut, voix: obtenirVoixPourSlot(ocrCfgVoixPartagee.slot_defaut), voixManuelle: '0' };
          return {
            orig: b.texte || '',
            trad: b.traduction || b.texte || '',
            slot: ass.slot,
            voix: ass.voix,
            voixManuelle: ass.voixManuelle,
            couleur: stylesUniq[idxB],
            bg_rgb: b.bg_rgb || [stylesUniq[idxB].r, stylesUniq[idxB].g, stylesUniq[idxB].b]
          };
        });
        afficherPanneauBulleUnique(itemsUniq);
        return;
      }

      // Calques visuels posés exactement par-dessus les zones de texte (actions HP/sexe STRICTEMENT à l'extérieur)
      const calques = document.createElement('div');
      calques.id = 'nav-ocr-calques';
      calques.style.cssText = 'position:fixed; inset:0; z-index:2147483646; pointer-events:none;';

      const cadreZone = document.createElement('div');
      cadreZone.style.cssText = `position:fixed; left:${rectCss.left}px; top:${rectCss.top}px; width:${rectCss.width}px; height:${rectCss.height}px; border:2px solid ${sansTraduction ? 'rgba(255, 255, 255, 0.72)' : 'rgba(132, 204, 22, 0.75)'}; border-radius:8px; pointer-events:none; box-sizing:border-box;`;
      calques.appendChild(cadreZone);
      document.documentElement.appendChild(calques);

      const echelleX = rectCss.width / Math.max(1, rep.w || sw);
      const echelleY = rectCss.height / Math.max(1, rep.h || sh);
      const majTooltipsBulles = [];
      const bullesCrees = [];
      const pairesActions = [];

      const stylesCouleurs = blocs.map(function (b) {
        return styleCouleurDepuisBloc(b, ctx, b.x, b.y, b.w, b.h, sw, sh);
      });
      const assignationsCouleurs = attribuerVoixEtSlotsParCouleur(stylesCouleurs);

      async function lireBulleOcr(boite, btnHp) {
        debloquerAudioCtxOcr();
        if (ocrBtnHpActif === btnHp) {
          arreterAudioOcr();
          afficherStatutVocalOcr('');
          return;
        }
        if (ocrAutoLireActif && bullesCrees.length > 1) {
          const idxDepart = bullesCrees.findIndex(function (x) { return x.boite === boite; });
          if (idxDepart >= 0) {
            const suite = bullesCrees.slice(idxDepart).filter(function (x, k) {
              if (k === 0) return true;
              const txt = (x.boite.dataset.trad || '').replace(/[^a-zA-ZÀ-ÿ0-9]/g, '');
              return txt.length >= 3;
            });
            lancerSequenceBulles(suite);
            return;
          }
        }
        arreterAudioOcr();
        const reqId = ocrRequeteId;
        boite.classList.add('nm-ocr-en-lecture');
        await lireUneBullePromesse(boite, btnHp, reqId);
        boite.classList.remove('nm-ocr-en-lecture');
      }

      blocs.forEach(function (b, idxBloc) {
        const bx = rectCss.left + b.x * echelleX;
        const by = rectCss.top + b.y * echelleY;
        const bw = Math.max(32, b.w * echelleX);
        const bh = Math.max(18, b.h * echelleY);

        const styleCouleur = stylesCouleurs[idxBloc];
        const padH = Math.max(4, Math.round(bh * 0.08));
        const padW = Math.max(6, Math.round(bw * 0.02));

        const assInit = assignationsCouleurs[idxBloc] || { slot: ocrCfgVoixPartagee.slot_defaut, voix: obtenirVoixPourSlot(ocrCfgVoixPartagee.slot_defaut), voixManuelle: '0' };
        const slotInit = assInit.slot;
        const boite = document.createElement('div');
        boite.className = 'nav-ocr-bloc-trad';
        boite.dataset.orig = b.texte || '';
        boite.dataset.trad = sansTraduction ? (b.texte || '') : (b.traduction || b.texte || '');
        boite.dataset.slot = slotInit;
        boite.dataset.voix = assInit.voix || obtenirVoixPourSlot(slotInit);
        boite.dataset.voixManuelle = assInit.voixManuelle || '0';
        boite.title = sansTraduction ? 'Texte français capturé (OCR sans traduction)' : ('Original : ' + (b.texte || ''));

        const largeurMin = Math.max(96, Math.round(bw + padW * 2));
        const largeurCible = Math.min(window.innerWidth - bx - 8, largeurMin);
        const largeurMax = Math.min(window.innerWidth - bx - 8, Math.max(largeurCible, Math.round(bw * 1.12 + padW * 2)));

        const hauteurBase = Math.max(30, Math.round(bh + padH * 2));
        let hauteurMax = hauteurBase;
        if (ocrFormatBulles === 'hauteur_libre') {
          hauteurMax = Math.max(hauteurBase, window.innerHeight - by - 20);
        } else if (ocrFormatBulles === 'autofit') {
          hauteurMax = Math.max(hauteurBase, Math.round(bh * 1.35 + padH * 2));
        } else {
          hauteurMax = hauteurBase;
        }

        const nbL = Math.max(1, b.nb_lignes || 1);
        const hLigneCss = (b.h_ligne || (b.h / nbL)) * echelleY;
        let taillePolice = Math.max(11, Math.min(30, Math.round(hLigneCss * 0.78)));

        const tradTexte = boite.dataset.trad || '';
        const tradLen = tradTexte.length;
        const surfaceUtile = Math.max(700, bw * (ocrFormatBulles === 'scroll_strict' ? bh : hauteurMax));
        const tailleTheorique = Math.sqrt(surfaceUtile / Math.max(1, tradLen * 0.67));
        if (tailleTheorique < taillePolice) {
          taillePolice = Math.max(10.5, Math.round(tailleTheorique));
        }

        const metaInit = OCR_SLOT_META[slotInit] || OCR_SLOT_META.femme1;

        boite.style.cssText = [
          'position:fixed',
          `left:${Math.round(bx - padW)}px`,
          `top:${Math.round(by - padH)}px`,
          `width:${largeurCible}px`,
          `max-width:${largeurMax}px`,
          `min-height:${hauteurBase}px`,
          `max-height:${hauteurMax}px`,
          `background:${styleCouleur.bg}`,
          `color:${styleCouleur.fg}`,
          `border:1.5px solid ${metaInit.bord}`,
          'border-radius:10px',
          'padding:5px 8px',
          'box-sizing:border-box',
          'display:block',
          'text-align:left',
          `font:700 ${taillePolice}px/1.22 "Segoe UI",system-ui,sans-serif`,
          'box-shadow:0 4px 16px rgba(0,0,0,0.52)',
          'pointer-events:auto',
          'user-select:text',
          'overflow-wrap:break-word',
          'word-break:break-word',
          'overflow-y:auto',
          'scrollbar-width:thin',
          'scrollbar-color:rgba(255,255,255,0.35) transparent'
        ].join(';');

        // Texte traduit EXCLUSIVEMENT à l'intérieur de la bulle (aucun bouton superposé !)
        const texteSpan = document.createElement('span');
        texteSpan.className = 'nav-ocr-texte';
        texteSpan.textContent = boite.dataset.trad;
        boite.appendChild(texteSpan);
        if (sansTraduction) {
          boite.style.display = 'none';
        }
        calques.appendChild(boite);

        if (ocrFormatBulles === 'autofit') {
          let fSize = taillePolice;
          while (boite.scrollHeight > boite.clientHeight + 2 && fSize > 10.5) {
            fSize -= 0.5;
            boite.style.fontSize = fSize + 'px';
          }
        }

        // Mini-capsule externe [♀ 1 | ▾ | 🔊] placée STRICTEMENT en dehors du cadre du texte
        const actions = document.createElement('div');
        actions.className = 'nav-ocr-actions-ext';

        const btnGenre = document.createElement('button');
        btnGenre.type = 'button';
        btnGenre.className = 'nav-ocr-btn-mini nav-ocr-btn-genre';

        const btnVoixPop = document.createElement('button');
        btnVoixPop.type = 'button';
        btnVoixPop.className = 'nav-ocr-btn-mini nav-ocr-btn-voix-pop';
        btnVoixPop.innerHTML = OCR_SVG_CHEVRON_MINI;
        btnVoixPop.title = 'Choisir directement une voix précise pour cette bulle';

        const btnHp = document.createElement('button');
        btnHp.type = 'button';
        btnHp.className = 'nav-ocr-btn-mini nav-ocr-btn-hp';
        btnHp.innerHTML = OCR_SVG_HP;

        function actualiserApparenceBulle() {
          const sl = OCR_SLOTS.includes(boite.dataset.slot) ? boite.dataset.slot : 'femme1';
          const meta = OCR_SLOT_META[sl] || OCR_SLOT_META.femme1;
          if (boite.dataset.voixManuelle !== '1') {
            boite.dataset.voix = obtenirVoixPourSlot(sl);
          }
          const voixAct = boite.dataset.voix || obtenirVoixPourSlot(sl);
          const suiv = OCR_SLOTS[(OCR_SLOTS.indexOf(sl) + 1) % OCR_SLOTS.length];
          const perso = boite.dataset.voixManuelle === '1' ? ' ★' : '';
          btnGenre.innerHTML = meta.svg + '<span>' + meta.num + perso + '</span>';
          btnGenre.title = meta.label + ' : ' + voixAct + ' — cliquer pour passer à ' + OCR_SLOT_META[suiv].label + ' (clic droit : liste des voix)';
          btnHp.title = 'Écouter avec ' + voixAct;
          boite.style.borderColor = meta.bord;
        }
        actualiserApparenceBulle();
        majTooltipsBulles.push(actualiserApparenceBulle);

        [btnGenre, btnVoixPop, btnHp].forEach(function (bCtrl) {
          bCtrl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
          bCtrl.addEventListener('mousedown', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
        });

        btnGenre.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          const idxAct = OCR_SLOTS.indexOf(boite.dataset.slot);
          boite.dataset.slot = OCR_SLOTS[(idxAct + 1) % OCR_SLOTS.length];
          boite.dataset.voixManuelle = '0';
          actualiserApparenceBulle();
        });
        btnGenre.addEventListener('contextmenu', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          ouvrirMenuVoixPopPourBulle(actions, boite, actualiserApparenceBulle);
        });
        btnVoixPop.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          ouvrirMenuVoixPopPourBulle(btnVoixPop, boite, actualiserApparenceBulle);
        });

        btnHp.addEventListener('mousedown', function () { debloquerAudioCtxOcr(); });
        btnHp.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          lireBulleOcr(boite, btnHp);
        });

        // Surbrillance conjointe bulle <-> barre externe au survol
        const setHover = function (etat) {
          actions.classList.toggle('surbrillance', etat);
          boite.classList.toggle('nm-ocr-paire-hover', etat);
        };
        boite.addEventListener('mouseenter', function () { setHover(true); });
        boite.addEventListener('mouseleave', function () { setHover(false); });
        actions.addEventListener('mouseenter', function () { setHover(true); });
        actions.addEventListener('mouseleave', function () { setHover(false); });

        actions.appendChild(btnGenre);
        actions.appendChild(btnVoixPop);
        actions.appendChild(btnHp);
        if (sansTraduction) {
          actions.style.display = 'none';
        }
        calques.appendChild(actions);

        bullesCrees.push({ boite: boite, btnHp: btnHp, actions: actions, y: by, x: bx });
        pairesActions.push({ boite: boite, actions: actions });
      });

      // Placer géométriquement chaque mini-barre en dehors de toute bulle de texte
      ocrPairesBulles = pairesActions;
      positionnerActionsExternesBulles(pairesActions);

      // Trier les bulles dans l'ordre naturel de lecture (de haut en bas, puis de gauche à droite)
      bullesCrees.sort(function (a, b) {
        if (Math.abs(a.y - b.y) > 28) return a.y - b.y;
        return a.x - b.x;
      });

      ocrDerniereSignatureImg = signatureImagePrincipalePage();
      surveillerChangementImagePourEffacer();

      let textareaFr = null;
      let btnFrEcouter = null;
      let modeOriginal = false;

      function demarrerAutoLectureBulles() {
        if (!bullesCrees.length) return;
        const vraies = bullesCrees.filter(function (x) {
          const pur = (x.boite.dataset.trad || '').replace(/[^a-zA-ZÀ-ÿ0-9]/g, '');
          return pur.length >= 3;
        });
        const aLire = vraies.length ? vraies : bullesCrees.slice();
        lancerSequenceBulles(aLire);
      }

      monterBarreOcrGauche({
        sansTraduction: sansTraduction,
        avecBasculer: true,
        avecCopier: true,
        autoImmediat: false,
        onVoixConfigChange: function () {
          majTooltipsBulles.forEach(function (fn) { fn(); });
        },
        onAutoLireActive: function () {
          demarrerAutoLectureBulles();
        },
        onBasculer: function (btn) {
          modeOriginal = !modeOriginal;
          calques.style.opacity = modeOriginal ? '0' : '1';
          calques.style.pointerEvents = modeOriginal ? 'none' : '';
          btn.classList.toggle('actif', modeOriginal);
          btn.innerHTML = modeOriginal ? OCR_SVG_GLOBE : OCR_SVG_EYE;
          btn.title = modeOriginal ? 'Réafficher la traduction OCR' : "Afficher l'image originale";
        },
        onCopier: async function (btn) {
          try {
            const aCopier = sansTraduction
              ? (textareaFr ? textareaFr.value : (rep.texte_complet || ''))
              : (rep.traduction_complete || '');
            await navigator.clipboard.writeText(aCopier);
            btn.classList.add('actif');
            setTimeout(function () { btn.classList.remove('actif'); }, 1200);
          } catch (_) {}
        }
      });

      if (ocrAutoActif) demarrerSurveillanceAutoGlobale(false);

      if (sansTraduction) {
        const texteFrBrut = String(rep.texte_complet || blocs.map(function (b) { return b.texte || ''; }).filter(Boolean).join('\n\n')).trim();
        const panneauFr = document.createElement('div');
        panneauFr.id = 'nav-ocr-panneau-fr';
        const posG = Math.max(82, Math.min(window.innerWidth - 436, Math.round(rectCss.left)));
        const placeDessous = (rectCss.top + rectCss.height + 240 < window.innerHeight);
        const posH = placeDessous
          ? Math.min(window.innerHeight - 230, Math.round(rectCss.top + rectCss.height + 12))
          : Math.max(64, Math.min(window.innerHeight - 250, Math.round(rectCss.top)));
        panneauFr.style.left = posG + 'px';
        panneauFr.style.top = posH + 'px';

        const enteteFr = document.createElement('div');
        enteteFr.className = 'nav-ocr-fr-head';
        enteteFr.title = 'Glisser pour déplacer le panneau';
        enteteFr.innerHTML = '<div class="nav-ocr-fr-titre">' + OCR_SVG_ZONE + '<span>Texte français (sans traduction)</span></div>'
          + '<span class="nav-ocr-fr-meta">' + blocs.length + ' bloc(s) · ' + texteFrBrut.length + ' car.</span>'
          + '<button type="button" id="nav-ocr-fr-fermer" class="nav-ocr-vmini" title="Fermer ce panneau">' + OCR_SVG_CLOSE + '</button>';

        const corpsFr = document.createElement('div');
        corpsFr.className = 'nav-ocr-fr-corps';

        textareaFr = document.createElement('textarea');
        textareaFr.id = 'nav-ocr-texte-fr';
        textareaFr.className = 'nav-ocr-fr-textarea';
        textareaFr.value = texteFrBrut;
        textareaFr.setAttribute('aria-label', 'Texte français capturé par OCR sans traduction');

        const barreActionsFr = document.createElement('div');
        barreActionsFr.className = 'nav-ocr-fr-actions';

        const btnFrCopier = document.createElement('button');
        btnFrCopier.type = 'button';
        btnFrCopier.id = 'nav-ocr-fr-copier';
        btnFrCopier.className = 'nav-ocr-fr-btn primaire';
        btnFrCopier.innerHTML = OCR_SVG_COPY + '<span>Copier</span>';

        btnFrEcouter = document.createElement('button');
        btnFrEcouter.type = 'button';
        btnFrEcouter.id = 'nav-ocr-fr-ecouter';
        btnFrEcouter.className = 'nav-ocr-fr-btn';
        btnFrEcouter.title = 'Lire tout le texte français capturé (xAI Voice)';
        btnFrEcouter.innerHTML = OCR_SVG_HP + '<span>Écouter</span>';

        const btnFrBulles = document.createElement('button');
        btnFrBulles.type = 'button';
        btnFrBulles.id = 'nav-ocr-fr-bulles';
        btnFrBulles.className = 'nav-ocr-fr-btn';
        btnFrBulles.title = 'Afficher / masquer les repères OCR sur la zone';
        btnFrBulles.innerHTML = OCR_SVG_EYE + '<span>Bulles</span>';

        const btnFrNouveau = document.createElement('button');
        btnFrNouveau.type = 'button';
        btnFrNouveau.id = 'nav-ocr-fr-nouveau';
        btnFrNouveau.className = 'nav-ocr-fr-btn';
        btnFrNouveau.title = 'Capturer une autre zone française sans traduction';
        btnFrNouveau.innerHTML = OCR_SVG_ZONE + '<span>Nouvelle zone FR</span>';

        barreActionsFr.appendChild(btnFrCopier);
        barreActionsFr.appendChild(btnFrEcouter);
        barreActionsFr.appendChild(btnFrBulles);
        barreActionsFr.appendChild(btnFrNouveau);
        corpsFr.appendChild(textareaFr);
        corpsFr.appendChild(barreActionsFr);
        panneauFr.appendChild(enteteFr);
        panneauFr.appendChild(corpsFr);
        document.documentElement.appendChild(panneauFr);

        let dragFr = false, startFrX = 0, startFrY = 0, origFrL = 0, origFrT = 0;
        enteteFr.addEventListener('mousedown', function (ev) {
          if (ev.button !== 0 || ev.target.closest('button')) return;
          dragFr = true;
          const r = panneauFr.getBoundingClientRect();
          startFrX = ev.clientX; startFrY = ev.clientY;
          origFrL = r.left; origFrT = r.top;
          ev.preventDefault();
        });
        document.addEventListener('mousemove', function (ev) {
          if (!dragFr || !panneauFr.isConnected) return;
          const nl = Math.max(8, Math.min(window.innerWidth - panneauFr.offsetWidth - 8, origFrL + (ev.clientX - startFrX)));
          const nt = Math.max(8, Math.min(window.innerHeight - 60, origFrT + (ev.clientY - startFrY)));
          panneauFr.style.left = Math.round(nl) + 'px';
          panneauFr.style.top = Math.round(nt) + 'px';
        });
        document.addEventListener('mouseup', function () { dragFr = false; });

        enteteFr.querySelector('#nav-ocr-fr-fermer').addEventListener('click', function () { panneauFr.remove(); });
        btnFrCopier.addEventListener('click', async function () {
          try {
            await navigator.clipboard.writeText(textareaFr.value || '');
            const origHtml = btnFrCopier.innerHTML;
            btnFrCopier.innerHTML = OCR_SVG_COPY + '<span>✓ Copié</span>';
            setTimeout(function () { if (btnFrCopier.isConnected) btnFrCopier.innerHTML = origHtml; }, 1400);
          } catch (_) {}
        });

        let bullesFrVisibles = false;
        btnFrBulles.addEventListener('click', function () {
          bullesFrVisibles = !bullesFrVisibles;
          bullesCrees.forEach(function (x) {
            x.boite.style.display = bullesFrVisibles ? 'block' : 'none';
            x.actions.style.display = bullesFrVisibles ? 'inline-flex' : 'none';
          });
          if (bullesFrVisibles) positionnerActionsExternesBulles(pairesActions);
          btnFrBulles.classList.toggle('primaire', bullesFrVisibles);
        });

        btnFrNouveau.addEventListener('click', function () { demarrerSelectionImage('zone_fr'); });
        btnFrEcouter.addEventListener('click', async function () {
          debloquerAudioCtxOcr();
          if (ocrBtnHpActif === btnFrEcouter) {
            arreterAudioOcr();
            afficherStatutVocalOcr('');
            return;
          }
          const tVal = (textareaFr.value || '').trim();
          if (!tVal) return;
          arreterAudioOcr();
          const reqId = ocrRequeteId;
          await lireUneBullePromesse({ texte: tVal, slot: ocrCfgVoixPartagee.slot_defaut }, btnFrEcouter, reqId);
        });
      }

      if (ocrAutoLireActif && bullesCrees.length) {
        if (sansTraduction && textareaFr && btnFrEcouter && textareaFr.value.trim()) {
          const reqIdAuto = ocrRequeteId;
          lireUneBullePromesse({ texte: textareaFr.value.trim(), slot: ocrCfgVoixPartagee.slot_defaut }, btnFrEcouter, reqIdAuto);
        } else {
          demarrerAutoLectureBulles();
        }
      }

      const onEscResult = function (ev) {
        if (ev.key === 'Escape') {
          fermerOverlayOcr(false);
          document.removeEventListener('keydown', onEscResult, true);
        } else if (ev.key === 'Delete' && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/i.test(document.activeElement.tagName))) {
          effacerCalquesOcrSeulement();
        }
      };
      document.addEventListener('keydown', onEscResult, true);
    } finally {
      ocrTraductionEnCours = false;
    }
  }

  async function ouvrirMenuFlottantOcrVide() {
    assurerStylesOcr();
    fermerOverlayOcr(true);
    await chargerCfgVoixOcr();
    monterBarreOcrGauche({
      sansTraduction: false,
      avecBasculer: false,
      avecCopier: false,
      autoImmediat: true
    });
  }

  function demarrerSelectionImage(mode) {
    assurerStylesOcr();
    fermerOverlayOcr(true);
    if (mode === 'ecran') {
      if (ocrBulleUniqueActif) {
        traduireTouteLaPageEnBulleUnique();
      } else {
        capturerEtTraduireZone(obtenirRectTraduireIci());
      }
      return;
    }
    if (mode === 'ecran_fr') {
      capturerEtTraduireZone(obtenirRectTraduireIci(), { sansTraduction: true });
      return;
    }
    if (mode === 'menu') {
      ouvrirMenuFlottantOcrVide();
      return;
    }

    let sansTraduction = (mode === 'zone_fr');

    const overlay = document.createElement('div');
    overlay.id = 'nav-ocr-selecteur';
    overlay.style.cssText = 'position:fixed; inset:0; z-index:2147483647; background:rgba(0,0,0,0.3); cursor:crosshair; user-select:none;';

    const consigne = document.createElement('div');
    consigne.id = 'nav-ocr-sel-consigne';
    consigne.innerHTML = '<span class="nav-ocr-sel-ic">' + OCR_SVG_ZONE + '</span>'
      + '<span class="nav-ocr-sel-txt" id="nav-ocr-sel-lib"></span>'
      + '<button type="button" id="nav-ocr-sel-mode" title="Basculer entre capture FR sans traduction et traduction OCR"></button>'
      + '<button type="button" id="nav-ocr-sel-tout">' + OCR_SVG_GLOBE + '<span id="nav-ocr-sel-tout-lbl"></span></button>'
      + '<button type="button" id="nav-ocr-sel-annuler" title="Annuler (Échap)">' + OCR_SVG_CLOSE + '</button>';

    const libEl = consigne.querySelector('#nav-ocr-sel-lib');
    const modeBtn = consigne.querySelector('#nav-ocr-sel-mode');
    const toutLblEl = consigne.querySelector('#nav-ocr-sel-tout-lbl');

    function majConsigneSelection() {
      libEl.textContent = sansTraduction
        ? 'Tracez un rectangle autour du texte français à capturer (sans traduction)'
        : 'Tracez un rectangle autour du texte à traduire';
      modeBtn.classList.toggle('actif', sansTraduction);
      modeBtn.textContent = sansTraduction ? 'FR · sans traduction' : 'OCR + Traduction';
      toutLblEl.textContent = sansTraduction ? 'Capturer tout (FR)' : 'Traduire ici';
    }
    majConsigneSelection();

    const rectEl = document.createElement('div');
    rectEl.style.cssText = 'position:fixed; display:none; border:2px solid rgba(255,255,255,0.85); background:rgba(255,255,255,0.10); border-radius:8px; box-shadow:0 0 0 9999px rgba(0,0,0,0.42); pointer-events:none; box-sizing:border-box;';

    overlay.appendChild(rectEl);
    overlay.appendChild(consigne);
    document.documentElement.appendChild(overlay);

    let startX = 0, startY = 0, glisse = false;

    const nettoyer = function () {
      document.removeEventListener('keydown', onEsc, true);
      overlay.remove();
    };
    const onEsc = function (ev) {
      if (ev.key === 'Escape') nettoyer();
    };
    document.addEventListener('keydown', onEsc, true);

    modeBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      sansTraduction = !sansTraduction;
      majConsigneSelection();
    });

    consigne.querySelector('#nav-ocr-sel-annuler').addEventListener('click', function (ev) {
      ev.stopPropagation();
      nettoyer();
    });
    consigne.querySelector('#nav-ocr-sel-tout').addEventListener('click', function (ev) {
      ev.stopPropagation();
      nettoyer();
      capturerEtTraduireZone({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, { sansTraduction: sansTraduction });
    });

    overlay.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0 || ev.target.closest('button')) return;
      glisse = true;
      startX = ev.clientX;
      startY = ev.clientY;
      rectEl.style.left = startX + 'px';
      rectEl.style.top = startY + 'px';
      rectEl.style.width = '0px';
      rectEl.style.height = '0px';
      rectEl.style.display = 'block';
    });

    overlay.addEventListener('mousemove', function (ev) {
      if (!glisse) return;
      const l = Math.min(startX, ev.clientX);
      const t = Math.min(startY, ev.clientY);
      const w = Math.abs(ev.clientX - startX);
      const h = Math.abs(ev.clientY - startY);
      rectEl.style.left = l + 'px';
      rectEl.style.top = t + 'px';
      rectEl.style.width = w + 'px';
      rectEl.style.height = h + 'px';
    });

    overlay.addEventListener('mouseup', function (ev) {
      if (!glisse) return;
      glisse = false;
      const l = Math.min(startX, ev.clientX);
      const t = Math.min(startY, ev.clientY);
      const w = Math.abs(ev.clientX - startX);
      const h = Math.abs(ev.clientY - startY);
      nettoyer();
      if (w >= 16 && h >= 12) {
        capturerEtTraduireZone({ left: l, top: t, width: w, height: h }, { sansTraduction: sansTraduction });
      }
    });
  }

  // Raccourci clavier rapide : Alt + Shift + I (traduction) / Alt + Shift + F (capture FR sans traduction)
  document.addEventListener('keydown', function (ev) {
    if (ev.altKey && ev.shiftKey && (ev.key === 'I' || ev.key === 'i')) {
      ev.preventDefault();
      demarrerSelectionImage('zone');
    } else if (ev.altKey && ev.shiftKey && (ev.key === 'F' || ev.key === 'f')) {
      ev.preventDefault();
      demarrerSelectionImage('zone_fr');
    }
  });

  // Écoute des commandes du background / popup
  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return false;
    if (msg.type === 'DEMARRER_SELECTION_IMAGE') {
      demarrerSelectionImage(msg.mode || 'zone');
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'TRADUIRE_PAGE') {
      traduirePageEnTempsReel(msg.cible || 'fr').then(function () { sendResponse({ ok: true }); });
      return true;
    }
    if (msg.type === 'RESTAURER_PAGE') {
      restaurerPage();
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'AFFICHER_BULLE_TRAD') {
      afficherBulleTraduction(msg.original, msg.traduit);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'MAJ_SOUS_TITRES_FR') {
      appliquerSousTitresFr(msg.actif, msg.cible);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'MAJ_LANGUE_SOUS_TITRES') {
      langueCibleSt = msg.cible || 'fr';
      if (stSelectDst) stSelectDst.value = langueCibleSt;
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'MAJ_OCR_OPTIONS' && msg.config) {
      const c = msg.config;
      const autoAvant = ocrAutoActif;
      if (typeof c.auto_actif === 'boolean') ocrAutoActif = c.auto_actif;
      if (typeof c.auto_lire === 'boolean') ocrAutoLireActif = c.auto_lire;
      if (typeof c.bulle_unique === 'boolean') {
        ocrBulleUniqueActif = c.bulle_unique;
        localStorage.setItem('nav_ocr_bulle_unique', ocrBulleUniqueActif ? '1' : '0');
      }
      if (typeof c.portefeuille_permanent === 'boolean') {
        ocrPortefeuillePermanent = c.portefeuille_permanent;
        ocrPortefeuilleActif = ocrPortefeuillePermanent;
        ocrPortefeuilleDepliePage = !ocrPortefeuillePermanent;
        synchroniserUiPortefeuilleOcr();
      }
      const bAuto = document.getElementById('nav-ocr-btn-auto');
      if (bAuto) {
        bAuto.classList.toggle('actif', ocrAutoActif);
        bAuto.title = 'Auto : ' + (ocrAutoActif ? 'ON' : 'OFF') + " — retraduire automatiquement quand l'image change";
        const tagA = document.getElementById('nav-ocr-tag-auto');
        if (tagA) tagA.textContent = ocrAutoActif ? 'ON' : 'OFF';
      }
      const bLire = document.getElementById('nav-ocr-btn-autolire');
      if (bLire) {
        bLire.classList.toggle('actif', ocrAutoLireActif);
        bLire.title = 'Auto-Lire : ' + (ocrAutoLireActif ? 'ON' : 'OFF') + ' — lire automatiquement les bulles traduites';
        const tagL = document.getElementById('nav-ocr-tag-lire');
        if (tagL) tagL.textContent = ocrAutoLireActif ? 'ON' : 'OFF';
      }
      const bUnique = document.getElementById('nav-ocr-btn-bulle-unique');
      if (bUnique) {
        bUnique.classList.toggle('actif', ocrBulleUniqueActif);
        bUnique.title = 'Bulle unique (toute la page) : ' + (ocrBulleUniqueActif ? 'ON' : 'OFF') + ' — traduire toute la page dans une seule bulle avec choix de voix';
        const tagU = document.getElementById('nav-ocr-tag-bulle-unique');
        if (tagU) tagU.textContent = ocrBulleUniqueActif ? 'ON' : 'OFF';
      }
      if (ocrAutoActif && !autoAvant) demarrerSurveillanceAutoGlobale(true);
      else if (!ocrAutoActif) arreterSurveillanceAutoOcr();
      if (!ocrAutoLireActif) arreterAudioOcr();
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'IMPRIMER_PAGE') {
      setTimeout(function () { try { window.print(); } catch (_) {} }, 90);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'AFFICHER_TOAST_CAPTURE' && msg.resultat) {
      const r = msg.resultat;
      const exist = document.getElementById('nav-capture-toast');
      if (exist) exist.remove();
      const box = document.createElement('div');
      box.id = 'nav-capture-toast';
      box.style.cssText = 'position:fixed; top:14px; right:16px; z-index:2147483647; background:rgba(34,34,37,0.97); color:#ffffff; border:1px solid rgba(255,255,255,0.16); border-radius:16px; padding:10px 14px; font:600 12.5px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif; display:flex; align-items:center; gap:9px; box-shadow:0 12px 34px rgba(0,0,0,0.65); backdrop-filter:blur(12px); max-width:460px;';
      if (r.ok) {
        const dims = (r.largeur && r.hauteur) ? (' (' + r.largeur + '×' + r.hauteur + ' px · ' + (r.taille_ko || 0) + ' Ko)') : (' (' + (r.taille_ko || 0) + ' Ko)');
        box.innerHTML = '<span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis;">✓ Enregistré dans Téléchargements : ' + String(r.fichier || '').replace(/</g, '&lt;') + dims + '</span>'
          + '<button type="button" id="nav-cap-open" style="height:28px; padding:0 11px; border-radius:999px; border:0; background:#ffffff; color:#18181b; font-weight:700; font-size:11.5px; cursor:pointer;">Ouvrir</button>'
          + '<button type="button" id="nav-cap-dir" style="height:28px; padding:0 10px; border-radius:999px; border:1px solid rgba(255,255,255,0.16); background:#3a3a3d; color:#ffffff; font-weight:600; font-size:11.5px; cursor:pointer;">Dossier</button>'
          + '<button type="button" id="nav-cap-close" style="background:none; border:0; color:#a1a1aa; font-size:15px; cursor:pointer; padding:0 2px;">×</button>';
        document.documentElement.appendChild(box);
        box.querySelector('#nav-cap-open').addEventListener('click', function () {
          chrome.runtime.sendMessage({ type: 'OUTILS_OUVRIR_FICHIER', chemin: r.chemin, dossier: false }).catch(function () {});
        });
        box.querySelector('#nav-cap-dir').addEventListener('click', function () {
          chrome.runtime.sendMessage({ type: 'OUTILS_OUVRIR_FICHIER', chemin: r.chemin, dossier: true }).catch(function () {});
        });
        box.querySelector('#nav-cap-close').addEventListener('click', function () { box.remove(); });
      } else {
        box.textContent = '⚠️ Capture échouée : ' + (r.erreur || 'Erreur inconnue');
        document.documentElement.appendChild(box);
      }
      setTimeout(function () { if (box && box.parentNode) box.remove(); }, 8000);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'EXTRAIRE_ET_SUIVRE_AMAZON') {
      extraireEtSuivreAmazon(msg.lien || '').then(function () { sendResponse({ ok: true }); });
      return true;
    }
    return false;
  });

  // Préchargement de la barre gauche (OCR / Traducteur) en mode rabattu sur toutes les pages
  function prechargerBarreOcrRabattue() {
    if (window.self !== window.top) return;
    if (!/^https?:$/i.test(location.protocol || '')) return;
    if (document.getElementById('nav-ocr-barre')) return;
    assurerStylesOcr();
    monterBarreOcrGauche({ sansTraduction: false, avecBasculer: false, avecCopier: false });
  }

  // Initialisation de l'auto-détection OCR d'image + préchargement rabattu au chargement de la page
  chrome.runtime.sendMessage({ type: 'OCR_GET_VOIX_CONFIG' }).then(function (rep) {
    if (rep && rep.ok) {
      ocrAutoActif = Boolean(rep.auto_actif);
      ocrAutoLireActif = Boolean(rep.auto_lire);
      if (typeof rep.bulle_unique === 'boolean') {
        ocrBulleUniqueActif = rep.bulle_unique;
        localStorage.setItem('nav_ocr_bulle_unique', ocrBulleUniqueActif ? '1' : '0');
      }
      if (typeof rep.portefeuille_permanent === 'boolean') {
        ocrPortefeuillePermanent = rep.portefeuille_permanent;
        if (ocrPortefeuillePermanent && !ocrPortefeuilleDepliePage) {
          ocrPortefeuilleActif = true;
        }
      }
      prechargerBarreOcrRabattue();
      synchroniserUiPortefeuilleOcr();
      if (ocrAutoActif) demarrerSurveillanceAutoGlobale(true);
    } else {
      prechargerBarreOcrRabattue();
    }
  }).catch(function () {
    prechargerBarreOcrRabattue();
  });
})();
