/* Layout (Game focus, wide screens): the room and the decisions side by side.
   The room column stays pinned while the decisions ("the dock") scroll, so
   every reaction stays in view. The player picks where the dock sits: right
   (default), left, below or above the room. Narrow screens and Interview
   focus keep the stacked page, with the room at the top and speech in the
   bottom bar.

   The room column has a wall (who is speaking, or a slide being presented)
   above the room picture. Slides are for agreement moments: your designer
   presents what was decided, the people in the room react, and the dock
   offers "Present as is", "Tweak" or "Ask first". */
(function () {
  const Lt = SDT.layout = {};
  const SIDES = ['right', 'left', 'bottom', 'top'];
  let speech = null, slide = null, lastMode = null;

  Lt.wide = () => window.innerWidth >= 900;
  Lt.side = () => (SIDES.includes(SDT.config.dock) ? SDT.config.dock : 'right');
  /* 'stack' or one of SIDES. */
  Lt.mode = () => {
    const ui = SDT.ui;
    if (!ui || !ui.S || SDT.config.focus === 'coach' || !Lt.wide() || !SDT.castOn()) return 'stack';
    const id = ui.phases()[ui.S.phase];
    if (!SDT.scenes || !SDT.scenes.has(id) || id === 'build' || id === 'launch') return 'stack';
    return Lt.side();
  };
  Lt.docked = () => Lt.mode() !== 'stack';

  /* Apply the current mode to the page. Called on render and on resize. */
  let lastPhase = null;
  Lt.apply = function () {
    const m = Lt.mode(), ph = SDT.ui && SDT.ui.S ? SDT.ui.S.phase : null;
    if (ph !== lastPhase) { slide = null; lastPhase = ph; clearTimeout(beatT); beat = { size: 'small', lines: [], cta: null, sub: '', onGo: null }; }
    if (m !== lastMode) { document.body.dataset.dock = m; lastMode = m; }
    document.body.classList.toggle('phone-stage', Lt.phone());
    document.body.classList.toggle('room-folded', Lt.collapsed());
    document.body.classList.toggle('nocast', !SDT.castOn() && SDT.config.focus !== 'coach');
    return m;
  };
  /* Move the dock, with a smooth change where the browser supports it. */
  Lt.setSide = function (side) {
    if (!SIDES.includes(side) || side === Lt.side()) return;
    const go = () => { SDT.setConfig({ dock: side }); Lt.apply(); if (SDT.scenes) SDT.scenes.render(SDT.ui); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go);
    else go();
    SDT.sound.play('whoosh');
  };

  /* The wall: the latest line spoken in the room, or a slide. */
  Lt.speak = function (line, who, mood) { speech = { line, who: who || 'ceo', mood: mood || 'idle' }; paintWall(); if (beat.size !== 'big') paintPhone(); };
  Lt.slide = function (s) { slide = s || null; paintWall(); if (!Lt.docked()) paintInline(); };
  Lt.clear = function () { speech = null; slide = null; paintWall(); paintInline(); };
  Lt.hasSlide = () => !!slide;

  const nameOf = r => SDT.charName(r);
  function slideHtml(s) {
    return `<div class="slide"><span class="sl-k">${SDT.esc(s.kicker || '')}</span><b class="sl-t">${SDT.esc(s.title)}</b>${s.body || ''}</div>
      ${(s.reactions || []).length ? `<div class="sl-react">${s.reactions.map(r => `<p class="rbub"><b>${SDT.esc(nameOf(r.who))}:</b> ${SDT.esc(r.text)}</p>`).join('')}</div>` : ''}`;
  }
  /* The wall's markup, for scenes.render to place above the room picture. */
  Lt.wallHtml = function () {
    const sp = speech;
    return `<div class="wall ${slide ? 'showing-slide' : ''}">
      <div class="wall-say" aria-live="polite">${sp ? `<svg viewBox="-30 -46 60 76" width="46" height="58" aria-hidden="true">${SDT.drawCharacter(sp.who, 0, 0, sp.mood)}</svg><p><b>${SDT.esc(nameOf(sp.who))}:</b> ${SDT.esc(sp.line)}</p>` : ''}</div>
      <div class="wall-slide">${slide ? slideHtml(slide) : ''}</div></div>`;
  };
  function paintWall() {
    const w = document.querySelector('#scene .wall');
    if (!w) return;
    const fresh = document.createElement('div'); fresh.innerHTML = Lt.wallHtml();
    const nw = fresh.firstElementChild;
    w.classList.toggle('showing-slide', !!slide);
    w.querySelector('.wall-say').innerHTML = nw.querySelector('.wall-say').innerHTML;
    const ws = w.querySelector('.wall-slide'), had = ws.innerHTML.trim().length > 0;
    ws.innerHTML = nw.querySelector('.wall-slide').innerHTML;
    if (slide && !had) { ws.classList.remove('in'); void ws.offsetWidth; ws.classList.add('in'); }
    const say = w.querySelector('.wall-say'); say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop');
  }
  /* Stacked layout (phones): a slide shows inline at the top of the decisions. */
  function paintInline() {
    const st = document.getElementById('stage'); if (!st) return;
    let box = st.querySelector(':scope > .inline-slide');
    if (!slide || Lt.docked()) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('section'); box.className = 'panel inline-slide'; st.prepend(box); }
    box.innerHTML = slideHtml(slide);
  }
  Lt.afterRender = function () { if (!Lt.docked()) paintInline(); };

  /* The dock switcher in the room's corner. */
  /* Collapse the room to just its speech line, and back. Remembered per player. */
  Lt.collapsed = () => !!SDT.config.roomCollapsed;
  Lt.collapseBtn = () => `<button type="button" class="roomfold" data-roomfold="1" aria-pressed="${Lt.collapsed()}" aria-label="${Lt.collapsed() ? 'Show the room' : 'Hide the room'}" title="${Lt.collapsed() ? 'Show the room' : 'Hide the room (keep the speech)'}"><span class="rfold-ic" aria-hidden="true">${Lt.collapsed() ? '▾' : '▴'}</span><span class="rfold-t"> ${Lt.collapsed() ? 'Show room' : 'Hide room'}</span></button>`;
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-roomfold]')) return;
    const go = () => { SDT.setConfig({ roomCollapsed: !Lt.collapsed() }); document.body.classList.toggle('room-folded', Lt.collapsed()); if (SDT.scenes && SDT.ui) SDT.scenes.render(SDT.ui); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go); else go();
    SDT.sound.play('click');
  });
  Lt.switcher = function () {
    const cur = Lt.side();
    const ic = { right: 'M3 4h10v16H3zM15 4h6v16h-6z', left: 'M3 4h6v16H3zM11 4h10v16H11z', bottom: 'M3 3h18v10H3zM3 15h18v6H3z', top: 'M3 3h18v6H3zM3 11h18v10H3z' };
    const lab = { right: 'Decisions on the right', left: 'Decisions on the left', bottom: 'Decisions below', top: 'Decisions above' };
    return `<div class="docksw" role="group" aria-label="Where the decisions go">${SIDES.map(s => `<button type="button" class="${s === cur ? 'on' : ''}" data-dockside="${s}" aria-label="${lab[s]}" aria-pressed="${s === cur}" title="${lab[s]}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${ic[s]}" fill="currentColor" opacity=".9"/></svg></button>`).join('')}</div>`;
  };


  /* ---------- Phones: the stage grows for talk, shrinks for decisions ----------
     Talk and reaction beats zoom the room in (tall, big characters, a dialogue
     box); decisions shrink it to a strip so the card below gets the screen.
     A tap (or the button) moves on; beats also move on by themselves after a
     reading pause. */
  Lt.phone = () => {
    const ui = SDT.ui;
    if (!ui || !ui.S || SDT.config.focus === 'coach' || Lt.wide() || !SDT.castOn()) return false;
    const id = ui.phases()[ui.S.phase];
    return !!(SDT.scenes && SDT.scenes.has(id));
  };
  const CAST = { scope: ['designer', 'ceo', 'marketing', 'ops'], invest: ['designer', 'ceo', 'investor0', 'investor1'], model: ['designer', 'eng1'], api: ['designer', 'eng2', 'customer'], staff: ['designer', 'manager', 'eng0'], build: ['designer', 'eng3', 'ops'], launch: ['designer', 'ops'], report: ['designer', 'ceo'] };
  let beat = { size: 'small', lines: [], cta: null, sub: '', onGo: null }, beatT = null;
  Lt.beat = function (size, o) {
    o = o || {};
    clearTimeout(beatT);
    beat = { size, lines: o.lines || [], cta: o.cta || null, sub: o.sub || '', onGo: o.onGo || null };
    /* Small beats never block: a reaction plays in the strip for a moment, then the
       next line takes over while the player keeps clicking. */
    if (size === 'small' && beat.lines.length) {
      const first = beat.lines[0], last = beat.lines[beat.lines.length - 1];
      speech = { line: first.text, who: first.who, mood: 'happy' };
      if (beat.lines.length > 1) beatT = setTimeout(() => { speech = { line: last.text, who: last.who, mood: 'idle' }; paintPhone(); }, 1300);
    }
    if (size === 'big' && beat.lines.length) speech = { line: beat.lines[beat.lines.length - 1].text, who: beat.lines[beat.lines.length - 1].who, mood: 'happy' };
    paintPhone();
    if (size === 'big') {
      const sc = document.getElementById('scene'), hud = document.getElementById('hud');
      if (sc) { const top = sc.getBoundingClientRect().top + scrollY - (hud ? hud.offsetHeight : 0); if (Math.abs(scrollY - top) > 8) window.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
      const words = beat.lines.reduce((t, l) => t + l.text.length, 0);
      beatT = setTimeout(() => Lt.go(), Math.max(2200, Math.min(6000, words * 50)));
    }
  };
  Lt.go = function () {
    clearTimeout(beatT);
    if (beat.size !== 'big') return;
    const f = beat.onGo; beat = Object.assign({}, beat, { size: 'small', onGo: null, cta: null });
    paintPhone();
    if (f) f();
  };
  Lt.big = () => beat.size === 'big';
  function feature(ui, id) {
    const L = ui.L, S = ui.S, E = SDT.engine;
    try {
      if (id === 'invest') { const f = E.forecast(L, S); return `<div class="ps-screen"><span>PROJECTED PROFIT</span><b class="${f && f.profit < 0 ? 'neg' : ''}">${f ? SDT.esc(SDT.money(f.profit)) : '—'}</b></div>`; }
      if (id === 'scope') { const n = E.scopeIds(L, S).length; return `<div class="ps-board"><span>AGENDA</span><b>${S.scope.part === 'pitches' ? '2 · Functional reqs' : '1 · Clarifying questions'}</b><small>${n} above the line</small></div>`; }
      if (id === 'model') return `<div class="ps-board"><span>WHITEBOARD</span><b>${E.ents(L, S).length} notes</b></div>`;
      if (id === 'build') return `<div class="ps-screen"><span>BUILT</span><b>${(S.build.items || []).length}</b></div>`;
      if (id === 'api') return `<div class="ps-screen"><span>ENDPOINTS</span><b>${(S.api.eps || []).length}</b></div>`;
    } catch (e) { /* nothing on the wall */ }
    return '';
  }
  Lt.phoneHtml = function (ui) {
    const id = ui.phases()[ui.S.phase], who = speech && speech.who;
    const cast = (CAST[id] || ['designer']).slice();
    if (who && !cast.includes(who) && who !== 'designer') cast[cast.length - 1] = who;
    const big = beat.size === 'big';
    const lines = big ? beat.lines : (speech ? [{ who: speech.who, text: speech.line }] : []);
    return `<div class="pstage ${big ? 'big' : 'small'}" data-pstage="1">${big ? '' : Lt.collapseBtn()}
      <div class="ps-wall">${SDT.world && SDT.world.has(id) ? SDT.world.block(ui, { aspect: 0.3, padTop: 30 }) : `<span class="ps-label">${SDT.esc(ROOMNAME[id] || '')}</span>${feature(ui, id)}`}</div>
      <div class="ps-cast">${cast.map(r => `<span class="ps-actor ${r === who ? 'talking' : ''} ${r === 'designer' ? 'me' : ''}"><svg viewBox="-30 -50 60 96" aria-hidden="true">${SDT.drawCharacter(r, 0, 0, r === who ? (speech.mood || 'happy') : 'idle')}</svg>${r === 'designer' ? `<i>${SDT.esc(SDT.designer().name)}</i>` : ''}</span>`).join('')}</div>
      <div class="ps-table"></div>
      ${lines.length ? `<div class="ps-say" aria-live="polite">${lines.map(l => `<p><b>${SDT.esc(nameOf(l.who))}:</b> ${SDT.esc(l.text)}</p>`).join('')}${big ? `<div class="ps-foot"><span>${SDT.esc(beat.sub)}</span><button type="button" class="btn small primary" data-psgo="1">${SDT.esc(beat.cta || 'Continue ›')}</button></div>` : ''}</div>` : ''}
    </div>`;
  };
  const ROOMNAME = { scope: 'Planning room', invest: 'Board room', model: 'Whiteboard room', api: 'Design desk', build: 'Site office', staff: 'Team room', launch: 'War room', report: 'Party room' };
  function paintPhone() {
    if (!Lt.phone()) return;
    const el = document.querySelector('#scene .pstage');
    if (!el || !SDT.ui) return;
    const tmp = document.createElement('div'); tmp.innerHTML = Lt.phoneHtml(SDT.ui);
    const nw = tmp.firstElementChild;
    el.className = nw.className;
    ['.ps-wall', '.ps-cast'].forEach(sel => { el.querySelector(sel).innerHTML = nw.querySelector(sel).innerHTML; });
    const say = el.querySelector('.ps-say'), nsay = nw.querySelector('.ps-say');
    if (say) say.remove();
    if (nsay) { el.appendChild(nsay); nsay.classList.add('pop'); }
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-psgo]') || (e.target.closest('.pstage.big'))) { e.preventDefault(); Lt.go(); }
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-dockside]'); if (b) Lt.setSide(b.dataset.dockside); });
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const before = lastMode, m = Lt.apply(); if (m !== before && SDT.ui && SDT.ui.S) SDT.ui.render(true); }, 150); });
})();
