/* The living map (Game focus): one world that grows through the level instead of a room per step.
   Requirements bring customers into the Clients area (and send them away when moved below the line),
   promises fly as flags inside the API boundary, core entities become shelves in the database, and
   endpoints become doors in the boundary that customers try. High-level design and launch day then
   build on the same map. Drawn as a still picture with the board's own renderer; the cast speaks
   underneath it. Interview prep keeps its plain steps. */
(function () {
  const E = SDT.engine, Wd = SDT.world = {};
  const STEPS = ['scope', 'invest', 'model', 'api'];
  /* Replaces the corridor and the rooms wherever the story is on. */
  Wd.replaces = () => !!(SDT.scenes && SDT.scenes.on());
  /* Off for now (Dec 3: too small to read and confusing): the planning steps show their rooms again.
     The corridor walks stay off. config.worldMap 'on' brings the map back. */
  Wd.has = id => Wd.replaces() && STEPS.includes(id) && SDT.config.worldMap === 'on';
  const esc = SDT.esc, short = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  const VERB = { GET: '#2563eb', POST: '#15803d', PUT: '#b45309', PATCH: '#b45309', DELETE: '#b91c1c', RPC: '#6d28d9' };
  /* When each thing first appeared, so arrivals animate once (and keep animating smoothly across redraws). */
  let lvl = null, seen = {}, prevFids = null, spots = {}, leaving = {};
  const firstSeen = (k, now, quiet) => { if (!(k in seen)) seen[k] = quiet ? 0 : now; return seen[k]; };
  const anim = (t0, now, ms) => (t0 && now - t0 < ms ? ` style="animation-delay:-${now - t0}ms"` : null);

  /* What each customer's face says on this step: in the API step, whether every call their requirement needs has a door. */
  function custState(ui, id, fids) {
    if (id !== 'api' || !Array.isArray(ui.S.api.eps) || !ui.L.api) return Object.fromEntries(fids.map(f => [f, 'none']));
    let ac = null; try { ac = E.apiCheck(ui.L, ui.S); } catch (e) { ac = null; }
    return Object.fromEntries(fids.map(f => { const ops = ui.L.api.ops.filter(o => o.fid === f && !o.optional), got = ops.filter(o => ac && ac.served[o.id] != null).length;
      return [f, !ops.length || got === ops.length ? 'ok' : got ? 'no' : 'none']; }));
  }

  Wd.html = function (ui, o) {
    o = o || {};
    const L = ui.L, S = ui.S, id = ui.phases()[S.phase], now = Date.now(), B = SDT.board;
    const quiet = lvl !== L.id; if (quiet) { lvl = L.id; seen = {}; prevFids = null; spots = {}; leaving = {}; }
    const fids = E.buildable(L, S).filter(f => E.inScope(S, f)), cs = custState(ui, id, fids);
    /* Draw with the board's own renderer, framed whole, without touching the design map's camera. */
    const keep = { view: B.view, aspect: B.aspect, flat: B.flat };
    B.view = null; B.aspect = null; B.flat = 0;
    const tmp = document.createElement('div');
    try { B.draw(tmp, ui, { custState: cs, world: true });
      /* Frame what is there (the Clients area, the Client, the database, anything built), not the empty ground. */
      const T0 = B.theme(ui.view), Z0 = B.lastZone, pts = [];
      if (Z0) { Z0.poly.forEach(q => pts.push(q)); Z0.spots.forEach(q => { pts.push({ x: q.x - 70, y: q.y - 50 }, { x: q.x + 70, y: q.y + 14 }); }); }
      if (T0.center) { E.nodes(L, S).forEach(n => { const d = B.disp(n.c, n.r), q = T0.center(d.c, d.r); pts.push({ x: q.x - 40, y: q.y - 50 }, { x: q.x + 40, y: q.y + 30 }); });
        if (['model', 'api'].includes(id)) { const q = T0.center(Math.floor(B.COLS / 2), Math.floor(B.ROWS / 2)); pts.push({ x: q.x - 30, y: q.y - 130 }, { x: q.x + 160, y: q.y + 20 }); } }
      if (pts.length) { const x0 = Math.min(...pts.map(q => q.x)) - 20, x1 = Math.max(...pts.map(q => q.x)) + 20, y0 = Math.min(...pts.map(q => q.y)) - 20, y1 = Math.max(...pts.map(q => q.y)) + 20;
        const pt = o.padTop || 0, asp = o.aspect || 0.58, w = Math.max(x1 - x0, (y1 - y0 + pt) / asp), h = w * asp; B.view = { x: (x0 + x1) / 2 - w / 2, y: (y0 - pt + y1) / 2 - h / 2, w, h };
        B.draw(tmp, ui, { custState: cs, world: true }); }
    } finally { Object.assign(B, keep); }
    const svg = tmp.querySelector('svg.board'); if (!svg) return '';
    const T = B.theme(ui.view), Z = B.lastZone;
    svg.classList.add('world'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet'); svg.removeAttribute('role');
    svg.querySelectorAll('[tabindex]').forEach(el => { el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-pressed'); });
    svg.querySelectorAll('.cust').forEach(el => { el.classList.remove('on'); const f = el.dataset.door; el.removeAttribute('data-door'); el.dataset.wdoor = f;
      const a = anim(firstSeen('c:' + f, now, quiet || prevFids === null), now, 1100); if (a) { el.classList.add('arrive'); el.setAttribute('style', a.slice(8, -1)); }
      if (id === 'api' && cs[f] !== 'ok') el.classList.add('bump'); });
    let over = '';
    /* Customers who were just moved below the line walk off with their sign. */
    if (prevFids) prevFids.filter(f => !fids.includes(f) && spots[f]).forEach(f => { leaving[f] = { t: now, p: spots[f] }; delete seen['c:' + f]; });
    Object.entries(leaving).forEach(([f, o]) => { if (fids.includes(f) || now - o.t > 1600) { delete leaving[f]; return; }
      const t = short((L.features.find(x => x.id === f) || {}).title || f, 18), col = SDT.reqColor(L, f), w = Math.round(t.length * 6.1 + 22);
      over += `<g class="wleave" transform="translate(${o.p.x.toFixed(1)} ${o.p.y.toFixed(1)})" style="animation-delay:-${now - o.t}ms"><g class="wl-in"><rect x="-7" y="-1" width="14" height="13" rx="5" fill="#90a4ae"/><circle cx="0" cy="-6" r="6" fill="#e0ac69"/><path d="M-2.2 -2.4 q2.2 -1.8 4.4 0" stroke="#2b2b2b" stroke-width="1" fill="none"/><rect x="${-w / 2}" y="-34" width="${w}" height="16" rx="4" fill="#fff" stroke="${col}" stroke-width="2"/><text x="0" y="-22.5" text-anchor="middle" class="cust-t">${esc(t)}</text></g></g>`; });
    prevFids = fids.slice(); spots = {}; if (Z) fids.forEach((f, k) => { if (Z.spots[k]) spots[f] = Z.spots[k]; });
    const later = ['invest', 'model', 'api'].includes(id) && (L.qualities || []).length;
    /* Promises fly as flags just inside the boundary (from Non-functional onwards). */
    if (later && Z && S.invest && S.invest.cells) {
      const best = {}; Object.entries(S.invest.cells).forEach(([cell, t]) => { const [f, q] = cell.split('|'); if (t && E.inScope(S, f)) best[q] = Math.max(best[q] || 0, t); });
      const qs = L.qualities.filter(q => best[q.id]).slice(0, 4);
      qs.forEach((q, k) => { const u = Z.len - 0.9 - k * Math.max(0.9, (Z.len - 1.5) / Math.max(1, qs.length)), p = Z.at(Math.max(0.1, u), -1.7), txt = short(q.tiers[best[q.id] - 1] || q.name, 16), w = Math.round(txt.length * 5.4 + 14);
        const a = anim(firstSeen('q:' + q.id + best[q.id], now, quiet), now, 900);
        over += `<g class="wflag${a ? ' arrive' : ''}"${a || ''} transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><line x1="0" y1="0" x2="0" y2="-30" stroke="#e2e8f0" stroke-width="1.6"/><rect x="0" y="-30" width="${w}" height="13" rx="3" fill="#1e293b" stroke="#94a3b8"/><text x="${w / 2}" y="-20.5" text-anchor="middle" class="wf-t">${esc(txt)}</text></g>`; });
    }
    /* Core entities become shelves in the database (from Core entities onwards). */
    if (['model', 'api'].includes(id) && T.center) {
      const ents = (S.model && S.model.ents) || [], p = T.center(Math.floor(B.COLS / 2), Math.floor(B.ROWS / 2));
      const names = ents.map(e => E.entName(L, S, e.id)), rows = names.slice(0, 7), more = names.length - rows.length;
      const pw = 120, ph = 22 + Math.max(1, rows.length + (more > 0 ? 1 : 0)) * 15, px = p.x + 30, py = p.y - ph + 6;
      over += `<g class="wdb"><ellipse cx="${p.x}" cy="${p.y + 4}" rx="24" ry="8" fill="rgba(0,0,0,.25)"/><path d="M${p.x - 20} ${p.y - 30} v28 a20 7 0 0 0 40 0 v-28" fill="#f59e0b" stroke="#b45309" stroke-width="1.4"/><ellipse cx="${p.x}" cy="${p.y - 30}" rx="20" ry="7" fill="#fcd34d" stroke="#b45309" stroke-width="1.4"/><path d="M${p.x - 20} ${p.y - 20} a20 7 0 0 0 40 0 M${p.x - 20} ${p.y - 11} a20 7 0 0 0 40 0" fill="none" stroke="#b45309" stroke-width="1.2"/>
        <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="8" fill="#fff" stroke="#b45309" stroke-width="1.6"/><text x="${px + 9}" y="${py + 14}" class="wdb-h">DATABASE</text>
        ${rows.length ? rows.map((n, k) => { const a = anim(firstSeen('e:' + n, now, quiet), now, 900); return `<g class="wshelf${a ? ' arrive' : ''}"${a || ''}><rect x="${px + 7}" y="${py + 20 + k * 15}" width="${pw - 14}" height="12" rx="3" fill="#fef3c7"/><rect x="${px + 7}" y="${py + 20 + k * 15}" width="4" height="12" rx="1.5" fill="#d97706"/><text x="${px + 15}" y="${py + 29.5 + k * 15}" class="wdb-t">${esc(short(n, 18))}</text></g>`; }).join('') : `<text x="${px + 9}" y="${py + 31}" class="wdb-e">empty: add your entities</text>`}
        ${more > 0 ? `<text x="${px + 9}" y="${py + 30 + rows.length * 15}" class="wdb-e">+${more} more</text>` : ''}</g>`;
    }
    /* Endpoints become doors in the API boundary (API step). */
    if (id === 'api' && Z && Array.isArray(S.api.eps)) {
      const eps = S.api.eps.filter(x => x && x.res), n = eps.length, slots = [];
      for (let u = 0.1; u <= Z.len - 0.9; u += 0.55) if (Math.abs(u - Z.gate) > 0.6) slots.push(u);
      const step = n > slots.length ? 1 : slots.length / Math.max(1, n);
      eps.slice(0, slots.length).forEach((ep, k) => { const u = slots[Math.min(slots.length - 1, Math.floor(k * step + step / 2 - 0.5))], p = Z.at(u, 0), v = ep.rpc || ep.style === 'rpc' ? 'RPC' : ep.verb || 'GET', col = VERB[v] || '#334155';
        const lab = E.epLine ? E.epLine(L, ep) : v, a = anim(firstSeen('d:' + lab, now, quiet), now, 900);
        over += `<g class="wdoor${a ? ' arrive' : ''}"${a || ''} transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><path d="M-8 1 v-18 a8 8 0 0 1 16 0 v18 z" fill="${col}" stroke="#fff" stroke-width="1.6"/><circle cx="4.2" cy="-6" r="1.3" fill="#fff"/><text x="0" y="12" text-anchor="middle" class="wd-t">${esc(v === 'DELETE' ? 'DEL' : v === 'PATCH' ? 'PATCH' : v)}</text></g>`; });
      if (!n) { const p = Z.at(Math.max(0.3, Z.gate - 1.4), 0); over += `<text x="${p.x.toFixed(1)}" y="${(p.y - 22).toFixed(1)}" text-anchor="middle" class="wd-none">no doors yet</text>`; }
    }
    /* Nobody here yet: say what this area is for. */
    if (!fids.length && Z && Z.spots) { const c = Z.at(Z.len / 2 - 0.5, 1.15); over += `<text class="wempty" x="${c.x.toFixed(1)}" y="${c.y.toFixed(1)}" text-anchor="middle" transform="rotate(${Z.ang.toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)})">Requirements you ship bring their customers here</text>`; }
    if (over) svg.insertAdjacentHTML('beforeend', `<g class="wover">${over}</g>`);
    return svg.outerHTML;
  };
  /* What you are looking at, in one line, for the caption on the map. */
  const HINT = { scope: 'Each requirement above the line brings its customer into the Clients area', invest: 'Your promises fly as flags inside the API boundary', model: 'Each core entity becomes a shelf in the database', api: 'Each endpoint is a door in the API boundary; customers use the doors' };
  const SHORT = { scope: 'shipped requirements bring customers', invest: 'promises fly as flags', model: 'entities fill the database', api: 'endpoints are doors' };
  Wd.block = function (ui, o) {
    const id = ui.phases()[ui.S.phase];
    return `<div class="worldmap" role="img" aria-label="${esc(Wd.label(ui))}"><div class="wm-cap" aria-hidden="true"><b>Your system</b><span class="wm-long">${esc(HINT[id] || '')}</span><span class="wm-short">Your system: ${esc(SHORT[id] || '')}</span></div>${Wd.html(ui, o)}</div>`;
  };
  /* A one-line summary for screen readers (the picture itself is decoration; every decision is in the page). */
  Wd.label = function (ui) {
    const L = ui.L, S = ui.S, id = ui.phases()[S.phase], fids = E.buildable(L, S).filter(f => E.inScope(S, f));
    const parts = [`${fids.length} customer${fids.length === 1 ? '' : 's'} in the Clients area`];
    if (['model', 'api'].includes(id)) parts.push(`${((S.model && S.model.ents) || []).length} entities in the database`);
    if (id === 'api' && Array.isArray(S.api.eps)) parts.push(`${S.api.eps.filter(x => x && x.res).length} doors in the API boundary`);
    return 'Your system so far: ' + parts.join(', ');
  };
})();
