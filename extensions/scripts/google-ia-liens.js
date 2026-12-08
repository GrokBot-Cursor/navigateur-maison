// Ouvre proprement dans un nouvel onglet les pages Google sensibles (Historique, Personnalisation,
// Applis connectées, Compte) qui renvoient HTTP 403 lorsqu'elles sont chargées dans une iframe,
// et garde l'iframe sur Google Mode IA.
(function () {
  'use strict';
  if (window.self === window.top) return;

  const URL_MODE_IA = 'https://www.google.com/search?udm=50';
  const URL_HISTORIQUE = 'https://myactivity.google.com/search-services/history/search?utm_source=aim&utm_campaign=aim_tm';
  const URL_PERSONNALISATION = 'https://www.google.com/search-personalization/';
  const DOMAINES_HORS_IFRAME = [
    'myactivity.google.com',
    'myaccount.google.com',
    'accounts.google.com',
    'policies.google.com',
    'support.google.com'
  ];
  const CHEMINS_GOOGLE_HORS_IFRAME = [
    '/search-personalization',
    '/preferences',
    '/history'
  ];
  const DATA_VALUES_HORS_IFRAME = new Set([
    'my_activity',
    'personalization',
    'connected_content_apps',
    'gen_ai_media_watermarking'
  ]);

  function estUrlHorsIframe(urlStr) {
    if (!urlStr || urlStr.startsWith('#') || urlStr.startsWith('javascript:')) return false;
    try {
      const u = new URL(urlStr, location.href);
      const h = u.hostname.toLowerCase();
      if (DOMAINES_HORS_IFRAME.some(function (d) { return h === d || h.endsWith('.' + d); })) {
        return true;
      }
      if (h === 'www.google.com' || h.endsWith('.google.com')) {
        const p = u.pathname.toLowerCase();
        if (CHEMINS_GOOGLE_HORS_IFRAME.some(function (pref) { return p.startsWith(pref); })) {
          return true;
        }
        // Redirections Google /url?q=... ou /url?url=...
        if (p === '/url') {
          const cible = u.searchParams.get('url') || u.searchParams.get('q') || '';
          if (cible && cible !== urlStr) return estUrlHorsIframe(cible);
        }
      }
    } catch (_) {}
    return false;
  }

  function ouvrirNouvelOnglet(url) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ action: 'gm_openInTab', url: url, active: true });
        return;
      }
    } catch (_) {}
    window.open(url, '_blank', 'noopener');
  }

  // Si l'iframe est déjà arrivée sur une page 403 / hors-iframe : ouvrir en vrai onglet et revenir sur Mode IA
  if (estUrlHorsIframe(location.href)) {
    ouvrirNouvelOnglet(location.href);
    try { location.replace(URL_MODE_IA); } catch (_) {}
    return;
  }

  // Marque nativement tous les liens sensibles en target="_blank" (imparable même si JS Google agit)
  function marquerLiensSensibles(racine) {
    if (!racine || !racine.querySelectorAll) return;
    const liens = racine.querySelectorAll('a[href]');
    for (let i = 0; i < liens.length; i++) {
      const a = liens[i];
      const dv = (a.getAttribute('data-value') || '').toLowerCase();
      const href = a.href || a.getAttribute('href') || '';
      if (DATA_VALUES_HORS_IFRAME.has(dv) || estUrlHorsIframe(href)) {
        if (a.getAttribute('target') !== '_blank') {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
        }
      }
    }
  }

  function extraireUrlSensible(cible) {
    if (!cible || !cible.closest) return '';
    const elLien = cible.closest('a[href], [data-url]');
    if (elLien) {
      const dv = (elLien.getAttribute('data-value') || '').toLowerCase();
      const href = elLien.href || elLien.getAttribute('href') || elLien.getAttribute('data-url') || '';
      if (href && (DATA_VALUES_HORS_IFRAME.has(dv) || estUrlHorsIframe(href))) {
        return href;
      }
    }
    const menuItem = cible.closest('[data-value], [role="menuitem"], g-menu-item, li, button, a');
    if (menuItem) {
      const dv = (menuItem.getAttribute('data-value') || '').toLowerCase();
      const txt = (menuItem.innerText || '').trim().toLowerCase();
      if (dv === 'my_activity' || txt.includes('historique de la recherche')) {
        const a = menuItem.matches('a[href]') ? menuItem : menuItem.querySelector('a[href]');
        return (a && a.href && a.href.startsWith('http')) ? a.href : URL_HISTORIQUE;
      }
      if (dv === 'personalization' || dv === 'connected_content_apps' || txt.includes('personnalisation') || txt.includes('applis connectées')) {
        const a = menuItem.matches('a[href]') ? menuItem : menuItem.querySelector('a[href]');
        return (a && a.href && a.href.startsWith('http')) ? a.href : URL_PERSONNALISATION;
      }
    }
    return '';
  }

  let dernierClicMs = 0;
  function intercepter(e) {
    const urlFinale = extraireUrlSensible(e.target);
    if (!urlFinale) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (e.type === 'click' || e.type === 'auxclick') {
      const maintenant = Date.now();
      if (maintenant - dernierClicMs > 300) {
        dernierClicMs = maintenant;
        ouvrirNouvelOnglet(urlFinale);
      }
    }
  }

  window.addEventListener('click', intercepter, true);
  window.addEventListener('auxclick', intercepter, true);

  document.addEventListener('DOMContentLoaded', function () {
    marquerLiensSensibles(document);
    try {
      const obs = new MutationObserver(function () { marquerLiensSensibles(document); });
      obs.observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) {}
  });
})();
