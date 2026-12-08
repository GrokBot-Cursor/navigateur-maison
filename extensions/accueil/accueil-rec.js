// ==============================================================================
// Enregistrement d'écran de la page d'accueil (REC) + Option floutage IP & Login
// - Permet d'enregistrer toute la page d'accueil ou une zone tracée (chrono 5s, .webm)
// - Permet de flouter en direct l'adresse IP en haut et le Login / Profil
// - Ne touche pas au module micro
// ==============================================================================

(function () {
  'use strict';

  const CLE_FLOUTER_IP = 'nm_accueil_flouter_ip_v1';
  const CLE_FLOUTER_LOGIN = 'nm_accueil_flouter_login_v1';

  const SVG_REC = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/></svg>';
  const SVG_STOP = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

  const $ = (id) => document.getElementById(id);

  function lireBoolLocal(cle, def) {
    try {
      const v = localStorage.getItem(cle);
      if (v === null) return def;
      return v === '1' || v === 'true';
    } catch (_) {
      return def;
    }
  }

  function sauverBoolLocal(cle, val) {
    try { localStorage.setItem(cle, val ? '1' : '0'); } catch (_) {}
  }

  function afficherToastRec(msg) {
    let t = $('accueil-rec-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'accueil-rec-toast';
      t.className = 'accueil-rec-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(t._tm);
    t._tm = setTimeout(() => t.classList.remove('visible'), 3000);
  }

  function initialiserRecAccueil() {
    const wrap = $('accueil-rec-wrap');
    const btnRec = $('btn-accueil-rec');
    const menu = $('menu-accueil-rec');
    const chkIp = $('chk-rec-flouter-ip');
    const chkLogin = $('chk-rec-flouter-login');
    const btnPlein = $('btn-accueil-rec-plein');
    const btnZone = $('btn-accueil-rec-zone');
    const zoneOverlay = $('accueil-rec-zone-overlay');
    const zoneBox = $('accueil-rec-zone-box');
    const zoneDim = $('accueil-rec-zone-dim');
    const cdOverlay = $('accueil-rec-countdown-overlay');
    const cdNum = $('accueil-rec-countdown-num');
    const cdTxt = $('accueil-rec-countdown-txt');
    const cdCancel = $('accueil-rec-countdown-cancel');

    if (!btnRec || !menu) return;

    // ---- Floutage IP (bandeau + toutes IPv4 & IPv6 de la page) & Login ----
    let flouterIp = lireBoolLocal(CLE_FLOUTER_IP, false);
    let flouterLogin = lireBoolLocal(CLE_FLOUTER_LOGIN, false);

    const RE_IPV4_IPV6 = /((?:\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}(?:\/\d{1,2})?\b)|(?:\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{0,4}(?:\/\d{1,3})?\b)|(?:\b[0-9a-fA-F]{1,4}::[0-9a-fA-F:]*(?:\/\d{1,3})?\b))/g;
    let obsIp = null;
    let timerScanIp = null;

    function flouterIpsDansRacine(racine) {
      if (!racine) return;
      const walker = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, null);
      const aTraiter = [];
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (!p || p.classList.contains('nm-ip-sensible')) continue;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'OPTION') continue;
        const txt = n.nodeValue || '';
        if (txt.length < 7) continue;
        RE_IPV4_IPV6.lastIndex = 0;
        if (RE_IPV4_IPV6.test(txt)) aTraiter.push(n);
      }
      aTraiter.forEach(function (node) {
        const txt = node.nodeValue || '';
        RE_IPV4_IPV6.lastIndex = 0;
        const frag = document.createDocumentFragment();
        let dernier = 0;
        let m;
        while ((m = RE_IPV4_IPV6.exec(txt)) !== null) {
          if (m.index > dernier) frag.appendChild(document.createTextNode(txt.slice(dernier, m.index)));
          const sp = document.createElement('span');
          sp.className = 'nm-ip-sensible';
          sp.textContent = m[0];
          frag.appendChild(sp);
          dernier = m.index + m[0].length;
        }
        if (dernier < txt.length) frag.appendChild(document.createTextNode(txt.slice(dernier)));
        if (node.parentNode) node.parentNode.replaceChild(frag, node);
      });
    }

    function planifierScanIps() {
      if (!flouterIp) return;
      if (timerScanIp) return;
      timerScanIp = setTimeout(function () {
        timerScanIp = null;
        if (!flouterIp) return;
        flouterIpsDansRacine(document.querySelector('main'));
        flouterIpsDansRacine($('popover-ip-vpn'));
      }, 150);
    }

    function assurerObservateurIps() {
      if (flouterIp && !obsIp) {
        const cible = document.querySelector('main') || document.body;
        obsIp = new MutationObserver(planifierScanIps);
        obsIp.observe(cible, { childList: true, subtree: true, characterData: true });
      } else if (!flouterIp && obsIp) {
        obsIp.disconnect();
        obsIp = null;
      }
    }

    function appliquerFloutage() {
      document.body.classList.toggle('nm-flouter-ip', flouterIp);
      document.body.classList.toggle('nm-flouter-login', flouterLogin);
      if (chkIp) chkIp.checked = flouterIp;
      if (chkLogin) chkLogin.checked = flouterLogin;
      btnRec.classList.toggle('floutage-actif', flouterIp || flouterLogin);
      assurerObservateurIps();
      if (flouterIp) planifierScanIps();
    }

    appliquerFloutage();

    if (chkIp) {
      chkIp.addEventListener('change', () => {
        flouterIp = Boolean(chkIp.checked);
        sauverBoolLocal(CLE_FLOUTER_IP, flouterIp);
        appliquerFloutage();
      });
    }
    if (chkLogin) {
      chkLogin.addEventListener('change', () => {
        flouterLogin = Boolean(chkLogin.checked);
        sauverBoolLocal(CLE_FLOUTER_LOGIN, flouterLogin);
        appliquerFloutage();
      });
    }
    const btnRecRoutines = $('btn-accueil-rec-routines');
    if (btnRecRoutines) {
      btnRecRoutines.addEventListener('click', () => {
        menu.hidden = true;
        const item = document.querySelector('.menu-gauche-liste .item[data-vue="routines"]');
        if (item) {
          item.click();
        } else {
          document.querySelectorAll('main > section').forEach((s) => {
            s.hidden = (s.id !== 'vue-routines');
          });
          if (window.RoutinesUI) window.RoutinesUI.chargerListe();
        }
      });
    }

    // ---- État d'enregistrement ----
    let recInstance = null;
    let recStream = null;
    let recChunks = [];
    let recTimer = null;
    let recSec = 0;
    let cropAnimId = null;
    let hiddenVideo = null;
    let countdownTimer = null;

    function fermerMenu() {
      menu.hidden = true;
      btnRec.setAttribute('aria-expanded', 'false');
    }

    function fmtRec(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return m + ':' + s;
    }

    function stopRec() {
      if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
      }
      if (cdOverlay) cdOverlay.hidden = true;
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
        recStream.getTracks().forEach((t) => t.stop());
      }
      clearInterval(recTimer);
      recInstance = null;
      recStream = null;
      recSec = 0;
      btnRec.classList.remove('en-cours');
      btnRec.innerHTML = SVG_REC + '<span class="accueil-rec-lbl">REC</span>';
      btnRec.title = 'Enregistrer la page d’accueil (chrono 5s) & floutage IP/Login · Clic droit = zone';
    }

    function lancerCompteARebours(secondes, labelMode) {
      return new Promise((resolve) => {
        if (!cdOverlay || !cdNum) {
          resolve(true);
          return;
        }
        let restant = secondes;
        cdNum.textContent = String(restant);
        if (cdTxt) cdTxt.textContent = labelMode + ' dans ' + restant + 's…';
        cdOverlay.hidden = false;

        const onCancel = () => {
          clearInterval(countdownTimer);
          countdownTimer = null;
          cdOverlay.hidden = true;
          if (cdCancel) cdCancel.removeEventListener('click', onCancel);
          resolve(false);
        };
        if (cdCancel) cdCancel.addEventListener('click', onCancel);

        countdownTimer = setInterval(() => {
          restant -= 1;
          if (restant <= 0) {
            clearInterval(countdownTimer);
            countdownTimer = null;
            cdOverlay.hidden = true;
            if (cdCancel) cdCancel.removeEventListener('click', onCancel);
            resolve(true);
          } else {
            cdNum.textContent = String(restant);
            if (cdTxt) cdTxt.textContent = labelMode + ' dans ' + restant + 's…';
          }
        }, 1000);
      });
    }

    async function startRec(cropRect, labelCapture) {
      fermerMenu();
      try {
        recStream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 60 } },
          audio: true,
          preferCurrentTab: true
        });

        const vTrack = recStream.getVideoTracks()[0];
        if (vTrack) vTrack.onended = stopRec;

        const okGo = await lancerCompteARebours(5, labelCapture || (cropRect ? 'Capture de la zone' : 'Capture de la page d’accueil'));
        if (!okGo || !recStream) {
          stopRec();
          afficherToastRec('Enregistrement annulé');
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
          canvas.width = sw % 2 === 0 ? sw : Math.max(2, sw - 1);
          canvas.height = sh % 2 === 0 ? sh : Math.max(2, sh - 1);
          const ctx = canvas.getContext('2d');

          const drawLoop = () => {
            if (!hiddenVideo || hiddenVideo.paused || hiddenVideo.ended) return;
            ctx.drawImage(hiddenVideo, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
            cropAnimId = requestAnimationFrame(drawLoop);
          };
          drawLoop();

          const canvasStream = canvas.captureStream(60);
          recStream.getAudioTracks().forEach((t) => canvasStream.addTrack(t));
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

        recInstance.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) recChunks.push(e.data);
        };

        recInstance.onstop = () => {
          if (!recChunks.length) return;
          const blob = new Blob(recChunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const dateStr = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
          const suffixeZone = cropRect ? '-zone' : '';
          a.href = url;
          a.download = 'capture-accueil' + suffixeZone + '-' + dateStr + '.webm';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          afficherToastRec(cropRect ? '✓ Vidéo de la zone sauvegardée (.webm)' : '✓ Vidéo de la page d’accueil sauvegardée (.webm)');
        };

        recInstance.start(1000);
        btnRec.classList.add('en-cours');
        btnRec.innerHTML = SVG_STOP + '<span class="accueil-rec-lbl">00:00</span>';
        btnRec.title = 'Enregistrement en cours — cliquer pour arrêter et télécharger';

        recTimer = setInterval(() => {
          recSec++;
          const lbl = btnRec.querySelector('.accueil-rec-lbl');
          if (lbl) lbl.textContent = fmtRec(recSec);
        }, 1000);
      } catch (err) {
        stopRec();
        if (err && err.name !== 'NotAllowedError') {
          afficherToastRec('⚠ Capture impossible : ' + (err.message || 'erreur'));
        }
      }
    }

    function selectionnerZoneEtEnregistrer() {
      fermerMenu();
      if (!zoneOverlay || !zoneBox) return;
      zoneOverlay.hidden = false;
      zoneBox.style.display = 'none';

      let startX = 0, startY = 0, selecting = false;

      const cleanup = () => {
        zoneOverlay.hidden = true;
        zoneBox.style.display = 'none';
        zoneOverlay.removeEventListener('mousedown', onDown);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onKey);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') {
          cleanup();
          afficherToastRec('Sélection de zone annulée');
        }
      };

      const onDown = (e) => {
        if (e.button !== 0) return;
        selecting = true;
        startX = e.clientX;
        startY = e.clientY;
        zoneBox.style.left = startX + 'px';
        zoneBox.style.top = startY + 'px';
        zoneBox.style.width = '0px';
        zoneBox.style.height = '0px';
        zoneBox.style.display = 'block';
      };

      const onMove = (e) => {
        if (!selecting) return;
        const x = Math.min(startX, e.clientX);
        const y = Math.min(startY, e.clientY);
        const w = Math.abs(e.clientX - startX);
        const h = Math.abs(e.clientY - startY);
        zoneBox.style.left = x + 'px';
        zoneBox.style.top = y + 'px';
        zoneBox.style.width = w + 'px';
        zoneBox.style.height = h + 'px';
        if (zoneDim) zoneDim.textContent = Math.round(w) + ' × ' + Math.round(h) + ' px';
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
          afficherToastRec('Zone trop petite (minimum 30×30 px)');
        }
      };

      zoneOverlay.addEventListener('mousedown', onDown);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      window.addEventListener('keydown', onKey);
    }

    btnRec.addEventListener('click', (e) => {
      e.stopPropagation();
      if ((recInstance && recInstance.state === 'recording') || countdownTimer) {
        stopRec();
        return;
      }
      if (e.shiftKey) {
        selectionnerZoneEtEnregistrer();
        return;
      }
      const seraOuvert = menu.hidden;
      menu.hidden = !seraOuvert;
      btnRec.setAttribute('aria-expanded', seraOuvert ? 'true' : 'false');
    });

    btnRec.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if ((recInstance && recInstance.state === 'recording') || countdownTimer) {
        stopRec();
        return;
      }
      selectionnerZoneEtEnregistrer();
    });

    if (btnPlein) {
      btnPlein.addEventListener('click', () => startRec(null, 'Capture de la page d’accueil'));
    }
    if (btnZone) {
      btnZone.addEventListener('click', selectionnerZoneEtEnregistrer);
    }

    document.addEventListener('click', (e) => {
      if (!menu.hidden && wrap && !wrap.contains(e.target)) {
        fermerMenu();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) fermerMenu();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiserRecAccueil);
  } else {
    initialiserRecAccueil();
  }
})();
