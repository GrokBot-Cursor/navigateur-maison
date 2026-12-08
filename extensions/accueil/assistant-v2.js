// ==============================================================================
// Assistant de premier démarrage V2 (Lot 14 + N1 à N12) & Page d'aide intégrée
// Style noir et blanc, toutes étapes facultatives, aucune API payante, aucun secret.
// ==============================================================================
(function () {
  'use strict';

  const ORDRE_ETAPES = [
    { id: 'n1', label: 'N1 · Agent IA', domId: 'etape-assistant-n1' },
    { id: 'profil', label: 'Profil', domId: 'etape-assistant-1' },
    { id: 'n2', label: 'N2 · Services', domId: 'etape-assistant-n2' },
    { id: 'n3', label: 'N3 · NAS', domId: 'etape-assistant-n3' },
    { id: 'freebox', label: 'Freebox', domId: 'etape-assistant-2' },
    { id: 'n4', label: 'N4 · Box & TV', domId: 'etape-assistant-n4' },
    { id: 'gemini', label: 'Gemini', domId: 'etape-assistant-3' },
    { id: 'spotify', label: 'Spotify', domId: 'etape-assistant-4' },
    { id: 'tmdb', label: 'TMDb', domId: 'etape-assistant-5' },
    { id: 'n5', label: 'N5 · Mots de passe', domId: 'etape-assistant-n5' },
    { id: 'n6', label: 'N6 · Anti-pub', domId: 'etape-assistant-n6' },
    { id: 'n7', label: 'N7 · Livres & Cafeyn', domId: 'etape-assistant-n7' },
    { id: 'n11', label: 'N11 · FFmpeg', domId: 'etape-assistant-n11' },
    { id: 'n8', label: 'N8 · Dossier vocal', domId: 'etape-assistant-n8' },
    { id: 'n9', label: 'N9 · Voix', domId: 'etape-assistant-n9' },
    { id: 'n10', label: 'N10 · Aide', domId: 'etape-assistant-n10' },
    { id: 'n12', label: 'N12 · Grok Bot', domId: 'etape-assistant-n12' },
    { id: 'recap', label: 'Récapitulatif', domId: 'etape-assistant-6' },
  ];

  const EXCEPTIONS_ANTIPUB_FALLBACK = [
    { domaine: 'tv.free.fr', libelle: 'Free TV / OQEE (direct et replay)' },
    { domaine: 'oqee.tv', libelle: 'OQEE TV (interface et lecteur)' },
    { domaine: 'canalplus.com', libelle: 'myCANAL / Canal+ (lecteur DRM)' },
    { domaine: 'tf1.fr', libelle: 'TF1+ (lecteur vidéo avec pub)' },
    { domaine: '6play.fr', libelle: 'M6+ / 6play (lecteur vidéo)' },
    { domaine: 'm6plus.fr', libelle: 'M6+ (nouveau domaine)' },
  ];

  let indexCourant = 0;
  let modeSimulation = false;
  let etatPrefs = {
    agent_ia_actif: false,
    mode_aide: 'manuel',
    agent: 'aucun',
    agent_nom: '',
    compagnon_actif: true,
    inventaire: {},
    nas: { type: 'aucun', chemin: '', test_ok: false },
    box_tv: { box: '', forfait_freebox: '', abonnements: [] },
    gestionnaire_mdp: { outil: 'aucun', nom_autre: '' },
    antipub: { mode: 'conserver', exceptions: [] },
    lecteurs: { livres: true, cafeyn: true },
    dossier_vocal: { chemin: '' },
    voix: { mode: 'conserver' },
    aide: { page_aide: true, tuto_audio: true, proposee: false },
    grokbot: { mode: 'app' },
    outils_audio: { statut: 'inconnu' },
    etapes_statuts: {},
  };
  let exceptionsAntipubListe = EXCEPTIONS_ANTIPUB_FALLBACK.slice();

  function $(id) {
    return document.getElementById(id);
  }

  async function api(methode, route, corps) {
    // En mode simulation : autoriser uniquement la lecture (GET et /assistant/tester-nas lecture seule)
    if (modeSimulation && methode !== 'GET' && route !== '/assistant/tester-nas') {
      return {
        ok: true,
        simule: true,
        chemin: (corps && corps.chemin_base) ? (corps.chemin_base + (corps.sous_dossier ? '\\' + corps.sous_dossier : '')) : '',
        message: '[SIMULATION] Action simulée — ta configuration réelle n\'a pas été modifiée.',
      };
    }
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

  async function sauverPrefs(partiel) {
    Object.assign(etatPrefs, partiel || {});
    if (modeSimulation) return;
    try {
      await api('POST', '/assistant/preferences', { preferences: partiel || {} });
    } catch (_) {}
  }

  function majBandeauSimulation() {
    const b = $('ast-v2-bandeau-simu');
    if (b) b.hidden = !modeSimulation;
  }

  function ouvrirSimulation() {
    modeSimulation = true;
    majBandeauSimulation();
    // Remettre des statuts de parcours vierges en mémoire uniquement (aucune écriture disque)
    etatPrefs.etapes_statuts = {};
    afficherVue('assistant');
  }

  function marquerStatut(etapeId, statut) {
    etatPrefs.etapes_statuts = Object.assign({}, etatPrefs.etapes_statuts || {}, { [etapeId]: statut });
    sauverPrefs({ etapes_statuts: etatPrefs.etapes_statuts });
    dessinerBarreEtapes();
  }

  function afficherVue(nomVue) {
    document.querySelectorAll('main > section').forEach(function (sec) {
      sec.hidden = (sec.id !== 'vue-' + nomVue);
    });
    document.querySelectorAll('.menu-gauche-liste .item').forEach(function (it) {
      it.classList.toggle('actif', it.dataset.vue === nomVue);
    });
    if (nomVue === 'assistant') {
      chargerEtatInitial().then(function () {
        allerEtape(0);
      });
    } else if (nomVue === 'aide') {
      construirePageAide();
    }
  }

  function construireHtmlEtapesNouvelles() {
    const cont = $('ast-v2-conteneur-etapes');
    if (!cont || cont.dataset.monte === '1') return;
    cont.dataset.monte = '1';

    cont.innerHTML = `
      <!-- N1 : Agent IA d'aide à la configuration -->
      <div class="contenu-etape" id="etape-assistant-n1" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N1 · Agent IA d'aide à la configuration</h3>
        <p class="doux">Voulez-vous activer un agent IA (Gemini en haut à gauche ou Grok Bot) pour vous guider pendant la configuration du navigateur ?</p>

        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-radio-carte">
            <input type="radio" name="ast-n1-actif" value="non" checked>
            <div><strong>Non, je configure moi-même (mode manuel)</strong><div class="doux petit">Aucune fenêtre d'agent ne s'ouvre. Vous cliquez vous-même sur chaque étape.</div></div>
          </label>
          <label class="ast-v2-radio-carte">
            <input type="radio" name="ast-n1-actif" value="gemini">
            <div><strong>Oui — Activer Google IA / Gemini (module en haut à gauche)</strong><div class="doux petit">Gratuit, utilise le module Google IA du navigateur sans détériorer aucune fonction existante.</div></div>
          </label>
          <label class="ast-v2-radio-carte">
            <input type="radio" name="ast-n1-actif" value="grokbot">
            <div><strong>Oui — Activer Grok Bot (Optimus / Liora)</strong><div class="doux petit">Ouvre l'application Grok Bot avec un texte pré-rempli, jamais envoyé automatiquement.</div></div>
          </label>
          <label class="ast-v2-radio-carte">
            <input type="radio" name="ast-n1-actif" value="autre">
            <div><strong>Oui — Un autre agent IA</strong><div class="doux petit">Nom facultatif : <input id="ast-n1-autre-nom" type="text" placeholder="Ex. Assistant local" style="background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:4px 8px; margin-left:6px;"></div></div>
          </label>
        </div>

        <div id="ast-n1-bloc-mode" class="ast-v2-carte" hidden style="margin:12px 0;">
          <h4>Mode de conduite de l'agent IA</h4>
          <label class="ast-v2-check"><input type="radio" name="ast-n1-mode" value="ia_guide"> <strong>IA aux commandes</strong> — pré-remplit les champs non secrets, ouvre les écrans, s'arrête avant toute action sensible pour votre validation.</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n1-mode" value="ia_conseil" checked> <strong>Mode assisté léger</strong> — l'agent conseille à la demande, vous cliquez sur les réglages.</label>
          <div class="ast-v2-sensible">Sécurité : aucune clé ni mot de passe n'est jamais envoyé à un agent. Chaque action sensible (Freebox, clé, chemin NAS, création de dossier, anti-pub) exige votre clic explicite.</div>
          <div id="ast-n1-grokbot-zone" hidden style="margin-top:8px; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="pilule" id="ast-n1-btn-ouvrir-grokbot">Ouvrir Grok Bot (texte pré-rempli, non envoyé)</button>
            <span class="doux petit" id="ast-n1-grokbot-statut"></span>
          </div>
        </div>

        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <div></div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n1">Passer cette étape (manuel)</button>
            <button type="button" class="pilule claire" id="ast-n1-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N2 : Inventaire des services -->
      <div class="contenu-etape" id="etape-assistant-n2" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N2 · Inventaire de tes services</h3>
        <p class="doux">Coche ce dont tu disposes pour pré-remplir les étapes suivantes. Rien n'est désinstallé si tu ne coches pas.</p>
        <div class="ast-v2-grille">
          <div class="ast-v2-carte">
            <h4>Box &amp; NAS</h4>
            <label class="ast-v2-check"><input type="checkbox" data-inv="freebox"> Freebox</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="autre_box"> Autre box (Orange, SFR, Bouygues…)</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="nas_freebox"> NAS Freebox</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="autre_nas"> Autre NAS / partage réseau</label>
          </div>
          <div class="ast-v2-carte">
            <h4>TV, Streaming &amp; Presse</h4>
            <label class="ast-v2-check"><input type="checkbox" data-inv="canalplus"> Canal+</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="freetv"> Free TV / OQEE</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="netflix"> Netflix</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="disney"> Disney+</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="prime"> Prime Video</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="cafeyn"> Cafeyn (presse &amp; magazines)</label>
          </div>
          <div class="ast-v2-carte">
            <h4>Musique, Médias &amp; Outils</h4>
            <label class="ast-v2-check"><input type="checkbox" data-inv="spotify"> Spotify</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="plex"> Plex</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="qbit"> qBittorrent / suite *arr</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="livres"> Lecteur de livres (EPUB / PDF / Audio)</label>
            <label class="ast-v2-check"><input type="checkbox" data-inv="mdp"> Gestionnaire de mots de passe</label>
          </div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n2">Je ne sais pas / Passer</button>
            <button type="button" class="pilule claire" id="ast-n2-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N3 : NAS -->
      <div class="contenu-etape" id="etape-assistant-n3" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N3 · NAS &amp; dossier bibliothèque</h3>
        <p class="doux">Indique où se trouvent tes livres ou médias (aucune IP ni chemin personnel n'est codé en dur). Le test est en lecture seule.</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-check"><input type="radio" name="ast-n3-type" value="aucun" checked> Pas de NAS / conserver la détection actuelle</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n3-type" value="nas_freebox"> NAS de la Freebox (partage réseau)</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n3-type" value="autre_nas"> Autre NAS, partage UNC ou lecteur local</label>
          <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
            <input type="text" id="ast-n3-chemin" placeholder="Ex. \\\\ServeurNAS\\Livres ou D:\\Livres" style="flex:1; min-width:240px; background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:8px 10px;">
            <button type="button" class="pilule" id="ast-n3-btn-tester">Tester l'accès (lecture seule)</button>
            <button type="button" class="pilule claire" id="ast-n3-btn-appliquer">Enregistrer ce chemin</button>
          </div>
          <div class="ast-v2-statut" id="ast-n3-statut"></div>
          <div class="ast-v2-sensible">Action sensible : le chemin bibliothèque n'est enregistré qu'après votre clic sur « Enregistrer ce chemin ».</div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n3">Passer cette étape</button>
            <button type="button" class="pilule claire" id="ast-n3-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N4 : Box TV et abonnements -->
      <div class="contenu-etape" id="etape-assistant-n4" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N4 · Box TV &amp; abonnements</h3>
        <p class="doux">Choisis ta box et tes abonnements pour régler le Guide TV et S-VOD. Aucune config existante n'est écrasée sans ton accord.</p>
        <div class="ast-v2-grille">
          <div class="ast-v2-carte">
            <h4>Box TV</h4>
            <select id="ast-n4-box" style="width:100%; background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:7px 10px; margin-bottom:8px;">
              <option value="">Conserver mon réglage actuel</option>
              <option value="freebox_ultra">Freebox Ultra</option>
              <option value="freebox_delta">Freebox Delta</option>
              <option value="freebox_pop">Freebox Pop</option>
              <option value="freebox_revolution">Freebox Révolution</option>
              <option value="orange">Orange</option>
              <option value="sfr">SFR</option>
              <option value="bouygues">Bouygues Telecom</option>
              <option value="autre">Autre / Aucune</option>
            </select>
            <label class="ast-v2-check"><input type="checkbox" id="ast-n4-canal-cine"> Option Canal+ Ciné-Séries</label>
          </div>
          <div class="ast-v2-carte">
            <h4>Abonnements (aucun mot de passe)</h4>
            <label class="ast-v2-check"><input type="checkbox" data-abo="canalplus"> Canal+</label>
            <label class="ast-v2-check"><input type="checkbox" data-abo="freetv"> Free TV / OQEE</label>
            <label class="ast-v2-check"><input type="checkbox" data-abo="netflix"> Netflix</label>
            <label class="ast-v2-check"><input type="checkbox" data-abo="disney"> Disney+</label>
            <label class="ast-v2-check"><input type="checkbox" data-abo="prime"> Prime Video</label>
            <label class="ast-v2-check"><input type="checkbox" data-abo="cafeyn"> Cafeyn</label>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
          <button type="button" class="pilule" id="ast-n4-conserver">Conserver ma config Guide TV actuelle</button>
          <button type="button" class="pilule claire" id="ast-n4-appliquer">Appliquer ces choix au Guide TV</button>
        </div>
        <div class="ast-v2-statut" id="ast-n4-statut"></div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n4">Passer cette étape</button>
            <button type="button" class="pilule claire" id="ast-n4-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N5 : Gestionnaire de mots de passe -->
      <div class="contenu-etape" id="etape-assistant-n5" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N5 · Gestionnaire de mots de passe</h3>
        <p class="doux">Déclare ton gestionnaire de mots de passe. Aucun mot de passe ni mot de maître n'est jamais demandé ou stocké ici.</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-radio-carte"><input type="radio" name="ast-n5-outil" value="1password"><div><strong>1Password</strong><div class="doux petit">Réutilise le module Scripts / auto-login déjà présent, sans saisir de mot de maître ici.</div></div></label>
          <label class="ast-v2-radio-carte"><input type="radio" name="ast-n5-outil" value="bitwarden"><div><strong>Bitwarden</strong><div class="doux petit">Ouvre la fiche officielle Chrome Web Store.</div></div></label>
          <label class="ast-v2-radio-carte"><input type="radio" name="ast-n5-outil" value="chrome"><div><strong>Google / Chrome Password Manager</strong><div class="doux petit">Gestionnaire intégré du navigateur.</div></div></label>
          <label class="ast-v2-radio-carte"><input type="radio" name="ast-n5-outil" value="aucun" checked><div><strong>Aucun / Conserver l'existant</strong></div></label>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
            <a href="https://chromewebstore.google.com/search/1Password" target="_blank" rel="noopener" class="pilule" style="text-decoration:none;">Extension 1Password ↗</a>
            <a href="https://chromewebstore.google.com/search/Bitwarden" target="_blank" rel="noopener" class="pilule" style="text-decoration:none;">Extension Bitwarden ↗</a>
          </div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n5">Passer cette étape</button>
            <button type="button" class="pilule claire" id="ast-n5-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N6 : Anti-pub & exceptions -->
      <div class="contenu-etape" id="etape-assistant-n6" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N6 · Anti-pub &amp; exceptions plateformes TV</h3>
        <p class="doux">Veux-tu activer l'anti-pub intégré (avec exceptions pour Free TV / OQEE qui bloquent le lecteur si les pisteurs sont coupés) ?</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-check"><input type="radio" name="ast-n6-mode" value="conserver" checked> <strong>Conserver mon réglage anti-pub actuel</strong> (ne touche pas à ta liste blanche)</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n6-mode" value="actif_exceptions"> <strong>Oui, anti-pub activé + exceptions cochées ci-dessous</strong> (recommandé)</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n6-mode" value="actif_manuel"> <strong>Oui, anti-pub activé</strong> (je réglerai les exceptions moi-même)</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n6-mode" value="desactive"> <strong>Non, anti-pub désactivé</strong></label>
          <div id="ast-n6-exceptions-liste" style="margin:10px 0 0 22px;"></div>
          <div style="margin-top:10px;">
            <button type="button" class="pilule claire" id="ast-n6-btn-appliquer">Appliquer ce réglage anti-pub</button>
          </div>
          <div class="ast-v2-statut" id="ast-n6-statut"></div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n6">Passer cette étape</button>
            <button type="button" class="pilule claire" id="ast-n6-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N7 : Lecteur de livres et magazines (Cafeyn) -->
      <div class="contenu-etape" id="etape-assistant-n7" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N7 · Lecteur de livres &amp; magazines (Cafeyn)</h3>
        <p class="doux">Choisis si tu souhaites afficher le lecteur de livres (EPUB, PDF, audio) et le kiosque Cafeyn. Rien n'est supprimé si décoché.</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-check"><input type="checkbox" id="ast-n7-livres" checked> Activer le lecteur de livres (EPUB / PDF / Audio)</label>
          <label class="ast-v2-check"><input type="checkbox" id="ast-n7-cafeyn" checked> Activer Cafeyn (presse &amp; magazines du jour dans Guide TV)</label>
          <div style="margin-top:10px;">
            <button type="button" class="pilule claire" id="ast-n7-btn-appliquer">Appliquer ces préférences</button>
          </div>
          <div class="ast-v2-statut" id="ast-n7-statut"></div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n7">Passer cette étape</button>
            <button type="button" class="pilule claire" id="ast-n7-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N11 : Outils audio (FFmpeg / ffprobe) -->
      <div class="contenu-etape" id="etape-assistant-n11" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N11 · Outils audio (FFmpeg &amp; ffprobe)</h3>
        <p class="doux">Utiles pour fusionner les chapitres d'un livre audio en un seul fichier. Outils 100 % gratuits, aucune fusion lancée ici.</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <div id="ast-n11-detection" class="petit">Détection en cours…</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
            <button type="button" class="pilule" id="ast-n11-btn-verifier">↻ Vérifier à nouveau</button>
            <button type="button" class="pilule claire" id="ast-n11-btn-installer" hidden>Installer / Compléter FFmpeg &amp; ffprobe (gratuit)</button>
          </div>
          <div class="ast-v2-statut" id="ast-n11-statut"></div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n11">Plus tard / Passer</button>
            <button type="button" class="pilule claire" id="ast-n11-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N8 : Dossier de sauvegarde vocal -->
      <div class="contenu-etape" id="etape-assistant-n8" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N8 · Dossier de sauvegarde pour le lecteur vocal</h3>
        <p class="doux">Désigne ou crée un dossier dédié pour sauvegarder tes livres/magazines audio. Aucun dossier n'est créé sans ton clic explicite.</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ligne">Dossier parent <input type="text" id="ast-n8-base" placeholder="Ex. chemin NAS de N3 ou D:\\Livres" style="background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:7px 10px;"></label>
          <label class="ligne" style="margin-top:8px;">Sous-dossier dédié (facultatif) <input type="text" id="ast-n8-sous" value="Livres-vocal" style="background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:7px 10px;"></label>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
            <button type="button" class="pilule claire" id="ast-n8-btn-creer">Créer ce dossier et le mémoriser</button>
          </div>
          <div class="ast-v2-statut" id="ast-n8-statut"></div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n8">Pas maintenant / Passer</button>
            <button type="button" class="pilule claire" id="ast-n8-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N9 : Voix -->
      <div class="contenu-etape" id="etape-assistant-n9" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N9 · Voix (lecture à voix haute, tutos &amp; compagnon)</h3>
        <p class="doux">Choisis les voix utilisées pour les livres, les tutoriels audio et les réponses vocales du compagnon (aucune clé payante imposée).</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-check"><input type="radio" name="ast-n9-mode" value="conserver" checked> <strong>Conserver mes voix actuelles</strong></label>
          <label class="ast-v2-check"><input type="radio" name="ast-n9-mode" value="systeme"> <strong>Voix préinstallées</strong> (système Windows / navigateur &amp; Google gratuites)</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n9-mode" value="xai"> <strong>Voix de la console xAI</strong> (nécessite un <b>compte X</b> pour se connecter, puis <b>sélectionner les voix pré-enregistrées</b> gratuites — aucune clé payante)</label>
          <label class="ast-v2-check"><input type="radio" name="ast-n9-mode" value="les_deux"> <strong>Les deux</strong> (recommandé : voix pré-enregistrées xAI avec compte X + repli automatique Google / système)</label>
          <div class="ast-v2-sensible">Astuce console xAI : connectez-vous avec votre <b>compte X (Twitter)</b> sur console.x.ai, puis sélectionnez simplement les <b>voix pré-enregistrées</b> proposées dans la console (gratuit).</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
            <button type="button" class="pilule" id="ast-n9-btn-tester">🔊 Tester la voix</button>
            <a href="https://console.x.ai/" target="_blank" rel="noopener" class="pilule" style="text-decoration:none;">Ouvrir la console xAI (compte X) ↗</a>
          </div>
          <div class="ast-v2-statut" id="ast-n9-statut"></div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n9">Passer cette étape</button>
            <button type="button" class="pilule claire" id="ast-n9-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N10 : Création d'une aide -->
      <div class="contenu-etape" id="etape-assistant-n10" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N10 · Page d'aide &amp; tutoriels audio</h3>
        <p class="doux">Veux-tu activer la page d'aide intégrée (accessible depuis Réglages et le Compagnon) ainsi que les tutoriels audio des modules ?</p>
        <div class="ast-v2-carte" style="margin:12px 0;">
          <label class="ast-v2-check"><input type="checkbox" id="ast-n10-page" checked> Page d'aide intégrée (style noir et blanc, accessible depuis Réglages)</label>
          <label class="ast-v2-check"><input type="checkbox" id="ast-n10-tuto" checked> Tutoriels audio des modules et de l'assistant</label>
          <div style="margin-top:10px;">
            <button type="button" class="pilule" id="ast-n10-btn-apercu">📖 Aperçu de la page d'aide</button>
          </div>
        </div>
        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n10">Plus tard / Passer</button>
            <button type="button" class="pilule claire" id="ast-n10-valider">Continuer ➡</button>
          </div>
        </div>
      </div>

      <!-- N12 : Grok Bot -->
      <div class="contenu-etape" id="etape-assistant-n12" hidden>
        <h3 style="margin:0 0 8px 0; color:#ffffff;">N12 · Grok Bot</h3>
        <p class="doux">Configure le module Grok Bot pour ouvrir directement ton bot choisi (dans l'application PC ou sur le web). Aucun message n'est jamais envoyé automatiquement.</p>

        <div class="ast-v2-carte" style="margin:12px 0;">
          <h4>1. Installer l'appli Grok Bot et se connecter</h4>
          <p class="doux petit" style="margin:0 0 8px 0;">La connexion à Grok Bot se termine dans ton navigateur, avec le compte rattaché à ton abonnement (ton compte X si ton abonnement passe par X). Aucune connexion automatique n'est effectuée et aucun mot de passe n'est jamais demandé ici.</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a href="https://x.ai/bot" target="_blank" rel="noopener" class="pilule claire" style="text-decoration:none;">Télécharger l'appli Grok Bot (x.ai/bot) ↗</a>
            <a href="https://grok.com/" target="_blank" rel="noopener" class="pilule" style="text-decoration:none;">Ouvrir la version web (grok.com) ↗</a>
          </div>
        </div>

        <div class="ast-v2-carte" style="margin:12px 0;">
          <h4>2. Ajouter tes bots</h4>
          <p class="doux petit" style="margin:0 0 8px 0;">Où trouver l'ID ? Dans Grok Bot, clique sur le nom du bot, choisis <b>Partager</b>, puis <b>Copier le lien</b> : l'ID est la fin du lien (tu peux aussi coller le lien entier). Sans bot ajouté, la carte ouvre l'accueil de Grok Bot / le bot principal.</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <input type="text" id="ast-n12-bot-nom" placeholder="Nom du bot (ex. Optimus)" autocomplete="off" style="flex:1; min-width:150px; background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:7px 10px;">
            <input type="text" id="ast-n12-bot-id" placeholder="ID du bot ou lien de partage" autocomplete="off" style="flex:2; min-width:210px; background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#e7e9ea; padding:7px 10px;">
            <button type="button" class="pilule claire" id="ast-n12-btn-ajouter">Ajouter</button>
          </div>
          <div class="ast-v2-statut" id="ast-n12-statut-ajout"></div>
          <div id="ast-n12-liste-bots" style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;"></div>
        </div>

        <div class="ast-v2-carte" style="margin:12px 0;">
          <h4>3. Tester l'ouverture</h4>
          <p class="doux petit" style="margin:0 0 8px 0;">Choisis où ouvrir Grok Bot par défaut, puis teste l'ouverture avec un message pré-rempli non envoyé (« Test du navigateur maison »).</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <label class="ast-v2-check" style="margin:0;"><input type="radio" name="ast-n12-mode" value="app" checked> Appli PC (grokbot://)</label>
            <label class="ast-v2-check" style="margin:0;"><input type="radio" name="ast-n12-mode" value="web"> Web (grok.com)</label>
            <button type="button" class="pilule" id="ast-n12-btn-tester">Tester l'ouverture</button>
          </div>
          <div class="ast-v2-statut" id="ast-n12-statut-test"></div>
        </div>

        <div class="actions-etape" style="display:flex; justify-content:space-between; margin-top:18px; border-top:1px solid #2f3336; padding-top:12px;">
          <button type="button" class="pilule btn-ast-v2-prec">⬅ Précédent</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="pilule btn-ast-v2-passer" data-etape-id="n12">Plus tard / Passer</button>
            <button type="button" class="pilule claire" id="ast-n12-valider">Voir le récapitulatif ➡</button>
          </div>
        </div>
      </div>
    `;

    peuplerExceptionsAntipub();
    brancherActionsNouvellesEtapes();
  }

  function peuplerExceptionsAntipub() {
    const zone = $('ast-n6-exceptions-liste');
    if (!zone) return;
    zone.innerHTML = exceptionsAntipubListe.map(function (ex) {
      return '<label class="ast-v2-check"><input type="checkbox" data-ex-domaine="' + ex.domaine + '" checked> <span><b>' + ex.domaine + '</b> — ' + ex.libelle + '</span></label>';
    }).join('');
  }

  function dessinerBarreEtapes() {
    const barre = $('ast-v2-barre-etapes');
    if (!barre) return;
    const statuts = etatPrefs.etapes_statuts || {};
    barre.innerHTML = ORDRE_ETAPES.map(function (et, idx) {
      const st = statuts[et.id] || '';
      const cls = ['ast-v2-puce', idx === indexCourant ? 'actif' : '', st === 'fait' ? 'fait' : '', st === 'saute' ? 'saute' : ''].filter(Boolean).join(' ');
      return '<button type="button" class="' + cls + '" data-ast-idx="' + idx + '">' + et.label + '</button>';
    }).join('');
    barre.querySelectorAll('.ast-v2-puce').forEach(function (btn) {
      btn.addEventListener('click', function () {
        allerEtape(Number(btn.dataset.astIdx || 0));
      });
    });
  }

  function majBandeauIA() {
    const b = $('ast-v2-bandeau-ia');
    if (!b) return;
    const actif = Boolean(etatPrefs.agent_ia_actif && etatPrefs.mode_aide !== 'manuel');
    b.hidden = !actif;
    if (!actif) return;
    const txt = $('ast-v2-bandeau-ia-texte');
    const btnGrok = $('ast-v2-btn-ouvrir-grokbot');
    if (txt) {
      txt.textContent = etatPrefs.mode_aide === 'ia_guide'
        ? 'Mode IA aux commandes actif (' + (etatPrefs.agent === 'grokbot' ? 'Grok Bot' : (etatPrefs.agent_nom || 'Google IA / Gemini')) + ') : pré-remplissage non secret, arrêt avant chaque action sensible.'
        : 'Mode assisté léger actif : demandez conseil à tout moment via Google IA en haut à gauche.';
    }
    if (btnGrok) btnGrok.hidden = (etatPrefs.agent !== 'grokbot');
  }

  function allerEtape(idx) {
    construireHtmlEtapesNouvelles();
    const cible = Math.max(0, Math.min(ORDRE_ETAPES.length - 1, idx));
    indexCourant = cible;

    // Masquer toutes les étapes (anciennes 1-6 + nouvelles N1-N11)
    ORDRE_ETAPES.forEach(function (et, i) {
      const el = $(et.domId);
      if (el) el.hidden = (i !== cible);
    });

    // Masquer les anciennes bulles 1-6 pour éviter le doublon avec la barre complète V2
    const anciennesBulles = document.querySelector('#vue-assistant .indicateur-etapes');
    if (anciennesBulles) anciennesBulles.hidden = true;

    dessinerBarreEtapes();
    majBandeauIA();
    majBandeauSimulation();

    const id = ORDRE_ETAPES[cible].id;
    if (id === 'n11') rafraichirDetectionFfmpeg();
    if (id === 'n8' && $('ast-n8-base') && !$('ast-n8-base').value && etatPrefs.nas && etatPrefs.nas.chemin) {
      $('ast-n8-base').value = etatPrefs.nas.chemin;
    }
    if (id === 'n12') rafraichirEtapeGrokBot();
    if (id === 'recap') remplirRecapEnrichi();
  }

  function rafraichirEtapeGrokBot() {
    const zone = $('ast-n12-liste-bots');
    const apiBot = window.nmGrokBot;
    const modeActuel = (apiBot && typeof apiBot.mode === 'function') ? apiBot.mode() : ((etatPrefs.grokbot && etatPrefs.grokbot.mode) || 'app');
    document.querySelectorAll('input[name="ast-n12-mode"]').forEach(function (r) {
      r.checked = (r.value === modeActuel);
    });
    if (!zone) return;
    zone.textContent = '';
    const liste = (apiBot && typeof apiBot.bots === 'function') ? apiBot.bots() : [];
    const avecId = liste.filter(function (b) {
      const id = (apiBot && typeof apiBot.idDuBot === 'function') ? apiBot.idDuBot(b.nom) : (b.id || '');
      return !!id;
    });
    if (!avecId.length) {
      const vide = document.createElement('span');
      vide.className = 'doux petit';
      vide.textContent = 'Aucun bot avec ID enregistré pour l’instant (la carte ouvrira le bot principal ou la version web).';
      zone.appendChild(vide);
      return;
    }
    avecId.forEach(function (b) {
      const puce = document.createElement('span');
      puce.className = 'pastille';
      puce.style.cssText = 'font-size:11px; margin:0;';
      puce.textContent = (b.libelle || b.nom) + ' · configuré';
      zone.appendChild(puce);
    });
  }

  async function rafraichirDetectionFfmpeg() {
    const zone = $('ast-n11-detection');
    const btnInst = $('ast-n11-btn-installer');
    if (!zone) return;
    zone.textContent = 'Détection de FFmpeg et ffprobe en cours…';
    try {
      const rep = await api('GET', '/assistant/outils-audio');
      if (rep && rep.ok) {
        const ff = rep.ffmpeg || {};
        const fp = rep.ffprobe || {};
        const l1 = 'FFmpeg : ' + (ff.present ? ('✓ Présent (' + ff.chemin + ')') : '✗ Absent');
        const l2 = 'ffprobe : ' + (fp.present ? ('✓ Présent (' + fp.chemin + ')') : '✗ Absent');
        const msg = rep.statut === 'complets'
          ? 'Déjà installés et fonctionnels. Aucune installation nécessaire.'
          : (rep.statut === 'partiel' ? 'Installation partielle détectée : vous pouvez compléter gratuitement.' : 'Non détectés. Installation gratuite proposée ci-dessous (facultative).');
        zone.innerHTML = '<div>' + l1 + '</div><div>' + l2 + '</div><div class="doux petit" style="margin-top:6px;">' + msg + '</div>';
        if (btnInst) btnInst.hidden = (rep.statut === 'complets');
        etatPrefs.outils_audio = { statut: rep.statut };
      }
    } catch (e) {
      zone.textContent = 'Impossible de détecter FFmpeg pour le moment.';
    }
  }

  async function remplirRecapEnrichi() {
    const cont = $('ast-recap-liste');
    if (!cont) return;
    try {
      const rep = await api('GET', '/assistant/etat');
      const s = (rep && rep.services) || {};
      const st = etatPrefs.etapes_statuts || {};
      const badge = function (id, actifParDefaut) {
        if (st[id] === 'saute') return 'Sauté';
        if (st[id] === 'echec') return 'À vérifier';
        if (st[id] === 'fait' || actifParDefaut) return 'Fait';
        return 'Facultatif';
      };
      const items = [
        { nom: 'N1 · Agent IA', etat: etatPrefs.agent_ia_actif ? (etatPrefs.mode_aide === 'ia_guide' ? 'IA aux commandes' : 'Assisté') : (st.n1 === 'saute' ? 'Sauté (manuel)' : 'Manuel') },
        { nom: 'Profil & Moteur', etat: badge('profil', true) },
        { nom: 'N2 · Inventaire', etat: badge('n2', Object.keys(etatPrefs.inventaire || {}).length > 0) },
        { nom: 'N3 · NAS', etat: etatPrefs.nas && etatPrefs.nas.test_ok ? 'Accès OK' : badge('n3', false) },
        { nom: 'Freebox Ultra', etat: s.freebox ? 'Appairée' : badge('freebox', false) },
        { nom: 'N4 · Box TV & Abos', etat: badge('n4', false) },
        { nom: 'Google Gemini', etat: s.gemini ? 'Clé DPAPI active' : badge('gemini', false) },
        { nom: 'Spotify sans pub', etat: s.spotify ? 'Connecté' : badge('spotify', true) },
        { nom: 'TMDb Guide TV', etat: s.tmdb ? 'Clé active' : badge('tmdb', false) },
        { nom: 'N5 · Mots de passe', etat: (etatPrefs.gestionnaire_mdp && etatPrefs.gestionnaire_mdp.outil !== 'aucun') ? etatPrefs.gestionnaire_mdp.outil : badge('n5', false) },
        { nom: 'N6 · Anti-pub', etat: badge('n6', true) },
        { nom: 'N7 · Livres & Cafeyn', etat: badge('n7', true) },
        { nom: 'N11 · FFmpeg / ffprobe', etat: (etatPrefs.outils_audio && etatPrefs.outils_audio.statut === 'complets') ? 'Installés' : badge('n11', false) },
        { nom: 'N8 · Dossier vocal', etat: (etatPrefs.dossier_vocal && etatPrefs.dossier_vocal.chemin) ? 'Configuré' : badge('n8', false) },
        { nom: 'N9 · Voix', etat: badge('n9', true) },
        { nom: 'N10 · Aide & Tutos', etat: badge('n10', true) },
        {
          nom: 'N12 · Grok Bot',
          etat: (function () {
            if (st.n12 === 'saute') return 'Sauté';
            const apiBot = window.nmGrokBot;
            const modeG = (apiBot && typeof apiBot.mode === 'function') ? apiBot.mode() : 'app';
            const nbG = (apiBot && typeof apiBot.bots === 'function')
              ? apiBot.bots().filter(function (b) { return !!(apiBot.idDuBot ? apiBot.idDuBot(b.nom) : b.id); }).length
              : 0;
            if (st.n12 === 'fait' || nbG > 0) {
              return (modeG === 'web' ? 'Web' : 'Appli PC') + (nbG > 0 ? ' · ' + nbG + ' bot(s)' : '');
            }
            return badge('n12', false);
          })()
        },
      ];
      cont.innerHTML = items.map(function (it) {
        return '<div class="recap-item-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:6px;"><span style="font-weight:700; font-size:12.5px;">' + it.nom + '</span><span class="pastille" style="font-size:10px;">' + it.etat + '</span></div></div>';
      }).join('');
    } catch (_) {}
  }

  function ouvrirGrokBotPreRempli(consigne) {
    const texte = consigne || 'Aide-moi à configurer mon Navigateur Maison étape par étape sans envoyer de mot de passe.';
    if (window.nmGrokBot && typeof window.nmGrokBot.ouvrir === 'function') {
      window.nmGrokBot.ouvrir(texte);
      return;
    }
    const url = 'grokbot://app/v1/prompt?text=' + encodeURIComponent(texte.slice(0, 1000));
    const a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 500);
  }

  function brancherActionsNouvellesEtapes() {
    // N1 radios
    document.querySelectorAll('input[name="ast-n1-actif"]').forEach(function (r) {
      r.addEventListener('change', function () {
        const val = this.value;
        if ($('ast-n1-bloc-mode')) $('ast-n1-bloc-mode').hidden = (val === 'non');
        if ($('ast-n1-grokbot-zone')) $('ast-n1-grokbot-zone').hidden = (val !== 'grokbot');
      });
    });

    if ($('ast-n1-btn-ouvrir-grokbot')) {
      $('ast-n1-btn-ouvrir-grokbot').addEventListener('click', function () {
        ouvrirGrokBotPreRempli();
        if ($('ast-n1-grokbot-statut')) $('ast-n1-grokbot-statut').textContent = 'Grok Bot ouvert (texte pré-rempli, non envoyé).';
      });
    }

    if ($('ast-n1-valider')) {
      $('ast-n1-valider').addEventListener('click', async function () {
        const choix = (document.querySelector('input[name="ast-n1-actif"]:checked') || {}).value || 'non';
        const mode = choix === 'non' ? 'manuel' : ((document.querySelector('input[name="ast-n1-mode"]:checked') || {}).value || 'ia_conseil');
        const autreNom = ($('ast-n1-autre-nom') && $('ast-n1-autre-nom').value.trim()) || '';
        await sauverPrefs({
          agent_ia_actif: choix !== 'non',
          mode_aide: mode,
          agent: choix === 'non' ? 'aucun' : choix,
          agent_nom: autreNom,
        });
        marquerStatut('n1', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // Bandeau IA boutons
    if ($('ast-v2-btn-aide-gemini')) {
      $('ast-v2-btn-aide-gemini').addEventListener('click', function () {
        const inp = $('optimus-mini-input');
        const etape = ORDRE_ETAPES[indexCourant];
        if (inp) {
          inp.value = 'Aide-moi sur l\'étape ' + etape.label + ' du Navigateur Maison.';
          inp.focus();
        }
      });
    }
    if ($('ast-v2-btn-ouvrir-grokbot')) {
      $('ast-v2-btn-ouvrir-grokbot').addEventListener('click', function () {
        const etape = ORDRE_ETAPES[indexCourant];
        ouvrirGrokBotPreRempli('Je suis à l\'étape ' + etape.label + ' de l\'assistant Navigateur Maison. Guide-moi sans jamais demander de secret.');
      });
    }
    if ($('ast-v2-btn-repasser-manuel')) {
      $('ast-v2-btn-repasser-manuel').addEventListener('click', async function () {
        await sauverPrefs({ agent_ia_actif: false, mode_aide: 'manuel' });
        majBandeauIA();
      });
    }

    // N2
    if ($('ast-n2-valider')) {
      $('ast-n2-valider').addEventListener('click', async function () {
        const inv = {};
        document.querySelectorAll('#etape-assistant-n2 input[data-inv]').forEach(function (c) {
          inv[c.dataset.inv] = Boolean(c.checked);
        });
        await sauverPrefs({ inventaire: inv });
        // Pré-cocher N4 et N7 selon inventaire sans rien écraser côté serveur
        document.querySelectorAll('#etape-assistant-n4 input[data-abo]').forEach(function (c) {
          if (inv[c.dataset.abo]) c.checked = true;
        });
        marquerStatut('n2', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // N3
    if ($('ast-n3-btn-tester')) {
      $('ast-n3-btn-tester').addEventListener('click', async function () {
        const ch = ($('ast-n3-chemin') && $('ast-n3-chemin').value.trim()) || '';
        const st = $('ast-n3-statut');
        if (st) st.textContent = 'Test d\'accès en lecture seule…';
        try {
          const rep = await api('POST', '/assistant/tester-nas', { chemin: ch });
          if (rep && rep.ok && rep.accessible) {
            if (st) st.textContent = '✓ ' + rep.message;
            await sauverPrefs({ nas: { type: (document.querySelector('input[name="ast-n3-type"]:checked') || {}).value || 'autre_nas', chemin: rep.chemin, test_ok: true } });
          } else {
            if (st) st.textContent = '✗ ' + ((rep && rep.erreur) || 'Accès impossible.');
            marquerStatut('n3', 'echec');
          }
        } catch (e) {
          if (st) st.textContent = '✗ Erreur lors du test.';
        }
      });
    }
    if ($('ast-n3-btn-appliquer')) {
      $('ast-n3-btn-appliquer').addEventListener('click', async function () {
        const ch = ($('ast-n3-chemin') && $('ast-n3-chemin').value.trim()) || '';
        const st = $('ast-n3-statut');
        if (!ch) {
          if (st) st.textContent = 'Saisis un chemin avant d\'enregistrer.';
          return;
        }
        try {
          await api('POST', '/livres/config', { dossier: ch });
          await sauverPrefs({ nas: { type: (document.querySelector('input[name="ast-n3-type"]:checked') || {}).value || 'autre_nas', chemin: ch, test_ok: true } });
          if (st) st.textContent = '✓ Chemin bibliothèque enregistré.';
          marquerStatut('n3', 'fait');
        } catch (e) {
          if (st) st.textContent = '✗ Impossible d\'enregistrer le chemin.';
        }
      });
    }
    if ($('ast-n3-valider')) {
      $('ast-n3-valider').addEventListener('click', function () {
        marquerStatut('n3', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // N4
    if ($('ast-n4-conserver')) {
      $('ast-n4-conserver').addEventListener('click', function () {
        if ($('ast-n4-statut')) $('ast-n4-statut').textContent = '✓ Ta configuration Guide TV existante est conservée intacte.';
        marquerStatut('n4', 'fait');
      });
    }
    if ($('ast-n4-appliquer')) {
      $('ast-n4-appliquer').addEventListener('click', async function () {
        const box = ($('ast-n4-box') && $('ast-n4-box').value) || '';
        const abos = [];
        document.querySelectorAll('#etape-assistant-n4 input[data-abo]:checked').forEach(function (c) {
          abos.push(c.dataset.abo);
        });
        const canalCine = Boolean($('ast-n4-canal-cine') && $('ast-n4-canal-cine').checked);
        const corps = {};
        if (box.startsWith('freebox_')) corps.forfait_freebox = box.replace('freebox_', '');
        corps.option_canal_cine_series = canalCine;
        try {
          if (Object.keys(corps).length) await api('POST', '/guidetv/config', corps);
          await sauverPrefs({ box_tv: { box: box, abonnements: abos } });
          if ($('ast-n4-statut')) $('ast-n4-statut').textContent = '✓ Choix Box TV & abonnements enregistrés.';
          marquerStatut('n4', 'fait');
        } catch (_) {
          if ($('ast-n4-statut')) $('ast-n4-statut').textContent = '✗ Erreur lors de l\'enregistrement Guide TV.';
        }
      });
    }
    if ($('ast-n4-valider')) {
      $('ast-n4-valider').addEventListener('click', function () {
        allerEtape(indexCourant + 1);
      });
    }

    // N5
    if ($('ast-n5-valider')) {
      $('ast-n5-valider').addEventListener('click', async function () {
        const outil = (document.querySelector('input[name="ast-n5-outil"]:checked') || {}).value || 'aucun';
        await sauverPrefs({ gestionnaire_mdp: { outil: outil } });
        marquerStatut('n5', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // N6
    if ($('ast-n6-btn-appliquer')) {
      $('ast-n6-btn-appliquer').addEventListener('click', async function () {
        const mode = (document.querySelector('input[name="ast-n6-mode"]:checked') || {}).value || 'conserver';
        const st = $('ast-n6-statut');
        if (mode === 'conserver') {
          if (st) st.textContent = '✓ Réglage anti-pub actuel conservé.';
          marquerStatut('n6', 'fait');
          return;
        }
        try {
          const actif = (mode !== 'desactive');
          await api('POST', '/bloqueur/actif', { actif: actif });
          const exChoisies = [];
          if (mode === 'actif_exceptions') {
            const coches = document.querySelectorAll('#ast-n6-exceptions-liste input[data-ex-domaine]:checked');
            for (const c of coches) {
              const dom = c.dataset.exDomaine;
              exChoisies.push(dom);
              try {
                await api('POST', '/bloqueur/site', { domaine: dom, autorise: true });
              } catch (_) {}
            }
          }
          await sauverPrefs({ antipub: { mode: mode, exceptions: exChoisies } });
          if (st) st.textContent = actif ? ('✓ Anti-pub activé' + (exChoisies.length ? ' avec ' + exChoisies.length + ' exception(s).' : '.')) : '✓ Anti-pub désactivé.';
          marquerStatut('n6', 'fait');
        } catch (_) {
          if (st) st.textContent = '✗ Impossible d\'appliquer le réglage anti-pub.';
        }
      });
    }
    if ($('ast-n6-valider')) {
      $('ast-n6-valider').addEventListener('click', function () {
        allerEtape(indexCourant + 1);
      });
    }

    // N7
    if ($('ast-n7-btn-appliquer')) {
      $('ast-n7-btn-appliquer').addEventListener('click', async function () {
        const livres = Boolean($('ast-n7-livres') && $('ast-n7-livres').checked);
        const cafeyn = Boolean($('ast-n7-cafeyn') && $('ast-n7-cafeyn').checked);
        try {
          await api('POST', '/guidetv/config', { cafeyn_actif: cafeyn });
          await sauverPrefs({ lecteurs: { livres: livres, cafeyn: cafeyn } });
          if ($('ast-n7-statut')) $('ast-n7-statut').textContent = '✓ Préférences Livres & Cafeyn enregistrées.';
          marquerStatut('n7', 'fait');
        } catch (_) {
          if ($('ast-n7-statut')) $('ast-n7-statut').textContent = '✗ Erreur lors de l\'enregistrement.';
        }
      });
    }
    if ($('ast-n7-valider')) {
      $('ast-n7-valider').addEventListener('click', function () {
        allerEtape(indexCourant + 1);
      });
    }

    // N11
    if ($('ast-n11-btn-verifier')) {
      $('ast-n11-btn-verifier').addEventListener('click', rafraichirDetectionFfmpeg);
    }
    if ($('ast-n11-btn-installer')) {
      $('ast-n11-btn-installer').addEventListener('click', async function () {
        this.disabled = true;
        if ($('ast-n11-statut')) $('ast-n11-statut').textContent = 'Installation gratuite de Gyan.FFmpeg en cours…';
        try {
          const rep = await api('POST', '/assistant/outils-audio/installer', {});
          if ($('ast-n11-statut')) $('ast-n11-statut').textContent = rep.ok ? ('✓ ' + rep.message) : ('✗ ' + (rep.erreur || 'Échec installation'));
          await rafraichirDetectionFfmpeg();
          marquerStatut('n11', rep.ok ? 'fait' : 'echec');
        } catch (_) {
          if ($('ast-n11-statut')) $('ast-n11-statut').textContent = '✗ Erreur pendant l\'installation.';
        } finally {
          this.disabled = false;
        }
      });
    }
    if ($('ast-n11-valider')) {
      $('ast-n11-valider').addEventListener('click', function () {
        marquerStatut('n11', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // N8
    if ($('ast-n8-btn-creer')) {
      $('ast-n8-btn-creer').addEventListener('click', async function () {
        const base = ($('ast-n8-base') && $('ast-n8-base').value.trim()) || '';
        const sous = ($('ast-n8-sous') && $('ast-n8-sous').value.trim()) || '';
        const st = $('ast-n8-statut');
        if (!base) {
          if (st) st.textContent = 'Indique d\'abord un dossier parent.';
          return;
        }
        try {
          const rep = await api('POST', '/assistant/creer-dossier-vocal', { chemin_base: base, sous_dossier: sous });
          if (rep && rep.ok) {
            await sauverPrefs({ dossier_vocal: { chemin: rep.chemin } });
            if (st) st.textContent = '✓ ' + rep.message;
            marquerStatut('n8', 'fait');
          } else {
            if (st) st.textContent = '✗ ' + ((rep && rep.erreur) || 'Création refusée.');
          }
        } catch (_) {
          if (st) st.textContent = '✗ Erreur lors de la création.';
        }
      });
    }
    if ($('ast-n8-valider')) {
      $('ast-n8-valider').addEventListener('click', function () {
        allerEtape(indexCourant + 1);
      });
    }

    // N9
    if ($('ast-n9-btn-tester')) {
      $('ast-n9-btn-tester').addEventListener('click', function () {
        const txt = 'Bonjour, ceci est un test de la voix du Navigateur Maison.';
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(txt);
          u.lang = 'fr-FR';
          window.speechSynthesis.speak(u);
          if ($('ast-n9-statut')) $('ast-n9-statut').textContent = 'Lecture vocale de test en cours…';
        }
      });
    }
    if ($('ast-n9-valider')) {
      $('ast-n9-valider').addEventListener('click', async function () {
        const mode = (document.querySelector('input[name="ast-n9-mode"]:checked') || {}).value || 'conserver';
        await sauverPrefs({ voix: { mode: mode } });
        marquerStatut('n9', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // N10
    if ($('ast-n10-btn-apercu')) {
      $('ast-n10-btn-apercu').addEventListener('click', function () {
        afficherVue('aide');
      });
    }
    if ($('ast-n10-valider')) {
      $('ast-n10-valider').addEventListener('click', async function () {
        const page = Boolean($('ast-n10-page') && $('ast-n10-page').checked);
        const tuto = Boolean($('ast-n10-tuto') && $('ast-n10-tuto').checked);
        await sauverPrefs({ aide: { page_aide: page, tuto_audio: tuto, proposee: true } });
        marquerStatut('n10', 'fait');
        allerEtape(indexCourant + 1);
      });
    }

    // N12 : Grok Bot
    if ($('ast-n12-btn-ajouter')) {
      $('ast-n12-btn-ajouter').addEventListener('click', function () {
        const nom = ($('ast-n12-bot-nom') && $('ast-n12-bot-nom').value.trim()) || '';
        const id = ($('ast-n12-bot-id') && $('ast-n12-bot-id').value.trim()) || '';
        const st = $('ast-n12-statut-ajout');
        if (modeSimulation) {
          if (st) st.textContent = '[SIMULATION] Ajout simulé — ta liste réelle de bots n’a pas été modifiée.';
          return;
        }
        if (!window.nmGrokBot || typeof window.nmGrokBot.ajouterBot !== 'function') {
          if (st) st.textContent = 'Module Grok Bot indisponible.';
          return;
        }
        const res = window.nmGrokBot.ajouterBot(nom, id);
        if (!res || !res.ok) {
          if (st) st.textContent = (res && res.erreur) || 'Impossible d’ajouter ce bot.';
          return;
        }
        if ($('ast-n12-bot-nom')) $('ast-n12-bot-nom').value = '';
        if ($('ast-n12-bot-id')) $('ast-n12-bot-id').value = '';
        if (st) st.textContent = '✓ Bot « ' + res.bot.nom + ' » ajouté.';
        rafraichirEtapeGrokBot();
      });
    }
    document.querySelectorAll('input[name="ast-n12-mode"]').forEach(function (r) {
      r.addEventListener('change', function () {
        const val = this.value === 'web' ? 'web' : 'app';
        if (modeSimulation) {
          if ($('ast-n12-statut-test')) $('ast-n12-statut-test').textContent = '[SIMULATION] Mode « ' + (val === 'web' ? 'Web' : 'Appli PC') + ' » simulé.';
          return;
        }
        if (window.nmGrokBot && typeof window.nmGrokBot.definirMode === 'function') {
          window.nmGrokBot.definirMode(val);
        }
        sauverPrefs({ grokbot: { mode: val } });
      });
    });
    if ($('ast-n12-btn-tester')) {
      $('ast-n12-btn-tester').addEventListener('click', function () {
        const st = $('ast-n12-statut-test');
        if (window.nmGrokBot && typeof window.nmGrokBot.tester === 'function') {
          window.nmGrokBot.tester();
          if (st) st.textContent = '✓ Ouverture déclenchée avec le texte de test « Test du navigateur maison » (pré-rempli, non envoyé).';
        } else {
          ouvrirGrokBotPreRempli('Test du navigateur maison');
          if (st) st.textContent = '✓ Ouverture déclenchée (texte pré-rempli, non envoyé).';
        }
      });
    }
    if ($('ast-n12-valider')) {
      $('ast-n12-valider').addEventListener('click', async function () {
        const mode = (document.querySelector('input[name="ast-n12-mode"]:checked') || {}).value || 'app';
        if (!modeSimulation && window.nmGrokBot && typeof window.nmGrokBot.definirMode === 'function') {
          window.nmGrokBot.definirMode(mode);
        }
        await sauverPrefs({ grokbot: { mode: mode } });
        marquerStatut('n12', 'fait');
        allerEtape(indexCourant + 1);
      });
    }
    window.addEventListener('nm-grokbot-maj', rafraichirEtapeGrokBot);

    // Boutons Précédent & Passer génériques (toutes étapes)
    document.querySelectorAll('#vue-assistant .btn-ast-v2-prec').forEach(function (b) {
      b.addEventListener('click', function () {
        allerEtape(indexCourant - 1);
      });
    });
    document.querySelectorAll('#vue-assistant .btn-ast-v2-passer').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopImmediatePropagation();
        const id = b.dataset.etapeId || ORDRE_ETAPES[indexCourant].id;
        marquerStatut(id, 'saute');
        allerEtape(indexCourant + 1);
      }, true);
    });

    // Intercepter les anciens boutons Suivant / Précédent / Passer des étapes 1-6 pour suivre le parcours V2 complet
    document.querySelectorAll('#vue-assistant .btn-suivant-etape').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopImmediatePropagation();
        const id = ORDRE_ETAPES[indexCourant].id;
        marquerStatut(id, 'fait');
        allerEtape(indexCourant + 1);
      }, true);
    });
    document.querySelectorAll('#vue-assistant .btn-precedent-etape').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopImmediatePropagation();
        allerEtape(indexCourant - 1);
      }, true);
    });
    document.querySelectorAll('#vue-assistant .btn-passer-etape').forEach(function (b) {
      if (b.classList.contains('btn-ast-v2-passer')) return;
      b.addEventListener('click', function (ev) {
        ev.stopImmediatePropagation();
        const id = ORDRE_ETAPES[indexCourant].id;
        marquerStatut(id, 'saute');
        allerEtape(indexCourant + 1);
      }, true);
    });
  }

  function construirePageAide() {
    const cont = $('aide-contenu-dynamique');
    if (!cont) return;
    cont.innerHTML = `
      <div class="aide-bloc">
        <h3>Bandeau du haut &amp; Navigation</h3>
        <p>Le bandeau regroupe l'accueil, la recherche, le réseau (Tor / VPN), l'enregistrement d'écran REC, le Compagnon IA (✦) et les tutoriels audio (🔊).</p>
      </div>
      <div class="aide-bloc">
        <h3>CMS &amp; NAS</h3>
        <p>Centralise tes services locaux : Plex, qBittorrent, suite *arr et accès aux dossiers du NAS, avec statut en direct.</p>
      </div>
      <div class="aide-bloc">
        <h3>Guide TV, S-VOD &amp; Cafeyn</h3>
        <p>Programme TNT et Freebox TV, accès direct aux chaînes, catalogue S-VOD, plans PDF des opérateurs (Free, Orange, Bouygues) et kiosque presse Cafeyn.</p>
      </div>
      <div class="aide-bloc">
        <h3>Lecteur de livres &amp; Audio</h3>
        <p>Lit tes EPUB, PDF et livres audio avec reprise à la dernière position, lecture vocale (xAI / Google / système) et fusion FFmpeg.</p>
      </div>
      <div class="aide-bloc">
        <h3>Anti-pub &amp; Confidentialité</h3>
        <p>Bloqueur intégré avec liste blanche par site (ex. Free TV / OQEE), tunnel Tor et VPN WireGuard / CyberGhost.</p>
      </div>
      <div class="aide-bloc">
        <h3>Compagnon IA — « Que peux-tu faire ? »</h3>
        <ul>
          <li>« Lis-moi un livre » / « Reprends mon livre »</li>
          <li>« Lis-moi le journal » / « Ouvre Le Monde sur Cafeyn »</li>
          <li>« Mets la télé » / « Mets TF1 » / « Qu'est-ce qui passe ce soir ? »</li>
          <li>« Enregistre ce programme sur Free TV » (avec confirmation)</li>
          <li>« Enregistre-le sur le SSD du NAS de la box » (avec confirmation)</li>
          <li>« À quoi sert CMS &amp; NAS ? », « Mes téléchargements », « Spotify », « Actu », « Réglages »</li>
        </ul>
      </div>
    `;
  }

  async function chargerEtatInitial() {
    try {
      const rep = await api('GET', '/assistant/etat');
      if (rep && rep.ok) {
        if (rep.preferences && typeof rep.preferences === 'object') {
          etatPrefs = Object.assign({}, etatPrefs, rep.preferences);
        }
        if (Array.isArray(rep.exceptions_antipub_defaut) && rep.exceptions_antipub_defaut.length) {
          exceptionsAntipubListe = rep.exceptions_antipub_defaut;
        }
      }
    } catch (_) {}
  }

  function initialiser() {
    construireHtmlEtapesNouvelles();
    chargerEtatInitial().then(function () {
      peuplerExceptionsAntipub();
      majBandeauIA();
      const chkComp = $('reglage-compagnon-actif');
      if (chkComp) chkComp.checked = (etatPrefs.compagnon_actif !== false);
    });

    if ($('btn-ouvrir-aide-reglages')) {
      $('btn-ouvrir-aide-reglages').addEventListener('click', function () {
        afficherVue('aide');
      });
    }
    if ($('btn-aide-relancer-assistant')) {
      $('btn-aide-relancer-assistant').addEventListener('click', async function () {
        try { await api('POST', '/assistant/reinitialiser', {}); } catch (_) {}
        afficherVue('assistant');
      });
    }
    if ($('btn-aide-ouvrir-compagnon')) {
      $('btn-aide-ouvrir-compagnon').addEventListener('click', function () {
        if (window.CompagnonIA && typeof window.CompagnonIA.ouvrir === 'function') {
          window.CompagnonIA.ouvrir();
        }
      });
    }
    if ($('btn-aide-lire-tuto')) {
      $('btn-aide-lire-tuto').addEventListener('click', function () {
        if (window.TutoAudioModules && typeof window.TutoAudioModules.lireTuto === 'function') {
          window.TutoAudioModules.lireTuto('aide-page');
        } else if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance('Bienvenue sur la page d aide du Navigateur Maison. Vous pouvez relancer l assistant ou ouvrir le compagnon IA à tout moment.');
          u.lang = 'fr-FR';
          window.speechSynthesis.speak(u);
        }
      });
    }

    if ($('btn-simuler-assistant')) {
      $('btn-simuler-assistant').addEventListener('click', function () {
        ouvrirSimulation();
      });
    }
    if ($('ast-v2-btn-quitter-simu')) {
      $('ast-v2-btn-quitter-simu').addEventListener('click', function () {
        modeSimulation = false;
        majBandeauSimulation();
        afficherVue('reglages');
      });
    }

    // En mode simulation, bloquer toute écriture des boutons historiques (étapes 1-6 de accueil.js)
    ['ast-btn-associer-fb', 'ast-btn-sauver-gemini', 'ast-btn-sauver-spotify', 'ast-btn-sauver-tmdb'].forEach(function (idBtn) {
      const b = $(idBtn);
      if (!b) return;
      b.addEventListener('click', function (ev) {
        if (!modeSimulation) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (idBtn === 'ast-btn-associer-fb' && $('ast-fb-statut')) {
          $('ast-fb-statut').textContent = '🧪 [SIMULATION] Appairage Freebox simulé — ta vraie Freebox n\'est pas touchée.';
          return;
        }
        const idEtape = ORDRE_ETAPES[indexCourant].id;
        marquerStatut(idEtape, 'fait');
        allerEtape(indexCourant + 1);
      }, true);
    });

    if ($('ast-btn-terminer')) {
      $('ast-btn-terminer').addEventListener('click', function (ev) {
        if (!modeSimulation) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        modeSimulation = false;
        majBandeauSimulation();
        afficherVue('accueil');
      }, true);
    }

    // Intercepter le clic sur les boutons d'ouverture de l'assistant pour démarrer sur N1 (mode normal)
    ['btn-bandeau-assistant-ouvrir', 'btn-relancer-assistant'].forEach(function (id) {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', function () {
        modeSimulation = false;
        majBandeauSimulation();
        setTimeout(function () {
          allerEtape(0);
        }, 60);
      });
    });

    // Ouverture par hash #assistant, #bienvenue, #aide ou #assistant-simu
    if (location.hash === '#assistant-simu') {
      setTimeout(function () { ouvrirSimulation(); }, 150);
    } else if (location.hash === '#assistant' || location.hash === '#bienvenue') {
      setTimeout(function () { allerEtape(0); }, 150);
    } else if (location.hash === '#aide') {
      setTimeout(function () { afficherVue('aide'); }, 150);
    }
  }

  window.AssistantV2 = {
    allerEtape: allerEtape,
    ouvrirAssistant: function () { modeSimulation = false; majBandeauSimulation(); afficherVue('assistant'); },
    ouvrirSimulation: ouvrirSimulation,
    ouvrirAide: function () { afficherVue('aide'); },
    etatPreferences: function () { return etatPrefs; },
    sauverPreferences: sauverPrefs,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiser);
  } else {
    initialiser();
  }
})();
