// Navigateur maison — Clic automatique sur Retrostic (fenêtre réduite ouverte par JEU RETRO)
// Ne fait RIEN sur un onglet normal : il agit seulement si le Service Worker confirme que cet
// onglet est la fenêtre cachée d'un téléchargement JEU RETRO. Aucun délai fixe : on surveille
// l'état du bouton (disabled, classe, aria, texte) et on clique dès qu'il est actif.
// Aucun contournement : si Cloudflare affiche une vérification, on abandonne et on le signale.
(function () {
  'use strict';
  if (window.top !== window) return;

  function envoyer(msg) {
    try { chrome.runtime.sendMessage(msg, function () { void chrome.runtime.lastError; }); } catch (_) {}
  }

  function estCloudflare() {
    const t = (document.title || '').toLowerCase();
    if (/just a moment|un instant|attention required|vérification|verify you are human/.test(t)) return true;
    return !!document.querySelector('#challenge-form, #challenge-running, #cf-challenge-running, .cf-turnstile, iframe[src*="challenges.cloudflare.com"]');
  }

  function visible(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }

  function estActif(el) {
    if (!el || !visible(el)) return false;
    if (el.disabled || el.hasAttribute('disabled')) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    if (/(^|\s)(disabled|inactive|loading)(\s|$)/i.test(el.className || '')) return false;
    const cs = getComputedStyle(el);
    if (cs.pointerEvents === 'none' || parseFloat(cs.opacity || '1') < 0.5) return false;
    // Texte de compte à rebours dans le bouton (ex. « Télécharger dans 5 s »)
    if (/\b\d+\s*(s|sec|secondes?|seconds?)\b/i.test(el.textContent || '')) return false;
    return true;
  }

  function trouverBouton() {
    const direct = document.querySelector('button.rom_down, button[form="dl"]');
    if (direct) return direct;
    const cands = Array.from(document.querySelectorAll('button, a.btn, input[type="submit"]'));
    return cands.find(function (el) {
      const t = (el.textContent || el.value || '').trim();
      return /(t[ée]l[ée]charger|download).*rom/i.test(t) && !/jouer|play/i.test(t);
    }) || null;
  }

  function lienDirect() {
    const a = document.querySelector('a[href*="downloads.retrostic.com"]');
    if (a && a.href) return a.href;
    const scripts = Array.from(document.scripts || []);
    for (const s of scripts) {
      const m = /location\.href\s*=\s*["'](https:\/\/downloads\.retrostic\.com\/[^"']+)["']/i.exec(s.textContent || '');
      if (m) return m[1];
    }
    return '';
  }

  // Page du jeu : attendre le bouton actif puis cliquer (une seule fois)
  function pageJeu() {
    let clique = false;
    let dernierSignal = 0;
    const iv = setInterval(function () {
      if (clique) { clearInterval(iv); return; }
      if (estCloudflare()) { clearInterval(iv); envoyer({ type: 'nm-retro-dl-statut', etape: 'cloudflare' }); return; }
      const lien = lienDirect();
      if (lien) { clearInterval(iv); envoyer({ type: 'nm-retro-dl-url', url: lien }); return; }
      const b = trouverBouton();
      if (b && estActif(b)) {
        clique = true;
        clearInterval(iv);
        envoyer({ type: 'nm-retro-dl-statut', etape: 'clic' });
        b.click();
        return;
      }
      if (Date.now() - dernierSignal > 1500) {
        dernierSignal = Date.now();
        envoyer({ type: 'nm-retro-dl-statut', etape: 'attente-bouton' });
      }
    }, 200);
    // Le Service Worker coupe tout au bout de 30 s si rien ne démarre.
  }

  // Page « Le téléchargement va bientôt débuter » : le site lance lui-même le fichier à la fin
  // de son chrono (durée variable). On suit le chrono ; secours si rien ne part.
  function pageCompteARebours() {
    const compteur = document.getElementById('odbrojuvaj');
    let zeroDepuis = 0;
    let secoursEnvoye = false;
    // retro5 : l'adresse du fichier est déjà dans la page. On l'envoie tout de suite (chrono > 0)
    // pour que le Service Worker récupère le fichier et ferme cette fenêtre avant que le site
    // ne lance son propre téléchargement (fenêtre « Enregistrer sous »).
    const lienTot = lienDirect();
    if (lienTot && !estCloudflare()) {
      const n0 = compteur ? parseInt((compteur.textContent || '').trim(), 10) : NaN;
      if (!isNaN(n0)) envoyer({ type: 'nm-retro-dl-statut', etape: 'compte', secondes: n0 });
      envoyer({ type: 'nm-retro-dl-url', url: lienTot });
      return;
    }
    const iv = setInterval(function () {
      if (estCloudflare()) { clearInterval(iv); envoyer({ type: 'nm-retro-dl-statut', etape: 'cloudflare' }); return; }
      const n = compteur ? parseInt((compteur.textContent || '').trim(), 10) : NaN;
      if (!isNaN(n)) envoyer({ type: 'nm-retro-dl-statut', etape: 'compte', secondes: n });
      const lienMaintenant = lienDirect();
      if (lienMaintenant) { secoursEnvoye = true; clearInterval(iv); envoyer({ type: 'nm-retro-dl-url', url: lienMaintenant }); return; }
      if (!isNaN(n) && n <= 0 && !zeroDepuis) zeroDepuis = Date.now();
      if (!compteur && !zeroDepuis) zeroDepuis = Date.now() + 8000;
      if (zeroDepuis && Date.now() - zeroDepuis > 4000 && !secoursEnvoye) {
        const lien = lienDirect();
        secoursEnvoye = true;
        clearInterval(iv);
        if (lien) envoyer({ type: 'nm-retro-dl-url', url: lien });
        else envoyer({ type: 'nm-retro-dl-statut', etape: 'introuvable' });
      }
    }, 500);
  }

  try {
    chrome.runtime.sendMessage({ type: 'nm-retro-dl-suis-je-auto' }, function (rep) {
      if (chrome.runtime.lastError || !rep || !rep.auto) return;
      if (/\/download\/?$/i.test(location.pathname)) pageCompteARebours();
      else pageJeu();
    });
  } catch (_) {}
})();
