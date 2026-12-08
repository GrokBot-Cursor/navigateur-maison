// ==UserScript==
// @name         Free TV & Canal+ — Encapsulation Direct & Menu Enregistrement Auto
// @namespace    NavigateurMaison
// @version      1.1.0
// @description  Encapsule proprement le lecteur direct Free TV / Canal+ (Image 4), pilote les commandes magnétoscope avec accusé de réception, et ouvre le menu « Enregistrer ce programme » sur Free TV (#nm_auto_rec=1).
// @author       Navigateur Maison
// @match        https://tv.free.fr/*
// @match        https://www.canalplus.com/live/*
// @grant        GM_addStyle
// @run-at       document-end
// @all-frames   true
// ==/UserScript==

(function () {
  'use strict';

  const urlStr = location.href || '';
  const hashStr = location.hash || '';
  const searchStr = location.search || '';
  const estDansIframe = (window.self !== window.top);
  const estFreeTv = /(^|\.)tv\.free\.fr$/i.test(location.hostname || '');
  const estCanalLive = /(^|\.)canalplus\.com$/i.test(location.hostname || '') && /\/live\//i.test(location.pathname || '');

  const modeEmbed = /nm_embed=1/i.test(hashStr)
    || /nm_embed=1/i.test(searchStr)
    || (estDansIframe && (/\/(?:home\/channels|channel)\/\d+\/play/i.test(urlStr) || estCanalLive));

  const modeAutoRec = estFreeTv && (/nm_auto_rec=1/i.test(hashStr) || /nm_auto_rec=1/i.test(searchStr));

  // Fermer discrètement les bannières cookies / Didomi bloquantes
  function fermerCookies() {
    const sels = [
      '#didomi-notice-agree-button',
      '.didomi-continue-without-agreeing',
      'button[aria-label*="Continuer sans accepter" i]',
      'button[aria-label*="Tout accepter" i]',
      'button[aria-label*="Accepter" i]'
    ];
    for (let i = 0; i < sels.length; i++) {
      const btn = document.querySelector(sels[i]);
      if (btn && btn.offsetParent !== null) {
        try { btn.click(); } catch (_) {}
      }
    }
  }

  function afficherToastNB(texte) {
    if (!document.body) return;
    let t = document.getElementById('nm-freetv-toast-nb');
    if (!t) {
      t = document.createElement('div');
      t.id = 'nm-freetv-toast-nb';
      t.style.cssText = 'position:fixed; bottom:18px; right:18px; z-index:2147483647; background:#141518; color:#ffffff; border:1px solid rgba(255,255,255,0.22); border-radius:999px; padding:8px 14px; font:600 12px/1.2 system-ui,-apple-system,sans-serif; box-shadow:0 10px 28px rgba(0,0,0,0.75);';
      document.body.appendChild(t);
    }
    t.textContent = texte;
    t.style.display = 'block';
    setTimeout(function () {
      if (t) t.style.display = 'none';
    }, 4500);
  }

  // ===========================================================================
  // 1. ENCAPSULATION DIFFUSION DIRECTE (Free TV / Canal+)
  // ===========================================================================
  if (modeEmbed) {
    const cssEmbed = [
      'html, body { background: #000000 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; width: 100vw !important; height: 100vh !important; scrollbar-width: none !important; }',
      '::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }',
      '[class*="fullWindowed" i], [class*="MainPlayerContainer" i], [id^="oneplayer-container"], .shaka-video-container { overflow: hidden !important; width: 100vw !important; height: 100vh !important; max-width: 100vw !important; max-height: 100vh !important; margin: 0 !important; padding: 0 !important; }',
      '#didomi-host, .didomi-popup-container, [id*="cookie" i][class*="banner" i], [class*="consent" i][role="dialog"] { display: none !important; opacity: 0 !important; pointer-events: none !important; }',
      'header, nav, footer, aside, [role="navigation"], [data-testid*="navbar" i], [data-testid*="sidebar" i], [data-testid*="footer" i] { display: none !important; }',
      '.PlayerUIControls, [class*="PlayerUIControls" i], .shaka-controls-container, .shaka-overflow-menu, .shaka-spinner-container { opacity: 0 !important; pointer-events: none !important; transition: none !important; }',
      '[data-testid="webContentControls"], [data-testid="moreInfo"], [class*="ControlBar" i] { opacity: 0 !important; pointer-events: none !important; transition: none !important; }',
      'video { opacity: 1 !important; visibility: visible !important; }'
    ].join('\n');

    if (typeof GM_addStyle === 'function') {
      GM_addStyle(cssEmbed);
    } else {
      const st = document.createElement('style');
      st.textContent = cssEmbed;
      (document.head || document.documentElement).appendChild(st);
    }

    let _enCoursCalage = false;
    let _resizeEnvoye = false;
    let _obsStyle = null;
    let _audioDemande = null;

    const listerMediasProfond = function (racine, sortie) {
      if (!racine) return;
      try {
        const direct = racine.querySelectorAll('video, audio');
        for (let i = 0; i < direct.length; i++) sortie.push(direct[i]);
        const tous = racine.querySelectorAll('*');
        for (let j = 0; j < tous.length; j++) {
          if (tous[j].shadowRoot) listerMediasProfond(tous[j].shadowRoot, sortie);
        }
      } catch (_) {}
    };

    const appliquerAudioSurVideos = function () {
      if (!_audioDemande) return;
      const medias = [];
      listerMediasProfond(document, medias);
      const vol = Math.max(0, Math.min(1, Number(_audioDemande.volume) / 100));
      const mut = Boolean(_audioDemande.muted) || vol === 0;
      for (let i = 0; i < medias.length; i++) {
        const m = medias[i];
        try {
          m.muted = mut;
          m.volume = vol;
          if (!mut && m.paused) {
            m.play().catch(function () {});
          }
        } catch (_) {}
      }
    };

    const normCmd = function (s) {
      return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    };

    const listerElementsProfond = function (racine, selecteur, sortie) {
      if (!racine) return;
      try {
        const directs = racine.querySelectorAll(selecteur);
        for (let i = 0; i < directs.length; i++) sortie.push(directs[i]);
        const tous = racine.querySelectorAll('*');
        for (let j = 0; j < tous.length; j++) {
          if (tous[j].shadowRoot) listerElementsProfond(tous[j].shadowRoot, selecteur, sortie);
        }
      } catch (_) {}
    };

    const trouverPremierProfond = function (selecteurs) {
      for (let s = 0; s < selecteurs.length; s++) {
        const res = [];
        listerElementsProfond(document, selecteurs[s], res);
        if (res.length) return res[0];
      }
      return null;
    };

    const executerCommandeDirecte = async function (action, secondes) {
      const medias = [];
      listerMediasProfond(document, medias);
      const vid = medias.find(function (m) { return m.tagName === 'VIDEO'; }) || document.querySelector('video');
      const sec = Math.max(5, Math.min(600, Number(secondes) || 30));
      const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
      const platLabel = estCanalLive ? 'canalplus' : (estFreeTv ? 'freetv' : 'web');

      const cliquer = function (el) {
        if (!el) return false;
        const ancPtr = el.style ? el.style.getPropertyValue('pointer-events') : '';
        const ancPri = el.style ? el.style.getPropertyPriority('pointer-events') : '';
        try {
          if (el.style) el.style.setProperty('pointer-events', 'auto', 'important');
          try { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); } catch (_) {}
          try { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); } catch (_) {}
          try { el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true })); } catch (_) {}
          try { el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true })); } catch (_) {}
          el.click();
          return true;
        } catch (_) {
          try { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; } catch (_) {}
          return false;
        } finally {
          try {
            if (el.style) {
              if (ancPtr) el.style.setProperty('pointer-events', ancPtr, ancPri);
              else el.style.removeProperty('pointer-events');
            }
          } catch (_) {}
        }
      };

      const chercherBoutonParLibelle = function (regexLibelle) {
        const candidats = [];
        listerElementsProfond(document, 'button, [role="button"], .PlayerButton', candidats);
        for (let i = 0; i < candidats.length; i++) {
          const el = candidats[i];
          const txt = normCmd([
            el.getAttribute && el.getAttribute('aria-label'),
            el.getAttribute && el.getAttribute('title'),
            el.getAttribute && el.getAttribute('data-testid'),
            el.innerText || el.textContent
          ].filter(Boolean).join(' '));
          if (txt && regexLibelle.test(txt)) return el;
        }
        return null;
      };

      const verifierSeekReussi = function (tAvant) {
        if (!vid || !Number.isFinite(tAvant) || !Number.isFinite(vid.currentTime)) return false;
        return Math.abs(vid.currentTime - tAvant) >= 0.8;
      };

      const seekVideoDirect = function (cibleAction) {
        if (!vid) return { ok: false, methode: 'no_video', paused: null };
        const hasSeekable = vid.seekable && vid.seekable.length > 0;
        const sMin = hasSeekable ? vid.seekable.start(0) : 0;
        const sMax = hasSeekable
          ? vid.seekable.end(vid.seekable.length - 1)
          : (Number.isFinite(vid.duration) ? vid.duration : NaN);
        const cur = Number(vid.currentTime);
        if (!Number.isFinite(cur) || (!hasSeekable && !Number.isFinite(sMax))) {
          return { ok: false, methode: 'flux_non_seekable', paused: Boolean(vid.paused) };
        }
        const delta = cibleAction === 'rewind' ? -sec : (cibleAction === 'forward' ? sec : 0);
        let cible = cur;
        if (cibleAction === 'rewind' || cibleAction === 'forward') {
          cible = Math.max(sMin, Math.min(sMax, cur + delta));
          if (Math.abs(cible - cur) < 0.5) {
            return { ok: false, methode: 'borne_atteinte', paused: Boolean(vid.paused), currentTime: Math.round(cur) };
          }
        } else if (cibleAction === 'start_over') {
          cible = sMin;
        } else if (cibleAction === 'live') {
          cible = Math.max(sMin, sMax - 1);
        }
        vid.currentTime = cible;
        if ((cibleAction === 'start_over' || cibleAction === 'live') && vid.paused) {
          delete document.documentElement.dataset.nmUserPaused;
          try { Promise.resolve(vid.play()).catch(function () {}); } catch (_) {}
        }
        return {
          ok: true,
          plateforme: platLabel,
          methode: 'video_seekable_' + cibleAction,
          paused: Boolean(vid.paused),
          currentTime: Math.round(vid.currentTime)
        };
      };

      // ---- Lecture / Pause ----
      if (action === 'playpause' || action === 'play' || action === 'pause') {
        if (!vid) return { ok: false, plateforme: platLabel, methode: 'video_introuvable', paused: null };
        const veuxPause = (action === 'pause') || (action === 'playpause' && !vid.paused);
        if (veuxPause) document.documentElement.dataset.nmUserPaused = '1';
        else delete document.documentElement.dataset.nmUserPaused;

        if (estCanalLive) {
          const pp = trouverPremierProfond(['button[data-testid="playPause"]']);
          if (pp && ((veuxPause && !vid.paused) || (!veuxPause && vid.paused))) {
            cliquer(pp);
            await sleep(90);
          }
        } else if (estFreeTv) {
          const btnF = chercherBoutonParLibelle(veuxPause ? /\bpause\b/ : /\b(lecture|play|reprendre)\b/);
          if (btnF && ((veuxPause && !vid.paused) || (!veuxPause && vid.paused))) {
            cliquer(btnF);
            await sleep(90);
          }
        }

        if (veuxPause && !vid.paused) {
          vid.pause();
        } else if (!veuxPause && vid.paused) {
          try { await Promise.resolve(vid.play()); } catch (_) {}
        }
        return {
          ok: Boolean(vid.paused) === veuxPause,
          plateforme: platLabel,
          methode: 'play_pause',
          paused: Boolean(vid.paused),
          currentTime: Number.isFinite(vid.currentTime) ? Math.round(vid.currentTime) : null,
          detail: veuxPause ? 'En pause' : 'Lecture en cours'
        };
      }

      // Réveiller l'interface du lecteur avant de solliciter ses contrôles natifs
      const contReveil = estCanalLive
        ? (trouverPremierProfond(['[data-testid="playerRoot"]', '#oneplayer-container']) || document.body)
        : (trouverPremierProfond(['.shaka-video-container', '.PlayerUIControls']) || document.body);
      if (contReveil) {
        try { contReveil.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 140, clientY: 110 })); } catch (_) {}
        try { contReveil.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 140, clientY: 110 })); } catch (_) {}
      }
      await sleep(160);

      // ---- Retour / Avance rapide ----
      if (action === 'rewind' || action === 'forward') {
        const tAvant = vid ? Number(vid.currentTime) : NaN;
        let btn = null;
        if (estFreeTv) {
          const img = trouverPremierProfond([action === 'rewind' ? 'img[src*="10s-back"]' : 'img[src*="10s-fwd"]']);
          btn = img ? (img.closest('.PlayerButton, button, [role="button"]') || img) : null;
          if (!btn) btn = chercherBoutonParLibelle(action === 'rewind' ? /reculer|10\s*s.*arr/ : /avancer|10\s*s.*av/);
        } else if (estCanalLive) {
          btn = trouverPremierProfond([action === 'rewind' ? 'button[data-testid="seekMinus"]' : 'button[data-testid="seekPlus"]']);
          if (!btn) btn = chercherBoutonParLibelle(action === 'rewind' ? /reculer|retour|moins 10/ : /avancer|plus 10/);
        }

        if (btn) {
          const pas = Math.max(1, Math.min(6, Math.round(sec / 10)));
          for (let i = 0; i < pas; i++) {
            cliquer(btn);
            if (i + 1 < pas) await sleep(90);
          }
          await sleep(140);
          if (!vid || verifierSeekReussi(tAvant)) {
            return {
              ok: true,
              plateforme: platLabel,
              methode: 'btn_' + action,
              paused: vid ? Boolean(vid.paused) : null,
              currentTime: vid && Number.isFinite(vid.currentTime) ? Math.round(vid.currentTime) : null,
              detail: action === 'rewind' ? `Recul de ${sec} s` : `Avance de ${sec} s`
            };
          }
        }

        const repDirect = seekVideoDirect(action);
        if (repDirect.ok) {
          repDirect.detail = action === 'rewind' ? `Recul de ${sec} s` : `Avance de ${sec} s`;
          return repDirect;
        }
        return {
          ok: false,
          plateforme: platLabel,
          methode: repDirect.methode || 'seek_indisponible',
          paused: vid ? Boolean(vid.paused) : null,
          detail: 'Retour/avance rapide indisponible sur ce flux direct'
        };
      }

      // ---- Début du programme (Start-Over) ----
      if (action === 'start_over') {
        delete document.documentElement.dataset.nmUserPaused;
        const tAvant = vid ? Number(vid.currentTime) : NaN;
        let cliqueOk = false;

        if (estFreeTv) {
          const imgS = trouverPremierProfond(['img[src*="go-to-start"]']);
          const btnS = (imgS && (imgS.closest('.PlayerButton, button, [role="button"]') || imgS))
            || chercherBoutonParLibelle(/d[ée]but|recommencer|revoir du/);
          if (btnS) cliqueOk = cliquer(btnS);
        } else if (estCanalLive) {
          const infoEl = trouverPremierProfond(['[data-testid="moreInfo"]']);
          const titre = normCmd((infoEl ? infoEl.innerText : '').split('\n')[0] || '');
          const voirBtns = [];
          listerElementsProfond(document, 'button[aria-label^="Voir du début" i], button[aria-label*="Recommencer" i], button[data-testid*="startOver" i]', voirBtns);
          const match = titre
            ? voirBtns.find(function (b) { return normCmd(b.getAttribute('aria-label') || b.innerText || '').includes(titre.slice(0, 14)); })
            : voirBtns[0];
          const btnDirect = match || voirBtns[0] || chercherBoutonParLibelle(/voir du d[ée]but|recommencer|start.?over/);
          if (btnDirect) {
            cliqueOk = cliquer(btnDirect);
          } else {
            const prevBtn = trouverPremierProfond(['button[data-testid="previousPgButton"]']);
            if (prevBtn && cliquer(prevBtn)) {
              await sleep(380);
              const btnDrawer = chercherBoutonParLibelle(/voir du d[ée]but|recommencer|depuis le d[ée]but|start.?over/);
              if (btnDrawer) cliqueOk = cliquer(btnDrawer);
            }
          }
        }

        if (cliqueOk) {
          await sleep(160);
          if (!vid || !Number.isFinite(tAvant) || vid.currentTime < tAvant - 1) {
            return {
              ok: true,
              plateforme: platLabel,
              methode: 'btn_start_over',
              paused: vid ? Boolean(vid.paused) : false,
              detail: 'Reprise au début du programme'
            };
          }
        }

        const repStart = seekVideoDirect('start_over');
        if (repStart.ok) {
          repStart.detail = 'Reprise au début du buffer disponible';
          return repStart;
        }
        return {
          ok: false,
          plateforme: platLabel,
          methode: 'start_over_indisponible',
          paused: vid ? Boolean(vid.paused) : null,
          detail: 'Reprise au début non proposée sur ce programme'
        };
      }

      // ---- Revenir au direct (LIVE) ----
      if (action === 'live') {
        delete document.documentElement.dataset.nmUserPaused;
        let cliqueOk = false;
        if (estFreeTv) {
          const imgL = trouverPremierProfond(['img[src*="go-to-live"]']);
          const btnL = (imgL && (imgL.closest('.PlayerButton, button, [role="button"]') || imgL))
            || chercherBoutonParLibelle(/revenir au direct|\bdirect\b|\blive\b/);
          if (btnL) cliqueOk = cliquer(btnL);
        } else if (estCanalLive) {
          const liveBtn = trouverPremierProfond(['button[data-testid="liveButton"]'])
            || chercherBoutonParLibelle(/revenir au direct|\bdirect\b|\blive\b/);
          if (liveBtn) cliqueOk = cliquer(liveBtn);
        }

        if (cliqueOk) {
          if (vid && vid.paused) { try { Promise.resolve(vid.play()).catch(function () {}); } catch (_) {} }
          return {
            ok: true,
            plateforme: platLabel,
            methode: 'btn_live',
            paused: vid ? Boolean(vid.paused) : false,
            detail: 'Retour au direct'
          };
        }

        const repLive = seekVideoDirect('live');
        if (repLive.ok) {
          repLive.detail = 'Retour au direct';
          return repLive;
        }
        if (vid && vid.readyState >= 2) {
          if (vid.paused) { try { Promise.resolve(vid.play()).catch(function () {}); } catch (_) {} }
          return {
            ok: true,
            plateforme: platLabel,
            methode: 'deja_au_direct',
            paused: Boolean(vid.paused),
            detail: 'Direct en cours'
          };
        }
        return { ok: false, plateforme: platLabel, methode: 'live_indisponible', paused: vid ? Boolean(vid.paused) : null };
      }

      return { ok: false, plateforme: platLabel, methode: 'action_inconnue', paused: vid ? Boolean(vid.paused) : null };
    };

    window.addEventListener('message', async function (ev) {
      const d = ev && ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'nm_ltv_audio') {
        const v = Math.max(0, Math.min(100, Number(d.volume)));
        _audioDemande = {
          volume: Number.isFinite(v) ? v : 80,
          muted: Boolean(d.muted)
        };
        appliquerAudioSurVideos();
      } else if (d.type === 'nm_ltv_cmd' && d.action) {
        const res = await executerCommandeDirecte(String(d.action), d.secondes);
        const ack = {
          type: 'nm_ltv_cmd_ack',
          reqId: d.reqId || '',
          ok: Boolean(res && res.ok),
          paused: res ? res.paused : null,
          currentTime: res ? res.currentTime : null,
          methode: res ? (res.methode || '') : '',
          detail: res ? (res.detail || '') : ''
        };
        try {
          if (ev.source && typeof ev.source.postMessage === 'function') {
            ev.source.postMessage(ack, '*');
          } else {
            window.parent.postMessage(ack, '*');
          }
        } catch (_) {
          try { window.parent.postMessage(ack, '*'); } catch (_) {}
        }
      }
    });

    const forcerBloc100 = function (el) {
      if (!el || el === document.body || el === document.documentElement) return;
      el.style.setProperty('width', '100%', 'important');
      el.style.setProperty('height', '100%', 'important');
      el.style.setProperty('top', '0', 'important');
      el.style.setProperty('left', '0', 'important');
      el.style.setProperty('right', '0', 'important');
      el.style.setProperty('bottom', '0', 'important');
      el.style.setProperty('max-width', '100%', 'important');
      el.style.setProperty('max-height', '100%', 'important');
      el.style.setProperty('margin', '0', 'important');
      el.style.setProperty('padding', '0', 'important');
    };

    const calerLecteurPleinCadre = function () {
      if (_enCoursCalage) return;
      _enCoursCalage = true;
      try {
        fermerCookies();
        const vid = document.querySelector('video');
        if (!vid) return;
        const cont = vid.closest('[id^="oneplayer-container"], .shaka-video-container, [class*="player" i], [class*="video" i], [data-testid*="player" i], main, section') || vid.parentElement;

        // Annuler les hauteurs/décalages inline (ex. height: 142.2px; top: 4.1px;) sur tous les ancêtres intermédiaires jusqu'au conteneur lecteur
        let cur = vid.parentElement;
        while (cur && cur !== cont && cur !== document.body && cur !== document.documentElement) {
          forcerBloc100(cur);
          cur = cur.parentElement;
        }

        if (cont && cont !== document.body && cont !== document.documentElement) {
          cont.style.setProperty('position', 'fixed', 'important');
          cont.style.setProperty('inset', '0', 'important');
          cont.style.setProperty('width', '100vw', 'important');
          cont.style.setProperty('height', '100vh', 'important');
          cont.style.setProperty('max-width', '100vw', 'important');
          cont.style.setProperty('max-height', '100vh', 'important');
          cont.style.setProperty('margin', '0', 'important');
          cont.style.setProperty('padding', '0', 'important');
          cont.style.setProperty('overflow', 'hidden', 'important');
          cont.style.setProperty('z-index', '2147483000', 'important');
          cont.style.setProperty('background', '#000000', 'important');
        }

        vid.style.setProperty('position', 'absolute', 'important');
        vid.style.setProperty('inset', '0', 'important');
        vid.style.setProperty('top', '0', 'important');
        vid.style.setProperty('left', '0', 'important');
        vid.style.setProperty('width', '100%', 'important');
        vid.style.setProperty('height', '100%', 'important');
        vid.style.setProperty('max-width', '100%', 'important');
        vid.style.setProperty('max-height', '100%', 'important');
        vid.style.setProperty('object-fit', 'cover', 'important');

        if (!_obsStyle) {
          _obsStyle = new MutationObserver(function () {
            if (!_enCoursCalage) calerLecteurPleinCadre();
          });
          let cibleObs = vid;
          while (cibleObs && cibleObs !== document.body) {
            _obsStyle.observe(cibleObs, { attributes: true, attributeFilter: ['style'] });
            if (cibleObs === cont) break;
            cibleObs = cibleObs.parentElement;
          }
        }

        if (!_resizeEnvoye) {
          _resizeEnvoye = true;
          try { window.dispatchEvent(new Event('resize')); } catch (_) {}
        }

        if (vid.paused && !document.documentElement.dataset.nmUserPaused) {
          vid.play().catch(function () {
            const playBtn = document.querySelector('button[aria-label*="Lecture" i], button[aria-label*="Play" i], [data-testid*="play" i]');
            if (playBtn && playBtn.offsetParent !== null) {
              try { playBtn.click(); } catch (_) {}
            }
          });
        }
        if (_audioDemande) {
          appliquerAudioSurVideos();
        }
      } finally {
        setTimeout(function () { _enCoursCalage = false; }, 0);
      }
    };

    calerLecteurPleinCadre();
    let nbPasses = 0;
    const timerEmbed = setInterval(function () {
      nbPasses++;
      calerLecteurPleinCadre();
      if (nbPasses >= 30) clearInterval(timerEmbed);
    }, 500);
  }

  // ===========================================================================
  // 2. OUVERTURE AUTOMATIQUE DU MENU « ENREGISTRER CE PROGRAMME » SUR FREE TV
  // ===========================================================================
  if (modeAutoRec) {
    let cliqueEnregistrer = false;
    let essaisRec = 0;
    let termine = false;
    let observer = null;

    function nettoyerParametreAutoRec() {
      try {
        const u = new URL(location.href);
        u.searchParams.delete('nm_auto_rec');
        if (u.hash && /nm_auto_rec=1/i.test(u.hash)) {
          const h = u.hash.replace(/[&#?]?nm_auto_rec=1/gi, '');
          u.hash = (h && h !== '#') ? h : '';
        }
        history.replaceState(null, '', u.toString());
      } catch (_) {}
    }

    function arreterSurveillanceRec() {
      termine = true;
      if (observer) {
        try { observer.disconnect(); } catch (_) {}
        observer = null;
      }
      nettoyerParametreAutoRec();
    }

    function estModaleEnregistrementOuverte() {
      const candidats = document.querySelectorAll('[role="dialog"], .modal, [class*="modal" i], [class*="dialog" i]');
      for (let i = 0; i < candidats.length; i++) {
        const el = candidats[i];
        if (el.offsetParent === null) continue;
        const txt = (el.innerText || el.textContent || '');
        if (/enregistrer ce programme|marge avant le programme|marge apr[eè]s le programme/i.test(txt)) {
          return el;
        }
      }
      const txtBody = document.body ? (document.body.innerText || '') : '';
      return /enregistrer ce programme/i.test(txtBody) && /marge avant le programme/i.test(txtBody);
    }

    function dansModale(el) {
      return Boolean(el && el.closest && el.closest('[role="dialog"], .modal, [class*="modal" i], [class*="dialog" i]'));
    }

    function verifierEtDeclencher() {
      if (termine) return;
      fermerCookies();

      // Si la modale « Enregistrer ce programme » (Image 6) est déjà ouverte : mission accomplie, l'utilisateur valide
      if (estModaleEnregistrementOuverte()) {
        arreterSurveillanceRec();
        return;
      }

      if (cliqueEnregistrer) return;

      const candidats = Array.from(document.querySelectorAll('button, [role="button"], a'));

      // Vérifier si le programme est déjà programmé / enregistré (pour ne jamais annuler par mégarde)
      const dejaEnr = candidats.find(function (el) {
        if (el.offsetParent === null || dansModale(el)) return false;
        const txt = (el.innerText || el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
        return /^(supprimer l['’]enregistrement|annuler l['’]enregistrement|ne plus enregistrer|d[ée]j[àa] enregistr[ée]|programm[ée])$/i.test(txt);
      });
      if (dejaEnr) {
        afficherToastNB('✓ Déjà programmé / enregistré sur Free TV');
        arreterSurveillanceRec();
        return;
      }

      // Chercher le bouton natif « Enregistrer » sur la fiche de diffusion Free TV (ou lecteur)
      let cible = candidats.find(function (el) {
        if (el.disabled || el.offsetParent === null || dansModale(el)) return false;
        const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
        const aria = (el.getAttribute('aria-label') || '').trim();
        const ttl = (el.getAttribute('title') || '').trim();
        return /^enregistrer$/i.test(txt) || /^enregistrer\b/i.test(aria) || /^enregistrer\b/i.test(ttl);
      });

      if (!cible) {
        cible = candidats.find(function (el) {
          if (el.disabled || el.offsetParent === null || dansModale(el)) return false;
          const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
          const dt = (el.getAttribute('data-testid') || el.className || '').toString();
          return (/^enregistrer le programme$/i.test(txt) || /record|enregistr/i.test(dt)) && !/supprimer|annuler|mes enregistrements/i.test(txt);
        });
      }

      if (cible) {
        cliqueEnregistrer = true;
        try {
          cible.scrollIntoView({ block: 'center', behavior: 'instant' });
        } catch (_) {}
        try {
          cible.click();
        } catch (_) {
          cible.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        }
      }
    }

    const timerRec = setInterval(function () {
      essaisRec++;
      verifierEtDeclencher();
      if (termine || essaisRec >= 70) {
        clearInterval(timerRec);
        if (!termine) arreterSurveillanceRec();
      }
    }, 250);

    try {
      if (document.body) {
        observer = new MutationObserver(function () {
          verifierEtDeclencher();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    } catch (_) {}
  }
})();
