/* Scenes: the rooms your designer walks through, one per step.
   Each step opens with a small illustrated room at the top of the page: who is
   there, what is on the wall, and how they feel about your plan right now.
   Scenes only show in Game focus; Interview focus keeps the plain forms.
   They redraw from the game state on every change (cheap SVG strings), and
   play a short walk-in when you arrive in a new room. */
(function () {
  const E = SDT.engine;
  const S_ = SDT.scenes = {};
  let lastPhase = null;

  const narrow = () => window.innerWidth < 640 || (SDT.layout && ['left', 'right'].includes(SDT.layout.mode()));
  const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const H = 150, Y = 100, TOP = 122;
  const esc = SDT.esc;
  const short = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  S_.name = () => SDT.designer().name;
  S_.decor = W => { const C = SDT.campaignNow && SDT.campaignNow(); return C && C.id === 'rx' ? rxDecor(W) : ''; };
  S_.on = () => SDT.config.focus !== 'coach';

  function actor(role, x, mood, opts) {
    opts = opts || {};
    return `<g class="actor ${role === 'designer' ? 'alex' : ''} ${opts.cls || ''}" data-actor="${role}">${SDT.drawCharacter(role, x, opts.y || Y, mood, opts)}</g>`;
  }
  function tag(x, text) {
    const w = text.length * 6.6 + 16;
    return `<g class="ntag"><rect x="${x - w / 2}" y="${TOP + 8}" width="${w}" height="18" rx="9" fill="var(--panel)" stroke="var(--edge)"/><text x="${x}" y="${TOP + 21}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--ink)">${esc(text)}</text></g>`;
  }
  function bubble(x, text, W) {
    const t = short(text, narrow() ? 38 : 52), w = Math.min(W - 16, t.length * 6.4 + 26), bx = Math.max(8, Math.min(W - 8 - w, x - w / 2));
    return `<g class="sbubble"><rect x="${bx}" y="4" width="${w}" height="28" rx="12" fill="#fff" stroke="#e3d6bd"/><polygon points="${x - 6},31 ${x + 6},31 ${x},44" fill="#fff"/><text x="${bx + w / 2}" y="22" text-anchor="middle" font-size="12" font-weight="700" fill="#33302a">${esc(t)}</text></g>`;
  }
  function table(W, fill) { return `<rect x="0" y="${TOP}" width="${W}" height="${H - TOP}" fill="${fill || 'var(--table)'}"/><rect x="0" y="${TOP}" width="${W}" height="5" fill="var(--table-edge)"/>`; }
  function frame(W, label, inner) {
    const C = SDT.campaignNow && SDT.campaignNow(), dec = C && C.id === 'rx' ? rxDecor(W) : '';
    return `<svg class="room" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><rect width="${W}" height="${H}" fill="var(--wall)"/>${dec}${inner}
      <g class="rlabel"><rect x="6" y="6" width="${label.length * 6.8 + 18}" height="18" rx="9" fill="rgba(0,0,0,.55)"/><text x="15" y="19" font-size="11" font-weight="800" fill="#fff">${esc(label)}</text></g></svg>`;
  }
  const mood = (good, bad) => (bad ? 'sweat' : good ? 'happy' : 'idle');
  /* Prescryptive's rooms: a pharmacy shelf of bottles and a lit green cross on the wall. */
  function rxDecor(W) {
    const x0 = W - 96, cols = ['#ff9e40', '#4fc3c9', '#f28da0', '#ffd54f', '#9575cd'];
    let s = `<g class="rxdecor" opacity=".9"><rect x="${x0}" y="40" width="84" height="4" rx="2" fill="var(--frame)"/><rect x="${x0}" y="64" width="84" height="4" rx="2" fill="var(--frame)"/>`;
    for (let i = 0; i < 6; i++) { const c = cols[i % 5]; s += `<rect x="${x0 + 4 + i * 13}" y="${28 + (i % 2) * 2}" width="9" height="${12 - (i % 2) * 2}" rx="2" fill="${c}"/><rect x="${x0 + 3 + i * 13}" y="${26 + (i % 2) * 2}" width="11" height="3" rx="1" fill="#fff"/>`; }
    for (let i = 0; i < 5; i++) { const c = cols[(i + 2) % 5]; s += `<rect x="${x0 + 6 + i * 16}" y="54" width="12" height="10" rx="5" fill="${c}"/>`; }
    s += `<g transform="translate(${x0 - 26} 34)"><rect x="-13" y="-13" width="26" height="26" rx="6" fill="#0b3d2e"/><path d="M-3 -9 h6 v6 h6 v6 h-6 v6 h-6 v-6 h-6 v-6 h6z" fill="#2fe39a"/></g></g>`;
    return s;
  }

  /* ---------- rooms ---------- */
  const rooms = {
    /* The planning meeting is drawn by the Scope step; here only when docked. */
    scope(ui) { return SDT.scopeStage ? SDT.scopeStage(ui) : ''; },
    invest(ui) {
      const L = ui.L, S = ui.S, n = narrow(), W = n ? 520 : 960, f = E.forecast(L, S);
      const good = f && f.profit >= L.stars[0], bad = f && f.profit < 0;
      const ax = n ? 50 : 150, cx = n ? 110 : 230, sx = W / 2, sw = n ? 170 : 260;
      const scr = `<rect x="${sx - sw / 2}" y="12" width="${sw}" height="66" rx="6" fill="#1d2a3a" stroke="var(--frame)" stroke-width="4"/>
        <text x="${sx}" y="32" text-anchor="middle" font-size="11" font-weight="800" fill="#9fb3c8">PROJECTED PROFIT</text>
        <text x="${sx}" y="58" text-anchor="middle" font-size="22" font-weight="800" fill="${f ? (f.profit < 0 ? '#ff8a80' : '#69f0ae') : '#9fb3c8'}">${f ? esc(SDT.money(f.profit)) : '—'}</text>
        <text x="${sx}" y="72" text-anchor="middle" font-size="10" font-weight="700" fill="#9fb3c8">${f ? `${f.met} of ${f.total} promises keepable` : 'no features to promise'}</text>`;
      const inv = (n ? [W - 110, W - 50] : [W - 230, W - 150]).map((x, i) => actor('investor' + i, x, good ? 'greedy' : bad ? 'grumpy' : 'idle')).join('');
      return frame(W, 'Board room', scr + actor('designer', ax, mood(good, bad)) + actor('ceo', cx, mood(good, bad)) + inv + table(W) + tag(ax, S_.name()));
    },
    model(ui) {
      const L = ui.L, S = ui.S, n = narrow(), W = n ? 520 : 960;
      const bx = n ? 100 : 170, bw = W - bx - (n ? 12 : 110), ents = E.ents(L, S).slice(0, n ? 15 : 21);
      const nw = n ? 66 : 82, cols = Math.max(1, Math.floor((bw - 10) / (nw + 8)));
      const pos = {};
      ents.forEach((e, i) => { pos[e.id] = { x: bx + 10 + (i % cols) * (nw + 8), y: 18 + Math.floor(i / cols) * 30 }; });
      const lines = ents.flatMap(e => e.links.filter(l => pos[l]).map(l => `<line x1="${pos[e.id].x + nw / 2}" y1="${pos[e.id].y + 11}" x2="${pos[l].x + nw / 2}" y2="${pos[l].y + 11}" stroke="#5c6bc0" stroke-width="2" opacity=".55"/>`)).join('');
      const notes = ents.map((e, i) => { const d = E.entDef(L, e.id), p = pos[e.id]; const col = d.decoy ? '#cfd8dc' : d.line ? '#ffcc80' : '#fff59d';
        return `<g class="note" style="--d:${i * 0.03}s"><rect x="${p.x}" y="${p.y}" width="${nw}" height="22" rx="3" fill="${col}" transform="rotate(${(i % 3) - 1} ${p.x + nw / 2} ${p.y + 11})"/><text x="${p.x + nw / 2}" y="${p.y + 15}" text-anchor="middle" font-size="${n ? 10 : 11}" font-weight="800" fill="#4e342e">${esc(short(E.entName(L, S, e.id).replace(/ \(.*\)/, ''), n ? 10 : 12))}</text></g>`; }).join('');
      const board = `<rect x="${bx}" y="8" width="${bw}" height="${TOP - 14}" rx="6" fill="#fff" stroke="var(--frame)" stroke-width="5"/>${ents.length ? lines + notes : `<text x="${bx + bw / 2}" y="62" text-anchor="middle" font-size="13" font-weight="700" fill="#90a4ae">Nouns go on the board</text>`}`;
      const ok = ents.length >= 4;
      return frame(W, 'Whiteboard', board + actor('designer', n ? 50 : 90, ok ? 'happy' : 'idle') + (n ? '' : actor('eng1', W - 55, 'idle')) + `<rect x="0" y="${TOP}" width="${W}" height="${H - TOP}" fill="var(--table-edge)" opacity=".35"/>` + tag(n ? 50 : 90, S_.name()));
    },
    api(ui) {
      const L = ui.L, S = ui.S, n = narrow(), W = n ? 520 : 960, eps = (S.api.eps || []).slice(-6);
      const mx = n ? 110 : 190, mw = n ? 190 : 300, gap = 14;
      const mon = (x, list) => `<rect x="${x}" y="14" width="${mw}" height="86" rx="6" fill="#1d2a3a" stroke="#546e7a" stroke-width="4"/><rect x="${x + mw / 2 - 8}" y="100" width="16" height="22" fill="#546e7a"/>
        ${list.map((ep, i) => `<text x="${x + 10}" y="${36 + i * 20}" font-size="${n ? 10 : 12}" font-family="ui-monospace,Menlo,monospace" fill="#a5d6a7">${esc(short(E.epLine(L, ep), n ? 28 : 40))}</text>`).join('') || `<text x="${x + mw / 2}" y="62" text-anchor="middle" font-size="12" fill="#78909c">${eps.length ? '' : 'No endpoints yet'}</text>`}`;
      const style = S.api.style ? S.api.style.toUpperCase() : null;
      /* The second screen mirrors the endpoint being drafted, so every tap shows in the room. */
      const dr = SDT.apiDraft && SDT.apiDraft(), x2 = mx + mw + gap;
      const live = dr && dr.res ? `<rect x="${x2}" y="14" width="${mw}" height="86" rx="6" fill="#1d2a3a" stroke="#ffb74d" stroke-width="4" class="drafting"/><rect x="${x2 + mw / 2 - 8}" y="100" width="16" height="22" fill="#546e7a"/><text x="${x2 + 10}" y="30" font-size="9" font-weight="800" fill="#ffb74d">DRAFTING</text>
        <text x="${x2 + 10}" y="50" font-size="${n ? 10 : 12}" font-family="ui-monospace,Menlo,monospace" fill="#fff59d">${esc(short(E.epLine(L, dr), n ? 28 : 40))}</text>
        <text x="${x2 + 10}" y="70" font-size="${n ? 9 : 11}" font-family="ui-monospace,Menlo,monospace" fill="#9fd3ff">${esc(short([dr.auth ? 'sign-in' : '', dr.idem ? 'idem-key' : '', dr.rate ? 'rate limit' : '', dr.page || ''].filter(Boolean).join(' · ') || 'no add-ons', n ? 30 : 42))}</text>
        <text x="${x2 + 10}" y="90" font-size="${n ? 9 : 11}" font-family="ui-monospace,Menlo,monospace" fill="#a5d6a7">→ ${esc((dr.codes || []).map(c => E.codeName(c, dr.style === 'rpc')).join(' '))}</text>` : '';
      const screens = mon(mx, eps.slice(0, 3)) + (live || mon(x2, eps.slice(3, 6))) + (style ? `<g><rect x="${mx}" y="2" width="44" height="14" rx="7" fill="var(--accent)"/><text x="${mx + 22}" y="12.5" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">${style}</text></g>` : '');
      const happy = (S.api.eps || []).length >= 4;
      return frame(W, 'Design desk', screens + actor('designer', n ? 50 : 100, happy ? 'happy' : 'idle') + (n ? '' : actor('eng2', W - 60, 'idle')) + table(W) + tag(n ? 50 : 100, S_.name()));
    },
    build(ui) {
      const S = ui.S, n = narrow(), W = n ? 520 : 960, items = S.build.items.length;
      const wx = n ? 120 : 220, ww = W - wx - (n ? 14 : 140);
      let sky = `<rect x="${wx}" y="10" width="${ww}" height="${TOP - 16}" rx="6" fill="var(--sky)" stroke="var(--frame)" stroke-width="6"/>`;
      const nb = Math.min(items, n ? 10 : 18), bw = Math.max(14, Math.min(34, (ww - 20) / Math.max(nb, 1) - 6));
      for (let i = 0; i < nb; i++) { const h = 24 + ((i * 37) % 54); sky += `<rect class="bld" style="--d:${i * 0.04}s" x="${wx + 10 + i * (bw + 6)}" y="${TOP - 6 - h}" width="${bw}" height="${h}" rx="2" fill="${['#90a4ae', '#b0bec5', '#78909c'][i % 3]}"/>`; }
      if (!nb) sky += `<text x="${wx + ww / 2}" y="64" text-anchor="middle" font-size="13" font-weight="700" fill="#5a6b7c">An empty lot. Place your first component.</text>`;
      return frame(W, 'Site office', sky + actor('designer', n ? 55 : 110, items >= 6 ? 'happy' : 'idle') + (n ? '' : actor('eng3', W - 70, items ? 'happy' : 'idle')) + table(W) + tag(n ? 55 : 110, S_.name()));
    },
    staff(ui) {
      const L = ui.L, S = ui.S, n = narrow(), W = n ? 520 : 960, t = E.team(L, S), mo = E.morale(L, S).value;
      const ppl = ['designer'].concat(Array.from({ length: t.mgr || 0 }, () => 'manager'), Array.from({ length: t.size }, (_, i) => 'eng' + (i % 4)));
      const span = W - 40, step = Math.min(n ? 44 : 64, span / ppl.length), sc = step < 40 ? step / 40 : 1;
      const sad = mo < 0.95, late = E.plan(L, S).late > 0;
      const row = ppl.map((r, i) => { const x = 24 + step * i + step / 2; return `<g transform="translate(${x} ${Y}) scale(${sc}) translate(${-x} ${-Y})">${actor(r, x, r === 'designer' ? mood(!late, late) : sad ? 'sweat' : 'idle', { cls: i > 0 && i >= ppl.length - (t.joins || []).length ? 'fresh' : '' })}</g>`; }).join('');
      const banner = `<rect x="${W / 2 - 90}" y="10" width="180" height="26" rx="6" fill="var(--panel)" stroke="var(--edge)"/><text x="${W / 2}" y="28" text-anchor="middle" font-size="12" font-weight="800" fill="var(--ink)">${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ` · ${t.mgr} manager${t.mgr > 1 ? 's' : ''}` : ''}</text>`;
      return frame(W, 'Team room', banner + row + `<rect x="0" y="${TOP}" width="${W}" height="${H - TOP}" fill="var(--table-edge)" opacity=".35"/>` + tag(24 + step / 2, S_.name()));
    },
    launch(ui) {
      const S = ui.S, n = narrow(), W = n ? 520 : 960, res = (S.launch && S.launch.results) || [];
      const shown = res.slice(0, (S.launch && S.launch.step) || 0);
      const bad = shown.filter(r => !r.ok).length, sw = n ? 120 : 200, sx = n ? 110 : 220;
      const screens = [0, 1, 2].map(k => { const x = sx + k * (sw + 12); const part = shown.filter((_, i) => i % 3 === k);
        return `<rect x="${x}" y="12" width="${sw}" height="70" rx="6" fill="#1d2a3a" stroke="#546e7a" stroke-width="4"/>${part.map((r, i) => `<rect x="${x + 10 + i * 26}" y="34" width="20" height="20" rx="4" fill="${r.ok ? '#43a047' : '#e53935'}"/>`).join('') || `<polyline points="${x + 10},62 ${x + 40},50 ${x + 70},56 ${x + 100},38 ${x + sw - 10},44" fill="none" stroke="#4fc3f7" stroke-width="2"/>`}`; }).join('');
      const burst = bad ? actor('ops', W - (n ? 40 : 70), 'sweat', { cls: 'burst' }) + bubble(W - (n ? 40 : 70), 'We have a problem!', W) : '';
      return frame(W, 'War room', screens + actor('designer', n ? 50 : 110, shown.length ? mood(!bad, bad) : 'idle') + burst + table(W) + tag(n ? 50 : 110, S_.name()));
    },
    report(ui) {
      const S = ui.S, L = ui.L, n = narrow(), W = n ? 520 : 960, r = S.report || {}, st = r.stars || 0, win = r.profit > 0;
      const balloons = win ? [0, 1, 2, 3, 4].map(i => `<g class="balloon" style="--d:${i * 0.2}s"><line x1="${60 + i * (W - 120) / 4}" y1="44" x2="${60 + i * (W - 120) / 4}" y2="80" stroke="#90a4ae"/><ellipse cx="${60 + i * (W - 120) / 4}" cy="30" rx="12" ry="15" fill="${['#ef5350', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc'][i]}"/></g>`).join('') : `<rect x="${W / 2 - 120}" y="12" width="240" height="60" rx="6" fill="#fff" stroke="var(--frame)" stroke-width="4"/><text x="${W / 2}" y="46" text-anchor="middle" font-size="14" font-weight="800" fill="#b71c1c">What went wrong?</text>`;
      const stars = `<text x="${W / 2}" y="${win ? 100 : 96}" text-anchor="middle" font-size="22" fill="#ffb300">${'★'.repeat(st)}${'☆'.repeat(Math.max(0, L.stars.length - st))}</text>`;
      return frame(W, win ? 'Launch party' : 'Post-mortem', balloons + actor('designer', W / 2 - (n ? 90 : 130), win ? 'happy' : 'sweat') + actor('ceo', W / 2 + (n ? 90 : 130), win ? (st >= 2 ? 'greedy' : 'happy') : 'grumpy') + stars + table(W) + tag(W / 2 - (n ? 90 : 130), S_.name()));
    }
  };

  /* Draw the room for the current step. arrive: play the walk-in. */
  S_.render = function (ui, arrive) {
    const el = document.getElementById('scene');
    if (!el) return;
    const id = ui.phases()[ui.S.phase];
    const docked = SDT.layout && SDT.layout.docked();
    if (S_.on() && SDT.layout && SDT.layout.phone()) {
      el.hidden = false; el.className = 'scene phone';
      const keep = el.querySelector('.pstage');
      if (!keep || lastPhase !== id) el.innerHTML = SDT.layout.phoneHtml(ui) + (['api', 'build'].includes(id) && !ui.S.refine ? `<div class="refine-cta"><button type="button" class="btn small" data-act="refine" aria-label="Refine the blueprint, +¼ to 1 day per change">${SDT.icon('refresh', 13)} <span class="rf-t">Refine the blueprint</span> <span class="cost">+¼–1d per change</span></button></div>` : '');
      else { const tmp = document.createElement('div'); tmp.innerHTML = SDT.layout.phoneHtml(ui); const n = tmp.firstElementChild; keep.querySelector('.ps-wall').innerHTML = n.querySelector('.ps-wall').innerHTML; keep.querySelector('.ps-cast').innerHTML = n.querySelector('.ps-cast').innerHTML; }
      lastPhase = id; return;
    }
    if (!S_.on() || !rooms[id] || (id === 'scope' && !docked)) { el.innerHTML = ''; el.hidden = true; lastPhase = id; return; }
    let svg = '';
    /* Game focus: the living map replaces the room for the planning steps. */
    const world = SDT.world && SDT.world.has(id);
    try { svg = world ? SDT.world.block(ui, { aspect: docked && ['left', 'right'].includes(SDT.layout.mode()) ? 0.95 : 0.42 }) : rooms[id](ui); } catch (e) { if (world) { try { svg = rooms[id](ui); } catch (e2) { el.hidden = true; return; } } else { el.hidden = true; return; } }
    const walk = arrive && motion() && lastPhase !== id;
    el.hidden = false;
    el.className = 'scene' + (walk && !world ? ' enter' : '') + (docked ? ' docked' : '') + (world ? ' isworld' : '');
    const cta = ['api', 'build'].includes(id) && !ui.S.refine ? `<div class="refine-cta"><span>Missed a relationship or a field? Refining is routine in high-level design.</span><button type="button" class="btn small" data-act="refine" aria-label="Refine the blueprint, +¼ to 1 day per change">${SDT.icon('refresh', 13)} <span class="rf-t">Refine the blueprint</span> <span class="cost">+¼–1d per change</span></button></div>` : '';
    /* The living map, docked: the cast speaks and meetings present on the map itself, not in a panel under it. */
    const onMap = world && docked && !SDT.layout.collapsed();
    el.innerHTML = docked ? (onMap ? `<div class="rc-top">${SDT.layout.switcher()}${SDT.layout.collapseBtn()}</div><div class="rc-room worldwrap">${svg}${SDT.layout.wallHtml()}</div>${cta}` : `<div class="rc-top">${SDT.layout.switcher()}${SDT.layout.collapseBtn()}</div><div class="rc-room">${svg}</div>${SDT.layout.wallHtml()}${cta}`) : svg + cta;
    lastPhase = id;
    fitDock();
  };
  /* A docked room column ends just above the bottom bar wherever it starts (the memo above it varies). */
  function fitDock() {
    const el = document.getElementById('scene'); if (!el || !el.classList.contains('docked')) { if (el) el.style.removeProperty('--dock-h'); return; }
    if (SDT.layout && !['left', 'right'].includes(SDT.layout.mode())) { el.style.removeProperty('--dock-h'); return; }
    const ceo = document.getElementById('ceo'), top = el.getBoundingClientRect().top, cb = ceo ? ceo.getBoundingClientRect().height : 84;
    el.style.height = ''; el.style.setProperty('--dock-h', Math.max(380, Math.round(innerHeight - top - cb - 14)) + 'px');
  }
  let fr = 0; const refit = () => { cancelAnimationFrame(fr); fr = requestAnimationFrame(fitDock); };
  window.addEventListener('scroll', refit, { passive: true }); window.addEventListener('resize', refit);
  /* The bottom bar can grow after the scene is sized (its buttons render later): refit when it does. */
  if (window.ResizeObserver) { const ro = new ResizeObserver(refit); const hook = () => { const c = document.getElementById('ceo'); if (c && !c.__ro) { c.__ro = true; ro.observe(c); } }; hook(); new MutationObserver(hook).observe(document.body, { childList: true, subtree: false }); setTimeout(hook, 500); }
  /* For tests: the room markup for a step, or '' when there is none. */
  S_.markup = (ui, id) => (rooms[id] ? rooms[id](ui) : '');
  S_.ids = () => Object.keys(rooms);
  S_.has = id => !!rooms[id];
  /* A one-off reaction: someone hops. */
  S_.hop = function (role) {
    const g = document.querySelector(`#scene [data-actor="${role}"]`);
    if (g) { g.classList.remove('hop'); void g.getBoundingClientRect(); g.classList.add('hop'); }
  };
})();
