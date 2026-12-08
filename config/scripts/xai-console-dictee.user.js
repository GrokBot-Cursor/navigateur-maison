// ==UserScript==
// @name         Console xAI Voice — Dictée micro FR (Whisper local)
// @namespace    NavigateurMaison
// @version      1.0.0
// @description  Ajoute un bouton « 🎙 Dicter » dans la zone de texte de la page Voice (Text to Speech) de console.x.ai. Même dictée locale que le module commentaire YouTube (Faster-Whisper via /voix/transcrire-b64), insertion à la position du curseur.
// @author       Navigateur Maison
// @match        https://console.x.ai/*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';
  if (window.__nmXaiDicteeInit) return;
  window.__nmXaiDicteeInit = true;

  const SERVICE_URL = 'http://127.0.0.1:9223';
  const LANGUE = 'fr-FR';
  const DUREE_MAX_MS = 90000;
  const ID_HOTE = 'nm-xai-dictee-hote';

  // Appel au service local, identique au module YouTube (GM_xmlhttpRequest via le service worker de l'extension)
  function appelServiceLocal(chemin, donnees, delai) {
    return new Promise(function (resolve, reject) {
      const urlCible = SERVICE_URL + chemin;
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'POST',
          url: urlCible,
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify(donnees),
          timeout: delai || 35000,
          onload: function (res) {
            try {
              const json = JSON.parse(res.responseText || '{}');
              if (res.status >= 200 && res.status < 300) resolve(json);
              else reject(new Error(json.erreur || ('HTTP ' + res.status)));
            } catch (err) {
              reject(new Error('Réponse invalide du service local (HTTP ' + res.status + ')'));
            }
          },
          onerror: function (err) {
            reject(new Error((err && (err.error || err.statusText)) || 'Service local injoignable'));
          },
          ontimeout: function () {
            reject(new Error('Délai dépassé'));
          }
        });
      } else {
        fetch(urlCible, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(donnees)
        }).then(function (r) { return r.json(); }).then(resolve).catch(reject);
      }
    });
  }

  // Encodage WAV 16 kHz mono en base64 (copie du module YouTube, attendu par Faster-Whisper)
  function encoderWav16kBase64(chunks, sampleRateOrig) {
    let total = 0;
    for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
    if (!total) return '';
    const mono = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < chunks.length; i++) {
      mono.set(chunks[i], off);
      off += chunks[i].length;
    }
    const cibleHz = 16000;
    const ratio = (sampleRateOrig || 48000) / cibleHz;
    const nbEch = Math.max(1, Math.round(mono.length / ratio));
    const pcm = new Int16Array(nbEch);
    for (let i = 0; i < nbEch; i++) {
      const idx = Math.min(mono.length - 1, Math.floor(i * ratio));
      const s = Math.max(-1, Math.min(1, mono[idx]));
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
    view.setUint32(24, cibleHz, true);
    view.setUint32(28, cibleHz * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ecrireStr(36, 'data');
    view.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, pcm[i], true);
    const octets = new Uint8Array(buf);
    let bin = '';
    const pas = 0x8000;
    for (let i = 0; i < octets.length; i += pas) {
      bin += String.fromCharCode.apply(null, octets.subarray(i, i + pas));
    }
    return btoa(bin);
  }

  // ---------------------------------------------------------------- repérage de la zone de texte
  function estPageVoice() {
    return /\/voice\b/i.test(location.pathname);
  }

  function visible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 80 && r.height > 30;
  }

  function trouverZone() {
    if (!estPageVoice()) return null;
    const cands = Array.from(document.querySelectorAll('textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]'))
      .filter(function (el) { return !el.closest('#' + ID_HOTE) && visible(el); });
    if (!cands.length) return null;
    const parPlaceholder = cands.find(function (el) {
      const ph = (el.getAttribute('placeholder') || el.getAttribute('data-placeholder') || el.getAttribute('aria-placeholder') || '').toLowerCase();
      return ph.indexOf('convert') !== -1 || ph.indexOf('enter text') !== -1;
    });
    if (parPlaceholder) return parPlaceholder;
    // Repli : la plus grande zone de saisie de la page Voice
    cands.sort(function (a, b) {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return (rb.width * rb.height) - (ra.width * ra.height);
    });
    return cands[0];
  }

  // ---------------------------------------------------------------- insertion compatible React
  let dernierCurseur = null; // { el, debut, fin, range }

  function memoriserCurseur(el) {
    if (!el) return;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      dernierCurseur = { el: el, debut: el.selectionStart, fin: el.selectionEnd, range: null };
    } else {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
        dernierCurseur = { el: el, debut: null, fin: null, range: sel.getRangeAt(0).cloneRange() };
      }
    }
  }

  function avecEspaces(avant, texte, apres) {
    let t = texte;
    if (avant && !/\s$/.test(avant)) t = ' ' + t;
    if (apres && !/^\s/.test(apres) && !/^[.,;:!?)]/.test(apres)) t = t + ' ';
    return t;
  }

  function insererTexte(el, texte) {
    if (!el || !texte) return false;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const val = el.value || '';
      let debut = val.length, fin = val.length;
      if (dernierCurseur && dernierCurseur.el === el && typeof dernierCurseur.debut === 'number') {
        debut = Math.min(dernierCurseur.debut, val.length);
        fin = Math.min(dernierCurseur.fin, val.length);
      }
      const aInserer = avecEspaces(val.slice(0, debut), texte, val.slice(fin));
      const nouveau = val.slice(0, debut) + aInserer + val.slice(fin);
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) desc.set.call(el, nouveau); else el.value = nouveau;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      const pos = debut + aInserer.length;
      try { el.focus(); el.setSelectionRange(pos, pos); } catch (_) {}
      dernierCurseur = { el: el, debut: pos, fin: pos, range: null };
      return true;
    }
    // contenteditable (ProseMirror, Lexical, etc.)
    el.focus();
    const sel = window.getSelection();
    if (dernierCurseur && dernierCurseur.el === el && dernierCurseur.range) {
      sel.removeAllRanges();
      sel.addRange(dernierCurseur.range);
    } else if (!sel.rangeCount || !el.contains(sel.anchorNode)) {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    const plein = (el.innerText || '').replace(/\n$/, '');
    const t = plein ? ' ' + texte : texte;
    let ok = false;
    try { ok = document.execCommand('insertText', false, t); } catch (_) {}
    if (!ok) {
      el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: t }));
      el.textContent = (el.textContent || '') + t;
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: t }));
    }
    memoriserCurseur(el);
    return true;
  }

  // ---------------------------------------------------------------- interface (même style que le bouton YouTube)
  const style = document.createElement('style');
  style.textContent = `
    #${ID_HOTE} { position: fixed; z-index: 2147483000; display: none; flex-direction: column; align-items: flex-end; gap: 3px; pointer-events: none; font-family: inherit; }
    #${ID_HOTE} .nm-xd-btn { pointer-events: auto; background: #2f3336; border: 1px solid #3f444a; color: #fff; border-radius: 9999px; padding: 3px 9px; font-size: 11.5px; font-weight: 600; cursor: pointer; line-height: 1.4; transition: all 0.2s ease; box-shadow: 0 1px 4px rgba(0,0,0,.35); }
    #${ID_HOTE} .nm-xd-btn:hover { background: #3f444a; }
    #${ID_HOTE} .nm-xd-btn.ecoute { background: #dc2626; border-color: #ef4444; animation: nmXdPulse 1.2s ease-in-out infinite; }
    #${ID_HOTE} .nm-xd-btn:disabled { opacity: .8; cursor: progress; }
    #${ID_HOTE} .nm-xd-statut { pointer-events: none; font-size: 11px; color: #9ca3af; background: rgba(0,0,0,.75); border-radius: 6px; padding: 2px 6px; max-width: 320px; text-align: right; }
    #${ID_HOTE} .nm-xd-statut:empty { display: none; }
    @keyframes nmXdPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(220,38,38,.6); } 50% { box-shadow: 0 0 0 6px rgba(220,38,38,0); } }
  `;
  (document.head || document.documentElement).appendChild(style);

  let hote = null, btn = null, statut = null, zoneCible = null;
  let dicteeEtat = null;
  let minuterieStatut = null;

  function afficherStatut(txt, effacerApresMs) {
    if (!statut) return;
    statut.textContent = txt || '';
    if (minuterieStatut) clearTimeout(minuterieStatut);
    minuterieStatut = null;
    if (effacerApresMs) minuterieStatut = setTimeout(function () { if (statut) statut.textContent = ''; }, effacerApresMs);
  }

  function creerHote() {
    if (hote && hote.isConnected) return;
    hote = document.createElement('div');
    hote.id = ID_HOTE;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nm-xd-btn';
    btn.textContent = '🎙 Dicter';
    btn.title = 'Dicter le texte à la voix (reconnaissance vocale locale, français)';
    statut = document.createElement('div');
    statut.className = 'nm-xd-statut';
    hote.appendChild(btn);
    hote.appendChild(statut);
    // Garde le focus et le curseur dans la zone de texte au clic
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('click', basculerDictee);
    document.documentElement.appendChild(hote);
  }

  function positionner() {
    const z = trouverZone();
    if (z !== zoneCible) {
      if (zoneCible && dicteeEtat) {
        // la zone a été re-rendue : on garde la dictée, on suivra la nouvelle zone
      }
      zoneCible = z;
      if (z) brancherZone(z);
    }
    if (!z && !dicteeEtat) {
      if (hote) hote.style.display = 'none';
      return;
    }
    creerHote();
    if (!z) return;
    const r = z.getBoundingClientRect();
    hote.style.display = 'flex';
    hote.style.left = 'auto';
    hote.style.top = 'auto';
    hote.style.right = Math.max(4, window.innerWidth - r.right + 10) + 'px';
    hote.style.bottom = Math.max(4, window.innerHeight - r.bottom + 10) + 'px';
  }

  function brancherZone(z) {
    if (z.__nmXdBranche) return;
    z.__nmXdBranche = true;
    const maj = function () { memoriserCurseur(z); };
    ['keyup', 'mouseup', 'select', 'input', 'focus'].forEach(function (ev) { z.addEventListener(ev, maj, true); });
  }

  function arreterDictee(transcrire) {
    if (!dicteeEtat) return;
    const st = dicteeEtat;
    dicteeEtat = null;
    if (st.timerMax) clearTimeout(st.timerMax);
    if (st.timerChrono) clearInterval(st.timerChrono);
    try { if (st.proc) st.proc.disconnect(); } catch (_) {}
    try { if (st.src) st.src.disconnect(); } catch (_) {}
    try { if (st.stream) st.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
    try { if (st.ctx && st.ctx.state !== 'closed') st.ctx.close(); } catch (_) {}
    if (btn) btn.classList.remove('ecoute');
    if (transcrire && typeof st.onStop === 'function') st.onStop(st.chunks, st.sampleRate);
    else if (btn) btn.textContent = '🎙 Dicter';
  }

  async function basculerDictee() {
    if (dicteeEtat) {
      arreterDictee(true);
      return;
    }
    if (btn.disabled) return;
    const z = zoneCible || trouverZone();
    if (z) memoriserCurseur(z);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      afficherStatut('⚠ Accès micro indisponible sur cette page.', 6000);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const chunks = [];
      proc.onaudioprocess = function (ev) {
        chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      };
      src.connect(proc);
      proc.connect(ctx.destination);

      const debut = Date.now();
      btn.textContent = '⏹ Arrêter';
      btn.classList.add('ecoute');
      afficherStatut('● Écoute en cours… parle puis clique sur « ⏹ Arrêter ».');

      dicteeEtat = {
        stream: stream, ctx: ctx, src: src, proc: proc, chunks: chunks,
        sampleRate: ctx.sampleRate || 48000,
        timerMax: setTimeout(function () { arreterDictee(true); }, DUREE_MAX_MS),
        timerChrono: setInterval(function () {
          const s = Math.floor((Date.now() - debut) / 1000);
          afficherStatut('● Écoute en cours (' + s + ' s / ' + Math.round(DUREE_MAX_MS / 1000) + ' s)… clique sur « ⏹ Arrêter ».');
        }, 1000),
        onStop: async function (blocs, sr) {
          btn.textContent = '…';
          btn.disabled = true;
          afficherStatut('Transcription locale en cours…');
          try {
            const b64 = encoderWav16kBase64(blocs, sr);
            if (!b64) { afficherStatut('Aucun son capté.', 5000); return; }
            const rep = await appelServiceLocal('/voix/transcrire-b64', { audio_b64: b64, langue: LANGUE }, 90000);
            const texte = rep && rep.ok && rep.texte ? String(rep.texte).trim() : '';
            if (texte) {
              const cible = trouverZone() || zoneCible;
              if (cible && insererTexte(cible, texte)) {
                afficherStatut('✓ Texte dicté inséré.', 4000);
              } else {
                try { await navigator.clipboard.writeText(texte); } catch (_) {}
                afficherStatut('⚠ Zone de texte introuvable, texte copié dans le presse-papiers.', 8000);
              }
            } else {
              afficherStatut('⚠ ' + ((rep && rep.erreur) || 'Aucune parole reconnue.'), 6000);
            }
          } catch (err) {
            afficherStatut('⚠ Transcription : ' + (err.message || 'erreur'), 8000);
          } finally {
            btn.disabled = false;
            btn.textContent = '🎙 Dicter';
          }
        }
      };
    } catch (err) {
      arreterDictee(false);
      btn.textContent = '🎙 Dicter';
      afficherStatut('⚠ Micro refusé ou indisponible : ' + (err.message || 'erreur'), 8000);
    }
  }

  // ---------------------------------------------------------------- survie aux re-rendus React et navigation SPA
  let enAttente = false;
  function planifier() {
    if (enAttente) return;
    enAttente = true;
    requestAnimationFrame(function () { enAttente = false; positionner(); });
  }
  const obs = new MutationObserver(planifier);
  obs.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', planifier, true);
  window.addEventListener('scroll', planifier, true);
  window.addEventListener('popstate', planifier);
  setInterval(function () {
    if (!estPageVoice() && dicteeEtat) arreterDictee(false);
    planifier();
  }, 1000);
  planifier();
})();
