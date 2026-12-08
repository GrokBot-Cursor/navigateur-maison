// Logique du popup G Apps (grille, recherche instantanée, glisser-déposer et gestion)

(function () {
  'use strict';

  const { ICONES_SVG, extraireHote, urlFaviconPour, trouverAppPourUrl } = window.GAPPS_COMMUN;

  const $ = (id) => document.getElementById(id);

  let etatApps = [];
  let etatOptions = {};
  let ongletActif = null;
  let idGlisse = null;
  let timerToast = null;

  function afficherToast(texte) {
    const t = $('toast');
    t.textContent = texte;
    t.hidden = false;
    clearTimeout(timerToast);
    timerToast = setTimeout(() => { t.hidden = true; }, 1800);
  }

  function creerElementIcone(app, tailleMini = false) {
    const wrap = document.createElement('div');
    wrap.className = tailleMini ? 'item-gestion-ic' : 'tuile-icone';

    if (app.icone && ICONES_SVG[app.icone]) {
      wrap.innerHTML = ICONES_SVG[app.icone];
      return wrap;
    }

    if (!tailleMini) wrap.classList.add('fallback-img');
    const img = document.createElement('img');
    img.alt = app.nom || '';
    img.src = app.favicon || urlFaviconPour(app.url);
    img.onerror = () => {
      const lettre = (app.nom || extraireHote(app.url) || '?').charAt(0).toUpperCase();
      wrap.innerHTML = `<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" rx="11" fill="#3c4043"/><text x="24" y="31" text-anchor="middle" fill="#ffffff" font-family="Segoe UI,sans-serif" font-weight="700" font-size="22">${lettre}</text></svg>`;
      wrap.classList.remove('fallback-img');
    };
    wrap.appendChild(img);
    return wrap;
  }

  async function envoyer(msg) {
    return await chrome.runtime.sendMessage(msg);
  }

  async function charger() {
    const rep = await envoyer({ type: 'GAPPS_LIRE' });
    if (rep && rep.ok) {
      etatApps = rep.apps || [];
      etatOptions = rep.options || {};
    }

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      ongletActif = tabs && tabs[0] ? tabs[0] : null;
    } catch (_) {
      ongletActif = null;
    }

    majBandeauOnglet();
    rendreGrille();
    remplirReglages();
  }

  function majBandeauOnglet() {
    const bandeau = $('bandeau-onglet');
    if (!ongletActif || !/^https?:/i.test(ongletActif.url || '')) {
      bandeau.hidden = true;
      return;
    }
    bandeau.hidden = false;

    const appConnue = trouverAppPourUrl(etatApps, ongletActif.url);
    const icCont = $('ic-onglet-actif');
    icCont.innerHTML = '';
    if (appConnue && appConnue.icone && ICONES_SVG[appConnue.icone]) {
      icCont.innerHTML = ICONES_SVG[appConnue.icone];
    } else {
      const img = document.createElement('img');
      img.src = ongletActif.favIconUrl || urlFaviconPour(ongletActif.url);
      img.alt = '';
      icCont.appendChild(img);
    }

    const btnAjout = $('btn-ajouter-onglet');
    if (appConnue) {
      btnAjout.textContent = '✓ Ajouté';
      btnAjout.classList.add('present');
      btnAjout.title = `${appConnue.nom} est déjà dans G Apps (cliquer pour ajouter quand même cette page)`;
    } else {
      btnAjout.textContent = '+ Ajouter';
      btnAjout.classList.remove('present');
      btnAjout.title = 'Ajouter ce site à G Apps';
    }
  }

  function filtrerApps() {
    const q = ($('champ-recherche').value || '').trim().toLowerCase();
    $('btn-effacer-recherche').hidden = !q;
    if (!q) return etatApps;
    return etatApps.filter((a) => {
      const nom = (a.nom || '').toLowerCase();
      const url = (a.url || '').toLowerCase();
      return nom.includes(q) || url.includes(q);
    });
  }

  async function lancerApp(app, modeForce = null) {
    const mode = modeForce || (app.mode && app.mode !== 'auto' ? app.mode : etatOptions.modeOuvertureDefaut);
    if (mode === 'appli') {
      await envoyer({ type: 'GAPPS_OUVRIR_APPLI', url: app.url, fermerOngletSource: false });
    } else {
      await envoyer({ type: 'GAPPS_OUVRIR_ONGLET', url: app.url });
    }
    window.close();
  }

  function rendreGrille() {
    const grille = $('grille-apps');
    const liste = filtrerApps();
    grille.innerHTML = '';
    $('vide-recherche').hidden = liste.length > 0;

    const modeDefaut = etatOptions.modeOuvertureDefaut || 'appli';

    for (const app of liste) {
      const tuile = document.createElement('div');
      tuile.className = 'tuile-app';
      tuile.draggable = !$('champ-recherche').value.trim();
      tuile.dataset.id = app.id;
      tuile.title = `${app.nom}\n${app.url}\n(Clic gauche : ${modeDefaut === 'appli' ? 'Fenêtre Appli' : 'Nouvel onglet'} • Clic molette : Nouvel onglet)`;

      tuile.appendChild(creerElementIcone(app, false));

      const nom = document.createElement('div');
      nom.className = 'tuile-nom';
      nom.textContent = app.nom;
      tuile.appendChild(nom);

      // Bouton alternatif discret au survol (ouvrir en Onglet si défaut=Appli, ou en Appli si défaut=Onglet)
      const modePrincipal = app.mode && app.mode !== 'auto' ? app.mode : modeDefaut;
      const modeAlt = modePrincipal === 'appli' ? 'onglet' : 'appli';
      const btnAlt = document.createElement('button');
      btnAlt.type = 'button';
      btnAlt.className = 'tuile-alt-btn';
      btnAlt.textContent = modeAlt === 'appli' ? '↗' : '⧉';
      btnAlt.title = modeAlt === 'appli' ? "Ouvrir dans l'appli (fenêtre dédiée)" : 'Ouvrir dans un nouvel onglet';
      btnAlt.addEventListener('click', (e) => {
        e.stopPropagation();
        lancerApp(app, modeAlt);
      });
      tuile.appendChild(btnAlt);

      tuile.addEventListener('click', () => lancerApp(app));
      tuile.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.preventDefault();
          lancerApp(app, 'onglet');
        }
      });

      // Réorganisation par glisser-déposer
      tuile.addEventListener('dragstart', (e) => {
        idGlisse = app.id;
        tuile.classList.add('glisse');
        e.dataTransfer.effectAllowed = 'move';
      });
      tuile.addEventListener('dragend', () => {
        idGlisse = null;
        tuile.classList.remove('glisse');
        grille.querySelectorAll('.cible-drop').forEach((el) => el.classList.remove('cible-drop'));
      });
      tuile.addEventListener('dragover', (e) => {
        if (!idGlisse || idGlisse === app.id) return;
        e.preventDefault();
        tuile.classList.add('cible-drop');
      });
      tuile.addEventListener('dragleave', () => {
        tuile.classList.remove('cible-drop');
      });
      tuile.addEventListener('drop', async (e) => {
        e.preventDefault();
        tuile.classList.remove('cible-drop');
        if (!idGlisse || idGlisse === app.id) return;
        const iSrc = etatApps.findIndex((a) => a.id === idGlisse);
        const iDst = etatApps.findIndex((a) => a.id === app.id);
        if (iSrc < 0 || iDst < 0) return;
        const [deplace] = etatApps.splice(iSrc, 1);
        etatApps.splice(iDst, 0, deplace);
        await envoyer({ type: 'GAPPS_SAUVER_APPS', apps: etatApps });
        rendreGrille();
        rendreListeGestion();
      });

      grille.appendChild(tuile);
    }
  }

  function remplirReglages() {
    $('opt-bulle-active').checked = etatOptions.bulleActive !== false;
    $('opt-bulle-portee').value = etatOptions.bullePortee || 'apps';
    $('opt-mode-defaut').value = etatOptions.modeOuvertureDefaut || 'appli';
    $('opt-fermer-source').checked = etatOptions.fermerOngletSource !== false;
    rendreListeGestion();
  }

  function rendreListeGestion() {
    const cont = $('liste-gestion-apps');
    $('nb-apps').textContent = String(etatApps.length);
    cont.innerHTML = '';

    for (const app of etatApps) {
      const lig = document.createElement('div');
      lig.className = 'item-gestion';
      lig.appendChild(creerElementIcone(app, true));

      const info = document.createElement('div');
      info.className = 'item-gestion-info';
      const b = document.createElement('b');
      b.textContent = app.nom;
      const s = document.createElement('span');
      s.textContent = extraireHote(app.url) || app.url;
      info.appendChild(b);
      info.appendChild(s);
      lig.appendChild(info);

      const act = document.createElement('div');
      act.className = 'item-gestion-actions';

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.textContent = '✎';
      btnEdit.title = 'Modifier';
      btnEdit.addEventListener('click', () => {
        $('edit-id').value = app.id;
        $('edit-nom').value = app.nom;
        $('edit-url').value = app.url;
        $('edit-mode').value = app.mode || 'auto';
        $('titre-form-app').textContent = 'Modifier l\'application';
        $('btn-annuler-edit').hidden = false;
        $('edit-nom').focus();
      });

      const btnSup = document.createElement('button');
      btnSup.type = 'button';
      btnSup.textContent = '✕';
      btnSup.title = 'Supprimer';
      btnSup.addEventListener('click', async () => {
        const rep = await envoyer({ type: 'GAPPS_SUPPRIMER_APP', id: app.id });
        if (rep && rep.ok) {
          etatApps = rep.apps;
          rendreGrille();
          rendreListeGestion();
          majBandeauOnglet();
          afficherToast('Application supprimée');
        }
      });

      act.appendChild(btnEdit);
      act.appendChild(btnSup);
      lig.appendChild(act);
      cont.appendChild(lig);
    }
  }

  function basculerVueReglages(afficher) {
    $('vue-grille').hidden = afficher;
    $('vue-reglages').hidden = !afficher;
    $('btn-reglages').classList.toggle('actif', afficher);
    if (!afficher) {
      $('champ-recherche').focus();
    }
  }

  function viderFormulaireApp() {
    $('edit-id').value = '';
    $('edit-nom').value = '';
    $('edit-url').value = '';
    $('edit-mode').value = 'auto';
    $('titre-form-app').textContent = 'Ajouter une application';
    $('btn-annuler-edit').hidden = true;
  }

  // Événements
  $('champ-recherche').addEventListener('input', () => {
    if (!$('vue-reglages').hidden) basculerVueReglages(false);
    rendreGrille();
  });

  $('champ-recherche').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const liste = filtrerApps();
      if (liste.length > 0) {
        e.preventDefault();
        lancerApp(liste[0]);
      }
    }
  });

  $('btn-effacer-recherche').addEventListener('click', () => {
    $('champ-recherche').value = '';
    rendreGrille();
    $('champ-recherche').focus();
  });

  $('btn-reglages').addEventListener('click', () => {
    basculerVueReglages($('vue-reglages').hidden);
  });

  $('btn-retour-grille').addEventListener('click', () => basculerVueReglages(false));

  $('btn-ouvrir-onglet-appli').addEventListener('click', async () => {
    if (!ongletActif || !ongletActif.url) return;
    await envoyer({
      type: 'GAPPS_OUVRIR_APPLI',
      url: ongletActif.url,
      ongletSourceId: ongletActif.id
    });
    window.close();
  });

  if ($('btn-ouvrir-onglet-edge')) {
    $('btn-ouvrir-onglet-edge').addEventListener('click', async () => {
      if (!ongletActif || !ongletActif.url) return;
      const rep = await envoyer({
        type: 'GAPPS_OUVRIR_EDGE',
        url: ongletActif.url,
        ongletSourceId: ongletActif.id,
        fermerOngletSource: false
      });
      if (rep && rep.ok) {
        window.close();
      } else {
        afficherToast((rep && rep.erreur) || 'Ouverture dans Edge impossible');
      }
    });
  }

  // Bouton Chrome masqué le 05/12 (remplacé par Edge), code gardé
  if ($('btn-ouvrir-onglet-chrome')) {
    $('btn-ouvrir-onglet-chrome').addEventListener('click', async () => {
      if (!ongletActif || !ongletActif.url) return;
      const rep = await envoyer({
        type: 'GAPPS_OUVRIR_CHROME',
        url: ongletActif.url,
        ongletSourceId: ongletActif.id,
        fermerOngletSource: false
      });
      if (rep && rep.ok) {
        window.close();
      } else {
        afficherToast((rep && rep.erreur) || 'Ouverture dans Chrome impossible');
      }
    });
  }

  $('btn-ajouter-onglet').addEventListener('click', async () => {
    if (!ongletActif || !ongletActif.url) return;
    const hote = extraireHote(ongletActif.url);
    const nom = (ongletActif.title || hote).split(/[|\-–—]/)[0].trim().slice(0, 32) || hote;
    const rep = await envoyer({
      type: 'GAPPS_AJOUTER_APP',
      app: { nom, url: ongletActif.url, favicon: ongletActif.favIconUrl || '' }
    });
    if (rep && rep.ok) {
      etatApps = rep.apps;
      rendreGrille();
      rendreListeGestion();
      majBandeauOnglet();
      afficherToast(`${nom} ajouté à G Apps`);
    }
  });

  // Sauvegarde automatique des options
  async function sauverOptionsUI() {
    const maj = {
      bulleActive: $('opt-bulle-active').checked,
      bullePortee: $('opt-bulle-portee').value,
      modeOuvertureDefaut: $('opt-mode-defaut').value,
      fermerOngletSource: $('opt-fermer-source').checked
    };
    const rep = await envoyer({ type: 'GAPPS_SAUVER_OPTIONS', options: maj });
    if (rep && rep.ok) {
      etatOptions = rep.options;
      rendreGrille();
      afficherToast('Réglages enregistrés');
    }
  }

  $('opt-bulle-active').addEventListener('change', sauverOptionsUI);
  $('opt-bulle-portee').addEventListener('change', sauverOptionsUI);
  $('opt-mode-defaut').addEventListener('change', sauverOptionsUI);
  $('opt-fermer-source').addEventListener('change', sauverOptionsUI);

  $('form-app').addEventListener('submit', async (e) => {
    e.preventDefault();
    const idExistant = $('edit-id').value.trim();
    const nom = $('edit-nom').value.trim();
    const url = $('edit-url').value.trim();
    const mode = $('edit-mode').value;
    if (!nom || !url) return;

    const appExistante = idExistant ? etatApps.find((a) => a.id === idExistant) : null;
    const rep = await envoyer({
      type: 'GAPPS_AJOUTER_APP',
      app: {
        id: idExistant || undefined,
        nom,
        url,
        mode,
        icone: appExistante ? appExistante.icone : '',
        favicon: appExistante ? appExistante.favicon : ''
      }
    });
    if (rep && rep.ok) {
      etatApps = rep.apps;
      viderFormulaireApp();
      rendreGrille();
      rendreListeGestion();
      majBandeauOnglet();
      afficherToast(idExistant ? 'Application modifiée' : 'Application ajoutée');
    }
  });

  $('btn-annuler-edit').addEventListener('click', viderFormulaireApp);

  $('btn-reinitialiser').addEventListener('click', async () => {
    const rep = await envoyer({ type: 'GAPPS_REINITIALISER' });
    if (rep && rep.ok) {
      etatApps = rep.apps;
      rendreGrille();
      rendreListeGestion();
      majBandeauOnglet();
      afficherToast('Applications restaurées');
    }
  });

  charger();
})();
