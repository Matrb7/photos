// Le site public : accueil, pages de thème, photo en plein écran.
{
  const app = document.getElementById('app');
  const boite = document.getElementById('visionneuse');

  const texteAlt = p => [p.legende, p.lieu].filter(Boolean).join(', ') || 'Photo';
  const lieuDate = p => [p.lieu, p.date].filter(Boolean).join(', ');
  const photosDe = t => t.photos.filter(id => V.data.photos[id]);

  function legende(p) {
    if (!p.legende && !lieuDate(p)) return null;
    return h('figcaption.legende', {}, p.legende || null, lieuDate(p) ? h('span', {}, lieuDate(p)) : null);
  }

  // Toutes les photos du thème, dans l'ordre où la page les montre.
  const ordreDe = t => groupes(t, photosDe(t)).flatMap(g => g.ids);

  function vignette(id, theme, grande, immediate) {
    const p = V.data.photos[id];
    return h('button.photo', { type: 'button', style: { '--r': ratio(p) }, onclick: () => ouvrir(ordreDe(theme), id, theme) },
      h('img', { src: adresse(id, !grande), alt: texteAlt(p), loading: immediate ? null : 'lazy', decoding: 'async' }));
  }

  function menu(themes, actuel) {
    return h('nav.menu', { 'aria-label': 'Thèmes' },
      h('a.nom', { href: '#accueil' }, V.data.titre),
      themes.map(t => h('a', { href: '#' + t.id, 'aria-current': t === actuel ? 'page' : null }, t.nom)),
      // Pour ceux qui gèrent le site : visible seulement là où la clé est enregistrée.
      V.gere() && !V.apercu ? h('a.vers-atelier', { href: '#atelier' }, 'Atelier') : null);
  }

  function pied() {
    return h('footer.pied', {},
      h('p', {}, V.data.apropos || ''),
      h('a', { href: '#atelier' }, 'Atelier'));
  }

  function colorer(teinte) {
    const fond = fondDe(V.data);
    document.body.dataset.fond = fond;
    document.body.style.setProperty('--teinte', teinte);
    document.body.style.setProperty('--fond', fond === 'neutre' ? blancCasse(teinte) : teinte);
  }

  function accueil(themes) {
    colorer(couleur(V.data.couleur));
    const premier = themes[0];
    const une = premier && (photosDe(premier).includes(premier.couverture) ? premier.couverture : photosDe(premier)[0]);
    return [
      menu(themes),
      h('header.bande.tete', { style: { 'max-width': '1400px', 'margin-inline': 'auto' } },
        h('div', {}, h('h1', {}, V.data.titre), V.data.sousTitre ? h('p', {}, V.data.sousTitre) : null),
        une ? vignette(une, premier, true, true) : h('p.vide', {}, 'Les premières photos arrivent bientôt.')),
      ...themes.map(t => {
        const ids = photosDe(t);
        // La couverture d'abord ; sur le premier thème elle est déjà en grand au-dessus.
        const choix = [...new Set([t.couverture, ...ids])].filter(id => ids.includes(id) && (id !== une || ids.length < 3));
        return h('section.bande.rayon', { style: { '--teinte': couleur(t.couleur) } },
          h('div.titre-theme', {},
            h('h2', {}, h('a', { href: '#' + t.id }, t.nom)),
            h('p', {}, t.texte || ''),
            h('a.lien', { href: '#' + t.id }, ids.length > 1 ? `Voir les ${ids.length} photos` : 'Voir la photo')),
          h('div.rangee', {}, choix.slice(0, 3).map(id => vignette(id, t))));
      }),
      pied(),
    ];
  }

  function pageTheme(t, themes) {
    colorer(couleur(t.couleur));
    const parties = groupes(t, photosDe(t)).filter(g => g.ids.length);
    const mur = ids => h('div.mur', {}, ids.map(id => h('figure.' + tailleDe(V.data.photos[id]), { style: { '--r': ratio(V.data.photos[id]) } },
      vignette(id, t, tailleDe(V.data.photos[id]) === 'grande'), legende(V.data.photos[id]))));
    const sections = parties.map(g => h('section', {},
      g.sous ? h('h2', {}, g.sous.nom || 'Sans nom') : null,
      g.sous?.texte ? h('p.texte', {}, g.sous.texte) : null,
      mur(g.ids)));
    // Un bouton par sous-catégorie, pour n'afficher qu'elle.
    const filtres = parties.some(g => g.sous) && parties.length > 1 ? h('div.filtres', { role: 'group', 'aria-label': 'Sous-catégories' }) : null;
    const filtrer = choix => {
      sections.forEach((s, i) => { s.hidden = !!choix && parties[i].sous !== choix; });
      [...filtres.children].forEach(b => b.setAttribute('aria-pressed', String(b.sous === choix)));
    };
    if (filtres) {
      for (const s of [null, ...parties.map(g => g.sous).filter(Boolean)]) {
        const b = h('button', { type: 'button', onclick: () => filtrer(s) }, s ? s.nom || 'Sans nom' : 'Tout');
        b.sous = s;
        filtres.append(b);
      }
      filtrer(null);
    }
    const suivant = themes[(themes.indexOf(t) + 1) % themes.length];
    return [
      menu(themes, t),
      h('header.bande.entete', {},
        h('h1', {}, t.nom),
        t.texte ? h('p.texte', {}, t.texte) : null,
        filtres),
      h('main.bande.theme', {}, sections),
      suivant !== t ? h('div.bande.suivant', {}, h('p', {}, 'Thème suivant'), h('a', { href: '#' + suivant.id }, suivant.nom)) : null,
      pied(),
    ].filter(Boolean);
  }

  // La photo occupe tout l'écran, sans être coupée. Une seule photo est affichée à la fois.
  let fermer = null; // ferme la visionneuse ouverte
  function ouvrir(ids, choisie, theme) {
    const retour = document.activeElement, hauteur = scrollY;
    let courant = ids.indexOf(choisie);
    const image = h('img', { draggable: 'false' });
    const infos = h('div.infos', { 'aria-live': 'polite' });
    const croix = h('button.rond.fermer', { type: 'button', 'aria-label': 'Fermer', onclick: () => fermer() }, icone('M5 5l14 14M19 5L5 19'));
    const avant = h('button.rond.avant', { type: 'button', 'aria-label': 'Photo précédente', onclick: () => aller(-1) }, icone('M15 4l-8 8 8 8'));
    const apres = h('button.rond.apres', { type: 'button', 'aria-label': 'Photo suivante', onclick: () => aller(1) }, icone('M9 4l8 8-8 8'));
    const cadre = h('div.cadre', {}, image);

    // Charge la grande photo en entier avant de la montrer, pour ne jamais en voir la moitié.
    const chargees = new Map();
    const charger = id => {
      if (!chargees.has(id)) {
        const g = new Image();
        g.src = adresse(id);
        chargees.set(id, g.decode().then(() => g.src));
        chargees.get(id).catch(() => chargees.delete(id));
      }
      return chargees.get(id);
    };
    // Une longue légende prend plus de place : l'espace du haut grandit d'autant.
    const regler = () => {
      boite.style.removeProperty('--marge');
      const voulue = parseFloat(getComputedStyle(boite).getPropertyValue('--marge'));
      if (infos.offsetHeight > voulue) boite.style.setProperty('--marge', infos.offsetHeight + 'px');
    };
    function montrer() {
      const id = ids[courant], p = V.data.photos[id];
      image.src = adresse(id, true); // la vignette, déjà chargée, en attendant
      image.alt = texteAlt(p);
      charger(id).then(src => { if (ids[courant] === id) image.src = src; }).catch(() => {});
      for (const voisine of [ids[courant + 1], ids[courant - 1]]) if (voisine) charger(voisine).catch(() => {});
      infos.replaceChildren(
        h('p', {}, p.legende ? h('strong', {}, p.legende) : null, lieuDate(p) ? h('span', {}, lieuDate(p)) : null),
        ids.length > 1 ? h('span.compte', {}, `${courant + 1} / ${ids.length}`) : '');
      regler();
      avant.disabled = courant === 0;
      apres.disabled = courant === ids.length - 1;
    }
    function aller(pas) {
      const n = courant + pas;
      if (n < 0 || n >= ids.length) return;
      courant = n;
      montrer();
    }

    // Glisser au doigt ; à deux doigts on laisse zoomer.
    let depart = null;
    cadre.addEventListener('touchstart', e => { depart = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    cadre.addEventListener('touchend', e => {
      if (!depart || e.touches.length) return;
      const x = e.changedTouches[0].clientX - depart.clientX, y = e.changedTouches[0].clientY - depart.clientY;
      depart = null;
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) && (window.visualViewport?.scale || 1) < 1.05) aller(x < 0 ? 1 : -1);
    });

    const clavier = e => {
      if (e.key === 'ArrowRight') aller(1);
      else if (e.key === 'ArrowLeft') aller(-1);
      else if (e.key === 'Escape') fermer();
      else return;
      e.preventDefault();
    };
    const sortie = () => { if (!document.fullscreenElement) fermer?.(); };
    fermer = () => {
      fermer = null;
      removeEventListener('keydown', clavier);
      removeEventListener('resize', regler);
      document.removeEventListener('fullscreenchange', sortie);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      boite.hidden = true;
      boite.replaceChildren();
      app.inert = false;
      document.documentElement.style.overflow = '';
      if (retour?.isConnected) retour.focus({ preventScroll: true });
      scrollTo({ top: hauteur, behavior: 'instant' });
    };

    // Fond fondu : la couleur du thème en version profonde, plus claire derrière la photo que sur les bords.
    const teinte = nuance(couleur(theme.couleur));
    boite.style.setProperty('--centre', `hsl(${teinte}, 19%, 36%)`);
    boite.style.setProperty('--bord', `hsl(${teinte}, 22%, 10%)`);
    boite.style.setProperty('--clair', couleur(theme.couleur));
    boite.replaceChildren(cadre, infos, croix, ...(ids.length > 1 ? [avant, apres] : []));
    montrer();
    boite.hidden = false;
    regler();
    addEventListener('resize', regler);
    app.inert = true;
    document.documentElement.style.overflow = 'hidden';
    croix.focus({ preventScroll: true });
    addEventListener('keydown', clavier);
    document.addEventListener('fullscreenchange', sortie);
    // Vrai plein écran quand l'appareil le permet ; sinon (iPhone) la photo remplit la fenêtre.
    const celle = fermer;
    document.documentElement.requestFullscreen?.().then(() => {
      if (fermer !== celle) document.exitFullscreen().catch(() => {}); // refermée entre-temps
    }).catch(() => {});
  }

  V.afficher = () => {
    const ancre = location.hash.slice(1);
    fermer?.();
    if (ancre === 'atelier') return V.atelier(app);
    // Un thème sans photo n'apparaît pas sur le site.
    const themes = V.data.themes.filter(t => photosDe(t).length);
    const theme = themes.find(t => t.id === ancre);
    document.title = theme ? `${theme.nom} · ${V.data.titre}` : V.data.titre;
    app.className = theme ? 'page-theme' : 'page-accueil';
    app.replaceChildren(
      ...(V.apercu ? [h('div.apercu', {}, 'Aperçu avant publication', h('a.vers-atelier', { href: '#atelier' }, 'Revenir à l’atelier'))] : []),
      ...(theme ? pageTheme(theme, themes) : accueil(themes)));
    scrollTo({ top: 0, behavior: 'instant' });
  };

  addEventListener('hashchange', () => V.data && V.afficher());
  addEventListener('DOMContentLoaded', async () => {
    try {
      const rep = await fetch('data/site.json', { cache: 'no-cache' });
      if (!rep.ok) throw new Error(rep.status);
      V.data = await rep.json();
      V.afficher();
    } catch (e) {
      console.error(e);
      app.replaceChildren(h('p.attente', {}, 'Les photos n’ont pas pu être chargées. Recharge la page dans un instant.'));
    }
  });
}
