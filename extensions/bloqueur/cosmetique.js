// Navigateur maison - bloqueur de pub :
// 1. Demande au service worker le masquage propre à ce site + applique les zones personnalisées.
// 2. Fournit le sélecteur visuel moderne de zones à filtrer (façon uBlock, style gris charbon & blanc).
(function () {
  'use strict';
  if (window.__bloqueurMaison) { return; }
  window.__bloqueurMaison = true;

  const STYLE_ZONES_ID = 'nm-bloqueur-zones-perso';
  const STYLE_APERCU_ID = 'nm-bloqueur-apercu-zone';

  function appliquerCssZonesPerso(zones) {
    const sels = (Array.isArray(zones) ? zones : [])
      .map(function (z) { return z && typeof z.selecteur === 'string' ? z.selecteur.trim() : ''; })
      .filter(Boolean);
    let st = document.getElementById(STYLE_ZONES_ID);
    if (!sels.length) {
      if (st) st.remove();
      return;
    }
    if (!st) {
      st = document.createElement('style');
      st.id = STYLE_ZONES_ID;
      (document.head || document.documentElement).appendChild(st);
    }
    st.textContent = sels.map(function (s) {
      return s + ' { display: none !important; visibility: hidden !important; }';
    }).join('\n');
  }

  // Demande initiale des règles cosmétiques et zones personnalisées du site
  try {
    chrome.runtime.sendMessage({ type: 'cosmetique' })
      .then(function (rep) {
        if (rep && Array.isArray(rep.zones)) {
          appliquerCssZonesPerso(rep.zones);
        }
      })
      .catch(function () {});
  } catch (e) { /* module rechargé */ }

  // ============================================================================
  // Sélecteur visuel de zones à bloquer (fenêtre principale uniquement)
  // ============================================================================
  let pickerActif = false;
  let nettoyagePicker = null;

  function echapperCssIdent(str) {
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(str);
    }
    return String(str).replace(/([ !"#$%&'()*+,.\/:;<=>?@[\\\]^`{|}~])/g, '\\$1');
  }

  function genererSelecteurPourElement(el) {
    if (!el || el.nodeType !== 1) return '';
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') return '';

    // 1. ID stable (éviter les IDs purement numériques ou très aléatoires)
    if (el.id && !/^\d+$/.test(el.id) && el.id.length <= 64 && !/[0-9a-f]{12,}/i.test(el.id)) {
      const selId = '#' + echapperCssIdent(el.id);
      try {
        if (document.querySelectorAll(selId).length === 1) return selId;
      } catch (_) {}
    }

    // 2. Classes pertinentes propres
    const classes = Array.from(el.classList || []).filter(function (c) {
      return c && c.length >= 2 && c.length <= 48 && !/^(active|hover|focus|show|hide|open|is-|has-|js-)/i.test(c) && !/[0-9]{5,}/.test(c);
    });
    if (classes.length) {
      const selCls = tag + '.' + classes.slice(0, 2).map(echapperCssIdent).join('.');
      try {
        const nb = document.querySelectorAll(selCls).length;
        if (nb >= 1 && nb <= 6) return selCls;
      } catch (_) {}
    }

    // 3. Attributs stables fréquents (data-testid, aria-label, role, iframe src)
    const testId = el.getAttribute('data-testid') || el.getAttribute('data-ad') || el.getAttribute('data-widget');
    if (testId && testId.length <= 64) {
      const attr = el.hasAttribute('data-testid') ? 'data-testid' : (el.hasAttribute('data-ad') ? 'data-ad' : 'data-widget');
      const selAttr = tag + '[' + attr + '="' + testId.replace(/"/g, '\\"') + '"]';
      try {
        if (document.querySelectorAll(selAttr).length <= 6) return selAttr;
      } catch (_) {}
    }

    // 4. Chemin DOM concis avec nth-of-type
    const morceaux = [];
    let cur = el;
    for (let prof = 0; prof < 5 && cur && cur.nodeType === 1; prof++) {
      const t = cur.tagName.toLowerCase();
      if (t === 'html' || t === 'body') break;
      if (cur.id && !/^\d+$/.test(cur.id) && cur.id.length <= 64) {
        morceaux.unshift('#' + echapperCssIdent(cur.id));
        break;
      }
      const cls = Array.from(cur.classList || []).filter(function (c) {
        return c && c.length >= 2 && c.length <= 40 && !/[0-9]{5,}/.test(c);
      });
      let part = t;
      if (cls.length) {
        part += '.' + echapperCssIdent(cls[0]);
      }
      const parent = cur.parentElement;
      if (parent) {
        const memes = Array.from(parent.children).filter(function (ch) { return ch.tagName === cur.tagName; });
        if (memes.length > 1) {
          part += ':nth-of-type(' + (memes.indexOf(cur) + 1) + ')';
        }
      }
      morceaux.unshift(part);
      const essai = morceaux.join(' > ');
      try {
        if (document.querySelectorAll(essai).length === 1) return essai;
      } catch (_) {}
      cur = parent;
    }
    return morceaux.join(' > ') || tag;
  }

  function libelleCourtPourElement(el, sel) {
    if (!el) return sel;
    const tag = el.tagName.toLowerCase();
    const r = el.getBoundingClientRect();
    const dims = Math.round(r.width) + '×' + Math.round(r.height);
    if (el.id) return tag + '#' + el.id + ' (' + dims + ')';
    const cls = Array.from(el.classList || []).slice(0, 2).join('.');
    if (cls) return tag + '.' + cls + ' (' + dims + ')';
    return sel.slice(0, 48) + ' (' + dims + ')';
  }

  function demarrerSelecteurZone() {
    if (window.self !== window.top) return;
    if (pickerActif && nettoyagePicker) {
      nettoyagePicker();
      return;
    }
    pickerActif = true;

    const hote = document.createElement('div');
    hote.id = 'nm-bloqueur-picker-host';
    hote.style.cssText = 'position:fixed; inset:0; z-index:2147483647; pointer-events:none;';
    const sh = hote.attachShadow({ mode: 'open' });

    sh.innerHTML = `
      <style>
        * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
        .cadre {
          position: fixed;
          display: none;
          border: 2px solid #ffffff;
          background: rgba(255, 255, 255, 0.14);
          border-radius: 6px;
          box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.34);
          pointer-events: none;
          transition: all 0.05s ease-out;
        }
        .cadre.verrouille {
          border-color: #ef4444;
          background: rgba(239, 68, 68, 0.22);
        }
        .etiq {
          position: fixed;
          display: none;
          background: rgba(32, 32, 35, 0.96);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 600;
          max-width: 340px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          pointer-events: none;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
        }
        .panneau {
          position: fixed;
          bottom: 18px;
          left: 50%;
          transform: translateX(-50%);
          width: min(560px, calc(100vw - 24px));
          background: rgba(34, 34, 37, 0.97);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 18px;
          padding: 12px 14px;
          box-shadow: 0 16px 44px rgba(0, 0, 0, 0.7);
          backdrop-filter: blur(14px);
          pointer-events: auto;
          display: flex;
          flex-direction: column;
          gap: 9px;
        }
        .ligne {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .titre {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-size: 13px;
          font-weight: 700;
        }
        .sous {
          font-size: 11.5px;
          color: #a1a1aa;
        }
        .champ {
          width: 100%;
          background: #1a1a1c;
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 10px;
          padding: 7px 10px;
          font: 500 12px ui-monospace, SFMono-Regular, Consolas, monospace;
          outline: none;
        }
        .champ:focus { border-color: rgba(255, 255, 255, 0.45); }
        .grp { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .btn {
          height: 32px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: #3a3a3d;
          color: #ffffff;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: background 0.14s, border-color 0.14s, color 0.14s;
        }
        .btn:hover { background: #4d4d52; border-color: rgba(255, 255, 255, 0.3); }
        .btn:disabled { opacity: 0.45; cursor: not-allowed; }
        .btn.actif { background: #5a5a60; border-color: rgba(255, 255, 255, 0.55); }
        .btn.primaire { background: #ffffff; border-color: #ffffff; color: #18181b; font-weight: 700; }
        .btn.primaire:hover { background: #e4e4e7; border-color: #e4e4e7; }
      </style>
      <div class="cadre" id="cadre"></div>
      <div class="etiq" id="etiq"></div>
      <div class="panneau" id="panneau">
        <div class="ligne">
          <div class="titre">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2"/></svg>
            <span>Filtrer une zone du site</span>
          </div>
          <span class="sous" id="info-mode">Survolez la zone à masquer puis cliquez dessus</span>
        </div>
        <div id="bloc-edition" style="display:none; flex-direction:column; gap:8px;">
          <input type="text" class="champ" id="champ-sel" placeholder="Sélecteur CSS de la zone…">
          <div class="ligne">
            <div class="grp">
              <button type="button" class="btn" id="btn-parent" title="Élargir à la zone parente">▲ Parent</button>
              <button type="button" class="btn" id="btn-enfant" title="Revenir à la zone plus précise">▼ Enfant</button>
              <button type="button" class="btn" id="btn-apercu" title="Tester le masquage avant de confirmer">Aperçu</button>
              <button type="button" class="btn" id="btn-reprendre" title="Choisir un autre élément">Autre zone</button>
            </div>
            <div class="grp">
              <button type="button" class="btn" id="btn-annuler">Annuler</button>
              <button type="button" class="btn primaire" id="btn-bloquer">Bloquer cette zone</button>
            </div>
          </div>
        </div>
        <div class="ligne" id="bloc-attente">
          <span class="sous">Échap pour quitter</span>
          <button type="button" class="btn" id="btn-fermer-init">Annuler</button>
        </div>
      </div>
    `;

    document.documentElement.appendChild(hote);

    const cadre = sh.getElementById('cadre');
    const etiq = sh.getElementById('etiq');
    const infoMode = sh.getElementById('info-mode');
    const blocEdition = sh.getElementById('bloc-edition');
    const blocAttente = sh.getElementById('bloc-attente');
    const champSel = sh.getElementById('champ-sel');
    const btnParent = sh.getElementById('btn-parent');
    const btnEnfant = sh.getElementById('btn-enfant');
    const btnApercu = sh.getElementById('btn-apercu');
    const btnReprendre = sh.getElementById('btn-reprendre');
    const btnBloquer = sh.getElementById('btn-bloquer');
    const btnAnnuler = sh.getElementById('btn-annuler');
    const btnFermerInit = sh.getElementById('btn-fermer-init');

    let verrouille = false;
    let elementCible = null;
    let historiqueEnfants = [];
    let modeApercu = false;

    function retirerApercu() {
      modeApercu = false;
      btnApercu.classList.remove('actif');
      btnApercu.textContent = 'Aperçu';
      const st = document.getElementById(STYLE_APERCU_ID);
      if (st) st.remove();
    }

    function appliquerApercu(sel) {
      let st = document.getElementById(STYLE_APERCU_ID);
      if (!st) {
        st = document.createElement('style');
        st.id = STYLE_APERCU_ID;
        (document.head || document.documentElement).appendChild(st);
      }
      st.textContent = sel + ' { display: none !important; visibility: hidden !important; }';
    }

    function dessinerCadre(el) {
      if (!el || el === hote || el === document.documentElement || el === document.body) {
        cadre.style.display = 'none';
        etiq.style.display = 'none';
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      cadre.style.display = 'block';
      cadre.style.left = Math.round(r.left) + 'px';
      cadre.style.top = Math.round(r.top) + 'px';
      cadre.style.width = Math.round(r.width) + 'px';
      cadre.style.height = Math.round(r.height) + 'px';
      const sel = genererSelecteurPourElement(el);
      etiq.textContent = libelleCourtPourElement(el, sel);
      etiq.style.display = 'block';
      etiq.style.left = Math.max(8, Math.min(window.innerWidth - 350, Math.round(r.left))) + 'px';
      etiq.style.top = (r.top > 34 ? Math.round(r.top - 30) : Math.min(window.innerHeight - 130, Math.round(r.bottom + 8))) + 'px';
    }

    function majCompteurSelecteur() {
      const sel = champSel.value.trim();
      if (!sel) {
        infoMode.textContent = 'Saisissez un sélecteur CSS valide';
        btnBloquer.disabled = true;
        return;
      }
      try {
        const nb = document.querySelectorAll(sel).length;
        infoMode.textContent = nb + ' élément' + (nb > 1 ? 's' : '') + ' ciblé' + (nb > 1 ? 's' : '') + ' sur cette page';
        btnBloquer.disabled = false;
        if (modeApercu) appliquerApercu(sel);
      } catch (_) {
        infoMode.textContent = 'Sélecteur CSS invalide';
        btnBloquer.disabled = true;
      }
    }

    function selectionnerElement(el) {
      elementCible = el;
      verrouille = true;
      cadre.classList.add('verrouille');
      dessinerCadre(el);
      champSel.value = genererSelecteurPourElement(el);
      blocAttente.style.display = 'none';
      blocEdition.style.display = 'flex';
      btnEnfant.disabled = historiqueEnfants.length === 0;
      btnParent.disabled = !el.parentElement || el.parentElement === document.body || el.parentElement === document.documentElement;
      majCompteurSelecteur();
    }

    function estDansPicker(ev) {
      return ev.target === hote || (ev.composedPath && ev.composedPath().includes(hote));
    }

    function onMove(ev) {
      if (verrouille || estDansPicker(ev)) return;
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (el && el !== hote) {
        elementCible = el;
        dessinerCadre(el);
      }
    }

    function onClick(ev) {
      if (estDansPicker(ev)) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      if (verrouille) return;
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (el && el !== hote && el !== document.body && el !== document.documentElement) {
        historiqueEnfants = [];
        selectionnerElement(el);
      }
    }

    function onKey(ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        if (nettoyagePicker) nettoyagePicker();
      }
    }

    nettoyagePicker = function () {
      retirerApercu();
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      hote.remove();
      pickerActif = false;
      nettoyagePicker = null;
    };

    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);

    champSel.addEventListener('input', majCompteurSelecteur);

    btnParent.addEventListener('click', function () {
      if (!elementCible || !elementCible.parentElement) return;
      const p = elementCible.parentElement;
      if (p === document.body || p === document.documentElement) return;
      retirerApercu();
      historiqueEnfants.push(elementCible);
      selectionnerElement(p);
    });

    btnEnfant.addEventListener('click', function () {
      if (!historiqueEnfants.length) return;
      retirerApercu();
      const prev = historiqueEnfants.pop();
      selectionnerElement(prev);
    });

    btnApercu.addEventListener('click', function () {
      const sel = champSel.value.trim();
      if (!sel) return;
      if (modeApercu) {
        retirerApercu();
        cadre.style.display = 'block';
      } else {
        modeApercu = true;
        btnApercu.classList.add('actif');
        btnApercu.textContent = 'Afficher';
        cadre.style.display = 'none';
        etiq.style.display = 'none';
        appliquerApercu(sel);
      }
    });

    btnReprendre.addEventListener('click', function () {
      retirerApercu();
      verrouille = false;
      historiqueEnfants = [];
      cadre.classList.remove('verrouille');
      blocEdition.style.display = 'none';
      blocAttente.style.display = 'flex';
      infoMode.textContent = 'Survolez la zone à masquer puis cliquez dessus';
    });

    btnAnnuler.addEventListener('click', function () { if (nettoyagePicker) nettoyagePicker(); });
    btnFermerInit.addEventListener('click', function () { if (nettoyagePicker) nettoyagePicker(); });

    btnBloquer.addEventListener('click', async function () {
      const sel = champSel.value.trim();
      if (!sel) return;
      const lib = libelleCourtPourElement(elementCible, sel);
      try {
        await chrome.runtime.sendMessage({
          type: 'ajouterZonePerso',
          site: location.hostname,
          selecteur: sel,
          libelle: lib
        });
      } catch (_) {}
      if (nettoyagePicker) nettoyagePicker();
    });
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return false;
    if (msg.type === 'appliquerZonesPerso') {
      appliquerCssZonesPerso(msg.zones || []);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'demarrerSelecteurZone') {
      demarrerSelecteurZone();
      sendResponse({ ok: true });
      return true;
    }
    return false;
  });
})();
