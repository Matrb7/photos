// Reconnaître les photos en double ou presque pareilles, dans le navigateur et sans service extérieur.
// Chaque photo est réduite à une miniature de 24 points de côté, sa « signature ». Deux signatures sont
// superposées dans toutes les positions proches : un cadrage un peu décalé ou resserré se reconnaît quand même.
// La note mêle les couleurs (70 %) et les détails (30 %), sinon tous les couchers de soleil se ressembleraient.
// Réglages choisis sur les vraies photos du site et sur les 63 retirées le 25 décembre 2026.
const Doublons = (() => {
  const COTE = 24, SEUIL = .785, PART_DETAILS = .3, ZOOM = .85, RECOUVREMENT = .65, FINESSE = 8;

  // Image affichable -> { l, h, p } où p contient les points rouge, vert, bleu en base 64.
  function signature(img) {
    const k = COTE / Math.max(img.naturalWidth, img.naturalHeight);
    const l = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = l * FINESSE; c.height = h * FINESSE;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data, somme = new Float32Array(l * h * 3);
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) {
      const de = (y * c.width + i) * 4, vers = ((y / FINESSE | 0) * l + (i / FINESSE | 0)) * 3;
      for (let n = 0; n < 3; n++) somme[vers + n] += d[de + n];
    }
    return { l, h, p: btoa(String.fromCharCode(...somme.map(s => Math.round(s / FINESSE ** 2)))) };
  }

  // Trois plans (clarté et deux écarts de couleur), puis les détails : la clarté moins celle des points voisins.
  function detailler(l, h, plans) {
    const details = new Float32Array(l * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      let s = 0, n = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(h - 1, y + 2); j++)
        for (let i = Math.max(0, x - 2); i <= Math.min(l - 1, x + 2); i++) { s += plans[(j * l + i) * 3]; n++; }
      details[y * l + x] = plans[(y * l + x) * 3] - s / n;
    }
    return { l, h, plans, details };
  }
  function resserrer({ l, h, plans }) {
    const l2 = Math.max(1, Math.round(l * ZOOM)), h2 = Math.max(1, Math.round(h * ZOOM)), r = new Float32Array(l2 * h2 * 3);
    const borne = (v, max) => Math.min(max, Math.max(0, v));
    for (let y = 0; y < h2; y++) for (let x = 0; x < l2; x++) {
      const X = borne((x + .5) / ZOOM - .5, l - 1), Y = borne((y + .5) / ZOOM - .5, h - 1);
      const i = X | 0, j = Y | 0, i2 = Math.min(l - 1, i + 1), j2 = Math.min(h - 1, j + 1), a = X - i, b = Y - j;
      for (let n = 0; n < 3; n++) {
        const v = (u, w) => plans[(w * l + u) * 3 + n];
        r[(y * l2 + x) * 3 + n] = (v(i, j) * (1 - a) + v(i2, j) * a) * (1 - b) + (v(i, j2) * (1 - a) + v(i2, j2) * a) * b;
      }
    }
    return detailler(l2, h2, r);
  }
  // Signature -> forme prête à comparer.
  function preparer({ l, h, p }) {
    const o = Uint8Array.from(atob(p), c => c.charCodeAt(0)), plans = new Float32Array(l * h * 3);
    for (let i = 0; i < plans.length; i += 3) {
      plans[i] = (o[i] + o[i + 1] + o[i + 2]) / 3;
      plans[i + 1] = o[i] - o[i + 1];
      plans[i + 2] = o[i + 2] - o[i + 1];
    }
    const entiere = detailler(l, h, plans);
    return { entiere, resserree: resserrer(entiere) };
  }

  // Meilleure corrélation (1 = identiques) parmi toutes les positions où les deux images se recouvrent assez.
  function superposer(a, b) {
    const mini = RECOUVREMENT * Math.max(a.l * a.h, b.l * b.h);
    let mieux = -1;
    for (let dy = -(b.h / 3 | 0); dy <= a.h / 3; dy++) {
      const y0 = Math.max(0, dy), y1 = Math.min(a.h, b.h + dy);
      for (let dx = -(b.l / 3 | 0); dx <= a.l / 3; dx++) {
        const x0 = Math.max(0, dx), x1 = Math.min(a.l, b.l + dx), n = (x1 - x0) * (y1 - y0);
        if (x1 <= x0 || y1 <= y0 || n < mini) continue;
        let ab = 0, aa = 0, bb = 0;
        for (let c = 0; c < 3; c++) {
          let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
          for (let y = y0; y < y1; y++) {
            let i = (y * a.l + x0) * 3 + c, j = ((y - dy) * b.l + x0 - dx) * 3 + c;
            for (let x = x0; x < x1; x++, i += 3, j += 3) {
              const p = a.plans[i], q = b.plans[j];
              sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q;
            }
          }
          ab += sab - sa * sb / n; aa += saa - sa * sa / n; bb += sbb - sb * sb / n;
        }
        const couleurs = ab / Math.sqrt(aa * bb + 1);
        if (PART_DETAILS + (1 - PART_DETAILS) * couleurs <= mieux) continue;
        let daa = 0, dbb = 0, dab = 0;
        for (let y = y0; y < y1; y++) {
          let i = y * a.l + x0, j = (y - dy) * b.l + x0 - dx;
          for (let x = x0; x < x1; x++, i++, j++) {
            const p = a.details[i], q = b.details[j];
            daa += p * p; dbb += q * q; dab += p * q;
          }
        }
        mieux = Math.max(mieux, PART_DETAILS * dab / Math.sqrt(daa * dbb + 1) + (1 - PART_DETAILS) * couleurs);
      }
    }
    return mieux;
  }
  const note = (a, b) => Math.max(superposer(a.entiere, b.entiere), superposer(a.resserree, b.entiere), superposer(a.entiere, b.resserree));

  return { SEUIL, signature, preparer, note };
})();
