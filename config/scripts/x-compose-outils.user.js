// ==UserScript==
// @name         X — Outils Composer (Banana IA, Gemini Vidéos, Dictée Micro FR & Traduction FR → US)
// @namespace    NavigateurMaison
// @version      1.1.0
// @description  Ajoute dans la barre de réponse/post sur X : création d'image Nano Banana, création de vidéo Gemini Veo (avec 1 ou plusieurs images), dictée vocale haute précision (Whisper small FR) et traduction Français → Anglais (US).
// @author       Navigateur Maison
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;

  const SERVICE_URL = 'http://127.0.0.1:9223';

  // Icônes SVG blanches épurées assorties à la barre d'outils native de X
  const SVG_BANANA = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17c4.5 1.5 10.5-.5 13-6 1.1-2.4 1.2-4.8.7-6.5l1.6-1"/><path d="M5 17c3.2-1 6.8-3.8 8.7-7.7.8-1.7 1.3-3.5 1.4-5.1"/><path d="M5 17c-.8-.3-1.2-1.1-.8-1.8 1.5-2.6 5.2-4.8 9.2-8.2"/><path d="M18.7 4.5c.8 2.6.8 6.4-1.3 9.9-2.4 4-7.4 5.7-12.4 2.6"/><path d="M7 5l.6 1.4L9 7l-1.4.6L7 9l-.6-1.4L5 7l1.4-.6z" fill="currentColor" stroke="none"/></svg>';
  const SVG_VIDEO = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="13.5" height="12" rx="2.5"/><polygon points="16 10 21.5 7 21.5 17 16 14" fill="currentColor" stroke="none"/><path d="M7.5 10.2l3.8 2.1-3.8 2.1z" fill="currentColor" stroke="none"/></svg>';
  const SVG_MIC = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0"/><line x1="12" y1="17.5" x2="12" y2="21.5"/><line x1="8.5" y1="21.5" x2="15.5" y2="21.5"/></svg>';
  const SVG_STOP = '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  const SVG_SPIN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" class="nm-x-spin" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const SVG_TRAD = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>';
  const SVG_CORR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const SVG_IMG_ADD = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="15" height="14" rx="2.2"/><circle cx="8" cy="9" r="1.4" fill="currentColor" stroke="none"/><path d="M4 16l4-4 3 3 2.5-2.5L17 16"/><path d="M19 14v6M16 17h6"/></svg>';

  // Styles globaux propres au plugin X Composer
  function injecterStyles() {
    if (document.getElementById('nm-x-compose-styles')) return;
    const style = document.createElement('style');
    style.id = 'nm-x-compose-styles';
    style.textContent = `
      @keyframes nmXSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes nmXPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(244, 33, 46, 0.55); } 60% { box-shadow: 0 0 0 8px rgba(244, 33, 46, 0); } }
      .nm-x-spin { animation: nmXSpin 0.85s linear infinite; display: block; }
      .nm-x-tools-grp {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        margin-left: 2px;
      }
      .nm-x-tool-btn {
        min-width: 34px;
        height: 34px;
        padding: 0 6px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: #eff3f4;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        cursor: pointer;
        font: 700 11px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        transition: background 0.15s ease, color 0.15s ease;
        user-select: none;
      }
      .nm-x-tool-btn:hover {
        background: rgba(239, 243, 244, 0.12);
        color: #ffffff;
      }
      .nm-x-tool-btn:disabled {
        opacity: 0.6;
        cursor: wait;
      }
      .nm-x-tool-btn.rec {
        background: rgba(244, 33, 46, 0.22);
        color: #ff4d5a;
        animation: nmXPulse 1.2s ease-out infinite;
        padding: 0 9px;
      }
      .nm-x-tool-btn.actif-us {
        background: rgba(29, 155, 240, 0.2);
        color: #60b8ff;
        padding: 0 9px;
      }
      .nm-x-badge-us {
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: 0.02em;
      }
      .nm-x-toast {
        position: fixed;
        bottom: 22px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483647;
        background: #16181c;
        color: #eff3f4;
        border: 1px solid #2f3336;
        border-radius: 999px;
        padding: 8px 16px;
        font: 600 13px/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.72);
        pointer-events: none;
      }
      .nm-x-modal-fond {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(0, 0, 0, 0.68);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .nm-x-modal {
        width: 100%;
        max-width: 520px;
        background: #16181c;
        color: #eff3f4;
        border: 1px solid #2f3336;
        border-radius: 16px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.85);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        overflow: hidden;
      }
      .nm-x-modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 16px;
        border-bottom: 1px solid #2f3336;
      }
      .nm-x-modal-titre {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 15px;
        font-weight: 800;
        color: #fff;
      }
      .nm-x-modal-close {
        width: 30px;
        height: 30px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: #9ca3af;
        font-size: 16px;
        cursor: pointer;
      }
      .nm-x-modal-close:hover { background: rgba(255,255,255,0.1); color: #fff; }
      .nm-x-modal-corps {
        padding: 14px 16px 16px;
        display: flex;
        flex-direction: column;
        gap: 11px;
      }
      .nm-x-textarea {
        width: 100%;
        min-height: 78px;
        resize: vertical;
        box-sizing: border-box;
        background: #0f1419;
        color: #eff3f4;
        border: 1px solid #2f3336;
        border-radius: 12px;
        padding: 10px 12px;
        font: 500 13.5px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        outline: none;
      }
      .nm-x-textarea:focus { border-color: #1d9bf0; }
      .nm-x-ligne {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .nm-x-ratios {
        display: flex;
        gap: 5px;
      }
      .nm-x-ratio-btn {
        border: 1px solid #2f3336;
        background: #202327;
        color: #d1d5db;
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .nm-x-ratio-btn.actif {
        background: #eff3f4;
        border-color: #eff3f4;
        color: #0f1419;
      }
      .nm-x-btn-pri {
        border: 0;
        border-radius: 999px;
        background: #eff3f4;
        color: #0f1419;
        padding: 8px 16px;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .nm-x-btn-pri:hover { background: #d7dbdc; }
      .nm-x-btn-pri:disabled { opacity: 0.55; cursor: wait; }
      .nm-x-btn-sec {
        border: 1px solid #3c4454;
        border-radius: 999px;
        background: #202327;
        color: #eff3f4;
        padding: 7px 13px;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .nm-x-btn-sec:hover { border-color: #6b7280; background: #292d33; }
      .nm-x-btn-sec.rec {
        border-color: #f4212e;
        background: rgba(244, 33, 46, 0.2);
        color: #ff6b76;
      }
      .nm-x-preview-wrap {
        display: none;
        flex-direction: column;
        gap: 10px;
      }
      .nm-x-preview-img {
        width: 100%;
        max-height: 310px;
        object-fit: contain;
        border-radius: 12px;
        background: #0a0c0f;
        border: 1px solid #2f3336;
      }
      .nm-x-preview-vid {
        width: 100%;
        max-height: 290px;
        border-radius: 12px;
        background: #000000;
        border: 1px solid #2f3336;
      }
      .nm-x-statut {
        font-size: 12px;
        color: #9ca3af;
        min-height: 16px;
      }
      .nm-x-vid-bloc {
        display: flex;
        flex-direction: column;
        gap: 8px;
        background: #0f1419;
        border: 1px dashed #2f3336;
        border-radius: 12px;
        padding: 10px 12px;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .nm-x-vid-bloc.dragover {
        border-color: #1d9bf0;
        background: rgba(29, 155, 240, 0.08);
      }
      .nm-x-vid-bloc-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 12px;
        color: #cbd5e1;
      }
      .nm-x-thumbs {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .nm-x-thumb {
        position: relative;
        width: 68px;
        height: 68px;
        border-radius: 10px;
        overflow: hidden;
        border: 1px solid #3c4454;
        background: #16181c;
        flex-shrink: 0;
      }
      .nm-x-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .nm-x-thumb-num {
        position: absolute;
        left: 4px;
        bottom: 4px;
        background: rgba(0, 0, 0, 0.78);
        color: #ffffff;
        font-size: 10px;
        font-weight: 800;
        padding: 1px 5px;
        border-radius: 999px;
      }
      .nm-x-thumb-del {
        position: absolute;
        top: 3px;
        right: 3px;
        width: 18px;
        height: 18px;
        border: 0;
        border-radius: 50%;
        background: rgba(220, 38, 38, 0.92);
        color: #ffffff;
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      }
      .nm-x-tweet-imgs {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 11px;
        color: #9ca3af;
      }
      .nm-x-tweet-img-btn {
        border: 1px solid #3c4454;
        background: #1a1d22;
        border-radius: 8px;
        padding: 2px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        color: #e5e7eb;
        font-size: 11px;
        font-weight: 600;
      }
      .nm-x-tweet-img-btn:hover { border-color: #1d9bf0; background: #22262e; }
      .nm-x-tweet-img-btn img {
        width: 24px;
        height: 24px;
        object-fit: cover;
        border-radius: 5px;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function afficherToast(msg, couleur) {
    let t = document.getElementById('nm-x-compose-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'nm-x-compose-toast';
      t.className = 'nm-x-toast';
      document.documentElement.appendChild(t);
    }
    t.style.borderColor = couleur || '#2f3336';
    t.textContent = msg;
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { try { t.remove(); } catch (_) {} }, 3200);
  }

  // Requête locale vers service/pilote.py via GM_xmlhttpRequest (évite CORS sur x.com)
  function appelLocalMethode(methode, chemin, payload, timeoutMs) {
    return new Promise(function (resolve, reject) {
      const m = (methode || 'POST').toUpperCase();
      const dataStr = (m === 'GET' || m === 'HEAD') ? undefined : JSON.stringify(payload || {});
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: m,
          url: SERVICE_URL + chemin,
          headers: dataStr !== undefined ? { 'Content-Type': 'application/json' } : {},
          data: dataStr,
          timeout: timeoutMs || 60000,
          onload: function (r) {
            try {
              resolve(JSON.parse(r.responseText || '{}'));
            } catch (_) {
              reject(new Error('Réponse invalide (HTTP ' + r.status + ')'));
            }
          },
          onerror: function () { reject(new Error('Service local inaccessible (127.0.0.1:9223)')); },
          ontimeout: function () { reject(new Error('Délai dépassé')); }
        });
      } else {
        fetch(SERVICE_URL + chemin, {
          method: m,
          headers: dataStr !== undefined ? { 'Content-Type': 'application/json' } : {},
          body: dataStr
        }).then(function (r) { return r.json(); }).then(resolve).catch(reject);
      }
    });
  }

  function appelLocal(chemin, payload, timeoutMs) {
    return appelLocalMethode('POST', chemin, payload, timeoutMs);
  }

  function appelLocalGet(chemin, timeoutMs) {
    return appelLocalMethode('GET', chemin, null, timeoutMs);
  }

  // Remonter depuis toolBar pour trouver le conteneur complet du composer (éditeur + fileInput)
  function trouverComposerDepuisToolbar(toolbar) {
    let el = toolbar.parentElement;
    for (let i = 0; i < 10 && el; i++) {
      const editor = el.querySelector('[data-testid^="tweetTextarea_"][contenteditable="true"], [role="textbox"][contenteditable="true"]');
      if (editor) {
        const fileInput = el.querySelector('input[type="file"][data-testid="fileInput"], input[type="file"][accept*="image"]');
        return { root: el, editor: editor, fileInput: fileInput };
      }
      el = el.parentElement;
    }
    return { root: toolbar.parentElement, editor: null, fileInput: null };
  }

  function lireTexteEditeur(editor) {
    if (!editor) return '';
    // Draft.js stocke chaque ligne dans [data-block="true"]
    const blocs = editor.querySelectorAll('[data-block="true"]');
    if (blocs.length) {
      return Array.from(blocs).map(function (b) {
        return (b.innerText || b.textContent || '').replace(/\u200B/g, '').replace(/\n+$/, '');
      }).join('\n').trim();
    }
    return (editor.innerText || editor.textContent || '').replace(/\u200B/g, '').trim();
  }

  function injecterTexteDansEditeur(editor, texte, remplacerTout) {
    if (!editor) return false;
    editor.focus();
    const sel = window.getSelection();
    const range = document.createRange();
    if (remplacerTout) {
      range.selectNodeContents(editor);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      // Placer le curseur à la fin du contenu existant
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    const avant = lireTexteEditeur(editor);
    const aInserer = (!remplacerTout && avant && !/[\s\n]$/.test(avant)) ? (' ' + texte) : texte;

    // 1. Voie native Draft.js : ClipboardEvent('paste')
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', aInserer);
      const ev = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true
      });
      editor.dispatchEvent(ev);
    } catch (_) {}

    // 2. Repli si Draft.js n'a pas consommé le paste
    const apres = lireTexteEditeur(editor);
    const attenduContenu = remplacerTout ? texte.trim() : (avant ? (avant + ' ' + texte).trim() : texte.trim());
    if (apres.trim() !== attenduContenu && (!apres || apres === avant)) {
      try {
        if (remplacerTout) {
          document.execCommand('selectAll', false, null);
        }
        document.execCommand('insertText', false, aInserer);
      } catch (_) {}
    }
    return true;
  }

  function base64EnBlob(b64, mime) {
    const bin = atob(b64);
    const octets = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
    return new Blob([octets], { type: mime || 'application/octet-stream' });
  }

  function joindreMediaAuComposer(toolbar, blob, nomFichier, mimeType, messageSucces) {
    const comp = trouverComposerDepuisToolbar(toolbar);
    const input = comp.fileInput
      || toolbar.querySelector('input[type="file"][data-testid="fileInput"], input[type="file"]')
      || document.querySelector('input[type="file"][data-testid="fileInput"]');
    if (!input) {
      afficherToast('⚠️ Champ pièce jointe introuvable sur X.', '#f4212e');
      return false;
    }
    try {
      const fichier = new File([blob], nomFichier, { type: mimeType || blob.type || 'application/octet-stream' });
      const dt = new DataTransfer();
      dt.items.add(fichier);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      afficherToast(messageSucces || '📎 Fichier joint à votre post X !', '#00ba7c');
      return true;
    } catch (e) {
      afficherToast('⚠️ Erreur ajout pièce jointe : ' + String(e), '#f4212e');
      return false;
    }
  }

  function joindreImageAuComposer(toolbar, b64, mime, ext) {
    try {
      const blob = base64EnBlob(b64, mime || 'image/png');
      return joindreMediaAuComposer(
        toolbar,
        blob,
        'banana-' + Date.now() + '.' + (ext || 'png'),
        mime || 'image/png',
        '🍌 Image Banana jointe à votre post X !'
      );
    } catch (e) {
      afficherToast('⚠️ Erreur ajout pièce jointe : ' + String(e), '#f4212e');
      return false;
    }
  }

  // ============================================================================
  // Enregistreur Micro -> WAV 16 kHz PCM -> Transcription locale Faster-Whisper
  // ============================================================================
  function encoderWav16kBase64(chunksFloat32, sampleRateOrig) {
    let total = 0;
    for (let i = 0; i < chunksFloat32.length; i++) total += chunksFloat32[i].length;
    const mono = new Float32Array(total);
    let offset = 0;
    for (let i = 0; i < chunksFloat32.length; i++) {
      mono.set(chunksFloat32[i], offset);
      offset += chunksFloat32[i].length;
    }

    // Rééchantillonnage linéaire vers 16 kHz
    const cibleSr = 16000;
    let ech = mono;
    if (sampleRateOrig && sampleRateOrig !== cibleSr && mono.length > 1) {
      const nOut = Math.max(1, Math.round(mono.length * cibleSr / sampleRateOrig));
      ech = new Float32Array(nOut);
      const ratio = (mono.length - 1) / Math.max(1, nOut - 1);
      for (let i = 0; i < nOut; i++) {
        const pos = i * ratio;
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const v0 = mono[idx] || 0;
        const v1 = mono[Math.min(mono.length - 1, idx + 1)] || v0;
        ech[i] = v0 + (v1 - v0) * frac;
      }
    }

    // Normalisation douce si le niveau micro est faible
    let peak = 0;
    for (let i = 0; i < ech.length; i++) {
      const a = Math.abs(ech[i]);
      if (a > peak) peak = a;
    }
    const gain = (peak > 0.004 && peak < 0.35) ? Math.min(4.0, 0.65 / peak) : 1.0;

    // Construction du buffer WAV PCM 16-bit mono 16 kHz
    const dataLen = ech.length * 2;
    const buf = new ArrayBuffer(44 + dataLen);
    const view = new DataView(buf);
    function wrStr(off, s) {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    }
    wrStr(0, 'RIFF');
    view.setUint32(4, 36 + dataLen, true);
    wrStr(8, 'WAVE');
    wrStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, cibleSr, true);
    view.setUint32(28, cibleSr * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    wrStr(36, 'data');
    view.setUint32(40, dataLen, true);

    let p = 44;
    for (let i = 0; i < ech.length; i++) {
      const s = Math.max(-1, Math.min(1, ech[i] * gain));
      view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      p += 2;
    }

    const u8 = new Uint8Array(buf);
    let bin = '';
    const bloc = 0x8000;
    for (let i = 0; i < u8.length; i += bloc) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + bloc));
    }
    return btoa(bin);
  }

  function creerControleurMicro(onTexte, onEtat) {
    let enCours = false;
    let stream = null;
    let audioCtx = null;
    let source = null;
    let processor = null;
    let gainZero = null;
    let chunks = [];
    let debutMs = 0;
    let timerChrono = null;
    let dernierRms = 0;

    async function arreterEtTranscrire() {
      if (!enCours) return;
      enCours = false;
      clearInterval(timerChrono);
      const sr = audioCtx ? audioCtx.sampleRate : 48000;
      try { if (processor) processor.disconnect(); } catch (_) {}
      try { if (gainZero) gainZero.disconnect(); } catch (_) {}
      try { if (source) source.disconnect(); } catch (_) {}
      try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      try { if (audioCtx) await audioCtx.close(); } catch (_) {}
      processor = null; gainZero = null; source = null; stream = null; audioCtx = null;

      const copies = chunks;
      chunks = [];
      if (!copies.length) {
        onEtat('idle');
        return;
      }

      onEtat('transcribing');
      try {
        const b64 = encoderWav16kBase64(copies, sr);
        // Utilise le modèle de dictée vocale haute précision (Whisper small + VAD + prompt FR) identique à l'accueil Google IA
        const rep = await appelLocal('/voix/transcrire-b64', {
          audio_b64: b64,
          langue: 'fr-FR'
        }, 60000);
        const txt = (rep && rep.texte || '').trim();
        if (rep && rep.ok && txt) {
          onTexte(txt);
        } else {
          afficherToast('🎙️ ' + ((rep && rep.erreur) || 'Aucune parole reconnue, réessayez.'), '#f59e0b');
        }
      } catch (e) {
        afficherToast('⚠️ Dictée micro : ' + String(e.message || e), '#f4212e');
      } finally {
        onEtat('idle');
      }
    }

    async function basculer() {
      if (enCours) {
        await arreterEtTranscrire();
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        afficherToast('⚠️ Micro non disponible sur cette page.', '#f4212e');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1
          }
        });
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(function () {});
        }
        source = audioCtx.createMediaStreamSource(stream);
        processor = audioCtx.createScriptProcessor(4096, 1, 1);
        gainZero = audioCtx.createGain();
        gainZero.gain.value = 0; // Évite tout retour acoustique / larsen dans le micro
        chunks = [];
        dernierRms = 0;
        debutMs = Date.now();
        processor.onaudioprocess = function (ev) {
          if (!enCours) return;
          // Délai de grâce anti-clic au démarrage (240 ms)
          if (Date.now() - debutMs < 240) return;
          const canal = ev.inputBuffer.getChannelData(0);
          chunks.push(new Float32Array(canal));
          let somme = 0;
          for (let i = 0; i < canal.length; i += 4) {
            somme += canal[i] * canal[i];
          }
          dernierRms = Math.min(1, Math.sqrt(somme / Math.max(1, canal.length / 4)) * 6.5);
        };
        source.connect(processor);
        processor.connect(gainZero);
        gainZero.connect(audioCtx.destination);
        enCours = true;
        onEtat('recording', '0:00', 0);
        timerChrono = setInterval(function () {
          const sec = Math.floor((Date.now() - debutMs) / 1000);
          const mm = Math.floor(sec / 60);
          const ss = String(sec % 60).padStart(2, '0');
          onEtat('recording', mm + ':' + ss, dernierRms);
          // Sécurité : arrêt auto à 90 s
          if (sec >= 90) arreterEtTranscrire();
        }, 180);
      } catch (e) {
        afficherToast('⚠️ Autorisez le micro dans le navigateur (' + (e.name || e.message) + ').', '#f4212e');
        onEtat('idle');
      }
    }

    return { basculer: basculer, estActif: function () { return enCours; } };
  }

  // ============================================================================
  // Modale de création d'image avec Google Nano Banana (100 % invisible)
  // ============================================================================
  function ouvrirModaleBanana(toolbar) {
    const exist = document.getElementById('nm-x-banana-modal');
    if (exist) exist.remove();

    const comp = trouverComposerDepuisToolbar(toolbar);
    const texteActuel = lireTexteEditeur(comp.editor);

    const fond = document.createElement('div');
    fond.id = 'nm-x-banana-modal';
    fond.className = 'nm-x-modal-fond';
    fond.innerHTML = `
      <div class="nm-x-modal" role="dialog" aria-label="Créer une image avec Banana">
        <div class="nm-x-modal-head">
          <div class="nm-x-modal-titre"><span>🍌</span><span>Créer une image avec Banana (Google Gemini)</span></div>
          <button type="button" class="nm-x-modal-close" id="nm-ban-fermer" title="Fermer">✕</button>
        </div>
        <div class="nm-x-modal-corps">
          <textarea id="nm-ban-prompt" class="nm-x-textarea" placeholder="Décris l'image à créer (en français ou anglais)…"></textarea>
          <div class="nm-x-ligne">
            <div class="nm-x-ratios" id="nm-ban-ratios">
              <button type="button" class="nm-x-ratio-btn actif" data-r="16:9">16:9</button>
              <button type="button" class="nm-x-ratio-btn" data-r="1:1">1:1</button>
              <button type="button" class="nm-x-ratio-btn" data-r="4:3">4:3</button>
              <button type="button" class="nm-x-ratio-btn" data-r="9:16">9:16</button>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="nm-x-btn-sec" id="nm-ban-mic" title="Dicter la description au micro">${SVG_MIC}<span>Dicter</span></button>
              <button type="button" class="nm-x-btn-pri" id="nm-ban-go">🍌 Générer</button>
            </div>
          </div>
          <div class="nm-x-statut" id="nm-ban-statut">Génération en arrière-plan 100 % invisible via gemini.google.com/images.</div>
          <div class="nm-x-preview-wrap" id="nm-ban-preview-wrap">
            <img id="nm-ban-preview" class="nm-x-preview-img" alt="Aperçu Banana">
            <div class="nm-x-ligne">
              <a id="nm-ban-dl" class="nm-x-btn-sec" download="banana-x.png" style="text-decoration:none;">⬇ Télécharger</a>
              <button type="button" class="nm-x-btn-pri" id="nm-ban-joindre" style="background:#1d9bf0; color:#fff;">📎 Joindre au post X</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.documentElement.appendChild(fond);

    const taPrompt = fond.querySelector('#nm-ban-prompt');
    const btnFermer = fond.querySelector('#nm-ban-fermer');
    const btnGo = fond.querySelector('#nm-ban-go');
    const btnMic = fond.querySelector('#nm-ban-mic');
    const statut = fond.querySelector('#nm-ban-statut');
    const prevWrap = fond.querySelector('#nm-ban-preview-wrap');
    const prevImg = fond.querySelector('#nm-ban-preview');
    const btnDl = fond.querySelector('#nm-ban-dl');
    const btnJoindre = fond.querySelector('#nm-ban-joindre');

    if (texteActuel) taPrompt.value = texteActuel;
    setTimeout(function () { taPrompt.focus(); }, 40);

    let ratioChoisi = '16:9';
    let derniereImg = null;

    fond.querySelectorAll('.nm-x-ratio-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        ratioChoisi = b.getAttribute('data-r') || '16:9';
        fond.querySelectorAll('.nm-x-ratio-btn').forEach(function (x) { x.classList.toggle('actif', x === b); });
      });
    });

    const fermer = function () {
      document.removeEventListener('keydown', onEsc, true);
      fond.remove();
    };
    const onEsc = function (ev) { if (ev.key === 'Escape') fermer(); };
    document.addEventListener('keydown', onEsc, true);
    btnFermer.addEventListener('click', fermer);
    fond.addEventListener('click', function (ev) { if (ev.target === fond) fermer(); });

    // Micro intégré pour dicter la description de l'image
    const micModal = creerControleurMicro(
      function (txt) {
        const cur = taPrompt.value.trim();
        taPrompt.value = cur ? (cur + ' ' + txt) : txt;
        taPrompt.focus();
      },
      function (etat, chrono) {
        if (etat === 'recording') {
          btnMic.classList.add('rec');
          btnMic.innerHTML = SVG_STOP + '<span>' + (chrono || '0:00') + '</span>';
        } else if (etat === 'transcribing') {
          btnMic.classList.remove('rec');
          btnMic.innerHTML = SVG_SPIN + '<span>…</span>';
        } else {
          btnMic.classList.remove('rec');
          btnMic.innerHTML = SVG_MIC + '<span>Dicter</span>';
        }
      }
    );
    btnMic.addEventListener('click', function () { micModal.basculer(); });

    async function lancerGeneration() {
      const prompt = taPrompt.value.trim();
      if (prompt.length < 2) {
        statut.style.color = '#fbbf24';
        statut.textContent = 'Décris d’abord l’image souhaitée (au moins 2 caractères).';
        taPrompt.focus();
        return;
      }
      btnGo.disabled = true;
      btnGo.innerHTML = SVG_SPIN + '<span>Création…</span>';
      statut.style.color = '#8ab4f8';
      statut.textContent = '🍌 Création de l’image en cours via Nano Banana (10 à 25 s)…';
      try {
        const rep = await appelLocal('/ia/banana/generer', { prompt: prompt, ratio: ratioChoisi }, 95000);
        if (!rep || !rep.ok || !rep.b64) {
          statut.style.color = '#fca5a5';
          statut.textContent = '⚠️ ' + ((rep && rep.erreur) || 'Impossible de générer l’image.');
          return;
        }
        derniereImg = { b64: rep.b64, mime: rep.mime || 'image/png', ext: rep.ext || 'png' };
        const dataUrl = 'data:' + derniereImg.mime + ';base64,' + derniereImg.b64;
        prevImg.src = dataUrl;
        btnDl.href = dataUrl;
        btnDl.download = 'banana-' + Date.now() + '.' + derniereImg.ext;
        prevWrap.style.display = 'flex';
        statut.style.color = '#34d399';
        statut.textContent = '✓ Image prête ! Clique sur « Joindre au post X » pour l’ajouter directement.';
      } catch (e) {
        statut.style.color = '#fca5a5';
        statut.textContent = '⚠️ ' + String(e.message || e);
      } finally {
        btnGo.disabled = false;
        btnGo.innerHTML = '🍌 Générer';
      }
    }

    btnGo.addEventListener('click', lancerGeneration);
    taPrompt.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
        ev.preventDefault();
        lancerGeneration();
      }
    });

    btnJoindre.addEventListener('click', function () {
      if (!derniereImg) return;
      if (joindreImageAuComposer(toolbar, derniereImg.b64, derniereImg.mime, derniereImg.ext)) {
        fermer();
      }
    });
  }

  // ============================================================================
  // Modale de création de vidéo avec Google Gemini Vidéos (Veo) + multi-images
  // ============================================================================
  function preparerImagePourGemini(fileOuBlob, nomOrig) {
    return new Promise(function (resolve, reject) {
      const urlTmp = URL.createObjectURL(fileOuBlob);
      const img = new Image();
      img.onload = function () {
        try {
          const maxDim = 1600;
          let w = img.naturalWidth || img.width || 1;
          let h = img.naturalHeight || img.height || 1;
          if (w > maxDim || h > maxDim) {
            const k = maxDim / Math.max(w, h);
            w = Math.max(1, Math.round(w * k));
            h = Math.max(1, Math.round(h * k));
          }
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          const estPng = (fileOuBlob.type || '').toLowerCase() === 'image/png' && (w * h <= 1000000);
          const mimeOut = estPng ? 'image/png' : 'image/jpeg';
          const du = cv.toDataURL(mimeOut, 0.90);
          const b64 = du.split(',')[1] || '';
          resolve({
            b64: b64,
            mime: mimeOut,
            nom: nomOrig || ('ref-' + Date.now() + (estPng ? '.png' : '.jpg')),
            previewUrl: du
          });
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(urlTmp);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(urlTmp);
        reject(new Error('Image illisible'));
      };
      img.src = urlTmp;
    });
  }

  async function chargerImageTweetVersBlob(url) {
    try {
      const r = await fetch(url, { mode: 'cors' });
      if (r.ok) return await r.blob();
    } catch (_) {}
    return await new Promise(function (resolve, reject) {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () {
        const cv = document.createElement('canvas');
        cv.width = im.naturalWidth || im.width;
        cv.height = im.naturalHeight || im.height;
        cv.getContext('2d').drawImage(im, 0, 0);
        cv.toBlob(function (b) {
          if (b) resolve(b);
          else reject(new Error('Export image impossible'));
        }, 'image/jpeg', 0.92);
      };
      im.onerror = function () { reject(new Error('Chargement image tweet bloqué')); };
      im.src = url + (url.includes('?') ? '&' : '?') + 'nm_v=' + Date.now();
    });
  }

  function detecterImagesTweetParent(toolbar) {
    const urls = [];
    const vus = new Set();
    let scope = toolbar.closest('[role="dialog"]') || document.querySelector('main') || document;
    scope.querySelectorAll('article[data-testid="tweet"] img[src*="pbs.twimg.com/media"]').forEach(function (im) {
      const src = im.currentSrc || im.src || '';
      if (!src || vus.has(src)) return;
      vus.add(src);
      urls.push(src);
    });
    return urls.slice(0, 4);
  }

  async function recupererBlobVideoDepuisReponse(rep) {
    if (rep && rep.b64) {
      return base64EnBlob(rep.b64, rep.mime || 'video/mp4');
    }
    if (!rep || !rep.chunked || !rep.id) {
      throw new Error('Flux vidéo manquant dans la réponse.');
    }
    const morceaux = [];
    let offset = 0;
    while (true) {
      const ch = await appelLocalGet('/ia/gemini-video/chunk/' + encodeURIComponent(rep.id) + '?offset=' + offset + '&taille=4194304', 45000);
      if (!ch || !ch.ok || !ch.b64) {
        throw new Error((ch && ch.erreur) || 'Erreur lors de la lecture d’un morceau vidéo.');
      }
      const bin = atob(ch.b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      morceaux.push(u8);
      if (ch.fini) break;
      offset = ch.suivant || (offset + u8.length);
    }
    return new Blob(morceaux, { type: rep.mime || 'video/mp4' });
  }

  function ouvrirModaleVideoGemini(toolbar) {
    const exist = document.getElementById('nm-x-video-modal');
    if (exist) exist.remove();

    const comp = trouverComposerDepuisToolbar(toolbar);
    const texteActuel = lireTexteEditeur(comp.editor);
    const imagesTweet = detecterImagesTweetParent(toolbar);

    const fond = document.createElement('div');
    fond.id = 'nm-x-video-modal';
    fond.className = 'nm-x-modal-fond';
    fond.innerHTML = `
      <div class="nm-x-modal" role="dialog" aria-label="Créer une vidéo avec Gemini">
        <div class="nm-x-modal-head">
          <div class="nm-x-modal-titre"><span>🎬</span><span>Créer une vidéo avec Gemini (Veo)</span></div>
          <button type="button" class="nm-x-modal-close" id="nm-vid-fermer" title="Fermer">✕</button>
        </div>
        <div class="nm-x-modal-corps">
          <textarea id="nm-vid-prompt" class="nm-x-textarea" placeholder="Décris la vidéo ou l'animation souhaitée (en français ou anglais)…"></textarea>
          <div class="nm-x-vid-bloc" id="nm-vid-drop">
            <div class="nm-x-vid-bloc-head">
              <span id="nm-vid-img-count">🖼️ Images de référence (optionnel · 0/6)</span>
              <div style="display:flex; gap:6px; align-items:center;">
                <button type="button" class="nm-x-btn-sec" id="nm-vid-vider-imgs" hidden style="padding:4px 10px; font-size:11.5px;">Vider</button>
                <button type="button" class="nm-x-btn-sec" id="nm-vid-add-imgs" style="padding:4px 10px; font-size:11.5px;">${SVG_IMG_ADD}<span>Ajouter image(s)</span></button>
                <input type="file" id="nm-vid-file-input" accept="image/*" multiple hidden>
              </div>
            </div>
            <div class="nm-x-thumbs" id="nm-vid-thumbs" hidden></div>
            <div id="nm-vid-hint" style="font-size:11.5px; color:#8b949e;">Glisse une ou plusieurs images ici, colle avec Ctrl+V ou clique sur « Ajouter image(s) ».</div>
            <div class="nm-x-tweet-imgs" id="nm-vid-tweet-imgs" hidden></div>
          </div>
          <div class="nm-x-ligne">
            <div class="nm-x-ratios" id="nm-vid-ratios">
              <button type="button" class="nm-x-ratio-btn actif" data-r="16:9">16:9 Paysage</button>
              <button type="button" class="nm-x-ratio-btn" data-r="9:16">9:16 Portrait</button>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="nm-x-btn-sec" id="nm-vid-mic" title="Dicter la description au micro (Whisper FR)">${SVG_MIC}<span>Dicter</span></button>
              <button type="button" class="nm-x-btn-pri" id="nm-vid-go">🎬 Générer</button>
            </div>
          </div>
          <div class="nm-x-statut" id="nm-vid-statut">Génération en arrière-plan 100 % invisible via gemini.google.com/videos.</div>
          <div class="nm-x-preview-wrap" id="nm-vid-preview-wrap">
            <video id="nm-vid-preview" class="nm-x-preview-vid" controls playsinline loop></video>
            <div class="nm-x-ligne">
              <a id="nm-vid-dl" class="nm-x-btn-sec" download="gemini-video-x.mp4" style="text-decoration:none;">⬇ Télécharger MP4</a>
              <button type="button" class="nm-x-btn-pri" id="nm-vid-joindre" style="background:#1d9bf0; color:#fff;">📎 Joindre au post X</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.documentElement.appendChild(fond);

    const taPrompt = fond.querySelector('#nm-vid-prompt');
    const dropZone = fond.querySelector('#nm-vid-drop');
    const lblCount = fond.querySelector('#nm-vid-img-count');
    const btnViderImgs = fond.querySelector('#nm-vid-vider-imgs');
    const btnAddImgs = fond.querySelector('#nm-vid-add-imgs');
    const inputFiles = fond.querySelector('#nm-vid-file-input');
    const thumbsWrap = fond.querySelector('#nm-vid-thumbs');
    const hintDrop = fond.querySelector('#nm-vid-hint');
    const tweetImgsWrap = fond.querySelector('#nm-vid-tweet-imgs');
    const btnFermer = fond.querySelector('#nm-vid-fermer');
    const btnGo = fond.querySelector('#nm-vid-go');
    const btnMic = fond.querySelector('#nm-vid-mic');
    const statut = fond.querySelector('#nm-vid-statut');
    const prevWrap = fond.querySelector('#nm-vid-preview-wrap');
    const prevVid = fond.querySelector('#nm-vid-preview');
    const btnDl = fond.querySelector('#nm-vid-dl');
    const btnJoindre = fond.querySelector('#nm-vid-joindre');

    if (texteActuel) taPrompt.value = texteActuel;
    setTimeout(function () { taPrompt.focus(); }, 40);

    let ratioChoisi = '16:9';
    let imagesRefs = [];
    let derniereVideoBlob = null;
    let derniereVideoUrl = '';
    let timerAttente = null;

    function majVignettes() {
      lblCount.textContent = '🖼️ Images de référence (optionnel · ' + imagesRefs.length + '/6)';
      btnViderImgs.hidden = imagesRefs.length === 0;
      thumbsWrap.hidden = imagesRefs.length === 0;
      hintDrop.style.display = imagesRefs.length >= 6 ? 'none' : 'block';
      thumbsWrap.innerHTML = '';
      imagesRefs.forEach(function (im, idx) {
        const card = document.createElement('div');
        card.className = 'nm-x-thumb';
        card.innerHTML = '<img src="' + im.previewUrl + '" alt=""><span class="nm-x-thumb-num">' + (idx + 1) + '</span><button type="button" class="nm-x-thumb-del" title="Retirer cette image">×</button>';
        card.querySelector('.nm-x-thumb-del').addEventListener('click', function () {
          imagesRefs.splice(idx, 1);
          majVignettes();
        });
        thumbsWrap.appendChild(card);
      });
    }

    async function ajouterFichiersImages(liste) {
      const restants = 6 - imagesRefs.length;
      if (restants <= 0) {
        afficherToast('Maximum 6 images de référence pour Gemini Vidéos.', '#f59e0b');
        return;
      }
      const selection = Array.from(liste || []).filter(function (f) {
        return f && (!f.type || /^image\//i.test(f.type));
      }).slice(0, restants);
      for (let i = 0; i < selection.length; i++) {
        try {
          const item = await preparerImagePourGemini(selection[i], selection[i].name || ('image-' + (imagesRefs.length + 1) + '.jpg'));
          imagesRefs.push(item);
        } catch (e) {
          afficherToast('⚠️ Image ignorée : ' + String(e.message || e), '#f59e0b');
        }
      }
      majVignettes();
    }

    if (imagesTweet.length) {
      tweetImgsWrap.hidden = false;
      const lib = document.createElement('span');
      lib.textContent = 'Images du post :';
      tweetImgsWrap.appendChild(lib);
      imagesTweet.forEach(function (u, i) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nm-x-tweet-img-btn';
        b.title = 'Ajouter cette image du post à la vidéo';
        b.innerHTML = '<img src="' + u + '" alt=""><span>+ #' + (i + 1) + '</span>';
        b.addEventListener('click', async function () {
          if (imagesRefs.length >= 6) return;
          b.disabled = true;
          try {
            const blob = await chargerImageTweetVersBlob(u);
            const item = await preparerImagePourGemini(blob, 'post-img-' + (i + 1) + '.jpg');
            imagesRefs.push(item);
            majVignettes();
          } catch (err) {
            afficherToast('⚠️ ' + String(err.message || err), '#f59e0b');
          } finally {
            b.disabled = false;
          }
        });
        tweetImgsWrap.appendChild(b);
      });
    }

    btnAddImgs.addEventListener('click', function () { inputFiles.click(); });
    inputFiles.addEventListener('change', function () {
      if (inputFiles.files && inputFiles.files.length) {
        ajouterFichiersImages(inputFiles.files);
      }
      inputFiles.value = '';
    });
    btnViderImgs.addEventListener('click', function () {
      imagesRefs = [];
      majVignettes();
    });

    dropZone.addEventListener('dragover', function (ev) {
      ev.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', function () {
      dropZone.classList.remove('dragover');
    });
    dropZone.addEventListener('drop', function (ev) {
      ev.preventDefault();
      dropZone.classList.remove('dragover');
      if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
        ajouterFichiersImages(ev.dataTransfer.files);
      }
    });

    fond.addEventListener('paste', function (ev) {
      const items = ev.clipboardData && ev.clipboardData.items ? Array.from(ev.clipboardData.items) : [];
      const imgsCollees = items.filter(function (it) { return it.kind === 'file' && /^image\//i.test(it.type); })
        .map(function (it) { return it.getAsFile(); })
        .filter(Boolean);
      if (imgsCollees.length) {
        ev.preventDefault();
        ajouterFichiersImages(imgsCollees);
      }
    });

    fond.querySelectorAll('#nm-vid-ratios .nm-x-ratio-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        ratioChoisi = b.getAttribute('data-r') || '16:9';
        fond.querySelectorAll('#nm-vid-ratios .nm-x-ratio-btn').forEach(function (x) { x.classList.toggle('actif', x === b); });
      });
    });

    const fermer = function () {
      clearInterval(timerAttente);
      document.removeEventListener('keydown', onEsc, true);
      if (derniereVideoUrl) {
        try { URL.revokeObjectURL(derniereVideoUrl); } catch (_) {}
        derniereVideoUrl = '';
      }
      fond.remove();
    };
    const onEsc = function (ev) { if (ev.key === 'Escape') fermer(); };
    document.addEventListener('keydown', onEsc, true);
    btnFermer.addEventListener('click', fermer);
    fond.addEventListener('click', function (ev) { if (ev.target === fond) fermer(); });

    const micModal = creerControleurMicro(
      function (txt) {
        const cur = taPrompt.value.trim();
        taPrompt.value = cur ? (cur + ' ' + txt) : txt;
        taPrompt.focus();
      },
      function (etat, chrono) {
        if (etat === 'recording') {
          btnMic.classList.add('rec');
          btnMic.innerHTML = SVG_STOP + '<span>' + (chrono || '0:00') + '</span>';
        } else if (etat === 'transcribing') {
          btnMic.classList.remove('rec');
          btnMic.innerHTML = SVG_SPIN + '<span>…</span>';
        } else {
          btnMic.classList.remove('rec');
          btnMic.innerHTML = SVG_MIC + '<span>Dicter</span>';
        }
      }
    );
    btnMic.addEventListener('click', function () { micModal.basculer(); });

    async function lancerGenerationVideo() {
      const prompt = taPrompt.value.trim();
      if (prompt.length < 2 && imagesRefs.length === 0) {
        statut.style.color = '#fbbf24';
        statut.textContent = 'Décris la vidéo souhaitée ou ajoute au moins une image de référence.';
        taPrompt.focus();
        return;
      }
      btnGo.disabled = true;
      btnGo.innerHTML = SVG_SPIN + '<span>Création…</span>';
      const debutGen = Date.now();
      clearInterval(timerAttente);
      const majChrono = function () {
        const s = Math.floor((Date.now() - debutGen) / 1000);
        const mm = Math.floor(s / 60);
        const ss = String(s % 60).padStart(2, '0');
        statut.style.color = '#8ab4f8';
        statut.textContent = '🎬 Génération Gemini Vidéos (Veo) en cours (' + mm + ':' + ss + ') — patiente environ 1 à 2 min…';
      };
      majChrono();
      timerAttente = setInterval(majChrono, 1000);

      try {
        const payload = {
          prompt: prompt,
          ratio: ratioChoisi,
          images: imagesRefs.map(function (im) {
            return { b64: im.b64, mime: im.mime, nom: im.nom };
          })
        };
        const rep = await appelLocal('/ia/gemini-video/generer', payload, 250000);
        if (!rep || !rep.ok) {
          statut.style.color = '#fca5a5';
          statut.textContent = '⚠️ ' + ((rep && rep.erreur) || 'Impossible de générer la vidéo via Gemini.');
          return;
        }
        statut.style.color = '#8ab4f8';
        statut.textContent = '📥 Préparation de la vidéo MP4…';
        const blobVid = await recupererBlobVideoDepuisReponse(rep);
        if (derniereVideoUrl) {
          try { URL.revokeObjectURL(derniereVideoUrl); } catch (_) {}
        }
        derniereVideoBlob = blobVid;
        derniereVideoUrl = URL.createObjectURL(blobVid);
        prevVid.src = derniereVideoUrl;
        btnDl.href = derniereVideoUrl;
        btnDl.download = 'gemini-video-' + Date.now() + '.mp4';
        prevWrap.style.display = 'flex';
        const mo = (blobVid.size / (1024 * 1024)).toFixed(2);
        statut.style.color = '#34d399';
        statut.textContent = '✓ Vidéo prête (' + mo + ' Mo · MP4) ! Clique sur « Joindre au post X ».';
      } catch (e) {
        statut.style.color = '#fca5a5';
        statut.textContent = '⚠️ ' + String(e.message || e);
      } finally {
        clearInterval(timerAttente);
        btnGo.disabled = false;
        btnGo.innerHTML = '🎬 Générer';
      }
    }

    btnGo.addEventListener('click', lancerGenerationVideo);
    taPrompt.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
        ev.preventDefault();
        lancerGenerationVideo();
      }
    });

    btnJoindre.addEventListener('click', function () {
      if (!derniereVideoBlob) return;
      if (joindreMediaAuComposer(toolbar, derniereVideoBlob, 'gemini-video-' + Date.now() + '.mp4', 'video/mp4', '🎬 Vidéo Gemini jointe à votre post X !')) {
        fermer();
      }
    });
  }

  // ============================================================================
  // Injection des 3 boutons dans chaque barre d'outils de composition X
  // ============================================================================
  function equiperToolbar(toolbar) {
    if (!toolbar || toolbar.dataset.nmXOutils === '1') return;
    toolbar.dataset.nmXOutils = '1';

    // Repérer la rangée d'icônes à gauche (celle qui contient les boutons Image / GIF / Emoji / Lieu)
    let conteneurIcones = toolbar.querySelector('[role="tablist"]')
      || (toolbar.firstElementChild && toolbar.firstElementChild.querySelector('button') ? toolbar.firstElementChild : null)
      || toolbar;
    // Sur X, la liste des icônes est souvent le parent direct du bouton Emoji / GIF / fileInput
    const btnMedia = toolbar.querySelector('[data-testid="fileInput"], [aria-label*="média" i], [aria-label*="media" i], [aria-label*="GIF" i], [aria-label*="emoji" i]');
    if (btnMedia) {
      let cur = btnMedia.parentElement;
      while (cur && cur !== toolbar) {
        if (cur.querySelectorAll('button').length >= 3) {
          conteneurIcones = cur;
          break;
        }
        cur = cur.parentElement;
      }
    }

    const groupe = document.createElement('div');
    groupe.className = 'nm-x-tools-grp';

    // 1. Bouton Banana (Création d'image IA)
    const btnBanana = document.createElement('button');
    btnBanana.type = 'button';
    btnBanana.className = 'nm-x-tool-btn';
    btnBanana.title = 'Créer une image avec Banana (Google Gemini)';
    btnBanana.setAttribute('aria-label', 'Créer une image avec Banana');
    btnBanana.innerHTML = SVG_BANANA;
    btnBanana.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      ouvrirModaleBanana(toolbar);
    });

    // 2. Bouton Gemini Vidéos (Veo + 1 ou plusieurs images)
    const btnVideo = document.createElement('button');
    btnVideo.type = 'button';
    btnVideo.className = 'nm-x-tool-btn';
    btnVideo.title = 'Créer une vidéo avec Gemini (Veo · images optionnelles)';
    btnVideo.setAttribute('aria-label', 'Créer une vidéo avec Gemini');
    btnVideo.innerHTML = SVG_VIDEO;
    btnVideo.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      ouvrirModaleVideoGemini(toolbar);
    });

    // 3. Bouton Micro (Dictée vocale française haute précision -> Whisper small)
    const btnMic = document.createElement('button');
    btnMic.type = 'button';
    btnMic.className = 'nm-x-tool-btn';
    btnMic.title = 'Dicter votre texte au micro (Français — Whisper Haute Précision)';
    btnMic.setAttribute('aria-label', 'Dicter au micro');
    btnMic.innerHTML = SVG_MIC;

    const micCtrl = creerControleurMicro(
      function (texteDicte) {
        const comp = trouverComposerDepuisToolbar(toolbar);
        if (!comp.editor) {
          afficherToast('⚠️ Zone de texte X introuvable.', '#f4212e');
          return;
        }
        injecterTexteDansEditeur(comp.editor, texteDicte, false);
        afficherToast('🎙️ Texte dicté ajouté !', '#00ba7c');
      },
      function (etat, chrono, niveauRms) {
        if (etat === 'recording') {
          btnMic.classList.add('rec');
          btnMic.disabled = false;
          btnMic.title = 'Cliquer pour arrêter et transcrire (Whisper FR)';
          const niv = Math.min(1, Number(niveauRms || 0));
          btnMic.style.boxShadow = '0 0 0 ' + Math.round(2 + niv * 7) + 'px rgba(244, 33, 46, ' + (0.28 + niv * 0.45).toFixed(2) + ')';
          if (btnMic.dataset.nmRec !== '1') {
            btnMic.dataset.nmRec = '1';
            btnMic.innerHTML = SVG_STOP + '<span class="nm-x-chrono">' + (chrono || '0:00') + '</span>';
          } else {
            const sp = btnMic.querySelector('.nm-x-chrono');
            if (sp) sp.textContent = chrono || '0:00';
          }
        } else if (etat === 'transcribing') {
          delete btnMic.dataset.nmRec;
          btnMic.style.boxShadow = '';
          btnMic.classList.remove('rec');
          btnMic.disabled = true;
          btnMic.title = 'Transcription en cours (Whisper FR)…';
          btnMic.innerHTML = SVG_SPIN;
        } else {
          delete btnMic.dataset.nmRec;
          btnMic.style.boxShadow = '';
          btnMic.classList.remove('rec');
          btnMic.disabled = false;
          btnMic.title = 'Dicter votre texte au micro (Français — Whisper Haute Précision)';
          btnMic.innerHTML = SVG_MIC;
        }
      }
    );

    btnMic.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      micCtrl.basculer();
    });

    // 4. Bouton Traduire Français -> Anglais (US) (avec bascule retour FR)
    const btnTrad = document.createElement('button');
    btnTrad.type = 'button';
    btnTrad.className = 'nm-x-tool-btn';
    btnTrad.title = 'Traduire mon texte : Français → Anglais (US)';
    btnTrad.setAttribute('aria-label', 'Traduire en anglais US');
    btnTrad.innerHTML = SVG_TRAD + '<span class="nm-x-badge-us">US</span>';

    let dernierOriginalFr = '';
    let dernierTraduitUs = '';

    btnTrad.addEventListener('click', async function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      const comp = trouverComposerDepuisToolbar(toolbar);
      if (!comp.editor) {
        afficherToast('⚠️ Zone de texte X introuvable.', '#f4212e');
        return;
      }
      const texte = lireTexteEditeur(comp.editor);
      if (!texte) {
        afficherToast('🌐 Écris ou dicte d’abord ton texte en français.', '#f59e0b');
        comp.editor.focus();
        return;
      }

      // Si le texte actuel est déjà la traduction US qu'on vient de poser, recliquer remet le français original
      if (dernierTraduitUs && texte === dernierTraduitUs && dernierOriginalFr) {
        injecterTexteDansEditeur(comp.editor, dernierOriginalFr, true);
        dernierTraduitUs = '';
        btnTrad.classList.remove('actif-us');
        btnTrad.title = 'Traduire mon texte : Français → Anglais (US)';
        btnTrad.innerHTML = SVG_TRAD + '<span class="nm-x-badge-us">US</span>';
        afficherToast('↺ Texte original français rétabli.', '#8ab4f8');
        return;
      }

      btnTrad.disabled = true;
      btnTrad.innerHTML = SVG_SPIN;
      try {
        const rep = await appelLocal('/ia/traduire', {
          texte: texte,
          source: 'fr',
          cible: 'en-US'
        }, 20000);
        if (!rep || !rep.ok || !rep.texte) {
          afficherToast('⚠️ ' + ((rep && rep.erreur) || 'Traduction impossible'), '#f4212e');
          btnTrad.innerHTML = SVG_TRAD + '<span class="nm-x-badge-us">US</span>';
          return;
        }
        dernierOriginalFr = texte;
        dernierTraduitUs = rep.texte.trim();
        injecterTexteDansEditeur(comp.editor, dernierTraduitUs, true);
        btnTrad.classList.add('actif-us');
        btnTrad.title = 'Traduit en anglais (US) — cliquer pour revenir au français';
        btnTrad.innerHTML = SVG_TRAD + '<span class="nm-x-badge-us">↺FR</span>';
        afficherToast('🇺🇸 Texte traduit en anglais (US) !', '#1d9bf0');
      } catch (e) {
        afficherToast('⚠️ Traduction : ' + String(e.message || e), '#f4212e');
        btnTrad.innerHTML = SVG_TRAD + '<span class="nm-x-badge-us">US</span>';
      } finally {
        btnTrad.disabled = false;
      }
    });

    // 5. Bouton Correction orthographique (Gemini) avec bascule retour original
    const btnCorr = document.createElement('button');
    btnCorr.type = 'button';
    btnCorr.className = 'nm-x-tool-btn';
    btnCorr.title = 'Corriger l’orthographe et la grammaire avec Gemini';
    btnCorr.setAttribute('aria-label', 'Corriger l’orthographe avec Gemini');
    btnCorr.innerHTML = SVG_CORR + '<span class="nm-x-badge-us">ABC</span>';

    let dernierAvantCorr = '';
    let dernierApresCorr = '';

    btnCorr.addEventListener('click', async function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      const comp = trouverComposerDepuisToolbar(toolbar);
      if (!comp.editor) {
        afficherToast('⚠️ Zone de texte X introuvable.', '#f4212e');
        return;
      }
      const texte = lireTexteEditeur(comp.editor);
      if (!texte) {
        afficherToast('✏️ Écris ou dicte d’abord ton texte à corriger.', '#f59e0b');
        comp.editor.focus();
        return;
      }
      if (dernierApresCorr && texte === dernierApresCorr && dernierAvantCorr) {
        injecterTexteDansEditeur(comp.editor, dernierAvantCorr, true);
        dernierApresCorr = '';
        btnCorr.classList.remove('actif-us');
        btnCorr.title = 'Corriger l’orthographe et la grammaire avec Gemini';
        btnCorr.innerHTML = SVG_CORR + '<span class="nm-x-badge-us">ABC</span>';
        afficherToast('↺ Texte d’origine rétabli.', '#8ab4f8');
        return;
      }

      btnCorr.disabled = true;
      btnCorr.innerHTML = SVG_SPIN;
      try {
        const rep = await appelLocal('/ia/corriger', { texte: texte }, 25000);
        if (!rep || !rep.ok || !rep.texte) {
          afficherToast('⚠️ ' + ((rep && rep.erreur) || 'Correction impossible'), '#f4212e');
          btnCorr.innerHTML = SVG_CORR + '<span class="nm-x-badge-us">ABC</span>';
          return;
        }
        dernierAvantCorr = texte;
        dernierApresCorr = rep.texte.trim();
        injecterTexteDansEditeur(comp.editor, dernierApresCorr, true);
        btnCorr.classList.add('actif-us');
        btnCorr.title = 'Corrigé par Gemini — cliquer pour revenir au texte d’origine';
        btnCorr.innerHTML = SVG_CORR + '<span class="nm-x-badge-us">✓</span>';
        afficherToast('✓ Orthographe corrigée (' + (rep.source || 'Gemini') + ')', '#00ba7c');
      } catch (e) {
        afficherToast('⚠️ Correction : ' + String(e.message || e), '#f4212e');
        btnCorr.innerHTML = SVG_CORR + '<span class="nm-x-badge-us">ABC</span>';
      } finally {
        btnCorr.disabled = false;
      }
    });

    groupe.appendChild(btnBanana);
    groupe.appendChild(btnVideo);
    groupe.appendChild(btnMic);
    groupe.appendChild(btnCorr);
    groupe.appendChild(btnTrad);
    conteneurIcones.appendChild(groupe);
  }

  function scannerToolbars() {
    document.querySelectorAll('[data-testid="toolBar"]').forEach(equiperToolbar);
  }

  injecterStyles();
  scannerToolbars();

  let timerScan = null;
  const obs = new MutationObserver(function () {
    clearTimeout(timerScan);
    timerScan = setTimeout(scannerToolbars, 250);
  });
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();
