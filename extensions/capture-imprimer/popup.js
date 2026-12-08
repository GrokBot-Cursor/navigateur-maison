// Popup unifiée Imprimer & PDF (imprimante réelle, dialogue Windows, export PDF)

(function () {
  'use strict';

  const SERVICE_LOCAL = 'http://127.0.0.1:9223';
  const CLE_DERNIERE_IMP = 'nm_imp_derniere_v1';

  const $ = (id) => document.getElementById(id);

  let imprimantesListe = [];
  let urlOngletActif = '';

  async function ouvrirFichier(chemin, dossier = false) {
    try {
      await fetch(SERVICE_LOCAL + '/outils/ouvrir-fichier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chemin: chemin || '', dossier: Boolean(dossier) })
      });
    } catch (_) {}
  }

  function afficherStatut(texte, type = '', cheminFichier = '') {
    const el = $('imp-statut');
    if (!el) return;
    el.hidden = false;
    el.className = 'imp-statut' + (type ? ' ' + type : '');
    el.replaceChildren();

    if (!cheminFichier) {
      el.textContent = texte;
      return;
    }

    const ligne = document.createElement('div');
    ligne.className = 'imp-statut-ligne';

    const spanTexte = document.createElement('span');
    spanTexte.textContent = texte;
    ligne.appendChild(spanTexte);

    const actions = document.createElement('div');
    actions.className = 'imp-statut-actions';

    const creerBtn = (libelle, dossier) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'imp-lien-action';
      b.textContent = libelle;
      b.addEventListener('click', () => ouvrirFichier(cheminFichier, dossier));
      return b;
    };

    actions.appendChild(creerBtn('Ouvrir', false));
    actions.appendChild(creerBtn('Dossier', true));
    ligne.appendChild(actions);
    el.appendChild(ligne);
  }

  function majBadgeImprimante() {
    const sel = $('select-imprimante');
    const badge = $('badge-reelle');
    if (!sel || !badge) return;
    const imp = imprimantesListe.find((p) => p.nom === sel.value);
    if (!imp) {
      badge.hidden = true;
      return;
    }
    badge.hidden = false;
    if (imp.reelle) {
      badge.textContent = imp.hors_ligne ? 'Réelle (hors ligne)' : 'Imprimante réelle';
      badge.className = 'imp-badge';
    } else {
      badge.textContent = 'Virtuelle / PDF';
      badge.className = 'imp-badge virtuelle';
    }
  }

  function remplirListeImprimantes(data) {
    const sel = $('select-imprimante');
    if (!sel) return;
    imprimantesListe = Array.isArray(data.imprimantes) ? data.imprimantes : [];
    sel.innerHTML = '';

    if (!imprimantesListe.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = data.erreur || 'Aucune imprimante Windows détectée';
      sel.appendChild(opt);
      majBadgeImprimante();
      return;
    }

    let memo = '';
    try { memo = localStorage.getItem(CLE_DERNIERE_IMP) || ''; } catch (_) {}

    const reelles = imprimantesListe.filter((p) => p.reelle);
    const virtuelles = imprimantesListe.filter((p) => !p.reelle);

    const ajouterGroupe = (libelle, liste) => {
      if (!liste.length) return;
      const grp = document.createElement('optgroup');
      grp.label = libelle;
      liste.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.nom;
        opt.textContent = (p.defaut ? '★ ' : '') + p.nom + (p.hors_ligne ? ' (hors ligne)' : '');
        grp.appendChild(opt);
      });
      sel.appendChild(grp);
    };

    ajouterGroupe('Imprimantes réelles', reelles);
    ajouterGroupe('Imprimantes virtuelles', virtuelles);

    const nomsValides = new Set(imprimantesListe.map((p) => p.nom));
    if (memo && nomsValides.has(memo)) {
      sel.value = memo;
    } else if (data.defaut_reelle && nomsValides.has(data.defaut_reelle)) {
      sel.value = data.defaut_reelle;
    } else if (data.defaut_windows && nomsValides.has(data.defaut_windows)) {
      sel.value = data.defaut_windows;
    }

    majBadgeImprimante();
  }

  async function chargerImprimantes() {
    const btnRaf = $('btn-rafraichir-imp');
    if (btnRaf) btnRaf.disabled = true;
    try {
      // POST avec Content-Type application/json garantit l'envoi de l'en-tête Origin de l'extension
      const r = await fetch(SERVICE_LOCAL + '/outils/imprimantes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data && data.ok) {
        remplirListeImprimantes(data);
      } else {
        remplirListeImprimantes({ imprimantes: [], erreur: data.erreur || ('Erreur HTTP ' + r.status) });
      }
    } catch (e) {
      remplirListeImprimantes({ imprimantes: [], erreur: 'Service local injoignable' });
      afficherStatut('Service local 9223 injoignable : utilise « Aperçu navigateur ».', 'erreur');
    } finally {
      if (btnRaf) btnRaf.disabled = false;
    }
  }

  async function initialiserOngletActif() {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (tab) {
        urlOngletActif = tab.url || '';
        const lbl = $('imp-url-page');
        if (lbl) {
          lbl.textContent = tab.title || urlOngletActif || 'Page courante';
          lbl.title = urlOngletActif;
        }
      }
    } catch (_) {}
  }

  function basculerBoutons(bloquer) {
    ['btn-imprimer-direct', 'btn-enregistrer-pdf', 'btn-capture-png', 'btn-dialogue-windows', 'btn-apercu-chrome'].forEach((id) => {
      const b = $(id);
      if (b) b.disabled = bloquer;
    });
  }

  function lireOptionsMiseEnPage() {
    return {
      copies: Math.max(1, Math.min(99, parseInt($('input-copies')?.value || '1', 10) || 1)),
      paysage: ($('select-orientation')?.value === 'paysage'),
      couleur: ($('select-couleur')?.value !== 'nb'),
      formatPapier: $('select-format')?.value || 'A4',
      pages: ($('input-pages')?.value || '').trim(),
      arrierePlan: Boolean($('chk-arriere-plan')?.checked),
      pageComplete: Boolean($('chk-page-complete')?.checked)
    };
  }

  async function lancerImpression(dialogueSysteme) {
    const sel = $('select-imprimante');
    const imprimante = sel ? sel.value : '';
    try {
      if (imprimante) localStorage.setItem(CLE_DERNIERE_IMP, imprimante);
    } catch (_) {}

    const opts = lireOptionsMiseEnPage();

    basculerBoutons(true);
    afficherStatut(
      dialogueSysteme
        ? 'Préparation du dialogue Windows…'
        : `Envoi vers ${imprimante || "l'imprimante réelle"}…`
    );

    try {
      const r = await fetch(SERVICE_LOCAL + '/outils/imprimer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlOngletActif,
          imprimante: imprimante,
          copies: opts.copies,
          paysage: opts.paysage,
          couleur: opts.couleur,
          arriere_plan: opts.arrierePlan,
          format_papier: opts.formatPapier,
          pages: opts.pages,
          page_complete: opts.pageComplete,
          dialogue_systeme: Boolean(dialogueSysteme)
        })
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data && data.ok) {
        if (dialogueSysteme) {
          afficherStatut(`Dialogue Windows ouvert (${data.imprimante || imprimante || 'imprimante réelle'}).`, 'succes');
          setTimeout(() => window.close(), 1200);
        } else {
          afficherStatut(`Impression envoyée (${data.pages || 1} page(s)) → ${data.imprimante || imprimante}.`, 'succes');
          setTimeout(() => window.close(), 2200);
        }
      } else {
        afficherStatut(data.erreur || 'Échec de l’impression.', 'erreur');
      }
    } catch (e) {
      afficherStatut('Erreur réseau : ' + String(e), 'erreur');
    } finally {
      basculerBoutons(false);
    }
  }

  async function enregistrerEnPdf() {
    const opts = lireOptionsMiseEnPage();
    basculerBoutons(true);
    afficherStatut('Génération du PDF en cours…');

    try {
      const r = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlOngletActif,
          complete: true,
          format_pdf: true,
          paysage: opts.paysage,
          arriere_plan: opts.arrierePlan,
          format_papier: opts.formatPapier,
          pages: opts.pages,
          page_complete: opts.pageComplete
        })
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data && data.ok) {
        const taille = data.taille_ko != null ? ` (${data.taille_ko} Ko)` : '';
        afficherStatut(`PDF enregistré${taille} : ${data.fichier || 'document.pdf'}`, 'succes', data.chemin || '');
      } else {
        afficherStatut(data.erreur || 'Erreur lors de l’export PDF.', 'erreur');
      }
    } catch (e) {
      afficherStatut('Erreur réseau : ' + String(e), 'erreur');
    } finally {
      basculerBoutons(false);
    }
  }

  async function capturerPageEntierePng() {
    basculerBoutons(true);
    afficherStatut('Capture de la page entière en PNG…');
    try {
      const r = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlOngletActif,
          complete: true,
          format_pdf: false
        })
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data && data.ok) {
        const taille = data.taille_ko != null ? ` (${data.taille_ko} Ko)` : '';
        afficherStatut(`Capture PNG enregistrée${taille} : ${data.fichier || 'capture.png'}`, 'succes', data.chemin || '');
      } else {
        afficherStatut(data.erreur || 'Erreur lors de la capture PNG.', 'erreur');
      }
    } catch (e) {
      afficherStatut('Erreur réseau : ' + String(e), 'erreur');
    } finally {
      basculerBoutons(false);
    }
  }

  async function lancerApercuNavigateur() {
    const opts = lireOptionsMiseEnPage();
    basculerBoutons(true);
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) throw new Error('Onglet actif introuvable');
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [opts.pageComplete],
        func: (deplier) => {
          if (!deplier) {
            window.print();
            return;
          }
          const vus = new Set();
          const mods = [];
          const sx = window.scrollX || 0;
          const sy = window.scrollY || 0;
          const enregistrer = (el) => {
            if (!el || !el.setAttribute || vus.has(el)) return;
            vus.add(el);
            mods.push({
              el,
              hadStyle: el.hasAttribute('style'),
              cssText: el.getAttribute('style') || '',
              st: el.scrollTop || 0,
              sl: el.scrollLeft || 0
            });
          };
          const vpW = window.innerWidth || 1024;
          const vpH = window.innerHeight || 768;
          const ovSet = new Set(['auto', 'scroll', 'hidden', 'clip']);
          const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'BR', 'HR', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'BUTTON', 'SVG', 'PATH', 'CANVAS', 'IMG', 'VIDEO', 'AUDIO']);
          if (document.documentElement) enregistrer(document.documentElement);
          if (document.body) enregistrer(document.body);

          const st = document.createElement('style');
          st.id = '__nm_apercu_full_css';
          st.textContent = 'html,body{overflow:visible!important;height:auto!important;max-height:none!important;min-height:0!important;max-width:none!important;}';
          (document.head || document.documentElement).appendChild(st);

          for (const el of Array.from(document.querySelectorAll('*'))) {
            if (!el || el === document.documentElement || el === document.body || skip.has(el.tagName)) continue;
            let cs;
            try { cs = getComputedStyle(el); } catch (_) { continue; }
            if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;
            const ovY = ovSet.has(cs.overflowY) || ovSet.has(cs.overflow);
            const ovX = ovSet.has(cs.overflowX) || ovSet.has(cs.overflow);
            const dy = ovY && el.scrollHeight > el.clientHeight + 4;
            const dx = ovX && el.scrollWidth > el.clientWidth + 4;
            if (!dy && !dx) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width < 20 || rect.height < 20) continue;
            enregistrer(el);
            el.style.setProperty('overflow', 'visible', 'important');
            el.style.setProperty('overflow-x', 'visible', 'important');
            el.style.setProperty('overflow-y', 'visible', 'important');
            el.style.setProperty('height', 'auto', 'important');
            el.style.setProperty('max-height', 'none', 'important');
            el.style.setProperty('max-width', 'none', 'important');
            el.scrollTop = 0;
            el.scrollLeft = 0;
            if (dx) {
              el.style.setProperty('min-width', Math.min(16000, el.scrollWidth) + 'px', 'important');
              el.style.setProperty('width', 'max-content', 'important');
            }
            if ((cs.position === 'fixed' || cs.position === 'absolute') && rect.width >= vpW * 0.7 && rect.height >= vpH * 0.7) {
              el.style.setProperty('position', 'static', 'important');
              el.style.setProperty('bottom', 'auto', 'important');
              el.style.setProperty('right', 'auto', 'important');
            }
            let p = el.parentElement;
            while (p && p !== document.documentElement) {
              if (p !== document.body) {
                enregistrer(p);
                p.style.setProperty('overflow', 'visible', 'important');
                p.style.setProperty('overflow-x', 'visible', 'important');
                p.style.setProperty('overflow-y', 'visible', 'important');
                p.style.setProperty('height', 'auto', 'important');
                p.style.setProperty('max-height', 'none', 'important');
                p.style.setProperty('max-width', 'none', 'important');
              }
              p = p.parentElement;
            }
          }

          let restaure = false;
          const nettoyer = () => {
            if (restaure) return;
            restaure = true;
            document.getElementById('__nm_apercu_full_css')?.remove();
            for (let i = mods.length - 1; i >= 0; i--) {
              const m = mods[i];
              try {
                if (m.hadStyle) m.el.setAttribute('style', m.cssText);
                else m.el.removeAttribute('style');
              } catch (_) {}
            }
            for (let i = mods.length - 1; i >= 0; i--) {
              const m = mods[i];
              try { m.el.scrollTop = m.st; m.el.scrollLeft = m.sl; } catch (_) {}
            }
            try { window.scrollTo(sx, sy); } catch (_) {}
          };
          window.addEventListener('afterprint', nettoyer, { once: true });
          setTimeout(nettoyer, 60000);
          window.print();
        }
      });
      window.close();
    } catch (e) {
      afficherStatut('Aperçu indisponible sur cette page : utilise « Imprimer sur l’imprimante ».', 'erreur');
      basculerBoutons(false);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initialiserOngletActif();
    chargerImprimantes();

    $('select-imprimante')?.addEventListener('change', () => {
      majBadgeImprimante();
      try { localStorage.setItem(CLE_DERNIERE_IMP, $('select-imprimante').value); } catch (_) {}
    });
    $('btn-rafraichir-imp')?.addEventListener('click', chargerImprimantes);
    $('btn-imprimer-direct')?.addEventListener('click', () => lancerImpression(false));
    $('btn-enregistrer-pdf')?.addEventListener('click', enregistrerEnPdf);
    $('btn-capture-png')?.addEventListener('click', capturerPageEntierePng);
    $('btn-dialogue-windows')?.addEventListener('click', () => lancerImpression(true));
    $('btn-apercu-chrome')?.addEventListener('click', lancerApercuNavigateur);
  });
})();
