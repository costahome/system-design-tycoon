/* Timed mode. Hello Interview time-boxes each step of the delivery framework
   (requirements ~5 min, core entities ~2, API ~5, high-level design 10-15, deep
   dives ~10, out of roughly 35). Quick mode squeezes the launch cycle into 15
   real minutes: the clock turns real time into calendar days, so the deadline
   arrives at 15:00. Past it, launch slips with the clock and pays the usual
   late fees. Each step has a budget, and the
   HUD says whether you are on track, ahead or behind.
   State: S.timer { on, total, ms, by: {phase: ms}, stopped, paused, warned }. */
(function () {
  const E = SDT.engine;
  const T = SDT.timer = {};
  /* Minutes per step in Quick mode (15 in all), scaled from Hello Interview's budget. */
  const BUDGETS = {
    quick: { scope: 2, model: 2, api: 3, build: 8 },                          // 15 minutes; the promises are picked for you
    full: { scope: 4, invest: 4, model: 4, api: 6, build: 27 },                // 45 minutes, a real interview slot: deep dives live in the design step
    quickPrep: { scope: 2, invest: 2, model: 2, api: 3, build: 6 }             // Interview prep Quick: 15 minutes, you state the non-functional requirements
  };
  const mode = ui => (ui && ui.S && ui.S.session && ui.S.session.mode) || SDT.config.mode || 'quick';
  const BUD = ui => (mode(ui) === 'quick' && SDT.config.focus === 'coach' ? BUDGETS.quickPrep : BUDGETS[mode(ui)]) || BUDGETS.quick;
  /* Steps that are not part of an interview (Staff, Launch day) don't run the clock. */
  const HI = { scope: 'Requirements: about 5 of 35 minutes, shared with non-functional', invest: 'Requirements: about 5 of 35 minutes, shared with functional', model: 'Core entities: about 2 minutes; the game goes deeper', api: 'API: about 5 minutes', build: 'High-level design 10-15 minutes, then deep dives about 10', };
  const TOTAL_OF = ui => Object.values(BUD(ui)).reduce((t, m) => t + m, 0) * 60000;
  T.speed = 1;   // the developer portal and tests can run the clock faster

  T.enabled = ui => (ui && ui.S && ui.S.session && ui.S.session.timed ? ui.S.session.timed !== 'off' : SDT.config.timed !== 'off') && !!BUDGETS[mode(ui)] && !!ui && !!ui.S;
  T.state = ui => {
    const S = ui.S;
    if (!S.timer && T.enabled(ui)) S.timer = { on: true, total: TOTAL_OF(ui), ms: 0, by: {}, stopped: false, paused: false, warned: {} };
    return S.timer && S.timer.on ? S.timer : null;
  };
  const planPhases = ui => ui.phases().filter(p => BUD(ui)[p] != null);
  /* Budgets for this game's steps, in ms; steps the mode skips give their time to the design. */
  T.budgets = ui => {
    const ps = planPhases(ui), out = {};
    const B = BUD(ui); let spare = Object.keys(B).filter(p => !ps.includes(p)).reduce((t, p) => t + B[p], 0);
    ps.forEach(p => { out[p] = B[p] * 60000; });
    if (spare && out.build != null) out.build += spare * 60000;
    return out;
  };
  /* Calendar day the clock has reached (0 when untimed). */
  E.clockDay = (L, S) => (S && S.timer && S.timer.on ? (S.timer.ms / S.timer.total) * (E.W(L, S).days || L.days) : 0);
  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  T.mmss = mmss;
  /* Where we stand against the plan: ahead, on track or behind. */
  T.track = ui => {
    const st = T.state(ui); if (!st) return null;
    const ps = planPhases(ui), b = T.budgets(ui), cur = ui.phases()[ui.S.phase];
    const idx = ps.indexOf(cur);
    const before = ps.slice(0, Math.max(0, idx)).reduce((t, p) => t + b[p], 0);
    const endCur = before + (idx >= 0 ? b[cur] : 0);
    const used = st.by[cur] || 0, left = st.total - st.ms;
    let status = 'ok', delta = 0;
    if (st.ms > endCur) { status = 'behind'; delta = st.ms - endCur; }
    else if (st.ms < before) { status = 'ahead'; delta = before - st.ms; }
    if (left <= 0) status = 'late';
    return { st, cur, used, budget: b[cur] || 0, left, status, delta, ps, b };
  };
  T.dayMs = ui => { const st = T.state(ui), L = ui.L; return st ? st.total / (E.W(L, ui.S).days || L.days) : 0; };
  const daysOf = (ui, ms) => Math.round(ms / T.dayMs(ui) * 10) / 10;
  T.chip = ui => {
    const t = T.track(ui); if (!t) return '';
    const L = ui.L, day = Math.min(999, Math.floor(E.clockDay(L, ui.S)) + 1), dl = E.W(L, ui.S).days || L.days;
    const ph = SDT.get('phase', t.cur) || {}, inStep = t.budget > 0, frozen = !inStep && !t.st.stopped;
    const word = t.status === 'late' ? `${mmss(-t.left)} past the deadline` : t.status === 'behind' ? `behind ${mmss(t.delta)}` : t.status === 'ahead' ? `ahead ${mmss(t.delta)}` : 'on track';
    const stepPct = inStep ? Math.min(100, t.used / t.budget * 100) : 100, over = inStep && t.used > t.budget;
    const head = t.st.stopped ? `${SDT.isPrep && SDT.isPrep() ? 'Done at' : 'Launched at'} ${mmss(t.st.ms)}` : frozen ? (ph.short || '') : `<span class="t-ph">${SDT.esc(ph.short || '')} </span>${mmss(t.used)} / ${mmss(t.budget)}`;
    const pr = SDT.isPrep && SDT.isPrep();
    const sub = pr ? (t.st.stopped ? `Finished at ${mmss(t.st.ms)}` : `${t.left > 0 ? mmss(t.left) + ' left' : mmss(-t.left) + ' over'} in the interview`) : t.st.stopped ? `Day ${day} of ${dl}` : `${t.left > 0 ? mmss(t.left) + ' left' : mmss(-t.left) + ' late'} · day ${day} of ${dl} · 1 day ≈ ${Math.round(T.dayMs(ui) / 1000)}s`;
    return `<button type="button" class="chip timechip t-${t.status} ${over ? 'over' : ''} ${t.st.paused ? 'paused' : ''} ${t.st.stopped || frozen ? 'stopped' : ''}" id="chip-time" data-act="timer" title="${inStep ? `This step has ${mmss(t.budget)} (about ${daysOf(ui, t.budget)} days). ` : 'Not an interview step: the clock waits. '}Tap for every step's time.">
      <div class="lt-top"><span class="k">${t.st.paused ? 'Paused' : '⏱'}</span><b id="t-left">${head}</b><span class="t-track">${t.st.stopped || frozen ? '' : word}</span><span class="t-short">${t.st.stopped ? (SDT.isPrep && SDT.isPrep() ? 'done' : 'launched') : frozen ? 'clock waits' : t.status === 'late' ? 'late' : t.status === 'behind' ? 'behind' : t.status === 'ahead' ? 'ahead' : 'on track'}</span></div>
      <div class="tbar"><i style="width:${stepPct}%"></i></div><div class="t-sub">${SDT.esc(sub)}</div></button>`;
  };
  /* Update the chip in place every second (no full HUD redraw). */
  function paint(ui) {
    const el = document.getElementById('chip-time'); if (!el) return;
    const html = T.chip(ui); const tmp = document.createElement('div'); tmp.innerHTML = html; const nu = tmp.firstElementChild;
    if (nu) { el.className = nu.className; el.innerHTML = nu.innerHTML; }
    if (ui.paintToday) ui.paintToday();
  }
  T.sheet = ui => {
    const t = T.track(ui); if (!t) return;
    const rows = t.ps.map(p => { const used = t.st.by[p] || 0, bud = t.b[p], ph = SDT.get('phase', p) || {}, over = used > bud;
      return `<li class="${p === t.cur ? 'cur' : ''} ${over ? 'over' : ''}"><div class="tr-h"><b>${SDT.esc(ph.short || ph.title || p)}</b><span>${mmss(used)} / ${mmss(bud)}${SDT.isPrep && SDT.isPrep() ? '' : ` · about ${daysOf(ui, bud)} days`}</span></div><div class="tbar"><i style="width:${Math.min(100, used / bud * 100)}%"></i>${over ? `<i class="over" style="width:${Math.min(100, (used - bud) / bud * 100)}%"></i>` : ''}</div><small>${SDT.esc(HI[p] || '')}</small></li>`; }).join('');
    const L = ui.L, dl = E.W(L, ui.S).days || L.days;
    const prep = SDT.isPrep && SDT.isPrep();
    ui.modal(`<h3>${SDT.icon('clock', 18)} ${Math.round(t.st.total / 60000)} minutes${prep ? ' for the interview' : ' to launch'}</h3>
      ${prep ? `<p>Like a real interview: each step has a budget from Hello Interview's delivery framework. Going over is allowed, but the time comes out of the high-level design and deep dives.</p>` : `<p>Real time is the launch cycle: every ${Math.round(t.st.total / dl / 1000)} seconds is a day, and the deadline (day ${dl}) arrives at ${mmss(t.st.total)}. Finish the design and cut the ribbon before ${mmss(t.st.total)} and your plan's launch day stands. After that the launch slips with the clock, and every day past the deadline costs late fees.</p>`}
      <p class="fine">Budgets follow Hello Interview's delivery framework, scaled to this mode's ${Math.round(t.st.total / 60000)} minutes: a handful of requirements, a short entity list and API, most of the time on the high-level design and deep dives. Staff and Launch day are not interview steps, so the clock waits there; it also waits during animations (the corridor walk, the road to launch, a requirement being walked).</p>
      <ol class="tsteps">${rows}</ol>
      <p class="fine">${t.status === 'behind' ? `You are ${mmss(t.delta)} behind the plan.` : t.status === 'ahead' ? `You are ${mmss(t.delta)} ahead of the plan.` : t.status === 'late' ? 'The deadline has passed: launch as soon as you can.' : 'On track.'}</p>`,
      [{ label: t.st.paused ? 'Resume' : 'Pause', value: 'pause' }, { label: 'Back to work', value: true, primary: true }]).then(v => {
        if (v === 'pause') T.pause(ui, !t.st.paused);
        if (v === 'turns') { T.pause(ui, false); ui.S.timer.on = false; if (ui.S.session) ui.S.session.timed = 'off'; SDT.setConfig({ timed: 'off' }); ui.save(); ui.hud(); ui.say('No clock from here. Take the time you need.', 'happy'); }
      });
  };
  /* Pause sits in the top bar, one tap away, whenever the clock is running (P works too). */
  T.pauseBtn = ui => { const st = T.state(ui); if (!st || st.stopped || !st.on) return ''; return `<button type="button" class="tbtn tpause ${st.paused ? 'on' : ''}" data-act="tpause" aria-label="${st.paused ? 'Resume the clock' : 'Pause the clock'} (P)" aria-pressed="${!!st.paused}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${st.paused ? '<path d="M8 5l11 7-11 7z" fill="currentColor"/>' : '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'}</svg><span class="mlabel"> ${st.paused ? 'Resume' : 'Pause'}</span></button>`; };
  T.pause = (ui, on) => {
    const st = T.state(ui); if (!st || st.stopped) return;
    st.paused = on; ui.save(); document.body.classList.toggle('timer-paused', !!on); paint(ui); document.querySelectorAll('.tpause').forEach(b => { b.outerHTML = T.pauseBtn(ui); });
    let ov = document.querySelector('.pause-cover');
    if (on && !ov) { ov = document.createElement('div'); ov.className = 'pause-cover'; ov.innerHTML = `<div><b>Paused</b><p>The clock is stopped. Your design waits behind this cover.</p><button type="button" class="btn primary" data-tresume>Resume</button></div>`; document.body.appendChild(ov); ov.querySelector('[data-tresume]').onclick = () => T.pause(ui, false); }
    if (!on && ov) ov.remove();
  };
  /* Report card: when you launched and where the time went. */
  T.report = ui => {
    const st = ui.S.timer; if (!st || !st.on) return '';
    const b = T.budgets(ui), ps = planPhases(ui);
    const over = ps.filter(p => (st.by[p] || 0) > b[p]);
    return `<div class="treport"><b>${SDT.icon('clock', 14)} ${SDT.isPrep && SDT.isPrep() ? 'Finished the design at' : 'Launched at'} ${mmss(st.ms)} of ${mmss(st.total)}${st.ms > st.total ? (SDT.isPrep && SDT.isPrep() ? ' (over time)' : ' (late)') : ''}</b><span>${ps.map(p => `<i class="${(st.by[p] || 0) > b[p] ? 'over' : ''}">${SDT.esc((SDT.get('phase', p) || {}).short || p)} ${mmss(st.by[p] || 0)}</i>`).join('')}</span>${over.length ? `<small>Over budget: ${over.map(p => (SDT.get('phase', p) || {}).short || p).join(', ')}. In an interview, time spent there comes out of the deep dives.</small>` : '<small>Every step inside its budget.</small>'}</div>`;
  };
  T.stop = ui => { const st = T.state(ui); if (st) { st.stopped = true; ui.save(); paint(ui); } };
  /* Nudges: once per step when its budget runs out, and at 5:00, 1:00 and 0:00. */
  function nudge(ui, t) {
    const w = t.st.warned, name = (SDT.get('phase', t.cur) || {}).short || t.cur;
    if (t.budget && t.used > t.budget && !w['over:' + t.cur]) { w['over:' + t.cur] = 1; ui.say(`We're past the ${mmss(t.budget)} for ${name}. In an interview you'd move on and come back if there's time.`, 'sweat'); }
    [[300000, '5 minutes to the deadline'], [60000, '1 minute to the deadline']].forEach(([ms, txt]) => { if (t.left <= ms && t.left > 0 && !w[txt]) { w[txt] = 1; ui.banner(txt, t.status === 'behind' ? `Behind by ${mmss(t.delta)}: decide what you can leave out.` : 'Keep moving.', 'warn'); } });
    if (t.left <= 0 && !w.deadline && SDT.isPrep && SDT.isPrep()) { w.deadline = 1; SDT.sound.play('alarm'); ui.banner('Time is up', 'In a real interview, this is where it ends. Finish up and see your feedback.', 'bad'); ui.say('We are out of time. Wrap up what you have.', 'idle', 'interviewer'); }
    if (t.left <= 0 && !w.deadline) { w.deadline = 1; SDT.sound.play('alarm'); ui.banner('Launch date missed', 'Every day from now costs late fees. Launch as soon as you can.', 'bad'); ui.say('The launch date just passed. Every day now costs us.', 'sweat'); }
  }
  /* Study prep has no clock, unless you want one: a stopwatch you start and stop,
     measured against a real interview's budget for each step (no nudges, no penalty). */
  const study = ui => !!(ui && ui.S && SDT.isPrep && SDT.isPrep() && ui.prep && ui.prep() === 'study');
  T.sw = ui => { if (!study(ui)) return null; if (!ui.S.sw) ui.S.sw = { ms: 0, by: {}, running: false }; return ui.S.sw; };
  T.swChip = ui => {
    const sw = T.sw(ui); if (!sw) return '';
    const cur = ui.phases()[ui.S.phase], b = T.budgets(ui), bud = b[cur], used = sw.by[cur] || 0, over = bud && used > bud;
    const total = Object.values(b).reduce((t, x) => t + x, 0);
    if (!sw.running && !sw.ms) return `<button type="button" class="chip swchip idle" id="chip-sw" data-act="sw" aria-label="Start a stopwatch to time yourself against a real interview">${SDT.icon('clock', 15)}<span><b>Time yourself</b><small>Start the clock</small></span></button>`;
    return `<button type="button" class="chip swchip ${sw.running ? 'on' : 'off'} ${over ? 'over' : ''}" id="chip-sw" data-act="sw" aria-pressed="${sw.running}" aria-label="${sw.running ? 'Stop' : 'Start'} the stopwatch">
      <span class="sw-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14">${sw.running ? '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>'}</svg></span><span><b>${mmss(sw.ms)} <small>of ${mmss(total)}</small></b><small class="sw-long">${bud ? `This step ${mmss(used)} / ${mmss(bud)} expected` : 'This step is not timed'}${sw.running ? '' : ' · stopped'}</small><small class="sw-short">${bud ? `step ${mmss(used)}/${mmss(bud)}` : ''}${sw.running ? '' : ' · stopped'}</small></span></button>`;
  };
  T.swToggle = ui => { const sw = T.sw(ui); if (!sw) return; sw.running = !sw.running; ui.save(); SDT.sound.play('click'); paintSw(ui); };
  /* Update in place, so keyboard focus stays on the chip while it ticks. */
  const paintSw = ui => { const el = document.getElementById('chip-sw'); if (!el) return; const t = document.createElement('div'); t.innerHTML = T.swChip(ui); const n = t.firstElementChild; if (!n) return;
    if (el.className !== n.className) el.className = n.className; if (el.innerHTML !== n.innerHTML) el.innerHTML = n.innerHTML; ['aria-label', 'aria-pressed'].forEach(a => { const v = n.getAttribute(a); if (v == null) el.removeAttribute(a); else if (el.getAttribute(a) !== v) el.setAttribute(a, v); }); };
  /* Feedback: your time against the expected time, step by step. */
  T.swReport = ui => {
    const sw = ui.S.sw; if (!sw || !sw.ms) return '';
    const b = T.budgets(ui), ps = planPhases(ui), total = ps.reduce((t, p) => t + b[p], 0);
    return `<div class="treport swreport"><b>${SDT.icon('clock', 14)} Your time ${mmss(sw.ms)} · expected ${mmss(total)} ${sw.ms > total ? `(${mmss(sw.ms - total)} over)` : `(${mmss(total - sw.ms)} to spare)`}</b><span>${ps.map(p => `<i class="${(sw.by[p] || 0) > b[p] ? 'over' : 'ok'}">${SDT.esc((SDT.get('phase', p) || {}).short || p)} ${mmss(sw.by[p] || 0)} / ${mmss(b[p])}</i>`).join('')}</span></div>`;
  };
  let last = 0, saveAt = 0;
  setInterval(() => {
    const ui = SDT.ui, now = performance.now(), dt = last ? Math.min(1000, now - last) : 0; last = now;
    if (!ui || !ui.S || !ui.L || document.hidden || document.body.dataset.screen !== 'game') return;
    { const sw = T.sw(ui); if (sw) { if (sw.running && !(document.querySelector('.pause-cover'))) { const cur = ui.phases()[ui.S.phase]; if (cur === 'report') sw.running = false; else { const d = dt * T.speed; sw.ms += d; sw.by[cur] = (sw.by[cur] || 0) + d; } paintSw(ui); if (now - saveAt > 5000) { saveAt = now; ui.save(); } } return; } }
    if (navigator.webdriver && SDT.config.timed !== 'force') return;
    /* A game saved while paused comes back paused, with its cover and Resume button (never just blurred). */
    const st = T.state(ui); if (!st || st.paused || st.stopped) { if (st && st.paused && !document.querySelector('.pause-cover')) T.pause(ui, true); return; }
    const cur = ui.phases()[ui.S.phase];
    if (cur === 'report' || (cur === 'launch' && ui.S.launch && ui.S.launch.cut)) { st.stopped = true; ui.save(); paint(ui); return; }
    /* Animations and transitions are free: the walk, the road to launch, the briefing,
       a phone milestone, a requirement being walked on the map. */
    if (document.getElementById('walk') || document.getElementById('roadmoment') || document.getElementById('briefing') || document.querySelector('.briefing') || (SDT.layout && SDT.layout.big && SDT.layout.big()) || document.querySelector('.wcard.walking')) return;
    const bud = T.budgets(ui)[cur];
    if (st.lastPhase !== cur) { st.lastPhase = cur; const ph = SDT.get('phase', cur) || {}; if (bud) ui.banner(`${ph.title || cur}: ${mmss(bud)}`, SDT.isPrep && SDT.isPrep() ? `${(SDT.HI && SDT.HI.steps[cur] || {}).time ? 'In a real interview: ' + SDT.HI.steps[cur].time + '.' : ''}` : `About ${daysOf(ui, bud)} days of the ${E.W(ui.L, ui.S).days || ui.L.days}. One day passes every ${Math.round(T.dayMs(ui) / 1000)} seconds.`, ''); paint(ui); }
    if (!bud) { paint(ui); return; }
    const d = dt * T.speed; st.ms += d; st.by[cur] = (st.by[cur] || 0) + d;
    const t = T.track(ui); if (t) nudge(ui, t);
    paint(ui);
    if (now - saveAt > 5000) { saveAt = now; ui.save(); }
  }, 250);
  document.addEventListener('keydown', e => { if ((e.key === 'p' || e.key === 'P') && !e.target.closest('input,textarea') && SDT.ui && T.state(SDT.ui) && document.body.dataset.screen === 'game') T.pause(SDT.ui, !SDT.ui.S.timer.paused); });
})();
