// Ce que le site et l'atelier partagent : les données, les couleurs, quelques outils.
const PASTELS = {
  Lavande: '#dcd9f1', Rose: '#f6d7da', Pêche: '#fbdcc6', Citron: '#f7ebb4',
  Menthe: '#cde8d6', Ciel: '#cbe2f2', Lilas: '#ecd5ec', Sable: '#eae0d1',
};

const V = {
  data: null,        // contenu de data/site.json
  images: new Map(), // photos ajoutées dans l'atelier, pas encore publiées
  apercu: false,     // vrai quand on regarde le site depuis l'atelier
};

// Crée un élément. Les textes passent toujours par des nœuds texte, jamais par du HTML.
function h(type, props = {}, ...enfants) {
  const [balise, ...classes] = type.split('.');
  const el = document.createElement(balise || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [cle, val] of Object.entries(props)) {
    if (val == null || val === false) continue;
    if (cle.startsWith('on')) el.addEventListener(cle.slice(2), val);
    else if (cle === 'style') for (const [n, v] of Object.entries(val)) el.style.setProperty(n, v);
    else if (cle === 'value' || cle === 'checked') el[cle] = val;
    else el.setAttribute(cle, val === true ? '' : val);
  }
  el.append(...enfants.flat().filter(e => e != null && e !== false));
  return el;
}

function icone(trace) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(svg.namespaceURI, 'path');
  p.setAttribute('d', trace);
  svg.append(p);
  return svg;
}

const adresse = (id, petite) => {
  const locale = V.images.get(id);
  if (locale) return petite ? locale.urlPetite : locale.urlGrande;
  return `photos/${encodeURIComponent(id)}${petite ? '-s' : ''}.jpg`;
};
// Tailles d'affichage sur la page d'un thème. Sans choix, une photo est moyenne.
const TAILLES = { petite: 'Petite', moyenne: 'Moyenne', grande: 'Grande' };
const tailleDe = photo => TAILLES[photo.taille] ? photo.taille : 'moyenne';
// Un thème peut avoir des sous-catégories : `sous` les liste, `dans` dit où va chaque photo.
const sousDe = (theme, id) => theme.sous?.find(s => s.id === theme.dans?.[id]) || null;
// Les photos d'un thème par groupe : d'abord celles sans sous-catégorie, puis chaque sous-catégorie.
const groupes = (theme, ids) => [null, ...(theme.sous || [])].map(sous => ({ sous, ids: ids.filter(id => sousDe(theme, id) === sous) }));
const ratio = photo => (photo.l / photo.h) || 1.5;
const couleur = nom => PASTELS[nom] || PASTELS.Lavande;
// Fond des pages : « neutre » (blanc cassé, pastel en touches) ou « pastel » (pastel partout).
const FONDS = { neutre: 'Blanc cassé, pastel en touches', pastel: 'Pastel partout' };
const fondDe = data => FONDS[data.fond] ? data.fond : 'neutre';
// Un blanc cassé à peine teinté par la couleur donnée.
const blancCasse = hex => '#' + [1, 3, 5].map((i, n) =>
  Math.round(parseInt(hex.slice(i, i + 2), 16) * .1 + [251, 250, 248][n] * .9).toString(16).padStart(2, '0')).join('');
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Réunit deux versions du site parties d'une même base : `ici` (le brouillon) et `la` (en ligne).
// Un changement fait d'un seul côté est gardé ; si les deux ont changé la même chose, le brouillon l'emporte.
function fusionner(base, ici, la) {
  const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const simple = (b, i, l) => pareil(i, b) ? l : i;
  // Listes d'identifiants : l'ordre du brouillon, sans ce qui a été retiré, avec ce qui a été ajouté.
  const suite = (b = [], i = [], l = []) => {
    if (pareil(i, b)) return [...l];
    return [...i.filter(x => l.includes(x) || !b.includes(x)), ...l.filter(x => !i.includes(x) && !b.includes(x))];
  };
  const objet = (b = {}, i = {}, l = {}, regle = simple) => {
    const r = {};
    for (const c of new Set([...Object.keys(i), ...Object.keys(l)])) {
      const v = regle(b[c], i[c], l[c], c);
      if (v !== undefined) r[c] = v;
    }
    return r;
  };
  // Éléments ayant un identifiant (thèmes, sous-catégories).
  const elements = (b = [], i = [], l = [], regle) => {
    const de = (liste, id) => liste.find(x => x.id === id);
    return suite(b.map(x => x.id), i.map(x => x.id), l.map(x => x.id)).map(id =>
      de(i, id) && de(l, id) ? objet(de(b, id), de(i, id), de(l, id), regle) : de(i, id) || de(l, id));
  };
  const theme = (b, i, l, cle) =>
    cle === 'photos' ? suite(b, i, l) : cle === 'dans' ? objet(b, i, l) : cle === 'sous' ? elements(b, i, l, simple) : simple(b, i, l);
  const r = objet(base, ici, la, (b, i, l, cle) => {
    if (cle === 'themes') return elements(b, i, l, theme);
    if (cle === 'distinctes') return suite(b, i, l);
    if (cle !== 'photos') return simple(b, i, l);
    // Une photo retirée d'un côté reste retirée.
    return Object.fromEntries(suite(Object.keys(b || {}), Object.keys(i), Object.keys(l)).map(id =>
      [id, i[id] && l[id] ? objet(b?.[id], i[id], l[id]) : i[id] || l[id]]));
  });
  for (const t of r.themes) {
    t.photos = t.photos.filter(id => r.photos[id]);
    if (t.couverture && !r.photos[t.couverture]) t.couverture = null;
    for (const id of Object.keys(t.dans || {})) if (!r.photos[id]) delete t.dans[id];
  }
  return r;
}
