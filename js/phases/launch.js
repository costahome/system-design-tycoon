/* Launch day. Cut the ribbon, then play the day's events. Quick asks "does it
   work?" (every requirement tried by real users, the classic correctness
   mistakes, one mild spike); Full tests every promise at the full peak, and
   is where you set the team before the ribbon. */
(function () {
  const E = SDT.engine;
  let busy = false, ticker = null;

  function ensure(ui) {
    if (!ui.S.launch) { ui.S.launch = { cut: false, step: 0, results: null }; ui.save(); }
    return ui.S.launch;
  }
  /* The buildings an event hits: the incident's `affects` kinds if the level lists them,
     otherwise the paths of the requirements it tests. */
  function hitNodes(ui, inc) {
    const nodes = E.nodes(ui.L, ui.S);
    const def = ui.L.incidents.find(x => x.id === inc.id) || {};
    if (def.affects) return nodes.filter(n => def.affects.includes(n.kind));   // the level names the buildings
    const ev = E.evaluate(ui.L, ui.S), ids = new Set();
    (def.hits || def.fids || []).forEach(f => { const m = ev.metrics[f]; if (m && m.working) [m.svc].concat(m.lb || []).forEach(id => ids.add(id)); });
    return nodes.filter(n => ids.has(n.id));
  }
  function boardOpts(ui, inc, phase) {
    if (!inc) return {};
    const status = {}, subs = {};
    hitNodes(ui, inc).forEach(n => {
      status[n.id] = phase === 'hit' ? (inc.ok ? 'handled' : 'down') : '';
      if (phase === 'hit') subs[n.id] = inc.ok ? 'handled' : 'failing';
    });
    const roadStatus = {};
    ui.S.build.roads.forEach(([a, b]) => { roadStatus[a + '>' + b] = phase === 'warn' ? 'hot' : (phase === 'hit' && !inc.ok && (status[a] === 'down' || status[b] === 'down') ? 'down' : 'hot'); });
    return { status, subs, roadStatus, view: 'ops' };
  }
  /* Launch day is a list of events you can see from the start. Each one plays in
     two steps you click through: what is coming (and what it will hit), then
     what happened (and why). Nothing moves on by itself; "Play the rest"
     finishes the day for anyone in a hurry. */
  const qname = (ui, qid) => ((ui.L.qualities || []).find(q => q.id === qid) || {}).name;
  const stake = (ui, r) => {
    const def = ui.L.incidents.find(x => x.id === r.id) || {}, hits = r.hits || def.hits || def.fids || [];
    const fs = hits.map(f => (ui.L.features.find(x => x.id === f) || {}).title).filter(Boolean), on = fs.length ? fs.join(' and ') : 'the whole system';
    const q = r.tests || def.tests;
    if (r.group === 'works' && String(r.id).startsWith('works:')) return 'Does it work end to end?';
    if (r.group === 'spike') return `Tests ${on} at a mild spike`;
    return q && qname(ui, q) ? `Tests ${qname(ui, q).toLowerCase()} on ${on}` : `Tests ${on}`;
  };
  const GROUP = { quick: { works: 'Does it work?', spike: 'One mild spike' }, full: { promise: 'Your promises, at the peak', works: 'Correctness' } };
  function eventList(ui) {
    const l = ensure(ui), L = ui.L, res = l.results || E.runIncidents(L, ui.S), G = GROUP[ui.mode()] || GROUP.full;
    let last = null;
    return `<ol class="evlist">${res.map((r, i) => {
      const head = r.group && r.group !== last && G[r.group] ? `<li class="evgroup">${SDT.esc(G[r.group])}</li>` : ''; last = r.group;
      const done = i < l.step, now = l.cut && ((l.stage === 'incoming' && i === l.step) || (l.stage === 'result' && i === l.step - 1));
      const st = done ? (r.ok ? 'ok' : r.partial ? 'meh' : 'no') : now ? 'now' : 'todo';
      const tag = done ? (r.ok ? 'Handled' : r.partial ? 'Wobbly' : 'Outage') : now ? 'Now' : 'Coming';
      return `${head}<li class="ev ev-${st}" ${done ? `data-evshow="${i}"` : ''}><span class="li-ico">${SDT.icon(r.icon, 16)}</span><div><b>${SDT.esc(r.title)}</b><small>${SDT.esc(stake(ui, r))}${done && !SDT.isPrep() ? ` · lost ${SDT.money(r.loss)}` : ''}</small></div><span class="evtag">${tag}</span></li>`;
    }).join('')}</ol>`;
  }
  const hourOf = (i, n) => { const h = 9 + Math.round(i * 13 / Math.max(1, n - 1)); return `${String(h).padStart(2, '0')}:00`; };
  /* The day as a timeline under the city: every event, when it comes, how it went. */
  function timeline(ui) {
    const l = ensure(ui), res = l.results || E.runIncidents(ui.L, ui.S), G = GROUP[ui.mode()] || GROUP.full;
    let last = null;
    return `<ol class="evlist lx-tl${SDT.fold.cls('lxtl')}" data-ovf="lxtl"><li class="ovf-li">${SDT.fold.btn('lxtl', 'Events')}</li>${res.map((r, i) => {
      const head = r.group && r.group !== last && G[r.group] ? `<li class="evgroup lx-grp">${SDT.esc(G[r.group])}</li>` : ''; last = r.group;
      const done = l.cut && i < l.step, now = l.cut && ((l.stage === 'incoming' && i === l.step) || (l.stage === 'result' && i === l.step - 1));
      const st = done ? (r.ok ? 'ok' : r.partial ? 'meh' : 'no') : now ? 'now' : 'todo';
      return `${head}<li class="ev ev-${st} lx-ev ${st} ${l.show === i ? 'shown' : ''}" ${done ? `data-evshow="${i}"` : ''} title="${SDT.esc(r.title)} · ${SDT.esc(stake(ui, r))}"><span class="lx-t">${hourOf(i, res.length)}</span><span class="lx-i">${SDT.icon(r.icon, 16)}</span><span class="lx-n">${SDT.esc(r.title)}</span><span class="lx-s">${done ? (r.ok ? 'Handled' : r.partial ? 'Wobbly' : 'Outage') : now ? 'Now' : 'Coming'}</span></li>`;
    }).join('')}</ol>`;
  }
  /* Mission control: the day's live numbers across the top of the stage. */
  function control(ui) {
    const l = ensure(ui), res = l.results || E.runIncidents(ui.L, ui.S), played = l.cut ? res.slice(0, l.step) : [];
    const ok = played.filter(r => r.ok).length, bad = played.filter(r => !r.ok).length, n = res.length;
    const clock = !l.cut ? '08:59' : l.step >= res.length && !l.stage ? '23:59' : hourOf(Math.min(l.step - (l.stage === 'result' ? 1 : 0), res.length - 1), res.length);
    const hot = l.stage === 'incoming';
    return `<div class="lx-ctl ${hot ? 'hot' : ''}">
      <div class="lx-m"><small>Launch day</small><b class="lx-clock">${clock}</b></div>
      ${autoOn(ui) && l.cut && l.results && l.step < l.results.length ? `<button type="button" class="lx-m lx-hold ${held ? 'on' : ''}" data-evhold="1" aria-pressed="${held}" title="The day plays itself; pause it any time">${held ? '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg><small>Resume</small>' : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg><small>Pause</small>'}</button>` : ''}
      <div class="lx-m lx-traffic"><small>Traffic</small><span class="lx-bars">${Array.from({ length: 14 }, (_, k) => `<i style="--h:${hot ? 40 + ((k * 37) % 60) : l.cut ? 18 + ((k * 23) % 34) : 6}%;--d:${k * 70}ms"></i>`).join('')}</span></div>
      ${SDT.isPrep() ? '' : `<div class="lx-m"><small>Revenue today</small><b id="rev" class="lx-rev">${SDT.money(0)}</b></div>`}
      <div class="lx-m"><small>Handled</small><b class="lx-ok">${ok}</b></div><div class="lx-m"><small>Outages</small><b class="lx-no">${bad}</b></div>
      <div class="lx-m"><small>Events</small><b>${Math.min(l.step, n)}/${n}</b></div></div>`;
  }
  /* Where a failure is fixed: the step whose choice broke it. Requirement smoke tests look for
     the first missing layer (entities, then API, then the city); level events go by their hotfix
     kind (data → entities, contract → API, anything else → the city). */
  function fixStep(ui, r) {
    const L = ui.L, S = ui.S, order = ui.phases(), def = L.incidents.find(x => x.id === r.id) || {};
    let step = 'build';
    if (String(r.id).startsWith('works:')) {
      const fid = r.id.slice(6), ac = E.apiCheck(L, S);
      if ((L.needs[fid] || []).some(n => !E.ent(L, S, n))) step = 'model';
      else if (ac.ops.some(o => o.fid === fid && !o.optional && ac.served[o.id] == null) || ac.issues.some(x => x.sev === 'break' && (ac.ops.find(o => o.id === x.op) || {}).fid === fid)) step = 'api';
    } else if (def.hotfix && def.hotfix.kind === 'data') step = 'model';
    else if (def.hotfix && def.hotfix.kind === 'contract') step = 'api';
    const i = order.indexOf(step), k = order.indexOf('launch') - i;
    return i < 0 ? null : { i, title: (SDT.get('phase', step) || {}).title || step, days: ui.mode() === 'full' ? k : k * (k + 1) / 2 };
  }
  /* The event through your whole design, in Hello Interview's order: the requirement (with its
     non-functional pins), the API that answers it, the high-level design it walks, and the core
     entities it reads and writes. Each layer says whether it held; the first that did not is
     where it fell apart. */
  function traceOf(ui, r) {
    const L = ui.L, S = ui.S, fid = (r.hits || [])[0]; if (!fid || !L.features.find(x => x.id === fid)) return null;
    const f = L.features.find(x => x.id === fid), load = r.group === 'spike' || /spike|peak|drop|viral/i.test(r.title || '');
    const pins = Object.entries(S.invest.cells || {}).filter(([c, t]) => t && c.startsWith(fid + '|')).map(([c, t]) => { const q = L.qualities.find(x => x.id === c.split('|')[1]); return q ? q.tiers[t - 1] : ''; }).filter(Boolean);
    const ac = E.apiCheck(L, S), ops = ac.ops.filter(o => o.fid === fid && !o.optional), eps = E.reqEndpoints(L, S, fid);
    const apiOk = ops.length && ops.every(o => ac.served[o.id] != null);
    const w = E.walkReq(L, S, fid, load ? { load: true } : undefined), nodes = Object.fromEntries(E.nodes(L, S).map(n => [n.id, n]));
    const hops = w.steps.flatMap(x => x.hops.map(h => h.id)).filter((v, i, a) => a.indexOf(v) === i);
    const need = L.needs[fid] || [], miss = need.filter(n => !E.ent(L, S, n));
    const layers = [
      { k: 'req', label: 'Functional requirement', ok: true, html: `<b>${SDT.esc(f.title)}</b><small>Users should be able to ${SDT.esc(f.fr || f.title.toLowerCase())}</small>${pins.length ? `<span class="lt-pins">${pins.map(x => `<span class="lt-chip pin">${SDT.esc(x)}</span>`).join('')}</span>` : ''}` },
      { k: 'api', label: 'API', ok: !!apiOk, html: eps.length ? eps.map(i => `<code>${SDT.esc(E.epLine(L, S.api.eps[i]))}</code>`).join('') + (apiOk ? '' : '<small class="bad">a call it needs has no endpoint</small>') : '<small class="bad">no endpoint answers it</small>' },
      { k: 'hld', label: 'High-level design', ok: w.ok, html: `<span class="lt-hops">${hops.map(id => `<span class="lt-chip ${!w.ok && id === hops[hops.length - 1] ? 'bad' : ''}">${SDT.esc(id === 'internet' ? 'Users' : nodes[id] ? E.nodeName(nodes[id]) : id)}</span>`).join('<span class="lt-ar">→</span>')}</span>${w.ok ? '' : `<small class="bad">${SDT.esc(w.why || '')}</small>`}` },
      { k: 'ent', label: 'Core entities', ok: !miss.length, html: need.map(n => E.ent(L, S, n) ? `<span class="lt-chip">${SDT.esc(E.table(L, S, n))}</span>` : `<span class="lt-chip bad">${SDT.esc(E.entDef(L, n).name.replace(/ \(.*\)/, ''))}?</span>`).join('') + (miss.length ? '<small class="bad">no table for it</small>' : '') }
    ];
    const brk = r.ok ? -1 : layers.findIndex(x => !x.ok);
    return { fid, w, hops, layers, brk };
  }
  function traceHtml(ui, r) {
    const t = traceOf(ui, r); if (!t) return '';
    return `<div class="lx-trace ${r.ok ? 'ok' : 'no'}"><div class="lt-h">${r.ok ? '✓ Through your whole design' : t.brk >= 0 ? `✗ It fell apart at <b>${SDT.esc(t.layers[t.brk].label)}</b>` : '✗ It held together, but not at this load'}</div>
      <ol>${t.layers.map((x, i) => `<li class="lt-${x.k} ${x.ok ? 'ok' : 'no'} ${i === t.brk ? 'brk' : ''}" style="--i:${i}"><small class="lt-l">${x.ok ? '✓' : '✗'} ${SDT.esc(x.label)}</small>${x.html}</li>`).join('')}</ol></div>`;
  }
  /* Alex walks the city for the event: building to building along the path, saying what each one does. */
  let walker = null, lastOpts = {};
  const resultMs = (ui, r) => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 3600; const t = r && traceOf(ui, r); return Math.max(3600, 1200 + 700 + Math.max((t ? t.w.steps.flatMap(x => x.hops).length : 0) * 900, 2400) + 2000 + 700 + 2400); };   // gather, tilt, follow, tilt back, react
  /* Who turns up for an event, read from what it tests: a rush of people for scale, a mixed
     crowd with attackers for security, people watching the clock for latency, everyone else
     just trying it. Simulation mode will grow this into a living city of users. */
  const PCOL = ['#ef6c8a', '#42a5f5', '#66bb6a', '#ffa726', '#ab47bc', '#26c6da', '#8d6e63', '#ffca28'], SKIN = ['#ffd7b0', '#e0ac69', '#c68a5c', '#8d5a3b', '#f1c9a5'];
  function crowdFor(ui, r) {
    const def = ui.L.incidents.find(x => x.id === r.id) || {}, t = def.tests;
    const kind = t === 'scale' || /spike/.test(r.id) ? 'rush' : (t === 'security' || def.icon === 'bug') ? 'attack' : t === 'latency' ? 'wait' : t === 'avail' ? 'outage' : 'try';
    const n = kind === 'rush' ? (innerWidth < 700 ? 14 : 22) : kind === 'attack' ? 12 : 8;
    return { kind, def, people: Array.from({ length: n }, (_, i) => ({ i, bad: kind === 'attack' && i % 2 === 1 })), packets: kind === 'rush' ? 16 : kind === 'attack' ? 12 : 6 };
  }
  function person(p) {
    if (p.bad) return `<svg viewBox="-10 -15 20 29" aria-hidden="true"><rect x="-7.5" y="-1" width="15" height="13" rx="5" fill="#263238"/><path d="M-7 -5 a7 7 0 0 1 14 0 v3 h-14z" fill="#37474f"/><circle cx="0" cy="-5" r="5" fill="#1c262b"/><circle cx="-2.2" cy="-5.5" r="1.3" fill="#ff1744"/><circle cx="2.2" cy="-5.5" r="1.3" fill="#ff1744"/></svg>`;
    return `<svg viewBox="-10 -15 20 29" aria-hidden="true"><rect x="-7" y="-1" width="14" height="13" rx="5" fill="${PCOL[p.i % 8]}"/><circle cx="0" cy="-6" r="6" fill="${SKIN[p.i % 5]}"/><circle cx="-2" cy="-6.5" r=".9" fill="#2b2b2b"/><circle cx="2" cy="-6.5" r=".9" fill="#2b2b2b"/><path d="M-2 -3.6 q2 1.6 4 0" stroke="#2b2b2b" stroke-width=".9" fill="none"/></svg>`;
  }
  function walkBoard(root, ui, r, opts) {
    opts = opts || {};
    if (walker) { walker.stop(); walker = null; }
    let reacted = false;
    const react0 = () => { if (!reacted && opts.onReact) { reacted = true; opts.onReact(); } };
    const t = traceOf(ui, r), zone = root.querySelector('.lx-board'), board = root.querySelector('#board'); if (!t || !zone || !board) { react0(); return 0; }
    const hops = t.w.steps.flatMap(x => x.hops), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!hops.length || still) { react0(); return 0; }
    let stop = false;
    const redraw = () => { if (board.isConnected) SDT.board.draw(board, ui, lastOpts); };
    const L = ui.L, S = ui.S, hosts = E.hosts(L, S), nodes = Object.fromEntries(E.nodes(L, S).map(n => [n.id, n]));
    const cat = id => (SDT.get('component', (nodes[id] || {}).kind) || {}).cat;
    const C = crowdFor(ui, r);
    const g = document.createElement('div'); g.className = 'guide lx-guide';
    g.innerHTML = `<svg viewBox="-30 -46 60 76" width="38" height="48" aria-hidden="true">${SDT.drawCharacter('designer', 0, 0, r.ok ? 'happy' : 'idle')}</svg><div class="g-say" role="status"></div>`;
    const tags = document.createElement('div'); tags.className = 'lx-tags';
    const crowd = document.createElement('div'); crowd.className = 'lx-crowd k-' + C.kind;
    crowd.innerHTML = `<div class="cw-head">${{ rush: `${SDT.esc(SDT.word('Peak'))}: everyone at once`, attack: 'Real people, and attackers in the crowd', wait: 'Everyone is watching the clock', outage: 'People counting on it', try: `${SDT.esc(SDT.word('Many'))} try it` }[C.kind]}</div><div class="cw-people">${C.people.map((p, i) => `<span class="cp ${p.bad ? 'bad' : ''}" style="--d:${(i % 7) * 0.09}s">${person(p)}</span>`).join('')}</div>`;
    const pk = document.createElement('div'); pk.className = 'lx-packets';
    const zr0 = () => zone.getBoundingClientRect();
    const centre = id => { const b = board.querySelector(`.bldg[data-id="${id}"]`); if (!b) return null; const br = b.getBoundingClientRect(), zr = zr0(); return { x: br.left + br.width / 2 - zr.left, y: br.top + br.height * 0.55 - zr.top }; };
    const putCrowd = () => { const c = centre('internet'), zr = zr0(); if (!c) return; const w = crowd.offsetWidth || 150, h = crowd.offsetHeight || 80; crowd.style.left = Math.max(4, Math.min(zr.width - w - 4, c.x - w / 2)) + 'px'; crowd.style.top = Math.max(4, Math.min(zr.height - h - 4, c.y + 18)) + 'px'; };
    const place = () => {
      /* The path's own pieces, only while overhead: API signs on services, tables in databases. */
      tags.innerHTML = ''; const zr = zr0();
      [...new Set(hops.map(h => h.id))].forEach(id => {
        const b = board.querySelector(`.bldg[data-id="${id}"]`), n = nodes[id], h = hosts[id]; if (!b || !n || !h) return;
        const br = b.getBoundingClientRect(), c = cat(id), x = br.left + br.width / 2 - zr.left, y = br.top - zr.top;
        if (h.eps && h.eps.length && c === 'service') tags.insertAdjacentHTML('beforeend', `<div class="lx-sign" style="left:${x}px;top:${y}px"><b>📱 API</b>${h.eps.slice(0, 3).map(e => `<code>${SDT.esc(e)}</code>`).join('')}${h.eps.length > 3 ? `<small>+${h.eps.length - 3} more</small>` : ''}</div>`);
        if (h.tables && h.tables.length && c === 'data') tags.insertAdjacentHTML('beforeend', `<div class="lx-tray" style="left:${x}px;top:${br.bottom - zr.top}px"><b>Core entities</b>${h.tables.slice(0, 3).map(tb => `<span>${SDT.esc(tb)}</span>`).join('')}</div>`);
      });
    };
    /* Requests flow from the crowd along the path. Where the design gives way they jam or burst;
       attackers bounce off the gateway when it guards the door, and get through when it does not. */
    const flow = () => {
      const ids = []; ['internet'].concat(hops.map(h => h.id)).forEach(id => { if (ids[ids.length - 1] !== id) ids.push(id); });
      const pts = ids.map(centre); if (pts.some(p => !p)) return 0;
      const aff = C.def.affects || [];
      let fi = ids.length - 1;
      if (!t.w.ok) fi = ids.length - 1;
      else if (!r.ok) { const svc = ids.findIndex(id => nodes[id] && nodes[id].kind !== 'internet' && cat(id) === 'service'); const k = ids.findIndex((id, j) => j > 0 && aff.includes((nodes[id] || {}).kind)); fi = C.kind === 'rush' ? (svc > 0 ? svc : ids.length - 1) : (k > 0 ? k : (svc > 0 ? svc : ids.length - 1)); }
      const gate = ids.findIndex(id => ['gateway', 'edge'].includes(cat(id)));
      const seg = 420, out = [], pods = !!SDT.board.theme(ui.view).pods, PKC = ['#ff8a4c', '#3ba3f2', '#ef5c93', '#8e7cf5'], hit = new Set();
      for (let j = 0; j < C.packets; j++) {
        const bad = C.kind === 'attack' && j % 2 === 1, dot = document.createElement('i');
        dot.className = 'lx-pk' + (bad ? ' bad' : '') + (pods ? ' podk' : ''); if (pods) dot.style.setProperty('--pkc', PKC[j % PKC.length]); pk.appendChild(dot);
        let to = ids.length - 1, end = 'done';
        if (bad && r.ok && gate > 0) { to = gate; end = 'blocked'; }
        else if (bad && !r.ok) { to = fi; end = 'breach'; }
        else if (!r.ok && !bad && C.kind !== 'attack') { to = fi; end = C.kind === 'rush' ? 'jam' : 'burst'; }
        const kf = pts.slice(0, to + 1).map(p => ({ transform: `translate(${p.x}px,${p.y}px) translate(-50%,-50%)` }));
        if (kf.length < 2) kf.unshift(kf[0]);
        const last = pts[to], jit = () => (Math.random() - 0.5) * 34;
        if (end === 'blocked') kf.push({ transform: `translate(${last.x - 26}px,${last.y + 14}px) translate(-50%,-50%) scale(.6)`, opacity: 0.2 });
        else if (end === 'jam') kf.push({ transform: `translate(${last.x + jit()}px,${last.y + jit()}px) translate(-50%,-50%)`, background: '#ef5350' });
        else if (end === 'breach' || end === 'burst') kf.push({ transform: `translate(${last.x}px,${last.y}px) translate(-50%,-50%) scale(2.2)`, opacity: 0, background: '#ef5350' });
        else kf.push({ transform: `translate(${last.x}px,${last.y}px) translate(-50%,-50%) scale(.4)`, opacity: 0 });
        const a = dot.animate(kf, { duration: seg * kf.length, delay: j * 130, easing: 'linear', fill: 'both' });
        a.onfinish = () => {
          if (stop) return;
          const bid = ids[to], b = board.querySelector(`.bldg[data-id="${bid}"]`);
          if (!hit.has(end + bid)) { hit.add(end + bid); if (end === 'blocked') SDT.fx.blocked(board, bid); else if (end !== 'done') SDT.fx.fail(board, bid); }
          if (end === 'blocked') { const s = document.createElement('b'); s.className = 'lx-pop'; s.textContent = '🛡'; s.style.left = last.x + 'px'; s.style.top = last.y + 'px'; pk.appendChild(s); setTimeout(() => s.remove(), 900); }
          if ((end === 'breach' || end === 'burst' || end === 'jam') && b) b.classList.add('lx-down');
          if (end === 'done' && b && j === C.packets - 1) b.classList.add('lx-lit');
        };
        out.push(seg * kf.length + j * 130);
      }
      return Math.max(0, ...out);
    };
    const react = () => {
      if (stop) return;
      zone.appendChild(crowd); putCrowd(); crowd.classList.remove('away');
      const bubs = r.ok ? ['😀', '❤️', '✓', '🎉', '👍'] : C.kind === 'rush' || C.kind === 'wait' ? ['⏳', '😩', '💢', '😠'] : ['😠', '💢', '😞', '❌'];
      crowd.querySelectorAll('.cp').forEach((el, i) => {
        const bad = el.classList.contains('bad');
        el.classList.add(bad ? (r.ok ? 'foiled' : 'gloat') : (r.ok ? 'happy' : (i % 3 === 0 ? 'leave' : 'sad')));
        const e = document.createElement('b'); e.className = 'cp-say'; e.textContent = bad ? (r.ok ? '🚫' : (i % 2 ? '😈' : '💸')) : bubs[i % bubs.length]; e.style.animationDelay = (i % 7) * 0.08 + 's'; el.appendChild(e);
      });
      crowd.querySelector('.cw-head').textContent = r.ok ? (C.kind === 'attack' ? 'Attackers turned away, everyone else served' : 'Served, and happy about it') : r.partial ? 'Some got through. Some gave up.' : (C.kind === 'attack' ? 'The attackers got in' : 'They gave up and left');
      react0();
      setTimeout(() => { if (!stop) crowd.classList.add('away'); }, 2600);
      setTimeout(() => { if (!stop) crowd.remove(); }, 3200);
    };
    let k = 0, flowMs = 0;
    const step = () => {
      if (stop || !g.isConnected) return;
      if (k >= hops.length) {
        if (r.ok) SDT.fx.win(board, 'internet');
        if (!r.ok) { const last = board.querySelector(`.bldg[data-id="${hops[hops.length - 1].id}"]`); if (last && !t.w.ok) last.classList.add('lx-down'); g.querySelector('.g-say').textContent = t.w.ok ? (r.why ? r.why.charAt(0).toUpperCase() + r.why.slice(1) + '.' : 'It gave way here.') : (t.w.why || 'Stuck here.'); g.classList.add('sad'); }
        setTimeout(() => { if (stop) return; g.remove(); tags.remove(); pk.remove(); zone.classList.remove('overhead'); SDT.board.flatTo(0, () => { SDT.board.view = keepView; redraw(); }, 700).then(react); }, 2000);
        return;
      }
      const h = hops[k], b = board.querySelector(`.bldg[data-id="${h.id}"]`), zr = zr0();
      if (b) { const br = b.getBoundingClientRect(); g.style.left = (br.left + br.width / 2 - zr.left) + 'px'; g.style.top = (br.top + br.height * .55 - zr.top) + 'px'; g.classList.toggle('flip', br.left - zr.left > zr.width * .6); b.classList.add('lx-lit'); SDT.fx.use(board, h.id, { ticket: h.id === 'internet' && /link/i.test(h.text || '') }); }
      g.querySelector('.g-say').textContent = h.text || '';
      SDT.sound.play('click'); k++; setTimeout(step, Math.max(900, k === hops.length ? flowMs - (hops.length - 1) * 900 : 900));
    };
    /* 1. The crowd gathers at the entrance in the live 3/4 city. 2. The camera tilts overhead and the
       city spreads out; requests flow and Alex follows the path. 3. Back to 3/4: the crowd reacts. */
    const keepView = SDT.board.view;
    zone.appendChild(crowd); putCrowd(); SDT.sound.play(C.kind === 'attack' ? 'alarm' : 'pop');
    setTimeout(() => {
      if (stop) return;
      crowd.classList.add('away');
      zone.classList.add('overhead');
      SDT.board.view = null;   // overhead shows the whole city, spread out
      SDT.board.flatTo(SDT.board.walkFlat(ui.view, 0.35), redraw, 700).then(() => { if (stop) return; crowd.remove(); crowd.classList.remove('away'); zone.appendChild(pk); zone.appendChild(tags); zone.appendChild(g); place(); flowMs = flow(); step(); });
    }, 1200);
    walker = { stop: () => { if (!stop && SDT.board.flat) SDT.board.view = keepView; const was = stop; stop = true; if (!was) react0(); g.remove(); tags.remove(); pk.remove(); crowd.remove(); zone.classList.remove('overhead'); SDT.board.flat = 0; } };
    return 1200 + 700 + Math.max(hops.length * 900, 2400) + 2000 + 700 + 2600;
  }
  function eventCard(ui) {
    const l = ensure(ui), res = l.results || [];
    const viewing = l.show != null, auto = autoOn(ui) && !held;
    const i = viewing ? l.show : l.stage === 'incoming' ? l.step : l.stage === 'result' ? l.step - 1 : -1;
    const r = res[i]; if (!r) return '';
    const def = ui.L.incidents.find(x => x.id === r.id) || {}, last = l.step >= res.length;
    /* A timed day plays itself: the card says so and offers to skip ahead, instead of a button you must press. */
    const autoLine = (txt, ms, fast) => `<div class="evc-autoline"><span>${SDT.icon('clock', 13)} ${txt}</span><button type="button" class="lnk" data-evt="1">Skip ahead <kbd>Enter</kbd></button>${!last ? '<button type="button" class="lnk" data-evrest="1">Play the rest</button>' : ''}</div><div class="evc-auto ${fast ? 'fast' : ''}" aria-hidden="true"${ms ? ` style="--dur:${ms}ms"` : ''}><i></i></div>`;
    if (!viewing && l.stage === 'incoming') return `<section class="panel evcard incoming" id="evcard"><div class="evc-h"><span class="li-ico">${SDT.icon(r.icon, 20)}</span><div><small>Event ${i + 1} of ${res.length} · incoming</small><h3>${SDT.esc(r.title)}</h3></div></div>
      <p>${SDT.esc(stake(ui, r))}.${SDT.isPrep() ? ' The interviewer asks: what happens to your design now?' : ` Up to <b>${SDT.money(r.unprotected)}</b> is at risk if the design does not handle it.`}</p>
      <p class="fine">Watch the system: the components in its way light up.</p>
      ${auto ? autoLine('The day plays itself: here it comes', 0, true) : '<button type="button" class="btn primary" data-evt="1">See what happens <kbd>Enter</kbd></button>'}</section>`;
    const fixWhy = r.ok ? SDT.esc(r.fix) : SDT.esc(r.why.charAt(0).toUpperCase() + r.why.slice(1)) + '.' + (String(r.id).startsWith('works:') && (fixStep(ui, r) || {}).title === (SDT.get('phase', 'build') || {}).title ? ' <span class="fine">Walk it in the high-level design to see the hop where it stops.</span>' : '');
    const hf = !r.ok && def.hotfix ? `<p class="fine early">${SDT.icon('gear', 12)} A hotfix is on the desk after the day ends: ${SDT.esc(def.hotfix.label)}.</p>` : '';
    return `<section class="panel evcard ${r.ok ? 'ok' : r.partial ? 'meh' : 'no'} ${l.stage !== 'result' || landed === i ? 'landed' : ''}" id="evcard"><p class="evc-follow">Following it through your design…</p><div class="evc-h"><span class="li-ico">${SDT.icon(r.icon, 20)}</span><div><small>Event ${i + 1} of ${res.length} · ${r.ok ? 'handled' : r.partial ? 'wobbly' : 'outage'}</small><h3>${SDT.esc(r.title)}</h3></div></div>
      <p class="evc-why">${fixWhy}</p>
      ${SDT.isPrep() ? '' : `<p class="money-line">${r.ok ? `Lost ${SDT.money(r.loss)} instead of ${SDT.money(r.unprotected)}` : `Down ${r.minutes} min · lost ${SDT.money(r.loss)} · sales −${Math.round(r.rep * 100)}% for the season`}</p>${hf}`}
      ${!r.ok && !SDT.isPrep() && fixStep(ui, r) ? (fs => `<div class="evc-fix"><button type="button" class="btn" data-fixgo="${fs.i}">🔧 Fix it in ${SDT.esc(fs.title)} <span class="cost">+${fs.days}d · launch again</span></button><small>Back to the design, then the day replays with your fix.</small></div>`)(fixStep(ui, r)) : ''}
      ${!viewing && l.stage === 'result' && auto ? autoLine(last ? 'The day ends in a moment' : 'The next event comes in a moment', resultMs(ui, r)) : !viewing && l.stage === 'result' ? `<div class="evc-btns"><button type="button" class="btn primary" data-evt="1">${last ? 'End the day' : r.ok || !autoOn(ui) ? 'Next event' : 'Keep going'} <kbd>Enter</kbd></button>${!last ? '<button type="button" class="btn ghost small" data-evrest="1">Play the rest</button>' : ''}</div>${autoOn(ui) && !held && (r.ok || r.partial) && !last ? `<div class="evc-auto" aria-hidden="true" style="--dur:${resultMs(ui, r)}ms"><i></i></div>` : ''}` : `<button type="button" class="lnk" data-evshow="-1">${peekHeld ? 'Close and carry on' : 'Close'}</button>`}</section>`;
  }
  /* After the attacks: fix what broke, at post-launch prices. */
  function hotfixDesk(ui) {
    const opts = E.hotfixOptions(ui.L, ui.S);
    if (!opts.length) return '';
    return `<section class="panel hotfix"><h2>Hotfix desk <small>fix what broke, at post-launch prices</small></h2>
      <p class="fine">A fix stops the damage from the day it lands. Money already lost stays lost, and some trust never comes back.</p>
      <ul class="hflist">${opts.map(o => `<li class="${o.on ? 'on' : ''}"><div class="hfh">${SDT.icon(o.icon, 16)} <b>${SDT.esc(o.hf.label)}</b><span class="kind k-${o.hf.kind}">${o.hf.kind === 'contract' ? 'API contract change' : o.hf.kind === 'data' ? 'data change' : 'infrastructure'}</span></div>
        <div class="hfm">${SDT.money(o.hf.cost)} · lands in ${o.hf.lag} days${o.perDay ? ` · stops ${SDT.esc(o.perDay.label.toLowerCase())}` : ''}</div>
        ${o.hf.why ? `<p class="fine">${SDT.esc(o.hf.why)}</p>` : ''}
        <p class="fine early">In design it would have cost: ${SDT.esc(o.hf.early)}.</p>
        <button type="button" class="btn small ${o.on ? '' : 'primary'}" data-hotfix="${o.id}">${o.on ? 'Undo hotfix' : 'Ship hotfix'} <span class="delta ${o.delta >= 0 ? 'pos' : 'neg'}">${o.delta >= 0 ? '+' : '−'}${SDT.money(Math.abs(o.delta))} for the season</span></button></li>`).join('')}</ul></section>`;
  }
  /* Full mode: the promises you made, what the design delivers, and which
     event tests each one. After the day, each shows how its event went. */
  function promisesPanel(ui) {
    const L = ui.L, S = ui.S, ev = E.evaluate(L, S), l = ensure(ui), res = l.results || E.runIncidents(L, S);
    const g = E.gauges(L, S, ev).filter(x => E.inScope(S, x.fid));
    if (!g.length) return '';
    const kept = g.filter(x => x.met).length;
    const rows = g.map(x => {
      const i = res.findIndex(r => r.tests === x.qid && (r.hits || []).includes(x.fid)), r = res[i], played = r && l.cut && i < l.step;
      const test = r ? (played ? (r.ok ? `held up to ${SDT.esc(r.title.charAt(0).toLowerCase() + r.title.slice(1))}` : `${r.partial ? 'wobbled' : 'broke'}: ${SDT.esc(r.title.charAt(0).toLowerCase() + r.title.slice(1))}`) : `tested by ${SDT.esc(r.title.charAt(0).toLowerCase() + r.title.slice(1))}`) : (SDT.isPrep() ? 'no event tests it directly' : 'shows in daily sales');
      return `<li class="${x.met ? 'ok' : 'no'}"><span class="pm">${x.met ? '✓' : '✗'}</span><div><b>${SDT.esc(x.feature)} · ${SDT.esc(x.quality)} ${SDT.esc(x.target)}</b><small>design: ${SDT.esc(x.actual)} · ${test}</small></div></li>`;
    }).join('');
    return `<section class="panel promises"><h2>${SDT.icon('shield', 18)} Promises on the line <small>${kept} of ${g.length} kept by the design</small></h2><ul class="pmlist">${rows}</ul>
      ${SDT.isPrep() ? '' : '<p class="fine">Each kept promise adds 1% to daily sales and each broken one costs 2%, on top of what its event does.</p>'}</section>`;
  }
  /* Full mode: the team is set here, just before the ribbon. One row of
     buttons, each showing what it does to launch day and payroll, and one
     line with where that leaves the plan. The manager's start day sits behind
     "More". */
  function teamBlock(ui) {
    if (!SDT.teamUI.enabled()) return '';
    const L = ui.L, S = ui.S, t = E.team(L, S), tm = L.team, T = SDT.teamUI;
    const now = E.plan(L, S).launch, daily = E.dailySalary(L, S), eff = E.efficiency(L, S);
    const dd = to => { const d = Math.ceil(to) - Math.ceil(now); return (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d) + 'd'; };
    const btn = (kind, label, ok, cls) => { const r = ok ? T.tryTeam(ui, kind) : null; return `<button type="button" class="btn small ${cls || ''}" data-team="${kind}" ${r ? `data-ghost="${r.launch}"` : 'disabled'}><b>${label}</b>${r ? `<small>${dd(r.launch)} · ${r.daily >= daily ? '+' : '−'}${SDT.money(Math.abs(r.daily - daily))}/day</small>` : ''}</button>`; };
    const P = JSON.parse(JSON.stringify(S)); P.launch = null; if (P.team.keep == null) P.team.keep = E.bestKeep(L, P);
    const se = E.season(L, P), cash = E.cashLeft(L, S), late = Math.ceil(now) - E.W(L, S).days;
    return `<section class="panel launchteam"><h2>${SDT.icon('users', 18)} Your team <small>set before the ribbon</small></h2>
      <div class="lt-row"><div class="lt-people">${T.people(t.size, { mgr: t.mgr, typing: true })}</div>
        <p><b>${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ` + ${t.mgr} manager${t.mgr > 1 ? 's' : ''}` : ''}</b> · ${SDT.money(daily)}/day · ${Math.round(eff * 100)}% of their time building</p></div>
      <div class="lt-btns">${btn('hire', '+ Engineer', t.size < tm.max, 'primary')}${btn('fire', '− Engineer', t.size > 1)}${tm.mgrSalary ? btn('mhire', '+ Manager', t.mgr < (tm.mgrMax || 2)) + btn('mfire', '− Manager', t.mgr > 0) : ''}</div>
      <p class="lt-out ${late > 0 || cash < 0 ? 'warn' : ''}">Launch <b>day ${Math.ceil(now)}</b> (${late > 0 ? late + ' late' : -late + ' early'}) · <b>${SDT.money(cash)}</b> at launch · projected <b>${SDT.money(se.profit)}</b> ${se.stars ? '★'.repeat(se.stars) : ''}</p>
      <p class="fine">Every engineer counts from day 1. Past ${tm.selfOrg} engineers, coordination eats their time unless a manager keeps them in sync. Who stays after launch is set to what earns the most.</p>
      ${t.mgr ? `<details class="lt-more"><summary>When the manager starts</summary>${T.panel(ui).replace(/^[\s\S]*?(<div class="mdays">[\s\S]*?<\/div>)[\s\S]*$/, '$1')}</details>` : ''}
    </section>`;
  }
  /* Quick mode: say which team was picked, and why. */
  function autoTeamNote(ui) {
    const t = E.team(ui.L, ui.S), k = E.keep(ui.L, ui.S);
    return `<section class="panel autoteam"><h2>${SDT.icon('users', 18)} Your team <small>picked for you in Quick mode</small></h2><p>${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ' and a manager' : ''} built it, the size that earns the most for this design; ${k} stay${k === 1 ? 's' : ''} after launch to look after it. Choosing the team yourself is part of Full mode.</p></section>`;
  }
  /* Payroll piled up through planning is paid here, once. */
  function payday(ui) {
    const L = ui.L, S = ui.S, t = E.team(L, S), day = Math.ceil(E.plan(L, S).launch), pay = E.teamCost(L, S), left = E.cashLeft(L, S);
    return `<div class="payday">${SDT.icon('users', 18)}<div><b>Payday: ${SDT.money(pay)}</b> for ${t.size} ${t.size === 1 ? 'person' : 'people'}${t.mgr ? ` and ${t.mgr} manager${t.mgr > 1 ? 's' : ''}` : ''} over ${day} days, paid from cash.${left < 0 ? ` It came up ${SDT.money(-left)} short, so the bank covers the rest.` : ''}</div></div>`;
  }
  function closed(root, ui) {
    const s = E.season(ui.L, ui.S);
    root.innerHTML = `<div class="build launch">
      <section class="panel boardp"><div class="board-h"><h2>The doors never opened</h2></div>
        <div class="board-holder"><div class="board-wrap" id="board"></div><div class="closed-sign"><b>Closed</b><span>Out of money on day ${s.bankruptDay}</span></div></div></section>
      <div class="side"><section class="panel"><h2>Bankrupt before launch</h2>
        <p>The plan cost more than the funding plus everything the bank would lend. Salaries stopped on day ${s.bankruptDay}, and nothing was ever sold.</p>
        <p class="fine">Smaller scope, a leaner build or a different team size would have fit the money.</p></section></div></div>`;
    SDT.board.draw(root.querySelector('#board'), ui, { view: 'main' });
    root.querySelector('.board').classList.add('dead');
    ui.say('We ran out of money before we could open.', 'sweat');
  }
  let drawer, drawerAuto = null, lxFull = false;
  let traceFid = null;  /* the requirement whose customer you tapped: the map shows only its route */
  let counting = false, held = false, peekHeld = false, autoT = null, walkMs = 0, landed = -1;
  /* Timed games play the day by themselves: each event arrives, lands, and the next follows.
     Nothing waits for a click, not even an outage: its card keeps Fix it, and every played event opens again from the timeline.
     Pause holds the day any time; peeking at a played event pauses it until you close that card. */
  const autoOn = ui => !SDT.isPrep() && !!(SDT.timer && SDT.timer.enabled(ui)) && (!navigator.webdriver || SDT.config.timed === 'force');
  function autoplay(root, ui) {
    clearTimeout(autoT); autoT = null;
    const l = ensure(ui); if (!autoOn(ui) || held || !l.cut || !l.results || counting) return;
    const r = l.stage === 'result' ? l.results[l.step - 1] : null, done = l.step >= l.results.length;
    if (done && l.stage !== 'result') return;
    if (l.show != null) return;                     // you are reading a played event
    const wait = l.stage === 'incoming' ? 2300 : l.stage === 'result' ? resultMs(ui, r) : 1400;
    autoT = setTimeout(() => { if (document.body.dataset.phase !== 'launch' || !document.body.contains(root.firstElementChild)) return; nextEvent(root, ui); }, wait);
  }
  function cutRibbon(root, ui) {
    const l0 = ensure(ui);
    E.team(ui.L, ui.S).keep = E.keepBest(ui.L, ui.S);
    if (SDT.timer) SDT.timer.stop(ui);
    l0.cut = true; l0.stage = null; l0.results = E.runIncidents(ui.L, ui.S); ui.save();
    SDT.sound.play('cheer'); ui.confetti(120);
    ui.banner(SDT.isPrep() ? 'Launch day' : 'We are live!', SDT.isPrep() ? 'Here come the deep-dive questions.' : 'The first order just came in.', 'good');
    setTimeout(() => SDT.crew.cheer(), 60);
    if (SDT.isPrep()) ui.say('Let us see how your design holds up.', 'idle', 'interviewer'); else ui.say('We are open! Here they come...', 'happy');
    draw(root, ui);
  }
  function draw(root, ui, inc, phase) {
    const l = ensure(ui), L = ui.L;
    const total = (l.results || E.runIncidents(L, ui.S)).length;
    const done = l.cut && l.step >= total;
    const ev = E.evaluate(L, ui.S), quick = ui.mode() === 'quick', prep = SDT.isPrep();
    const card = eventCard(ui);
    /* Same shape as High-level design: the map is the stage. The day's gauges sit on it top left, the
       map's own controls top right, the event card (with its trace through the design) on the right,
       the day's events along the bottom, and the team, promises, payday and hotfixes open as cards
       from chips on the map instead of panels below it. */
    const rr = l.results && (l.show != null ? l.results[l.show] : l.stage === 'result' ? l.results[l.step - 1] : null);
    const drawers = [
      !l.cut && !quick && !prep && teamBlock(ui) ? ['team', `${SDT.icon('users', 14)} Team`, teamBlock(ui)] : null,
      !l.cut && quick && !prep ? ['team', `${SDT.icon('users', 14)} Team`, autoTeamNote(ui)] : null,
      !quick && promisesPanel(ui) ? ['promises', `${SDT.icon('shield', 14)} Promises`, promisesPanel(ui)] : null,
      prep ? null : ['payday', `${SDT.icon('users', 14)} Payday`, `<section class="panel paydayp">${payday(ui)}</section>`],
      done && !l.stage && !prep && hotfixDesk(ui) ? ['hotfix', `${SDT.icon('wrench', 14)} Hotfix desk`, hotfixDesk(ui)] : null
    ].filter(Boolean);
    if (drawer === undefined) drawer = !l.cut && !quick && !prep && !matchMedia('(max-width: 700px)').matches ? 'team' : null;
    if (done && !l.stage && drawerAuto !== 'hotfix' && drawers.some(d => d[0] === 'hotfix')) { drawer = 'hotfix'; drawerAuto = 'hotfix'; }
    if (drawer && !drawers.some(d => d[0] === drawer)) drawer = null;
    root.innerHTML = `<div class="launch2 ${l.cut ? 'live' : 'pre'} ${done && !l.stage ? 'over' : ''} ${lxFull ? 'lxfull' : ''}">
      <section class="lx-stage">
        <div class="board-holder lx-board"><div class="board-wrap" id="board"></div>
          <div class="lx-hud${SDT.fold.cls('lxhud')}" data-ovf="lxhud">${SDT.fold.btn('lxhud', 'Gauges')}${control(ui)}<div class="lx-chips" role="group" aria-label="Launch day">${drawers.map(([k, t]) => `<button type="button" class="mb-chip ${drawer === k ? 'on' : ''}" data-drawer="${k}" aria-pressed="${drawer === k}">${t}</button>`).join('')}</div></div>
          <div class="mapctl" role="group" aria-label="Map"><button type="button" data-lxzoom="in" aria-label="Zoom in">+</button><button type="button" data-lxzoom="out" aria-label="Zoom out">−</button><button type="button" data-lxzoom="fit" aria-label="Fit: show the whole system" title="Fit: show the whole system">${SDT.icon('fit', 17)}</button><button type="button" data-lxrot="-1" aria-label="Rotate left">⟲</button><button type="button" data-lxrot="1" aria-label="Rotate right">⟳</button><button type="button" class="mc-full" data-lxfull="1" aria-pressed="${lxFull}" aria-label="${lxFull ? 'Leave full screen' : 'Full screen'}" title="${lxFull ? 'Leave full screen' : 'Full screen'}">${SDT.icon(lxFull ? 'shrink' : 'expand', 17)}</button></div>
          ${drawers.length ? `<div class="lx-drawer ${drawer ? 'open' : ''}" role="region" aria-label="${drawer ? SDT.esc(drawers.find(d => d[0] === drawer)[1].replace(/<[^>]+>/g, '').trim()) : 'Launch day details'}">${drawer ? `<button type="button" class="x lx-dx" data-drawer="${drawer}" aria-label="Close">${SDT.icon('x', 14)}</button>` : ''}${drawers.map(d => `<div class="lx-dp" data-dp="${d[0]}" ${drawer === d[0] ? '' : 'hidden'}>${d[2]}</div>`).join('')}</div>` : ''}
          ${l.cut ? '' : `<div class="lx-open"><small>${prep ? 'Deep dives' : quick ? 'Opening day · does it all work?' : 'Opening day · do your promises hold?'}</small><h2>${prep ? 'Your design, under questioning' : `${SDT.esc(L.name || 'It')} goes live`}</h2><p>${total} event${total === 1 ? '' : 's'} today. ${prep ? 'Each one is a deep-dive question.' : quick ? 'Real people try every requirement, then one mild spike.' : 'Every promise meets the full peak.'}</p>${prep ? '' : promList(ui)}${prep ? '' : '<div class="lx-ribbon" aria-hidden="true"><i></i><i></i><b>🎀</b></div>'}<button type="button" class="btn primary big lx-cut" data-cut="1">${prep ? 'Start the deep dives' : '✂ Cut the ribbon'}</button><div class="lx-count" aria-hidden="true"></div></div>`}
          ${card || rr ? `<div class="lx-card${SDT.fold.cls('lxcard')}" data-ovf="lxcard">${SDT.fold.btn('lxcard', 'Event')}${card || ''}${rr ? traceHtml(ui, rr) : ''}</div>` : ''}
          ${l.cut && !l.stage && !done ? `<div class="lx-go"><button type="button" class="btn primary big" data-evt="1">${l.step ? 'Next event' : 'Here comes the first event'} <kbd>Enter</kbd></button><button type="button" class="btn ghost small" data-evrest="1">Play the rest</button></div>` : ''}
          ${done && !l.stage && l.show == null ? `<div class="lx-end"><small>The day is over</small><h2>${l.results.filter(r => r.ok).length} of ${total} handled</h2><p>${prep ? 'Tap any event to read it again, or head to the feedback.' : 'Tap any event to read it again, fix what broke, or head to the report card.'}</p></div>` : ''}
        </div>
        ${timeline(ui)}
      </section>
    </div>`;
    /* Launch keeps the same green city you built (no schematic swap); events tilt it overhead while Alex walks them. */
    const opts = Object.assign({ ev }, boardOpts(ui, inc, phase), { view: 'main' }, traceFid ? { drawFid: traceFid } : {}); lastOpts = opts;
    /* Full screen: the map fills the whole screen, not just the width (the frame is padded to the screen's shape, keeping the view's centre). */
    SDT.board.aspect = null;
    /* Desktop: the map takes the screen's full width and every pixel of height down to the events and the bottom bar. */
    const bd = root.querySelector('.lx-board');
    if (!lxFull && innerWidth > 700 && bd) { const top = bd.getBoundingClientRect().top + scrollY, tl = root.querySelector('.lx-tl'), ceo = document.getElementById('ceo');
      const h = Math.max(460, Math.round(innerHeight - top - (tl ? tl.getBoundingClientRect().height + 8 : 0) - (ceo ? ceo.getBoundingClientRect().height : 0) - 16));
      bd.style.height = h + 'px'; const w = bd.getBoundingClientRect().width; if (w > 0) SDT.board.aspect = h / w;
      const v = SDT.board.view; if (v && SDT.board.aspect) { const cy = v.y + v.h / 2; v.h = v.w * SDT.board.aspect; v.y = cy - v.h / 2; }
      if (!root._lxfit) { root._lxfit = true; let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (root.isConnected && root.querySelector('.lx-board') && SDT.ui && SDT.ui.S) { SDT.board.view = null; SDT.ui.render(); } }, 250); }); } }
    else if (lxFull) { const z = root.querySelector('.lx-board').getBoundingClientRect(); if (z.width > 0 && z.height > 0) SDT.board.aspect = z.height / z.width;
      const v = SDT.board.view; if (v && SDT.board.aspect) { const cy = v.y + v.h / 2; v.h = v.w * SDT.board.aspect; v.y = cy - v.h / 2; } }
    SDT.board.draw(root.querySelector('#board'), ui, opts);
    SDT.crew.attach(root.querySelector('#board'), opts.view, l.cut ? E.keep(L, ui.S) : E.team(L, ui.S).size);
    if (l.cut) startTicker(ui);
    autoplay(root, ui);
    if (!l.cut && !prep && SDT.carry.due(ui.S, 'launch') && gaugesNow(ui).length) { SDT.carry.mark(ui.S, 'launch'); setTimeout(() => { if (root.isConnected && !ensure(ui).cut) carryIn(root, ui); }, 500); }
  }
  /* Design → launch hand-off (Dec 3): every promise arrives with what the design now delivers for it,
     and lands on the opening card, where the day will test it. */
  const gaugesNow = ui => E.gauges(ui.L, ui.S, E.evaluate(ui.L, ui.S)).filter(x => E.inScope(ui.S, x.fid));
  function promList(ui) {
    const g = gaugesNow(ui); if (!g.length) return '';
    return `<ul class="lx-prom" aria-label="Promises on the line">${g.map(x => `<li class="${x.met ? 'ok' : 'no'}" data-pcell="${SDT.esc(x.cell)}"><span class="pm" aria-hidden="true">${x.met ? '✓' : '✗'}</span><span><b>${SDT.esc(x.quality)} ${SDT.esc(x.target)}</b> · ${SDT.esc(x.feature)}<small>your design: ${SDT.esc(x.actual)}${x.met ? '' : ' · at risk'}</small></span></li>`).join('')}</ul>`;
  }
  function carryIn(root, ui) {
    const g = gaugesNow(ui), L = ui.L;
    SDT.carry({ title: 'From your design', sub: 'Every promise you made, and what your design now delivers for it. Launch day tests each one.', go: 'Take them to launch',
      groups: [{ label: 'Promises and your design', items: g.map(x => { const q = L.qualities.find(y => y.id === x.qid) || {};
        return { style: `--c:${SDT.reqColor(L, x.fid)}`, html: `<div class="cr-card cr-pm ${x.met ? 'ok' : 'no'}"><b>${SDT.icon(q.icon || 'check', 13)} ${SDT.esc(x.quality)} ${SDT.esc(x.target)} <small>· ${SDT.esc(x.feature)}</small></b><i>${x.met ? '✓' : '✗'} your design: ${SDT.esc(x.actual)}</i></div>`, to: () => root.querySelector(`.lx-prom [data-pcell="${CSS.escape(x.cell)}"]`) }; }) }] });
  }
  function startTicker(ui) {
    const el = document.getElementById('rev');
    if (!el) return;
    const L = ui.L, l = ui.S.launch;
    const full = E.revenueDay(L, ui.S, E.evaluate(L, ui.S));
    const res = l.results || [];
    const lost = res.slice(0, l.step).reduce((t, r) => t + r.loss, 0);
    const target = Math.max(0, Math.round(full * (l.step + 1) / (res.length + 1) - lost));
    let cur = +(el.dataset.v || 0);
    clearInterval(ticker);
    ticker = setInterval(() => {
      if (!document.body.contains(el)) { clearInterval(ticker); return; }
      cur += Math.max(1, (target - cur) / 12);
      if (cur >= target) { cur = target; clearInterval(ticker); }
      el.textContent = SDT.money(cur);
    }, 60);
  }
  function bringCard() { const c = document.getElementById('evcard'); if (c && c.scrollIntoView && innerWidth < 860) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function nextEvent(root, ui) {
    const l = ensure(ui);
    if (busy || !l.cut || !l.results) return;
    /* Moving on mid-follow lands the result at once (stopping the walk plays its payoff). */
    if (walker) { walker.stop(); walker = null; root.classList.remove('lx-following'); }
    l.show = null;
    if (l.stage === 'incoming') {
      const inc = l.results[l.step];
      l.step++; l.stage = 'result'; ui.save(); if (SDT.scenes) SDT.scenes.render(ui);
      landed = -1; root.classList.add('lx-following');
      draw(root, ui, inc, 'hit'); bringCard();
      /* The payoff lands when the crowd reacts, after the request has been followed through the city. */
      walkMs = walkBoard(root, ui, inc, { onReact: () => {
        landed = l.step - 1; const ec = document.getElementById('evcard'); if (ec) ec.classList.add('landed'); root.classList.remove('lx-following');
        SDT.crew.mood(inc.ok ? 'happy' : 'sweat');
        if (inc.ok) { SDT.sound.play('handled'); ui.confetti(30); ui.say(SDT.pick(['The system just handled it. I love this team.', 'Barely a blip!', 'That is what good design buys you.']), 'happy'); }
        else { SDT.sound.play('error'); ui.say(inc.partial ? 'We survived, but it hurt.' : `That cost us. ${SDT.word('Many')} noticed.`, 'sweat'); }
      } });
      return;
    }
    if (l.step >= l.results.length) { l.stage = null; ui.save(); draw(root, ui); SDT.sound.play('cheer'); ui.say('What a day. Let\'s see how we did.', 'happy'); return; }
    const inc = l.results[l.step];
    l.stage = 'incoming'; ui.save();
    SDT.sound.play('alarm');
    draw(root, ui, inc, 'warn'); bringCard();
    const hit = hitNodes(ui, inc);
    SDT.crew.send(hit.length ? hit : [{ c: 3, r: 1 }], { n: 3, fast: true, mood: 'sweat', workMood: 'sweat', work: 2600, doneMood: 'sweat' });
    ui.say('Uh oh. ' + inc.title + '!', 'sweat');
  }
  /* Skip ahead: play every remaining event at once. */
  function playRest(root, ui) {
    const l = ensure(ui); if (!l.cut || !l.results) return;
    l.step = l.results.length; l.stage = null; l.show = null; ui.save(); if (SDT.scenes) SDT.scenes.render(ui);
    SDT.sound.play('whoosh'); draw(root, ui);
    const bad = l.results.filter(r => !r.ok).length;
    ui.say(bad ? `${bad} of ${l.results.length} hurt. Tap any event to read what happened.` : 'Every event handled. What a day.', bad ? 'sweat' : 'happy');
  }

  SDT.define('phase', 'launch', {
    title: 'Launch day', short: 'Launch', hi: 'Deep dives, tested live', nextLabel: () => SDT.isPrep() ? 'Feedback' : 'Report card',
    brief(ui) { return ui.mode() === 'quick' ? { who: 'ops', mood: 'idle', text: 'Launch day. One question today: does everything we promised to build actually work?' } : { who: 'ops', mood: 'idle', text: 'Launch day. Set the team, then we find out which promises hold.' }; },
    render(root, ui) {
      SDT.board.flat = 0;
      busy = false; drawer = undefined; drawerAuto = null; lxFull = false; SDT.board.view = null; document.body.classList.remove('lx-full');
      if (ui.mode() === 'quick' && !(ui.S.launch && ui.S.launch.cut)) { const t = E.autoTeam(ui.L, ui.S); if (t) { ui.S.team = t; ui.save(); ui.hud(); } }
      if (E.season(ui.L, ui.S).bankruptBefore) { closed(root, ui); root.onclick = null; return; }
      draw(root, ui);
      root.onclick = e => {
        /* The map's controls and the cards on it. */
        const redraw = () => { const bd = root.querySelector('#board'); if (bd) SDT.board.draw(bd, ui, lastOpts); };
        const dr = e.target.closest('[data-drawer]'), lz = e.target.closest('[data-lxzoom]'), lr = e.target.closest('[data-lxrot]'), lf = e.target.closest('[data-lxfull]');
        if (dr) { drawer = drawer === dr.dataset.drawer ? null : dr.dataset.drawer; SDT.sound.play('click'); draw(root, ui); const nb = root.querySelector(`.lx-chips [data-drawer="${dr.dataset.drawer}"]`); if (nb) nb.focus({ preventScroll: true }); return; }
        if (lz) { const T = SDT.board.theme('main'); if (lz.dataset.lxzoom === 'fit') SDT.board.view = null; else SDT.board.zoomAt(T, root.querySelector('#board svg.board'), lz.dataset.lxzoom === 'in' ? 1.4 : 1 / 1.4); SDT.sound.play('click'); redraw(); return; }
        if (lr) { SDT.board.rotate(+lr.dataset.lxrot); SDT.sound.play('whoosh'); redraw(); return; }
        /* Tap a customer: the map shows only their route, and the latest event that tested their requirement plays again.
           Tap them again to see everything. */
        const cu = e.target.closest('.cust[data-door]');
        if (cu) { const f = cu.dataset.door, l = ensure(ui), res = l.results || []; traceFid = traceFid === f ? null : f; SDT.sound.play('click');
          if (traceFid) { let i = -1; for (let k = Math.min(l.step || 0, res.length) - 1; k >= 0; k--) if ((res[k].hits || []).includes(f)) { i = k; break; }
            const t = (ui.L.features.find(x => x.id === f) || {}).title || 'this';
            if (i >= 0 && l.show !== i) { const li = root.querySelector(`[data-evshow="${i}"]`); if (li) { li.click(); if (ensure(ui).show !== i) draw(root, ui); return; } }
            if (i < 0) ui.say(`${t}: nobody has tried it yet today. Its route is lit on the map.`, 'neutral'); }
          draw(root, ui); return; }
        if (lf) { lxFull = !lxFull; SDT.board.view = null; document.body.classList.toggle('lx-full', lxFull); SDT.sound.play('whoosh'); draw(root, ui); const nb = root.querySelector('[data-lxfull]'); if (nb) nb.focus({ preventScroll: true }); return; }
        const kb = e.target.closest('[data-keep]');
        if (kb && !kb.disabled) {
          const t = E.team(ui.L, ui.S);
          t.keep = Math.max(1, Math.min(t.size, E.keep(ui.L, ui.S) + (+kb.dataset.keep)));
          SDT.sound.play(+kb.dataset.keep > 0 ? 'hop' : 'whoosh'); ui.save(); draw(root, ui);
          const st = E.staffing(ui.L, ui.S, t.keep);
          ui.say(st.status === 'under' ? 'Too few people to keep the lights on...' : st.status === 'over' ? 'Plenty of hands. Maybe too many?' : 'That looks about right.', st.status === 'good' ? 'happy' : 'sweat');
          return;
        }
        /* The ribbon moment: 3, 2, 1, the scissors snip, the two halves fall away, then the day starts.
           (Never set data-go here: the step strip's handler reads data-go as "jump to step".) */
        if (e.target.closest('[data-cut]') && !counting && !navigator.webdriver && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const op = root.querySelector('.lx-open'), c = root.querySelector('.lx-count'); counting = true;
          if (op) op.classList.add('counting');
          let n = 3; const tick = () => {
            if (!c || !document.body.contains(c)) { counting = false; return; }
            c.textContent = n; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); SDT.sound.play('click');
            if (n-- > 1) return setTimeout(tick, 700);
            setTimeout(() => { if (op) op.classList.add('snip'); SDT.sound.play('whoosh'); setTimeout(() => { counting = false; cutRibbon(root, ui); }, 650); }, 700);
          };
          tick(); return;
        }
        if (counting) return;
        if (e.target.closest('[data-cut]')) cutRibbon(root, ui);
        else if (e.target.closest('[data-fixgo]')) { const i = +e.target.closest('[data-fixgo]').dataset.fixgo; clearTimeout(autoT); held = true; ui.go(i).then(() => { held = false; }); }
        else if (e.target.closest('[data-evhold]')) { held = !held; peekHeld = false; if (!held) ensure(ui).show = null; SDT.sound.play('click'); draw(root, ui); }
        else if (e.target.closest('[data-evt]')) nextEvent(root, ui);
        else if (e.target.closest('[data-evrest]')) playRest(root, ui);
        else if (e.target.closest('[data-evshow]')) { const l = ensure(ui), i = +e.target.closest('[data-evshow]').dataset.evshow; if (l.stage === 'incoming' && !autoOn(ui)) return;
          /* Mid-day, reading a played event pauses the day until you close it. */
          const nx = i < 0 || l.show === i ? null : i; if (l.stage && autoOn(ui) && nx != null && !held) { held = true; peekHeld = true; clearTimeout(autoT); }
          if (nx == null && peekHeld) { held = false; peekHeld = false; }
          l.show = nx; SDT.sound.play('click'); setTimeout(() => { if (l.show === i) walkBoard(root, ui, l.results[i]); }, 60); const r = l.results && l.results[l.show]; draw(root, ui, r || null, r ? 'hit' : null); bringCard(); }
        else if (e.target.closest('[data-hotfix]')) {
          const id = e.target.closest('[data-hotfix]').dataset.hotfix, l = ensure(ui);
          l.fixes = l.fixes || {};
          const on = !l.fixes[id]; if (on) l.fixes[id] = true; else delete l.fixes[id];
          ui.S.report = null; ui.save();
          SDT.sound.play(on ? 'coin' : 'click');
          ui.say(on ? SDT.pick(['Hotfix in progress. People will feel it in a few days.', 'Patching. Cheaper than another week of this.']) : 'Hotfix cancelled.', on ? 'happy' : 'idle');
          draw(root, ui); ui.refresh();
        }
      };
    },
    key(e, ui) {
      if (E.season(ui.L, ui.S).bankruptBefore) return false;
      const l = ui.S.launch;
      if (e.key === 'Enter' && l && l.cut && l.results && (l.step < l.results.length || l.stage)) { nextEvent(document.getElementById('stage'), ui); return true; }
      if (e.key === 'Enter' && l && !l.cut) { document.querySelector('[data-cut]').click(); return true; }
      return false;
    },
    validate(ui) {
      if (E.season(ui.L, ui.S).bankruptBefore) return null;
      const l = ui.S.launch;
      if (!l || !l.cut) return 'Cut the ribbon first!';
      if (!l.results || l.step < l.results.length || l.stage === 'incoming') return 'The day is not over yet: play the events, or Play the rest.';
      return null;
    },
    reset(S) { S.launch = null; }
  });
})();
