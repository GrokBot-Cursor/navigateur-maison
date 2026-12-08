document.addEventListener('DOMContentLoaded', async function () {
  const btnTrad = document.getElementById('btn-traduire');
  const btnOrig = document.getElementById('btn-original');
  const lienWeb = document.getElementById('lien-gt-web');
  const statut = document.getElementById('statut-trad');
  const btnSt = document.getElementById('btn-toggle-st');
  const badgeSt = document.getElementById('badge-st');

  const SVG_PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const SVG_STOP = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  const SVG_AUTO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
  const SVG_HP = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>';

  let stActif = false;
  let ocrAutoActif = false;
  let ocrAutoLire = false;

  function majBoutonSt(val) {
    stActif = Boolean(val);
    if (badgeSt) {
      badgeSt.textContent = stActif ? 'ON' : 'OFF';
      badgeSt.className = 'badge-etat ' + (stActif ? 'on' : 'off');
    }
    btnSt.className = 'btn plein' + (stActif ? ' actif' : ' primaire');
    btnSt.innerHTML = stActif
      ? (SVG_STOP + '<span>Arrêter le sous-titrage</span>')
      : (SVG_PLAY + '<span>Démarrer le sous-titrage</span>');
    btnSt.setAttribute('aria-pressed', String(stActif));
  }

  try {
    const rep = await chrome.runtime.sendMessage({ type: 'GET_ETAT_SOUS_TITRES' });
    majBoutonSt(rep && rep.actif);
  } catch (_) {}

  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (tab && tab.url && /^https?:\/\//i.test(tab.url)) {
      lienWeb.href = 'https://translate.google.com/translate?sl=auto&tl=fr&hl=fr&u=' + encodeURIComponent(tab.url);
    } else {
      lienWeb.style.display = 'none';
    }
  } catch (_) {}

  btnTrad.addEventListener('click', async function () {
    statut.textContent = 'Traduction en cours…';
    const rep = await chrome.runtime.sendMessage({ type: 'ACTION_TRADUIRE_ONGLET_ACTIF', cible: 'fr' });
    statut.textContent = rep && rep.ok ? '✓ Page traduite en français' : 'Page non traduisible (page système)';
  });

  btnOrig.addEventListener('click', async function () {
    await chrome.runtime.sendMessage({ type: 'ACTION_RESTAURER_ONGLET_ACTIF' });
    statut.textContent = '↺ Langue d’origine rétablie';
  });

  const btnZone = document.getElementById('btn-traduire-zone');
  const btnZoneFr = document.getElementById('btn-ocr-zone-fr');
  const btnEcran = document.getElementById('btn-traduire-ecran');
  const btnAuto = document.getElementById('btn-ocr-auto');
  const btnAutoLire = document.getElementById('btn-ocr-autolire');
  const btnMenuOcr = document.getElementById('btn-ocr-menu-flottant');
  const statutImg = document.getElementById('statut-img');
  const selOcrFemme1 = document.getElementById('ocr-voix-femme1');
  const selOcrFemme2 = document.getElementById('ocr-voix-femme2');
  const selOcrHomme1 = document.getElementById('ocr-voix-homme1');
  const selOcrHomme2 = document.getElementById('ocr-voix-homme2');
  const btnsSlot = Array.from(document.querySelectorAll('[data-slot]'));
  const selMoteurOcr = document.getElementById('ocr-moteur-select');
  const infoMoteurOcr = document.getElementById('ocr-moteur-info');
  const inpCleGeminiOcr = document.getElementById('ocr-cle-gemini-input');
  const btnCleSauverOcr = document.getElementById('btn-ocr-cle-sauver');
  const btnCleEffacerOcr = document.getElementById('btn-ocr-cle-effacer');

  function majUiMoteurOcr(rep) {
    if (!rep || !rep.ok) {
      if (infoMoteurOcr) infoMoteurOcr.textContent = 'Service OCR local non détecté.';
      return;
    }
    const mot = rep.moteur || 'auto';
    const aCle = Boolean(rep.cle_gemini_configuree);
    if (selMoteurOcr && mot) selMoteurOcr.value = mot;
    if (btnCleEffacerOcr) btnCleEffacerOcr.hidden = !aCle;
    if (inpCleGeminiOcr) {
      inpCleGeminiOcr.placeholder = aCle
        ? 'Clé API Gemini enregistrée (DPAPI) — remplacer…'
        : 'Clé API Google AI Studio (optionnel)…';
    }
    if (infoMoteurOcr) {
      if (mot === 'windows') {
        infoMoteurOcr.textContent = '🖥️ OCR Windows local actif (rapide, polices standards)';
      } else if (aCle && (mot === 'auto' || mot === 'gemini_api')) {
        infoMoteurOcr.textContent = '⚡ API Google Gemini active (DPAPI) · repli Gemini Web';
      } else if (mot === 'gemini_api') {
        infoMoteurOcr.textContent = '🌐 Clé API absente : bascule sur Gemini Web (temporaire)';
      } else {
        infoMoteurOcr.textContent = '🌐 Gemini Web actif (gemini.google.com/app temporaire)';
      }
    }
  }

  try {
    const cfgMoteur = await chrome.runtime.sendMessage({ type: 'OCR_GET_MOTEUR_CONFIG' });
    majUiMoteurOcr(cfgMoteur);
  } catch (_) {}

  if (selMoteurOcr) {
    selMoteurOcr.addEventListener('change', async function () {
      const rep = await chrome.runtime.sendMessage({ type: 'OCR_SET_MOTEUR_CONFIG', moteur: selMoteurOcr.value });
      majUiMoteurOcr(rep);
    });
  }
  if (btnCleSauverOcr) {
    btnCleSauverOcr.addEventListener('click', async function () {
      const cle = inpCleGeminiOcr ? inpCleGeminiOcr.value.trim() : '';
      if (!cle) return;
      btnCleSauverOcr.disabled = true;
      try {
        const rep = await chrome.runtime.sendMessage({ type: 'OCR_SET_MOTEUR_CONFIG', cle_gemini: cle });
        if (inpCleGeminiOcr) inpCleGeminiOcr.value = '';
        majUiMoteurOcr(rep);
      } finally {
        btnCleSauverOcr.disabled = false;
      }
    });
  }
  if (btnCleEffacerOcr) {
    btnCleEffacerOcr.addEventListener('click', async function () {
      btnCleEffacerOcr.disabled = true;
      try {
        const rep = await chrome.runtime.sendMessage({ type: 'OCR_SET_MOTEUR_CONFIG', effacer_cle_gemini: true });
        majUiMoteurOcr(rep);
      } finally {
        btnCleEffacerOcr.disabled = false;
      }
    });
  }

  function majPillsSlot(slot) {
    const s = slot || 'femme1';
    btnsSlot.forEach(function (b) {
      b.classList.toggle('actif', b.getAttribute('data-slot') === s);
    });
  }

  function majBoutonsAuto(autoVal, autoLireVal) {
    ocrAutoActif = Boolean(autoVal);
    ocrAutoLire = Boolean(autoLireVal);
    if (btnAuto) {
      btnAuto.classList.toggle('actif', ocrAutoActif);
      btnAuto.setAttribute('aria-pressed', String(ocrAutoActif));
      btnAuto.innerHTML = SVG_AUTO + '<span>Auto : ' + (ocrAutoActif ? 'ON' : 'OFF') + '</span>';
    }
    if (btnAutoLire) {
      btnAutoLire.classList.toggle('actif', ocrAutoLire);
      btnAutoLire.setAttribute('aria-pressed', String(ocrAutoLire));
      btnAutoLire.innerHTML = SVG_HP + '<span>Auto-Lire : ' + (ocrAutoLire ? 'ON' : 'OFF') + '</span>';
    }
  }

  function remplirSelectVoix(sel, liste, valeur) {
    if (!sel) return;
    sel.innerHTML = '';
    (liste || []).forEach(function (nom) {
      const opt = document.createElement('option');
      opt.value = nom;
      opt.textContent = nom;
      sel.appendChild(opt);
    });
    if (valeur) sel.value = valeur;
  }

  try {
    const cfgVoix = await chrome.runtime.sendMessage({ type: 'OCR_GET_VOIX_CONFIG' });
    if (cfgVoix && cfgVoix.ok) {
      remplirSelectVoix(selOcrFemme1, cfgVoix.voix_fr, cfgVoix.voix_femme1 || cfgVoix.voix_femme);
      remplirSelectVoix(selOcrFemme2, cfgVoix.voix_fr, cfgVoix.voix_femme2);
      remplirSelectVoix(selOcrHomme1, cfgVoix.voix_fr, cfgVoix.voix_homme1 || cfgVoix.voix_homme);
      remplirSelectVoix(selOcrHomme2, cfgVoix.voix_fr, cfgVoix.voix_homme2);
      majPillsSlot(cfgVoix.slot_defaut);
      majBoutonsAuto(cfgVoix.auto_actif, cfgVoix.auto_lire);
    }
  } catch (_) {}

  async function sauverVoixOcr(maj, msgOk) {
    try {
      const rep = await chrome.runtime.sendMessage(Object.assign({ type: 'OCR_SET_VOIX_CONFIG' }, maj));
      if (rep && rep.ok) {
        majPillsSlot(rep.slot_defaut);
        majBoutonsAuto(rep.auto_actif, rep.auto_lire);
        if (statutImg && msgOk) {
          statutImg.textContent = msgOk;
          setTimeout(function () { if (statutImg.textContent === msgOk) statutImg.textContent = ''; }, 2200);
        }
      }
    } catch (_) {}
  }

  if (selOcrFemme1) {
    selOcrFemme1.addEventListener('change', function () {
      sauverVoixOcr({ voix_femme1: selOcrFemme1.value }, '✓ Femme 1 : ' + selOcrFemme1.value);
    });
  }
  if (selOcrFemme2) {
    selOcrFemme2.addEventListener('change', function () {
      sauverVoixOcr({ voix_femme2: selOcrFemme2.value }, '✓ Femme 2 : ' + selOcrFemme2.value);
    });
  }
  if (selOcrHomme1) {
    selOcrHomme1.addEventListener('change', function () {
      sauverVoixOcr({ voix_homme1: selOcrHomme1.value }, '✓ Homme 1 : ' + selOcrHomme1.value);
    });
  }
  if (selOcrHomme2) {
    selOcrHomme2.addEventListener('change', function () {
      sauverVoixOcr({ voix_homme2: selOcrHomme2.value }, '✓ Homme 2 : ' + selOcrHomme2.value);
    });
  }
  btnsSlot.forEach(function (b) {
    b.addEventListener('click', function () {
      const sl = b.getAttribute('data-slot') || 'femme1';
      sauverVoixOcr({ slot_defaut: sl }, '✓ Voix initiale : ' + b.textContent.trim());
    });
  });
  if (btnAuto) {
    btnAuto.addEventListener('click', function () {
      const nouv = !ocrAutoActif;
      sauverVoixOcr({ auto_actif: nouv }, nouv ? '✓ Détection auto d’image activée' : 'Détection auto d’image désactivée');
    });
  }
  if (btnAutoLire) {
    btnAutoLire.addEventListener('click', function () {
      const nouv = !ocrAutoLire;
      sauverVoixOcr({ auto_lire: nouv }, nouv ? '✓ Auto-lecture vocale OCR activée' : 'Auto-lecture vocale OCR désactivée');
    });
  }

  if (btnZone) {
    btnZone.addEventListener('click', async function () {
      if (statutImg) statutImg.textContent = 'Activation du sélecteur de zone…';
      const rep = await chrome.runtime.sendMessage({ type: 'ACTION_TRADUIRE_ZONE_IMAGE', mode: 'zone' });
      if (rep && rep.ok) {
        window.close();
      } else if (statutImg) {
        statutImg.textContent = 'Impossible sur cette page système.';
      }
    });
  }

  if (btnZoneFr) {
    btnZoneFr.addEventListener('click', async function () {
      if (statutImg) statutImg.textContent = 'Activation capture texte FR (sans traduction)…';
      const rep = await chrome.runtime.sendMessage({ type: 'ACTION_TRADUIRE_ZONE_IMAGE', mode: 'zone_fr' });
      if (rep && rep.ok) {
        window.close();
      } else if (statutImg) {
        statutImg.textContent = 'Impossible sur cette page système.';
      }
    });
  }

  if (btnEcran) {
    btnEcran.addEventListener('click', async function () {
      if (statutImg) statutImg.textContent = 'Analyse OCR + traduction…';
      const rep = await chrome.runtime.sendMessage({ type: 'ACTION_TRADUIRE_ZONE_IMAGE', mode: 'ecran' });
      if (rep && rep.ok) {
        window.close();
      } else if (statutImg) {
        statutImg.textContent = 'Impossible sur cette page système.';
      }
    });
  }

  if (btnMenuOcr) {
    btnMenuOcr.addEventListener('click', async function () {
      const rep = await chrome.runtime.sendMessage({ type: 'ACTION_TRADUIRE_ZONE_IMAGE', mode: 'menu' });
      if (rep && rep.ok) {
        window.close();
      } else if (statutImg) {
        statutImg.textContent = 'Impossible sur cette page système.';
      }
    });
  }

  btnSt.addEventListener('click', async function () {
    const rep = await chrome.runtime.sendMessage({ type: 'SET_ETAT_SOUS_TITRES', actif: !stActif });
    majBoutonSt(rep && rep.actif);
  });

  // Outils Page : Capture page entière (PNG), Export PDF et Impression
  const btnCapComp = document.getElementById('btn-capture-complete');
  const btnImpr = document.getElementById('btn-imprimer-page');
  const btnCapPdf = document.getElementById('btn-capture-pdf');
  const statutOutils = document.getElementById('statut-outils');
  const actionsCapture = document.getElementById('actions-capture');
  const btnOuvrirCap = document.getElementById('btn-ouvrir-capture');
  const btnDossierCap = document.getElementById('btn-dossier-capture');
  let dernierCheminCapture = '';

  async function lancerCaptureOutils(estPdf) {
    if (actionsCapture) actionsCapture.style.display = 'none';
    if (statutOutils) statutOutils.textContent = estPdf ? 'Création du PDF complet…' : 'Capture de toute la page en cours…';
    if (btnCapComp) btnCapComp.disabled = true;
    if (btnCapPdf) btnCapPdf.disabled = true;
    try {
      const rep = await chrome.runtime.sendMessage({
        type: 'OUTILS_CAPTURE_PAGE',
        complete: true,
        format_pdf: Boolean(estPdf),
        afficher_toast: true
      });
      if (rep && rep.ok) {
        dernierCheminCapture = rep.chemin || '';
        const dims = (rep.largeur && rep.hauteur) ? (' · ' + rep.largeur + '×' + rep.hauteur + ' px') : '';
        if (statutOutils) {
          statutOutils.textContent = '✓ ' + (rep.fichier || 'Enregistré') + dims + ' (' + (rep.taille_ko || 0) + ' Ko)';
        }
        if (actionsCapture && dernierCheminCapture) actionsCapture.style.display = 'flex';
      } else if (statutOutils) {
        statutOutils.textContent = '⚠️ ' + ((rep && rep.erreur) || 'Échec de la capture');
      }
    } catch (e) {
      if (statutOutils) statutOutils.textContent = '⚠️ ' + String(e);
    } finally {
      if (btnCapComp) btnCapComp.disabled = false;
      if (btnCapPdf) btnCapPdf.disabled = false;
    }
  }

  if (btnCapComp) btnCapComp.addEventListener('click', function () { lancerCaptureOutils(false); });
  if (btnCapPdf) btnCapPdf.addEventListener('click', function () { lancerCaptureOutils(true); });
  if (btnImpr) {
    btnImpr.addEventListener('click', async function () {
      const rep = await chrome.runtime.sendMessage({ type: 'OUTILS_IMPRIMER_ONGLET' });
      if (rep && rep.ok) {
        window.close();
      } else if (statutOutils) {
        statutOutils.textContent = 'Impossible d’imprimer cette page système.';
      }
    });
  }
  if (btnOuvrirCap) {
    btnOuvrirCap.addEventListener('click', function () {
      if (dernierCheminCapture) {
        chrome.runtime.sendMessage({ type: 'OUTILS_OUVRIR_FICHIER', chemin: dernierCheminCapture, dossier: false }).catch(function () {});
      }
    });
  }
  if (btnDossierCap) {
    btnDossierCap.addEventListener('click', function () {
      if (dernierCheminCapture) {
        chrome.runtime.sendMessage({ type: 'OUTILS_OUVRIR_FICHIER', chemin: dernierCheminCapture, dossier: true }).catch(function () {});
      }
    });
  }
});
