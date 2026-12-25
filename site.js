// Le site public : accueil, pages de thème, photo en plein écran.
{
  const app = document.getElementById('app');
  const boite = document.getElementById('visionneuse');

  const COTE_PETITE = 900; // grand côté des petites photos, fixé par l'atelier
  const texteAlt = p => [p.legende, p.lieu].filter(Boolean).join(', ') || 'Photo';
  const lieuDate = p => [p.lieu, p.date].filter(Boolean).join(', ');
  const photosDe = t => t.photos.filter(id => V.data.photos[id]);

  function legende(p) {
    if (!p.legende && !lieuDate(p)) return null;
    return h('figcaption.legende', {}, p.legende || null, lieuDate(p) ? h('span', {}, lieuDate(p)) : null);
  }

  const couvertureDe = t => photosDe(t).includes(t.couverture) ? t.couverture : photosDe(t)[0];

  // « Toutes les photos » : une page qui se comporte comme un thème. Chaque thème y est réparti du début à la fin.
  const TOUTES = 'toutes-les-photos';
  function toutes(themes) {
    const rang = new Map();
    for (const t of themes) photosDe(t).forEach((id, i, l) => { if (!rang.has(id)) rang.set(id, (i + .5) / l.length); });
    return { id: TOUTES, nom: 'Toutes les photos', texte: 'Tous les thèmes mélangés, pour flâner.', tout: true, photos: [...rang.keys()].sort((a, b) => rang.get(a) - rang.get(b)) };
  }

  // Toutes les photos du thème, dans l'ordre où la page les montre.
  const ordreDe = t => groupes(t, photosDe(t)).flatMap(g => g.ids);

  // `large` : largeur d'affichage prévue ; le navigateur prend le fichier juste assez grand.
  function image(id, large, props) {
    const p = V.data.photos[id], petite = Math.round(p.l * Math.min(1, COTE_PETITE / Math.max(p.l, p.h)));
    return h('img', { sizes: large, srcset: `${adresse(id, true)} ${petite}w, ${adresse(id)} ${p.l}w`, src: adresse(id, true), decoding: 'async', ...props });
  }
  // `lot` : les seules photos à faire défiler en plein écran, à la place de tout le thème.
  function vignette(id, theme, large, immediate, lot) {
    const p = V.data.photos[id];
    const b = h('button.photo', { type: 'button', 'data-id': id, style: { '--r': ratio(p) }, onclick: () => b.agrandir(b.querySelector('img')) },
      image(id, large, { alt: texteAlt(p), loading: immediate ? null : 'lazy' }));
    b.agrandir = (source, tournee) => ouvrir(theme, id, lot, null, source, tournee);
    return b;
  }

  // Le compte Instagram : icône près du titre, nom écrit en bas de page.
  const INSTAGRAM = 'verophoto22';
  const versInstagram = (type, ...contenu) => h(type, {
    href: `https://www.instagram.com/${INSTAGRAM}/`, target: '_blank', rel: 'noopener',
    ...(contenu.length ? {} : { 'aria-label': `Instagram, @${INSTAGRAM}`, title: `Instagram, @${INSTAGRAM}` }),
  }, icone('M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zM16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0zM17.2 6.8h.01'), contenu);

  function menu(themes, actuel) {
    return h('nav.menu', { 'aria-label': 'Thèmes' },
      h('a.nom', { href: '#accueil' }, V.data.titre),
      versInstagram('a.insta'),
      // Sur téléphone, les thèmes sont rangés derrière ce bouton.
      h('button.ouvre-menu', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'liens', onclick: () => deplier() }, 'Menu'),
      h('div.liens', { id: 'liens' },
        h('a.vers-accueil', { href: '#accueil', 'aria-current': actuel ? null : 'page' }, 'Accueil'),
        themes.map(t => h('a', { href: '#' + t.id, 'aria-current': t === actuel ? 'page' : null }, t.nom, h('small', {}, pluriel(photosDe(t).length, 'photo')))),
        themes.length > 1 ? h('a.tout', { href: '#' + TOUTES, 'aria-current': actuel?.tout ? 'page' : null }, 'Tout voir', h('small', {}, pluriel(toutes(themes).photos.length, 'photo'))) : null),
      // Pour ceux qui gèrent le site : visible seulement là où la clé est enregistrée.
      V.gere() && !V.apercu ? h('a.vers-atelier', { href: '#atelier' }, 'Atelier') : null,
      actuel ? h('span.progres', { 'aria-hidden': 'true' }) : null);
  }

  function deplier(ouvert = !app.querySelector('.menu.deplie')) {
    const nav = app.querySelector('.menu'), b = nav?.querySelector('.ouvre-menu');
    if (!b) return;
    nav.classList.toggle('deplie', ouvert);
    b.setAttribute('aria-expanded', String(ouvert));
    b.textContent = ouvert ? 'Fermer' : 'Menu';
  }
  addEventListener('click', e => {
    if (!e.target.closest('.menu')) return deplier(false);
    const lien = e.target.closest('a[href^="#"]');
    if (!lien) return;
    // Le titre du site ramène toujours en haut de l'accueil ; un lien vers la page ouverte, en haut de cette page.
    if (lien.matches('.nom')) oublier('accueil');
    if (lien.hash.slice(1) === (page === 'accueil' ? 'accueil' : location.hash.slice(1))) {
      e.preventDefault();
      deplier(false);
      scrollTo({ top: 0 });
    }
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !app.querySelector('.menu.deplie')) return;
    deplier(false);
    app.querySelector('.ouvre-menu').focus();
  });

  // Apparaît après un écran de défilement.
  function hautDePage() {
    const b = h('button.rond.haut', { type: 'button', 'aria-label': 'Haut de page', title: 'Haut de page', onclick: () => { scrollTo({ top: 0 }); app.querySelector('.menu .nom')?.focus({ preventScroll: true }); } }, icone('M4 15l8-8 8 8'));
    b.hidden = true;
    return b;
  }
  // Sur l'accueil, le menu est posé sur la photo d'ouverture ; il reprend son fond clair une fois la photo passée.
  function poserMenu() {
    const nav = app.querySelector('.menu'), photo = nav && app.querySelector('.titree');
    if (!photo) return;
    nav.style.marginBottom = -nav.offsetHeight + 'px';
    nav.classList.toggle('sur-photo', photo.getBoundingClientRect().bottom > nav.getBoundingClientRect().bottom + 80);
  }
  // Les filtres d'un thème restent sous le menu : l'en-tête remonte jusqu'à ce qu'il ne reste que leur ligne.
  function poserFiltres() {
    const entete = app.querySelector('.reste'), nav = app.querySelector('.menu');
    if (!entete) return;
    const visible = nav.offsetHeight + (parseFloat(getComputedStyle(nav).top) || 0);
    entete.style.top = visible + 7 - entete.querySelector('.filtres').offsetTop + 'px';
  }
  addEventListener('resize', () => { poserMenu(); poserFiltres(); });
  // Une fois l'en-tête remonté, le titre du thème serait coupé par le menu : il s'efface.
  addEventListener('scroll', () => {
    const entete = app.querySelector('.reste');
    if (entete) entete.classList.toggle('collee', entete.getBoundingClientRect().top <= parseFloat(entete.style.top) + 1);
  }, { passive: true });
  document.fonts?.ready.then(() => { poserMenu(); poserFiltres(); });
  addEventListener('scroll', () => {
    poserMenu();
    const b = app.querySelector('.haut');
    if (b) b.hidden = scrollY < innerHeight;
    // Le filet sous le menu : plein quand la dernière photo du thème est à l'écran.
    const filet = app.querySelector('.progres'), theme = filet && app.querySelector('.theme');
    if (theme) filet.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / Math.max(1, theme.offsetTop + theme.offsetHeight - innerHeight)))})`;
  }, { passive: true });

  // Le menu de partage du téléphone (WhatsApp, Messages, e-mail) ; sur ordinateur, le lien est copié.
  function partager() {
    const adresseSite = location.origin + location.pathname;
    const mot = h('span', { role: 'status' }, 'Partager ce site');
    const dire = texte => { mot.textContent = texte; setTimeout(() => { mot.textContent = 'Partager ce site'; }, 3000); };
    return h('button.partager', { type: 'button', onclick: async () => {
      const tactile = matchMedia('(pointer: coarse)').matches;
      try {
        if (tactile && navigator.share) await navigator.share({ title: V.data.titre, url: adresseSite });
        else { await navigator.clipboard.writeText(adresseSite); dire('Lien copié'); }
      } catch (e) { if (e.name !== 'AbortError') dire(adresseSite); } // partage annulé : rien à dire
    } }, icone('M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v8h14v-8'), mot);
  }
  function pied(themes, actuel) {
    return h('footer.pied', {},
      themes.length > 1 ? h('nav.plan-site', { 'aria-label': 'Tous les thèmes' },
        [...themes, { id: TOUTES, nom: 'Toutes les photos', tout: true }].filter(t => t.id !== actuel?.id).map(t => h(t.tout ? 'a.tout' : 'a', { href: '#' + t.id }, t.nom))) : null,
      h('p', {}, V.data.apropos || ''),
      versInstagram('a.suivre', h('span', {}, 'Suivre sur Instagram ', h('b', {}, '@' + INSTAGRAM))),
      partager());
  }

  // Quelques photos tirées au sort, les mêmes pendant toute la visite. `sauf` : celles que la page montre déjà.
  let hasard = [];
  function auHasard(themes, sauf) {
    const libres = themes.flatMap(photosDe).filter(id => !sauf.includes(id));
    if (libres.length < 4) return null;
    // Quatre photos entières : une rangée sur ordinateur, deux rangées de deux sur téléphone.
    // On retire au sort jusqu'à ce que leurs formes donnent une bonne hauteur, la même pour les deux paires.
    const forme = id => ratio(V.data.photos[id]), somme = ids => ids.reduce((n, id) => n + forme(id), 0);
    if (hasard.length !== 4 || !hasard.every(id => libres.includes(id))) {
      for (let essai = 0; essai < 500; essai++) {
        const tirees = new Set();
        while (tirees.size < 4) tirees.add(libres[Math.floor(Math.random() * libres.length)]);
        const [w, x, y, z] = [...tirees].sort((p, q) => forme(p) - forme(q));
        hasard = [w, z, y, x];
        const total = somme(hasard), ecart = Math.abs(somme([w, z]) - somme([x, y]));
        if (total > 5 && total < 6.6 && ecart < .12) break;
      }
    }
    const lot = [...hasard];
    const rangee = ids => h('div.rangee', {}, ids.map(id => {
      const v = vignette(id, { nom: 'Au hasard' }, '(max-width: 800px) 60vw, 30vw', false, lot);
      v.style.flexGrow = forme(id);
      return v;
    }));
    return h('section.bande.hasard', {}, h('h2', {}, 'Quelques photos au hasard'),
      h('div.tirage', {}, rangee(lot.slice(0, 2)), rangee(lot.slice(2))));
  }

  function carte(t, photo, large) {
    return h('a.carte', { href: '#' + t.id },
      h('div.fenetre', {}, image(photo, large, { alt: '', loading: 'lazy' })),
      h('div.etiquette', {}, h('h2', {}, t.nom), icone('M4 12h15M12 5l7 7-7 7'), h('span', {}, pluriel(photosDe(t).length, 'photo'))));
  }

  function accueil(themes) {
    // La photo d'ouverture choisie dans l'atelier ; à défaut, la couverture du premier thème.
    const choisi = themes.find(t => photosDe(t).includes(V.data.ouverture)), source = choisi || themes[0];
    const une = choisi ? V.data.ouverture : source && couvertureDe(source);
    // La photo d'ouverture n'est pas répétée sur la carte de son thème.
    const photoDe = t => [couvertureDe(t), ...photosDe(t)].find(id => id !== une) || une;
    const cartes = h('main.bande.cartes', {}, themes.map((t, i) =>
      carte(t, photoDe(t), i === themes.length - 1 && i % 2 === 0 ? '92vw' : '(max-width: 800px) 92vw, 46vw')));
    const descendre = () => cartes.scrollIntoView({ block: 'start' });
    return [
      menu(themes),
      h(une ? 'header.ouverture.titree' : 'header.ouverture', {},
        une ? vignette(une, source, '100vw', true, [une]) : h('p.bande.vide', {}, 'Les premières photos arrivent bientôt.'),
        h('div.enseigne', {}, h('h1', {}, V.data.titre), versInstagram('a.insta'), V.data.sousTitre ? h('p', {}, V.data.sousTitre) : null,
          une ? h('button.decouvrir', { type: 'button', 'aria-label': 'Découvrir les thèmes', onclick: descendre }, h('span', {}, 'Découvrir'), icone('M12 4v15M5 12l7 7 7-7')) : null)),
      cartes,
      auHasard(themes, [une, ...themes.map(photoDe)]),
      pied(themes),
    ].filter(Boolean);
  }

  // Répartit les photos en rangées pleines : dans une rangée, même hauteur, d'un bord à l'autre.
  // La taille choisie dans l'atelier donne la hauteur souhaitée ; on garde le découpage qui s'en approche le plus.
  const POIDS = { petite: .7, moyenne: 1, grande: 1.75 };
  // `petites` : la vue d'ensemble, toutes les photos à cette même hauteur.
  function ranger(ids, large, petites) {
    const etroit = large < 600, trou = etroit ? 6 : petites ? 10 : 16;
    const base = petites || (etroit ? 210 : 350), parRangee = petites ? 16 : 6;
    const cout = [0], coupe = [0];
    for (let fin = 1; fin <= ids.length; fin++) {
      cout[fin] = Infinity;
      for (let debut = fin - 1; debut >= 0 && fin - debut <= parRangee; debut--) {
        const lot = ids.slice(debut, fin).map(id => V.data.photos[id]);
        const haut = (large - trou * (lot.length - 1)) / lot.reduce((n, p) => n + ratio(p), 0);
        const voulu = petites ? base : base * Math.max(...lot.map(p => POIDS[tailleDe(p)]));
        const c = cout[debut] + Math.log(haut / voulu) ** 2 + (haut > innerHeight * .95 ? 2 : 0);
        if (c < cout[fin]) { cout[fin] = c; coupe[fin] = debut; }
      }
    }
    const rangees = [];
    for (let fin = ids.length; fin > 0; fin = coupe[fin]) rangees.unshift(ids.slice(coupe[fin], fin));
    return rangees;
  }
  // Une photo en respiration : seule sur sa rangée, toutes les 6 à 10 photos, la plus panoramique du moment.
  // Une photo réglée sur « Grande » joue déjà ce rôle. Sur téléphone, les photos sont déjà presque toutes seules.
  function respirer(ids, large) {
    if (large < 600) return ranger(ids, large);
    const rangees = [];
    let debut = 0;
    while (ids.length - debut >= 10) {
      const lot = ids.slice(debut), choix = lot.slice(6, 10)
        .filter(id => ratio(V.data.photos[id]) >= 1.45 && tailleDe(V.data.photos[id]) !== 'petite');
      if (lot.slice(0, 10).some(id => tailleDe(V.data.photos[id]) === 'grande') || !choix.length) {
        rangees.push(...ranger(lot.slice(0, 8), large));
        debut += 8;
        continue;
      }
      const seule = choix.reduce((a, b) => ratio(V.data.photos[b]) > ratio(V.data.photos[a]) ? b : a);
      const n = lot.indexOf(seule);
      rangees.push(...ranger(lot.slice(0, n), large), [seule]);
      debut += n + 1;
    }
    if (debut < ids.length) rangees.push(...ranger(ids.slice(debut), large));
    return rangees;
  }
  let replacer = null; // refait les rangées quand la largeur de la page change
  function largeurMur() {
    const page = document.documentElement.clientWidth;
    return page < 600 ? page : Math.min(1400, page - 2 * Math.max(page * .04, 16));
  }

  // Le bouton qui montre toutes les sous-catégories, à ne pas confondre avec « Tout voir » du menu.
  const TOUT = { Paris: 'Tout Paris', Bretagne: 'Toute la Bretagne', 'Le Havre': 'Tout Le Havre' };

  function pageTheme(t, themes) {
    const parties = groupes(t, photosDe(t)).filter(g => g.ids.length);
    const murs = [];
    const mur = ids => { const el = h('div.mur'); murs.push([el, ids]); return el; };
    replacer = () => {
      const large = largeurMur(), hauteur = t.tout ? (large < 600 ? 130 : 210) : large < 600 ? 92 : 135;
      for (const [el, ids] of murs) el.replaceChildren(...(ensemble ? ranger(ids, large, hauteur) : respirer(ids, large)).map(lot => {
        const somme = lot.reduce((n, id) => n + ratio(V.data.photos[id]), 0);
        return h(lot.length === 1 ? 'div.ligne.seule' : 'div.ligne', {}, lot.map(id => {
          const p = V.data.photos[id];
          return h('figure', { style: { '--r': ratio(p) } }, vignette(id, t, Math.round(large * ratio(p) / somme) + 'px'),
            !ensemble && (p.legende || p.lieu) ? legende(p) : null); // une date seule ne se montre qu'en plein écran
        }));
      }));
    };
    const sections = parties.map(g => h('section', {},
      g.sous ? h('h2', {}, g.sous.nom || 'Sans nom') : null,
      g.sous?.texte ? h('p.texte', {}, g.sous.texte) : null,
      mur(g.ids)));
    // Après un choix fait plus bas dans la page : revenir à la première photo.
    const remonter = () => {
      const debut = murale.offsetTop - (filtres ? entete.offsetHeight + parseFloat(getComputedStyle(entete).top) || 0 : 48);
      if (scrollY > debut) scrollTo({ top: debut, behavior: 'instant' });
    };
    // Un bouton par sous-catégorie, pour n'afficher qu'elle.
    const filtres = parties.some(g => g.sous) && parties.length > 1 ? h('div.filtres', { role: 'group', 'aria-label': 'Sous-catégories' }) : null;
    const filtrer = choix => {
      filtre = choix?.id || null;
      sections.forEach((s, i) => { s.hidden = !!choix && parties[i].sous !== choix; });
      [...filtres.children].forEach(b => b.setAttribute('aria-pressed', String(b.sous === choix)));
    };
    if (filtres) {
      for (const s of [null, ...parties.map(g => g.sous).filter(Boolean)]) {
        const b = h('button', { type: 'button', onclick: () => { filtrer(s); remonter(); } }, s ? s.nom || 'Sans nom' : TOUT[t.nom] || 'Tout le thème');
        b.sous = s;
        filtres.append(b);
      }
      const garde = !retrouver && !V.apercu && place(t.id)?.filtre;
      filtrer(parties.find(g => g.sous && g.sous.id === garde)?.sous || null);
    }
    // Toutes les photos en petit, d'un coup d'œil : utile seulement pour les thèmes fournis.
    const murale = h('main.bande.theme', {}, sections);
    let bascule = null;
    if (t.tout) {
      ensemble = true;
      murale.classList.add('ensemble');
      replacer();
    } else if (photosDe(t).length >= 12) {
      // Deux icônes : grandes photos, ou toutes en petit.
      const choix = (voulue, nom, trace) => {
        const b = h('button', { type: 'button', 'aria-label': nom, title: nom, onclick: () => { if (ensemble !== voulue) { changerVue(voulue); remonter(); } } }, icone(trace));
        b.voulue = voulue;
        return b;
      };
      bascule = h('div.bascule', { role: 'group', 'aria-label': 'Taille des photos' },
        choix(false, 'Grandes photos', 'M4 4h16v7H4zM4 13.5h16v6.5H4z'),
        choix(true, 'Petites photos', 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z'));
      const changerVue = voulue => {
        ensemble = voulue;
        murale.classList.toggle('ensemble', ensemble);
        for (const b of bascule.children) b.setAttribute('aria-pressed', String(b.voulue === ensemble));
        replacer();
      };
      changerVue(!V.apercu && !!place(t.id)?.ensemble);
    } else replacer();
    // Pour continuer la visite : les thèmes qui suivent, en images.
    const suite = themes.slice(1).map((_, i) => themes[(themes.indexOf(t) + 1 + i) % themes.length]).slice(0, 3);
    const entete = h(filtres ? 'header.bande.entete.reste' : 'header.bande.entete', {},
      h('div.tete-theme', {},
        h('h1', {}, t.nom),
        t.texte ? h('p.texte', {}, t.texte) : null,
        filtres || bascule ? h('div.reglages', {}, filtres, bascule) : null));
    return [
      menu(themes, t),
      entete,
      murale,
      suite.length ? h('nav.bande.suite', { 'aria-label': 'Autres thèmes' }, h('h2', {}, 'À voir ensuite'),
        h('div.cartes-suite', {}, suite.map(a => carte(a, couvertureDe(a), '(max-width: 800px) 46vw, 30vw')))) : null,
      pied(themes, t),
    ].filter(Boolean);
  }

  // La photo occupe tout l'écran, sans être coupée. Une seule photo est affichée à la fois.
  let fermer = null; // ferme la visionneuse ouverte
  let retrouver = null; // photo à remontrer dans la page après un changement de thème
  const visibles = () => V.data.themes.filter(t => photosDe(t).length);
  // Téléphone à l'horizontale : un petit écran tactile, plus large que haut. La classe `couche` règle l'affichage.
  const paysage = matchMedia('(orientation: landscape)');
  const couche = { get matches() { return paysage.matches && navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600; } };
  const marquer = () => document.documentElement.classList.toggle('couche', couche.matches);
  marquer();
  addEventListener('resize', marquer);
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // `source` : l'image cliquée dans la page, d'où la photo grandit.
  // Depuis l'atelier : `liste` donne les photos à faire défiler, `auRetour` reçoit la dernière photo vue.
  // Ouvrir une photo ajoute une étape à l'historique : le bouton retour ferme alors la photo, sans quitter la page.
  // `tournee` : ouverte en tournant le téléphone ; elle se ferme quand on le remet droit.
  function ouvrir(depuis, choisie, liste, auRetour, source, tournee) {
    const retour = document.activeElement, hauteur = scrollY;
    let theme = depuis, ids = liste || ordreDe(theme), courant = ids.indexOf(choisie);
    const suivant = () => { if (liste || theme.tout) return null; const l = visibles(), t = l[(l.indexOf(theme) + 1) % l.length]; return t === theme ? null : t; };
    const infos = h('div.infos', { 'aria-live': 'polite' });
    const croix = h('button.rond.fermer', { type: 'button', 'aria-label': 'Fermer', onclick: () => fermer() }, icone('M5 5l14 14M19 5L5 19'));
    const avant = h('button.rond.avant', { type: 'button', 'aria-label': 'Photo précédente', onclick: () => aller(-1) }, icone('M15 4l-8 8 8 8'));
    const apres = h('button.rond.apres', { type: 'button', 'aria-label': 'Photo suivante', onclick: () => aller(1) }, icone('M9 4l8 8-8 8'));
    const nomSuivant = h('strong');
    const versSuivant = h('button.vers-suivant', { type: 'button', onclick: () => aller(1) }, h('span', {}, 'Thème suivant'), nomSuivant);
    const cadre = h('div.cadre');

    // Charge la grande photo en entier avant de la montrer, pour ne jamais en voir la moitié.
    const chargees = new Map();
    const charger = (id, petite) => {
      const src = adresse(id, petite);
      if (!chargees.has(src)) {
        const g = new Image();
        g.src = src;
        chargees.set(src, g.decode().then(() => { if (!petite) pretes.add(id); return src; }));
        chargees.get(src).catch(() => chargees.delete(src));
      }
      return chargees.get(src);
    };
    const pretes = new Set(); // grandes photos déjà chargées
    // Fondu : la nouvelle photo apparaît pendant que la précédente s'efface.
    function fondre(id, src) {
      const image = h('img', { src, alt: texteAlt(V.data.photos[id]), draggable: 'false' });
      for (const ancienne of cadre.querySelectorAll('img:not(.sort)')) {
        ancienne.classList.add('sort');
        ancienne.alt = '';
        setTimeout(() => ancienne.remove(), 400);
      }
      cadre.append(image);
      return image;
    }
    // Une longue légende prend plus de place : l'espace du haut grandit d'autant.
    // `--pied` : la hauteur de la légende. Sur un écran assez haut, la bande de vignettes a sa propre place sous la photo,
    // avec un peu d'air ; l'espace du haut est le même. Ailleurs, elle passe par-dessus un instant.
    const AIR = 16;
    const regler = () => {
      boite.style.removeProperty('--marge');
      boite.style.removeProperty('--pied');
      const voulue = parseFloat(getComputedStyle(boite).getPropertyValue('--marge'));
      if (!voulue) return; // téléphone à l'horizontale : la photo prend tout
      const pied = infos.offsetHeight, reserve = !bande.hidden && innerWidth >= 600 && innerHeight >= 680;
      boite.style.setProperty('--pied', pied + 'px');
      boite.style.setProperty('--marge', Math.max(voulue, reserve ? pied + bande.offsetHeight + AIR : pied) + 'px');
    };
    const redresser = () => { poserGlisse(); regler(); finZoom(); caler(); reveiller(); };
    // La place de la photo à l'écran, sans les bandes vides autour.
    function placePhoto(marge = parseFloat(getComputedStyle(cadre).paddingTop)) {
      const p = V.data.photos[ids[courant]], b = cadre.getBoundingClientRect();
      const large = Math.min(b.width, (b.height - 2 * marge) * ratio(p));
      return { x: b.width / 2, y: b.height / 2, large, haut: large / ratio(p) };
    }
    // La photo part de sa place dans la page et grandit jusqu'au plein écran.
    function grandir() {
      const img = cadre.querySelector('img');
      if (!img?.animate || calme()) return null;
      const de = source.getBoundingClientRect(), a = placePhoto();
      img.classList.add('grandit');
      boite.classList.add('arrive');
      return img.animate([
        { transform: `translate(${de.x + de.width / 2 - a.x}px,${de.y + de.height / 2 - a.y}px) scale(${Math.max(de.width / a.large, de.height / a.haut)})` },
        { transform: 'none' },
      ], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }

    // Zoom : double-clic, deux touches rapprochées ou bouton loupe ; on déplace ensuite la photo en la tirant.
    let zoom = null; // { k, x, y }
    const loupe = h('button.rond.loupe', { type: 'button', onclick: () => zoomer(innerWidth / 2, innerHeight / 2) });
    const imageVue = () => cadre.querySelector('img:not(.sort,.voisine)');
    function poserZoom() {
      if (zoom) {
        const a = placePhoto(), maxX = Math.max(0, (a.large * zoom.k - innerWidth) / 2), maxY = Math.max(0, (a.haut * zoom.k - innerHeight) / 2);
        zoom.x = Math.min(maxX, Math.max(-maxX, zoom.x));
        zoom.y = Math.min(maxY, Math.max(-maxY, zoom.y));
      }
      const img = imageVue();
      if (img) img.style.transform = zoom ? `translate(${zoom.x}px,${zoom.y}px) scale(${zoom.k})` : '';
      if (!zoom) cadre.style.paddingBlock = '';
      boite.classList.toggle('zoome', !!zoom);
      loupe.setAttribute('aria-label', zoom ? 'Revoir la photo entière' : 'Agrandir les détails');
      loupe.title = loupe.getAttribute('aria-label');
      loupe.replaceChildren(icone('M17 10.5a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0zM15.5 15.5L21 21M7.5 10.5h6' + (zoom ? '' : 'M10.5 7.5v6')));
    }
    function zoomer(x, y) {
      if (zoom) zoom = null;
      else {
        cadre.style.paddingBlock = getComputedStyle(cadre).paddingTop; // la photo ne change plus de taille pendant le zoom
        const a = placePhoto(), k = Math.min(3.5, Math.max(2.2, V.data.photos[ids[courant]].l / a.large));
        // Le point touché reste sous le doigt.
        zoom = { k, x: (a.x - x) * (k - 1), y: (a.y - y) * (k - 1) };
      }
      poserZoom();
    }
    const finZoom = () => { zoom = null; poserZoom(); };
    cadre.addEventListener('dblclick', e => zoomer(e.clientX, e.clientY));
    let prise = null;
    cadre.addEventListener('pointerdown', e => {
      if (!zoom || !e.isPrimary || e.button) return;
      prise = { x: e.clientX - zoom.x, y: e.clientY - zoom.y };
      cadre.setPointerCapture(e.pointerId);
      boite.classList.add('tire');
    });
    cadre.addEventListener('pointermove', e => {
      if (!prise || !zoom || !e.isPrimary) return;
      zoom.x = e.clientX - prise.x;
      zoom.y = e.clientY - prise.y;
      poserZoom();
    });
    for (const n of ['pointerup', 'pointercancel']) cadre.addEventListener(n, () => { prise = null; boite.classList.remove('tire'); });

    // Bande de vignettes : reste affichée s'il y a de la place sous la photo, sinon s'efface après un instant.
    const bande = h('div.vignettes', { role: 'group', 'aria-label': 'Choisir une photo' });
    const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
    boite.classList.toggle('efface', souris);
    let bandeDe = null, veille = 0;
    // Seules les vignettes proches de la partie visible sont chargées.
    const garnisseur = new IntersectionObserver(vus => {
      for (const v of vus) if (v.isIntersecting) { v.target.src = v.target.dataset.src; garnisseur.unobserve(v.target); }
    }, { root: bande, rootMargin: '0px 200px' });
    function regarnir() {
      if (liste || ids.length < 2) { bande.hidden = true; return; }
      if (bandeDe !== ids) {
        bandeDe = ids;
        garnisseur.disconnect();
        bande.replaceChildren(...ids.map((id, n) => h('button', { type: 'button', tabindex: '-1', 'aria-label': `Photo ${n + 1}`, onclick: () => { courant = n; montrer(); } },
          h('img', { 'data-src': adresse(id, true), alt: '', decoding: 'async', draggable: 'false' }))));
        for (const i of bande.querySelectorAll('img')) garnisseur.observe(i);
      }
      bande.querySelector('[aria-current]')?.removeAttribute('aria-current');
      bande.children[courant].setAttribute('aria-current', 'true');
    }
    function caler() {
      if (bande.hidden) return;
      const b = bande.children[courant], a = placePhoto(parseFloat(getComputedStyle(boite).getPropertyValue('--marge')));
      bande.classList.toggle('fixe', cadre.clientHeight / 2 - a.haut / 2 >= infos.offsetHeight + bande.offsetHeight + AIR - 1);
      bande.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - bande.clientWidth / 2;
    }
    function reveiller() {
      bande.classList.add('vue');
      boite.classList.add('eveil');
      clearTimeout(veille);
      veille = setTimeout(() => { if (souris && boite.querySelector(':is(.rond,.vers-suivant,.vignettes):hover')) reveiller(); else endormir(); }, 2200);
    }
    // À la souris et sur téléphone à l'horizontale, les boutons s'effacent aussi et la photo prend leur place.
    function endormir() {
      clearTimeout(veille);
      bande.classList.remove('vue');
      boite.classList.remove('eveil');
    }
    boite.onpointermove = e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) reveiller(); };
    boite.onfocusin = e => { if (e.target.matches(':focus-visible')) reveiller(); };
    bande.addEventListener('scroll', () => { if (bande.classList.contains('vue')) reveiller(); }, { passive: true });

    let passage = 0;
    // `deja` : l'image amenée par le doigt, déjà en place.
    function montrer(deja) {
      finZoom();
      const id = ids[courant], p = V.data.photos[id], tour = ++passage;
      const actuel = () => tour === passage;
      // La grande photo si elle est prête, sinon sa vignette en attendant.
      let image = deja || null;
      const poser = src => { if (!actuel()) return; if (image) image.src = src; else image = fondre(id, src); };
      // À l'ouverture, l'image de la page est déjà là : elle sert de départ.
      if (tour === 1 && source?.complete && source.currentSrc) poser(source.currentSrc);
      if (!pretes.has(id)) charger(id, true).then(src => { if (!image) poser(src); }).catch(() => {});
      charger(id).then(poser).catch(() => { if (!image) poser(adresse(id, true)); });
      const apresElle = courant === ids.length - 1 ? suivant() : null;
      for (const voisine of [ids[courant + 1] || (apresElle && ordreDe(apresElle)[0]), ids[courant - 1]]) if (voisine) charger(voisine).catch(() => {});
      infos.replaceChildren(
        h('p', {}, p.legende ? h('strong', {}, p.legende) : null, lieuDate(p) ? h('span', {}, lieuDate(p)) : null),
        ids.length > 1 ? h('span.compte', {}, theme.nom + ' ', h('b', {}, `${courant + 1} / ${ids.length}`)) : '');
      regarnir();
      regler();
      caler();
      avant.disabled = courant === 0;
      const auBout = courant === ids.length - 1, focus = document.activeElement;
      apres.hidden = auBout;
      versSuivant.hidden = !apresElle;
      if (apresElle) nomSuivant.textContent = apresElle.nom;
      // Le bouton utilisé vient de disparaître : garder le clavier dans la visionneuse.
      if (focus?.hidden || focus?.disabled) (apresElle ? versSuivant : auBout ? croix : apres).focus({ preventScroll: true });
    }
    // La photo voisine : dans le thème, sinon la première du thème suivant.
    function voisin(pas) {
      const n = courant + pas;
      if (n < 0) return null;
      if (n < ids.length) return { theme, ids, n };
      const t = suivant();
      return t && { theme: t, ids: ordreDe(t), n: 0 };
    }
    function aller(pas, deja) {
      const v = voisin(pas);
      if (!v) return;
      ({ theme, ids, n: courant } = v);
      montrer(deja);
    }

    // Glisser au doigt ; à deux doigts on laisse zoomer.
    // La photo suit le doigt, et la voisine arrive à côté d'elle.
    let depart = null, touche = null; // `touche` : la touche précédente, pour reconnaître deux touches rapprochées
    let glisse = null; // { x, pas, img } : `img` est la photo voisine
    const agrandie = () => zoom || (window.visualViewport?.scale || 1) > 1.05;
    function placer(x) {
      const actuelle = imageVue(), large = innerWidth + 24;
      if (actuelle) actuelle.style.transform = x ? `translateX(${x}px)` : '';
      if (glisse?.img) glisse.img.style.transform = `translateX(${x + glisse.pas * large}px)`;
    }
    function tirer(x) {
      const pas = x < 0 ? 1 : -1;
      if (glisse?.pas !== pas) {
        glisse?.img?.remove();
        const v = voisin(pas), id = v?.ids[v.n];
        glisse = { pas, img: id ? h('img.voisine', { src: adresse(id, !pretes.has(id)), alt: texteAlt(V.data.photos[id]), draggable: 'false' }) : null };
        if (glisse.img) cadre.append(glisse.img);
        boite.classList.add('glisse');
      }
      glisse.x = x;
      placer(glisse.img ? x : x * .25); // rien de ce côté : la photo résiste
    }
    // Termine le geste sans attendre la fin du mouvement.
    let pose = 0;
    function poserGlisse() {
      clearTimeout(pose);
      if (!glisse) return;
      const { pas, img, passe } = glisse;
      boite.classList.remove('glisse', 'lache');
      if (passe) {
        for (const autre of cadre.querySelectorAll('img')) if (autre !== img) autre.remove();
        img.className = 'grandit';
        img.style.transform = '';
        glisse = null;
        aller(pas, img);
      } else {
        placer(0);
        img?.remove();
        glisse = null;
      }
    }
    function lacher(passe) {
      if (!glisse) return;
      glisse.passe = passe && !!glisse.img;
      boite.classList.add('lache');
      placer(glisse.passe ? -glisse.pas * (innerWidth + 24) : 0);
      pose = setTimeout(poserGlisse, calme() ? 0 : 240);
    }
    cadre.addEventListener('touchstart', e => {
      poserGlisse();
      depart = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null;
    }, { passive: true });
    cadre.addEventListener('touchmove', e => {
      if (!depart || agrandie()) return;
      const x = e.touches[0].clientX - depart.x, y = e.touches[0].clientY - depart.y;
      if (glisse || (Math.abs(x) > 10 && Math.abs(x) > Math.abs(y))) tirer(x);
    }, { passive: true });
    cadre.addEventListener('touchcancel', () => { depart = null; lacher(false); });
    cadre.addEventListener('touchend', e => {
      if (!depart || e.touches.length) return;
      const ici = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY, t: e.timeStamp };
      const x = ici.x - depart.x, y = ici.y - depart.y, vite = Math.abs(x) / (ici.t - depart.t || 1) > .35;
      depart = null;
      if (glisse) { touche = null; lacher(Math.sign(x) === -glisse.pas && (Math.abs(x) > innerWidth * .25 || (vite && Math.abs(x) > 30))); return; }
      if (Math.abs(x) > 12 || Math.abs(y) > 12) return;
      if (touche && ici.t - touche.t < 320 && Math.hypot(ici.x - touche.x, ici.y - touche.y) < 40) {
        e.preventDefault(); // sinon le navigateur ajoute son propre double-clic
        touche = null;
        zoomer(ici.x, ici.y);
      } else {
        touche = ici;
        if (couche.matches && boite.classList.contains('eveil')) endormir();
        else if (!zoom || couche.matches) reveiller();
      }
    });

    const clavier = e => {
      if (e.key === 'ArrowRight') aller(1);
      else if (e.key === 'ArrowLeft') aller(-1);
      else if (e.key === 'Escape') fermer();
      else return;
      e.preventDefault();
    };
    const sortie = () => { if (!document.fullscreenElement) fermer?.(); };
    // `cause` : 'retour' (bouton retour du navigateur), 'page' (une autre page s'affiche), sinon un geste dans la visionneuse.
    parRotation = !!tournee;
    fermer = cause => {
      fermer = null;
      parRotation = false;
      removeEventListener('keydown', clavier);
      removeEventListener('resize', redresser);
      clearTimeout(veille);
      garnisseur.disconnect();
      boite.onpointermove = boite.onfocusin = null;
      boite.classList.remove('arrive', 'zoome', 'tire', 'eveil', 'glisse', 'efface');
      document.removeEventListener('fullscreenchange', sortie);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      boite.hidden = true;
      const tourne = innerWidth !== largeurVue; // le téléphone a été tourné : la page n'a plus la même hauteur
      if (tourne) { largeurVue = innerWidth; replacer?.(); }
      boite.replaceChildren();
      app.inert = false;
      document.documentElement.style.overflow = '';
      if (cause === 'page') return;
      if (theme !== depuis && location.hash !== '#atelier') {
        // On a changé de thème en route : la page suit, à la photo quittée.
        retrouver = ids[courant];
        if (location.hash === '#' + theme.id) { if (!cause && history.state?.photo) history.back(); V.afficher(); }
        else if (cause) location.hash = theme.id;
        else { history.replaceState(null, '', '#' + theme.id); V.afficher(); }
        return;
      }
      if (!cause && history.state?.photo) history.back();
      if (retour?.isConnected) retour.focus({ preventScroll: true });
      const quittee = (tourne || tournee) && !auRetour && app.querySelector(`[data-id="${CSS.escape(ids[courant])}"]`);
      if (quittee) quittee.scrollIntoView({ block: 'center', behavior: 'instant' });
      else scrollTo({ top: hauteur, behavior: 'instant' });
      auRetour?.(ids[courant]);
    };

    history.pushState({ photo: true }, '');
    boite.replaceChildren(cadre, bande, infos, loupe, croix, avant, apres, versSuivant);
    montrer();
    boite.hidden = false;
    regler();
    caler();
    reveiller();
    const arrivee = source ? grandir() : null;
    addEventListener('resize', redresser);
    app.inert = true;
    document.documentElement.style.overflow = 'hidden';
    croix.focus({ preventScroll: true });
    addEventListener('keydown', clavier);
    document.addEventListener('fullscreenchange', sortie);
    // Vrai plein écran quand l'appareil le permet ; sinon (iPhone) la photo remplit la fenêtre.
    // La demande attend la fin de l'agrandissement : elle change la taille de la fenêtre.
    const celle = fermer;
    const plein = () => {
      if (fermer !== celle) return;
      document.documentElement.requestFullscreen?.().then(() => {
        if (fermer !== celle) document.exitFullscreen().catch(() => {}); // refermée entre-temps
      }).catch(() => {});
    };
    if (arrivee) arrivee.finished.then(plein, plein); else plein();
  }

  // Tourner le téléphone à l'horizontale ouvre la photo qu'on regardait dans la page ; le remettre droit la referme.
  let parRotation = false, regardee = null, attente = 0;
  function noter() {
    if (couche.matches || fermer) return;
    let mieux = Infinity;
    regardee = null;
    for (const b of app.querySelectorAll('.photo')) {
      const r = b.getBoundingClientRect(), loin = Math.abs(r.top + r.height / 2 - innerHeight / 2);
      if (r.height && r.bottom > 80 && r.top < innerHeight - 40 && loin < mieux) { mieux = loin; regardee = b.dataset.id; }
    }
  }
  addEventListener('scroll', () => { clearTimeout(attente); attente = setTimeout(noter, 80); }, { passive: true });
  paysage.addEventListener?.('change', () => setTimeout(() => {
    marquer();
    if (!couche.matches) { if (fermer && parRotation) fermer(); return; }
    if (fermer || !page || !regardee || app.querySelector('.menu.deplie')) return;
    app.querySelector(`.photo[data-id="${CSS.escape(regardee)}"]`)?.agrandir(null, true);
  }, 60));

  V.agrandir = (nom, ids, id, auRetour) => ouvrir({ nom }, id, ids, auRetour);

  // La place où l'on s'est arrêté dans chaque page, gardée le temps de la visite.
  history.scrollRestoration = 'manual';
  let page = null, filtre = null, ensemble = false; // page affichée, sous-catégorie choisie, vue d'ensemble
  const places = (() => { try { return JSON.parse(sessionStorage.getItem('places')) || {}; } catch { return {}; } })();
  const place = id => places[id];
  const oublier = id => { delete places[id]; };
  function retenir() {
    if (!page || V.apercu) return;
    const haut = document.documentElement.scrollHeight;
    // Une page parcourue jusqu'au bout se reprend au début.
    if (page !== 'accueil' && scrollY + innerHeight * 1.6 > haut) oublier(page);
    else places[page] = { y: scrollY, haut, filtre, ensemble };
    try { sessionStorage.setItem('places', JSON.stringify(places)); } catch { /* navigation privée */ }
  }
  addEventListener('pagehide', retenir);

  // Les photos plus bas dans la page apparaissent en fondu quand on arrive dessus.
  const guetteur = 'IntersectionObserver' in window && new IntersectionObserver(vus => {
    for (const v of vus) if (v.isIntersecting) { v.target.classList.remove('attend'); guetteur.unobserve(v.target); }
  }, { rootMargin: '0px 0px -6% 0px' });
  function adoucir() {
    if (!guetteur || calme()) return;
    guetteur.disconnect();
    const loin = [...app.querySelectorAll('.ligne, .carte')].filter(el => el.getBoundingClientRect().top > innerHeight);
    for (const el of loin) { el.classList.add('attend'); guetteur.observe(el); }
  }

  V.afficher = () => {
    const ancre = location.hash.slice(1);
    fermer?.('page');
    retenir();
    page = null;
    filtre = null;
    ensemble = false;
    replacer = null;
    if (ancre === 'atelier') return V.atelier(app);
    // Un thème sans photo n'apparaît pas sur le site.
    const themes = visibles();
    const theme = themes.find(t => t.id === ancre) || (ancre === TOUTES && themes.length > 1 ? toutes(themes) : null);
    document.title = theme ? `${theme.nom} · ${V.data.titre}` : V.data.titre;
    document.body.style.removeProperty('--fond'); // posé par l'atelier
    app.className = theme ? 'page-theme' : 'page-accueil';
    page = theme ? theme.id : 'accueil';
    app.replaceChildren(
      ...(V.apercu ? [h('div.apercu', {}, 'Aperçu avant publication', h('a.vers-atelier', { href: '#atelier' }, 'Revenir à l’atelier'))] : []),
      ...(theme ? pageTheme(theme, themes) : accueil(themes)), hautDePage());
    poserMenu();
    poserFiltres();
    const ici = V.apercu ? null : place(page);
    scrollTo({ top: ici ? ici.y * document.documentElement.scrollHeight / ici.haut : 0, behavior: 'instant' });
    // Au retour d'un plein écran passé d'un thème à l'autre : revenir à la photo quittée.
    if (retrouver) app.querySelector(`[data-id="${CSS.escape(retrouver)}"]`)?.scrollIntoView({ block: 'center', behavior: 'instant' });
    retrouver = null;
    noter();
    adoucir();
  };

  let largeurVue = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === largeurVue || fermer) return;
    largeurVue = innerWidth;
    replacer?.();
  });
  // Le navigateur garde la page en mémoire plusieurs minutes : si une version plus récente du site existe, la prendre.
  async function rafraichir() {
    const version = texte => texte.match(/site\.js\?v=(\d+)/)?.[1];
    try {
      const neuve = version(await (await fetch('./', { cache: 'no-cache' })).text());
      if (!neuve || neuve === version(document.documentElement.innerHTML) || sessionStorage.getItem('version') === neuve) return;
      sessionStorage.setItem('version', neuve); // une seule fois par version
      if (!fermer && location.hash !== '#atelier' && !V.apercu) location.reload();
    } catch { /* hors ligne : rien à faire */ }
  }
  addEventListener('popstate', () => fermer?.('retour'));
  // D'une page à l'autre : l'ancienne s'efface pendant que la nouvelle apparaît, quand le navigateur sait le faire.
  addEventListener('hashchange', () => {
    if (!V.data) return;
    if (!document.startViewTransition || fermer || calme() || !page || location.hash === '#atelier') return V.afficher();
    const passage = document.startViewTransition(() => V.afficher());
    for (const p of [passage.ready, passage.finished]) p.catch(() => {}); // interrompu par un autre clic : rien à faire
  });
  addEventListener('DOMContentLoaded', async () => {
    try {
      const rep = await fetch('data/site.json', { cache: 'no-cache' });
      if (!rep.ok) throw new Error(rep.status);
      V.data = await rep.json();
      V.afficher();
      rafraichir();
    } catch (e) {
      console.error(e);
      app.replaceChildren(h('p.attente', {}, 'Les photos n’ont pas pu être chargées. Recharge la page dans un instant.'));
    }
  });
}
