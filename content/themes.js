/* Board themes. A theme only draws; it never decides anything.
   Interface: viewBox, center(c,r), background(cols,rows), lot(c,r,cls),
   road(a,b,status), building(c,r,kind,label,status,sub), order(c,r).
   'city' is look B (isometric toy blocks); 'ops' is look C (neon control room). */
(function () {
  const CAT_ICON = { external: 'person', edge: 'globe', gateway: 'arch', service: 'gear', data: 'db', cache: 'bolt', queue: 'queue', ops: 'eye', blob: 'box', realtime: 'chat' };
  SDT.catIcon = (kind) => kind === 'payment' ? 'pay' : (kind === 'searchidx' ? 'search' : CAT_ICON[(SDT.get('component', kind) || {}).cat] || 'gear');

  /* ---------- B: Toy block city ---------- */
  /* One block city, two dressings: the toy town and Prescryptive's pharmacy town share the
     geometry, the tilt to overhead and the labels; a dressing sets colours, ground, trees
     and what sits on the roofs. */
  const HW = 52, HH = 26, OY = 84;
  let OX = 242, VBW = 640, VBH = 372, GC = 7, GR = 4;
  const PAL = {
    external: ['#fff3e0', '#ffcc80', '#ffb74d'], edge: ['#8fc1f7', '#3f7fcc', '#2f66a8'],
    gateway: ['#b3bbe8', '#5c6bc0', '#3f4b9e'], service: ['#8fd6cf', '#26a69a', '#00897b'],
    data: ['#ffd98f', '#f5a623', '#d4891a'], cache: ['#f7a6a6', '#e05555', '#c03d3d'],
    queue: ['#dcabe5', '#ab47bc', '#8e24aa'], ops: ['#c5d0d6', '#78909c', '#546e7a'],
    blob: ['#ffe0b2', '#fb8c00', '#e07b00'], realtime: ['#b2ebf2', '#00acc1', '#00838f']
  };
  const HEIGHT = { external: 22, edge: 18, gateway: 28, service: 36, data: 24, cache: 20, queue: 14, ops: 18, blob: 30, realtime: 16 };
  /* The camera can tilt from the 3/4 view (FL 0) to straight overhead (FL 1) and back:
     every point is the iso point and the overhead point blended, buildings shrink to their
     roofs, and the canvas size blends too. SDT.board.flat sets it; SDT.board.flatTo animates it. */
  /* Overhead, the city also spreads out (SP): more street between buildings, so the path a
     scenario takes is easy to follow. Buildings keep their size (their footprint shrinks back by SP). */
  const TS = 74, SP = 1.45, TOX = 34 + TS / 2, TOY = 56 + TS / 2;
  const FL = () => Math.max(0, Math.min(1, (SDT.board && SDT.board.flat) || 0));
  const lerp = (a, b, t) => a + (b - a) * t;
  const cityCenter = (c, r) => { const t = FL(); return { x: lerp(OX + (c - r) * HW, TOX + c * TS * SP, t), y: lerp(OY + (c + r) * HH, TOY + r * TS * SP, t) }; };
  const spread = () => lerp(1, SP, FL());
  const TOY_DRESS = {
    pal: PAL, ground: '#8cc56b', side: ['#8d6e63', '#6d4c41'], lots: ['#93cb72', '#86bf65'],
    clouds: '#fff', tree: (x, y) => `<rect x="${x - 2}" y="${y - 10}" width="4" height="10" fill="#6d4c41"/><circle cx="${x}" cy="${y - 16}" r="9" fill="#43a047"/><circle cx="${x - 3}" cy="${y - 19}" r="4" fill="#66bb6a"/>`,
    windows: '#fff59d', roof: () => '', road: '#a3afbb'
  };

  function blockCity(id, name, D) {
    SDT.define('theme', id, {
      name, dark: false, viewBox: [640, 372],
      center: cityCenter,
      /* The city grows with the level: the canvas fits the grid (7×4 is the original 640×372). */
      grid(c, r) { GC = c; GR = r; OX = r * HW + 34; const t = FL(); VBW = lerp(OX + c * HW + 34, 68 + (c - 1) * TS * SP + TS, t); VBH = lerp(OY + (c + r - 1) * HH + 28, 76 + (r - 1) * TS * SP + TS, t); this.viewBox = [VBW, VBH]; },
      /* Labels draw in a final layer so taller buildings never hide them. */
      label(c, r, text, dy) { const { x, y } = cityCenter(c, r); return `<text class="blabel" x="${x}" y="${y + 26 + 6 * FL() + (dy || 0)}" text-anchor="middle">${SDT.esc(text)}</text>`; },
      order: (c, r) => c + r,
      background(cols, rows) {
        const q = (u, v) => { const p = cityCenter(u, v); return [p.x, p.y]; };
        const T = q(-0.62, -0.62), R = q(cols - 0.38, -0.62), B = q(cols - 0.38, rows - 0.38), L = q(-0.62, rows - 0.38);
        const d = 16 * (1 - FL());
        let s = `<rect x="0" y="0" width="${VBW}" height="${VBH}" fill="${D.sky || 'var(--sky)'}"/>`;
        if (D.backdrop) s += D.backdrop({ W: VBW, H: VBH, T, R, B, L, t: FL() });
        s += `<g class="clouds"><ellipse cx="80" cy="40" rx="34" ry="12" fill="${D.clouds}" opacity=".8"/><ellipse cx="104" cy="34" rx="22" ry="11" fill="${D.clouds}" opacity=".8"/><ellipse cx="${VBW - 80}" cy="${VBH - 72}" rx="40" ry="12" fill="${D.clouds}" opacity=".6"/></g>`;
        s += `<polygon points="${L[0]},${L[1]} ${B[0]},${B[1]} ${B[0]},${B[1] + d} ${L[0]},${L[1] + d}" fill="${D.side[0]}"/>`;
        s += `<polygon points="${B[0]},${B[1]} ${R[0]},${R[1]} ${R[0]},${R[1] + d} ${B[0]},${B[1] + d}" fill="${D.side[1]}"/>`;
        if (D.lip && d > 1) s += `<polygon points="${L[0]},${L[1]} ${B[0]},${B[1]} ${B[0]},${B[1] + 4} ${L[0]},${L[1] + 4}" fill="${D.lip}"/><polygon points="${B[0]},${B[1]} ${R[0]},${R[1]} ${R[0]},${R[1] + 4} ${B[0]},${B[1] + 4}" fill="${D.lip}" opacity=".8"/>`;
        s += `<polygon points="${T.join(',')} ${R.join(',')} ${B.join(',')} ${L.join(',')}" fill="${D.ground}"/>`;
        if (D.groundDeco) s += D.groundDeco(cityCenter, cols, rows, FL());
        if (D.paths) s += D.paths(cityCenter, cols, rows, FL());
        const trees = [[-0.7, rows - 0.4], [cols - 0.3, -0.6], [cols / 2 - 0.3, -0.8], [cols - 0.2, rows - 0.6]];
        trees.forEach(([c, r], i) => { const p = cityCenter(c, r); s += D.tree(p.x, p.y, i); });
        return s;
      },
      lot(c, r, cls) {
        const alt = (c + r) % 2 ? D.lots[0] : D.lots[1], k = 0.46 / spread() * lerp(1, 1.2, FL());
        const pts = [[c - k, r - k], [c + k, r - k], [c + k, r + k], [c - k, r + k]].map(([u, v]) => { const p = cityCenter(u, v); return p.x + ',' + p.y; }).join(' ');
        return `<polygon class="lot ${cls}" data-c="${c}" data-r="${r}" points="${pts}" fill="${alt}"/>`;
      },
      road(a, b, status, pts, lanes) {
        const P = (pts || [cityCenter(a.c, a.r), cityCenter(b.c, b.r)]).map(p => `${p.x},${p.y}`).join(' ');
        if (D.roadDraw) return D.roadDraw(P, status, lanes || 1);
        const col = status === 'down' ? '#ef5350' : (status === 'trace' ? '#43a047' : status === 'hot' ? '#ff8a65' : D.road);
        return `<g class="road ${status}"><polyline points="${P}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` +
          `<polyline class="flow" points="${P}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 9" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      },
      building(c, r, kind, label, status, sub, id) {
        const comp = SDT.get('component', kind) || {};
        const cat = comp.cat || 'service';
        const [top, left, right] = D.pal[cat] || D.pal.service;
        const t = FL(), h = ((D.height || HEIGHT)[cat] || 24) * (1 - t * (D.body ? 0.85 : 0.92));
        const { x, y } = cityCenter(c, r);
        const k0 = 0.26 / spread(), P = (u, v) => cityCenter(c + u, r + v), fT = P(-k0, -k0), fR = P(k0, -k0), fB = P(k0, k0), fL = P(-k0, k0);
        const up = p => `${p.x},${p.y - h}`, at = p => `${p.x},${p.y}`;
        const topPts = [fT, fR, fB, fL].map(up).join(' ');
        let s = `<g class="bldg ${status || ''}" data-id="${id}" data-c="${c}" data-r="${r}">`;
        const ry = 13 + 15 * t, hy = 22 + 14 * t;
        s += `<ellipse cx="${x}" cy="${y + 4 * (1 - t)}" rx="30" ry="${ry}" fill="rgba(0,0,0,.14)"/>`;
        if (status === 'handled') s += `<ellipse class="halo" cx="${x}" cy="${y}" rx="44" ry="${hy}" fill="none" stroke="#43a047" stroke-width="3"/>`;
        if (status === 'down') s += `<ellipse class="halo" cx="${x}" cy="${y}" rx="44" ry="${hy}" fill="none" stroke="#e53935" stroke-width="3"/>`;
        if (D.body) s += D.body({ c, r, kind, cat, x, y, t, status, P: (u, v) => cityCenter(c + u / spread(), r + v / spread()) });
        else {
        s += `<polygon points="${at(fL)} ${at(fB)} ${up(fB)} ${up(fL)}" fill="${left}"/>`;
        s += `<polygon points="${at(fB)} ${at(fR)} ${up(fR)} ${up(fB)}" fill="${right}"/>`;
        if ((cat === 'service' || cat === 'gateway') && t < 0.5) {
          for (let i = 0; i < 2; i++) {
            const wy = y - h + 10 + i * 11;
            s += `<polygon points="${x - 22},${wy - 2} ${x - 12},${wy + 3} ${x - 12},${wy + 9} ${x - 22},${wy + 4}" fill="${D.windows}" opacity=".9"/>`;
            s += `<polygon points="${x + 12},${wy + 3} ${x + 22},${wy - 2} ${x + 22},${wy + 4} ${x + 12},${wy + 9}" fill="${D.windows}" opacity=".75"/>`;
          }
        }
        if (D.front && t < 0.5) s += D.front(cat, kind, x, y, h, fL, fB, fR);
        s += `<polygon points="${topPts}" fill="${top}"/>`;
        s += `<polygon points="${topPts}" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.5"/>`;
        s += SDT.iconAt(SDT.catIcon(kind), x, y - h, 14, left);
        s += D.roof(cat, kind, x, y - h, t, status);
        }
        if (status === 'down') s += `<g class="smoke"><circle cx="${x + 6}" cy="${y - h - 16}" r="7" fill="#607d8b" opacity=".7"/><circle cx="${x + 14}" cy="${y - h - 28}" r="9" fill="#78909c" opacity=".5"/></g>`;
        if (status === 'warn') s += `<g class="badge"><circle cx="${x + 26}" cy="${y - h - 10}" r="9" fill="#ffca28" stroke="#fff" stroke-width="2"/><text x="${x + 26}" y="${y - h - 6}" text-anchor="middle" font-size="12" font-weight="800" fill="#6d4c00">!</text></g>`;
        if (status === 'selected' && !D.body) s += `<polygon class="sel" points="${topPts}" fill="none" stroke="#ff6b57" stroke-width="3"/>`;
        return s + '</g>';
      }
    });
  }
  blockCity('city', 'Toy block city', TOY_DRESS);

  /* Prescryptive's pharmacy town: mint lawns and white clinics, a green pharmacy cross on
     every service, striped awnings on the outside partners, pill-capsule caches, record
     vaults with a lock, and hedges with little flowers instead of round trees.
     No red cross: that emblem is protected; pharmacies use the green one. */
  const RXPAL = {
    external: ['#fdf6f0', '#f3d7c4', '#e8bfa5'], edge: ['#b9dcf5', '#5d9fd6', '#467fb3'],
    gateway: ['#cfd3f3', '#7986cb', '#5c6bc0'], service: ['#f7fbfa', '#d3e9e4', '#b6d8d0'],
    data: ['#fff1c9', '#f2c464', '#d9a640'], cache: ['#ffd6dc', '#f28da0', '#d86a80'],
    queue: ['#e7d4f3', '#b388d6', '#9467bd'], ops: ['#dde6ea', '#9fb2bc', '#7f949f'],
    blob: ['#ffe6c7', '#f6ad55', '#dd8f35'], realtime: ['#c9f1f2', '#4fc3c9', '#2aa6ad']
  };
  const cross = (x, y, k, col) => `<path d="M${x - k} ${y - 3 * k} h${2 * k} v${2 * k} h${2 * k} v${2 * k} h${-2 * k} v${2 * k} h${-2 * k} v${-2 * k} h${-2 * k} v${-2 * k} h${2 * k}z" fill="${col}" stroke="#fff" stroke-width="1.2"/>`;
  blockCity('rxcity', 'Pharmacy town', {
    pal: RXPAL, ground: '#a8dcc0', side: ['#7fa89a', '#5f8a7c'], lots: ['#b6e4cb', '#a2d6ba'], road: '#b4c4c4',
    clouds: '#fff', windows: '#c8f1e6',
    tree: (x, y, i) => `<rect x="${x - 11}" y="${y - 12}" width="22" height="12" rx="6" fill="#4caf7d"/><rect x="${x - 8}" y="${y - 16}" width="16" height="8" rx="4" fill="#66c995"/><circle cx="${x - 5}" cy="${y - 11}" r="1.8" fill="${['#ffd54f', '#f48fb1', '#fff'][i % 3]}"/><circle cx="${x + 4}" cy="${y - 7}" r="1.8" fill="${['#f48fb1', '#fff', '#ffd54f'][i % 3]}"/>`,
    /* A storefront: a striped awning on partners and a green cross sign on every service. */
    front(cat, kind, x, y, h, fL, fB) {
      if (cat === 'external' && kind !== 'internet') {
        const ax = fL.x, ay = fL.y - h * 0.62, bx = fB.x, by = fB.y - h * 0.62;
        return `<polygon points="${ax},${ay} ${bx},${by} ${bx + 4},${by + 7} ${ax + 4},${ay + 7}" fill="#26a69a"/><polygon points="${(ax + bx) / 2},${(ay + by) / 2} ${bx},${by} ${bx + 4},${by + 7} ${(ax + bx) / 2 + 4},${(ay + by) / 2 + 7}" fill="#fff" opacity=".85"/>`;
      }
      return '';
    },
    roof(cat, kind, x, y, t, status) {
      const lift = 18 * (1 - t);
      if (cat === 'service') return `<g class="rxsign"><line x1="${x + 20}" y1="${y + 2}" x2="${x + 20}" y2="${y - lift}" stroke="#90a4ae" stroke-width="2"/>${cross(x + 20, y - lift - 1, 3.2, status === 'down' ? '#9e9e9e' : '#1fa463')}</g>`;
      if (cat === 'cache') return `<g transform="translate(${x - 20} ${y - 6 - 6 * (1 - t)}) rotate(-25)"><rect x="-9" y="-4" width="18" height="8" rx="4" fill="#fff" stroke="#d86a80" stroke-width="1.2"/><rect x="0" y="-4" width="9" height="8" rx="4" fill="#f28da0"/></g>`;
      if (cat === 'data') return `<g><rect x="${x + 14}" y="${y - 8 - 4 * (1 - t)}" width="10" height="8" rx="1.5" fill="#8d6e63"/><path d="M${x + 16} ${y - 8 - 4 * (1 - t)} v-3 a3 3 0 0 1 6 0 v3" fill="none" stroke="#8d6e63" stroke-width="1.6"/></g>`;
      if (kind === 'internet') return `<g>${cross(x + 20, y - 6 - 8 * (1 - t), 2.6, '#1fa463')}</g>`;
      return '';
    }
  });
  /* ---------- The system circuit: the toy town's lawn, each part drawn as what it is ----------
     Every part sits on a white pad with a rim in its colour. Links are circuit lanes: a slate bed
     the requirement lines run along. Moving pieces carry c-* classes that .bldg.use animates
     (js/fx.js adds .use when a request reaches the part). */
  const CC = { client: '#5b5be6', edge: '#3ba3f2', gateway: '#7c6cf0', service: '#22b39c', data: '#f2a33a', cache: '#e5484d', queue: '#a05cd6', blob: '#ff7a5c', realtime: '#2cc0de', ops: '#6b7a99', external: '#e08a35' };
  SDT.partColor = kind => { const c = (SDT.get('component', kind) || {}).cat; return kind === 'internet' ? CC.client : CC[c] || CC.service; };
  const W3 = ['#ffffff', '#c9d1dc', '#dde3ea'];
  function circuitBody(o) {
    const { kind, cat, x, t, status, P } = o, k = 1 - t * 0.85, col = kind === 'internet' ? '#c94230' : SDT.partColor(kind);
    const G = (u, v, z) => { const p = P(u, v); return [p.x, p.y - z * k]; };
    const pts = a => a.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
    const box = (u0, v0, u1, v1, z0, z1, c, cls) => `<g${cls ? ` class="${cls}"` : ''}><polygon points="${pts([G(u0, v1, z0), G(u1, v1, z0), G(u1, v1, z1), G(u0, v1, z1)])}" fill="${c[1]}"/><polygon points="${pts([G(u1, v1, z0), G(u1, v0, z0), G(u1, v0, z1), G(u1, v1, z1)])}" fill="${c[2]}"/><polygon points="${pts([G(u0, v0, z1), G(u1, v0, z1), G(u1, v1, z1), G(u0, v1, z1)])}" fill="${c[0]}"/></g>`;
    const faceU = (u, v0, v1, z0, z1) => pts([G(u, v0, z0), G(u, v1, z0), G(u, v1, z1), G(u, v0, z1)]);
    const faceV = (v, u0, u1, z0, z1) => pts([G(u0, v, z0), G(u1, v, z0), G(u1, v, z1), G(u0, v, z1)]);
    let s = box(-0.36, -0.36, 0.36, 0.36, 0, 4, W3);
    s += `<polygon class="rim" points="${pts([G(-0.36, -0.36, 4), G(0.36, -0.36, 4), G(0.36, 0.36, 4), G(-0.36, 0.36, 4)])}" fill="none" stroke="${status === 'selected' ? '#ff6b57' : col}" stroke-width="${status === 'selected' ? 4 : 2.5}"/>`;
    if (kind === 'internet') {
      /* The Client is your app (Dec 4): the API app's red phone, standing on its pad, with its header and buttons. */
      const RED = ['#ef6b56', '#a33a2a', '#c94230'];
      s += box(-0.04, -0.22, 0.05, 0.22, 4, 50, RED);
      s += `<polygon class="c-screen" points="${faceU(0.052, -0.18, 0.18, 8, 41)}" fill="#ffffff"/>`;
      s += `<polygon points="${faceU(0.053, -0.18, 0.18, 36, 41)}" fill="#c94230"/>`;
      [[30, 0.2], [22, 0.26], [14, 0.16]].forEach(([z, w], i) => { s += `<polygon points="${faceU(0.054, -0.13, -0.13 + w, z - 4, z)}" fill="${i ? '#1d2a3a' : '#3b82f6'}"/>`; });
      const sp = G(0.052, 0, 45.5); s += `<circle cx="${sp[0]}" cy="${sp[1]}" r="1.6" fill="#ffd0c8"/>`;
    } else if (cat === 'external') {
      s += box(-0.22, -0.22, 0.22, 0.22, 4, 24, ['#fff3e0', '#e8bfa5', '#f3d7c4']);
      s += `<polygon points="${faceV(0.222, -0.22, 0.22, 16, 22)}" fill="${col}"/>`;
      const tp = G(0, 0, 24); s += SDT.iconAt(SDT.catIcon(kind), tp[0], tp[1], 13, col);
    } else if (cat === 'edge') {
      s += box(-0.06, -0.06, 0.06, 0.06, 4, 12, W3);
      const [gx, gy] = G(0, 0, 27);
      s += `<g class="c-globe"><circle cx="${gx}" cy="${gy}" r="14" fill="#4ea8f5"/><ellipse cx="${gx}" cy="${gy}" rx="14" ry="5" fill="none" stroke="#ddf0ff" stroke-width="1.5"/><ellipse class="c-mer" cx="${gx}" cy="${gy}" rx="6" ry="14" fill="none" stroke="#ddf0ff" stroke-width="1.5"/><path d="M${gx - 12} ${gy - 7}h24M${gx - 12} ${gy + 7}h24" stroke="#ddf0ff" stroke-width="1"/><ellipse cx="${gx - 5}" cy="${gy - 6}" rx="4" ry="2.5" fill="#fff" opacity=".5"/></g>`;
      s += `<circle class="c-shield" cx="${gx}" cy="${gy}" r="20" fill="none" stroke="#9fd3ff" stroke-width="3" opacity="0"/>`;
    } else if (cat === 'gateway') {
      const PIL = ['#ffffff', '#6a5ad8', '#8d80f2'];
      s += `<polygon class="c-beam" points="${faceV(0, -0.15, 0.15, 6, 30)}" fill="#c7bfff" opacity="0"/>`;
      s += box(-0.25, -0.05, -0.15, 0.05, 4, 34, PIL) + box(0.15, -0.05, 0.25, 0.05, 4, 34, PIL);
      s += box(-0.25, -0.05, 0.25, 0.05, 30, 36, ['#d9d2ff', '#5a47b0', '#7563cf']);
      const a = G(-0.15, 0.07, 16), b = G(0.24, 0.07, 16);
      s += `<g class="c-arm"><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width="5" stroke-linecap="round"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#7c6cf0" stroke-width="5" stroke-dasharray="5 5"/></g>`;
    } else if (cat === 'service') {
      const TEAL = kind === 'worker' ? ['#b9d8f7', '#3a78b8', '#4f93d6'] : ['#9feadc', '#159482', '#1fb09a'];
      s += box(-0.26, -0.18, 0.26, 0.18, 4, 26, TEAL);
      for (let i = 1; i < 6; i++) { const u = -0.26 + i * 0.52 / 6, a = G(u, 0.18, 6), b = G(u, 0.18, 24); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${TEAL[1]}" stroke-width="1.2" opacity=".7"/>`; }
      const tp = G(0, 0, 30);
      s += `<g class="c-lid">${box(-0.27, -0.19, 0.27, 0.19, 26, 29, [kind === 'worker' ? '#dcecfb' : '#c8f5ec', TEAL[1], TEAL[2]])}<text x="${tp[0]}" y="${tp[1] + 3}" text-anchor="middle" font-size="9" font-weight="800" fill="${TEAL[1]}">{ }</text></g>`;
      const gp = G(0.262, 0, 15); s += `<circle class="c-gear" cx="${gp[0]}" cy="${gp[1]}" r="5.5" fill="none" stroke="#e7fffa" stroke-width="2.4" stroke-dasharray="2.5 2"/>`;
    } else if (cat === 'data') {
      const b = G(0, 0, 4), top = G(0, 0, 34), rx = 17, ry = 8;
      s += `<ellipse cx="${b[0]}" cy="${b[1]}" rx="${rx}" ry="${ry}" fill="#d9822a"/><rect x="${b[0] - rx}" y="${top[1]}" width="${rx * 2}" height="${b[1] - top[1]}" fill="#f2a33a"/>`;
      [0.25, 0.55].forEach((f, i) => { const yy = b[1] - (b[1] - top[1]) * f; s += `<path class="c-band" style="animation-delay:${(1 - i) * 0.15}s" d="M${b[0] - rx} ${yy}a${rx} ${ry} 0 0 0 ${rx * 2} 0v-6a${rx} ${ry} 0 0 1 ${-rx * 2} 0z" fill="#fff4e0"/>`; });
      s += `<ellipse cx="${top[0]}" cy="${top[1]}" rx="${rx}" ry="${ry}" fill="#ffc77d"/><ellipse cx="${top[0]}" cy="${top[1]}" rx="${rx * 0.55}" ry="${ry * 0.5}" fill="#ffe2b8"/>`;
      if (kind === 'nosql') s += `<ellipse cx="${b[0]}" cy="${(b[1] + top[1]) / 2}" rx="30" ry="9" fill="none" stroke="#ffb866" stroke-width="1.6"/><circle class="c-region" cx="${b[0] - 28}" cy="${(b[1] + top[1]) / 2 + 3}" r="2.8" fill="#ffe0b2"/><circle class="c-region" cx="${b[0] + 24}" cy="${(b[1] + top[1]) / 2 - 5}" r="2.8" fill="#ffe0b2"/>`;
      if (kind === 'sql') s += `<path d="M${top[0] - 8} ${top[1] - 1}h16M${top[0]} ${top[1] - 4}v6" stroke="#d9822a" stroke-width="1.4"/>`;
      if (kind === 'searchidx') s += `<circle cx="${b[0] + 14}" cy="${top[1] + 4}" r="6" fill="#fff" stroke="#d9822a" stroke-width="2.2"/><path d="M${b[0] + 18} ${top[1] + 8}l5 5" stroke="#d9822a" stroke-width="2.6" stroke-linecap="round"/>`;
    } else if (cat === 'cache') {
      s += box(-0.27, -0.05, 0.27, 0.05, 4, 24, ['#ff9a9a', '#c73a3f', '#e5484d']);
      [-0.18, 0, 0.18].forEach(u => { s += `<polygon class="c-chip" points="${faceV(0.052, u - 0.07, u + 0.07, 10, 20)}" fill="#3a1416"/>`; });
      for (let i = 0; i < 9; i++) { const u = -0.24 + i * 0.06; s += `<polygon points="${faceV(0.052, u, u + 0.03, 5, 8)}" fill="#f5c542"/>`; }
    } else if (cat === 'queue') {
      s += box(-0.28, -0.1, 0.28, 0.1, 4, 16, ['#e3ccf5', '#7e3fb0', '#a05cd6']);
      [-0.17, 0, 0.17].forEach((u, i) => { s += box(u - 0.05, -0.04, u + 0.05, 0.04, 16, 19, ['#ffffff', '#cfc4dc', '#e6dff0'], `c-env" style="animation-delay:${i * 0.12}s`); });
      if (kind === 'topic') [-0.08, 0, 0.08].forEach(v => { const a = G(0.28, v, 10), b2 = G(0.34, v + v, 10); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b2[0]}" y2="${b2[1]}" stroke="#7e3fb0" stroke-width="3" stroke-linecap="round"/>`; });
    } else if (cat === 'blob') {
      s += box(-0.22, -0.22, 0.22, 0.22, 4, 40, W3);
      for (let r = 0; r < 4; r++) { const z0 = 8 + r * 8;
        [[-0.19, -0.02], [0.02, 0.19]].forEach(([u0, u1], j) => { s += `<polygon points="${faceV(0.222, u0, u1, z0, z0 + 5)}" fill="#ff9b80"/>`; const lp = G(u1 - 0.025, 0.223, z0 + 2.5); s += `<circle class="c-led" style="animation-delay:${((3 - r) * 0.08 + j * 0.04).toFixed(2)}s" cx="${lp[0]}" cy="${lp[1]}" r="1.6" fill="#3bd48e"/>`; });
        s += `<polygon points="${faceU(0.222, -0.19, 0.19, z0, z0 + 5)}" fill="#ffb4a0"/>`; }
    } else if (cat === 'realtime') {
      s += box(-0.03, -0.03, 0.03, 0.03, 4, 38, ['#ffffff', '#1f9cb8', '#2cc0de']);
      const tp = G(0, 0, 40); s += `<circle cx="${tp[0]}" cy="${tp[1]}" r="4" fill="#2cc0de"/>`;
      [0, 1].forEach(i => { s += `<ellipse class="c-wave" style="animation-delay:${i * 0.9}s" cx="${tp[0]}" cy="${tp[1]}" rx="18" ry="8" fill="none" stroke="#2cc0de" stroke-width="2"/>`; });
    } else if (cat === 'ops') {
      s += box(-0.03, -0.03, 0.03, 0.03, 4, 14, W3) + box(-0.03, -0.2, 0.03, 0.2, 14, 38, W3);
      s += `<polygon points="${faceU(0.032, -0.18, 0.18, 16, 36)}" fill="#233046"/>`;
      const hb = [[-0.16, 26], [-0.06, 26], [-0.03, 32], [0.01, 19], [0.04, 29], [0.07, 26], [0.16, 26]].map(([v, z]) => G(0.034, v, z));
      s += `<polyline class="c-beat" points="${pts(hb)}" fill="none" stroke="#57e0a6" stroke-width="1.8" stroke-linejoin="round"/>`;
    }
    return s;
  }
  /* What lies around the board (deep space with stars, or falling code) is painted by CSS behind the
     map (.board-wrap:has(svg.board.circuit…)), once, so redraws and walks stay quick. The map itself
     only adds a soft glow under the board. */
  const glowUnder = col => ({ W, H }) => `<defs><radialGradient id="cz-under-${col.slice(1)}"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs><ellipse cx="${W / 2}" cy="${H * 0.62}" rx="${W * 0.55}" ry="${H * 0.32}" fill="url(#cz-under-${col.slice(1)})"/>`;
  const spaceBackdrop = glowUnder('#5ee0c0'), codeBackdrop = glowUnder('#2fbf71');
  SDT.circuitDress = {
    body: circuitBody,
    lip: '#79b85a', side: ['#9a7656', '#7b5a40'],
    backdrop: spaceBackdrop, sky: 'transparent',
    clouds: 'transparent', tree: () => '',
    /* Tufts of grass and a few flowers at the corners of the lots. */
    groundDeco(cc, cols, rows, t) {
      if (t > 0.9) return '';
      let s = '';
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const h = (c * 7 + r * 13) % 9; if (h > 2) continue;
        const p = cc(c + 0.42, r - 0.42);
        s += h === 0 ? `<g class="cz-flower"><circle cx="${p.x - 3}" cy="${p.y}" r="1.8" fill="#fff"/><circle cx="${p.x + 2}" cy="${p.y - 1}" r="1.8" fill="#ffd54f"/><circle cx="${p.x}" cy="${p.y + 2}" r="1.8" fill="#f48fb1"/></g>`
          : `<path d="M${p.x - 4},${p.y + 2}l2,-6l1.5,6l2,-7l1.5,7l2,-5l1,5" fill="none" stroke="#5ea845" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      return s;
    },
    height: { external: 44, edge: 40, gateway: 36, service: 30, data: 36, cache: 24, queue: 20, ops: 38, blob: 40, realtime: 42 },
    /* A circuit lane: a slate bed wide enough for every requirement line that runs along it. */
    roadDraw(P, status, n) {
      const w = 4 + Math.max(1, n) * 5.2, edge = status === 'down' ? '#e53935' : status === 'trace' ? '#2fbf71' : status === 'hot' ? '#ff8a65' : '#4b5869';
      return `<g class="road lane ${status}"><polyline points="${P}" fill="none" stroke="${edge}" stroke-width="${w + 4}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${P}" fill="none" stroke="#66768a" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    },
    pods: true
  };
  blockCity('circuit', 'System circuit', Object.assign({}, TOY_DRESS, SDT.circuitDress));
  SDT.get('theme', 'circuit').pods = true; SDT.get('theme', 'circuit').sky = 'transparent';
  blockCity('circuitcode', 'System circuit, code', Object.assign({}, TOY_DRESS, SDT.circuitDress, { backdrop: codeBackdrop }));
  SDT.get('theme', 'circuitcode').pods = true; SDT.get('theme', 'circuitcode').sky = 'transparent';
  /* ---------- C: Neon control room ---------- */
  const NEON = { external: '#ffffff', edge: '#38e1ff', gateway: '#8c9eff', service: '#5cffb0', data: '#ffd166', cache: '#ff7a90', queue: '#d08cff', ops: '#b0c4de', blob: '#ffb74d', realtime: '#4dd0e1' };
  let OVW = 640, OVH = 372;
  const opsCenter = (c, r) => ({ x: 62 + c * 86, y: 62 + r * 82 });
  SDT.define('theme', 'ops', {
    name: 'Control room', dark: true, viewBox: [640, 372],
    center: opsCenter,
    grid(c, r) { OVW = 124 + (c - 1) * 86; OVH = 126 + (r - 1) * 82; this.viewBox = [OVW, OVH]; },
    order: (c, r) => 0,
    background(cols, rows) {
      let s = `<rect x="0" y="0" width="${OVW}" height="${OVH}" fill="#0b1424"/>`;
      for (let x = 20; x < OVW; x += 43) s += `<line x1="${x}" y1="0" x2="${x}" y2="${OVH}" stroke="#15233a"/>`;
      for (let y = 14; y < OVH; y += 40) s += `<line x1="0" y1="${y}" x2="${OVW}" y2="${y}" stroke="#15233a"/>`;
      return s;
    },
    lot(c, r, cls) {
      const p = opsCenter(c, r);
      return `<rect class="lot ${cls}" data-c="${c}" data-r="${r}" x="${p.x - 38}" y="${p.y - 27}" width="76" height="54" rx="8" fill="#0e1a2e" stroke="#1f3350" stroke-dasharray="3 4"/>`;
    },
    road(a, b, status, pts) {
      const P = (pts || [opsCenter(a.c, a.r), opsCenter(b.c, b.r)]).map(p => `${p.x},${p.y}`).join(' ');
      const col = status === 'down' ? '#ff5c7a' : (status === 'hot' ? '#ffd166' : (status === 'trace' ? '#5cffb0' : '#38e1ff'));
      return `<g class="road ${status}"><polyline points="${P}" fill="none" stroke="${col}" stroke-opacity=".45" stroke-width="2" stroke-linejoin="round"/>` +
        `<polyline class="flow" points="${P}" fill="none" stroke="${col}" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    },
    building(c, r, kind, label, status, sub, id) {
      const comp = SDT.get('component', kind) || {};
      const col = status === 'down' ? '#ff5c7a' : (status === 'handled' ? '#5cffb0' : (status === 'warn' ? '#ffd166' : kind === 'internet' ? '#ff8a7a' : NEON[comp.cat] || '#5cffb0'));
      const { x, y } = opsCenter(c, r);
      let s = `<g class="bldg ${status || ''}" data-id="${id}" data-c="${c}" data-r="${r}">`;
      if (status === 'down' || status === 'handled') s += `<rect class="halo" x="${x - 42}" y="${y - 30}" width="84" height="60" rx="11" fill="none" stroke="${col}" stroke-width="2"/>`;
      s += `<rect x="${x - 37}" y="${y - 25}" width="74" height="50" rx="8" fill="${status === 'down' ? '#2a1020' : '#10213a'}" stroke="${col}" stroke-width="${status === 'selected' ? 3 : 1.5}"/>`;
      s += SDT.iconAt(SDT.catIcon(kind), x, y - 9, 13, col);
      s += `<text class="olabel" x="${x}" y="${y + 8}" text-anchor="middle" fill="#d6ecff">${SDT.esc(label)}</text>`;
      if (sub) s += `<text class="osub" x="${x}" y="${y + 20}" text-anchor="middle" fill="${col}">${SDT.esc(sub)}</text>`;
      return s + '</g>';
    }
  });

  /* Art themes: which board look is the main city view, which is the alternate
     view, and which page palette (body[data-art]) the UI uses. */
  SDT.define('artTheme', 'circuit', { name: 'System circuit: stars', main: 'circuit', alt: 'ops', page: 'toy', mainLabel: 'System', altLabel: 'Ops view' });
  SDT.define('artTheme', 'circuitcode', { name: 'System circuit: code', main: 'circuitcode', alt: 'ops', page: 'toy', mainLabel: 'System', altLabel: 'Ops view' });
  SDT.define('artTheme', 'toy', { name: 'Toy block city', main: 'city', alt: 'ops', page: 'toy', mainLabel: 'City', altLabel: 'Ops view' });
  SDT.define('artTheme', 'neon', { name: 'Neon control room', main: 'ops', alt: 'city', page: 'neon', mainLabel: 'Control room', altLabel: 'City view' });
  /* Prescryptive's look: chosen by the campaign, not listed in the options. */
  SDT.define('artTheme', 'rx', { name: 'Pharmacy town', main: 'rxcity', alt: 'ops', page: 'rx', mainLabel: 'Town', altLabel: 'Ops view', campaign: true });
})();
