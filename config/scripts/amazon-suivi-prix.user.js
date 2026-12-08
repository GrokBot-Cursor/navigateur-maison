// ==UserScript==
// @name         Amazon Suivi Prix (Navigateur Maison)
// @namespace    https://navigateur.maison/
// @version      1.0.0
// @description  Ajoute un bouton « Surveiller ce prix » sur chaque fiche produit Amazon et synchronise automatiquement le prix avec le panneau Amazon du Navigateur Maison.
// @author       Navigateur Maison
// @match        *://*.amazon.fr/*
// @match        *://*.amazon.com/*
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  function extraireAsin() {
    const m = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i);
    if (m) return m[1].toUpperCase();
    const inp = document.querySelector('input[name="ASIN"], input#ASIN');
    if (inp && /^[A-Z0-9]{10}$/i.test(inp.value || '')) return inp.value.toUpperCase();
    return null;
  }

  function lirePrixPage() {
    const selecteurs = [
      '#corePriceDisplay_desktop_feature_div .a-price .a-offscreen',
      '#corePrice_feature_div .a-price .a-offscreen',
      '.apexPriceToPay .a-offscreen',
      '#price_inside_buybox',
      '#priceblock_ourprice',
      '#priceblock_dealprice',
      '.a-price .a-offscreen'
    ];
    for (let i = 0; i < selecteurs.length; i++) {
      const el = document.querySelector(selecteurs[i]);
      if (el && el.textContent) {
        const txt = el.textContent.replace(/[\u00a0\u202f\s]/g, '');
        const m = txt.match(/(\d+(?:[.,]\d{1,2})?)/);
        if (m) {
          const val = parseFloat(m[1].replace(',', '.'));
          if (val > 0) return val;
        }
      }
    }
    return null;
  }

  function lireInfosProduit() {
    const asin = extraireAsin();
    if (!asin) return null;
    const titreEl = document.querySelector('#productTitle');
    const titre = titreEl ? titreEl.textContent.trim().replace(/\s+/g, ' ') : document.title.replace(/\s*:\s*Amazon.*$/i, '').trim();
    const imgEl = document.querySelector('#landingImage, #imgBlkFront, #main-image');
    const image = imgEl ? (imgEl.getAttribute('data-old-hires') || imgEl.src || '') : '';
    const prix = lirePrixPage();
    return {
      asin: asin,
      url: location.origin + '/dp/' + asin,
      titre: titre.slice(0, 180),
      prix: prix,
      image: image
    };
  }

  function injecterBoutonSurveillance() {
    const infos = lireInfosProduit();
    if (!infos || document.getElementById('nav-maison-amz-suivi-box')) return;

    const cible =
      document.querySelector('#corePriceDisplay_desktop_feature_div') ||
      document.querySelector('#corePrice_feature_div') ||
      document.querySelector('#desktop_buybox') ||
      document.querySelector('#titleSection');
    if (!cible) return;

    const box = document.createElement('div');
    box.id = 'nav-maison-amz-suivi-box';
    box.style.cssText = 'margin:10px 0; padding:10px 12px; background:#131921; border:1px solid #ff9900; border-radius:10px; color:#fff; font-family:system-ui,sans-serif; font-size:12px; display:flex; flex-wrap:wrap; align-items:center; gap:8px; box-shadow:0 2px 8px rgba(0,0,0,0.25);';

    const prixTxt = infos.prix !== null ? (infos.prix.toFixed(2).replace('.', ',') + ' €') : 'Prix détecté auto';
    box.innerHTML = `
      <span style="font-weight:700; color:#ff9900;">📉 Navigateur Maison</span>
      <span style="color:#d1d5db;">Actuel : <b>${prixTxt}</b></span>
      <input type="number" id="nav-amz-cible-input" step="0.01" min="0" placeholder="Prix cible €" style="width:105px; padding:4px 8px; border-radius:6px; border:1px solid #374151; background:#0b0f14; color:#fff; font-size:12px;">
      <button type="button" id="nav-amz-btn-suivre" style="background:#ff9900; color:#000; border:0; border-radius:999px; padding:6px 12px; font-weight:700; font-size:12px; cursor:pointer;">Surveiller ce prix</button>
      <span id="nav-amz-statut" style="font-size:11px; color:#9ca3af;"></span>
    `;

    cible.parentNode.insertBefore(box, cible.nextSibling);

    const btn = box.querySelector('#nav-amz-btn-suivre');
    const inpCible = box.querySelector('#nav-amz-cible-input');
    const statut = box.querySelector('#nav-amz-statut');

    window.addEventListener('message', function (ev) {
      if (ev.source !== window || !ev.data || ev.data.type !== 'NAV_MAISON_AMAZON_REPONSE') return;
      if (ev.data.ok) {
        btn.textContent = '✓ Surveillé !';
        btn.style.background = '#00ba7c';
        btn.style.color = '#fff';
        statut.style.color = '#00ba7c';
        statut.textContent = 'Ajouté au panneau Amazon du Navigateur Maison.';
      } else {
        btn.disabled = false;
        btn.textContent = 'Surveiller ce prix';
        statut.style.color = '#f87171';
        statut.textContent = ev.data.erreur || 'Service local indisponible.';
      }
    });

    btn.addEventListener('click', function () {
      const frais = lireInfosProduit() || infos;
      const cibleVal = inpCible && inpCible.value ? parseFloat(inpCible.value) : null;
      btn.disabled = true;
      btn.textContent = 'Enregistrement…';
      statut.textContent = '';
      window.postMessage({
        type: 'NAV_MAISON_AMAZON_SUIVRE',
        payload: {
          asin: frais.asin,
          url: frais.url,
          titre: frais.titre,
          prix: frais.prix,
          prix_cible: cibleVal,
          image: frais.image
        }
      }, '*');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injecterBoutonSurveillance);
  } else {
    injecterBoutonSurveillance();
  }
  setTimeout(injecterBoutonSurveillance, 1500);
})();
