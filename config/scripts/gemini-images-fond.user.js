// ==UserScript==
// @name         Gemini Images — Définir en fond d'écran (Nano Banana)
// @namespace    NavigateurMaison
// @version      1.0.0
// @description  Ajoute un bouton « Définir en fond d'écran » sur chaque image générée sur gemini.google.com/images pour l'appliquer en 1 clic sur la page Accueil.
// @author       Navigateur Maison
// @match        https://gemini.google.com/*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-end
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;

  const SERVICE_URL = 'http://127.0.0.1:9223';

  const style = document.createElement('style');
  style.textContent = `
    .nm-gem-fond-btn {
      position: absolute;
      right: 10px;
      bottom: 10px;
      z-index: 999;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(20, 22, 26, 0.88);
      color: #ffffff;
      font: 700 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      cursor: pointer;
      backdrop-filter: blur(8px);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
      transition: background 0.15s, border-color 0.15s, transform 0.12s;
    }
    .nm-gem-fond-btn:hover {
      background: #1d9bf0;
      border-color: #1d9bf0;
      transform: translateY(-1px);
    }
    .nm-gem-fond-btn:disabled { opacity: 0.7; cursor: wait; }
  `;
  (document.head || document.documentElement).appendChild(style);

  function envoyerFond(b64, mime) {
    return new Promise(function (resolve, reject) {
      const payload = JSON.stringify({ b64: b64, mime: mime || 'image/png' });
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'POST',
          url: SERVICE_URL + '/accueil/fond/importer-b64',
          headers: { 'Content-Type': 'application/json' },
          data: payload,
          timeout: 25000,
          onload: function (r) {
            try { resolve(JSON.parse(r.responseText || '{}')); }
            catch (_) { reject(new Error('HTTP ' + r.status)); }
          },
          onerror: function () { reject(new Error('Service local inaccessible')); }
        });
      } else {
        fetch(SERVICE_URL + '/accueil/fond/importer-b64', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        }).then(function (r) { return r.json(); }).then(resolve).catch(reject);
      }
    });
  }

  async function extraireImageB64(img) {
    const src = img.src || '';
    try {
      const opts = src.startsWith('blob:') ? {} : { credentials: 'include' };
      const r = await fetch(src, opts);
      const blob = await r.blob();
      if (blob && blob.size > 4000) {
        const dataUrl = await new Promise(function (res, rej) {
          const fr = new FileReader();
          fr.onloadend = function () { res(String(fr.result || '')); };
          fr.onerror = rej;
          fr.readAsDataURL(blob);
        });
        if (dataUrl.includes(',')) {
          return { mime: blob.type || 'image/png', b64: dataUrl.split(',')[1] };
        }
      }
    } catch (_) {}
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    cv.getContext('2d').drawImage(img, 0, 0);
    return { mime: 'image/png', b64: cv.toDataURL('image/png').split(',')[1] };
  }

  function scannerImages() {
    const imgs = document.querySelectorAll('img');
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      if (img.dataset.nmFondOk) continue;
      if (img.naturalWidth < 380 || img.naturalHeight < 220) continue;
      if (/avatar|profile|icon|logo/i.test(img.src || '')) continue;
      const parent = img.parentElement;
      if (!parent) continue;
      img.dataset.nmFondOk = '1';
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nm-gem-fond-btn';
      btn.textContent = '🖼️ Fond d’écran';
      btn.title = 'Appliquer cette image en fond d’écran de la page Accueil';
      btn.addEventListener('click', async function (e) {
        e.preventDefault();
        e.stopPropagation();
        btn.disabled = true;
        btn.textContent = '⏳ Envoi…';
        try {
          const d = await extraireImageB64(img);
          const rep = await envoyerFond(d.b64, d.mime);
          if (rep && rep.ok) {
            btn.textContent = '✓ Appliqué !';
            setTimeout(function () { btn.textContent = '🖼️ Fond d’écran'; btn.disabled = false; }, 2500);
          } else {
            btn.textContent = '⚠ Erreur';
            setTimeout(function () { btn.textContent = '🖼️ Fond d’écran'; btn.disabled = false; }, 2500);
          }
        } catch (_) {
          btn.textContent = '⚠ Erreur';
          setTimeout(function () { btn.textContent = '🖼️ Fond d’écran'; btn.disabled = false; }, 2500);
        }
      });
      parent.appendChild(btn);
    }
  }

  setInterval(scannerImages, 2000);
})();
