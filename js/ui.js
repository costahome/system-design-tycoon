/* UI shell: HUD, phase strip, CEO bar, dialogs, effects, keyboard, saving.
   Phases are modules registered with SDT.define('phase', id, {...}). */
(function () {
  const E = SDT.engine;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const ui = SDT.ui = {};
  /* Quick: get a working design (no Staff: the team is picked for you). Full: the whole
     interview, with deep dives and a team to staff. */
  ui.order = { quick: ['scope', 'model', 'api', 'build', 'launch', 'report'], full: ['scope', 'invest', 'model', 'api', 'build', 'launch', 'report'] };
  /* Interview prep keeps the non-functional step in Quick too: stating them is part of every interview. */
  ui.order.quickPrep = ['scope', 'invest', 'model', 'api', 'build', 'launch', 'report'];
  ui.phasesFor = sess => { sess = sess || {}; const m = sess.mode || 'quick'; return (sess.focus === 'coach' && m === 'quick' ? ui.order.quickPrep : ui.order[m] || ui.order.quick).slice(); };
  /* Interview prep comes in two ways: Study (no clock, guidance and feedback after each step) and Practice (interview conditions: timed, feedback at the end). */
  ui.prep = () => SDT.config.focus !== 'coach' ? null : ((ui.S && ui.S.session && ui.S.session.prep) || (SDT.config.timed === 'off' ? 'study' : 'practice'));
  ui.mode = () => (ui.S && ui.S.session && ui.S.session.mode) || SDT.config.mode || 'quick';
  /* Interview focus has no team, so no Staff step. */
  ui.phases = () => ui.phasesFor({ focus: SDT.config.focus, mode: SDT.config.mode });
  /* Interview prep has no money and no calendar: only the interview and its clock. */
  SDT.isPrep = () => SDT.config.focus === 'coach';
  /* The cast (Dec 9: "the page is text heavy; get rid of the characters and let the design experience drive the
     game"). Off by default: no rooms, no people speaking, no meetings to present to; the step's own task leads the
     page and Next just moves on. 'on' in Options brings the rooms back; automated runs keep them unless a test
     turns them off. */
  SDT.castOn = () => SDT.config.cast === 'on' || (navigator.webdriver && SDT.config.cast !== 'off');
  /* Prep cost tags. Money and build days mean nothing in an interview, so CSS hides
     every cost tag; in Study, the two things that cost interview time (a clarifying
     question, going back a step) show it instead: about 2 minutes per game day. */
  const MIN_PER_DAY = 2;
  /* How a time cost reads: game days, or in prep the interview time it takes. */
  SDT.costWord = d => !SDT.isPrep() ? `${d} day` : '';
  /* A phrase that only makes sense with money and a calendar: dropped in prep. */
  SDT.gameOnly = s => SDT.isPrep() ? '' : s;
  /* The problem as an interviewer would state it: the CEO's pitch without the calendar. */
  SDT.prepSeed = L => SDT.briefing.fill(L, L.seed).replace(/We launch in \d+ days?[;,]?\s*(and\s+)?([a-z])/i, (m, a, c) => c.toUpperCase());
  /* Interview prep: asking is free, as in a real interview, so questions carry no tag at all. */
  const prepTags = () => {
    if (!SDT.isPrep()) return;
    document.querySelectorAll('[data-q] .cost, [data-qid] .cost').forEach(c => c.remove());
  };
  document.addEventListener('toggle', e => {
    const d = e.target; if (!d || !d.dataset || !d.dataset.notes) return;
    const c = new Set(SDT.store.load('notesClosed', []) || []); if (d.open) c.delete(d.dataset.notes); else c.add(d.dataset.notes); SDT.store.save('notesClosed', [...c]);
  }, true);
  new MutationObserver(() => prepTags()).observe(document.documentElement, { childList: true, subtree: true });
  ui.view = 'main';

  /* The price of a paid check, on its face: a pass costs the run; a fail also costs
     the team's debugging time (scaled by the difficulty dial). */
  SDT.checkCost = (L, n, bulk) => {
    const v = L.validate || {}, o = v.one || {}, f = v.fail || {}, pn = E.pen(L), r = x => Math.round(x * 100) / 100;
    if (bulk) return `+${SDT.money(v.cost || 0)} · ${v.days || 0}d${f.perItem ? `, +${r(f.perItem * pn)}d per fail` : ''}`;
    n = n || 1;
    const fd = o.days + Math.max(0, (f.days || o.days) - o.days) * pn;
    return `+${SDT.money(n * (o.cost || 0))} · ${r(n * (o.days || 0))}d${f.days ? `, ${r(n * fd)}d if ${n === 1 ? 'it fails' : 'all fail'}` : ''}`;
  };
  ui.testing = false;
  ui.saveKey = () => (ui.testing ? 'test:' : 'save:') + (SDT.config.focus === 'coach' ? 'prep:' : '') + ui.L.id;
  /* The game's save for a level (Interview prep saves apart), or null. */
  ui.saveFor = id => { const s = SDT.store.load('save:' + id, null); return s && s.v === 1 && (s.maxPhase > 0 || Object.keys(s.scope.placed).length) ? s : null; };
  ui.load = function () {
    ui.L = E.level();
    const saved = SDT.store.load(ui.saveKey(), null);
    ui.S = saved && saved.v === 1 ? saved : E.fresh(ui.L);
    ui.L = E.W(E.level(), ui.S);
  };
  ui.save = () => { if (ui.S) ui.S.savedAt = Date.now(); SDT.store.save(ui.saveKey(), ui.S); if (SDT.paper) SDT.paper.refresh(ui); };
  ui.hasSave = () => { const L = E.level(), s = SDT.store.load('save:' + (SDT.config.focus === 'coach' ? 'prep:' : '') + L.id, null); return !!(s && s.v === 1 && (s.maxPhase > 0 || Object.keys(s.scope.placed).length)); };
  /* Start a game session. opts: { fresh, focus, mode, testing, state } */
  ui.begin = function (opts) {
    document.querySelectorAll('.pause-cover').forEach(c => c.remove()); document.body.classList.remove('timer-paused');   // the clock re-shows the cover if this game was paused
    opts = opts || {};
    ui.testing = !!opts.testing;
    ui.devIntro = !!opts.intro;   // developer portal: a test session that still plays the briefing and scenes
    ui.L = E.level();
    if (opts.state) ui.S = opts.state;
    else if (opts.fresh) ui.S = E.fresh(ui.L);
    else ui.load();
    ui.L = E.W(E.level(), ui.S);
    if (opts.focus || opts.mode) ui.S.session = { focus: opts.focus || SDT.config.focus, mode: opts.mode || SDT.config.mode, timed: opts.timed || SDT.config.timed || 'on' };
    if (ui.S.session && opts.prep) { ui.S.session.prep = opts.prep; ui.S.session.timed = opts.prep === 'study' ? 'off' : 'on'; }
    if (ui.S.session) SDT.setConfig(Object.assign({ focus: ui.S.session.focus, mode: ui.S.session.mode }, ui.S.session.timed ? { timed: ui.S.session.timed } : {}));
    ui.view = 'main';
    ui.save();
    ui.showGame();
  };
  ui.showGame = function () {
    document.body.dataset.screen = 'game';
    document.getElementById('menu').innerHTML = '';
    ui.render();
  };
  ui.current = () => SDT.get('phase', ui.phases()[ui.S.phase]);

  /* ---------- effects ---------- */
  ui.toast = function (msg, kind) {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  };
  ui.banner = function (title, sub, kind) {
    const b = document.createElement('div');
    b.className = 'banner ' + (kind || '');
    b.innerHTML = `<div class="banner-title">${SDT.esc(title)}</div>${sub ? `<div class="banner-sub">${SDT.esc(sub)}</div>` : ''}`;
    document.body.appendChild(b);
    setTimeout(() => b.classList.add('out'), 2400);
    setTimeout(() => b.remove(), 2900);
  };
  ui.confetti = function (n) {
    if (SDT.isPrep && SDT.isPrep()) return;   // Interview prep stays calm
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    const cols = ['#ff6b57', '#ffcf4a', '#26a69a', '#5c8dd6', '#ec407a', '#8cc56b'];
    for (let i = 0; i < (n || 70); i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = cols[i % cols.length];
      p.style.animationDelay = Math.random() * 0.5 + 's';
      p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3600);
  };
  /* Animate an element from its old rectangle to its new place (FLIP). */
  ui.flip = function (el, from) {
    if (!el || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = el.getBoundingClientRect();
    const dx = from.left - to.left, dy = from.top - to.top;
    el.animate([{ transform: `translate(${dx}px,${dy}px) scale(1.06) rotate(-4deg)` }, { transform: 'translate(0,0) scale(1) rotate(0)' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.3)' });
  };
  /* opts.over: an element to sit on (the living map) instead of covering the page. It stays in the body,
     placed over that element, so redraws of the element can't take it away. */
  ui.modal = function (html, buttons, opts) {
    return new Promise(res => {
      const d = document.createElement('div');
      d.className = 'modal-back';
      const over = opts && opts.over; let place = null;
      if (over) { d.classList.add('onmap'); place = () => { const r = over.isConnected ? over.getBoundingClientRect() : null; if (!r || !r.width) { d.classList.remove('onmap'); d.removeAttribute('style'); return; } Object.assign(d.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' }); };
        window.addEventListener('resize', place); window.addEventListener('scroll', place, true); }
      const done = v => { d.remove(); if (place) { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); } res(v); };
      d.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}<div class="modal-btns">${buttons.map((b, i) => `<button type="button" class="btn ${b.primary ? 'primary' : ''}" data-i="${i}">${SDT.esc(b.label)}</button>`).join('')}</div></div>`;
      d.addEventListener('click', e => {
        const b = e.target.closest('[data-i]');
        if (b) done(buttons[+b.dataset.i].value);
      });
      d.addEventListener('keydown', e => { if (e.key === 'Escape') done(null); });
      document.body.appendChild(d); if (place) place();
      const f = d.querySelector('.btn.primary') || d.querySelector('.btn');
      if (f) f.focus();
    });
  };

  /* ---------- HUD ---------- */
  /* The header counts from the values it last showed to the new ones, so every
     change is visible. ui.refresh(rect) also flies "+8d" and "-$16k" tokens from
     the thing you clicked into the Days and Cash counters. */
  /* Time costs no cash while you plan: salaries pile up as payroll and are paid once, on launch day. */
  ui.paid = () => ['launch', 'report'].includes(ui.phases()[ui.S.phase]);
  ui.measure = () => { const p = E.plan(ui.L, ui.S), pay = E.teamCost(ui.L, ui.S), paid = ui.paid(); return { days: p.launch, firm: p.firm, cash: E.cashLeft(ui.L, ui.S) + (paid ? 0 : pay) + (SDT.investPending ? SDT.investPending(ui) : 0), payroll: paid ? 0 : pay, upkeep: E.upkeep(ui.L, ui.S).total }; };
  ui._shown = null;
  const fmtDays = d => String(Math.round(d * 10) / 10);
  const span = L => L.days * 1.5;
  const pct = (L, d) => Math.max(0, Math.min(100, d / span(L) * 100));
  /* Timed games: where today is on the road to launch. A needle on the launch bar
     and a line in the chip, both moved by the clock every tick (ui.paintToday). */
  ui.today = () => {
    const S = ui.S, L = ui.L; if (!S || !S.timer || !S.timer.on || SDT.isPrep() || !SDT.timer || !SDT.timer.state(ui)) return null;
    const st = SDT.timer.state(ui), d = E.clockDay(L, S), day = Math.floor(d) + 1, launch = Math.ceil((ui._shown && ui._shown.days) || 0), dl = E.W(L, S).days || L.days;
    const planned = launch >= 1, toGo = (planned ? launch : dl) - day, cls = st.stopped ? 'stopped' : day > dl ? 'late' : toGo <= 3 ? 'near' : '';
    return { d, day, launch, dl, toGo, planned, cls, stopped: !!st.stopped, left: pct(L, d) };
  };
  const nowText = t => t.stopped ? `Launched on day ${t.day}` : t.day > t.dl ? `Today: day ${t.day}, past the deadline (day ${t.dl})` : `Today: day ${t.day} · ${t.toGo > 0 ? `${t.toGo} day${t.toGo === 1 ? '' : 's'} to ${t.planned ? 'launch' : 'the deadline'}` : t.planned ? 'launch is due' : 'deadline day'}`;
  const nowShort = t => t.stopped ? 'launched' : `today ${t.day}`;
  ui.paintToday = () => {
    const t = ui.today(), n = document.querySelector('#chip-days .tl-today'), l = document.querySelector('#chip-days .lt-now'); if (!t) return;
    if (!n) { if (document.getElementById('chip-days')) ui.hud(); return; }   // the clock started after the bar was drawn
    n.style.left = t.left + '%'; n.className = 'tl-today ' + t.cls;
    if (l) { l.className = 'lt-now ' + t.cls; l.innerHTML = `<span class="ln-l">${nowText(t)}</span><span class="ln-s">${nowShort(t)}</span>`; }
  };
  const note = (L, d, fix) => { const day = Math.ceil(d); if (day <= 0) return 'nothing planned yet'; return day > L.days ? (fix ? `${day - L.days} late, fixable ›` : `${day - L.days} days late ›`) : day === L.days ? 'right on the deadline' : `${L.days - day} days early`; };
  /* Before Staff, the plan counts only the starting team. When it runs late,
     say whether hiring could still make the date, and offer the ways back. */
  /* Full mode sets the team on launch day, before the ribbon; Quick picks it for you. */
  ui.teamAt = () => ui.mode() === 'full' && (!SDT.teamUI || SDT.teamUI.enabled()) ? 'launch' : null;
  ui.staffAhead = () => { const s = ui.teamAt(), i = s ? ui.phases().indexOf(s) : -1; return i >= 0 && ui.S.phase < i; };
  ui.catchUpInfo = () => {
    const L = ui.L, S = ui.S, p = E.plan(L, S);
    if (p.late <= 0 || !ui.inGame()) return null;
    const lv = E.levers(L, S);
    return { lv, fix: ui.staffAhead() && lv.catchUp && lv.catchUp.reaches };
  };
  ui.inGame = () => { const ph = ui.phases()[ui.S.phase]; return !['launch', 'report'].includes(ph); };
  ui.catchUp = function () {
    const L = E.W(ui.L, ui.S), info = ui.catchUpInfo();
    if (!info) { ui.modal(`<h3>On schedule</h3><p>Your plan launches by day ${L.days}. Nothing to catch up.</p>`, [{ label: 'OK', value: true, primary: true }]); return; }
    const lv = info.lv, cu = lv.catchUp, tm = ui.L.team, ahead = ui.staffAhead(), t = E.team(ui.L, ui.S);
    const eng = n => `${n} engineer${n === 1 ? '' : 's'}`, mg = m => m ? ` and a manager` : '';
    const rows = [];
    if (cu && ahead) {
      const f = cu.fastest;
      rows.push(`<li class="cu-row ${cu.reaches ? 'cu-good' : ''}">${SDT.icon('users', 18)}<div><b>Hire on launch day (step ${ui.phases().indexOf('launch') + 1})</b>
        <p>${cu.reaches ? `With ${eng(cu.size)}${mg(cu.mgr)} you launch about <b>day ${Math.ceil(cu.day)}</b>, on time.` : `Even the fastest team only gets to about <b>day ${Math.ceil(cu.best)}</b>.`} Recruiting ${SDT.money(cu.recruit)}, then +${SDT.money(cu.perDay)}/day in salaries.${f && Math.ceil(f.day) < Math.ceil(cu.day) ? ` Fastest: ${eng(f.size)}${mg(f.mgr)}, about day ${Math.ceil(f.day)}.` : ''}</p>
        <p class="fine">Hires count from day 0, so deciding later costs nothing extra. Past ${tm.selfOrg} engineers people spend time coordinating, and more than about ${Math.max(cu.fastest ? cu.fastest.size : tm.max, tm.selfOrg)} makes you slower, not faster.</p></div></li>`);
    }
    if (lv.cards.length && ui.phases()[ui.S.phase] === 'scope') rows.push(`<li class="cu-row">${SDT.icon('x', 18)}<div><b>Bin a card now</b>
        <p>${lv.cards.slice(0, 3).map(c => `${SDT.esc(c.title)}: <b>−${c.saves} days</b>`).join(' · ')}</p>
        <p class="fine">Each card brings its own entities, endpoints and buildings, so cutting one saves more than its build days.</p></div></li>`);
    else if (lv.cards.length) rows.push(`<li class="cu-row">${SDT.icon('x', 18)}<div><b>Go back and cut scope</b>
        <p>${SDT.esc(lv.cards[0].title)} is worth about −${lv.cards[0].saves} days, but going back costs rework days.</p></div></li>`);
    rows.push(`<li class="cu-row">${SDT.icon('box', 18)}<div><b>Keep the design lean</b>
        <p>Every entity adds ${lv.entityDays} day and every endpoint ${lv.epDays} day. Build what your features need, not everything you can think of.</p></div></li>`);
    rows.push(`<li class="cu-row cu-warn">${SDT.icon('clock', 18)}<div><b>Launch late anyway</b>
        <p>About <b>${SDT.money(lv.lateCost)}</b> for ${lv.late} days late: the investors' ${SDT.money(L.latePenalty)} penalty, plus sales you miss and salaries while you finish. Crunch also slows the team. It's a gamble, not a game over.</p></div></li>`);
    ui.modal(`<h3>Ways to catch up</h3><p>Your plan launches about <b>day ${Math.ceil(lv.plan.launch)}</b> with ${eng(t.size)}${t.mgr ? ` and ${t.mgr} manager${t.mgr > 1 ? 's' : ''}` : ''}. The deadline is day ${L.days}.</p><ul class="cu-list">${rows.join('')}</ul>`, [{ label: 'Got it', value: true, primary: true }]);
  };
  /* Interview prep: which interview, which step, and how long it gets in a real one. */
  function prepHud() {
    const S = ui.S, ph = ui.phases()[S.phase], h = (SDT.HI && SDT.HI.steps[ph]) || {}, pr = ui.prep(), P = ui.L.problem || { name: ui.L.name };
    $('#hud').innerHTML = `
      <div class="brand"><span class="logo">${SDT.icon('store', 22)}</span><div><div class="title">System Design Tycoon</div><div class="lvl">${SDT.esc(P.name)}</div></div></div>
      <div class="meters">
        <div class="chip prepchip" id="chip-prep" title="Interview prep: no budget and no calendar. Only the interview and its clock count."><span class="k">${pr === 'study' ? 'Study' : 'Practice'} · ${ui.mode() === 'full' ? 'Full' : 'Quick'} interview</span><b>${SDT.esc(ph === 'report' ? 'Feedback' : h.term || (SDT.get('phase', ph) || {}).title || '')}</b><small>${SDT.esc(ph === 'report' ? 'how it went' : h.time ? (ph === 'launch' ? h.time : 'in a real interview: ' + h.time) : '')}</small></div>
        ${pr === 'practice' && SDT.timer ? SDT.timer.chip(ui) : ''}${pr === 'study' && SDT.timer && SDT.timer.swChip ? SDT.timer.swChip(ui) : ''}
      </div>
      <div class="tools">
        ${ui.testing ? '<span class="testbadge">Test</span>' : ''}
        <span class="focusbadge">Interview prep</span>
        ${SDT.paper ? SDT.paper.btn(ui) : ''}
        ${SDT.timer && SDT.timer.pauseBtn ? SDT.timer.pauseBtn(ui) : ''}
        <button type="button" class="tbtn icon" data-act="mute" aria-label="Sound on or off (M)">${SDT.icon(SDT.config.muted ? 'mute' : 'sound', 18)}</button>
        <button type="button" class="tbtn" data-act="pause" aria-label="Menu (Esc)">${SDT.icon('settings', 18)}<span class="mlabel"> Menu</span></button>
      </div>`;
    ui._shown = ui.measure();
  }
  ui.hud = function (bump) {
    if (SDT.isPrep()) return prepHud();
    const L = ui.L, S = ui.S;
    const cur = ui.measure(), prev = ui._shown || cur;
    const ph = ui.phases()[S.phase];
    const showBurn = ['build', 'staff', 'launch', 'report'].includes(ph);
    const dl = pct(L, L.days);
    const cu = ui.catchUpInfo(), fix = !!(cu && cu.fix);
    const lateCls = d => Math.ceil(d) > L.days ? (fix ? 'warn' : 'bad') : '';
    $('#hud').innerHTML = `
      <div class="brand"><span class="logo">${SDT.icon('store', 22)}</span><div><div class="title">System Design Tycoon</div><div class="lvl">${SDT.esc(L.name)} · ${SDT.esc(L.subtitle)}</div></div></div>
      <div class="meters">
        <div class="chip cash ${prev.cash < 0 ? 'bad' : prev.cash < prev.payroll ? 'warn' : ''}" id="chip-cash" title="Cash: funding left after what you have spent${E.buildReserve(L, S) ? ' and the components your plan needs' : ''}. Time costs no cash now: the team's salaries pile up as payroll (${SDT.money(E.dailySalary(L, S))} a day until launch) and are paid once, on launch day."><span class="k">Cash<small class="payroll">${ui.paid() ? `Payroll paid at launch: ${SDT.money(E.teamCost(L, S))}` : `Payroll at launch <span data-anim="payroll">${SDT.money(prev.payroll)}</span>`}<span class="rsv"> · ${SDT.money(E.dailySalary(L, S))}/day</span>${E.buildReserve(L, S) ? `<span class="rsv"> · ${SDT.money(E.buildReserve(L, S))} set aside to build</span>` : ''}</small></span><b data-anim="cash">${SDT.money(prev.cash)}</b></div>
        <div class="chip launchchip ${lateCls(prev.days)}" id="chip-days" ${cu ? 'data-act="catchup" role="button" tabindex="0" aria-label="Launch is late: see ways to catch up"' : ''} title="${cu && cu.fix ? `This counts your starting ${E.team(L, S).size} engineers. Hiring in Staff could launch about day ${Math.ceil(cu.lv.catchUp.day)}. ` : ''}Solid: work you have committed. Dashed: estimated follow-on work (entities, API, components) for your features. Investors expect launch by day ${L.days}; late costs ${SDT.money(L.latePenalty)} plus lost sales, early means extra days of sales.">
          <div class="lt-top"><span class="k">Launch</span><b data-anim="days">Day ${Math.ceil(prev.days)}</b><span class="lt-note" data-anim="note">${note(L, prev.days, fix)}</span></div>
          <div class="tl"><span class="tl-late" style="left:${dl}%"></span>${cu && cu.fix ? `<i class="tl-reach" style="left:${pct(L, cu.lv.catchUp.day)}%" title="With hires: about day ${Math.ceil(cu.lv.catchUp.day)}"></i>` : ''}<i class="tl-firm" style="width:${pct(L, prev.firm)}%"></i><i class="tl-est" style="left:${pct(L, prev.firm)}%;width:${Math.max(0, pct(L, prev.days) - pct(L, prev.firm))}%"></i><em class="tl-dl" style="left:${dl}%"><span>Deadline: day ${L.days}</span></em><b class="tl-ghost" hidden></b>${(() => { const t = ui.today(); return t ? `<i class="tl-today ${t.cls}" style="left:${t.left}%" title="Today, on the clock"></i>` : ''; })()}</div>
          ${(() => { const t = ui.today(); return t ? `<div class="lt-now ${t.cls}"><span class="ln-l">${nowText(t)}</span><span class="ln-s">${nowShort(t)}</span></div>` : ''; })()}
        </div>
        ${SDT.timer ? SDT.timer.chip(ui) : ''}
        ${showBurn ? `<div class="chip burn"><span class="k">Running</span><b>${SDT.money(E.monthly(S))}/mo</b></div>` : ''}
      </div>
      <div class="tools">
        ${ui.testing ? '<span class="testbadge">Test</span>' : ''}
        ${SDT.config.focus === 'coach' ? '<span class="focusbadge">Interview</span>' : ''}
        ${SDT.guide ? SDT.guide.btn(ui) : ''}<button type="button" class="tbtn helpbtn" data-act="help" aria-pressed="false" aria-label="What's this? Explains anything you tap">?<span class="mlabel"> Help</span></button><button type="button" class="tbtn" data-act="roadmap" aria-label="Roadmap (R)">🗺️<span class="mlabel"> Roadmap</span></button>
        ${SDT.timer && SDT.timer.pauseBtn ? SDT.timer.pauseBtn(ui) : ''}
        <button type="button" class="tbtn icon" data-act="mute" aria-label="Sound on or off (M)">${SDT.icon(SDT.config.muted ? 'mute' : 'sound', 18)}</button>
        <button type="button" class="tbtn" data-act="pause" aria-label="Menu (Esc)">${SDT.icon('settings', 18)}<span class="mlabel"> Menu</span></button>
      </div>`;
    ui._shown = cur;
    if (SDT.teamUI) SDT.teamUI.render(ui);
    const firm = $('#chip-days .tl-firm'), est = $('#chip-days .tl-est');
    requestAnimationFrame(() => {
      if (firm) firm.style.width = pct(L, cur.firm) + '%';
      if (est) { est.style.left = pct(L, cur.firm) + '%'; est.style.width = Math.max(0, pct(L, cur.days) - pct(L, cur.firm)) + '%'; }
    });
    const dDays = cur.days - prev.days, dCash = cur.cash - prev.cash, dPay = (cur.payroll || 0) - (prev.payroll || 0);
    if (!dDays && !dCash && !dPay) return;
    const payEl = $('[data-anim="payroll"]'), cashEl = $('[data-anim="cash"]'), daysEl = $('[data-anim="days"]'), noteEl = $('[data-anim="note"]');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now(), dur = reduce ? 1 : 650;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const d = prev.days + dDays * e, c = prev.cash + dCash * e;
      if (cashEl) cashEl.textContent = SDT.money(c);
      if (payEl) payEl.textContent = SDT.money((prev.payroll || 0) + dPay * e);
      if (daysEl) daysEl.textContent = 'Day ' + Math.ceil(d);
      if (noteEl) noteEl.textContent = note(L, d, fix);
      $('#chip-days').classList.toggle('bad', lateCls(d) === 'bad');
      $('#chip-days').classList.toggle('warn', lateCls(d) === 'warn');
      $('#chip-cash').classList.toggle('bad', c < 0);
      $('#chip-cash').classList.toggle('warn', c >= 0 && c < (prev.payroll || 0) + dPay * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (bump) {
      [['#chip-days', dDays, (dDays > 0 ? '+' : '') + fmtDays(dDays) + 'd', dDays > 0], ['#chip-cash', dCash, (dCash > 0 ? '+' : '') + SDT.money(dCash), dCash < 0]].forEach(([sel, d, txt, costly]) => {
        if (!d) return;
        const chip = $(sel);
        chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
        const f = document.createElement('span');
        f.className = 'delta ' + (costly ? 'cost' : 'gain');
        f.textContent = txt;
        chip.appendChild(f);
        setTimeout(() => f.remove(), 1400);
      });
    }
  };
  /* Show where launch would move to (hovering Hire or Let go). */
  ui.ghost = function (day) {
    const g = $('#chip-days .tl-ghost');
    if (!g) return;
    if (day == null) { g.hidden = true; return; }
    g.hidden = false;
    g.style.left = pct(ui.L, day) + '%';
    g.innerHTML = '<span>Day ' + Math.ceil(day) + '</span>';
  };
  function flyToken(rect, text, targetSel, cls) {
    const target = $(targetSel);
    if (!target || !rect) return;
    const t = target.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'fly ' + cls;
    el.textContent = text;
    document.body.appendChild(el);
    const sx = rect.left + rect.width / 2, sy = rect.top + rect.height / 2;
    const ex = t.left + t.width / 2, ey = t.top + t.height / 2;
    el.style.left = sx + 'px'; el.style.top = sy + 'px';
    const mx = (sx + ex) / 2 + (ex > sx ? -60 : 60), my = Math.max(24, Math.min(sy, ey) - 80);
    const a = el.animate([
      { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: 0.15 },
      { transform: `translate(calc(${mx - sx}px - 50%), calc(${my - sy}px - 50%)) scale(1.1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(${ex - sx}px - 50%), calc(${ey - sy}px - 50%)) scale(.5)`, opacity: 0.2 }
    ], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' });
    a.onfinish = () => el.remove();
  }
  ui.refresh = function (fromRect) {
    ui.save();
    if (SDT.scenes) SDT.scenes.render(ui);
    const prev = ui._shown, cur = ui.measure();
    if (SDT.isPrep()) { ui.hud(); return; }
    const dDays = prev ? cur.days - prev.days : 0, dCash = prev ? cur.cash - prev.cash : 0, dUp = prev ? Math.round((cur.upkeep - prev.upkeep) * 100) / 100 : 0;
    if (!fromRect || (!dDays && !dCash && !dUp && cur.payroll === prev.payroll) || matchMedia('(prefers-reduced-motion: reduce)').matches) { ui.hud(!!fromRect); return; }
    if (dUp && document.getElementById('bench-upkeep')) setTimeout(() => flyToken(fromRect, (dUp > 0 ? '+' : '') + dUp + 'd/wk upkeep', '#bench-upkeep', 'ops'), 180);
    const dFirm = Math.round((cur.firm - prev.firm) * 10) / 10, dEst = Math.round((dDays - dFirm) * 10) / 10;
    if (dFirm) flyToken(fromRect, (dFirm > 0 ? '+' : '') + fmtDays(dFirm) + 'd', '#chip-days', dFirm > 0 ? 'cost' : 'gain');
    if (dEst) setTimeout(() => flyToken(fromRect, (dEst > 0 ? '+' : '') + fmtDays(dEst) + 'd est.', '#chip-days', 'est'), 140);
    if (dCash) setTimeout(() => flyToken(fromRect, (dCash > 0 ? '+' : '') + SDT.money(dCash), '#chip-cash', dCash < 0 ? 'cost' : 'gain'), 90);
    clearTimeout(ui._landing);
    ui._landing = setTimeout(() => { ui.hud(true); SDT.sound.play('coin'); }, 600);
  };

  ui.strip = function () {
    const S = ui.S;
    $('#strip').innerHTML = ui.phases().map((id, i) => {
      const p = SDT.get('phase', id);
      const cls = i === S.phase ? 'now' : (i <= S.maxPhase ? 'done' : 'locked');
      return `<button type="button" class="step ${cls}" data-go="${i}" ${i > S.maxPhase ? 'disabled' : ''} title="${SDT.esc(p.title + (p.hi ? ' · Hello Interview: ' + p.hi : ' · not an interview step'))}"><span class="n">${i + 1}</span><span class="t">${SDT.esc(p.short)}</span>${i < S.phase ? `<span class="cost">+${(S.phase - i) * (S.phase - i + 1) / 2}d</span>` : ''}</button>`;
    }).join('');
  };

  ui.ceo = function (line, mood) {
    const L = ui.L, p = ui.current();
    const coach = ui.prep() === 'study' ? ui.studyCard(p.id) : '';
    /* A redraw keeps the last line spoken in this step (a reaction to your own move)
       instead of rolling a new stock line; on arrival the step's brief leads. */
    const last = !line && ui._lastSay && ui._lastSay.phase === ui.S.phase ? ui._lastSay : null;
    const brief = !line && !last && SDT.scenes && SDT.scenes.on() ? (p.brief ? p.brief(ui) : (L.briefs || {})[p.id] || null) : null;
    if (brief) ui._briefedAt = ui.S.phase;
    let who = last ? last.who : brief ? brief.who : 'ceo';
    if (last) mood = last.mood; else if (brief) mood = brief.mood;
    const IV = { scope: 'Let\'s start with requirements. What should this system do?', invest: 'What qualities matter most for this system? Put numbers on them.', model: 'What are the core entities?', api: 'Walk me through the API.', build: 'Show me the high-level design, one request at a time. Then we go deeper.', launch: 'Let\'s stress it. Here is what launch day throws at it.', report: 'Here is my feedback.' };
    if (SDT.isPrep() && !line && !last) { who = 'interviewer'; mood = 'idle'; }
    const say = line || (last ? last.line : brief ? brief.text : SDT.isPrep() && IV[p.id] ? IV[p.id] : SDT.pick(L.ceo[p.id] || ['Let\'s go.']));
    const nm = who && who !== 'ceo' ? (who === 'interviewer' ? 'Interviewer' : SDT.charName(who)) : '';
    const hintBtn = SDT.config.focus !== 'coach' && L.coach[p.id] && SDT.monetize.supportsRewarded() ? `<button type="button" class="btn small ghost" data-act="hint">Get a hint</button>` : '';
    $('#ceo').innerHTML = `
      <svg class="ceo-face" viewBox="-30 -46 60 76" aria-hidden="true">${SDT.drawCharacter(who || 'ceo', 0, 0, mood || 'idle')}</svg>
      <div class="say"><div class="bubble">${nm ? `<b class="spk">${SDT.esc(nm)}:</b> ` : ''}${SDT.esc(say)}</div>${coach}${hintBtn}</div>
      <div class="nav">
        <button type="button" class="btn ghost small" data-act="redo" title="Reset this phase">Redo phase</button>
        ${ui.S.phase > 0 ? `<button type="button" class="btn ghost" data-act="back" title="Going back costs rework: 1 day for one step, more for further">Back <span class="cost">+1d</span></button>` : ''}
        ${p.id !== 'report' ? `<button type="button" class="btn primary" data-act="next">${SDT.esc((typeof p.nextLabel === 'function' ? p.nextLabel(ui) : p.nextLabel) || 'Next')} <kbd>Enter</kbd></button>` : ''}
      </div>`;
    if (SDT.layout) SDT.layout.speak(say, who || 'ceo', mood || 'idle');
    if (!line && !last) ui._lastSay = { phase: ui.S.phase, line: say, mood, who };
  };
  /* who: the character speaking (default the CEO). Others get a name tag. */
  ui.say = (line, mood, who) => {
    const b = $('#ceo .bubble');
    const nm = who && who !== 'ceo' ? (who === 'interviewer' ? 'Interviewer' : SDT.charName(who)) : '';
    if (b) { b.innerHTML = (nm ? `<b class="spk">${SDT.esc(nm)}:</b> ` : '') + SDT.esc(line); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (mood || who) { const f = $('#ceo .ceo-face'); if (f) f.innerHTML = SDT.drawCharacter(who || 'ceo', 0, 0, mood || 'idle'); }
    if (SDT.layout) SDT.layout.speak(line, who, mood);
    ui._lastSay = { phase: ui.S && ui.S.phase, line, mood, who };
  };

  ui.render = function (keepScroll) {
    document.body.classList.remove('xbuild');
    const p = ui.current();
    document.body.dataset.phase = p.id;
    if (SDT.isPrep()) document.body.dataset.prep = ui.prep(); else delete document.body.dataset.prep;
    document.body.dataset.art = SDT.board.art().page;
    ui.hud(); ui.strip(); ui.ceo();
    const stage = $('#stage');
    stage.innerHTML = '';
    const pitch = $('#pitch'); if (pitch) pitch.innerHTML = '';
    if (SDT.layout) SDT.layout.apply();
    /* Leftovers from the phone editor and path drawing never outlive their step. */
    SDT.board.aspect = null; document.body.classList.remove('hld-edit', 'path-drawing', 'hld-link', 'bp-edit');
    p.render(stage, ui);
    if (SDT.isPrep() && ui.prep() === 'study' && p.id !== 'report') stage.insertAdjacentHTML('afterbegin', ui.studyNotes(p.id));
    if (SDT.paper) SDT.paper.render(ui);
    if (SDT.scenes) SDT.scenes.render(ui, true);
    if (SDT.layout) SDT.layout.afterRender();
    /* Arrival brief: the room's owner states the goal once per visit (Game focus). */
    if ((p.brief || (ui.L.briefs || {})[p.id]) && SDT.scenes && SDT.scenes.on() && ui._briefedAt !== ui.S.phase) {
      ui._briefedAt = ui.S.phase;
      const b = p.brief ? p.brief(ui) : ui.L.briefs[p.id]; if (b) setTimeout(() => ui.say(b.text, b.mood || 'idle', b.who), 60);
    }
    if (p.id !== 'scope' && SDT.pitchMini && ui.L.seed) SDT.pitchMini(ui);
    if (!keepScroll) window.scrollTo(0, 0);
  };

  ui.go = async function (i) {
    const S = ui.S;
    if (i === S.phase) return;
    if (i < S.phase) {
      const k = S.phase - i, cost = SDT.isPrep() ? 0 : ui.mode() === 'full' ? k : k * (k + 1) / 2;   // the further back, the more rework (Full: revising is part of the job; prep: no calendar)
      const ok = SDT.isPrep() ? await ui.modal(`<h3>Go back to ${SDT.esc(SDT.get('phase', ui.phases()[i]).title)}?</h3><p>${ui.prep() === 'study' ? 'Going back is free while you study.' : 'Your clock keeps running.'} In an interview, revising is fine; running out of time for the deep dives is what hurts.</p>`, [{ label: 'Stay', value: false }, { label: 'Go back', value: true, primary: true }]) : await ui.modal(`<h3>Go back to ${SDT.esc(SDT.get('phase', ui.phases()[i]).title)}?</h3><p>Rework costs <b>${cost} day${cost > 1 ? 's' : ''}</b> of the whole team's time. Going back further costs more: 1, 3, 6, 10 days.</p>`, [{ label: 'Stay', value: false }, { label: `Go back (+${cost}d)`, value: true, primary: true }]);
      if (!ok) return;
      S.rework += cost;
      S.report = null;
      if (S.launch && i < ui.phases().indexOf('launch')) S.launch = null;
    }
    const from = ui.phases()[S.phase];
    ui._presentedAt = null; ui._briefedAt = null;
    S.phase = i;
    S.maxPhase = Math.max(S.maxPhase, i);
    ui.save();
    SDT.sound.play('pop');
    if (SDT.carry && SDT.carry.fade) SDT.carry.fade(() => ui.render()); else ui.render();
    if (SDT.walk) SDT.walk.play(from, ui.phases()[i]);
  };
  /* Refine the blueprint from a later step: no rework fee up front; on the way
     back, pay for what changed (E.modelDiff). */
  ui.refine = function (fid) {
    const S = ui.S, i = ui.phases().indexOf('model');
    if (i < 0 || S.phase <= i || S.refine) return;
    const from = ui.phases()[S.phase];
    /* From a broken requirement: carry what to fix, so the blueprint opens on it. */
    const mf = fid ? E.modelFix(ui.L, S, fid) : null;
    S.refine = { from: S.phase, snap: JSON.stringify(S.model.ents), focus: mf ? Object.assign({ fid }, mf) : null };
    S.phase = i; ui.save(); SDT.sound.play('whoosh'); if (SDT.carry && SDT.carry.fade) SDT.carry.fade(() => ui.render()); else ui.render();
    if (SDT.walk) SDT.walk.play(from, 'model');
  };
  ui.finishRefine = function () {
    const S = ui.S, r = S.refine;
    if (!r) return;
    const d = E.modelDiff(ui.L, JSON.parse(r.snap), S.model.ents);
    S.rework += d.days; delete S.refine; S.phase = r.from;
    ui.save(); SDT.sound.play('pop'); if (SDT.carry && SDT.carry.fade) SDT.carry.fade(() => ui.render()); else ui.render();
    if (SDT.walk) SDT.walk.play('model', ui.phases()[r.from]);
    if (d.days) { ui.toast(`Blueprint refined: +${d.days} day${d.days === 1 ? '' : 's'}`); ui.flyDelta && ui.flyDelta('+' + d.days + 'd'); }
  };
  /* Study: what Hello Interview says this step is for, with the expert answer
     for this problem one tap away. Practice shows nothing until the end. */
  /* Hello Interview's answer (enough for the step), and how much of it you covered; the full expert answer goes further. */
  SDT.hiAnswerHtml = (L, S, id, open, withGot) => {
    let a; try { a = E.hiAnswer(L, S, id); } catch (e) { a = null; }
    const ans = (L.coach || {})[id];
    const hi = a && a.items.length ? `<details class="hians" ${open ? 'open' : ''}><summary>${SDT.icon('check', 14)} Hello Interview's answer: enough for this step</summary>
      <p class="fine">${SDT.esc(a.intro)}</p>${a.lead ? `<p><b>${SDT.esc(a.lead)}</b></p>` : ''}<ul>${a.items.map(x => `<li>${SDT.esc(x)}</li>`).join('')}</ul>${(a.also || []).map(x => `<p class="fine">${SDT.esc(x)}</p>`).join('')}
      ${withGot && a.gotText && a.of ? `<p class="hi-got ${a.got >= a.of ? 'ok' : ''}">${a.got >= a.of ? SDT.icon('check', 13) + ' ' : ''}${SDT.esc(a.gotText(a.got))}${a.got >= a.of ? ' That is what Hello Interview looks for.' : ''}</p>` : ''}</details>` : '';
    const ex = ans ? `<details class="exans"><summary>Going further: an expert's full answer</summary><p>${SDT.esc(ans)}</p><p class="fine">More than an interview needs. Use it to learn, not as the bar.</p></details>` : '';
    return hi + ex;
  };
  ui.hiAnswerHtml = (id, open, withGot) => SDT.hiAnswerHtml(ui.L, ui.S, id, open, withGot);
  ui.studyCard = id => {
    const h = SDT.HI && SDT.HI.steps[id], ans = (ui.L.coach || {})[id];
    if (!h && !ans) return '';
    return `<div class="coach study">${h ? `<p><b>${SDT.esc(h.term)}</b> <small>${SDT.esc(h.time)}</small> · <a href="#studynotes" data-act="notes">Study notes</a> · <a href="${h.link}" target="_blank" rel="noopener">Hello Interview ↗</a></p>` : ''}${ui.hiAnswerHtml(id, false, false)}</div>`;
  };
  /* Study: the room becomes a study panel. What this step is for, what
     interviewers listen for, the usual mistakes, and concepts to read, with the
     ones this problem uses. Collapsible; it stays out of the way once read. */
  ui.studyNotes = id => {
    const h = SDT.HI && SDT.HI.steps[id], n = SDT.HI && SDT.HI.notes[id];
    if (!h || !n) return '';
    const L = ui.L, S = ui.S, kept = E.scopeIds(L, S);
    const forThis = !['build', 'launch'].includes(id) ? [] : [...new Set(L.features.filter(f => kept.includes(f.id) && f.implies && f.implies.concepts).flatMap(f => f.implies.concepts))].filter(c => !n.concepts.includes(c) && SDT.get('concept', c));
    const chip = c => { const k = SDT.get('concept', c); return k ? `<button type="button" class="cchip" data-concept="${c}">${SDT.esc(k.name)}</button>` : ''; };
    const closed = (SDT.store.load('notesClosed', []) || []).includes(id);
    return `<details class="panel studynotes" id="studynotes" data-notes="${id}" ${closed ? '' : 'open'}><summary><span>${SDT.icon('search', 16)} Study notes · ${SDT.esc(h.term)}</span><small>${SDT.esc(h.time)}</small></summary>
      <p class="sn-what">${SDT.esc(h.text)} <a href="${h.link}" target="_blank" rel="noopener">Hello Interview's guide ↗</a></p>
      <div class="sn-grid"><div><h3>What interviewers listen for</h3><ul>${n.look.map(x => `<li>${SDT.esc(x)}</li>`).join('')}</ul></div>
        <div><h3>Common mistakes</h3><ul>${n.mistakes.map(x => `<li>${SDT.esc(x)}</li>`).join('')}</ul></div>
        ${n.concepts.length || forThis.length ? `<div>${n.concepts.length ? `<h3>Concepts to know</h3><div class="sn-chips">${n.concepts.map(chip).join('')}</div>` : ''}${forThis.length ? `<h3>Your requirements touch</h3><div class="sn-chips">${forThis.slice(0, 8).map(chip).join('')}</div>` : ''}</div>` : ''}</div></details>`;
  };
  /* Interview prep starts with the problem and how the session works, not the CEO's briefing. */
  ui.prepIntro = async () => {
    const L = ui.L, P = L.problem || { name: L.name }, pr = ui.prep(), H = SDT.HI;
    const steps = ui.phases().filter(p => H.steps[p] && p !== 'launch').map(p => `<li><b>${SDT.esc(H.steps[p].term)}</b> <small>${SDT.esc(H.steps[p].time)}</small></li>`).join('');
    await ui.modal(`<div class="prepintro"><span class="sl-k">${pr === 'study' ? 'Study' : 'Practice'} · ${ui.mode() === 'full' ? 'Full' : 'Quick'} interview</span><h3>${SDT.esc(P.name)}</h3>
      <p class="pi-prompt">${SDT.esc(SDT.prepSeed(L))}</p>
      <p>${pr === 'study' ? `No clock unless you want one: tap <b>Time yourself</b> at the top to see your time against a real ${Math.round(Object.values(SDT.timer ? SDT.timer.budgets(ui) : {}).reduce((t, x) => t + x, 0) / 60000) || ''}-minute interview. Each step opens with study notes, the expert answer is a tap away, and you get feedback after every step.` : `Interview conditions: ${Math.round((SDT.timer && ui.S.timer ? ui.S.timer.total : 0) / 60000) || (ui.mode() === 'full' ? 60 : 15)} minutes, a budget for each step, no hints. Feedback at the end.`}</p>
      <ol class="pi-steps">${steps}</ol>
      <p class="fine">The steps follow <a href="${H.framework}" target="_blank" rel="noopener">Hello Interview's delivery framework ↗</a>. After the design, launch day plays the interviewer's deep-dive questions.</p></div>`, [{ label: pr === 'study' ? 'Start studying' : 'Start the interview', value: true, primary: true }]);
  };
  /* Study: after each interview step, how an interviewer would see it. */
  const AREA = { scope: 'scope', invest: 'nfr', model: 'model', api: 'api', build: 'design' };
  ui.studyFeedback = async id => {
    let r; try { r = E.score(ui.L, ui.S); } catch (e) { return true; }
    const part = r.parts.find(x => x.id === AREA[id]); if (!part) return true;
    const notes = (r.byArea || {})[AREA[id]] || [], h = SDT.HI && SDT.HI.steps[id], ans = (ui.L.coach || {})[id];
    const html = `<div class="studyfb"><span class="sl-k">Study feedback</span><h3>${SDT.esc(part.name)} <span class="fb-score ${part.score >= part.max * 0.8 ? 'ok' : part.score >= part.max * 0.5 ? 'meh' : 'no'}">${part.score} / ${part.max}</span></h3>
      ${notes.length ? `<p>What an interviewer would point out:</p><ul>${notes.slice(0, 4).map(n => `<li>${SDT.esc(n)}</li>`).join('')}</ul>` : '<p>Nothing an interviewer would flag here. Nicely done.</p>'}
      ${ui.hiAnswerHtml(id, true, true)}
      ${h ? `<p class="fine">${SDT.esc(h.term)} in Hello Interview's framework: ${SDT.esc(h.time)}. <a href="${h.link}" target="_blank" rel="noopener">Read their guide ↗</a></p>` : ''}</div>`;
    return ui.modal(html, [{ label: 'Keep working', value: false }, { label: 'Next step', value: true, primary: true }]);
  };
  ui.next = async function () {
    const p = ui.current();
    if (ui._advancing) return;
    if (p.step && p.step(ui)) return;   // the step has more to do before leaving (e.g. the meeting moves on to the pitches)
    const err = p.validate ? p.validate(ui) : null;
    if (err) { ui.toast(err, 'bad'); SDT.sound.play('error'); ui.say(err, 'sweat'); return; }
    /* Game focus: every step ends the same way. Your designer presents what was
       decided, the room reacts, and you choose to present it or keep working.
       Any open warning rides on the same slide instead of a second dialog. */
    let warned = false;
    if (p.present && SDT.scenes && SDT.scenes.on() && SDT.castOn() && ui._presentedAt !== ui.S.phase) {
      const sl = p.present(ui), c = p.confirm ? p.confirm(ui) : null;
      if (sl) {
        /* On the living map the slide and its buttons are one card on the map; elsewhere the wall shows the slide and a dialog asks. */
        const mapEl = document.querySelector('#scene.isworld .worldwrap'), mr = mapEl && mapEl.getBoundingClientRect(), onMap = !!(mr && mr.width > 200 && mr.height > 180 && mr.top >= 0 && mr.bottom <= innerHeight);
        if (SDT.layout && !onMap) SDT.layout.slide(sl);
        const nameOf = r => SDT.charName(r);
        const html = `<div class="present"><span class="sl-k">${SDT.esc(sl.kicker || '')}</span><h3>${SDT.esc(sl.title)}</h3>${sl.body || ''}
          ${(sl.reactions || []).map(r => `<div class="pr-react"><svg viewBox="-30 -46 60 76" width="38" height="48" aria-hidden="true">${SDT.drawCharacter(r.who, 0, 0, r.mood || 'idle')}</svg><p><b>${SDT.esc(nameOf(r.who))}:</b> ${SDT.esc(r.text)}</p></div>`).join('')}
          ${c ? `<div class="pr-warn"><b>${SDT.esc(c.title)}</b> ${SDT.esc(c.text)}</div>` : ''}</div>`;
        SDT.sound.play('pop');
        const ok = await ui.modal(html, [{ label: 'Keep working', value: false }, { label: c ? 'Present anyway' : 'Present it', value: true, primary: true }], onMap ? { over: mapEl } : null);
        if (SDT.layout && !onMap) SDT.layout.slide(null);
        if (!ok) return;
        ui._presentedAt = ui.S.phase; warned = true;
        const cheer = (sl.reactions || []).find(r => r.agree);
        if (cheer) ui.say(cheer.agree, 'happy', cheer.who);
      }
    }
    if (p.confirm && !warned) {
      const c = p.confirm(ui);
      if (c) { const ok = await ui.modal(`<h3>${SDT.esc(c.title)}</h3><p>${SDT.esc(c.text)}</p>`, [{ label: c.no || 'Not yet', value: false, primary: !!c.stay }, { label: c.yes, value: true, primary: !c.stay }]); if (!ok) return; }
    }
    if (ui.prep() === 'study' && AREA[p.id] && !(await ui.studyFeedback(p.id))) return;
    if (p.beforeNext) { ui._advancing = true; try { await p.beforeNext(ui); } finally { ui._advancing = false; } }
    if (p.commit) { const due = SDT.investPending ? SDT.investPending(ui) : 0; p.commit(ui); if (due) { ui.refresh(document.querySelector('[data-act="next"]').getBoundingClientRect()); } }   // anything on the table is paid on the way out
    if (ui.S.phase < ui.phases().length - 1) {
      const from = ui.phases()[ui.S.phase], to = ui.phases()[ui.S.phase + 1];
      ui.S.phase++; ui.S.maxPhase = Math.max(ui.S.maxPhase, ui.S.phase); ui._presentedAt = null; ui._briefedAt = null;
      ui.save(); SDT.sound.play('whoosh');
      const sp = SDT.carry && SDT.carry.specs[from + '>' + to] && (!navigator.webdriver || SDT.config.carry === 'force') ? SDT.carry.specs[from + '>' + to](ui) : null;
      const morph = (sp ? SDT.carry.morph(ui, () => ui.render(), sp) : false) || (SDT.carry && SDT.carry.fade ? SDT.carry.fade(() => ui.render()) : (ui.render(), false));
      if (morph) { ui._advancing = true; try { await morph; } finally { ui._advancing = false; } }
      const walked = SDT.walk ? SDT.walk.play(from, ui.phases()[ui.S.phase]) : null;
      /* The road to launch lights the step just finished, after the corridor walk. */
      if (SDT.roadmap && ui.phases()[ui.S.phase] !== 'report') Promise.resolve(walked).then(() => SDT.roadmap.moment(ui, from));
    }
  };

  ui.pause = async function () {
    const html = `<h3>Paused</h3>
      <label class="field">Sound<span class="row"><button type="button" class="btn small" id="p-mute">${SDT.config.muted ? 'Sound off' : 'Sound on'}</button>
      <input type="range" id="p-vol" min="0" max="1" step="0.05" value="${SDT.config.volume}" aria-label="Volume"></span></label>
      <p class="fine">Other options are on the title screen. Keys: Enter next, V switch view, M sound, Esc menu.</p>`;
    const p = ui.modal(html, [{ label: 'Quit to title', value: 'quit' }, { label: 'Restart level', value: 'restart' }, { label: 'Resume', value: 'resume', primary: true }]);
    const m = document.getElementById('p-mute'), v = document.getElementById('p-vol');
    m.onclick = () => { SDT.setConfig({ muted: !SDT.config.muted }); m.textContent = SDT.config.muted ? 'Sound off' : 'Sound on'; ui.hud(); };
    v.oninput = () => SDT.setConfig({ volume: +v.value, muted: false });
    v.onchange = () => SDT.sound.play('pop');
    const r = await p;
    if (r === 'quit') SDT.menu.title();
    else if (r === 'restart') {
      const ok = await ui.modal('<h3>Restart the level?</h3><p>Your choices on this level are cleared.</p>', [{ label: 'Cancel', value: false }, { label: 'Restart', value: true, primary: true }]);
      if (ok) { const sess = ui.S.session; ui.S = E.fresh(ui.L); ui.S.session = sess; ui.save(); ui.render(); }
    }
  };

  /* ---------- events ---------- */
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-act]');
    const g = e.target.closest('[data-go]');
    if (g && !g.disabled) { ui.go(+g.dataset.go); return; }
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'notes') { e.preventDefault(); const n = document.getElementById('studynotes'); if (n) { n.open = true; n.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    if (act === 'next') { if (SDT.carry && SDT.carry.capture) SDT.carry.capture(); ui.next(); }
    else if (act === 'back') ui.go(ui.S.phase - 1);
    else if (act === 'mute') { SDT.setConfig({ muted: !SDT.config.muted }); ui.hud(); }
    else if (act === 'help') { if (SDT.help) SDT.help.toggle(); }
    else if (act === 'guide') { if (SDT.guide) SDT.guide.open(ui); }
    else if (act === 'roadmap') { if (SDT.roadmap) SDT.roadmap.open(ui); }
    else if (act === 'timer') { if (SDT.timer) SDT.timer.sheet(ui); }
    else if (act === 'sw') { if (SDT.timer) SDT.timer.swToggle(ui); }
    else if (act === 'tpause') { if (SDT.timer && ui.S.timer) SDT.timer.pause(ui, !ui.S.timer.paused); }
    else if (act === 'pause') ui.pause();
    else if (act === 'catchup') ui.catchUp();
    else if (act === 'refine') ui.refine(a.dataset.fid);
    else if (act === 'hint') { const ok = await SDT.monetize.rewarded('hint'); if (ok) ui.say(ui.L.coach[ui.current().id]); }
    else if (act === 'redo') {
      const p = ui.current();
      const ok = await ui.modal(`<h3>Redo ${SDT.esc(p.title)}?</h3><p>This clears your choices in this phase only.</p>`, [{ label: 'Cancel', value: false }, { label: 'Redo', value: true, primary: true }]);
      if (ok && p.reset) { p.reset(ui.S, ui.L); ui.save(); ui.render(); }
    }
  });
  document.addEventListener('keydown', e => {
    if (document.body.dataset.screen !== 'game') return;
    if (document.querySelector('.modal-back')) return;
    if (e.target.matches('input, select, textarea')) return;
    const p = ui.current();
    if (p.key && p.key(e, ui)) return;
    if (document.querySelector('#roadmap.on')) return;
    if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); ui.next(); }
    else if (e.key === 'Escape') ui.pause();
    else if (e.key === 'm' || e.key === 'M') { SDT.setConfig({ muted: !SDT.config.muted }); ui.hud(); }
    else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && SDT.roadmap) { if (document.querySelector('#roadmap.on')) SDT.roadmap.close(); else SDT.roadmap.open(ui); }
  });

  /* Pinned bars sit under the header, whatever height it has on this screen. */
  try {
    const hudRO = new ResizeObserver(() => { const h = document.getElementById('hud'); document.documentElement.style.setProperty('--hud-h', (h ? h.offsetHeight : 64) + 'px'); });
    hudRO.observe(document.getElementById('hud'));
    const ceo = document.getElementById('ceo');
    if (ceo) new ResizeObserver(() => document.documentElement.style.setProperty('--ceo-h', ceo.offsetHeight + 'px')).observe(ceo);
  } catch (e) { /* older browsers: pinned bars fall back to the top */ }
  ui.start = function () { if (location.hash === '#testing') SDT.testing.screen(); else SDT.menu.title(); };
  /* Signing in (or out) changes what the title screen offers: the account chip, the developer portal for admins. */
  SDT.bus.on('account', A => {
    if (document.body.dataset.screen === 'menu' && document.querySelector('#menu .title-screen, #menu .beta-gate')) SDT.menu.title();
    if (A && A.justSignedIn) { A.justSignedIn = false; ui.toast(`Signed in as ${A.name()}. Your progress follows you now.`); }
    if (A && A.error) { ui.toast('Sign-in failed: ' + A.error, 'bad'); A.error = null; }
    if (location.hash === '#testing' && A && A.portal()) SDT.testing.screen();
  });
  /* Time played: counted while a game is on screen, visible and not paused (history and the boards). */
  setInterval(() => { const S = ui.S; if (!S || document.hidden || document.body.dataset.screen !== 'game' || document.body.classList.contains('timer-paused') || ui.testing) return; const ph = ui.phases ? ui.phases()[S.phase] : null; if (ph === 'report') return; S.playMs = (S.playMs || 0) + 1000; }, 1000);
})();
