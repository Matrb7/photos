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
      themes.map(t => h('a', { href: '#' + t.id, 'aria-current': t === actuel ? 'page' : null }, t.nom)));
  }

  function pied() {
    return h('footer.pied', {},
      h('p', {}, V.data.apropos || ''),
      h('a', { href: '#atelier' }, 'Atelier'));
  }

  function accueil(themes) {
    document.body.style.setProperty('--fond', couleur(V.data.couleur));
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
        return h('section.bande', { style: { background: couleur(t.couleur) } },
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
    document.body.style.setProperty('--fond', couleur(t.couleur));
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
      h('main.bande.theme', {},
        h('h1', {}, t.nom),
        t.texte ? h('p.texte', {}, t.texte) : null,
        filtres, sections),
      suivant !== t ? h('div.bande.suivant', {}, h('p', {}, 'Thème suivant'), h('a', { href: '#' + suivant.id }, suivant.nom)) : null,
      pied(),
    ].filter(Boolean);
  }

  // La photo occupe tout l'écran, sans être coupée ; les autres photos du thème défilent à côté.
  function ouvrir(ids, choisie, theme) {
    const mouvement = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    let courant = ids.indexOf(choisie), largeur = 0;
    const vues = ids.map((id, i) => {
      const p = V.data.photos[id];
      return h('div.vue', {}, h('img', { src: adresse(id), alt: texteAlt(p), loading: Math.abs(i - courant) < 2 ? null : 'lazy' }));
    });
    const defile = h('div.defile', { tabindex: '0' }, vues);
    const infos = h('div.infos', { 'aria-live': 'polite' });
    const fleche = (sens, nom, trace) => h('button.rond.' + sens, { type: 'button', 'aria-label': nom, onclick: () => aller(sens === 'avant' ? -1 : 1) }, icone(trace));
    const avant = fleche('avant', 'Photo précédente', 'M15 4l-8 8 8 8'), apres = fleche('apres', 'Photo suivante', 'M9 4l8 8-8 8');

    function montrer(n) {
      courant = n;
      const p = V.data.photos[ids[n]];
      infos.replaceChildren(
        h('p', {}, p.legende ? h('strong', {}, p.legende) : null, lieuDate(p) ? h('span', {}, lieuDate(p)) : null),
        ids.length > 1 ? h('span.compte', {}, `${n + 1} / ${ids.length}`) : '');
      avant.disabled = n === 0;
      apres.disabled = n === ids.length - 1;
    }
    let cible = courant;
    function aller(pas) {
      cible = Math.max(0, Math.min(ids.length - 1, cible + pas));
      defile.scrollTo({ left: cible * defile.clientWidth, behavior: mouvement });
    }
    let repos;
    defile.addEventListener('scroll', () => {
      if (defile.clientWidth !== largeur) return; // l'écran vient de changer de taille
      const n = Math.round(defile.scrollLeft / largeur);
      if (n !== courant && ids[n]) montrer(n);
      clearTimeout(repos);
      repos = setTimeout(() => { cible = courant; }, 150);
    });
    // Rotation du téléphone, passage en plein écran : on reste sur la même photo.
    const surveille = new ResizeObserver(() => {
      if (!defile.clientWidth) return;
      largeur = defile.clientWidth;
      defile.scrollTo({ left: courant * largeur, behavior: 'instant' });
    });

    const scene = h('div.scene', {}, defile, infos,
      h('button.rond.fermer', { type: 'button', 'aria-label': 'Fermer', onclick: () => boite.close() }, icone('M5 5l14 14M19 5L5 19')),
      ...(ids.length > 1 ? [avant, apres] : []));
    boite.style.setProperty('--fond', couleur(theme.couleur));
    boite.replaceChildren(scene);
    boite.onkeydown = e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); aller(e.key === 'ArrowRight' ? 1 : -1); }
    };
    montrer(courant);
    boite.showModal();
    document.documentElement.style.overflow = 'hidden';
    surveille.observe(defile);
    defile.focus({ preventScroll: true });
    boite.addEventListener('close', () => surveille.disconnect(), { once: true });
    // Vrai plein écran quand l'appareil le permet ; sinon (iPhone) la photo remplit la fenêtre.
    scene.requestFullscreen?.().catch(() => {});
  }
  boite.addEventListener('close', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    boite.replaceChildren();
    document.documentElement.style.overflow = '';
  });
  // Quitter le plein écran (touche Échap) ramène directement à la page.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && boite.open) boite.close(); });

  V.afficher = () => {
    const ancre = location.hash.slice(1);
    if (boite.open) boite.close();
    if (ancre === 'atelier') return V.atelier(app);
    // Un thème sans photo n'apparaît pas sur le site.
    const themes = V.data.themes.filter(t => photosDe(t).length);
    const theme = themes.find(t => t.id === ancre);
    document.title = theme ? `${theme.nom} · ${V.data.titre}` : V.data.titre;
    app.className = '';
    app.replaceChildren(
      ...(V.apercu ? [h('div.apercu', {}, 'Aperçu avant publication', h('a', { href: '#atelier' }, 'Revenir à l’atelier'))] : []),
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
