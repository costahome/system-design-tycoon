/* The roadmap: every step of the design, what it has cost, its state, and the
   choices made there, lighting up as the game goes on.
   - SDT.roadmap.open(ui): the board of steps (R1) on wide screens, the ladder (R3)
     on phones. Opens from the Roadmap button in the HUD, any time.
   - SDT.roadmap.moment(ui, fromIdx): the road to launch (R2), a short celebration
     after a step is finished. It never blocks: clicks pass through, any tap ends it. */
(function () {
  const E = SDT.engine, esc = SDT.esc, $ = s => document.querySelector(s);
  const ICON = { scope: '📋', invest: '🛡️', model: '🧱', api: '🔌', build: '🏙️', staff: '👥', launch: '🚀' };
  const HI = { scope: 'Requirements', invest: 'Requirements', model: 'Core entities', api: 'API', build: 'High-level design · Deep dives', staff: 'After the design', launch: 'After the design' };
  const NAME = { scope: 'Functional requirements', invest: 'Non-functional requirements', model: 'Core entities', api: 'API', build: 'High-level design and deep dives', staff: 'Staff', launch: 'Launch day' };
  const LAB = { done: 'Complete', now: 'In progress', next: 'Up next', later: 'Upcoming' };
  const r1 = x => Math.round(x * 10) / 10;
  const m = x => SDT.money(Math.round(x || 0));

  /* Everything the views show, read from the live game. */
  function data(ui) {
    const L = E.W(ui.L, ui.S), S = ui.S, ids = ui.phases().filter(id => id !== 'report' && ICON[id]);
    const v = L.validate || {}, one = v.one || {}, d = E.days(L, S), plan = E.plan(L, S), fs = id => (L.features.find(f => f.id === id) || {});
    const asked = ph => (S.scope.asked || []).filter(q => (L.questions.find(x => x.id === q) || {}).phase === ph);
    const wasted = qs => qs.filter(q => { const x = E.questions(L, S).find(y => y.id === q); return x && !E.qUseful(x); }).length;
    const at = ui.phases()[S.phase];
    const steps = ids.map((id, i) => {
      const idx = ui.phases().indexOf(id);
      const state = idx < S.phase || at === 'report' ? 'done' : idx === S.phase ? 'now' : idx === S.phase + 1 ? 'next' : 'later';
      const st = { id, n: i + 1, icon: ICON[id], hi: HI[id], title: NAME[id], state, days: null, cash: null, sub: '', checks: '', choices: [], progress: null };
      const begun = state === 'done' || state === 'now';
      if (id === 'scope') {
        const pl = S.scope.placed || {}, on = L.features.filter(f => pl[f.id] === 'road'), below = L.features.filter(f => pl[f.id] === 'below' || pl[f.id] === 'later'), bin = L.features.filter(f => pl[f.id] === 'bin');
        const q = asked('scope');
        if (begun) { st.days = r1(q.length * (L.questionDays || 0.5)); st.cash = 0; }
        st.sub = on.length ? `${on.length} above the line · ${below.length} below · ${bin.length} binned` : 'nothing above the line yet';
        st.checks = q.length ? `${q.length} clarifying question${q.length === 1 ? '' : 's'}${wasted(q) ? ` (${wasted(q)} wasted)` : ''}` : '';
        st.choices = on.map(f => [f.title, 'on']).concat(below.slice(0, 2).map(f => [f.title, 'below']), bin.slice(0, 2).map(f => [f.title, 'bin']));
        st.progress = [on.length, L.features.filter(f => f.kind === 'core').length];
      }
      if (id === 'invest') {
        const cells = Object.entries(S.invest.cells || {}).filter(([, t]) => t > 0), q = asked('invest');
        if (begun) { st.days = r1(q.length * (L.questionDays || 0.5)); st.cash = E.pointSpend(L, S); }
        st.sub = cells.length ? `${E.pointsUsed(L, S)} chips on ${cells.length} promise${cells.length === 1 ? '' : 's'}` : (begun ? 'no promises yet' : '');
        st.checks = q.length ? `${q.length} clarifying question${q.length === 1 ? '' : 's'}${wasted(q) ? ` (${wasted(q)} wasted)` : ''}` : '';
        st.choices = cells.map(([cell, t]) => { const [f, qid] = cell.split('|'), qu = (L.qualities || []).find(x => x.id === qid) || {}; return [`${fs(f).title || f}: ${(qu.tiers || [])[t - 1] || qu.name}`, 'on']; });
      }
      if (id === 'model') {
        const ents = (S.model.ents || []), must = Object.keys(S.model.must || {}), sc = ents.length ? E.storyCheck(L, S) : null;
        const ver = must.filter(k => sc && (S.model.verified || {})[k] === JSON.stringify(S.model.ents));
        if (begun) { st.days = r1(d.entities + E.oneRuns(S) * (one.days || 0) + E.audits(S) * ((v.audit || {}).days || 0) + E.validationRuns(S) * 0); st.cash = E.oneRuns(S) * (one.cost || 0) + E.audits(S) * ((v.audit || {}).cost || 0); }
        st.sub = ents.length ? ents.map(e => E.entDef(L, e.id).name).join(' · ') : (begun ? 'no entities yet' : `about ${E.neededEnts(L, S).length} entities`);
        const runs = E.oneRuns(S) + E.audits(S), fails = (S.model.failRuns || 0) + (S.model.failItems || 0), pr = E.proof(L, S).saved;
        st.checks = [must.length ? `${ver.length} of ${must.length} must-ship stories verified` : '', runs ? `${runs} run${runs === 1 ? '' : 's'}${fails ? `, ${fails} failed` : ''}` : '', pr ? `proven −${pr}d` : ''].filter(Boolean).join(' · ');
        st.choices = ents.flatMap(e => { const def = E.entDef(L, e.id), out = []; Object.keys(e.flags || {}).filter(k => e.flags[k]).forEach(k => out.push([`${def.name}: ${k.replace(/([A-Z])/g, ' $1').toLowerCase()}`, 'on'])); return out; });
        if (sc) st.progress = [sc.stories.filter(r => r.ok).length, sc.stories.length];
      }
      if (id === 'api') {
        const eps = S.api.eps || [], ac = eps.length ? E.apiCheck(L, S) : null, ops = (L.api.ops || []).filter(o => E.buildable(L, S).includes(o.fid));
        const met = ac ? ops.filter(o => ac.served[o.id] != null).length : 0, rt = S.api.rtrace || {};
        if (begun) { st.days = r1(d.api + E.apiOneRuns(S) * (one.days || 0)); st.cash = E.apiOneRuns(S) * (one.cost || 0) + (S.api.runs || 0) * (v.cost || 0); }
        st.sub = eps.length ? `${met} of ${ops.length} calls answered · ${eps.length} endpoint${eps.length === 1 ? '' : 's'}${S.api.picked ? ' · ' + (E.apiStyle(S) === 'rpc' ? 'RPC' : 'REST') : ''}` : (begun ? 'no endpoints yet' : `${ops.length} calls to answer`);
        const ran = Object.keys(rt), risky = ran.filter(f => rt[f].ok && !rt[f].clean).length, broke = ran.filter(f => !rt[f].ok).length;
        st.checks = ran.length ? `${ran.length} requirement${ran.length === 1 ? '' : 's'} run${broke ? ` · ${broke} broke` : ''}${risky ? ` · ${risky} with risks` : ''}` : '';
        st.choices = eps.map((ep, i) => { const bad = ran.some(f => (rt[f].steps || []).some(x => x.calls.some(c => c.i === i && c.risk))); const used = ac && Object.values(ac.served).includes(i); return [E.epLine(L, ep), !used ? 'open' : bad ? 'warn' : 'on']; });
        st.progress = [met, ops.length];
      }
      if (id === 'build') {
        const items = S.build.items || [], f = !items.length ? E.forecast(L, S) : null;
        if (begun) { st.days = r1(d.build); st.cash = items.reduce((t, b) => t + (SDT.componentStats(b.kind).cost || 0), 0); }
        st.sub = items.length ? `${items.length} component${items.length === 1 ? '' : 's'}` : (f ? `forecast: about ${f.items.length} components · ${m(f.cost)}` : '');
        const kinds = {}; items.forEach(b => { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
        st.choices = Object.entries(kinds).map(([k, n]) => [`${SDT.skinName ? SDT.skinName(k, 'short') : k}${n > 1 ? ' ×' + n : ''}`, 'on']);
        const dv = E.dives ? E.dives(S) : 0, scaled = items.filter(b => b.cfg && Object.values(b.cfg).some(Boolean)).length;
        if (dv || scaled) { st.checks = `${dv} deep dive${dv === 1 ? '' : 's'}${scaled ? ` · ${scaled} building${scaled === 1 ? '' : 's'} scaled` : ''}`; }
      }
      if (id === 'staff') {
        const t = E.team(L, S);
        st.sub = `team of ${t.size}${t.mgr ? ` + ${t.mgr} manager` : ''}`;
        if (begun) { st.days = 0; st.cash = Math.max(0, t.size - L.team.start) * (L.team.hireFee || 0); }
      }
      if (id === 'launch') {
        st.sub = `${(L.incidents || []).length} launch-day events`;
        if (state === 'done' && S.launch && S.launch.results) { const r = E.season(L, S); st.sub = `profit ${m(r.profit)} · ${'★'.repeat(r.stars || 0) || 'no stars'}`; }
      }
      if (!begun) st.choices = [];
      return st;
    });
    const promises = E.pointSpend(L, S), checks = E.oneRuns(S) * (one.cost || 0) + E.audits(S) * ((v.audit || {}).cost || 0) + E.apiOneRuns(S) * (one.cost || 0) + E.validationRuns(S) * (v.cost || 0);
    const built = (S.build.items || []).reduce((t, b) => t + (SDT.componentStats(b.kind).cost || 0), 0), fc = !built ? (E.forecast(L, S) || {}).cost || 0 : 0;
    const payroll = E.teamCost(L, S), left = E.cashLeft(L, S) - (built ? 0 : fc);
    const planning = r1((d.questions || 0) + (d.entities || 0) + (d.api || 0) + (d.validation || 0) + (d.rework || 0));
    return { L, S, steps, lit: steps.filter(s => s.state === 'done').length, plan, deadline: L.days, planning, money: { total: L.cash, promises, checks, buildings: built || fc, forecast: !built, payroll, left } };
  }

  const CHIP = { on: ['#e8f5e9', '#1b5e20', '✓'], warn: ['#fff8e1', '#8d5a00', '!'], open: ['#eceff1', '#546e7a', '○'], below: ['#eceff1', '#546e7a', '↓'], bin: ['#fbe9e7', '#a33a1f', '✕'] };
  const chip = ([t, k]) => `<span class="rm-chip" style="background:${CHIP[k][0]};color:${CHIP[k][1]}">${CHIP[k][2]} ${esc(t)}</span>`;
  const inv = s => s.days != null ? `<div class="rm-inv"><b>${s.days}d</b><b>${m(s.cash)}</b></div>` : `<div class="rm-inv none">not started</div>`;

  const MAXC = 6, chipsOf = (s, all) => (all ? s.choices : s.choices.slice(0, MAXC)).map(chip).join('') + (!all && s.choices.length > MAXC ? `<span class="rm-more">+${s.choices.length - MAXC} more</span>` : '');
  function board(x, sel) {
    const W = Math.max(x.deadline, Math.ceil(x.plan.launch)) + 2, pct = dd => Math.min(100, dd / W * 100);
    const mo = x.money, parts = [['Promises', mo.promises, '#7e57c2'], ['Checks', mo.checks, '#00897b'], [mo.forecast ? 'Components (forecast)' : 'Components', mo.buildings, '#90caf9'], ['Payroll at launch', mo.payroll, '#ffb74d']];
    return `<div class="rm-steps">${x.steps.map(s => `<button type="button" class="rm-card s-${s.state} ${sel === s.id ? 'sel' : ''}" data-rmstep="${s.id}" aria-expanded="${sel === s.id}">
        <div class="rm-top"><span class="rm-ic">${s.icon}</span><span class="rm-st">${LAB[s.state]}</span></div>
        <small class="rm-hi">Step ${s.n} · ${esc(s.hi)}</small><b class="rm-t">${esc(s.title)}</b>${inv(s)}
        ${s.sub ? `<div class="rm-sub">${esc(s.sub)}</div>` : ''}${s.checks ? `<div class="rm-chk">${esc(s.checks)}</div>` : ''}
        ${s.progress && s.state !== 'later' ? `<div class="rm-bar"><i style="width:${s.progress[1] ? Math.round(s.progress[0] / s.progress[1] * 100) : 0}%"></i></div>` : ''}
        <div class="rm-chips">${chipsOf(s)}</div></button>`).join('')}</div>
      ${sel ? detail(x, sel) : '<p class="fine rm-tip">Tap a step to see everything you chose there.</p>'}
      <h4 class="rm-h">Timeline · days</h4>
      <div class="rm-tl"><div class="rm-seg plan" style="width:${pct(x.planning)}%">planning ${x.planning}d</div><div class="rm-seg build" style="left:${pct(x.planning)}%;width:${Math.max(0, pct(x.plan.launch) - pct(x.planning))}%">build${x.plan.estimate ? ' (forecast)' : ''}</div>
        <span class="rm-mark launch" style="left:${pct(x.plan.launch)}%"><i></i>🚀 launch day ${Math.ceil(x.plan.launch)}</span><span class="rm-mark dl" style="left:${pct(x.deadline)}%"><i></i>deadline day ${x.deadline}</span></div>
      <h4 class="rm-h">Budget · ${m(mo.total)}</h4>
      <div class="rm-money">${parts.filter(p => p[1] > 0).map(([n, v, c]) => `<div style="flex:${Math.max(v, mo.total * 0.06)};background:${c}" title="${n} ${m(v)}">${n} ${m(v)}</div>`).join('')}<div class="left ${mo.left < 0 ? 'neg' : ''}" style="flex:${Math.max(Math.abs(mo.left), mo.total * 0.08)}">${mo.left < 0 ? 'short' : 'left at launch'} ${m(Math.abs(mo.left))}</div></div>`;
  }
  function ladder(x, sel) {
    const isOpen = s => sel ? s.id === sel : s.state === 'now';
    return `<div class="rm-segs">${x.steps.map(s => `<i class="s-${s.state}"></i>`).join('')}</div>
      <div class="rm-sum"><span>🚀 launch <b>day ${Math.ceil(x.plan.launch)}</b> · deadline ${x.deadline}</span><span>${x.money.left < 0 ? 'short' : 'left'} <b>${m(Math.abs(x.money.left))}</b></span></div>
      <div class="rm-ladder">${x.steps.map(s => isOpen(s) ? `<button type="button" class="rm-row open s-${s.state}" data-rmstep="${s.id}" aria-expanded="true"><div class="rm-rh"><span>${s.icon}</span><b>${esc(s.title)}</b><em>${LAB[s.state]}</em></div>${s.sub ? `<div class="rm-sub">${esc(s.sub)}</div>` : ''}${s.checks ? `<div class="rm-chk">${esc(s.checks)}</div>` : ''}<div class="rm-chips">${s.choices.map(chip).join('') || (s.state === 'done' || s.state === 'now' ? '<span class="fine">Nothing chosen here yet.</span>' : '<span class="fine">Not started yet.</span>')}</div>${s.progress ? `<div class="rm-bar"><i style="width:${s.progress[1] ? Math.round(s.progress[0] / s.progress[1] * 100) : 0}%"></i></div>` : ''}${inv(s)}</button>`
        : `<button type="button" class="rm-row s-${s.state}" data-rmstep="${s.id}"><span class="rm-ic">${s.icon}</span><div><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></div><em>${s.state === 'done' ? '✓' : LAB[s.state]}${s.days != null ? `<br><b>${s.days}d · ${m(s.cash)}</b>` : ''}</em></button>`).join('')}</div>
      <div class="rm-days"><b>Days</b><div><i class="plan" style="flex:${x.planning || 0.1}"></i><i class="build" style="flex:${Math.max(0.1, x.plan.launch - x.planning)}"></i><i class="slack" style="flex:${Math.max(0, x.deadline - x.plan.launch)}"></i></div><small><span>planning ${x.planning}d</span><span>build ~${r1(Math.max(0, x.plan.launch - x.planning))}d</span><span>${x.deadline >= x.plan.launch ? `slack ${r1(x.deadline - x.plan.launch)}d` : `late ${r1(x.plan.launch - x.deadline)}d`}</span></small></div>`;
  }
  /* One step opened: every choice made there. */
  function detail(x, id) {
    const s = x.steps.find(y => y.id === id);
    if (!s) return '';
    return `<div class="rm-detail s-${s.state}"><div class="rm-dh"><b>${s.icon} ${esc(s.title)}</b><small>${LAB[s.state]}</small>${inv(s)}<button type="button" class="lnk" data-rmback="1">Hide details</button></div>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}${s.checks ? `<p class="rm-chk">${esc(s.checks)}</p>` : ''}<div class="rm-chips">${chipsOf(s, true) || '<span class="fine">Nothing chosen here yet.</span>'}</div></div>`;
  }
  let openStep = null;
  function render(ui) {
    const el = $('#roadmap'); if (!el) return;
    const x = data(ui), phone = innerWidth < 700;
    el.innerHTML = `<div class="rm-panel ${phone ? 'phone' : ''}" role="dialog" aria-label="Roadmap">
      <div class="rm-head"><span class="rm-logo">🗺️</span><div><b>${esc(ui.L.name)} · design roadmap</b><small>${x.lit} of ${x.steps.length} steps lit · planning ${x.planning}d so far</small></div><button type="button" class="btn small" data-rmclose="1">✕ Close</button></div>
      ${phone ? ladder(x, openStep) : board(x, openStep)}
      <p class="fine rm-legend">Chips are your choices: ✓ done · ! a known risk · ○ still open · ↓ below the line · ✕ binned.</p></div>`;
  }
  function open(ui) {
    let el = $('#roadmap');
    if (!el) { el = document.createElement('div'); el.id = 'roadmap'; document.body.appendChild(el); }
    openStep = null; render(ui); el.classList.add('on'); SDT.sound.play('pop');
  }
  function close() { const el = $('#roadmap'); if (el) el.classList.remove('on'); }
  document.addEventListener('click', e => {
    const el = $('#roadmap'); if (!el || !el.classList.contains('on')) return;
    if (e.target === el || e.target.closest('[data-rmclose]')) { close(); return; }
    const st = e.target.closest('[data-rmstep]'); if (st) { const sc = el.scrollTop; openStep = openStep === st.dataset.rmstep ? null : st.dataset.rmstep; render(SDT.ui); el.scrollTop = sc; const d = el.querySelector('.rm-detail'); if (d && innerWidth >= 700) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    if (e.target.closest('[data-rmback]')) { const sc = el.scrollTop; openStep = null; render(SDT.ui); el.scrollTop = sc; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#roadmap.on')) { e.stopPropagation(); close(); } }, true);

  /* R2: the road to launch, played for a moment after a step is done. */
  function moment(ui, from) {
    if (SDT.config.roadMoment === 'off' || SDT.config.focus === 'coach' || ui.testing && !ui.devIntro && SDT.config.roadMoment !== 'on') return;
    const x = data(ui), n = x.steps.length, done = x.steps.findIndex(s => s.id === from);
    if (done < 0) return;
    const old = $('#roadmoment'); if (old) old.remove();
    /* Quiet on purpose (Dec 2: the big road map between steps distracted): one line and a thin bar under the step tabs, gone in under 2 seconds. */
    const el = document.createElement('div'); el.id = 'roadmoment'; el.setAttribute('role', 'status');
    const st = $('#strip'), top = st ? Math.max(8, Math.round(st.getBoundingClientRect().bottom) + 6) : 8;
    el.style.top = top + 'px';
    el.innerHTML = `<div class="rmo-card"><span class="rmo-t">✓ ${esc(x.steps[done].title)} done</span><span class="rmo-bar" aria-hidden="true">${x.steps.map((s, i) => `<i class="${i < done ? 'lit' : i === done ? 'just' : ''}"></i>`).join('')}</span><span class="rmo-foot">Next: <b>${esc((x.steps[done + 1] || {}).title || 'launch')}</b> · <button type="button" class="lnk" data-rmopen="1">Roadmap</button></span></div>`;
    document.body.appendChild(el);
    const end = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); document.removeEventListener('pointerdown', tap, true); };
    const tap = ev => { if (ev.target.closest && ev.target.closest('[data-rmopen]')) { end(); open(ui); ev.preventDefault(); return; } end(); };
    setTimeout(() => document.addEventListener('pointerdown', tap, true), 50);
    setTimeout(end, 1800);
  }
  SDT.roadmap = { data, open, close, moment };
})();
