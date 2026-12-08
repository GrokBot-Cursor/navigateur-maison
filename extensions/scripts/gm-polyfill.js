// Navigateur maison - Polyfill Greasemonkey / Tampermonkey (Lot 6bis)
// Fournit les API standard GM_* et GM.* aux UserScripts exécutés dans Chromium.

(function (global) {
  'use strict';

  // Évite la double initialisation
  if (global.__GM_POLYFILL_CHARGE__) return;
  global.__GM_POLYFILL_CHARGE__ = true;

  // 1. GM_addStyle : injection directe de CSS dans le document
  function GM_addStyle(css) {
    if (!css) return null;
    const style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.textContent = css;
    const target = document.head || document.documentElement || document.body;
    if (target) {
      target.appendChild(style);
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        (document.head || document.documentElement || document.body).appendChild(style);
      }, { once: true });
    }
    return style;
  }

  // 2. GM_setClipboard : copie dans le presse-papiers
  function GM_setClipboard(data, info) {
    const texte = String(data != null ? data : '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texte).catch(() => {
        _fallbackClipboard(texte);
      });
    } else {
      _fallbackClipboard(texte);
    }
  }

  function _fallbackClipboard(texte) {
    try {
      const ta = document.createElement('textarea');
      ta.value = texte;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {
      console.warn('[GM_setClipboard] Copie impossible :', e);
    }
  }

  // 3. GM_openInTab : ouverture d'onglet via l'extension ou window.open
  function GM_openInTab(url, options) {
    const opts = typeof options === 'object' && options !== null ? options : {};
    const active = opts.active !== false;

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage({
          action: 'gm_openInTab',
          url: url,
          active: active
        }, () => {
          if (chrome.runtime.lastError) {
            window.open(url, '_blank');
          }
        });
        return { close: () => {}, closed: false };
      } catch (e) {
        window.open(url, '_blank');
        return { close: () => {}, closed: false };
      }
    }
    window.open(url, '_blank');
    return { close: () => {}, closed: false };
  }

  // 4. GM_xmlhttpRequest : requêtes HTTP sans restriction CORS via le service worker
  function GM_xmlhttpRequest(details) {
    if (!details || !details.url) {
      if (details && typeof details.onerror === 'function') details.onerror({ error: 'URL manquante' });
      return;
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage({
          action: 'gm_xhr',
          details: {
            method: (details.method || 'GET').toUpperCase(),
            url: details.url,
            headers: details.headers || {},
            data: details.data || null,
            timeout: details.timeout || 20000,
            responseType: details.responseType || 'text'
          }
        }, function (res) {
          if (chrome.runtime.lastError || !res) {
            const errObj = { error: (chrome.runtime.lastError && chrome.runtime.lastError.message) || 'Communication extension échouée' };
            if (typeof details.onerror === 'function') details.onerror(errObj);
            if (typeof details.onloadend === 'function') details.onloadend(errObj);
            return;
          }

          if (res.error) {
            if (res.timedOut && typeof details.ontimeout === 'function') {
              details.ontimeout(res);
            } else if (typeof details.onerror === 'function') {
              details.onerror(res);
            }
          } else {
            if (typeof details.onload === 'function') details.onload(res);
          }
          if (typeof details.onloadend === 'function') details.onloadend(res);
        });
        return { abort: () => {} };
      } catch (e) {
        // Repli direct fetch si sendMessage échoue
      }
    }

    // Repli Fetch direct (contexte page / MAIN world)
    const ctrl = new AbortController();
    const timer = details.timeout ? setTimeout(() => ctrl.abort(), details.timeout) : null;
    fetch(details.url, {
      method: details.method || 'GET',
      headers: details.headers || {},
      body: (details.method && !['GET', 'HEAD'].includes(details.method.toUpperCase())) ? details.data : undefined,
      signal: ctrl.signal
    }).then(async (resp) => {
      if (timer) clearTimeout(timer);
      const text = await resp.text();
      const headersStr = Array.from(resp.headers.entries()).map(([k, v]) => `${k}: ${v}`).join('\r\n');
      const obj = {
        status: resp.status,
        statusText: resp.statusText,
        responseText: text,
        responseHeaders: headersStr,
        finalUrl: resp.url,
        readyState: 4
      };
      if (typeof details.onload === 'function') details.onload(obj);
      if (typeof details.onloadend === 'function') details.onloadend(obj);
    }).catch((err) => {
      if (timer) clearTimeout(timer);
      const isTimeout = err.name === 'AbortError';
      const obj = {
        error: err.message,
        timedOut: isTimeout,
        status: 0,
        statusText: isTimeout ? 'Timeout' : 'Network Error',
        readyState: 4
      };
      if (isTimeout && typeof details.ontimeout === 'function') details.ontimeout(obj);
      else if (typeof details.onerror === 'function') details.onerror(obj);
      if (typeof details.onloadend === 'function') details.onloadend(obj);
    });

    return { abort: () => ctrl.abort() };
  }

  // 5. Stockage GM_getValue / GM_setValue / GM_deleteValue / GM_listValues
  const PREFIX_STORAGE = '__nm_gm_';
  function GM_getValue(key, defVal) {
    try {
      const v = localStorage.getItem(PREFIX_STORAGE + key);
      return v !== null ? JSON.parse(v) : defVal;
    } catch (e) {
      return defVal;
    }
  }

  function GM_setValue(key, val) {
    try {
      localStorage.setItem(PREFIX_STORAGE + key, JSON.stringify(val));
    } catch (e) {
      console.warn('[GM_setValue] Impossible d\'écrire :', e);
    }
  }

  function GM_deleteValue(key) {
    try {
      localStorage.removeItem(PREFIX_STORAGE + key);
    } catch (e) {}
  }

  function GM_listValues() {
    const cles = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX_STORAGE)) {
          cles.push(k.slice(PREFIX_STORAGE.length));
        }
      }
    } catch (e) {}
    return cles;
  }

  // 6. GM_registerMenuCommand / GM_unregisterMenuCommand
  const _menuCommands = new Map();
  let _menuCmdSeq = 1;
  function GM_registerMenuCommand(nom, callback) {
    const id = 'gm_cmd_' + (_menuCmdSeq++);
    if (typeof callback === 'function') {
      _menuCommands.set(id, { nom: String(nom || ''), callback: callback });
    }
    return id;
  }
  function GM_unregisterMenuCommand(id) {
    _menuCommands.delete(id);
  }

  // 7. GM_log et GM_info
  function GM_log(...args) {
    console.log('[NavigateurMaison::UserScript]', ...args);
  }

  const GM_info = {
    script: {
      name: document.title || 'UserScript',
      version: '1.0.0',
      namespace: 'NavigateurMaison'
    },
    scriptHandler: 'NavigateurMaison',
    version: '6bis-1.0'
  };

  // Exposition dans le contexte global
  global.GM_addStyle = GM_addStyle;
  global.GM_setClipboard = GM_setClipboard;
  global.GM_openInTab = GM_openInTab;
  global.GM_xmlhttpRequest = GM_xmlhttpRequest;
  global.GM_getValue = GM_getValue;
  global.GM_setValue = GM_setValue;
  global.GM_deleteValue = GM_deleteValue;
  global.GM_listValues = GM_listValues;
  global.GM_registerMenuCommand = GM_registerMenuCommand;
  global.GM_unregisterMenuCommand = GM_unregisterMenuCommand;
  global.GM_log = GM_log;
  global.GM_info = GM_info;
  global.unsafeWindow = global;

  // Objet standard GM moderne (asynchrone / Promesses)
  global.GM = {
    addStyle: GM_addStyle,
    setClipboard: (data, info) => Promise.resolve(GM_setClipboard(data, info)),
    openInTab: (url, opt) => Promise.resolve(GM_openInTab(url, opt)),
    xmlHttpRequest: (details) => GM_xmlhttpRequest(details),
    getValue: (key, defVal) => Promise.resolve(GM_getValue(key, defVal)),
    setValue: (key, val) => Promise.resolve(GM_setValue(key, val)),
    deleteValue: (key) => Promise.resolve(GM_deleteValue(key)),
    listValues: () => Promise.resolve(GM_listValues()),
    registerMenuCommand: (nom, cb) => Promise.resolve(GM_registerMenuCommand(nom, cb)),
    unregisterMenuCommand: (id) => Promise.resolve(GM_unregisterMenuCommand(id)),
    info: GM_info
  };

})(typeof window !== 'undefined' ? window : globalThis);
