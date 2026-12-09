/* Menus: title screen, new-game flow, options. Rendered into #menu.
   Options are edited here and applied on Save, not live during play
   (sound is the exception: it can change any time from the pause menu). */
(function () {
  const E = SDT.engine;
  const $ = s => document.querySelector(s);
  const menu = SDT.menu = {};
  /* Game: how long, and what each length is about. `pitch` replaces the time when
     the game is turn-based; `perks` are what the mode does for you. */
  const LEN = [
    { id: 'quick', name: 'Quick', time: '15 minutes to launch', pitch: 'Get it working', text: 'Functional requirements, core entities, API and a high-level design that works end to end. Launch day checks that everything works.', perks: ['Non-functional requirements picked for you by a senior designer', 'Team picked for you', 'No deep dives'], ready: true },
    { id: 'full', name: 'Full', time: '45 minutes to launch', pitch: 'The whole interview', short: 'Every promise is yours, with deep dives and your own team. Launch day tests each promise at the peak.', text: 'You set every non-functional requirement, deep dive into scaling and redundancy, revise more cheaply and pick your team. Launch day tests every promise at the peak.', perks: [], ready: true },
    { id: 'sim', name: 'Simulation', time: 'Months after launch', pitch: 'Run it live', text: 'Run the live system: traffic grows, components strain, on-call staff, upgrades before things fall over.', perks: [], ready: false }
  ];
  /* Interview prep: Study or Practice, then Quick or Full, then a problem. No
     Simulation: it is not part of an interview. */
  const PREP = [
    { id: 'study', name: 'Study', text: 'No clock unless you want one: time yourself against a real interview whenever you like. Hello Interview\'s guidance on every step, the expert answer a tap away, and an interviewer\'s feedback after each step.', icon: 'search' },
    { id: 'practice', name: 'Practice', text: 'Interview conditions: a clock with a budget for each step, no hints, and the interviewer\'s feedback at the end.', icon: 'clock' }
  ];
  const LEN_PREP = [
    { id: 'quick', name: 'Quick', time: '15 minutes', pitch: 'Requirements to a working design', text: 'Functional and non-functional requirements, core entities, API and a high-level design that works. No deep dives.', ready: true },
    { id: 'full', name: 'Full', time: '45 minutes', pitch: 'The whole interview', text: 'Every step of the delivery framework, including deep dives into each non-functional requirement.', ready: true }
  ];
  const FOCUS = [
    { id: 'game', name: 'Game', text: 'Build a company and chase a high score.', icon: 'store' },
    { id: 'coach', name: 'Interview prep', text: 'Study or practise system design interviews, one problem at a time, following Hello Interview\'s delivery framework.', icon: 'clipboardish' }
  ];
  /* Credit: the framework this game follows, with links to its authors. */
  function hiCredit(cls) {
    const H = SDT.HI; if (!H) return '';
    return `<div class="hicredit ${cls || ''}"><span class="hi-mark" aria-hidden="true">HI</span><div><b>Based on Hello Interview's system design framework</b>
      <span>Every step follows their delivery framework. We're a fan project, not Hello Interview, and not affiliated with them.</span>
      <span class="hi-links"><a href="${H.framework}" target="_blank" rel="noopener">The framework ↗</a><a href="${H.site}" target="_blank" rel="noopener">hellointerview.com ↗</a><a href="${H.youtube}" target="_blank" rel="noopener">YouTube ↗</a></span></div></div>`;
  }
  menu.hiCredit = hiCredit;
  menu.show = (html, cls) => show(html, cls);

  function show(html, cls) {
    document.querySelectorAll('.confetti').forEach(c => c.remove());
    /* Menus never sit behind a game's pause cover or blur. */
    document.querySelectorAll('.pause-cover').forEach(c => c.remove()); document.body.classList.remove('timer-paused');
    document.body.dataset.screen = 'menu';
    document.body.dataset.art = SDT.board.art().page;
    const m = $('#menu');
    m.className = 'menu' + (cls ? ' screen-' + cls : '');
    m.innerHTML = html;
    window.scrollTo(0, 0);
    const f = m.querySelector('[data-focus]') || m.querySelector('button:not([disabled])');
    if (f) f.focus({ preventScroll: true });
    return m;
  }
  /* The title screen shows a real, complete design (Dec 4: the small level map with its Clients strip no longer fit):
     a flash-sale store laid out the way an architecture diagram reads, left to right. Client → Front Door (CDN, WAF,
     product images from Blob Storage) → API Management → three services (catalog ×2, cart, order ×3; the badge counts extra copies) → Redis,
     Cosmos DB, AI Search, Azure SQL → Service Bus → Functions workers → the payment provider and email, with
     Web PubSub pushing live stock back to the app and Monitor watching it all. Built from the capstone level's
     reference, so every call is one the engine accepts. */
  function showcase() {
    const base = SDT.get('level', 'sneakers-1');
    if (!base) { const L = E.level(), id = (L.scenarios || []).find(x => x.id === 'ideal'); return { L, S: id ? E.buildState(L, id) : E.fresh(L), view: 'main' }; }
    const L = Object.assign({}, base, { name: 'Shop', fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 3 }, { id: 'payment', kind: 'payment', c: 11, r: 4 }], grid: { cols: 12, rows: 7 } });
    const ideal = (base.scenarios || []).find(x => x.id === 'ideal'), S = ideal ? E.buildState(L, ideal) : E.fresh(L);
    const I = (id, kind, c, r, name, cfg) => ({ id, kind, c, r, name: name || null, cfg: cfg || undefined });
    S.build.grid = { cols: 12, rows: 7 }; S.build.off = { c: 0, r: 0 };
    S.build.items = [
      I('e', 'edge', 2, 3), I('img', 'blob', 2, 1), I('m', 'monitor', 2, 6),
      I('g', 'gateway', 4, 3),
      I('cat', 'svc', 6, 1, 'Catalog svc', { inst: 1 }), I('cart', 'svc', 6, 3, 'Cart svc'), I('ord', 'svc', 6, 5, 'Order svc', { inst: 2 }),
      I('ca', 'cache', 8, 0), I('cdb', 'nosql', 8, 1), I('si', 'searchidx', 8, 2), I('kdb', 'nosql', 8, 3), I('odb', 'sql', 8, 5, null, { rep: 1 }), I('q', 'queue', 8, 6),
      I('w', 'worker', 10, 5, null, { inst: 1 }), I('mail', 'email', 10, 6), I('pub', 'push', 10, 2)
    ];
    const front = [['internet', 'e'], ['e', 'g']];
    S.build.paths = {
      browse: [...front, ['e', 'img'], ['g', 'cat'], ['cat', 'ca'], ['cat', 'cdb']],
      search: [...front, ['g', 'cat'], ['cat', 'si'], ['cat', 'ca'], ['cat', 'cdb']],
      cart: [...front, ['g', 'cart'], ['cart', 'kdb']],
      checkout: [...front, ['g', 'ord'], ['ord', 'odb'], ['ord', 'q'], ['q', 'w'], ['w', 'payment'], ['w', 'mail'], ['w', 'pub'], ['pub', 'internet']],
      orders: [...front, ['g', 'ord'], ['ord', 'odb']]
    };
    Object.keys(S.build.paths).forEach(f => { if (S.scope && S.scope.placed) S.scope.placed[f] = 'road'; });
    if (E.syncRoads) E.syncRoads(S);
    return { L, S, view: 'main' };
  }
  SDT.menu = SDT.menu || {}; SDT.menu.showcase = () => { const f = showcase(); return f;
  }
  let tourFake = null;
  function cityArt() {
    const fake = tourFake = showcase();
    const d = document.createElement('div');
    try { SDT.board.draw(d, fake, { view: 'main', noDoors: true }); } catch (e) { tourFake = null; const L = E.level(); SDT.board.draw(d, { L, S: E.fresh(L), view: 'main' }, { view: 'main' }); }
    return `<div class="ta-board">${d.innerHTML}</div>${tourFake ? `<button type="button" class="ta-go" data-tour="open">▶ See it work <small>tap the app</small></button><div class="ta-app" hidden></div><div class="ta-step" hidden role="status" aria-live="polite"></div>` : ''}`;
  }
  /* The title's design can be used (Dec 4: "it would be cool to use the app and walk through the scenarios of a
     complex working design"). Only the app is clickable: tapping it (or "See it work") opens the Shop app, and each
     of its screens walks its request through the design, hop by hop, with what happens at each part. */
  const tour = { fid: null, run: 0 };
  function tourWire(m) {
    const art = m.querySelector('.title-art'); if (!art || !tourFake) return;
    const { L, S } = tourFake, board = art.querySelector('.ta-board'), app = art.querySelector('.ta-app'), step = art.querySelector('.ta-step');
    const fids = Object.keys(S.build.paths), ft = f => (L.features.find(x => x.id === f) || {}).title || f;
    const draw = o => SDT.board.draw(board, tourFake, Object.assign({ view: 'main', noDoors: true }, o || {}));
    const appHtml = () => `<div class="ta-bar"><b>${SDT.icon('store', 15)} Shop app</b><button type="button" class="ta-x" data-tour="close" aria-label="Close the app">✕</button></div><p>Tap a screen to send its request through the design.</p>${fids.map(f => `<button type="button" class="ta-row ${tour.fid === f ? 'on' : ''}" data-tour="walk" data-fid="${f}" style="--c:${SDT.reqColor ? SDT.reqColor(L, f) : '#e45'}"><i></i>${SDT.esc(ft(f))}<span>${tour.fid === f ? 'walking…' : '▶'}</span></button>`).join('')}`;
    const open = () => { app.innerHTML = appHtml(); app.hidden = false; art.classList.add('ta-on'); const b = app.querySelector('.ta-row'); if (b) b.focus({ preventScroll: true }); };
    const close = () => { tour.run++; tour.fid = null; app.hidden = true; step.hidden = true; art.classList.remove('ta-on'); draw(); };
    const walk = async f => {
      const my = ++tour.run; tour.fid = f; app.innerHTML = appHtml();
      const r = E.walkReq(L, S, f), hops = r.steps.flatMap(x => x.hops), status = {}, roadStatus = {}, wait = ms => new Promise(ok => setTimeout(ok, ms));
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let prev = null;
      for (let k = 0; k < hops.length; k++) {
        if (my !== tour.run || !board.isConnected) return;
        const h = hops[k]; status[h.id] = 'handled'; if (prev) roadStatus[prev + '>' + h.id] = roadStatus[h.id + '>' + prev] = 'trace'; prev = h.id;
        draw({ status, roadStatus, drawFid: f, walking: true });
        if (!calm && SDT.fx) SDT.fx.use(board, h.id);
        step.hidden = false;
        step.innerHTML = `<div class="ws-top"><span class="ws-n">Step ${k + 1} of ${hops.length}</span><span class="ws-f">${SDT.esc(ft(f))}</span></div><div class="ws-bar"><i style="width:${Math.round((k + 1) / hops.length * 100)}%"></i></div><b class="ws-say">${SDT.esc(h.say || '')}</b>${h.text ? `<small>${SDT.esc(h.text)}</small>` : ''}`;
        SDT.sound.play('click');
        await wait(Math.min(2800, 1000 + ((h.say || '') + (h.text || '')).length * 12));
      }
      if (my !== tour.run || !board.isConnected) return;
      step.innerHTML = `<div class="ws-top"><span class="ws-n ok">✓ Works end to end</span><span class="ws-f">${SDT.esc(ft(f))}</span></div><b class="ws-say">About ${r.ms || 0} ms. Pick another screen in the app.</b>`;
      if (!calm && SDT.fx) SDT.fx.win(board, 'internet'); SDT.sound.play('coin');
      tour.fid = null; app.innerHTML = appHtml();
      await wait(2600); if (my !== tour.run || !board.isConnected) return;
      step.hidden = true; draw();
    };
    art.addEventListener('click', e => {
      const t = e.target.closest('[data-tour]');
      if (t) { const k = t.dataset.tour; if (k === 'open') open(); else if (k === 'close') close(); else if (k === 'walk') walk(t.dataset.fid); return; }
      if (e.target.closest('.bldg[data-id="internet"]')) open();
    });
    art.addEventListener('keydown', e => { if (e.key === 'Escape' && !app.hidden) { e.stopPropagation(); close(); } });
  }
  function crew() {
    const roles = ['ceo'].concat(E.level().stakeholders);
    return `<svg class="crew" viewBox="0 0 ${roles.length * 70} 92" aria-hidden="true">${roles.map((r, i) => `<g class="seat hop-loop" style="--d:${i * 0.18}s">${SDT.drawCharacter(r, 35 + i * 70, 54, i === 2 ? 'greedy' : 'happy')}</g>`).join('')}</svg>`;
  }
  function stars(n) { return [1, 2, 3].map(i => `<span class="mstar ${i <= n ? 'on' : ''}">${SDT.icon('star', 16)}</span>`).join(''); }
  function bestFor(L) {
    const b = SDT.store.load('best:' + L.id, null);
    return b == null ? null : { profit: b, stars: L.stars.filter(t => b >= t).length };
  }

  /* ---------- title ---------- */
  menu.title = function () {
    if (SDT.crew) SDT.crew.reset();
    if (menu.restore) { SDT.setConfig(menu.restore); menu.restore = null; SDT.store.remove('restore'); }
    SDT.ui.testing = false;
    // The title follows the level select, never a stale config: the level you were playing if it is open
    // and saved, else any open level with a save, else the level you are on ("You are here").
    /* Closed beta: people who are not invited see the door, not the game. */
    const P = menu.progress(SDT.campaignOf(E.level()).id), here = P.find(p => p.L.id === E.level().id);
    const pk = (here && here.unlocked && here.save) ? here : P.find(p => p.unlocked && p.save) || P.find(p => p.current) || P[0];
    const L = pk.L;
    const cont = !!pk.save;
    const best = bestFor(L);
    show(`
      <div class="title-screen">
        <div class="title-art">${cityArt()}</div>
        <div class="title-card">
          <div class="big-logo">${SDT.icon('store', 34)}</div>
          <h1>System Design Tycoon</h1>
          <p class="tag">Define it. Build it. Survive launch day.</p>
          ${crew()}
          <div class="menu-btns">
            <button type="button" class="btn primary big startbtn" data-m="new" data-focus="1">Start <small>${cont ? 'continue ' + SDT.esc(L.name) + ' or pick a level' : 'pick a level'}</small></button>
            <div class="row2">
              <button type="button" class="btn" data-m="history">${SDT.icon('clock', 18)} History</button>
              <button type="button" class="btn" data-m="board">${SDT.icon('star', 18)} Your bests</button>
              <button type="button" class="btn" data-m="codex">${SDT.icon('search', 18)} Design codex</button>
              <button type="button" class="btn" data-m="options">${SDT.icon('settings', 18)} Options</button>
              <button type="button" class="btn" data-m="testing">${SDT.icon('gear', 18)} Developer portal</button>
            </div>
          </div>
          ${best ? `<div class="bestline">${stars(best.stars)} Best on ${SDT.esc(L.name)}: <b>${SDT.money(best.profit, true)}</b></div>` : ''}
          ${(() => { const have = SDT.store.load('medals:' + L.id, []); const all = Object.keys(E.MEDALS); return have.length ? `<div class="medalline">${all.map(id => `<span class="mdot ${have.includes(id) ? (E.MEDALS[id].good ? 'good' : 'bad') : ''}" title="${have.includes(id) ? SDT.esc(E.MEDALS[id].name) : 'Not found yet'}">${SDT.icon(E.MEDALS[id].icon, 14)}</span>`).join('')}<small>${have.length} of ${all.length} medals</small></div>` : ''; })()}
          ${hiCredit()}
          <button type="button" class="tbtn icon soundbtn" data-m="mute" aria-label="Sound on or off">${SDT.icon(SDT.config.muted ? 'mute' : 'sound', 18)}</button>
        </div>
      </div>`, 'title');
    tourWire(document.getElementById('menu'));
  };

  /* ---------- level select ---------- */
  /* A poster grid of numbers. Finished levels show their best score and can be
     played again to beat it; the current level is marked "You are here"; later
     levels are numbers and nothing else until the one before is finished (one
     star or more). Each level keeps its own save: tap it to continue or restart.
     How to play (Quick or Full, timed or turn-based) sits above the grid. */
  /* Each campaign has its own ladder and its own unlocks. Numbers follow the
     campaign's planned ladder; slots whose level is still being made show
     "Coming soon" and the topic, so the progression is visible from the start. */
  const campNow = () => SDT.get('campaign', pick.camp || SDT.config.campaign || SDT.campaignOf(E.level()).id) || SDT.get('campaign', 'main');
  menu.progress = (camp) => {
    camp = camp || campNow().id;
    const C = SDT.get('campaign', camp) || {}, lad = (C.ladder || []).map(x => x.id).filter(Boolean);
    const ls = E.levels(false, camp).sort((a, b) => { const ia = lad.indexOf(a.id), ib = lad.indexOf(b.id); return (ia < 0 ? 1e3 : ia) - (ib < 0 ? 1e3 : ib); });
    const open = SDT.config.unlockAll || (navigator.webdriver && SDT.config.locks !== 'force');
    const done = ls.map(L => { const b = bestFor(L); return !!(b && b.stars >= 1); });
    const cur = done.indexOf(false);
    return ls.map((L, i) => ({ L, i, n: SDT.slotOf(L) || i + 1, best: bestFor(L), done: done[i], current: i === cur, unlocked: open || done[i] || i <= (cur < 0 ? ls.length : cur) || !!SDT.ui.saveFor(L.id), save: SDT.ui.saveFor(L.id) }));
  };
  /* A row of three faces from a campaign's own cast, for its card. */
  function campFaces(C) {
    const roles = C.id === 'rx' ? ['customer', 'ops', 'prescriber'] : C.id === 'helix' ? ['eng0', 'ops', 'eng2'] : ['ceo', 'customer', 'marketing'];
    return `<svg class="camp-faces" viewBox="0 0 150 70" aria-hidden="true">${roles.map((r, i) => SDT.drawCharacter(r, 25 + i * 50, 42, 'happy', { pack: C.chars })).join('')}</svg>`;
  }
  menu.levels = function () {
    pick.focus = 'game';
    const mode = pick.mode || (SDT.config.mode === 'full' ? 'full' : 'quick'), timed = true;
    pick.mode = mode;
    const C = campNow(); pick.camp = C.id;
    const P = menu.progress(C.id);
    const tile = p => {
      const n = p.n, L = p.L;
      if (!p.unlocked) return `<div class="ltile locked" aria-label="Level ${n}, locked"><span class="lt-n">${n}</span><span class="lt-lock">${SDT.icon('lock', 18)}</span></div>`;
      const ph = p.save ? SDT.get('phase', SDT.ui.phasesFor(p.save.session || {})[p.save.phase]) : null;
      const goals = `<span class="lt-goals">${L.stars.map((t, k) => `<i>${'★'.repeat(k + 1)} ${SDT.money(t, true)}</i>`).join('')}</span>`;
      return `<button type="button" class="ltile ${p.done ? 'done' : ''} ${p.current ? 'current' : ''}" data-picklevel="${L.id}" ${p.current ? 'data-focus="1"' : ''}>
        ${p.current ? '<span class="lt-here">You are here</span>' : ''}
        <span class="lt-n">${n}</span>
        <b class="lt-name">${SDT.esc(L.name)}</b><span class="lt-sub">${SDT.esc(L.subtitle)}</span>
        ${p.best ? `<span class="lt-best"><span class="lt-stars">${stars(p.best.stars)}</span><b>${SDT.money(p.best.profit, true)}</b></span>` : goals}
        <span class="lt-act">${p.save ? `Continue · ${SDT.esc(ph ? ph.short || ph.title : '')}` : p.done ? 'Play again: beat your best' : 'Play'}</span>
      </button>`;
    };
    const soon = (x, n) => `<div class="ltile upcoming" aria-label="Level ${n}, coming soon: ${SDT.esc(x.title)}"><span class="lt-n">${n}</span><b class="lt-name">${SDT.esc(x.title)}</b>${x.learn ? `<span class="lt-sub">${SDT.esc(x.learn)}</span>` : ''}<span class="lt-soon">Coming soon</span></div>`;
    const lad = C.ladder || [], seen = new Set();
    let cells = lad.map((x, k) => { const p = x.id && P.find(q => q.L.id === x.id); if (p) { seen.add(p.L.id); return tile(p); } return soon(x.id ? { title: 'In the works' } : x, k + 1); });
    cells = cells.concat(P.filter(p => !seen.has(p.L.id)).map(tile));
    const built = P.length, all = Math.max(lad.length, built);
    const camps = SDT.campaigns().map(c => { const nb = E.levels(false, c.id).length, nl = Math.max((c.ladder || []).length, nb); return `<button type="button" class="camp camp-${c.id} ${c.id === C.id ? 'on' : ''}" data-pickcamp="${c.id}" aria-pressed="${c.id === C.id}">${campFaces(c)}<span class="camp-t"><b>${SDT.esc(c.name)}</b><small>${nb ? `${nb} of ${nl} level${nl === 1 ? '' : 's'} ready` : 'Coming soon'}</small></span></button>`; }).join('');
    show(`<div class="menu-page levelsel camp-page-${C.id}"><div class="ls-head"><button type="button" class="btn ghost small" data-m="title">Back</button>
        <nav class="ls-tabs" aria-label="How to play"><button type="button" class="segb on" data-pickfocus="game" aria-current="page">Game</button><button type="button" class="segb" data-pickfocus="coach">Interview prep</button></nav></div>
      <nav class="camps" aria-label="Campaign">${camps}</nav>
      <p class="camp-tag">${SDT.esc(C.tagline || '')}</p>
      <h2 class="mh">Choose a level</h2>
      ${built ? `<div class="ls-how">
        <div class="ls-modes">${LEN.map(l => `<button type="button" class="choice modecard ${l.id === mode ? 'on' : ''}" data-pickmode="${l.id}" ${l.ready ? '' : 'disabled'}><b>${SDT.esc(l.name)}</b><em>${SDT.esc(timed ? l.time : l.pitch)}</em>${(l.perks || []).length ? `<ul class="perks">${l.perks.map(x => `<li>${SDT.esc(x)}</li>`).join('')}</ul>` : `<span>${SDT.esc(l.ready ? (l.short || l.text) : 'Coming soon')}</span>`}</button>`).join('')}</div>
      </div>` : `<div class="panel camp-soon"><b>${SDT.esc(C.name)} is being built.</b> <span>Its ${all} levels are planned below, in order. Play the main game or Prescryptive meanwhile.</span></div>`}
      <div class="ls-grid">${cells.join('')}</div>
      <p class="fine">Each campaign has its own ladder. Finish a level with at least one star to unlock the next one in the same campaign. A level you have started keeps its place: tap it to continue or start over. How to play applies to new games; a continued game keeps its own.</p></div>`, 'levels');
    /* The page takes the campaign's colours while you look at it. */
    const art = C.art ? SDT.get('artTheme', C.art) : SDT.get('artTheme', SDT.config.art);
    if (art) document.body.dataset.art = art.page;
  };

  /* ---------- new game: focus, length, level ---------- */
  const pick = { focus: null, mode: null, timed: null, prep: null, camp: null };
  menu.newGame = function (step) {
    step = step || 'focus';
    if (step === 'focus') { menu.levels(); return; }
    if (step === 'focus-old') {
      show(`<div class="menu-page"><button type="button" class="btn ghost small" data-m="title">Back</button>
        <h2 class="mh">How do you want to play?</h2>
        <div class="choice-grid">${FOCUS.map((f, i) => `<button type="button" class="choice" data-pickfocus="${f.id}" ${i === 0 ? 'data-focus="1"' : ''}>
          <svg viewBox="-30 -46 60 76" class="choice-face" aria-hidden="true">${SDT.drawCharacter(f.id === 'coach' ? 'interviewer' : 'ceo', 0, 0, 'happy')}</svg>
          <b>${SDT.esc(f.name)}</b><span>${SDT.esc(f.text)}</span></button>`).join('')}</div></div>`);
    } else if (step === 'prep') {
      show(`<div class="menu-page"><div class="ls-head"><button type="button" class="btn ghost small" data-m="title">Back</button>
        <nav class="ls-tabs" aria-label="How to play"><button type="button" class="segb" data-pickfocus="game">Game</button><button type="button" class="segb on" data-pickfocus="coach" aria-current="page">Interview prep</button></nav></div>
        <h2 class="mh">How do you want to prepare?</h2>
        <div class="choice-grid">${PREP.map((f, i) => `<button type="button" class="choice" data-pickprep="${f.id}" ${i === 0 ? 'data-focus="1"' : ''}>
          <span class="clock">${SDT.icon(f.icon, 30)}</span><b>${SDT.esc(f.name)}</b><span>${SDT.esc(f.text)}</span></button>`).join('')}</div>${hiCredit('small')}</div>`);
    } else if (step === 'length') {
      const prep = pick.focus === 'coach', timed = prep ? pick.prep !== 'study' : true;
      const list = prep ? LEN_PREP : LEN;
      const paceRow = '';
      show(`<div class="menu-page"><button type="button" class="btn ghost small" data-m="${prep ? 'prep' : 'new'}">Back</button>
        <h2 class="mh">${prep ? (pick.prep === 'study' ? 'What do you want to study?' : 'How long is the interview?') : timed ? 'How long have you got?' : 'What kind of game?'}</h2>
        ${paceRow}
        <div class="choice-grid">${list.map((l, i) => `<button type="button" class="choice" data-pickmode="${l.id}" ${l.ready ? '' : 'disabled'} ${i === 0 ? 'data-focus="1"' : ''}>
          <span class="clock">${SDT.icon(timed ? 'clock' : l.id === 'quick' ? 'bolt' : l.id === 'full' ? 'arch' : 'store', 30)}</span><b>${SDT.esc(l.name)}</b><em>${SDT.esc(timed ? l.time : l.pitch)}</em><span>${SDT.esc(l.text)}</span>${(l.perks || []).length ? `<ul class="perks">${l.perks.map(x => `<li>${SDT.esc(x)}</li>`).join('')}</ul>` : ''}${l.ready ? '' : '<i class="soon">Coming soon</i>'}</button>`).join('')}</div></div>`);
    } else if (step === 'level') {
      const levels = SDT.engine.levels();
      if (pick.focus !== 'coach') { menu.levels(); return; }
      if (pick.focus === 'coach') {
        show(`<div class="menu-page"><button type="button" class="btn ghost small" data-back-length="1">Back</button>
          <h2 class="mh">Pick a problem</h2>
          ${SDT.campaigns().map(C => { const ls = E.levels(false, C.id), lad = C.ladder || [], left = lad.filter(x => !x.id || !ls.some(L => L.id === x.id)).length;
            return `<section class="probcamp camp-${C.id}"><h3 class="pc-h">${SDT.icon(C.icon || 'store', 18)} ${SDT.esc(C.name)} <small>${ls.length ? `${ls.length} problem${ls.length === 1 ? '' : 's'}${left ? ` · ${left} more coming` : ''}` : 'coming soon'}</small></h3>
            ${ls.length ? `<div class="choice-grid levels">${ls.map(L => { const P = L.problem || { name: L.name, text: L.subtitle }; return `<div class="probwrap"><button type="button" class="choice level prob" data-picklevel="${L.id}" ${L === levels[0] ? 'data-focus="1"' : ''}>
            <b>${SDT.esc(P.name)}</b><span>${SDT.esc(P.text || '')}</span>${P.level ? `<span class="plevel">${SDT.esc(P.level)}</span>` : ''}</button>
            ${P.hi ? `<a class="problink" href="${P.hi}" target="_blank" rel="noopener">Hello Interview's breakdown of this problem ↗</a>` : P.ref ? `<span class="problink">${SDT.esc(P.ref)}</span>` : ''}</div>`; }).join('')}</div>` : `<p class="fine">${lad.map(x => SDT.esc(x.title || '')).filter(Boolean).join(' · ')}</p>`}</section>`; }).join('')}
          <p class="fine">The game plays each problem as a company you build for: the requirements, entities, API and design are the interview; launch day is how the game checks your deep dives.</p></div>`);
        return;
      }
      show(`<div class="menu-page"><button type="button" class="btn ghost small" data-back-length="1">Back</button>
        <h2 class="mh">Pick a company</h2>
        <div class="choice-grid levels">${levels.map((L, i) => { const b = bestFor(L); return `<button type="button" class="choice level" data-picklevel="${L.id}" ${i === 0 ? 'data-focus="1"' : ''}>
          <span class="lnum">${i + 1}</span><b>${SDT.esc(L.name)}</b><span>${SDT.esc(L.subtitle)}</span>
          <span class="lgoal">${L.stars.map((t, k) => `${'★'.repeat(k + 1)} ${SDT.money(t)}`).join(' · ')}</span>
          ${b ? `<span class="lbest">${stars(b.stars)} ${SDT.money(b.profit, true)}</span>` : ''}</button>`; }).join('')}
          <div class="choice level locked"><span class="lnum">${levels.length + 1}</span><b>Flash drops</b><span>Level 2: the same store, ten times the hype</span><i class="soon">Coming soon</i></div>
        </div></div>`);
    }
  };

  /* ---------- options ---------- */
  let draft = null;
  menu.options = function () {
    draft = draft || Object.assign({}, SDT.config);
    const opt = (kind, cur) => SDT.all(kind).map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${SDT.esc(x.name)}</option>`).join('');
    const arts = SDT.all('artTheme').filter(a => !a.campaign);
    const L = E.level();
    const ideal = (L.scenarios || []).find(s => s.id === 'ideal');
    const fake = { L, S: ideal ? E.buildState(L, ideal) : E.fresh(L), view: 'main' };
    const prev = a => { const keep = SDT.config.art; SDT.config.art = a.id; SDT.noCamp = true; const d = document.createElement('div'); try { SDT.board.draw(d, fake, { view: 'main' }); } finally { SDT.config.art = keep; SDT.noCamp = false; } return d.innerHTML; };
    const faces = pack => { const keep = SDT.config.characters; SDT.config.characters = pack; SDT.noCamp = true; const s = ['ceo', 'customer', 'marketing', 'ops', 'legal'].map((r, i) => SDT.drawCharacter(r, 30 + i * 56, 50, 'happy')).join(''); SDT.config.characters = keep; SDT.noCamp = false; return s; };
    show(`<div class="menu-page options"><div class="opt-head"><button type="button" class="btn ghost small" data-m="opt-cancel">Cancel</button><h2 class="mh">Options</h2><button type="button" class="btn primary" data-m="opt-save">Save</button></div>
      <section class="panel"><h2>Your designer</h2><div class="ds-opt">
        <svg viewBox="-30 -46 60 76" class="ds-prev" aria-hidden="true">${(() => { const keep = SDT.config.designer; SDT.config.designer = draft.designer; const h = SDT.drawCharacter('designer', 0, 0, 'happy'); SDT.config.designer = keep; return h; })()}</svg>
        <div class="ds-form"><label class="ds-name">Name <input id="o-dname" type="text" maxlength="16" value="${SDT.esc((draft.designer || {}).name || SDT.designer().name)}"></label>
        ${['body', 'hair', 'skin'].map(k => `<div class="ds-row"><span class="bk">${k === 'body' ? 'Shirt' : k === 'skin' ? 'Skin' : 'Hair'}</span><div class="ds-sw">${SDT.designerLooks[k].map(c => `<button type="button" class="sw ${(draft.designer || SDT.designer())[k] === c ? 'on' : ''}" data-pickds="${k}:${c}" style="--c:${c}" aria-label="${k} ${c}"></button>`).join('')}</div></div>`).join('')}</div></div>
        <div class="ds-row wk-opt"><span class="bk">Decisions</span><div class="seg">${[['right', 'Right of the room'], ['left', 'Left'], ['bottom', 'Below'], ['top', 'Above']].map(([k, t]) => `<button type="button" class="segb ${(draft.dock || SDT.config.dock || 'right') === k ? 'on' : ''}" data-pickdock="${k}">${t}</button>`).join('')}</div></div>
        <div class="ds-row"><span class="bk" title="Rooms, people and meetings around the decisions">Characters</span><div class="seg">${[['off', 'Off'], ['on', 'Rooms and meetings']].map(([k, t]) => `<button type="button" class="segb ${(draft.cast || SDT.config.cast || 'off') === k ? 'on' : ''}" data-pickcast="${k}">${t}</button>`).join('')}</div></div>
        <div class="ds-row rmo-opt"><span class="bk" title="The road to launch, shown for a moment after each step">Roadmap</span><div class="seg">${[['auto', 'After each step'], ['off', 'Off']].map(([k, t]) => `<button type="button" class="segb ${((draft.roadMoment || SDT.config.roadMoment || 'auto') === k || (k === 'auto' && (draft.roadMoment || SDT.config.roadMoment) === 'on')) ? 'on' : ''}" data-pickroad="${k}">${t}</button>`).join('')}</div></div>
        <div class="ds-row wk-opt"><span class="bk">Hallway</span><div class="seg">${[['full', 'Walk and think'], ['quick', 'Walk only'], ['off', 'Off']].map(([k, t]) => `<button type="button" class="segb ${(draft.walks || SDT.config.walks || 'full') === k ? 'on' : ''}" data-pickwalk="${k}">${t}</button>`).join('')}</div></div>
        <p class="fine">Shown in Game focus. Interview focus keeps the plain forms. Hallway scenes can always be skipped with a tap or any key. On wide screens the room stays pinned beside your decisions; change the side here or with the buttons in the room's corner. Phones stack them.</p></section>
      <section class="panel"><h2>Art theme</h2><div class="art-grid">${arts.map(a => `<button type="button" class="art-pick ${draft.art === a.id ? 'on' : ''}" data-pickart="${a.id}">${prev(a)}<b>${SDT.esc(a.name)}</b></button>`).join('')}</div></section>
      <section class="panel"><h2>Characters</h2><div class="art-grid">${SDT.all('characterPack').map(p => `<button type="button" class="art-pick ${draft.characters === p.id ? 'on' : ''}" data-pickchars="${p.id}"><svg viewBox="0 0 290 86" aria-hidden="true">${faces(p.id)}</svg><b>${SDT.esc(p.name)}</b></button>`).join('')}</div></section>
      <section class="panel"><h2>Sound</h2><div class="opt-row">
        <label class="field">Sound pack<select id="o-pack">${opt('soundPack', draft.soundPack)}</select></label>
        <label class="field">Volume<input type="range" id="o-vol" min="0" max="1" step="0.05" value="${draft.volume}"></label>
        <label class="check"><input type="checkbox" id="o-mute" ${draft.muted ? 'checked' : ''}> Mute</label>
        <button type="button" class="btn small" data-m="opt-sample">Play a sample</button></div></section>
      <section class="panel"><h2>Game</h2><div class="opt-row">
        <label class="field">Currency<select id="o-cur">${opt('currency', draft.currency)}</select><small id="o-cur-ex"></small></label>
        <label class="field">Tech stack<select id="o-skin">${opt('skin', draft.skin)}</select></label>
      </div></section>
      <section class="panel"><h2>Developer</h2><div class="opt-row">
        <label class="field">Ad placements<select id="o-mon">${opt('monetizer', draft.monetization)}</select></label>
        <button type="button" class="btn small danger" data-m="opt-wipe">Erase saves and high scores</button></div>
        <p class="fine">Placeholders show where ads would appear. Real ads need the game hosted on your own site.</p></section>
    </div>`, 'options');
    const ex = () => { const c = SDT.get('currency', draft.currency); $('#o-cur-ex').textContent = 'Example: ' + c.format(150000) + ' · ' + c.full(1011596); };
    ex();
    $('#o-cur').onchange = e => { draft.currency = e.target.value; ex(); };
    $('#o-dname').oninput = e => { draft.designer = Object.assign({}, SDT.designer(), draft.designer, { name: e.target.value.slice(0, 16) }); };
    $('#o-skin').onchange = e => { draft.skin = e.target.value; };
    $('#o-mon').onchange = e => { draft.monetization = e.target.value; };
    $('#o-pack').onchange = e => { draft.soundPack = e.target.value; };
    $('#o-vol').oninput = e => { draft.volume = +e.target.value; };
    $('#o-mute').onchange = e => { draft.muted = e.target.checked; };
  };
  function sample() {
    const keep = { soundPack: SDT.config.soundPack, volume: SDT.config.volume, muted: SDT.config.muted };
    Object.assign(SDT.config, { soundPack: draft.soundPack, volume: draft.volume, muted: false });
    ['pop', 'coin', 'handled'].forEach((n, i) => setTimeout(() => { Object.assign(SDT.config, { soundPack: draft.soundPack, volume: draft.volume, muted: false }); SDT.sound.play(n); Object.assign(SDT.config, keep); }, i * 260));
    Object.assign(SDT.config, keep);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', async e => {
    if (document.body.dataset.screen !== 'menu') return;
    const t = e.target.closest('[data-m],[data-pickfocus],[data-pickmode],[data-picklevel],[data-back-length],[data-pickart],[data-pickchars],[data-pickds],[data-pickwalk],[data-pickroad],[data-pickdock],[data-picktimed],[data-pickpace],[data-pickprep],[data-pickcamp]');
    if (!t) return;
    SDT.sound.play('click');
    const m = t.dataset.m;
    if (m === 'title') menu.title();
    else if (m === 'continue') SDT.ui.begin({});
    /* Start remembers which tab you used last: Game or Interview prep. */
    else if (m === 'new') { if (SDT.config.menuFocus === 'coach') { pick.focus = 'coach'; menu.newGame('prep'); } else { pick.focus = 'game'; menu.newGame('focus'); } }
    else if (m === 'prep') menu.newGame('prep');
    else if (m === 'options') { draft = null; menu.options(); }
    else if (m === 'testing') SDT.testing.screen();
    else if (m === 'history') SDT.review.history();
    else if (m === 'codex') SDT.codex.screen();
    else if (m === 'board') SDT.review.leaderboard();
    else if (m === 'mute') { SDT.setConfig({ muted: !SDT.config.muted }); menu.title(); }
    else if (m === 'opt-cancel') { draft = null; menu.title(); }
    else if (m === 'opt-save') { SDT.setConfig(draft); draft = null; SDT.sound.play('pop'); menu.title(); }
    else if (m === 'opt-sample') sample();
    else if (m === 'opt-wipe') {
      const ok = await SDT.ui.modal('<h3>Erase everything?</h3><p>Saved games and high scores on this device are deleted.</p>', [{ label: 'Cancel', value: false }, { label: 'Erase', value: true, primary: true }]);
      if (ok) { SDT.all('level').forEach(L => ['save:', 'test:', 'best:', 'medals:'].forEach(k => SDT.store.remove(k + L.id))); SDT.store.remove('runs'); SDT.store.remove('board'); SDT.ui.toast('Saves erased in this browser'); }
    }
    else if (t.dataset.pickart) { draft.art = t.dataset.pickart; menu.options(); }
    else if (t.dataset.pickchars) { draft.characters = t.dataset.pickchars; menu.options(); }
    else if (t.dataset.pickdock) { const sy = scrollY; draft.dock = t.dataset.pickdock; menu.options(); scrollTo(0, sy); }
    else if (t.dataset.picktimed) { const sy = scrollY; draft.timed = t.dataset.picktimed; menu.options(); scrollTo(0, sy); }
    else if (t.dataset.pickcast) { const sy = scrollY; draft.cast = t.dataset.pickcast; menu.options(); scrollTo(0, sy); }
    else if (t.dataset.pickroad) { const sy = scrollY; draft.roadMoment = t.dataset.pickroad; menu.options(); scrollTo(0, sy); }
    else if (t.dataset.pickwalk) { const sy = scrollY; draft.walks = t.dataset.pickwalk; menu.options(); scrollTo(0, sy); }
    else if (t.dataset.pickds) { const [k, c] = t.dataset.pickds.split(':'); const sy = scrollY; draft.designer = Object.assign({}, SDT.designer(), draft.designer, { [k]: c }); menu.options(); scrollTo(0, sy); }
    else if (t.dataset.pickpace) { pick.timed = t.dataset.pickpace; if (pick.focus === 'coach') menu.newGame('length'); else { const sy = scrollY; menu.levels(); scrollTo(0, sy); } }
    else if (t.dataset.pickfocus) { pick.focus = t.dataset.pickfocus; SDT.setConfig({ menuFocus: pick.focus }); if (pick.focus === 'coach') menu.newGame('prep'); else menu.levels(); }
    else if (t.dataset.pickcamp) { pick.camp = t.dataset.pickcamp; SDT.setConfig({ campaign: pick.camp }); const sy = scrollY; menu.levels(); scrollTo(0, sy); if (SDT.campaignOf({ campaign: pick.camp }).art) SDT.sound.play('pop'); }
    else if (t.dataset.pickprep) { pick.prep = t.dataset.pickprep; menu.newGame('length'); }
    else if (t.dataset.pickmode) { pick.mode = t.dataset.pickmode; if (pick.focus === 'coach') menu.newGame('level'); else { const sy = scrollY; menu.levels(); scrollTo(0, sy); } }
    else if (t.dataset.backLength) menu.newGame('length');
    else if (t.dataset.picklevel) {
      SDT.setConfig({ level: t.dataset.picklevel });
      if (pick.focus !== 'coach') {
        SDT.setConfig({ focus: 'game' });
        const sv = SDT.ui.saveFor(t.dataset.picklevel);
        if (sv) {
          const L = E.level(), ph = SDT.get('phase', SDT.ui.phasesFor(sv.session || {})[sv.phase]), b = bestFor(L);
          const go = await SDT.ui.modal(`<h3>${SDT.esc(L.name)}</h3><p>You are on <b>${SDT.esc(ph ? ph.title : '')}</b> (${(sv.session || {}).mode === 'full' ? 'Full' : 'Quick'}). Pick up where you left off, or start the level over${b ? ` and try to beat your best, ${SDT.money(b.profit, true)}` : ''}.</p>`, [{ label: 'Cancel', value: null }, { label: 'Start over', value: 'new' }, { label: 'Continue', value: 'cont', primary: true }]);
          if (!go) return;
          if (go === 'cont') { SDT.ui.begin({}); return; }
        }
      } else if (SDT.ui.hasSave()) {
        const ok = await SDT.ui.modal('<h3>Start over?</h3><p>You have an interview in progress on this problem. Starting again replaces it.</p>', [{ label: 'Cancel', value: false }, { label: 'Start again', value: true, primary: true }]);
        if (!ok) return;
      }
      const prep = pick.focus === 'coach' ? (pick.prep || 'practice') : null;
      SDT.ui.begin({ fresh: true, focus: pick.focus || 'game', mode: pick.mode || 'quick', timed: prep ? (prep === 'study' ? 'off' : 'on') : SDT.config.timed === 'force' ? 'force' : 'on', prep });
    }
  });
  document.addEventListener('keydown', e => {
    if (document.body.dataset.screen !== 'menu' || document.querySelector('.modal-back')) return;
    if (e.key === 'Escape') { draft = null; menu.title(); }
  });
})();
