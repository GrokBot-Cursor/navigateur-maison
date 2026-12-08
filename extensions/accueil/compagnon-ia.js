// ==============================================================================
// Compagnon permanent du Navigateur Maison (Partie 2)
// Accès bandeau + carte Google IA (sans rien détériorer) + clavier & voix.
// Navigation directe sans confirmation ; confirmation explicite avant création/modif.
// ==============================================================================
(function () {
  'use strict';

  const CLE_LS_ACTIF = 'nm_compagnon_actif';
  const CLE_LS_VOIX = 'nm_compagnon_voix';
  let actionEnAttente = null;
  let audioCompagnon = null;

  function $(id) {
    return document.getElementById(id);
  }

  function estActif() {
    return localStorage.getItem(CLE_LS_ACTIF) !== '0';
  }

  function voixActive() {
    return localStorage.getItem(CLE_LS_VOIX) !== '0';
  }

  function normaliser(txt) {
    return String(txt || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[’']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function ajouterMessage(qui, texte) {
    const fil = $('compagnon-fil');
    if (!fil) return;
    const div = document.createElement('div');
    div.className = 'compagnon-msg ' + (qui === 'moi' ? 'moi' : 'bot');
    div.textContent = texte;
    fil.appendChild(div);
    fil.scrollTop = fil.scrollHeight;
  }

  async function parlerReponse(texte) {
    if (!voixActive() || !texte) return;
    const court = String(texte).replace(/\s+/g, ' ').trim().slice(0, 320);
    if (!court) return;
    try {
      const prefs = (window.AssistantV2 && window.AssistantV2.etatPreferences && window.AssistantV2.etatPreferences()) || {};
      const modeVoix = (prefs.voix && prefs.voix.mode) || 'conserver';
      if (modeVoix !== 'systeme' && typeof window.appelService === 'function') {
        const rep = await window.appelService('POST', '/voix/xai/lire', { texte: court });
        if (rep && rep.ok && rep.audio_b64) {
          if (audioCompagnon) { try { audioCompagnon.pause(); } catch (_) {} }
          audioCompagnon = new Audio('data:audio/mpeg;base64,' + rep.audio_b64);
          audioCompagnon.play().catch(function () {});
          return;
        }
      }
    } catch (_) {}
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(court);
        u.lang = 'fr-FR';
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function repondre(texte) {
    ajouterMessage('bot', texte);
    parlerReponse(texte);
  }

  function demanderConfirmation(texte, fnExecuter) {
    actionEnAttente = fnExecuter;
    const box = $('compagnon-confirmation');
    const lbl = $('compagnon-confirmation-texte');
    if (lbl) lbl.textContent = texte;
    if (box) box.hidden = false;
    repondre(texte + ' Cliquez sur Confirmer ou Annuler.');
  }

  function fermerConfirmation() {
    actionEnAttente = null;
    if ($('compagnon-confirmation')) $('compagnon-confirmation').hidden = true;
  }

  function ouvrirVueMenu(nomVue) {
    const lien = document.querySelector('.menu-gauche-liste .item[data-vue="' + nomVue + '"]');
    if (lien) {
      lien.click();
      return true;
    }
    const sec = $('vue-' + nomVue);
    if (sec) {
      document.querySelectorAll('main > section').forEach(function (s) {
        s.hidden = (s.id !== 'vue-' + nomVue);
      });
      return true;
    }
    return false;
  }

  function ouvrirDernierLivre() {
    let dernier = '';
    try {
      dernier = localStorage.getItem('livres_dernier_ouvert') || localStorage.getItem('nm_dernier_livre') || '';
    } catch (_) {}
    const url = 'livres.html' + (dernier ? ('#livre=' + encodeURIComponent(dernier)) : '');
    window.open(url, '_blank');
  }

  async function ouvrirLivreParTitre(requete) {
    const qNorm = normaliser(requete).replace(/\b(le|la|les|de|du|des|d|un|une|livre|audio)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const mots = qNorm.split(' ').filter(function (m) { return m.length >= 2; });
    if (mots.length && typeof window.appelService === 'function') {
      try {
        const rep = await window.appelService('GET', '/livres/liste');
        const liste = (rep && (rep.livres || rep.items)) || [];
        let meilleur = null;
        let meilleurScore = 0;
        for (const lv of liste) {
          const cible = normaliser((lv.titre || '') + ' ' + (lv.auteur || '') + ' ' + (lv.id || '') + ' ' + (lv.nom || ''));
          let score = 0;
          for (const m of mots) {
            if (cible.includes(m)) score += m.length;
          }
          if (qNorm && cible.includes(qNorm)) score += 20;
          if (score > meilleurScore) {
            meilleurScore = score;
            meilleur = lv;
          }
        }
        if (meilleur && meilleur.id) {
          repondre('J\'ouvre le livre « ' + (meilleur.titre || meilleur.id) + ' » dans le lecteur.');
          window.open('livres.html#livre=' + encodeURIComponent(meilleur.id), '_blank');
          return;
        }
      } catch (_) {}
    }
    repondre('Je n\'ai pas trouvé « ' + requete + ' » exactement ; j\'ouvre ta bibliothèque de livres.');
    ouvrirDernierLivre();
  }

  function deplierPanneauDroit() {
    const droite = $('droite');
    const btn = $('replier-droite');
    if (droite && btn && (document.body.classList.contains('droite-repliee') || droite.offsetWidth < 40)) {
      btn.click();
    }
  }

  function lancerSurPetitEcran(chaine, sourceForcee) {
    deplierPanneauDroit();
    const box = $('boite-lecteur-tv');
    if (box && typeof box.scrollIntoView === 'function') {
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const src = sourceForcee || 'freetv';
    const btnSrc = document.querySelector('.ltv-src-btn[data-ltv-src="' + src + '"]');
    if (btnSrc && !btnSrc.classList.contains('actif')) {
      btnSrc.click();
    }
    setTimeout(function () {
      const sel = $('ltv-select-chaine');
      const chNorm = normaliser(chaine || '');
      if (sel && chNorm) {
        const opt = Array.from(sel.options).find(function (o) {
          const txt = normaliser(o.textContent || o.value || '');
          return txt.includes(chNorm);
        });
        if (opt) {
          sel.value = opt.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          const btnLancer = $('btn-ltv-veille-lancer');
          if (btnLancer && !$('ltv-veille').hidden) btnLancer.click();
          return;
        }
      }
      if (typeof window.lecteurTvLireChaine === 'function' && chaine) {
        window.lecteurTvLireChaine({ nom: chaine.toUpperCase(), plateforme: src });
      } else if ($('btn-ltv-veille-lancer')) {
        $('btn-ltv-veille-lancer').click();
      }
    }, 320);
  }

  function ouvrirSportEtLire(comp, tab, libelleComp) {
    deplierPanneauDroit();
    const btnComp = document.querySelector('#l1-comps .l1-comp[data-comp="' + comp + '"]');
    if (btnComp) btnComp.click();
    setTimeout(function () {
      const btnTab = document.querySelector('#l1-onglets .l1-onglet[data-l1-tab="' + tab + '"]');
      if (btnTab) btnTab.click();
      const bloc = $('l1-contenu');
      if (bloc && typeof bloc.scrollIntoView === 'function') {
        bloc.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setTimeout(function () {
        if (!bloc) return;
        const lignes = Array.from(bloc.querySelectorAll('tr, .l1-ligne, .l1-match, li'))
          .map(function (el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); })
          .filter(function (s) { return s.length > 3 && !/^pos|^#|équipe/i.test(s); })
          .slice(0, 5);
        if (lignes.length) {
          repondre(libelleComp + ' : ' + lignes.join(' · '));
        } else {
          repondre('J\'ai ouvert ' + libelleComp + ' dans le panneau droit.');
        }
      }, 650);
    }, 250);
  }

  function chercherFilmGuideTV(titre) {
    ouvrirVueMenu('guidetv');
    setTimeout(function () {
      const inp = $('guidetv-recherche-input');
      const btn = $('btn-guidetv-recherche');
      if (inp) {
        inp.value = titre;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (btn) btn.click();
    }, 260);
  }

  function ouvrirPlanOperateur(op) {
    ouvrirVueMenu('guidetv');
    setTimeout(function () {
      const sel = $('cfg-plan-chaines-operateur');
      const btn = $('btn-voir-plan-operateur');
      if (sel) {
        const opt = Array.from(sel.options).find(function (o) {
          return (o.dataset && o.dataset.op === op) || normaliser(o.textContent).includes(op);
        });
        if (opt) sel.value = opt.value;
      }
      if (btn) btn.click();
    }, 300);
  }

  async function lireDebitFreebox() {
    if (typeof window.appelService !== 'function') {
      ouvrirVueMenu('freebox');
      repondre('J\'ouvre le panneau Freebox.');
      return;
    }
    try {
      const rep = await window.appelService('GET', '/freebox/etat');
      if (rep && rep.joignable) {
        const down = rep.debit_down_mbps || rep.rate_down_mbps || '';
        const up = rep.debit_up_mbps || rep.rate_up_mbps || '';
        if (down || up) {
          repondre('Freebox connectée : débit descendant ' + down + ' mégabits par seconde, montant ' + up + ' mégabits par seconde.');
          return;
        }
        repondre('Ta Freebox est bien connectée et appairée.');
        ouvrirVueMenu('freebox');
        return;
      }
    } catch (_) {}
    ouvrirVueMenu('freebox');
    repondre('J\'ouvre le panneau Freebox pour consulter tes débits.');
  }

  function lireStatutServiceNas(nomService) {
    deplierPanneauDroit();
    const mapIds = {
      plex: 'statut-plex',
      overseerr: 'statut-overseerr',
      seerr: 'statut-overseerr',
      qbittorrent: 'statut-qbit',
      qbit: 'statut-qbit',
      tautulli: 'statut-tautulli',
      radarr: 'statut-radarr',
      sonarr: 'statut-sonarr',
      lidarr: 'statut-lidarr',
      readarr: 'statut-readarr',
      prowlarr: 'statut-prowlarr',
    };
    const id = mapIds[nomService];
    const el = id ? $(id) : null;
    if (el && el.textContent.trim()) {
      repondre(nomService.charAt(0).toUpperCase() + nomService.slice(1) + ' est actuellement : ' + el.textContent.trim() + '.');
    } else {
      ouvrirVueMenu('medias');
      repondre('J\'ouvre CMS & NAS pour vérifier l\'état de ' + nomService + '.');
    }
  }

  function lireIpActuelle() {
    const pop = $('popover-ip-vpn');
    const btnIp = document.querySelector('#btn-ip-vpn, [id*="popover-ip"], .pilule-ip');
    if (pop && pop.hidden && btnIp) btnIp.click();
    setTimeout(function () {
      const val = $('popover-ip-valeur') ? $('popover-ip-valeur').textContent.trim() : '';
      const mode = $('popover-ip-mode-detecte') ? $('popover-ip-mode-detecte').textContent.trim() : '';
      if (val && !/détection/i.test(val)) {
        repondre('Ton adresse IP publique est ' + val + (mode ? ' (' + mode + ')' : '') + '.');
      } else {
        repondre('J\'ai ouvert le panneau réseau et IP.');
      }
    }, 350);
  }

  function lireTendancesDuJour() {
    deplierPanneauDroit();
    const bloc = $('boite-actu');
    if (bloc && typeof bloc.scrollIntoView === 'function') {
      bloc.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const tags = Array.from(document.querySelectorAll('#actu-mini-tendances > *'))
      .map(function (e) { return (e.textContent || '').trim(); })
      .filter(Boolean)
      .slice(0, 6);
    if (tags.length) {
      repondre('Tendances France du moment : ' + tags.join(', ') + '.');
    } else {
      ouvrirVueMenu('actu');
      repondre('J\'ouvre le module Actu pour consulter les tendances du jour.');
    }
  }

  function ouvrirJournalCafeyn(journal) {
    ouvrirVueMenu('guidetv');
    setTimeout(function () {
      const inp = document.querySelector('#guidetv-recherche-cafeyn, input[placeholder*="Cafeyn"], input[placeholder*="journal"]');
      const btn = document.querySelector('#btn-guidetv-cafeyn-chercher, button[id*="cafeyn"]');
      if (inp) {
        inp.value = journal || 'Le Monde';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (btn) {
        btn.click();
      } else if (typeof window.ouvrirDansBrowser === 'function') {
        const q = encodeURIComponent(journal || 'Le Monde');
        window.ouvrirDansBrowser('https://www.cafeyn.co/fr/search?q=' + q, 'Cafeyn · ' + (journal || 'Journal'), true);
      }
    }, 250);
  }

  function ouvrirChaineTV(chaine) {
    ouvrirVueMenu('guidetv');
    setTimeout(function () {
      const filtre = document.querySelector('#guidetv-filtre, input[placeholder*="Filtrer une chaîne"]');
      if (filtre && chaine) {
        filtre.value = chaine;
        filtre.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }, 250);
  }

  function ouvrirCeSoirTV() {
    ouvrirVueMenu('guidetv');
    setTimeout(function () {
      const btnSoir = Array.from(document.querySelectorAll('#vue-guidetv button')).find(function (b) {
        return /ce soir/i.test(b.textContent || '');
      });
      if (btnSoir) btnSoir.click();
    }, 250);
  }

  function ouvrirCataloguePlateforme(cleMatch, libelle, filtreType) {
    ouvrirVueMenu('guidetv');
    setTimeout(function () {
      const btnCat = Array.from(document.querySelectorAll('#vue-guidetv button')).find(function (b) {
        return /catalogue streaming/i.test(b.textContent || '');
      });
      if (btnCat) btnCat.click();
      setTimeout(function () {
        const barre = $('guidetv-abos-barre');
        if (barre) {
          const btns = Array.from(barre.querySelectorAll('button'));
          const cible = btns.find(function (b) {
            const al = normaliser(b.getAttribute('aria-label') || b.title || b.textContent || '');
            return cleMatch.test(al);
          });
          if (cible) cible.click();
        }
        if (filtreType) {
          setTimeout(function () {
            const btnType = Array.from(document.querySelectorAll('#vue-guidetv button')).find(function (b) {
              return new RegExp('^' + filtreType + '\\b', 'i').test((b.textContent || '').trim());
            });
            if (btnType) btnType.click();
          }, 250);
        }
      }, 320);
    }, 220);
  }

  function ouvrirMusiqueEtChercher(vueNom, inputId, formId, requete) {
    if (!ouvrirVueMenu(vueNom) && vueNom === 'spotify') {
      window.open('https://open.spotify.com', '_blank', 'noopener');
      return;
    }
    const q = String(requete || '').trim();
    if (!q) return;
    setTimeout(function () {
      const inp = $(inputId);
      const frm = $(formId);
      if (inp) {
        inp.value = q;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (frm) {
        frm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    }, 320);
  }

  const PLATEFORMES_STREAMING = [
    { re: /\btf1\b|tf1\+|tf1 plus/, match: /tf1/, nom: 'TF1+' },
    { re: /france\s*tv|france\.tv/, match: /france/, nom: 'France.tv' },
    { re: /\bm6\b|m6\+|m6 plus|6play/, match: /m6|6play/, nom: 'M6+' },
    { re: /canal\+|canal plus|mycanal/, match: /canal/, nom: 'Canal+' },
    { re: /\barte\b/, match: /arte/, nom: 'Arte' },
    { re: /pluto/, match: /pluto/, nom: 'Pluto TV' },
    { re: /prime video|amazon prime/, match: /prime/, nom: 'Prime Video' },
    { re: /disney/, match: /disney/, nom: 'Disney+' },
    { re: /apple tv/, match: /apple/, nom: 'Apple TV+' },
    { re: /paramount/, match: /paramount/, nom: 'Paramount+' },
    { re: /cine\+?\s*ocs|\bocs\b/, match: /ocs|cine/, nom: 'Ciné+ OCS' },
    { re: /\bhbo\b|\bmax\b/, match: /hbo|max/, nom: 'HBO Max' },
    { re: /molotov/, match: /molotov/, nom: 'Molotov' },
    { re: /netflix/, match: /netflix/, nom: 'Netflix' },
    { re: /rakuten/, match: /rakuten/, nom: 'Rakuten TV' },
    { re: /\bplex\b/, match: /plex/, nom: 'Plex' },
  ];

  const EXPLICATIONS_MODULES = [
    {
      cle: /cms|nas|media/,
      vue: 'medias',
      texte: 'CMS & NAS centralise tes services locaux (Plex, qBittorrent, suite *arr et dossiers du NAS) avec leur statut en direct. Je t\'y emmène.',
    },
    {
      cle: /guide tv|tele|chaine|svod|streaming/,
      vue: 'guidetv',
      texte: 'Guide TV affiche le direct TNT et Freebox TV, le programme du soir, tes abonnements S-VOD, les plans PDF des opérateurs et Cafeyn. J\'ouvre Guide TV.',
    },
    {
      cle: /cafeyn|journal|magazine|presse/,
      vue: 'guidetv',
      texte: 'Cafeyn te permet de lire tes journaux et magazines du jour directement depuis le Guide TV. J\'ouvre la section presse.',
    },
    {
      cle: /livre|epub|audio/,
      vue: 'livres',
      texte: 'Le lecteur de livres ouvre tes EPUB, PDF et livres audio avec reprise automatique et lecture vocale. J\'ouvre la bibliothèque.',
    },
    {
      cle: /anti.?pub|bloqueur/,
      vue: 'reglages',
      texte: 'L\'anti-pub bloque les publicités et pisteurs sans extension externe, avec liste d\'exceptions pour Free TV / OQEE.',
    },
    {
      cle: /freebox|box/,
      vue: 'freebox',
      texte: 'Le module Freebox affiche tes débits, tes téléchargements et tes équipements associés sans mot de passe. J\'ouvre Freebox.',
    },
  ];

  // Détecte si un texte correspond à une intention du Compagnon (retourne l'objet intention ou null)
  function analyserIntention(brut) {
    const t = normaliser(brut);
    if (!t) return null;

    // Aide / Que peux-tu faire ?
    if (/que peux tu faire|que sais tu faire|liste des commandes|aide compagnon|aide navigateur/.test(t)) {
      return { type: 'que_faire' };
    }

    // Explication d'un module (« à quoi sert ... » / « c'est quoi ... »)
    if (/a quoi sert|c est quoi|explique/.test(t)) {
      for (const m of EXPLICATIONS_MODULES) {
        if (m.cle.test(t)) return { type: 'expliquer', module: m };
      }
    }

    // Enregistrement sur SSD du NAS de la box (ACTION SENSIBLE -> confirmation)
    if (/enregistre/.test(t) && /(ssd|nas|disque|box|freebox)/.test(t)) {
      return { type: 'enregistrer_nas_box', brut: brut };
    }

    // Enregistrement sur Free TV / OQEE (ACTION SENSIBLE -> confirmation)
    if (/enregistre/.test(t) && /(free tv|oqee|programme|tv|tele)/.test(t)) {
      return { type: 'enregistrer_freetv', brut: brut };
    }

    // Livres : titre précis (ex: "Je veux que tu me lises le livre de OSS 117", "Ouvre le livre 22/11/63")
    if (/(livre|epub|roman)/.test(t) && /(lis|lire|lises|ouvre|ouvrir|reprends|reprendre|ecouter)/.test(t)) {
      const mTitre = brut.match(/livre\s+(?:de\s+|d'|du\s+|sur\s+)?([a-z0-9À-ÿ'’\- ]{2,50})[?.!]*$/i);
      if (mTitre && mTitre[1] && !/^(audio|numerique|en cours|mon livre|un livre)$/i.test(mTitre[1].trim())) {
        return { type: 'livre_titre', titre: mTitre[1].trim() };
      }
      return { type: 'livre' };
    }
    if (/(lis moi un livre|reprends mon livre|ouvre mes livres|lecteur de livres|mon livre)/.test(t)) {
      return { type: 'livre' };
    }

    // Petit écran Direct TV & Vidéo (panneau droit)
    if (/(petit ecran|mini ecran|en haut a droite|en haut a gauche|panneau droit)/.test(t)) {
      if (/(coupe|arrete|ferme|stop)/.test(t)) return { type: 'petit_ecran_ctrl', action: 'stop' };
      if (/(pause|reprends)/.test(t)) return { type: 'petit_ecran_ctrl', action: 'playpause' };
      if (/(muet|son|silence)/.test(t)) return { type: 'petit_ecran_ctrl', action: 'muet' };
      let src = 'freetv';
      if (/canal/.test(t)) src = 'canalplus';
      else if (/pluto/.test(t)) src = 'pluto';
      else if (/rakuten/.test(t)) src = 'rakuten';
      else if (/molotov/.test(t)) src = 'molotov';
      else if (/plex/.test(t)) src = 'plex';
      else if (/youtube/.test(t)) src = 'youtube';
      const mCh = t.match(/\b(tf1|tes faim|france 2|france 3|france 4|france 5|m6|arte|canal\+?|cnews|bfm|lci|w9|tmc|c8|rmc|gulli|equipe)\b/);
      let ch = mCh ? mCh[1] : '';
      if (ch === 'tes faim') ch = 'tf1';
      return { type: 'petit_ecran', chaine: ch, source: src };
    }

    // Sport : Classement / Matchs / Résultats (Ligue 1, Ligue 2, National, Top 14, Pro D2, LDC, F1)
    if (/(classement|matchs|prochains matchs|resultats|score)/.test(t) && /(ligue 1|l1|ligue 2|l2|national|top 14|pro d2|ligue des champions|champions league|ldc|formule 1|\bf1\b)/.test(t)) {
      let comp = 'l1';
      let lib = 'Ligue 1';
      if (/ligue 2|\bl2\b/.test(t)) { comp = 'l2'; lib = 'Ligue 2'; }
      else if (/national/.test(t)) { comp = 'nat'; lib = 'National'; }
      else if (/top 14/.test(t)) { comp = 'top14'; lib = 'Top 14'; }
      else if (/pro d2/.test(t)) { comp = 'prod2'; lib = 'Pro D2'; }
      else if (/champions|\bldc\b/.test(t)) { comp = 'ldc'; lib = 'Ligue des Champions'; }
      else if (/formule 1|\bf1\b/.test(t)) { comp = 'f1'; lib = 'Formule 1'; }
      const tab = /classement/.test(t) ? 'classement' : (/prochain|a venir/.test(t) ? 'avenir' : 'resultats');
      const libTab = tab === 'classement' ? ('Classement ' + lib) : (tab === 'avenir' ? ('Prochains matchs ' + lib) : ('Résultats ' + lib));
      return { type: 'sport', comp: comp, tab: tab, libelle: libTab };
    }

    // Recherche film / série / acteur dans Guide TV
    if (/(cherche le film|trouve le film|recherche le film|cherche la serie|trouve la serie)/.test(t)) {
      const mF = brut.match(/(?:film|s[ée]rie)\s+(.+?)[?.!]*$/i);
      if (mF && mF[1]) return { type: 'chercher_film', titre: mF[1].trim() };
    }

    // Plan des chaînes opérateurs (Free, Orange, Bouygues)
    if (/(plan des chaines|liste des chaines)/.test(t) && /(free|orange|bouygues)/.test(t)) {
      const op = /orange/.test(t) ? 'orange' : (/bouygues/.test(t) ? 'bouygues' : 'free');
      return { type: 'plan_operateur', op: op };
    }

    // Statut des services NAS (Plex, Overseerr, qBittorrent, Radarr, Sonarr...)
    if (/(en ligne|fonctionne|marche|statut|etat)/.test(t) && /(plex|overseerr|seerr|qbittorrent|qbit|tautulli|radarr|sonarr|lidarr|readarr|prowlarr)/.test(t)) {
      const mS = t.match(/(plex|overseerr|seerr|qbittorrent|qbit|tautulli|radarr|sonarr|lidarr|readarr|prowlarr)/);
      return { type: 'statut_nas', service: mS ? mS[1] : 'plex' };
    }

    // Débit Freebox
    if (/(quel est mon debit|mon debit|debit freebox|vitesse internet)/.test(t)) {
      return { type: 'debit_freebox' };
    }

    // Adresse IP actuelle
    if (/(quelle est mon ip|mon adresse ip|adresse ip)/.test(t)) {
      return { type: 'lire_ip' };
    }

    // Tendances du jour
    if (/(tendances du jour|tendances france|dis moi les tendances)/.test(t)) {
      return { type: 'tendances' };
    }

    // Messagerie Abos (Spliiit / Sharesub)
    if (/(spliiit|sharesub|messagerie abo)/.test(t)) {
      return { type: 'messagerie_abos' };
    }

    // Enregistrement d'écran REC (ACTION SENSIBLE -> confirmation)
    if (/(enregistrement d ecran|enregistrer mon ecran|enregistre l ecran|lance rec)/.test(t)) {
      return { type: 'rec_ecran' };
    }

    // Routines & Macros (Souris / Clavier)
    if (/(lance la routine|execute la routine|demarre la routine)/.test(t)) {
      const mRt = brut.match(/routine\s+(.+?)[?.!]*$/i);
      return { type: 'lancer_routine', nom: mRt && mRt[1] ? mRt[1].trim() : '' };
    }
    if (/(routines|macro|macros|enregistreur souris|souris clavier)/.test(t)) {
      return { type: 'module', vue: 'routines', nom: 'Routines & Macros (Souris & Clavier)' };
    }

    // Journal / Cafeyn
    if (/(lis moi le journal|cafeyn|le monde|le figaro|liberation|ouest france|sud ouest|journal du jour|ouvre .* sur cafeyn)/.test(t)) {
      let titre = 'Le Monde';
      const m = brut.match(/(?:ouvre|lis)\s+(.+?)\s+sur\s+cafeyn/i);
      if (m && m[1]) titre = m[1].trim();
      else if (/figaro/i.test(brut)) titre = 'Le Figaro';
      else if (/liberation/i.test(brut)) titre = 'Libération';
      else if (/sud ouest/i.test(brut)) titre = 'Sud Ouest';
      else if (/ouest france/i.test(brut)) titre = 'Ouest-France';
      else if (/equipe/i.test(brut)) titre = 'L\'Équipe';
      return { type: 'journal', titre: titre };
    }

    // Ce soir à la TV (tolère aussi les transcriptions vocales "ténée", "tes faim" pour TF1)
    if (/(ce soir|programme de ce soir)/.test(t) && /(tele|tenee|tv|passe|quoi|qu il y a|tf1|tes faim|france 2|france 3|m6|arte|canal)/.test(t)) {
      const mCh = t.match(/\b(tf1|tes faim|france 2|france 3|france 5|m6|arte|canal\+?)\b/);
      let ch = mCh ? mCh[1] : '';
      if (ch === 'tes faim') ch = 'tf1';
      return { type: 'ce_soir', chaine: ch };
    }

    // Catalogue / Vidéos / Films / Séries sur une plateforme (singulier et pluriel)
    for (const p of PLATEFORMES_STREAMING) {
      if (p.re.test(t) && /(ce qu il y a|il y a quoi|qu est ce qu il y a|nouvelle|nouveau|video|film|serie|catalogue|streaming|replay|montre|voir|aller|ouvre|regarder)/.test(t)) {
        const fType = /\bserie/.test(t) ? 'Séries' : (/\bfilm/.test(t) ? 'Films' : '');
        return { type: 'catalogue_plateforme', plateforme: p, filtreType: fType };
      }
    }

    // Mettre la télé / une chaîne en direct
    if (/(mets|met|lance|regarde|ouvre|voir|savoir ce qu il y a sur).*\b(la tele|la tenee|la tv|tf1|tes faim|france 2|france 3|france 5|m6|arte|canal|cnews|bfm|lci|w9|tmc|c8|rmc|gulli|equipe)\b/.test(t)) {
      const m = t.match(/\b(la tele|la tenee|la tv|tf1|tes faim|france 2|france 3|france 5|m6|arte|canal|cnews|bfm|lci|w9|tmc|c8|rmc|gulli|equipe)\b/);
      let cible = m ? m[1].replace(/^la (tele|tenee|tv)$/, '').trim() : '';
      if (cible === 'tes faim') cible = 'tf1';
      return { type: 'tele', chaine: cible };
    }

    // Télécharger un film / une série (Overseerr / Seerr / Radarr / Sonarr / qBittorrent / CMS & NAS)
    if (/(telecharger un film|telecharger une serie|telecharger des films|overseerr|seerr|jellyseerr|radarr|sonarr|prowlarr|tautulli|mes telechargements|telechargements|qbittorrent|cms|mon nas)/.test(t)) {
      const veutOverseerr = /(telecharger un film|telecharger une serie|telecharger des films|overseerr|seerr|jellyseerr)/.test(t);
      return { type: 'telechargements', overseerr: veutOverseerr };
    }

    // YouTube Music
    if (/(youtube music|yt music|musique sur youtube)/.test(t)) {
      return { type: 'module', vue: 'youtubemusic', nom: 'YouTube Music' };
    }

    // Apple Music (avec titre éventuel)
    if (/(apple music|musique sur apple)/.test(t)) {
      const mAm = brut.match(/(?:ecouter|mettre|mets|lance|joue)\s+(?:la\s+musique\s+|de\s+la\s+musique\s+|une\s+musique\s+)?(.+?)(?:\s+sur\s+apple\s+music)?$/i);
      const qAm = (mAm && mAm[1] && !/apple music/i.test(mAm[1])) ? mAm[1].trim() : '';
      return { type: 'applemusic', requete: qAm };
    }

    // Spotify / écouter de la musique (ex: "Je vais écouter la musique K-2000", "Écouter Daft Punk sur Spotify")
    if (/(spotify|ecouter.*musique|mettre.*musique|mets.*musique|lance.*musique|joue.*musique|ecouter\s+de\s+la\s+musique)/.test(t)) {
      let qSp = '';
      const mSp = brut.match(/(?:musique|chanson|titre|morceau)\s+(?:de\s+|du\s+|d')?(.+?)(?:\s+sur\s+spotify)?[?.!]*$/i)
        || brut.match(/(?:ecouter|mets|mettre|lance|joue)\s+(.+?)\s+sur\s+spotify[?.!]*$/i);
      if (mSp && mSp[1]) {
        const cand = mSp[1].replace(/\bsur\s+spotify\b/i, '').trim();
        if (cand && !/^(sur|de|la|une|spotify)$/i.test(cand)) qSp = cand;
      }
      return { type: 'spotify', requete: qSp };
    }

    // Amazon (commandes, panier, surveillance de prix)
    if (/(amazon|mes commandes|mon panier|surveillance de prix|surveiller un prix)/.test(t)) {
      return { type: 'module', vue: 'amazon', nom: 'Amazon & Surveillance des Prix' };
    }

    // Communication (WhatsApp, Discord, Telegram, appels)
    if (/(whatsapp|discord|telegram|communication|passer un appel|appeler quelqu un)/.test(t)) {
      return { type: 'module', vue: 'comm', nom: 'Communication' };
    }

    // Réseaux sociaux (Facebook, Instagram, TikTok, X)
    if (/(reseaux sociaux|facebook|instagram|tiktok|\bsocial\b)/.test(t)) {
      return { type: 'module', vue: 'social', nom: 'Social' };
    }

    // Plateforme S-VOD
    if (/(plateforme svod|plateforme s vod|\bsvod\b)/.test(t)) {
      return { type: 'module', vue: 'svod', nom: 'Plateforme S-VOD' };
    }

    // Browser intégré
    if (/(navigateur integre|ouvre browser|ouvre le browser|\bbrowser\b)/.test(t)) {
      return { type: 'module', vue: 'browser', nom: 'Browser intégré' };
    }

    // Extensions internes (Permis bateau, Marée, Calcul hauturier)
    if (/(extensions internes|permis bateau|calcul maree|calcul hauturier|maree)/.test(t)) {
      return { type: 'module', vue: 'extensions-internes', nom: 'JEUX & SOFT' };
    }

    // Scripts & 1Password
    if (/(mes scripts|scripts utilisateurs|1password|onepassword)/.test(t)) {
      return { type: 'module', vue: 'scripts', nom: 'Scripts & 1Password' };
    }

    // Tor / VPN / Changer d'IP
    if (/(changer d ip|tunnel tor|navigation tor|\btor\b|wireguard|cyberghost|\bvpn\b)/.test(t)) {
      return { type: 'module', vue: 'tor', nom: 'Tor & VPN' };
    }

    // Freebox
    if (/(ma freebox|ouvre freebox|debit freebox|mes debits|\bfreebox\b)/.test(t)) {
      return { type: 'module', vue: 'freebox', nom: 'Freebox' };
    }

    // Actu
    if (/(^actu$|actualites|ouvre l actu|ouvre actu|les news|lire l actu)/.test(t)) {
      return { type: 'actu' };
    }

    // Réglages
    if (/(^reglages$|parametres|ouvre les reglages|configurer le navigateur)/.test(t)) {
      return { type: 'reglages' };
    }

    // Simulation de l'assistant
    if (/(simuler l assistant|simulation assistant|mode simulation)/.test(t)) {
      return { type: 'assistant_simu' };
    }

    // Relancer l'assistant
    if (/(relancer l assistant|assistant de configuration|assistant de demarrage)/.test(t)) {
      return { type: 'assistant' };
    }

    // Page d'aide
    if (/(page d aide|ouvre l aide)/.test(t)) {
      return { type: 'page_aide' };
    }

    return null;
  }

  function executerIntention(intent, texteOriginal) {
    if (!intent) return false;
    fermerConfirmation();

    switch (intent.type) {
      case 'que_faire': {
        repondre(
          'Voici ce que je peux faire :\n' +
          '• « Lis-moi un livre » / « Reprends mon livre »\n' +
          '• « Lis-moi le journal » / « Ouvre Le Monde sur Cafeyn »\n' +
          '• « Mets la télé » / « Mets TF1 » / « Qu\'est-ce qui passe ce soir ? »\n' +
          '• « Enregistre ce programme sur Free TV » (avec confirmation)\n' +
          '• « Enregistre-le sur le SSD du NAS de la box » (avec confirmation)\n' +
          '• « À quoi sert CMS & NAS ? », « Mes téléchargements », « Spotify », « Actu », « Réglages ».'
        );
        return true;
      }
      case 'expliquer': {
        repondre(intent.module.texte);
        if (intent.module.vue === 'livres') ouvrirDernierLivre();
        else ouvrirVueMenu(intent.module.vue);
        return true;
      }
      case 'livre': {
        repondre('J\'ouvre le module Livres sur ton dernier livre et ta dernière position.');
        ouvrirDernierLivre();
        return true;
      }
      case 'livre_titre': {
        ouvrirLivreParTitre(intent.titre);
        return true;
      }
      case 'petit_ecran': {
        repondre('Je lance ' + (intent.chaine ? intent.chaine.toUpperCase() : intent.source) + ' sur le petit écran du panneau droit.');
        lancerSurPetitEcran(intent.chaine, intent.source);
        return true;
      }
      case 'petit_ecran_ctrl': {
        if (intent.action === 'stop' && typeof window.lecteurTvCouper === 'function') {
          window.lecteurTvCouper();
          repondre('Petit écran coupé.');
        } else if (intent.action === 'playpause' && typeof window.lecteurTvCommande === 'function') {
          window.lecteurTvCommande('playpause');
          repondre('Lecture/pause basculée sur le petit écran.');
        } else if (intent.action === 'muet' && typeof window.lecteurTvToggleMuet === 'function') {
          window.lecteurTvToggleMuet();
          repondre('Son du petit écran basculé.');
        }
        return true;
      }
      case 'sport': {
        ouvrirSportEtLire(intent.comp, intent.tab, intent.libelle);
        return true;
      }
      case 'chercher_film': {
        repondre('Je cherche « ' + intent.titre + ' » dans le Guide TV.');
        chercherFilmGuideTV(intent.titre);
        return true;
      }
      case 'plan_operateur': {
        repondre('J\'ouvre le plan des chaînes ' + intent.op.toUpperCase() + '.');
        ouvrirPlanOperateur(intent.op);
        return true;
      }
      case 'statut_nas': {
        lireStatutServiceNas(intent.service);
        return true;
      }
      case 'debit_freebox': {
        lireDebitFreebox();
        return true;
      }
      case 'lire_ip': {
        lireIpActuelle();
        return true;
      }
      case 'tendances': {
        lireTendancesDuJour();
        return true;
      }
      case 'messagerie_abos': {
        deplierPanneauDroit();
        const mb = $('boite-messagerie-abos');
        if (mb && typeof mb.scrollIntoView === 'function') mb.scrollIntoView({ behavior: 'smooth', block: 'center' });
        repondre('J\'ai ouvert ta messagerie d\'abonnements Spliiit & Sharesub dans le panneau droit.');
        return true;
      }
      case 'rec_ecran': {
        demanderConfirmation(
          'Voulez-vous démarrer un enregistrement d\'écran (bouton REC) ?',
          function () {
            const btnRec = document.querySelector('#btn-rec-ecran, [id*="accueil-rec"], button[title*="Enregistrer"]');
            if (btnRec) btnRec.click();
            repondre('Menu d\'enregistrement REC ouvert.');
          }
        );
        return true;
      }
      case 'lancer_routine': {
        demanderConfirmation(
          'Confirmation requise avant exécution de la routine « ' + (intent.nom || 'sélectionnée') + ' » (touche Échap ou F10 pour arrêt d\'urgence).',
          async function () {
            ouvrirVueMenu('routines');
            if (typeof window.appelService === 'function' && intent.nom) {
              try {
                const rep = await window.appelService('GET', '/routines/liste');
                const cible = ((rep && rep.routines) || []).find(function (r) {
                  return normaliser(r.nom).includes(normaliser(intent.nom));
                });
                if (cible && window.RoutinesUI) {
                  window.RoutinesUI.lancerParId(cible.id);
                  repondre('Routine « ' + cible.nom + ' » lancée.');
                  return;
                }
              } catch (_) {}
            }
            repondre('J\'ai ouvert le module Routines.');
          }
        );
        return true;
      }
      case 'journal': {
        repondre('J\'ouvre ' + intent.titre + ' sur Cafeyn (journal du jour).');
        ouvrirJournalCafeyn(intent.titre);
        return true;
      }
      case 'ce_soir': {
        repondre(intent.chaine ? ('J\'ouvre le programme de ce soir sur ' + intent.chaine.toUpperCase() + '.') : 'J\'ouvre le programme TV de ce soir (21h10).');
        ouvrirCeSoirTV();
        if (intent.chaine) {
          setTimeout(function () {
            const filtre = document.querySelector('#guidetv-filtre, input[placeholder*="Filtrer une chaîne"]');
            if (filtre) {
              filtre.value = intent.chaine;
              filtre.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }, 420);
        }
        return true;
      }
      case 'catalogue_plateforme': {
        repondre('J\'ouvre le Catalogue Streaming directement sur ' + intent.plateforme.nom + (intent.filtreType ? (' (' + intent.filtreType + ')') : '') + '.');
        ouvrirCataloguePlateforme(intent.plateforme.match, intent.plateforme.nom, intent.filtreType);
        return true;
      }
      case 'tele': {
        repondre(intent.chaine ? ('J\'ouvre le Guide TV sur ' + intent.chaine.toUpperCase() + '.') : 'J\'ouvre le Guide TV en direct.');
        ouvrirChaineTV(intent.chaine);
        return true;
      }
      case 'telechargements': {
        repondre(
          intent.overseerr
            ? 'J\'ouvre CMS & NAS pour demander ou télécharger un film/série via Overseerr / Seerr.'
            : 'J\'ouvre tes téléchargements et services médias dans CMS & NAS.'
        );
        ouvrirVueMenu('medias');
        if (intent.overseerr) {
          setTimeout(function () {
            const carteOv = Array.from(document.querySelectorAll('#vue-medias .carte, #vue-medias a, #vue-medias button')).find(function (el) {
              return /overseerr|seerr/i.test(el.textContent || '');
            });
            if (carteOv && typeof carteOv.scrollIntoView === 'function') {
              carteOv.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 300);
        }
        return true;
      }
      case 'module': {
        repondre('J\'ouvre ' + intent.nom + '.');
        ouvrirVueMenu(intent.vue);
        return true;
      }
      case 'applemusic': {
        repondre(intent.requete ? ('J\'ouvre Apple Music et je cherche « ' + intent.requete + ' ».') : 'J\'ouvre Apple Music.');
        ouvrirMusiqueEtChercher('applemusic', 'am-recherche-input', 'am-recherche-form', intent.requete);
        return true;
      }
      case 'spotify': {
        repondre(intent.requete ? ('J\'ouvre Spotify et je cherche « ' + intent.requete + ' ».') : 'J\'ouvre Spotify pour écouter ta musique sans pub.');
        ouvrirMusiqueEtChercher('spotify', 'sp-recherche-input', 'sp-recherche-form', intent.requete);
        return true;
      }
      case 'actu': {
        repondre('J\'ouvre le module Actu.');
        ouvrirVueMenu('actu');
        return true;
      }
      case 'reglages': {
        repondre('J\'ouvre les Réglages du navigateur.');
        ouvrirVueMenu('reglages');
        return true;
      }
      case 'assistant_simu': {
        repondre('J\'ouvre l\'assistant en Mode Simulation (aucune configuration réelle modifiée).');
        if (window.AssistantV2 && window.AssistantV2.ouvrirSimulation) window.AssistantV2.ouvrirSimulation();
        return true;
      }
      case 'page_aide': {
        repondre('J\'ouvre la page d\'aide du Navigateur Maison.');
        if (window.AssistantV2 && window.AssistantV2.ouvrirAide) window.AssistantV2.ouvrirAide();
        return true;
      }
      case 'assistant': {
        repondre('J\'ouvre l\'assistant de configuration pas à pas.');
        if (window.AssistantV2) window.AssistantV2.ouvrirAssistant();
        return true;
      }
      case 'enregistrer_freetv': {
        demanderConfirmation(
          'Préparation de l\'enregistrement sur Free TV (OQEE). Aucune création lancée : veux-tu ouvrir le magnéto Free TV pour confirmer ?',
          function () {
            ouvrirVueMenu('guidetv');
            setTimeout(function () {
              const btnMag = document.querySelector('#btn-guidetv-magneto, button[title*="Magnéto"]');
              if (btnMag) btnMag.click();
            }, 250);
            repondre('Magnéto Free TV (OQEE) ouvert pour finaliser l\'enregistrement.');
          }
        );
        return true;
      }
      case 'enregistrer_nas_box': {
        demanderConfirmation(
          'Préparation de l\'enregistrement sur le SSD du NAS de la Freebox. Aucune écriture lancée : confirmes-tu l\'ouverture du panneau Freebox / Magnéto ?',
          function () {
            ouvrirVueMenu('freebox');
            repondre('Panneau Freebox ouvert pour enregistrer sur le SSD du NAS de la box.');
          }
        );
        return true;
      }
      default:
        return false;
    }
  }

  function traiterCommande(texte) {
    const propre = String(texte || '').trim();
    if (!propre) return;
    ouvrir();
    ajouterMessage('moi', propre);
    const intent = analyserIntention(propre);
    if (intent) {
      executerIntention(intent, propre);
      return;
    }
    // Repli : aide contextuelle courte sans rien casser
    repondre('Je n\'ai pas reconnu de commande directe du navigateur. Dis « Que peux-tu faire ? » pour voir les commandes, ou pose ta question dans Google IA en haut à gauche.');
  }

  function ouvrir() {
    if (!estActif()) return;
    const t = $('tiroir-compagnon-ia');
    if (t) {
      t.hidden = false;
      if ($('btn-compagnon-bandeau')) $('btn-compagnon-bandeau').classList.add('actif');
      const fil = $('compagnon-fil');
      if (fil && fil.children.length === 0) {
        ajouterMessage('bot', 'Bonjour ! Je suis le compagnon du Navigateur Maison. Demande-moi d\'ouvrir un livre, le journal Cafeyn, une chaîne TV ou dis « Que peux-tu faire ? ».');
      }
      setTimeout(function () {
        if ($('compagnon-input')) $('compagnon-input').focus();
      }, 50);
    }
  }

  function fermer() {
    const t = $('tiroir-compagnon-ia');
    if (t) t.hidden = true;
    if ($('btn-compagnon-bandeau')) $('btn-compagnon-bandeau').classList.remove('actif');
  }

  function appliquerVisibiliteActif() {
    const actif = estActif();
    if ($('btn-compagnon-bandeau')) $('btn-compagnon-bandeau').hidden = !actif;
    if (!actif) fermer();
    const chk = $('reglage-compagnon-actif');
    if (chk) chk.checked = actif;
  }

  function definirActif(val) {
    localStorage.setItem(CLE_LS_ACTIF, val ? '1' : '0');
    appliquerVisibiliteActif();
    if (window.AssistantV2 && typeof window.AssistantV2.sauverPreferences === 'function') {
      window.AssistantV2.sauverPreferences({ compagnon_actif: Boolean(val) });
    }
  }

  function brancherRoueCrantee() {
    // Synchroniser avec la roue crantée de gauche (#tiroir-cfg-gauche) dès qu'elle est ouverte
    const btnRoue = $('btn-cfg-modules-gauche');
    if (!btnRoue) return;
    btnRoue.addEventListener('click', function () {
      setTimeout(function () {
        const tiroir = $('tiroir-cfg-gauche');
        if (!tiroir || tiroir.querySelector('#cfg-roue-compagnon')) return;
        const lbl = document.createElement('label');
        lbl.style.cssText = 'display:flex; align-items:center; gap:8px; padding:6px 4px; font-size:12px; border-top:1px solid #2f3336; margin-top:6px; cursor:pointer;';
        lbl.innerHTML = '<input type="checkbox" id="cfg-roue-compagnon"> <span>Compagnon IA du navigateur</span>';
        const inp = lbl.querySelector('input');
        inp.checked = estActif();
        inp.addEventListener('change', function () {
          definirActif(this.checked);
        });
        tiroir.appendChild(lbl);
      }, 80);
    });
  }

  function brancherCarteGoogleIA() {
    // Liaison non destructive en phase de capture sur document (passe TOUJOURS avant accueil.js,
    // aussi bien pour la touche Entrée que pour le bouton micro de la carte Google IA en haut à gauche).
    // Si une commande navigateur est reconnue, exécute directement la navigation sans ouvrir Google Mode IA.
    function tenterInterceptionGoogleIA(ev) {
      if (!estActif()) return false;
      const inpGia = $('optimus-mini-input');
      if (!inpGia) return false;
      const q = (inpGia.value || '').trim();
      if (!q) return false;
      const intent = analyserIntention(q);
      if (!intent) return false;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      ev.stopPropagation();
      inpGia.value = '';
      // Ouvrir le tiroir seulement pour les confirmations sensibles ou "Que peux-tu faire ?"
      if (intent.type === 'que_faire' || intent.type === 'enregistrer_freetv' || intent.type === 'enregistrer_nas_box' || intent.type === 'rec_ecran' || intent.type === 'lancer_routine') {
        ouvrir();
        ajouterMessage('moi', q);
      }
      executerIntention(intent, q);
      return true;
    }

    document.addEventListener('submit', function (ev) {
      if (ev.target && ev.target.id === 'form-google-ia-mini') {
        tenterInterceptionGoogleIA(ev);
      }
    }, true);

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'optimus-mini-input') {
        tenterInterceptionGoogleIA(ev);
      }
    }, true);
  }

  function initialiser() {
    appliquerVisibiliteActif();

    if ($('btn-compagnon-bandeau')) {
      $('btn-compagnon-bandeau').addEventListener('click', function () {
        const t = $('tiroir-compagnon-ia');
        if (t && !t.hidden) fermer();
        else ouvrir();
      });
    }
    if ($('btn-compagnon-fermer')) {
      $('btn-compagnon-fermer').addEventListener('click', fermer);
    }
    if ($('btn-compagnon-que-faire')) {
      $('btn-compagnon-que-faire').addEventListener('click', function () {
        traiterCommande('Que peux-tu faire ?');
      });
    }
    if ($('btn-compagnon-voix-toggle')) {
      const majBtnVoix = function () {
        const on = voixActive();
        $('btn-compagnon-voix-toggle').textContent = on ? '🔊' : '🔇';
        $('btn-compagnon-voix-toggle').setAttribute('aria-pressed', on ? 'true' : 'false');
      };
      majBtnVoix();
      $('btn-compagnon-voix-toggle').addEventListener('click', function () {
        localStorage.setItem(CLE_LS_VOIX, voixActive() ? '0' : '1');
        majBtnVoix();
      });
    }

    if ($('btn-compagnon-conf-annuler')) {
      $('btn-compagnon-conf-annuler').addEventListener('click', function () {
        fermerConfirmation();
        repondre('Action annulée. Rien n\'a été modifié.');
      });
    }
    if ($('btn-compagnon-conf-valider')) {
      $('btn-compagnon-conf-valider').addEventListener('click', function () {
        const fn = actionEnAttente;
        fermerConfirmation();
        if (typeof fn === 'function') fn();
      });
    }

    if ($('form-compagnon-ia')) {
      $('form-compagnon-ia').addEventListener('submit', function (ev) {
        ev.preventDefault();
        const inp = $('compagnon-input');
        if (!inp) return;
        const val = inp.value.trim();
        if (!val) return;
        inp.value = '';
        traiterCommande(val);
      });
    }

    document.querySelectorAll('#compagnon-suggestions .compagnon-puce').forEach(function (b) {
      b.addEventListener('click', function () {
        traiterCommande(b.dataset.cmd || b.textContent);
      });
    });

    if ($('reglage-compagnon-actif')) {
      $('reglage-compagnon-actif').addEventListener('change', function () {
        definirActif(this.checked);
      });
    }

    brancherRoueCrantee();
    brancherCarteGoogleIA();
  }

  window.CompagnonIA = {
    ouvrir: ouvrir,
    fermer: fermer,
    traiterCommande: traiterCommande,
    analyserIntention: analyserIntention,
    definirActif: definirActif,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiser);
  } else {
    initialiser();
  }
})();
