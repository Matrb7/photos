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
// La nuance d'une couleur « #rrggbb » sur le cercle chromatique, de 0 à 360.
function nuance(hex) {
  const [r, v, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const max = Math.max(r, v, b), d = max - Math.min(r, v, b) || 1;
  const n = max === r ? (v - b) / d : max === v ? 2 + (b - r) / d : 4 + (r - v) / d;
  return Math.round((n * 60 + 360) % 360);
}
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
