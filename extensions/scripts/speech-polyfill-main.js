// Navigateur maison — Polyfill W3C SpeechRecognition local (Faster-Whisper FR haute précision)
// Remplace window.SpeechRecognition / webkitSpeechRecognition bloqué sans clé API Google Speech
// et sélectionne automatiquement le vrai microphone physique (hors périphériques virtuels).
(function () {
  'use strict';
  if (window.__nmSpeechPolyfillInstalle) return;
  window.__nmSpeechPolyfillInstalle = true;

  const MOTIF_MICRO_VIRTUEL = /voicewave|easeus|voicemeeter|vb-audio|steam streaming|oculus|virtual desktop|cable output/i;

  let _reconActive = null;
  let _compteurRequetes = 0;
  let _piluleHote = null;

  function attendreDomPret() {
    if (document.body || document.documentElement) return Promise.resolve();
    return new Promise(function (resolve) {
      document.addEventListener('DOMContentLoaded', resolve, { once: true });
    });
  }

  function supprimerPilule() {
    if (_piluleHote && _piluleHote.parentNode) {
      try { _piluleHote.parentNode.removeChild(_piluleHote); } catch (_) {}
    }
    _piluleHote = null;
  }

  function estDomaineGoogle() {
    try {
      const h = (location.hostname || '').toLowerCase();
      return /(^|\.)google\.(com|fr)$/.test(h);
    } catch (_) {
      return false;
    }
  }

  function creerOuMajPilule(etat, detail, onEnvoyer, onAnnuler, onInsererSeul) {
    if (!document.documentElement) return;
    if (!_piluleHote || !_piluleHote.isConnected) {
      supprimerPilule();
      const hote = document.createElement('div');
      hote.id = 'nm-speech-pilule-hote';
      hote.style.cssText = 'position:fixed; bottom:20px; left:50%; transform:translateX(-50%); z-index:2147483647; pointer-events:auto; font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
      const shadow = hote.attachShadow ? hote.attachShadow({ mode: 'open' }) : hote;

      const carte = document.createElement('div');
      carte.style.cssText = 'display:flex; align-items:center; gap:8px; background:rgba(15,18,24,0.96); color:#f3f4f6; border:1px solid rgba(56,189,248,0.45); border-radius:999px; padding:8px 14px; box-shadow:0 10px 30px rgba(0,0,0,0.55); backdrop-filter:blur(10px); font-size:13px; line-height:1.2; white-space:nowrap;';

      const point = document.createElement('span');
      point.dataset.role = 'point';
      point.style.cssText = 'width:10px; height:10px; border-radius:50%; background:#ef4444; box-shadow:0 0 10px #ef4444; flex-shrink:0; display:inline-block;';

      const texte = document.createElement('span');
      texte.dataset.role = 'texte';
      texte.style.cssText = 'font-weight:600; color:#f9fafb; margin-right:2px;';

      const btnInserer = document.createElement('button');
      btnInserer.type = 'button';
      btnInserer.dataset.role = 'inserer';
      btnInserer.textContent = '✓ Insérer';
      btnInserer.title = 'Transcrire et insérer le texte dans le champ';
      btnInserer.style.cssText = 'background:rgba(16,185,129,0.22); color:#6ee7b7; border:1px solid rgba(16,185,129,0.5); border-radius:999px; padding:5px 10px; font-size:12px; font-weight:700; cursor:pointer; display:none;';

      const btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.dataset.role = 'envoyer';
      btnOk.textContent = estDomaineGoogle() ? '➤ Envoyer' : '⏹ Envoyer';
      btnOk.title = 'Arrêter l’écoute et transcrire maintenant';
      btnOk.style.cssText = 'background:#1d9bf0; color:#fff; border:none; border-radius:999px; padding:5px 11px; font-size:12px; font-weight:700; cursor:pointer;';

      const btnX = document.createElement('button');
      btnX.type = 'button';
      btnX.dataset.role = 'annuler';
      btnX.textContent = '✕';
      btnX.title = 'Annuler la dictée vocale';
      btnX.style.cssText = 'background:rgba(255,255,255,0.1); color:#e5e7eb; border:1px solid rgba(255,255,255,0.16); border-radius:999px; padding:4px 9px; font-size:12px; font-weight:700; cursor:pointer;';

      carte.appendChild(point);
      carte.appendChild(texte);
      carte.appendChild(btnInserer);
      carte.appendChild(btnOk);
      carte.appendChild(btnX);
      shadow.appendChild(carte);
      document.documentElement.appendChild(hote);
      _piluleHote = hote;
      _piluleHote.__refs = { point: point, texte: texte, btnInserer: btnInserer, btnOk: btnOk, btnX: btnX };
    }

    const refs = _piluleHote.__refs;
    if (!refs) return;
    refs.btnInserer.onclick = onInsererSeul || null;
    refs.btnOk.onclick = onEnvoyer || null;
    refs.btnX.onclick = onAnnuler || null;

    if (etat === 'ecoute') {
      refs.point.style.background = '#ef4444';
      refs.point.style.boxShadow = '0 0 10px #ef4444';
      refs.texte.textContent = detail || '🎙️ Écoute…';
      refs.btnInserer.style.display = onInsererSeul ? 'inline-block' : 'none';
      refs.btnOk.style.display = 'inline-block';
      refs.btnX.style.display = 'inline-block';
    } else if (etat === 'transcription') {
      refs.point.style.background = '#38bdf8';
      refs.point.style.boxShadow = '0 0 10px #38bdf8';
      refs.texte.textContent = detail || '⏳ Transcription FR (Whisper)…';
      refs.btnInserer.style.display = 'none';
      refs.btnOk.style.display = 'none';
      refs.btnX.style.display = 'inline-block';
    } else if (etat === 'erreur') {
      refs.point.style.background = '#f59e0b';
      refs.point.style.boxShadow = '0 0 8px #f59e0b';
      refs.texte.textContent = detail || 'Microphone indisponible';
      refs.btnInserer.style.display = 'none';
      refs.btnOk.style.display = 'none';
      refs.btnX.style.display = 'inline-block';
    }
  }

  async function choisirContraintesMicro() {
    const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devs = await navigator.mediaDevices.enumerateDevices();
        const entrees = (devs || []).filter(function (d) { return d && d.kind === 'audioinput'; });
        const physique = entrees.find(function (d) {
          if (!d.deviceId || d.deviceId === 'default' || d.deviceId === 'communications') return false;
          const lbl = (d.label || '').trim();
          if (!lbl) return false;
          return !MOTIF_MICRO_VIRTUEL.test(lbl);
        });
        if (physique && physique.deviceId) {
          return { audio: Object.assign({ deviceId: { ideal: physique.deviceId } }, base) };
        }
      }
    } catch (_) {}
    return { audio: base };
  }

  function reechantillonnerPcm16k(chunks, tauxOrig) {
    let total = 0;
    for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
    if (!total) return new Float32Array(0);
    const mono = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < chunks.length; i++) {
      mono.set(chunks[i], off);
      off += chunks[i].length;
    }
    if (!tauxOrig || tauxOrig === 16000) return mono;
    const ratio = tauxOrig / 16000;
    const nOut = Math.max(1, Math.round(total / ratio));
    const out = new Float32Array(nOut);
    for (let i = 0; i < nOut; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = mono[idx] || 0;
      const b = mono[Math.min(idx + 1, total - 1)] || 0;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  function encoderWavPcm16(pcm, taux) {
    const dataLen = pcm.length * 2;
    const buf = new ArrayBuffer(44 + dataLen);
    const view = new DataView(buf);
    function ws(o, s) { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); }
    ws(0, 'RIFF');
    view.setUint32(4, 36 + dataLen, true);
    ws(8, 'WAVE');
    ws(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, taux, true);
    view.setUint32(28, taux * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ws(36, 'data');
    view.setUint32(40, dataLen, true);
    let offset = 44;
    for (let i = 0; i < pcm.length; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      offset += 2;
    }
    return new Uint8Array(buf);
  }

  function octetsEnBase64(u8) {
    const morceaux = [];
    const pas = 0x8000;
    for (let i = 0; i < u8.length; i += pas) {
      morceaux.push(String.fromCharCode.apply(null, u8.subarray(i, i + pas)));
    }
    return btoa(morceaux.join(''));
  }

  function transcrireViaBridge(wavOctets, langue) {
    return new Promise(function (resolve) {
      const id = 'nm_sr_' + Date.now() + '_' + (++_compteurRequetes);
      const timer = setTimeout(function () {
        window.removeEventListener('message', onMsg);
        resolve({ ok: false, erreur: 'Délai de transcription dépassé.' });
      }, 25000);

      function onMsg(ev) {
        if (!ev.data || ev.data.type !== 'NM_SR_RESULTAT' || ev.data.id !== id) return;
        if (ev.source !== window && ev.source !== window.parent) return;
        clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        resolve({ ok: Boolean(ev.data.ok), texte: ev.data.texte || '', erreur: ev.data.erreur || '' });
      }

      window.addEventListener('message', onMsg);
      const payload = {
        type: 'NM_SR_TRANSCRIRE',
        id: id,
        audioB64: octetsEnBase64(wavOctets),
        langue: langue || 'fr-FR'
      };
      // Pont double : onglet normal (bridge ISOLATED) + iframe encapsulée dans Accueil (window.parent)
      window.postMessage(payload, '*');
      try {
        if (window.self !== window.top && window.parent) {
          window.parent.postMessage(payload, '*');
        }
      } catch (_) {}
    });
  }

  function construireResultatsW3C(texte) {
    const alt = { transcript: texte, confidence: 0.96 };
    const result = {
      0: alt,
      length: 1,
      isFinal: true,
      item: function (idx) { return idx === 0 ? alt : null; }
    };
    return {
      0: result,
      length: 1,
      item: function (idx) { return idx === 0 ? result : null; }
    };
  }

  class NmSpeechRecognition extends EventTarget {
    constructor() {
      super();
      this.lang = (document.documentElement && document.documentElement.lang) || navigator.language || 'fr-FR';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.grammars = null;

      this.onstart = null;
      this.onaudiostart = null;
      this.onsoundstart = null;
      this.onspeechstart = null;
      this.onresult = null;
      this.onspeechend = null;
      this.onaudioend = null;
      this.onerror = null;
      this.onnomatch = null;
      this.onend = null;

      this._etat = 'inactif'; // inactif | ecoute | transcription
      this._stream = null;
      this._ctx = null;
      this._src = null;
      this._proc = null;
      this._gain = null;
      this._chunks = [];
      this._taux = 48000;
      this._annule = false;
      this._sonEmis = false;
      this._paroleEmise = false;
    }

    _emettre(nom, props) {
      const ev = new Event(nom);
      if (props) {
        Object.keys(props).forEach(function (k) { ev[k] = props[k]; });
      }
      const handler = this['on' + nom];
      if (typeof handler === 'function') {
        try { handler.call(this, ev); } catch (_) {}
      }
      try { this.dispatchEvent(ev); } catch (_) {}
    }

    _nettoyerAudio() {
      try { if (this._proc) { this._proc.onaudioprocess = null; this._proc.disconnect(); } } catch (_) {}
      try { if (this._gain) this._gain.disconnect(); } catch (_) {}
      try { if (this._src) this._src.disconnect(); } catch (_) {}
      try { if (this._stream) this._stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      try { if (this._ctx && this._ctx.state !== 'closed') this._ctx.close(); } catch (_) {}
      this._proc = null;
      this._gain = null;
      this._src = null;
      this._stream = null;
      this._ctx = null;
    }

    async start() {
      if (this._etat !== 'inactif') return;
      if (_reconActive && _reconActive !== this) {
        try { _reconActive.abort(); } catch (_) {}
      }
      _reconActive = this;
      this._etat = 'ecoute';
      this._annule = false;
      this._chunks = [];
      this._sonEmis = false;
      this._paroleEmise = false;

      await attendreDomPret();
      if (this._annule || this._etat !== 'ecoute') return;

      let stream = null;
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('audio-capture');
        }
        const contraintes = await choisirContraintesMicro();
        try {
          stream = await navigator.mediaDevices.getUserMedia(contraintes);
        } catch (errPrem) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
      } catch (err) {
        this._etat = 'inactif';
        if (_reconActive === this) _reconActive = null;
        const estPerm = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.name === 'SecurityError');
        this._emettre('error', { error: estPerm ? 'not-allowed' : 'audio-capture', message: (err && err.message) || '' });
        this._emettre('end');
        return;
      }

      if (this._annule || this._etat !== 'ecoute') {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
        return;
      }

      this._stream = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      this._ctx = ctx;
      this._taux = ctx.sampleRate || 48000;
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const gain = ctx.createGain();
      gain.gain.value = 0;

      this._src = src;
      this._proc = proc;
      this._gain = gain;

      const langueEff = (this.lang || 'fr-FR').trim() || 'fr-FR';
      const debut = Date.now();
      let bruitFond = 0.004;
      let nbCalib = 0;
      let sommeCalib = 0;
      let dureeParoleCumuleeMs = 0;
      let dernierSonTs = debut;
      const moi = this;

      this._emettre('start');
      this._emettre('audiostart');
      const onInsererBtn = this.__actionsGoogle ? function () { moi.__autoEnvoyer = false; moi.stop(); } : null;
      const onEnvoyerBtn = function () {
        if (moi.__actionsGoogle) moi.__autoEnvoyer = true;
        moi.stop();
      };
      creerOuMajPilule(
        'ecoute',
        '🎙️ Écoute (' + langueEff + ')… ▁',
        onEnvoyerBtn,
        function () { moi.abort(); },
        onInsererBtn
      );

      proc.onaudioprocess = function (ev) {
        if (moi._etat !== 'ecoute' || moi._annule) return;
        const input = ev.inputBuffer.getChannelData(0);
        moi._chunks.push(new Float32Array(input));
        const dureeBlocMs = (input.length / (moi._taux || 48000)) * 1000;

        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);
        const maintenant = Date.now();
        const ecoule = maintenant - debut;

        // Période de grâce 600 ms (anti-clic souris + calibration bruit ambiant)
        if (ecoule < 600) {
          nbCalib++;
          sommeCalib += rms;
          bruitFond = Math.max(0.002, Math.min(0.03, sommeCalib / Math.max(1, nbCalib)));
        } else {
          const seuil = Math.max(0.015, bruitFond * 2.5);
          if (rms > seuil) {
            if (!moi._sonEmis) {
              moi._sonEmis = true;
              moi._emettre('soundstart');
            }
            dureeParoleCumuleeMs += dureeBlocMs;
            dernierSonTs = maintenant;
            if (!moi._paroleEmise && dureeParoleCumuleeMs >= 250) {
              moi._paroleEmise = true;
              moi._emettre('speechstart');
            }
          }
        }

        const barres = rms > 0.08 ? '▁▃▅▇█' : (rms > 0.04 ? '▁▃▅▇' : (rms > 0.015 ? '▁▃▅' : (rms > 0.005 ? '▁▃' : '▁')));
        creerOuMajPilule(
          'ecoute',
          '🎙️ Écoute (' + langueEff + ')… ' + barres,
          onEnvoyerBtn,
          function () { moi.abort(); },
          onInsererBtn
        );

        if (moi._paroleEmise && (maintenant - dernierSonTs) > 2000 && ecoule > 1200) {
          moi.stop();
        } else if (!moi._paroleEmise && ecoule > 12000) {
          moi.stop();
        } else if (ecoule > 30000) {
          moi.stop();
        }
      };

      src.connect(proc);
      proc.connect(gain);
      gain.connect(ctx.destination);
    }

    async stop() {
      if (this._etat !== 'ecoute') return;
      this._etat = 'transcription';
      const chunks = this._chunks.slice();
      const taux = this._taux || 48000;
      const langueEff = (this.lang || 'fr-FR').trim() || 'fr-FR';
      this._nettoyerAudio();

      if (this._annule) {
        supprimerPilule();
        this._etat = 'inactif';
        if (_reconActive === this) _reconActive = null;
        return;
      }

      if (this._paroleEmise) {
        this._emettre('speechend');
      }
      this._emettre('audioend');

      const moi = this;
      creerOuMajPilule('transcription', '⏳ Transcription FR (Whisper)…', null, function () { moi.abort(); });

      const pcm16k = reechantillonnerPcm16k(chunks, taux);
      if (!pcm16k.length) {
        supprimerPilule();
        this._etat = 'inactif';
        if (_reconActive === this) _reconActive = null;
        this._emettre('error', { error: 'no-speech', message: 'Aucune parole détectée.' });
        this._emettre('end');
        return;
      }

      const wav = encoderWavPcm16(pcm16k, 16000);
      const rep = await transcrireViaBridge(wav, langueEff);
      supprimerPilule();

      if (this._annule) {
        this._etat = 'inactif';
        if (_reconActive === this) _reconActive = null;
        return;
      }

      this._etat = 'inactif';
      if (_reconActive === this) _reconActive = null;

      if (rep && rep.ok && rep.texte && rep.texte.trim()) {
        const results = construireResultatsW3C(rep.texte.trim());
        this._emettre('result', { resultIndex: 0, results: results });
      } else {
        this._emettre('nomatch');
        this._emettre('error', { error: 'no-speech', message: (rep && rep.erreur) || 'Aucune parole reconnue.' });
      }
      this._emettre('end');
    }

    abort() {
      if (this._etat === 'inactif') return;
      this._annule = true;
      const etaitEcoute = (this._etat === 'ecoute');
      this._etat = 'inactif';
      this._nettoyerAudio();
      supprimerPilule();
      if (_reconActive === this) _reconActive = null;
      if (etaitEcoute) {
        this._emettre('audioend');
      }
      this._emettre('end');
    }
  }

  NmSpeechRecognition.__nmPolyfill = true;

  try {
    Object.defineProperty(window, 'SpeechRecognition', {
      value: NmSpeechRecognition,
      writable: true,
      configurable: true
    });
  } catch (_) {
    window.SpeechRecognition = NmSpeechRecognition;
  }
  try {
    Object.defineProperty(window, 'webkitSpeechRecognition', {
      value: NmSpeechRecognition,
      writable: true,
      configurable: true
    });
  } catch (_) {
    window.webkitSpeechRecognition = NmSpeechRecognition;
  }

  // Interception directe en phase capture du bouton Micro sur Google Mode IA / Google Search
  function trouverChampSaisieGoogle() {
    const sels = [
      'textarea[aria-label*="question" i]',
      'textarea.ITIRGe',
      'textarea[name="q"]',
      'textarea',
      '[contenteditable="true"][role="textbox"]'
    ];
    for (let i = 0; i < sels.length; i++) {
      const liste = document.querySelectorAll(sels[i]);
      for (let j = 0; j < liste.length; j++) {
        const el = liste[j];
        if (!el.disabled && el.offsetParent !== null) return el;
      }
    }
    return null;
  }

  function injecterTexteChampGoogle(el, texte) {
    if (!el || !texte) return false;
    try { el.focus(); } catch (_) {}
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      const actuel = (el.value || '').trim();
      const nouvelleVal = actuel ? (actuel + ' ' + texte) : texte;
      if (desc && desc.set) desc.set.call(el, nouvelleVal);
      else el.value = nouvelleVal;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    try {
      document.execCommand('insertText', false, texte);
      return true;
    } catch (_) {
      el.textContent = ((el.textContent || '').trim() ? (el.textContent.trim() + ' ') : '') + texte;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
  }

  function soumettreChampGoogle(el) {
    const cands = document.querySelectorAll('button[aria-label*="Envoyer" i], button[aria-label*="Send" i], button[type="submit"]');
    for (let i = 0; i < cands.length; i++) {
      const b = cands[i];
      if (!b.disabled && b.offsetParent !== null) {
        b.click();
        return;
      }
    }
    if (el) {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    }
  }

  if (estDomaineGoogle() && !window.__nmGoogleMicroCaptureLie) {
    window.__nmGoogleMicroCaptureLie = true;
    window.__nmInjecterTexteGoogle = function (texte, autoEnvoyer) {
      const el = trouverChampSaisieGoogle();
      const ok = injecterTexteChampGoogle(el, texte);
      if (ok && autoEnvoyer) {
        setTimeout(function () { soumettreChampGoogle(el); }, 180);
      }
      return ok;
    };
    document.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest
        ? e.target.closest('button[aria-label="Micro"], button[aria-label*="recherche vocale" i], button[aria-label*="Search by voice" i], button[aria-label*="Use microphone" i]')
        : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (_reconActive && _reconActive._etat === 'ecoute') {
        _reconActive.stop();
        return;
      }
      const rec = new NmSpeechRecognition();
      rec.lang = 'fr-FR';
      rec.__actionsGoogle = true;
      rec.__autoEnvoyer = false;
      rec.onresult = function (ev) {
        try {
          const t = ev && ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript;
          if (!t) return;
          const el = trouverChampSaisieGoogle();
          if (injecterTexteChampGoogle(el, t) && rec.__autoEnvoyer) {
            setTimeout(function () { soumettreChampGoogle(el); }, 180);
          }
        } catch (_) {}
      };
      rec.start();
    }, true);
  }
})();
