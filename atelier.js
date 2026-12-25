// L'atelier : ajouter, classer, légender et publier les photos sans toucher au code.
// Sur GitHub Pages, « Publier » enregistre dans le dépôt du site. Ailleurs, l'atelier est en mode essai.
{
  const GRANDE = 2000, PETITE = 900;       // plus grand côté, en pixels
  const RESERVES = ['atelier', 'accueil', 'settings', 'sidebar', 'customize', 'upgrade', 'downloads'];
  const enLigne = location.hostname.endsWith('.github.io');
  const proprietaire = location.hostname.split('.')[0];
  const depot = location.pathname.split('/').filter(p => p && !p.includes('.'))[0] || location.hostname;
  const API = `https://api.github.com/repos/${proprietaire}/${depot}`;
  const CLE = `atelier-cle-${depot}`;

  let app, pret = false, rayon = 'site', occupe = '', message = null;
  let base = null;                          // empreinte du site.json en ligne d'où part le brouillon
  let modifie = false;
  let passe = [];                           // états précédents, pour « Annuler »
  let choisies = new Set();
  let plusieurs = false;                    // vrai pendant « Choisir plusieurs photos »
  let sousCible = '';                       // sous-catégorie où vont les photos ajoutées

  /* ---------- Mémoire du navigateur ---------- */
  const lireCle = () => { try { return localStorage.getItem(CLE); } catch { return null; } };
  V.gere = () => enLigne && !!lireCle();
  const ecrireCle = v => { try { v ? localStorage.setItem(CLE, v) : localStorage.removeItem(CLE); } catch {} };

  let ouverture;
  const ouvrirBase = () => ouverture ??= new Promise((ok, non) => {
    const r = indexedDB.open('atelier-' + depot, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('b');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => non(r.error);
  });
  async function memoire(mode, action) {
    const db = await ouvrirBase();
    return new Promise((ok, non) => {
      const tr = db.transaction('b', mode), r = action(tr.objectStore('b'));
      tr.oncomplete = () => ok(r?.result);
      tr.onerror = tr.onabort = () => non(tr.error);
    });
  }
  const garderPhoto = (id, { grande, petite, envoi }) => memoire('readwrite', s => s.put({ grande, petite, envoi }, 'photo:' + id));

  let minuterie;
  function sauver() {
    modifie = true;
    clearTimeout(minuterie);
    minuterie = setTimeout(() => memoire('readwrite', s => s.put({ data: V.data, base }, 'brouillon')).catch(() => {
      dire('Ce navigateur ne garde pas le brouillon. Publie avant de fermer la page.', 'erreur');
    }), 400);
    barre();
  }
  async function reprendre() {
    try {
      const b = await memoire('readonly', s => s.get('brouillon'));
      if (!b) return false;
      const cles = await memoire('readonly', s => s.getAllKeys());
      for (const c of cles.filter(c => c.startsWith('photo:'))) {
        const im = await memoire('readonly', s => s.get(c));
        V.images.set(c.slice(6), avecAdresses(im));
      }
      // Un brouillon commencé avant ce réglage reprend les paires déjà jugées différentes en ligne.
      b.data.distinctes ??= V.data.distinctes;
      V.data = b.data; base = b.base; modifie = true;
      return true;
    } catch (e) { console.warn(e); return false; }
  }
  const oublier = () => { clearTimeout(minuterie); return memoire('readwrite', s => s.clear()).catch(() => {}); };
  const avecAdresses = im => ({ ...im, urlGrande: URL.createObjectURL(im.grande), urlPetite: URL.createObjectURL(im.petite) });

  /* ---------- Modifications ---------- */
  const copie = () => JSON.stringify(V.data);
  function changer(action) {
    passe.push(copie());
    if (passe.length > 50) passe.shift();
    action();
    sauver();
    dessiner();
  }
  function annuler() {
    if (!passe.length) return;
    V.data = JSON.parse(passe.pop());
    if (!['site', 'toutes', 'aclasser', 'doublons'].includes(rayon) && !themeActuel()) rayon = 'toutes';
    choisies.clear();
    sauver();
    dessiner();
  }
  const themeActuel = () => V.data.themes.find(t => t.id === rayon);
  const themesDe = id => V.data.themes.filter(t => t.photos.includes(id));
  const listes = {
    toutes: () => Object.keys(V.data.photos),
    aclasser: () => Object.keys(V.data.photos).filter(id => !themesDe(id).length),
    doublons: () => groupesDoublons().flat(),
  };
  const visibles = () => listes[rayon]?.() || themeActuel()?.photos.filter(id => V.data.photos[id]) || [];

  function retirer(t, id) {
    t.photos = t.photos.filter(x => x !== id);
    if (t.couverture === id) t.couverture = null;
    if (t.dans) delete t.dans[id];
  }
  function ajouter(t, id) { if (!t.photos.includes(id)) t.photos.push(id); }
  function classer(t, id, idSous) {
    t.dans ??= {};
    if (idSous) t.dans[id] = idSous; else delete t.dans[id];
  }
  function supprimer(ids) {
    changer(() => ids.forEach(id => {
      V.data.themes.forEach(t => retirer(t, id));
      delete V.data.photos[id];
      if (V.data.ouverture === id) V.data.ouverture = null;
      choisies.delete(id);
    }));
    dire(`${pluriel(ids.length, 'photo')} hors du site. Le bouton Annuler permet de revenir en arrière.`);
  }
  function deplacer(liste, de, vers) {
    const [x] = liste.splice(de, 1);
    liste.splice(vers, 0, x);
  }
  function nouveauTheme() {
    let id;
    do id = 'theme-' + Math.random().toString(36).slice(2, 7); while (V.data.themes.some(t => t.id === id));
    changer(() => {
      V.data.themes.push({ id, nom: 'Nouveau thème', texte: '', couverture: null, photos: [] });
      rayon = id;
      choisies.clear();
    });
    const champ = document.getElementById('nom-theme');
    champ.focus();
    champ.select();
  }
  function nouvelleSous(t) {
    const id = 's' + Math.random().toString(36).slice(2, 8);
    changer(() => { (t.sous ??= []).push({ id, nom: 'Nouvelle sous-catégorie', texte: '' }); });
    const champ = document.getElementById('nom-' + id);
    champ.focus();
    champ.select();
  }
  function supprimerSous(t, s) {
    changer(() => {
      t.sous = t.sous.filter(x => x !== s);
      for (const id of Object.keys(t.dans || {})) if (t.dans[id] === s.id) delete t.dans[id];
      if (sousCible === s.id) sousCible = '';
    });
    dire(`La sous-catégorie « ${s.nom} » est supprimée. Ses photos restent dans le thème.`);
  }
  // Donne au thème une adresse lisible (#bretagne) d'après son premier vrai nom.
  function nommerAdresse(t) {
    if (!t.id.startsWith('theme-')) return;
    const mot = t.nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!mot || mot.startsWith('nouveau-theme') || mot.startsWith('theme-') || mot.startsWith('comment-')) return;
    let id = RESERVES.includes(mot) ? mot + '-photos' : mot, n = 2;
    while (V.data.themes.some(x => x !== t && x.id === id)) id = `${mot}-${n++}`;
    document.querySelectorAll(`[data-nom="${t.id}"]`).forEach(x => x.setAttribute('data-nom', id));
    t.id = rayon = id;
  }

  /* ---------- Ajout de photos ---------- */
  // La date de prise de vue, lue dans les premières données d'un JPEG.
  async function datePrise(fichier) {
    try {
      const v = new DataView(await fichier.slice(0, 262144).arrayBuffer());
      let o = 2;
      if (v.getUint16(0) !== 0xffd8) return '';
      while (v.getUint16(o) !== 0xffe1 || v.getUint32(o + 4) !== 0x45786966) {
        if (v.getUint8(o) !== 0xff) return '';
        o += 2 + v.getUint16(o + 2);
      }
      const t = o + 10, le = v.getUint16(t) === 0x4949;
      const chercher = (ifd, tag) => {
        for (let i = 0, n = v.getUint16(ifd, le); i < n; i++) {
          const e = ifd + 2 + i * 12;
          if (v.getUint16(e, le) === tag) return v.getUint32(e + 8, le);
        }
      };
      const sous = chercher(t + v.getUint32(t + 4, le), 0x8769);
      const ou = sous && chercher(t + sous, 0x9003);
      if (!ou) return '';
      let s = '';
      for (let i = 0; i < 10; i++) s += String.fromCharCode(v.getUint8(t + ou + i));
      const [a, m, j] = s.split(':').map(Number);
      if (!(a > 1900 && m >= 1 && m <= 12 && j >= 1)) return '';
      return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch { return ''; }
  }
  function reduire(img, cote, qualite) {
    const k = Math.min(1, cote / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok, non) => c.toBlob(b => b ? ok({ blob: b, l: c.width, h: c.height }) : non(new Error('image')), 'image/jpeg', qualite));
  }
  // Redessiner l'image retire aussi les données cachées, dont la position GPS.
  async function preparer(fichier) {
    const url = URL.createObjectURL(fichier);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const g = await reduire(img, GRANDE, .86), p = await reduire(img, PETITE, .8);
      return { grande: g.blob, petite: p.blob, l: g.l, h: g.h, date: await datePrise(fichier) };
    } finally { URL.revokeObjectURL(url); }
  }
  async function importer(fichiers) {
    fichiers = [...fichiers].filter(f => !f.name.startsWith('.'));
    if (!fichiers.length || occupe) return;
    const cible = themeActuel()?.id, refusees = [], ajoutees = [];
    let memoireOk = true, faites = 0;
    passe.push(copie());
    for (const [i, f] of fichiers.entries()) {
      occupe = `Préparation de la photo ${i + 1} sur ${fichiers.length}…`;
      barre();
      try {
        const im = await preparer(f);
        const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        V.images.set(id, avecAdresses({ grande: im.grande, petite: im.petite }));
        await garderPhoto(id, im).catch(() => { memoireOk = false; });
        V.data.photos[id] = { legende: '', lieu: '', date: im.date, l: im.l, h: im.h };
        const t = V.data.themes.find(t => t.id === cible);
        if (t) {
          ajouter(t, id);
          if (t.sous?.some(s => s.id === sousCible)) classer(t, id, sousCible);
        }
        faites++;
        ajoutees.push(id);
      } catch (e) { console.warn(f.name, e); refusees.push(f.name); }
    }
    if (faites) { occupe = 'Recherche de doublons…'; barre(); await analyser(); }
    occupe = '';
    if (faites) { if (!cible) rayon = 'aclasser'; sauver(); } else passe.pop();
    message = null;
    if (refusees.length) dire(`${pluriel(refusees.length, 'fichier')} impossible à lire : ${refusees.join(', ')}. Depuis Photos ou Aperçu sur le Mac, exporte en JPEG, puis ajoute à nouveau.`, 'erreur');
    else if (!memoireOk) dire('Photos ajoutées, mais ce navigateur ne peut pas garder le brouillon. Publie avant de fermer la page.', 'erreur');
    else {
      const n = ajoutees.filter(id => jumelles(id).length).length;
      dire(`${pluriel(faites, 'photo')} ajoutée${faites > 1 ? 's' : ''}. ` + (n
        ? `${n} ${n > 1 ? 'ont' : 'a'} une forte probabilité de doublon : c’est écrit sur la photo.`
        : 'Tu peux maintenant écrire les légendes.'), null, n ? bouton('Comparer côte à côte', () => comparer()) : null);
    }
  }

  /* ---------- Doublons ---------- */
  // Les signatures et les paires trouvées restent dans ce navigateur : seules les nouvelles photos sont comparées.
  const COMPAREES = `atelier-doublons-1-${depot}`;
  let comparees = null, formes = new Map(), analyse = Promise.resolve();
  const paire = (a, b) => [a, b].sort().join(' ');

  function lireComparees() {
    try { comparees = JSON.parse(localStorage.getItem(COMPAREES)); } catch {}
    comparees ??= { signatures: {}, paires: [] };
    const existe = id => V.data.photos[id];
    for (const id of Object.keys(comparees.signatures)) if (!existe(id)) delete comparees.signatures[id];
    comparees.paires = comparees.paires.filter(p => p.split(' ').every(existe));
  }
  const garderComparees = () => { try { localStorage.setItem(COMPAREES, JSON.stringify(comparees)); } catch {} };
  async function signer(id) {
    const img = new Image();
    img.src = adresse(id, true);
    await img.decode();
    return Doublons.signature(img);
  }
  // Compare les photos pas encore vues à toutes les autres, par petits bouts pour ne pas figer la page.
  function analyser() {
    return analyse = analyse.then(async () => {
      if (!comparees) lireComparees();
      const forme = id => formes.get(id) || formes.set(id, Doublons.preparer(comparees.signatures[id])).get(id);
      const nouvelles = Object.keys(V.data.photos).filter(id => !comparees.signatures[id]);
      let debut = performance.now();
      while (nouvelles.length) {
        const groupe = nouvelles.splice(0, 6);
        // Une photo illisible pour l'instant sera reprise à la prochaine analyse.
        const signatures = await Promise.all(groupe.map(id => signer(id).catch(() => null)));
        for (const [i, id] of groupe.entries()) {
          if (!signatures[i]) continue;
          const autres = Object.keys(comparees.signatures), trouvees = [];
          const celle = Doublons.preparer(signatures[i]);
          for (const autre of autres) {
            if (Doublons.note(celle, forme(autre)) >= Doublons.SEUIL) trouvees.push(paire(id, autre));
            if (performance.now() - debut > 30) { await pause(0); debut = performance.now(); }
          }
          comparees.signatures[id] = signatures[i];
          comparees.paires.push(...trouvees);
          formes.set(id, celle);
        }
        garderComparees();
      }
      if (rayon === 'doublons') dessiner(); else marquer();
    }).catch(e => console.warn('Doublons', e));
  }
  // Les photos du site qui ressemblent trop à celle-ci, sauf celles que l'on a choisi de garder.
  function jumelles(id) {
    return (comparees?.paires || []).filter(p => p.split(' ').includes(id) && !V.data.distinctes?.includes(p))
      .map(p => p.split(' ').find(x => x !== id)).filter(x => V.data.photos[x]);
  }
  // Garde ces photos malgré leurs ressemblances : elles ne seront plus signalées entre elles.
  function garderQuandMeme(ids) {
    const paires = new Set(ids.flatMap(id => jumelles(id).map(x => paire(id, x))));
    changer(() => {
      V.data.distinctes = [...(V.data.distinctes || []).filter(p => p.split(' ').every(x => V.data.photos[x])), ...paires];
    });
  }
  // Les photos signalées, réunies de proche en proche : si A ressemble à B et B à C, les trois vont ensemble.
  function groupesDoublons() {
    const vues = new Set(), ordre = Object.keys(V.data.photos), r = [];
    for (const id of ordre) {
      if (vues.has(id)) continue;
      const groupe = new Set([id]);
      for (const x of groupe) jumelles(x).forEach(y => groupe.add(y));
      groupe.forEach(x => vues.add(x));
      if (groupe.size > 1) r.push(ordre.filter(x => groupe.has(x)));
    }
    return r;
  }
  // Ouvre la page de comparaison, sur le groupe de cette photo si on en donne une.
  function comparer(id) {
    rayon = 'doublons';
    choisies.clear(); plusieurs = false; sousCible = ''; message = null;
    dessiner();
    const groupe = id && document.getElementById('compare-' + id)?.closest('section');
    if (groupe) groupe.scrollIntoView({ block: 'start', behavior: 'instant' }); else scrollTo(0, 0);
  }
  // Les groupes aux photos les plus récentes d'abord. Tant qu'on reste sur la page, chacun garde sa place.
  let places = new Map();
  function pageDoublons() {
    const ordre = Object.keys(V.data.photos);
    const recente = ids => ordre.indexOf(ids.at(-1)), place = ids => Math.min(...ids.map(id => places.get(id) ?? Infinity));
    const liste = groupesDoublons().map(ids => ({ ids, p: place(ids), r: recente(ids) }))
      .sort((a, b) => a.p === b.p ? b.r - a.r : a.p - b.p).map(g => g.ids);
    liste.forEach((ids, n) => ids.forEach(id => { if (!places.has(id)) places.set(id, n); }));
    return [
      h('h1', {}, 'Doublons possibles'),
      h('p.aide-doublons', {}, liste.length
        ? 'Les photos qui se ressemblent sont réunies ici pour les comparer. L’ordre des photos sur le site ne change pas.'
        : 'Aucune photo ne se ressemble trop.'),
      liste.map(ids => h('section.comparaison', {},
        h('div.tete', {}, h('h2', {}, `${ids.length} photos qui se ressemblent`), bouton('Les garder toutes', () => garderQuandMeme(ids))),
        h('div.cote-a-cote', {}, ids.map(id => {
          const p = V.data.photos[id], themes = themesDe(id);
          const role = [V.data.ouverture === id && 'Ouverture du site', themes.some(t => t.couverture === id) && 'Couverture'].filter(Boolean).join(' · ');
          return h('article', { id: 'compare-' + id },
            h('div.image', {}, agrandissable(h('img', { src: adresse(id, true), alt: p.legende || 'Photo sans légende', loading: 'lazy' }), id, 'Photos qui se ressemblent', () => ids), role ? h('span.marque', {}, role) : null),
            h('div.corps', {},
              h('p', {}, [p.legende, p.date, themes.map(t => t.nom || 'Sans nom').join(', ') || 'À classer'].filter(Boolean).join(' · ')),
              Math.max(p.l, p.h) < 800 ? h('p.rouge', {}, `Très petite image (${p.l} × ${p.h}), floue en grand`) : null,
              h('div.petits', {},
                bouton('Ne garder que celle-ci', () => supprimer(ids.filter(x => x !== id)), ''),
                ids.length > 2 ? bouton('Garder quand même', () => garderQuandMeme([id]), '') : null,
                bouton('Supprimer', () => supprimer([id]), 'rouge'))));
        })))),
    ].flat();
  }
  function allerA(id) {
    if (!visibles().includes(id)) {
      rayon = themesDe(id)[0]?.id || 'aclasser';
      choisies.clear(); plusieurs = false; sousCible = ''; message = null;
      dessiner();
    }
    const el = document.getElementById('fiche-' + id);
    el.scrollIntoView({ block: 'center' });
    el.classList.add('cible');
    setTimeout(() => el.classList.remove('cible'), 2500);
  }
  // Remplit les fiches sur place : redessiner la page pendant la frappe ferait perdre le curseur.
  function marquer() {
    const nombre = document.getElementById('nombre-doublons');
    if (nombre) nombre.textContent = listes.doublons().length;
    for (const el of document.querySelectorAll('.fiche')) {
      const id = el.dataset.id, ids = jumelles(id), MAX = 3;
      el.querySelector('.doublon').hidden = !ids.length;
      const zone = el.querySelector('.jumelles');
      zone.hidden = !ids.length;
      zone.replaceChildren(...(ids.length ? [
        h('span', {}, 'Ressemble à' + (ids.length > MAX ? ` ces photos et ${ids.length - MAX} de plus` : '')),
        h('div', {}, ids.slice(0, MAX).map(x => {
          const ou = themesDe(x)[0]?.nom || 'À classer';
          return h('button', { type: 'button', title: `Voir cette photo (${ou})`, 'aria-label': `Voir la photo ressemblante, ${ou}`, onclick: () => allerA(x) },
            h('img', { src: adresse(x, true), alt: '', loading: 'lazy', draggable: 'false' }));
        })),
        h('div.petits', {}, bouton('Comparer côte à côte', () => comparer(id), ''), bouton('Garder quand même', () => garderQuandMeme([id]), '')),
      ] : []));
    }
  }

  /* ---------- Publication sur GitHub ---------- */
  class Souci extends Error {}
  async function api(chemin, options = {}) {
    let rep;
    try {
      rep = await fetch(API + chemin, {
        ...options, cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + lireCle() },
      });
    } catch { throw new Souci('Pas de connexion à GitHub. Vérifie internet, puis réessaie.'); }
    if (rep.ok) return rep.json();
    const { message: m = '' } = await rep.json().catch(() => ({}));
    if (rep.status === 401) throw new Souci('La clé n’est plus valable. Clique sur « Changer la clé » et colle une nouvelle clé.');
    if (rep.status === 429 || /rate limit/i.test(m)) throw new Souci('GitHub demande une pause car beaucoup de photos ont été envoyées. Rien n’est perdu : reclique sur Publier dans une heure, l’envoi reprendra où il en était.');
    if (rep.status === 403 || rep.status === 404) throw new Souci('La clé ne donne pas accès au site. Elle doit autoriser l’écriture (« Contents : Read and write ») sur le bon dépôt.');
    throw new Souci(`GitHub a répondu : ${m || rep.status}`);
  }
  const envoyer = (chemin, corps, method = 'POST') => api(chemin, { method, body: JSON.stringify(corps) });
  const en64 = blob => new Promise((ok, non) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(',')[1]);
    r.onerror = () => non(r.error);
    r.readAsDataURL(blob);
  });
  const decoder = f => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, '')), c => c.charCodeAt(0))));
  async function lireEnLigne() {
    const f = await api('/contents/data/site.json?ref=main');
    return { sha: f.sha, data: decoder(f) };
  }
  const pause = ms => new Promise(ok => setTimeout(ok, ms));

  async function publier() {
    if (occupe) return;
    if (!enLigne) return dire('Tout est prêt pour la publication. Ici c’est un essai : une fois le site en ligne, ce bouton mettra tes changements sur internet.');
    message = null;
    occupe = 'Publication…';
    dessiner();
    try {
      const tete = await api('/git/ref/heads/main');
      const enligne = await lireEnLigne();
      let reuni = false;
      if (enligne.sha !== base) {
        // Le site a changé ailleurs depuis le début du brouillon : on réunit les deux versions.
        const depart = decoder(await api('/git/blobs/' + base));
        V.data = fusionner(depart, V.data, enligne.data);
        base = enligne.sha;
        passe = [];
        choisies.clear();
        if (!['site', 'toutes', 'aclasser', 'doublons'].includes(rayon) && !themeActuel()) rayon = 'toutes';
        reuni = true;
        sauver();
        dessiner();
      }
      const ici = JSON.parse(copie());
      const commit = await api('/git/commits/' + tete.object.sha);
      const arbre = [];
      const nouvelles = Object.keys(ici.photos).filter(id => V.images.has(id) && !enligne.data.photos[id]);
      for (const [i, id] of nouvelles.entries()) {
        occupe = `Envoi de la photo ${i + 1} sur ${nouvelles.length}…`;
        barre();
        const im = V.images.get(id);
        im.envoi ??= {};
        for (const [taille, fin] of [['grande', ''], ['petite', '-s']]) {
          if (!im.envoi[taille]) {
            im.envoi[taille] = (await envoyer('/git/blobs', { content: await en64(im[taille]), encoding: 'base64' })).sha;
            await garderPhoto(id, im).catch(() => {});
            await pause(800); // GitHub limite le nombre d'envois par minute
          }
          arbre.push({ path: `photos/${id}${fin}.jpg`, mode: '100644', type: 'blob', sha: im.envoi[taille] });
        }
      }
      for (const id of Object.keys(enligne.data.photos)) if (!ici.photos[id])
        for (const fin of ['', '-s']) arbre.push({ path: `photos/${id}${fin}.jpg`, mode: '100644', type: 'blob', sha: null });
      occupe = 'Dernière étape…';
      barre();
      const json = await envoyer('/git/blobs', { content: JSON.stringify(ici, null, 1), encoding: 'utf-8' });
      arbre.push({ path: 'data/site.json', mode: '100644', type: 'blob', sha: json.sha });
      const nouvelArbre = await envoyer('/git/trees', { base_tree: commit.tree.sha, tree: arbre });
      const nouveau = await envoyer('/git/commits', { message: 'Mise à jour des photos depuis l’atelier', tree: nouvelArbre.sha, parents: [tete.object.sha] });
      await envoyer('/git/refs/heads/main', { sha: nouveau.sha }, 'PATCH');
      base = json.sha;
      occupe = '';
      if (copie() === JSON.stringify(ici)) { await oublier(); modifie = false; } else sauver();
      passe = [];
      dire('C’est publié. Le site se met à jour en ligne d’ici une à deux minutes.' + (reuni ? ' Le site avait aussi été modifié ailleurs : les deux versions ont été réunies.' : ''));
    } catch (e) {
      console.error(e);
      occupe = '';
      dire(e instanceof Souci ? e.message : 'La publication n’a pas abouti. Ton travail est gardé ici, réessaie dans un instant.', 'erreur');
    }
  }
  async function repartir() {
    try {
      if (enLigne) { const l = await lireEnLigne(); V.data = l.data; base = l.sha; }
      else V.data = await (await fetch('data/site.json')).json();
    } catch (e) { return dire(e instanceof Souci ? e.message : 'La version de départ n’a pas pu être chargée.', 'erreur'); }
    await oublier();
    V.images.clear();
    analyser();
    passe = []; choisies.clear(); modifie = false; rayon = 'site'; message = null;
    dessiner();
  }

  /* ---------- Affichage ---------- */
  function dire(texte, genre, action) {
    message = { texte, genre, action };
    dessiner();
  }
  const bouton = (texte, onclick, classe = 'bouton', props = {}) => h('button' + (classe ? '.' + classe : ''), { type: 'button', onclick, ...props }, texte);

  // Champ relié à une donnée : la frappe est gardée tout de suite, « Annuler » revient à l'état d'avant.
  function champ(etiquette, objet, cle, props = {}, apres) {
    const { multi, ...reste } = props;
    let avant;
    return h('label', {}, etiquette, h(multi ? 'textarea' : 'input', {
      value: objet[cle] || '', rows: multi, ...reste,
      onfocus: () => { avant = copie(); },
      oninput: e => {
        objet[cle] = e.target.value;
        if (cle === 'nom') document.querySelectorAll(`[data-nom="${objet.id}"]`).forEach(x => { x.textContent = objet.nom || 'Sans nom'; });
        sauver();
      },
      onchange: () => { if (avant && avant !== copie()) { passe.push(avant); avant = copie(); } apres?.(); barre(); },
    }));
  }

  // La barre est mise à jour sur place : la recréer pendant un clic ferait perdre ce clic.
  function creerBarre() {
    return h('div.outils', {},
      h('strong', {}, 'Atelier'),
      h('span.etat', { id: 'etat', role: 'status' }),
      bouton('Annuler', annuler, 'bouton', { id: 'annuler' }),
      h('a.bouton', { href: '#accueil' }, 'Voir le site'),
      bouton('Publier', publier, 'bouton.plein', { id: 'publier' }));
  }
  function barre() {
    const etat = document.getElementById('etat');
    if (!etat) return;
    etat.textContent = occupe || (enLigne ? (modifie ? 'Changements pas encore publiés' : 'Tout est publié') : 'Mode essai, rien n’est mis en ligne');
    document.getElementById('annuler').disabled = !passe.length || !!occupe;
    document.getElementById('publier').disabled = !!occupe || (enLigne && !modifie);
  }

  function rayons() {
    const item = (id, nom, n, t) => h('button', {
      type: 'button', 'aria-current': rayon === id ? 'true' : null,
      onclick: () => { rayon = t ? t.id : id; choisies.clear(); plusieurs = false; sousCible = ''; message = null; dessiner(); scrollTo(0, 0); },
    }, h('span', { 'data-nom': t?.id }, nom), n == null ? null : h('small', { id: id === 'doublons' ? 'nombre-doublons' : null }, String(n)));
    return h('nav.rayons', { 'aria-label': 'Rayons' },
      item('site', 'Titre et textes'),
      item('toutes', 'Toutes les photos', listes.toutes().length),
      item('aclasser', 'À classer', listes.aclasser().length),
      item('doublons', 'Doublons possibles', listes.doublons().length),
      V.data.themes.map(t => item(t.id, t.nom || 'Sans nom', t.photos.length, t)),
      h('button.nouveau', { type: 'button', onclick: nouveauTheme }, 'Créer un thème'));
  }

  // Rend une image cliquable : elle s'ouvre en plein écran, puis on fait défiler les photos de `ids()`.
  function agrandissable(img, id, nom, ids) {
    const ouvrir = () => V.agrandir(nom, ids(), id, vue => {
      // Après avoir fait défiler, la page montre la dernière photo vue.
      if (vue !== id) (document.getElementById('fiche-' + vue) || document.getElementById('compare-' + vue))?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    img.classList.add('agrandissable');
    img.title = 'Voir en plein écran';
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.addEventListener('click', ouvrir);
    img.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(); } });
    return img;
  }
  function fiche(id, i, ids) {
    const p = V.data.photos[id], t = themeActuel();
    const el = h('article.fiche', { id: `fiche-${id}`, 'data-id': id },
      h('div.image', {},
        agrandissable(h('img', { src: adresse(id, true), alt: p.legende || 'Photo sans légende', loading: 'lazy', draggable: t ? 'true' : 'false' }), id,
          t ? t.nom || 'Sans nom' : rayon === 'aclasser' ? 'À classer' : 'Toutes les photos', () => t ? groupes(t, visibles()).flatMap(g => g.ids) : visibles()),
        plusieurs ? h('label.coche', {}, h('input', { type: 'checkbox', 'aria-label': 'Choisir cette photo', checked: choisies.has(id), onchange: e => { e.target.checked ? choisies.add(id) : choisies.delete(id); lot(); } })) : null,
        V.data.ouverture === id || (t && t.couverture === id) ? h('span.marque', {}, [V.data.ouverture === id && 'Ouverture du site', t && t.couverture === id && 'Couverture'].filter(Boolean).join(' · ')) : null,
        h('p.doublon', { hidden: true }, 'Forte probabilité de doublon')),
      h('div.corps', {},
        h('div.groupe.jumelles', { hidden: true }),
        champ('Légende', p, 'legende', { id: `legende-${id}` }),
        h('div.duo', {}, champ('Lieu', p, 'lieu', { id: `lieu-${id}` }), champ('Date', p, 'date', { id: `date-${id}` })),
        t?.sous?.length ? h('div.groupe', {}, 'Sous-catégorie', h('div.puces', {}, [null, ...t.sous].map(s =>
          h('button', { type: 'button', 'aria-pressed': String(sousDe(t, id) === s), 'data-nom': s?.id, onclick: () => sousDe(t, id) !== s && changer(() => classer(t, id, s?.id)) }, s ? s.nom || 'Sans nom' : 'Aucune')))) : null,
        h('div.groupe', {}, 'Taille sur le site', h('div.puces', {}, Object.entries(TAILLES).map(([cle, nom]) =>
          h('button', { type: 'button', 'aria-pressed': String(tailleDe(p) === cle), onclick: () => tailleDe(p) !== cle && changer(() => { p.taille = cle; }) }, nom)))),
        h('div.petits', {},
          t ? bouton('Avant', () => changer(() => deplacer(t.photos, t.photos.indexOf(id), t.photos.indexOf(ids[i - 1]))), '', { disabled: i === 0 }) : null,
          t ? bouton('Après', () => changer(() => deplacer(t.photos, t.photos.indexOf(id), t.photos.indexOf(ids[i + 1]))), '', { disabled: i === ids.length - 1 }) : null,
          t && t.couverture !== id ? bouton('Mettre en couverture', () => changer(() => { t.couverture = id; }), '') : null,
          // En hauteur, la photo serait trop coupée par le grand format large de l'accueil.
          V.data.ouverture !== id && ratio(p) > 1.2 && themesDe(id).length ? bouton('Mettre en ouverture du site', () => changer(() => { V.data.ouverture = id; }), '') : null,
          bouton('Supprimer', () => supprimer([id]), 'rouge'))));
    if (t) {
      el.querySelector('img').addEventListener('dragstart', e => { e.dataTransfer.setData('application/x-photo', id); e.dataTransfer.effectAllowed = 'move'; });
      const interne = e => e.dataTransfer.types.includes('application/x-photo');
      el.addEventListener('dragover', e => { if (interne(e)) { e.preventDefault(); el.classList.add('cible'); } });
      el.addEventListener('dragleave', () => el.classList.remove('cible'));
      el.addEventListener('drop', e => {
        if (!interne(e)) return;
        e.preventDefault();
        el.classList.remove('cible');
        const glissee = e.dataTransfer.getData('application/x-photo'), de = t.photos.indexOf(glissee), vers = t.photos.indexOf(id);
        if (de >= 0 && de !== vers) changer(() => { classer(t, glissee, sousDe(t, id)?.id); deplacer(t.photos, de, vers); });
      });
    }
    return el;
  }

  function lot() {
    const zone = document.getElementById('lot');
    if (!zone) return;
    const finir = () => { choisies.clear(); plusieurs = false; dessiner(); };
    if (!plusieurs) return zone.replaceChildren(visibles().length ? h('div.barre-lot', {}, bouton('Choisir plusieurs photos', () => { plusieurs = true; dessiner(); })) : '');
    if (!choisies.size) return zone.replaceChildren(h('div.lot', {}, h('strong', {}, 'Coche les photos à modifier ensemble'), bouton('Terminer', finir)));
    const ids = [...choisies], t = themeActuel();
    zone.replaceChildren(h('div.lot', {},
      h('strong', {}, `${pluriel(ids.length, 'photo')} choisie${ids.length > 1 ? 's' : ''}`),
      V.data.themes.length ? h('select', { id: 'ranger', 'aria-label': 'Ranger dans un thème', onchange: e => {
        const vers = V.data.themes.find(x => x.id === e.target.value);
        // Les photos restent cochées : pour les déplacer, il suffit ensuite de les retirer de ce thème.
        changer(() => { ids.forEach(id => ajouter(vers, id)); choisies = new Set(visibles().filter(id => choisies.has(id))); });
      } }, h('option', { value: '' }, 'Ranger dans…'), V.data.themes.map(x => h('option', { value: x.id }, x.nom))) : null,
      t?.sous?.length ? h('select', { id: 'vers-sous', 'aria-label': 'Mettre dans une sous-catégorie', onchange: e => {
        const vers = e.target.value === 'aucune' ? '' : e.target.value;
        changer(() => { ids.forEach(id => classer(t, id, vers)); choisies.clear(); });
      } }, h('option', { value: '' }, 'Sous-catégorie…'), t.sous.map(s => h('option', { value: s.id, 'data-nom': s.id }, s.nom || 'Sans nom')), h('option', { value: 'aucune' }, 'Aucune')) : null,
      h('select', { id: 'tailles', 'aria-label': 'Changer la taille', onchange: e => {
        changer(() => { ids.forEach(id => { V.data.photos[id].taille = e.target.value; }); choisies.clear(); });
      } }, h('option', { value: '' }, 'Taille…'), Object.entries(TAILLES).map(([cle, nom]) => h('option', { value: cle }, nom))),
      t ? bouton('Retirer de ce thème', () => changer(() => { ids.forEach(id => retirer(t, id)); choisies.clear(); })) : null,
      bouton('Supprimer', () => supprimer(ids), 'bouton.rouge'),
      bouton('Terminer', finir)));
  }

  function zoneDepot(t) {
    const entree = h('input', { type: 'file', id: 'fichiers', accept: 'image/*,.heic,.heif', multiple: true, onchange: e => importer(e.target.files) });
    const zone = h('div.depot', {},
      h('strong', {}, t ? 'Glisse des photos ici pour les ajouter à ce thème' : 'Glisse des photos ici'),
      bouton('Choisir des photos sur l’ordinateur', () => entree.click(), 'bouton.plein'), entree,
      t?.sous?.length ? h('label.choix-sous', {}, 'Les mettre dans', h('select', { id: 'sous-cible', onchange: e => { sousCible = e.target.value; } },
        h('option', { value: '' }, 'Aucune sous-catégorie'), t.sous.map(s => h('option', { value: s.id, 'data-nom': s.id, selected: s.id === sousCible }, s.nom || 'Sans nom')))) : null,
      h('p', {}, 'Elles sont allégées toutes seules et la position GPS est retirée. Les originaux ne bougent pas du Mac.'));
    zone.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); zone.classList.add('dessus'); } });
    zone.addEventListener('dragleave', () => zone.classList.remove('dessus'));
    zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('dessus'); importer(e.dataTransfer.files); });
    return zone;
  }

  function reglagesSous(t) {
    const liste = t.sous || [];
    return h('div.groupe', {}, 'Sous-catégories (facultatif)', h('div.liste-sous', {},
      liste.map((s, i) => h('div.sous', {},
        champ('Nom', s, 'nom', { id: 'nom-' + s.id, maxlength: 60 }),
        champ('Petit texte (facultatif)', s, 'texte', { id: 'texte-' + s.id }),
        h('div.petits', {},
          bouton('Monter', () => changer(() => deplacer(liste, i, i - 1)), '', { disabled: i === 0 }),
          bouton('Descendre', () => changer(() => deplacer(liste, i, i + 1)), '', { disabled: i === liste.length - 1 }),
          bouton('Supprimer', () => supprimerSous(t, s), 'rouge'))))),
      h('div.actions', {}, bouton('Créer une sous-catégorie', () => nouvelleSous(t))));
  }

  function reglagesTheme(t) {
    const i = V.data.themes.indexOf(t);
    return h('div.champs', {},
      champ('Nom du thème', t, 'nom', { id: 'nom-theme', class: 'gros', maxlength: 60 }, () => { nommerAdresse(t); sauver(); }),
      champ('Petit texte de présentation (facultatif)', t, 'texte', { id: 'texte-theme', multi: 2 }),
      reglagesSous(t),
      h('div.actions', {},
        bouton('Monter dans la liste', () => changer(() => deplacer(V.data.themes, i, i - 1)), 'bouton', { disabled: i === 0 }),
        bouton('Descendre', () => changer(() => deplacer(V.data.themes, i, i + 1)), 'bouton', { disabled: i === V.data.themes.length - 1 }),
        bouton('Supprimer le thème', () => {
          changer(() => { V.data.themes.splice(i, 1); rayon = 'toutes'; });
          dire(`Le thème « ${t.nom} » est supprimé. Ses photos sont toujours là.`);
        }, 'bouton.rouge')));
  }

  function reglagesSite() {
    return [
      h('h1', {}, 'Titre et textes'),
      h('div.champs', { style: { 'margin-top': '18px' } },
        champ('Titre du site', V.data, 'titre', { id: 'titre-site', class: 'gros', maxlength: 80 }),
        champ('Phrase d’accueil', V.data, 'sousTitre', { id: 'sous-titre', multi: 2 }),
        champ('Texte en bas de page (contact, droits…)', V.data, 'apropos', { id: 'apropos', multi: 3 }),
        h('div.actions', {},
          modifie ? bouton(enLigne ? 'Abandonner mes changements' : 'Remettre les exemples', repartir, 'bouton.rouge') : null,
          enLigne ? bouton('Changer la clé', () => { ecrireCle(null); pret = false; V.atelier(app); }) : null)),
    ];
  }

  function dessiner() {
    if (location.hash !== '#atelier') return;
    const t = themeActuel(), ids = visibles(), haut = scrollY;
    if (rayon !== 'doublons') places.clear();
    const glissement = document.querySelector('.rayons')?.scrollLeft || 0;
    app.className = 'atelier';
    app.replaceChildren(
      creerBarre(),
      h('div.plan', {}, rayons(), h('main.etabli', {},
        message ? h('div.message' + (message.genre ? '.erreur' : ''), { role: 'status' }, h('p', {}, message.texte), message.action ? h('div.actions', {}, message.action) : null) : null,
        ...(rayon === 'site' ? reglagesSite() : rayon === 'doublons' ? pageDoublons() : [
          t ? reglagesTheme(t) : h('h1', { style: { 'margin-bottom': '18px' } }, rayon === 'aclasser' ? 'À classer' : 'Toutes les photos'),
          zoneDepot(t),
          h('div', { id: 'lot' }),
          ...[ids.length && t?.sous?.length ? groupes(t, ids).filter(g => g.sous || g.ids.length).map(g => h('section', {},
            h('h2', {}, h('span', { 'data-nom': g.sous?.id }, g.sous ? g.sous.nom || 'Sans nom' : 'Sans sous-catégorie'), h('small', {}, pluriel(g.ids.length, 'photo'))),
            g.ids.length ? h('div.fiches', {}, g.ids.map(fiche)) : h('p.vide', { style: { padding: 0 } }, 'Pas encore de photo. Elle apparaîtra sur le site dès la première.')))
          : ids.length ? h('div.fiches', {}, ids.map(fiche))
            : h('p.vide', {}, rayon === 'aclasser' ? 'Toutes les photos sont rangées dans un thème.' : 'Pas encore de photo ici. Un thème vide n’apparaît pas sur le site.')].flat(),
        ]))));
    document.querySelector('.rayons').scrollLeft = glissement;
    barre();
    lot();
    marquer();
    scrollTo({ top: haut, behavior: 'instant' });
  }

  function demanderCle() {
    const lien = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
      name: 'Atelier photo', target_name: proprietaire, contents: 'write', expires_in: 'none',
    });
    const erreur = h('p.rouge', { role: 'alert' });
    const saisie = h('input', { id: 'cle', type: 'password', autocomplete: 'off', required: true });
    app.className = 'atelier';
    app.replaceChildren(h('form.cle', { onsubmit: async e => {
      e.preventDefault();
      ecrireCle(saisie.value.trim());
      erreur.textContent = '';
      try { await lireEnLigne(); V.atelier(app); }
      catch (x) { ecrireCle(null); erreur.textContent = x instanceof Souci ? x.message : 'Cette clé n’a pas fonctionné.'; }
    } },
      h('h1', {}, 'Ouvrir l’atelier'),
      h('p', {}, 'Une clé prouve à GitHub que tu as le droit de modifier le site. Elle se colle une seule fois, puis ce navigateur s’en souvient.'),
      h('ol', {},
        h('li', {}, 'Ouvre ', h('a', { href: lien, target: '_blank', rel: 'noopener' }, 'la page de création de clé'), '.'),
        h('li', {}, `Dans « Repository access », choisis « Only select repositories », puis « ${depot} ».`),
        h('li', {}, 'Vérifie que « Contents » est sur « Read and write », puis crée la clé et copie-la.')),
      h('label', {}, 'Clé', saisie), erreur,
      h('div.actions', {}, h('button.bouton.plein', { type: 'submit' }, 'Entrer'), h('a.bouton', { href: '#accueil' }, 'Retour au site')),
      h('p', {}, 'Ne partage jamais cette clé et ne la colle que sur ton propre ordinateur.')));
  }

  V.atelier = async racine => {
    app = racine;
    document.title = 'Atelier · ' + V.data.titre;
    document.body.style.setProperty('--fond', '#f4f2ef');
    if (enLigne && !lireCle()) return demanderCle();
    if (!pret) {
      app.className = 'atelier';
      app.replaceChildren(h('p.attente', {}, 'Ouverture de l’atelier…'));
      const brouillon = await reprendre();
      if (enLigne && !brouillon) {
        try { const l = await lireEnLigne(); V.data = l.data; base = l.sha; }
        catch (e) { return app.replaceChildren(h('div.cle', {}, h('p', {}, e instanceof Souci ? e.message : 'L’atelier n’a pas pu s’ouvrir.'),
          h('div.actions', {}, bouton('Réessayer', () => V.atelier(app)), bouton('Changer la clé', () => { ecrireCle(null); demanderCle(); })))); }
      }
      pret = true;
      V.apercu = true;
      analyser();
    }
    dessiner();
  };

  addEventListener('beforeunload', e => { if (occupe) e.preventDefault(); });
  // Une photo lâchée à côté de la zone prévue ne doit pas remplacer la page.
  for (const n of ['dragover', 'drop']) addEventListener(n, e => { if (location.hash === '#atelier' && e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
}
