// ==============================================================================
// Interface Routines & Macros (Enregistreur / Lecteur Souris & Clavier Windows)
// Style noir et blanc, aucune API payante, arrêt d'urgence Échap / F10.
// ==============================================================================
(function () {
  'use strict';

  let actionsCourantes = [];
  let routineIdCourante = '';
  let timerPoll = null;
  let enregistrementActif = false;

  function $(id) {
    return document.getElementById(id);
  }

  async function api(methode, route, corps) {
    if (typeof window.appelService === 'function') {
      return window.appelService(methode, route, corps);
    }
    const opts = { method: methode, headers: {} };
    if (corps !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(corps);
    }
    const r = await fetch('http://127.0.0.1:9223' + route, opts);
    return r.json();
  }

  function majStatut(txt, nb) {
    if ($('rt-statut-texte') && txt !== undefined) $('rt-statut-texte').textContent = txt;
    if ($('rt-statut-compteur')) {
      const n = (nb !== undefined) ? nb : actionsCourantes.length;
      $('rt-statut-compteur').textContent = n + ' étape' + (n > 1 ? 's' : '');
    }
  }

  function libelleAction(a) {
    const t = a.type || '';
    if (t === 'activer_fenetre') return '🪟 Fenêtre : « ' + (a.titre || '') + ' »';
    if (t === 'clic') return '🖱 Clic gauche (' + a.x + ', ' + a.y + ')' + (a.fenetre ? ' · ' + a.fenetre : '');
    if (t === 'double_clic') return '🖱 Double-clic (' + a.x + ', ' + a.y + ')';
    if (t === 'clic_droit') return '🖱 Clic droit (' + a.x + ', ' + a.y + ')';
    if (t === 'raccourci') return '⌨ Raccourci : ' + (a.touches || '');
    if (t === 'texte') return '⌨ Texte : « ' + (a.texte || '') + ' »';
    if (t === 'pause') return '⏱ Pause : ' + (a.secondes || 0.5) + ' s';
    return JSON.stringify(a);
  }

  function dessinerEtapes() {
    const cont = $('rt-etapes-liste');
    if (!cont) return;
    majStatut(undefined, actionsCourantes.length);
    if (!actionsCourantes.length) {
      cont.innerHTML = '<div class="doux petit" style="padding:8px 0;">Aucune étape pour le moment. Clique sur « ⏺ Enregistrer (3 s) » ou ajoute des étapes avec les boutons ci-dessus.</div>';
      return;
    }
    cont.innerHTML = actionsCourantes.map(function (a, i) {
      return (
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#0f1115; border:1px solid #2f3336; border-radius:6px; padding:6px 10px; font-size:12px;">' +
        '<span><b>' + (i + 1) + '.</b> ' + libelleAction(a).replace(/</g, '&lt;') + '</span>' +
        '<div style="display:flex; gap:4px;">' +
        '<button type="button" class="compagnon-btn-mini" data-rt-up="' + i + '" title="Monter">↑</button>' +
        '<button type="button" class="compagnon-btn-mini" data-rt-down="' + i + '" title="Descendre">↓</button>' +
        '<button type="button" class="compagnon-btn-mini" data-rt-del="' + i + '" title="Retirer">✕</button>' +
        '</div></div>'
      );
    }).join('');

    cont.querySelectorAll('[data-rt-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        actionsCourantes.splice(Number(b.dataset.rtDel), 1);
        dessinerEtapes();
      });
    });
    cont.querySelectorAll('[data-rt-up]').forEach(function (b) {
      b.addEventListener('click', function () {
        const idx = Number(b.dataset.rtUp);
        if (idx > 0) {
          const tmp = actionsCourantes[idx - 1];
          actionsCourantes[idx - 1] = actionsCourantes[idx];
          actionsCourantes[idx] = tmp;
          dessinerEtapes();
        }
      });
    });
    cont.querySelectorAll('[data-rt-down]').forEach(function (b) {
      b.addEventListener('click', function () {
        const idx = Number(b.dataset.rtDown);
        if (idx < actionsCourantes.length - 1) {
          const tmp = actionsCourantes[idx + 1];
          actionsCourantes[idx + 1] = actionsCourantes[idx];
          actionsCourantes[idx] = tmp;
          dessinerEtapes();
        }
      });
    });
  }

  async function chargerListeRoutines() {
    const cont = $('rt-liste-sauvees');
    if (!cont) return;
    try {
      const rep = await api('GET', '/routines/liste');
      const liste = (rep && rep.routines) || [];
      if (!liste.length) {
        cont.innerHTML = '<div class="doux petit">Aucune routine enregistrée pour le moment.</div>';
        return;
      }
      cont.innerHTML = liste.map(function (r) {
        const nb = (r.actions || []).length;
        return (
          '<div class="ast-v2-carte">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">' +
          '<strong style="font-size:13px;">' + String(r.nom || '').replace(/</g, '&lt;') + '</strong>' +
          '<span class="pastille" style="font-size:10px;">' + nb + ' étape(s)</span>' +
          '</div>' +
          '<div class="doux petit" style="margin-bottom:10px;">Modifiée : ' + (r.maj_le || '') + '</div>' +
          '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
          '<button type="button" class="pilule claire" data-rt-run="' + r.id + '" style="font-size:11px;">▶ Lancer</button>' +
          '<button type="button" class="pilule" data-rt-edit="' + r.id + '" style="font-size:11px;">Éditer</button>' +
          '<button type="button" class="pilule" data-rt-arch="' + r.id + '" style="font-size:11px;">Masquer</button>' +
          '</div></div>'
        );
      }).join('');

      cont.querySelectorAll('[data-rt-run]').forEach(function (b) {
        b.addEventListener('click', function () {
          lancerRoutineParId(b.dataset.rtRun);
        });
      });
      cont.querySelectorAll('[data-rt-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          const r = liste.find(function (x) { return x.id === b.dataset.rtEdit; });
          if (!r) return;
          routineIdCourante = r.id;
          if ($('rt-nom-input')) $('rt-nom-input').value = r.nom || '';
          actionsCourantes = (r.actions || []).slice();
          dessinerEtapes();
          majStatut('Routine « ' + r.nom + ' » chargée dans l\'éditeur.');
        });
      });
      cont.querySelectorAll('[data-rt-arch]').forEach(function (b) {
        b.addEventListener('click', async function () {
          await api('POST', '/routines/archiver', { id: b.dataset.rtArch });
          chargerListeRoutines();
        });
      });
    } catch (_) {
      cont.innerHTML = '<div class="doux petit">Impossible de charger les routines.</div>';
    }
  }

  function demarrerPolling() {
    if (timerPoll) clearInterval(timerPoll);
    timerPoll = setInterval(async function () {
      try {
        const et = await api('GET', '/routines/etat');
        if (!et || !et.ok) return;
        if (et.enregistrement) {
          enregistrementActif = true;
          actionsCourantes = et.actions_capturees || [];
          dessinerEtapes();
          majStatut('⏺ Enregistrement en cours… Appuyez sur F10 pour arrêter.', actionsCourantes.length);
        } else if (et.lecture) {
          majStatut('▶ Exécution de « ' + et.routine_en_cours + ' » (' + et.etape_courante + '/' + et.total_etapes + ') — Échap/F10 pour arrêter');
        } else {
          if (enregistrementActif) {
            enregistrementActif = false;
            actionsCourantes = et.actions_capturees || actionsCourantes;
            dessinerEtapes();
            if ($('rt-btn-enregistrer')) $('rt-btn-enregistrer').hidden = false;
            if ($('rt-btn-arreter-enreg')) $('rt-btn-arreter-enreg').hidden = true;
          }
          if (et.dernier_message) majStatut(et.dernier_message);
          clearInterval(timerPoll);
          timerPoll = null;
        }
      } catch (_) {}
    }, 350);
  }

  async function lancerEnregistrement() {
    const btnRec = $('rt-btn-enregistrer');
    const btnStop = $('rt-btn-arreter-enreg');
    if (btnRec) btnRec.disabled = true;
    for (let s = 3; s >= 1; s--) {
      majStatut('Démarrage de l\'enregistrement dans ' + s + ' s… Placez-vous sur la fenêtre cible.');
      await new Promise(function (r) { setTimeout(r, 1000); });
    }
    const rep = await api('POST', '/routines/enregistrer/demarrer', {});
    if (btnRec) btnRec.disabled = false;
    if (rep && rep.ok) {
      enregistrementActif = true;
      if (btnRec) btnRec.hidden = true;
      if (btnStop) btnStop.hidden = false;
      demarrerPolling();
    } else {
      majStatut('⚠ ' + ((rep && rep.erreur) || 'Impossible de démarrer l\'enregistrement.'));
    }
  }

  async function arreterEnregistrement() {
    const rep = await api('POST', '/routines/enregistrer/arreter', {});
    enregistrementActif = false;
    if ($('rt-btn-enregistrer')) $('rt-btn-enregistrer').hidden = false;
    if ($('rt-btn-arreter-enreg')) $('rt-btn-arreter-enreg').hidden = true;
    if (rep && rep.ok && Array.isArray(rep.actions)) {
      actionsCourantes = rep.actions;
      dessinerEtapes();
      majStatut('Enregistrement terminé (' + actionsCourantes.length + ' étape(s)). Donne un nom et clique sur « Enregistrer la routine ».');
    }
  }

  async function lancerRoutineParId(id) {
    const vitesse = Number(($('rt-vitesse') && $('rt-vitesse').value) || 1);
    const reps = Number(($('rt-reps') && $('rt-reps').value) || 1);
    const rep = await api('POST', '/routines/executer', { id: id, vitesse: vitesse, repetitions: reps });
    if (rep && rep.ok) {
      majStatut('▶ Routine lancée (Échap ou F10 pour arrêter)…');
      demarrerPolling();
    } else {
      majStatut('⚠ ' + ((rep && rep.erreur) || 'Impossible de lancer la routine.'));
    }
  }

  function ajouterEtapeManuelle(code) {
    if (code === 'fenetre') {
      const t = window.prompt('Motif du titre de la fenêtre cible (ex. Chrome, Excel, Bloc-notes) :', '');
      if (t) actionsCourantes.push({ type: 'activer_fenetre', titre: t.trim() });
    } else if (code === 'clic') {
      const xy = window.prompt('Coordonnées du clic X,Y (ex. 500,300) :', '500,300');
      if (xy) {
        const p = xy.split(',');
        actionsCourantes.push({ type: 'clic', x: Number(p[0] || 0), y: Number(p[1] || 0), bouton: 'gauche' });
      }
    } else if (code === 'ctrl_c') {
      actionsCourantes.push({ type: 'raccourci', touches: 'Ctrl+C' });
    } else if (code === 'ctrl_v') {
      actionsCourantes.push({ type: 'raccourci', touches: 'Ctrl+V' });
    } else if (code === 'alt_tab') {
      actionsCourantes.push({ type: 'raccourci', touches: 'Alt+Tab' });
    } else if (code === 'entree') {
      actionsCourantes.push({ type: 'raccourci', touches: 'Entree' });
    } else if (code === 'texte') {
      const txt = window.prompt('Texte à saisir automatiquement :', '');
      if (txt) actionsCourantes.push({ type: 'texte', texte: txt });
    } else if (code === 'pause') {
      actionsCourantes.push({ type: 'pause', secondes: 1.0 });
    }
    dessinerEtapes();
  }

  function initialiser() {
    if ($('rt-btn-enregistrer')) $('rt-btn-enregistrer').addEventListener('click', lancerEnregistrement);
    if ($('rt-btn-arreter-enreg')) $('rt-btn-arreter-enreg').addEventListener('click', arreterEnregistrement);
    if ($('rt-btn-stop-urgence')) {
      $('rt-btn-stop-urgence').addEventListener('click', async function () {
        await api('POST', '/routines/arreter', {});
        if (enregistrementActif) await arreterEnregistrement();
        majStatut('⏹ Arrêt d\'urgence envoyé.');
      });
    }
    if ($('rt-btn-sauver')) {
      $('rt-btn-sauver').addEventListener('click', async function () {
        const nom = ($('rt-nom-input') && $('rt-nom-input').value.trim()) || 'Routine ' + new Date().toLocaleTimeString('fr-FR');
        if (!actionsCourantes.length) {
          majStatut('Ajoute ou enregistre au moins une étape avant de sauvegarder.');
          return;
        }
        const rep = await api('POST', '/routines/sauver', { id: routineIdCourante, nom: nom, actions: actionsCourantes });
        if (rep && rep.ok) {
          routineIdCourante = rep.routine.id;
          majStatut('✓ Routine « ' + nom + ' » enregistrée.');
          chargerListeRoutines();
        }
      });
    }
    if ($('rt-btn-tester')) {
      $('rt-btn-tester').addEventListener('click', async function () {
        if (!actionsCourantes.length) {
          majStatut('Aucune étape à tester.');
          return;
        }
        const vitesse = Number(($('rt-vitesse') && $('rt-vitesse').value) || 1);
        const rep = await api('POST', '/routines/executer', { actions: actionsCourantes, vitesse: vitesse, repetitions: 1 });
        if (rep && rep.ok) demarrerPolling();
      });
    }
    if ($('rt-btn-vider')) {
      $('rt-btn-vider').addEventListener('click', function () {
        routineIdCourante = '';
        actionsCourantes = [];
        if ($('rt-nom-input')) $('rt-nom-input').value = '';
        dessinerEtapes();
        majStatut('Nouvelle routine prête.');
      });
    }

    document.querySelectorAll('[data-rt-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        ajouterEtapeManuelle(b.dataset.rtAdd);
      });
    });

    // Charger la liste dès qu'on clique sur Routines dans le menu gauche
    const itemMenu = document.querySelector('.menu-gauche-liste .item[data-vue="routines"]');
    if (itemMenu) {
      itemMenu.addEventListener('click', function () {
        dessinerEtapes();
        chargerListeRoutines();
      });
    }
  }

  window.RoutinesUI = {
    chargerListe: chargerListeRoutines,
    lancerParId: lancerRoutineParId,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiser);
  } else {
    initialiser();
  }
})();
