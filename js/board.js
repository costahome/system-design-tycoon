/* Board renderer shared by Build and Launch. Asks the active theme to draw;
   the city view uses config.cityTheme, the ops view config.opsTheme.
   The grid size comes from the level (L.grid { cols, rows }); roads follow the
   streets between lots; the camera (SDT.board.view) zooms and pans. */
(function () {
  const E = SDT.engine;
  SDT.board = {
    COLS: 7, ROWS: 4, view: null, levelId: null, rot: 0, GC: 7, GR: 4,
    /* 0 = the live 3/4 city, 1 = straight overhead (city theme only). */
    flat: 0, _flatRaf: null,
    /* Tilt the camera to `to` over `ms`, redrawing each frame with draw(). Resolves when done. */
    flatTo(to, draw, ms) {
      const from = this.flat, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      cancelAnimationFrame(this._flatRaf);
      if (still || from === to) { this.flat = to; draw(); return Promise.resolve(); }
      const t0 = performance.now(), dur = ms || 650, ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      return new Promise(res => { const step = now => { const k = Math.min(1, (now - t0) / dur); this.flat = from + (to - from) * ease(k); draw(); if (k < 1) this._flatRaf = requestAnimationFrame(step); else res(); }; this._flatRaf = requestAnimationFrame(step); });
    },
    /* Rotation in quarter turns. Logical lots (c, r) never change; only where
       they are drawn does. disp maps logical → drawn, fromDisp drawn → logical. */
    disp(c, r) { let C = this.GC, R = this.GR; for (let k = 0; k < this.rot; k++) { [c, r] = [R - 1 - r, c]; [C, R] = [R, C]; } return { c, r }; },
    fromDisp(c, r) { const C0 = this.GC, R0 = this.GR, dims = [[C0, R0]]; for (let k = 0; k < this.rot; k++) dims.push([dims[k][1], dims[k][0]]);
      for (let k = this.rot; k > 0; k--) { const [, Rp] = dims[k - 1]; [c, r] = [r, Rp - 1 - c]; } return { c, r }; },
    rotate(d) { this.rot = (this.rot + d + 4) % 4; this.view = null; },
    /* A campaign with its own look (Prescryptive's pharmacy town) overrides the player's art choice while one of its levels is on. */
    art() { const C = SDT.campaignNow && SDT.campaignNow(); return (C && C.art && SDT.get('artTheme', C.art)) || SDT.get('artTheme', SDT.config.art) || SDT.get('artTheme', 'toy'); },
    /* view: 'main' | 'alt' | a theme id such as 'ops' */
    theme(view) {
      const a = this.art();
      const id = view === 'alt' ? a.alt : (view === 'main' || !view ? a.main : view);
      const T = SDT.get('theme', id) || SDT.get('theme', a.main);
      if (T.grid) T.grid(this.COLS, this.ROWS);
      return T;
    },
    size(L, S) {
      const g = E.gridOf(L, S || null);
      this.GC = g.cols; this.GR = g.rows;
      if (L && L.id !== this.levelId) { this.levelId = L.id; this.view = null; this.rot = 0; }
      this.COLS = this.rot % 2 ? this.GR : this.GC; this.ROWS = this.rot % 2 ? this.GC : this.GR;
    },
    /* The camera: a window onto the full canvas, kept inside it. */
    /* extraTop: room above the city for the Client's doors (requirement paths). */
    /* `aspect` (height / width) pads the frame with sky above and below, so a tall screen (the phone editor) is filled. */
    full(T) { const t = this.extraTop || 0, l = this.extraLeft || 0, rr = this.extraRight || 0, bb = this.extraBottom || 0, f = { x: -l, y: -t, w: T.viewBox[0] + l + rr, h: T.viewBox[1] + t + bb };
      if (this.aspect && f.h / f.w < this.aspect) { const h = f.w * this.aspect; f.y -= (h - f.h) / 2; f.h = h; }
      return f; },
    cam(T) {
      const f = this.full(T), v = this.view;
      if (!v) return f;
      const w = Math.min(f.w, Math.max(f.w / 6, v.w)), h = w * f.h / f.w;
      return { x: Math.max(f.x, Math.min(f.x + f.w - w, v.x)), y: Math.max(f.y, Math.min(f.y + f.h - h, v.y)), w, h };
    },
    zoomed(T) { const c = this.cam(T); return c.w < this.full(T).w - 1; },
    vbStr(T) { const c = this.cam(T); return `${c.x} ${c.y} ${c.w} ${c.h}`; },
    /* Roads run along the streets between lots: a shortest path over lot
       corners, with a small cost for each turn. Each link is its own road, so
       a street another road already uses costs extra: two links from one
       building leave by different streets instead of merging into one. When
       a street must be shared, the later road runs in its own lane beside it. */
    route(T, a, b, used) {
      const C = this.COLS, R = this.ROWS, key = (i, j) => i + ',' + j;
      const corners = n => [[n.c, n.r], [n.c + 1, n.r], [n.c, n.r + 1], [n.c + 1, n.r + 1]];
      const goal = new Set(corners(b).map(([i, j]) => key(i, j)));
      const best = {}, q = [];
      corners(a).forEach(([i, j]) => { q.push({ i, j, d: -1, cost: 0, path: [[i, j]] }); });
      let hit = null;
      while (q.length) {
        q.sort((x, y) => x.cost - y.cost);
        const cur = q.shift(), k = key(cur.i, cur.j) + '|' + cur.d;
        if (best[k] != null && best[k] <= cur.cost) continue;
        best[k] = cur.cost;
        if (goal.has(key(cur.i, cur.j))) { hit = cur; break; }
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([di, dj], d) => {
          const i = cur.i + di, j = cur.j + dj;
          if (i < 0 || j < 0 || i > C || j > R) return;
          const ek = [key(cur.i, cur.j), key(i, j)].sort().join('-');
          const step = 1 + (used[ek] ? 2.5 * used[ek] : 0) + (cur.d >= 0 && cur.d !== d ? 0.6 : 0);
          q.push({ i, j, d, cost: cur.cost + step, path: cur.path.concat([[i, j]]) });
        });
      }
      const path = hit ? hit.path : [];
      let lane = 0;
      for (let k = 1; k < path.length; k++) { const ek = [key(...path[k - 1]), key(...path[k])].sort().join('-'); lane = Math.max(lane, used[ek] || 0); }
      for (let k = 1; k < path.length; k++) { const ek = [key(...path[k - 1]), key(...path[k])].sort().join('-'); used[ek] = (used[ek] || 0) + 1; }
      /* Its own lane: the whole road shifts sideways a road's width per road already on its streets. */
      const sh = lane ? (lane % 2 ? 1 : -1) * Math.ceil(lane / 2) * 9 : 0;
      const pts = [T.center(a.c, a.r)].concat(path.map(([i, j]) => T.center(i - 0.5, j - 0.5)), [T.center(b.c, b.r)]);
      return sh ? pts.map((p, k) => (k === 0 || k === pts.length - 1) ? p : Object.assign({}, p, { x: p.x + sh * 0.6, y: p.y + sh * 0.8 })) : pts;
    },
    /* The clients' side: a blue area outside the system, across the API boundary from the Client,
       on whichever edge of the board the Client is nearest. Customers wander there until you pick one.
       Returns the area's corners, the boundary line, where each customer stands and the edge's angle. */
    clientZone(T, cl, n) {
      const C = this.COLS, R = this.ROWS, d = [['left', cl.c], ['top', cl.r], ['right', C - 1 - cl.c], ['bottom', R - 1 - cl.r]].sort((a, b) => a[1] - b[1])[0][0];
      /* u runs along the board's edge (in lots), v outward from the seam. The strip is the same ground as the board, one more band of it. */
      const len = d === 'left' || d === 'right' ? R : C, Dz = 2.24, gate = d === 'left' || d === 'right' ? cl.r : cl.c;
      const at = (u, v) => d === 'left' ? T.center(-0.62 - v, u) : d === 'top' ? T.center(u, -0.62 - v) : d === 'right' ? T.center(C - 0.38 + v, u) : T.center(u, R - 0.38 + v);
      const poly = [at(-0.62, 0), at(len - 0.38, 0), at(len - 0.38, Dz), at(-0.62, Dz)];
      const tiles = []; for (let u = 0; u < len; u++) for (const v of [0.62, 1.62]) { const k = 0.44; tiles.push({ pts: [at(u - k, v - k), at(u + k, v - k), at(u + k, v + k), at(u - k, v + k)], alt: (u + (v > 1 ? 1 : 0)) % 2 }); }
      /* Customers spread along the strip, alternating near and far so neighbouring signs don't overlap. */
      /* One line down the middle of the strip; only when there are more customers than lots do they step into two rows. */
      /* The CLIENTS label keeps the end away from the gate; on the near (front) edges people stand further out so their signs don't cover the system. */
      const lblLow = gate >= len / 2, lo = lblLow ? 1.1 : 0.2, hi = lblLow ? len - 0.8 : len - 1.6, far = d === 'right' || d === 'bottom' ? 0.6 : 0;
      const two = n > len - 1, spots = []; for (let k = 0; k < n; k++) spots.push(at(lo + Math.max(0, hi - lo) * (n > 1 ? k / (n - 1) : 0.5), (two ? (k % 2 ? 1.55 : 0.7) : 1.12) + far));
      const a0 = poly[0], a1 = poly[1]; let ang = Math.atan2(a1.y - a0.y, a1.x - a0.x) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
      const lu = gate < len / 2 ? len * 0.72 : len * 0.28, end = gate < len / 2 ? len - 0.75 : -0.05;
      const ev0 = a1.y < a0.y ? a1.x - a0.x : a0.x - a1.x; /* the neighbour behind sits this way; signs lean the other way so they never cover a face */
      return { side: d, poly, tiles, spots, ang, at, len, gate, Dz, signLeft: ev0 > 0, apiAt: at(lu, 0), labelAt: at(end, Dz - 0.32) };
    },
    /* Where the customers stand: an arc on the ground around the Customers building, front first. */
    crowdSpots(p, n) {
      /* A queue outside the city: people lining up beside the Customers building, down and to the left, signs held out to the left. */
      const out = [];
      for (let k = 0; k < n; k++) out.push({ x: p.x - 34 - k * 14, y: p.y + 6 + k * 25 });
      return out;
    },
    /* How far a walk tilts: straight overhead, except in the system circuit, whose parts only read at a tilt. */
    walkFlat(view, tilt) { return this.theme(view).pods ? tilt : 1; },
    still() { return matchMedia('(prefers-reduced-motion: reduce)').matches; },
    /* A pod with a person inside, centred on 0,0 (a glow underneath in the requirement's colour). */
    podArt(col, shirt, skin) {
      return `<ellipse cx="0" cy="8" rx="17" ry="5" fill="${col}" opacity=".55"/><ellipse cx="0" cy="0" rx="16" ry="7.4" fill="#fff" stroke="#1d2a3a" stroke-opacity=".25"/><path d="M-16,0 A16,7.4 0 0 0 16,0 L14,1.6 A14,5.8 0 0 1 -14,1.6 Z" fill="${col}"/><rect x="-3.6" y="-6.5" width="7.2" height="6.5" rx="3" fill="${shirt || '#ef6c8a'}"/><circle cx="0" cy="-9" r="3.8" fill="${skin || '#f1c9a5'}"/><ellipse cx="0" cy="-5.5" rx="8.6" ry="8" fill="#cfefff" opacity=".5" stroke="#fff"/>`;
    },
    /* An arrowhead at fraction t along a polyline, pointing the way it runs ('both': a pair back to back). */
    chevron(pts, t, col, how, cls) {
      if (!pts || pts.length < 2) return '';
      const seg = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); tot += d; }
      let want = tot * t, i = 0; while (i < seg.length - 1 && want > seg[i]) { want -= seg[i]; i++; }
      const a = pts[i], b = pts[i + 1], f = seg[i] ? want / seg[i] : 0, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      const tri = (dx, dy, rot, z) => `<path d="M${-6 * z} ${-7 * z} L${9 * z} 0 L${-6 * z} ${7 * z} Z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) translate(${dx} ${dy}) rotate(${rot})" fill="${col}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`;
      /* one-way →; request and reply ⇄ (a big arrow out, a small one back beside it); two-way stream ↔ (a shaft with heads at both ends) */
      const shaft = `<path d="M-14 0 L14 0" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})" stroke="${col}" stroke-width="5" stroke-linecap="round"/>`;
      return `<g class="chev ${cls || ''}">${how === 'both' ? shaft + tri(16, 0, 0, 1) + tri(-16, 0, 180, 1) : how === 'rr' ? tri(4, -6, 0, 1.05) + tri(-2, 8, 180, 0.72) : tri(0, 0, 0, 1.2)}</g>`;
    },
    /* A line shifted sideways by d (screen units), so several can share one road. */
    offsetLine(pts, d) {
      if (!d || pts.length < 2) return pts;
      const nrm = (p, q) => { const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; };
      return pts.map((p, i) => { const a = nrm(pts[Math.max(0, i - 1)], pts[Math.max(1, i)]), b = nrm(pts[Math.min(pts.length - 2, i)], pts[Math.min(pts.length - 1, i + 1)]);
        let nx = a.x + b.x, ny = a.y + b.y; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; return { x: p.x + nx * d, y: p.y + ny * d }; });
    },
    draw(el, ui, opts) {
      opts = opts || {};
      const L = ui.L, S = ui.S;
      this.size(L, S);
      const T = this.theme(opts.view || ui.view);
      const nodes = E.nodes(L, S).map(n => Object.assign({}, n, this.disp(n.c, n.r)));
      const ev = opts.ev || E.evaluate(L, S);
      /* Make room above the city for the Client's doors. */
      let zone = null; this.lastZone = null;
      { const cl = nodes.find(n => n.id === 'internet'); this.extraTop = 0; this.extraLeft = 0; this.extraRight = 0; this.extraBottom = 0;
        if (E.pathMode(S) && cl && T.center && !opts.noDoors) { const n = E.buildable(L, S).filter(f => E.inScope(S, f)).length;
          zone = this.clientZone(T, cl, n); this.lastZone = zone;
          const xs = zone.poly.map(q => q.x).concat(zone.spots.map(q => q.x - 80), zone.spots.map(q => q.x + 80)), ys = zone.poly.map(q => q.y).concat(zone.spots.map(q => q.y - 52), zone.poly.map(q => q.y + 20));
          const minX = Math.min(...xs) - 10, minY = Math.min(...ys) - 10, maxX = Math.max(...xs) + 10, maxY = Math.max(...ys) + 10;
          if (minY < 0) this.extraTop = Math.ceil(-minY); if (minX < 0) this.extraLeft = Math.ceil(-minX);
          if (maxX > T.viewBox[0]) this.extraRight = Math.ceil(maxX - T.viewBox[0]); if (maxY > T.viewBox[1]) this.extraBottom = Math.ceil(maxY - T.viewBox[1]); } }
      const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
      const occupied = new Set(nodes.map(n => n.c + ',' + n.r));
      let s = `<svg viewBox="${this.vbStr(T)}" class="board ${T.id}" role="img" aria-label="Your system: its components and the calls between them">`;
      /* Sky behind the room made for the customers' queue (left) and anything above the city. */
      if (this.extraTop || this.extraLeft || this.extraRight || this.extraBottom || this.aspect) { const F = this.full(T); s += `<rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" fill="${T.sky || 'var(--sky, #bfe3f7)'}"/>`; }
      s += T.background(this.COLS, this.ROWS);
      if (zone) { const P = a => a.map(q => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' '), th = 16 * (1 - (this.flat || 0)), Z = zone;
        /* The clients' strip: the same slab as the board (same soil, same height), in blue, joined along the seam. */
        let z = `<g class="clientzone" aria-hidden="true">`;
        const [A, B, Cc, Dd] = Z.poly, down = q => ({ x: q.x, y: q.y + th });
        if (th > 1) [[B, Cc], [Cc, Dd], [Dd, A]].forEach(([p, q]) => { const sl = (q.y - p.y) * (q.x - p.x); if (Math.abs(q.x - p.x) < 0.5) return;
          z += `<polygon points="${P([p, q, down(q), down(p)])}" fill="${sl > 0 ? '#9a7656' : '#7b5a40'}"/><polygon points="${P([p, q, { x: q.x, y: q.y + 4 }, { x: p.x, y: p.y + 4 }])}" fill="#4f86c4"${sl > 0 ? '' : ' opacity=".8"'}/>`; });
        z += `<polygon class="cz-ground" points="${P(Z.poly)}" fill="#4b87c7"/>`;
        Z.tiles.forEach(t => { z += `<polygon points="${P(t.pts)}" fill="${t.alt ? '#5d98d4' : '#6aa3dc'}"/>`; });
        /* The API boundary: a soft glowing seam with a gate where the Client stands. */
        const s0 = Z.at(-0.62, 0), g0 = Z.at(Z.gate - 0.42, 0), g1 = Z.at(Z.gate + 0.42, 0), s1 = Z.at(Z.len - 0.38, 0);
        z += `<polyline class="apiglow" points="${P([s0, g0])}"/><polyline class="apiglow" points="${P([g1, s1])}"/><polyline class="apiline" points="${P([s0, g0])}"/><polyline class="apiline" points="${P([g1, s1])}"/>`;
        const post = q => `<rect class="apipost" x="${(q.x - 2).toFixed(1)}" y="${(q.y - 13).toFixed(1)}" width="4" height="14" rx="2"/>`;
        z += post(g0) + post(g1) + `<path class="apiarch" d="M${g0.x.toFixed(1)} ${(g0.y - 12).toFixed(1)} Q${((g0.x + g1.x) / 2).toFixed(1)} ${(Math.min(g0.y, g1.y) - 24).toFixed(1)} ${g1.x.toFixed(1)} ${(g1.y - 12).toFixed(1)}"/>`;
        z += `<text class="apilabel" transform="translate(${Z.apiAt.x.toFixed(1)} ${(Z.apiAt.y - 5).toFixed(1)}) rotate(${Z.ang.toFixed(1)})" text-anchor="middle">API BOUNDARY</text>`;
        z += `<text class="zonelabel" transform="translate(${Z.labelAt.x.toFixed(1)} ${Z.labelAt.y.toFixed(1)}) rotate(${Z.ang.toFixed(1)})" text-anchor="middle">CLIENTS</text></g>`;
        s += z; }
      for (let r = 0; r < this.ROWS; r++) for (let c = 0; c < this.COLS; c++) {
        const free = !occupied.has(c + ',' + r);
        const lg = this.fromDisp(c, r);
        s += T.lot(c, r, (free && opts.placing ? 'target' : '') + (free ? ' free' : '')).replace(`data-c="${c}" data-r="${r}"`, `data-c="${lg.c}" data-r="${lg.r}"`);
      }
      /* Lit calls per requirement, and one arrowhead per colour. */
      const litCache = {}, lits = f => litCache[f] || (litCache[f] = E.litEdges(L, S, f)), markers = {};
      const markerFor = col => { const id = 'ah' + col.replace('#', ''); markers[id] = col; return id; };

      const used = {};
      S.build.roads.forEach(([a, b]) => {
        if (!byId[a] || !byId[b]) return;
        const st = (opts.roadStatus || {})[a + '>' + b] || '';
        const pts = T.center ? this.route(T, byId[a], byId[b], used) : null;
        /* Each road is tappable (a wide invisible line on top makes it easy to hit). */
        const hit = pts ? `<polyline class="rhit" fill="none" points="${pts.map(p => p.x + ',' + p.y).join(' ')}"/>` : '';
        /* Requirement paths: one coloured line per requirement that makes this call, side by side on the road.
           A call lights up in the requirement's colour only when it is wired correctly (right direction,
           a call that kind of building makes, reached from the client); otherwise it stays grey and dashed.
           Arrows show the kind: one-way →, request and reply → with a faint reply ⇠, two-way stream ↔. */
        let lines = '';
        if (pts && E.pathMode(S)) {
          const fids = E.pathFids(S, a, b).filter(f => E.inScope(S, f)), kind = E.kindOf(L, S, a, b);
          fids.forEach((f, k) => { const off = (k - (fids.length - 1) / 2) * 5.2, on = !opts.drawFid || opts.drawFid === f, lit = lits(f).has(a + '>' + b);
            const col = lit ? SDT.reqColor(L, f) : '#8f99a6', mk = markerFor(col), P = SDT.board.offsetLine(pts, off).map(p => p.x + ',' + p.y).join(' ');
            lines += `<polyline class="rqline ${lit ? 'lit' : 'unlit'} ${opts.drawFid === f ? 'now' : ''} ${on ? '' : 'dim'}" fill="none" stroke="${col}" stroke-width="${opts.drawFid === f ? 4.4 : 3.2}" ${lit ? '' : 'stroke-dasharray="5 5"'} stroke-linecap="round" stroke-linejoin="round" marker-end="url(#${mk})" ${kind === 'two' ? `marker-start="url(#${mk})"` : ''} points="${P}"/>`;
          });
          /* Which way this call travels, once per road (not per requirement): big ringed dots moving along
             it, and an arrow in the middle. One-way: dots and an arrow one way. Request and reply: big
             dots out, small dots back, a big arrow out and a small one back. Two-way stream: dots both
             ways and a double arrow. Only on calls that light up. */
          const anyLit = fids.some(f => lits(f).has(a + '>' + b));
          /* While a requirement is walked, only its walker moves: no other traffic. */
          if (anyLit && !opts.walking) {
            const P0 = pts.map(p => p.x + ',' + p.y).join(' '), dim = opts.drawFid && !fids.includes(opts.drawFid) ? 'dim' : '';
            const dots = (cls, w, delay) => `<polyline class="flow ${cls} ${dim}" fill="none" stroke="#1d2a3a" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-dasharray="0.1 22" style="animation-delay:${delay}s" points="${P0}"/><polyline class="flow ${cls} ${dim}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0.1 22" style="animation-delay:${delay}s" points="${P0}"/>`;
            if (T.pods) {
              /* The system circuit: pods with people inside ride the lit lanes the way the call goes
                 (and come back, smaller, on request and reply; both ways on a two-way stream). */
              const col = SDT.reqColor(L, opts.drawFid && fids.includes(opts.drawFid) && lits(opts.drawFid).has(a + '>' + b) ? opts.drawFid : fids.find(f => lits(f).has(a + '>' + b))), len = pts.reduce((m, p, i) => i ? m + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0, 0);
              const D = pts.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' '), still = SDT.board.still(), dur = Math.max(2.2, len / 42).toFixed(1);
              const pod = (back, sc, delay) => `<g class="pod ${dim}" transform="${still ? `translate(${(back ? pts[pts.length - 1] : pts[0]).x} ${(back ? pts[pts.length - 1] : pts[0]).y})` : ''}"><g transform="scale(${sc})">${SDT.board.podArt(col)}</g>${still ? '' : `<animateMotion path="${D}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite" ${back ? 'keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}/>`}</g>`;
              lines += pod(false, 0.85, -((a.length * 7 + b.length * 3) % 20) / 10);
              if (kind === 'two') lines += pod(true, 0.85, -1.1);
              if (kind === 'rr') lines += pod(true, 0.6, -1.1);
            } else {
            lines += dots('fwd', 5.6, 0);
            if (kind === 'two') lines += dots('back', 5.6, -0.7);
            if (kind === 'rr') lines += dots('back small', 3.2, -0.7);
            }
            lines += SDT.board.chevron(pts, 0.5, '#1d2a3a', kind === 'one' ? 'fwd' : kind === 'two' ? 'both' : 'rr', dim);
          }
        }
        const nLanes = E.pathMode(S) ? E.pathFids(S, a, b).filter(f => E.inScope(S, f)).length : 1;
        /* Tracing one requirement (its customer picked): roads it doesn't use fade right back. */
        const offp = opts.drawFid && E.pathMode(S) && !E.pathFids(S, a, b).includes(opts.drawFid) ? 'offp' : '';
        s += `<g class="rdg ${opts.roadSel === a + '>' + b ? 'rsel' : ''} ${offp}" data-road="${a}>${b}">${T.road(byId[a], byId[b], st || (opts.roadSel === a + '>' + b ? 'hot' : ''), pts, nLanes)}${lines}${hit}</g>`;
      });
      const subs = {};
      Object.entries(ev.metrics).forEach(([fid, m]) => { if (m.working && !subs[m.svc]) subs[m.svc] = 'p99 ' + m.latency + 'ms'; });
      const labels = [], placed = [];
      nodes.slice().sort((a, b) => T.order(a.c, a.r) - T.order(b.c, b.r)).forEach(n => {
        let st = (opts.status || {})[n.id] || '';
        let sub = subs[n.id] || '';
        if (!st && opts.selected === n.id) st = 'selected';
        if (!st && ev.shared.includes(n.id)) { st = 'warn'; sub = 'shared'; }
        if (!st && ev.unjustified.includes(n.id)) { st = 'idle'; sub = 'unused'; }
        if (opts.subs && opts.subs[n.id]) sub = opts.subs[n.id];
        /* Scaled out: up to two faint copies stacked behind it, then a count badge. */
        const reps = E.replicas(n);
        for (let k = Math.min(2, reps - 1); k > 0; k--) s += `<g class="repghost" aria-hidden="true" transform="translate(${-9 * k} ${-6 * k})" opacity="${0.5 - k * 0.12}">${T.building(n.c, n.r, n.kind, '', '', '', '').replace(/class="bldg/g, 'class="bghost').replace(/ data-id="[^"]*"/g, '')}</g>`;
        { const bh = T.building(n.c, n.r, n.kind, n.id === 'internet' && opts.noDoors ? `${L.name || 'Your'} app` : E.nodeName(n), st, sub, n.id); const onp = opts.drawFid && E.onPath(S, opts.drawFid, n.id); s += opts.moving === n.id ? bh.replace('class="bldg', 'class="bldg lifting') : onp ? bh.replace('class="bldg', `style="--rq:${SDT.reqColor(L, opts.drawFid)}" class="bldg onpath`) : opts.drawFid && E.pathMode(S) && n.id !== 'internet' ? bh.replace('class="bldg', 'class="bldg offpath') : bh; }
        if (reps > 1 && T.center) { const p = T.center(n.c, n.r), lab = E.replicaKnob(n.kind) === 'rep' ? `+${reps - 1} replica${reps > 2 ? 's' : ''}` : `×${reps}`, w = lab.length * 7 + 14;
          s += `<g class="repb" data-id="${n.id}" aria-label="${SDT.esc(E.nodeName(n))}: ${reps} copies"><rect x="${p.x + 10}" y="${p.y - 52}" width="${w}" height="18" rx="9"/><text x="${p.x + 10 + w / 2}" y="${p.y - 39}" text-anchor="middle">${lab}</text></g>`; }
        /* Names never sit on top of each other: a label that would overlap one already placed moves down a line. */
        let dy = 0;
        if (T.label && T.center) { const p = T.center(n.c, n.r), w = E.nodeName(n).length * 6.4 + 6;
          for (let k = 0; k < 4; k++) { const y = p.y + 26 + dy; if (!placed.some(q => Math.abs(q.x - p.x) < (q.w + w) / 2 && Math.abs(q.y - y) < 13)) break; dy += 13; }
          placed.push({ x: p.x, y: p.y + 26 + dy, w }); }
        if (T.label) labels.push(T.label(n.c, n.r, n.id === 'internet' && opts.noDoors ? `${L.name || 'Your'} app` : E.nodeName(n), dy));
        /* A short tag under the name (what it carries, what it hosts). */
        const ht = (opts.hosts || {})[n.id];
        if (ht && T.center) { const p = T.center(n.c, n.r), w = Math.min(150, ht.length * 5.6 + 12); labels.push(`<g class="htag"><rect x="${p.x - w / 2}" y="${p.y + 31 + dy}" width="${w}" height="14" rx="5"/><text x="${p.x}" y="${p.y + 41.5 + dy}" text-anchor="middle">${SDT.esc(ht.length > 26 ? ht.slice(0, 25) + '…' : ht)}</text></g>`); }
        if (!st && ev.unjustified.includes(n.id) && T.center && !(opts.hosts || {})[n.id]) { const p = T.center(n.c, n.r), t = `unused · ${SDT.money(E.monthlyOf(n))}/mo`, w = t.length * 5.6 + 12; labels.push(`<g class="htag idle"><rect x="${p.x - w / 2}" y="${p.y + 31}" width="${w}" height="14" rx="5"/><text x="${p.x}" y="${p.y + 41.5}" text-anchor="middle">${SDT.esc(t)}</text></g>`); }
      });
      /* The customers: people milling about by the Customers building, each holding a sign with what
         they came to do (one per requirement in scope, in its colour). Tap one to draw their path. The
         face says how it is going: happy when it works end to end, cross when it doesn't, waiting
         when no path is drawn yet. */
      let doors = '';
      const cl = nodes.find(n => n.id === 'internet');
      if (E.pathMode(S) && cl && T.center && !opts.noDoors) {
        const fids = E.buildable(L, S).filter(f => E.inScope(S, f)), p = T.center(cl.c, cl.r), n = fids.length;
        const PC = ['#ef6c8a', '#42a5f5', '#66bb6a', '#ffa726', '#ab47bc', '#26c6da', '#8d6e63', '#ffca28'], SK = ['#ffd7b0', '#e0ac69', '#c68a5c', '#8d5a3b', '#f1c9a5'];
        doors += `<g class="crowd" aria-label="Customers in the blue Clients area, outside your system: each one wants one requirement; tap one to draw their path">`;
        doors = doors.replace('<g class="crowd"', '<g class="crowd zone"');
        (zone ? zone.spots : SDT.board.crowdSpots(p, n)).forEach((pt, k) => {
          const f = fids[k], m = ev.metrics[f], has = (S.build.paths[f] || []).length, st = (opts.custState && opts.custState[f]) || (m && m.working ? 'ok' : has ? 'no' : 'none'), col = SDT.reqColor(L, f), t = (L.features.find(x => x.id === f) || {}).title || f;
          const lab = t.length > 18 ? t.slice(0, 17) + '…' : t, w = Math.round(lab.length * 6.1 + 30), on = opts.drawFid === f;
          const mouth = st === 'ok' ? '<path d="M-2.4 -3.6 q2.4 2.2 4.8 0" stroke="#2b2b2b" stroke-width="1" fill="none"/>' : st === 'no' ? '<path d="M-2.2 -2.4 q2.2 -1.8 4.4 0" stroke="#2b2b2b" stroke-width="1" fill="none"/>' : '<path d="M-1.8 -3 h3.6" stroke="#2b2b2b" stroke-width="1"/>';
          const sy = zone ? -40 : -18, sx = zone ? (zone.signLeft ? 16 - w : -16) : -12 - w;
          doors += `<g class="cust ${on ? 'on' : ''} ${st}" data-door="${f}" role="button" tabindex="0" aria-pressed="${on}" aria-label="A customer who wants to ${SDT.esc(t.toLowerCase())}: ${st === 'ok' ? 'works' : st === 'no' ? 'does not work yet' : 'no path yet'}. Draw their path" transform="translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})">
            <g class="wander${zone ? ' w' + (k % 3) : ''}" style="animation-delay:${(-k * 1.7).toFixed(1)}s">
              <ellipse cx="0" cy="12" rx="9" ry="3" fill="rgba(0,0,0,.22)"/>
              <line x1="${zone && !zone.signLeft ? 8 : -8}" y1="2" x2="${zone ? (zone.signLeft ? -8 : 8) : -14}" y2="${sy + (zone ? 17 : 10)}" stroke="#7a5a3a" stroke-width="1.6"/>
              <g transform="scale(1.25)"><rect x="-7" y="-1" width="14" height="13" rx="5" fill="${PC[(k + 2) % 8]}"/><circle cx="0" cy="-6" r="6" fill="${SK[k % 5]}"/><circle cx="-2" cy="-6.5" r=".9" fill="#2b2b2b"/><circle cx="2" cy="-6.5" r=".9" fill="#2b2b2b"/>${mouth}</g>
              <g class="sign"><rect x="${sx}" y="${sy}" width="${w}" height="17" rx="4" fill="#fff" stroke="${col}" stroke-width="${on ? 3.2 : 2}"/><rect x="${sx}" y="${sy}" width="7" height="17" rx="2" fill="${col}"/>
              <text class="cust-t" x="${sx + 11}" y="${sy + 12}">${SDT.esc(lab)}</text><text class="cust-s ${st}" x="${sx + w - 5}" y="${sy + 12}" text-anchor="end">${st === 'ok' ? '✓' : st === 'no' ? '✗' : '…'}</text></g>
              <rect class="cust-hit" x="${zone ? sx - 3 : -14 - w}" y="${sy - 2}" width="${zone ? w + 6 : w + 26}" height="${16 - sy}" fill="transparent"/>
            </g></g>`; });
        doors += '</g>';
      }
      const defs = Object.keys(markers).length ? `<defs>${Object.entries(markers).map(([id, col]) => `<marker id="${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="3.4" markerHeight="3.4" markerUnits="strokeWidth" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${col}"/></marker>`).join('')}</defs>` : '';
      s += `${defs}<g class="labels" pointer-events="none">${labels.join('')}</g>${doors}</svg>`;
      /* The board sits in a stack so overlays (the crew) survive a redraw. */
      let stack = el.querySelector('.board-stack');
      if (!stack) { el.innerHTML = '<div class="board-stack"></div>'; stack = el.querySelector('.board-stack'); }
      const old = stack.querySelector('svg.board');
      if (old) old.remove();
      stack.insertAdjacentHTML('afterbegin', s);
      const crew = stack.querySelector('svg.crew-layer'); if (crew) crew.setAttribute('viewBox', this.vbStr(T));
    },
    /* Client point → canvas point, through the live SVG transform. */
    toCanvas(svg, x, y) { const p = svg.createSVGPoint(); p.x = x; p.y = y; const m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : p; },
    /* Zoom by f around a client point (or the middle). */
    zoomAt(T, svg, f, cx, cy) {
      const c = this.cam(T), full = this.full(T);
      const r = svg.getBoundingClientRect(), pt = cx == null ? { x: c.x + c.w / 2, y: c.y + c.h / 2 } : this.toCanvas(svg, cx, cy);
      const w = Math.min(full.w, Math.max(full.w / 6, c.w / f)), h = w * full.h / full.w;
      const fx = (pt.x - c.x) / c.w, fy = (pt.y - c.y) / c.h;
      this.view = w >= full.w - 1 ? null : { x: pt.x - fx * w, y: pt.y - fy * h, w, h };
      return !!r;
    },
    panBy(T, dx, dy) { const c = this.cam(T); this.view = { x: c.x + dx, y: c.y + dy, w: c.w, h: c.h }; },
    centerOn(T, x, y) { const c = this.cam(T); this.view = { x: x - c.w / 2, y: y - c.h / 2, w: c.w, h: c.h }; },
    /* A small overview: lots, buildings as dots and the camera's window. */
    minimap(ui, view) {
      const T = this.theme(view || ui.view), f = this.full(T), c = this.cam(T), nodes = E.nodes(ui.L, ui.S);
      const corner = (i, j) => T.center(i - 0.5, j - 0.5), C = this.COLS, R = this.ROWS;
      const ground = [corner(0, 0), corner(C, 0), corner(C, R), corner(0, R)].map(p => p.x + ',' + p.y).join(' ');
      const COL = { external: '#ffb74d', edge: '#3f7fcc', gateway: '#5c6bc0', service: '#26a69a', data: '#f5a623', cache: '#e05555', queue: '#ab47bc', ops: '#78909c' };
      const dots = nodes.map(n => { const d = this.disp(n.c, n.r), p = T.center(d.c, d.r), cat = (SDT.get('component', n.kind) || {}).cat; return `<circle cx="${p.x}" cy="${p.y}" r="${f.w / 60}" fill="${COL[cat] || '#999'}"/>`; }).join('');
      return `<svg class="minimap" viewBox="${f.x} ${f.y} ${f.w} ${f.h}" role="button" aria-label="Overview: tap to move the view"><rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="var(--sky, #cfe8f7)" opacity=".85"/><polygon points="${ground}" fill="#8cc56b"/>${dots}<rect class="mm-cam" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="rgba(255,255,255,.18)" stroke="#ff6b57" stroke-width="${f.w / 120}"/></svg>`;
    }
  };
})();
