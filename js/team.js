/* Team bench (before launch) and the "Who stays after launch?" panel.
   Hidden in Interview focus: the team stays at its starting size and the
   staffing after launch is chosen automatically. */
(function () {
  const E = SDT.engine;
  const T = SDT.teamUI = {};
  let shownSize = null;
  const PRE = ['scope', 'invest', 'model', 'api', 'build'];
  T.enabled = () => SDT.config.focus !== 'coach';

  function people(n, opts) {
    opts = opts || {};
    const m = opts.mgr || 0, w = 46, h = 82, total = n + m;
    let s = `<svg class="people ${opts.tangled ? 'tangled' : ''}" viewBox="0 0 ${Math.max(1, total) * w} ${h}" style="width:${Math.max(1, total) * w}px" aria-hidden="true">`;
    for (let i = 0; i < m; i++) {
      const fresh = opts.freshMgr && i === m - 1;
      s += `<g class="person mgr ${fresh ? 'walkin' : ''}">${SDT.drawCharacter('manager', w / 2 + i * w, 50, opts.tangled ? 'sweat' : 'happy')}</g>`;
    }
    for (let i = 0; i < n; i++) {
      const fresh = opts.freshFrom != null && i >= opts.freshFrom;
      const gone = opts.goneFrom != null && i >= opts.goneFrom;
      const x = w / 2 + (i + m) * w;
      const lost = opts.tangled && i % 3 === 1;
      s += `<g class="person ${fresh ? 'walkin' : ''} ${gone ? 'away' : ''} ${opts.typing && !fresh ? 'typing' : ''} ${lost ? 'lost' : ''}" style="--d:${fresh ? (i - (opts.freshFrom || 0)) * 0.08 : (i * 0.13) % 0.9}s">${SDT.drawCharacter('eng' + (i % 4), x, 50, gone ? 'idle' : (lost ? 'sweat' : (opts.mood || 'idle')))}${lost ? `<g class="huh"><circle cx="${x + 14}" cy="8" r="9" fill="#fff" stroke="#90a4ae"/><text x="${x + 14}" y="12" text-anchor="middle" font-size="12" font-weight="800" fill="#e65100">?</text></g>` : ''}</g>`;
    }
    return s + '</svg>';
  }
  T.people = people;
  T.tryTeam = (ui, kind) => tryTeam(ui, () => act(ui, kind));

  /* Try a team change without keeping it: launch, salary per day, efficiency. */
  function tryTeam(ui, fn) {
    const L = ui.L, S = ui.S, t = E.team(L, S), keep = JSON.stringify(t);
    fn(t);
    const out = { launch: E.plan(L, S).launch, daily: E.dailySalary(L, S), eff: E.efficiency(L, S), cash: E.cashLeft(L, S) };
    Object.assign(t, JSON.parse(keep));
    return out;
  }
  /* Engineers start on day 1. A manager starts on the day you pick. */
  function act(ui, kind) {
    const L = ui.L, S = ui.S, t = E.team(L, S);
    const mday = t.mgrDay || 0;
    if (kind === 'hire') t.size++;
    if (kind === 'fire') t.size--;
    if (kind === 'mhire') { t.mgr++; if (mday > 0) t.joins.push({ role: 'mgr', day: mday }); }
    if (kind === 'mfire') { const i = t.joins.map(j => j.role).lastIndexOf('mgr'); if (i >= 0) t.joins.splice(i, 1); t.mgr--; }
    if (kind && kind.startsWith('mday:')) {
      t.mgrDay = +kind.slice(5);
      t.joins = t.joins.filter(j => j.role !== 'mgr');
      if (t.mgrDay > 0) for (let i = 0; i < t.mgr; i++) t.joins.push({ role: 'mgr', day: t.mgrDay });
    }
    if (t.keep != null && t.keep > t.size) t.keep = t.size;
  }
  T.act = act;

  /* The bench is no longer shown during design: the team is picked in Staff. */
  T.render = function () {
    const el = document.getElementById('bench');
    if (el) { el.innerHTML = ''; el.hidden = true; }
  };

  /* Team picker for the Staff phase. */
  T.panel = function (ui) {
    const L = ui.L, S = ui.S, t = E.team(L, S), tm = L.team;
    const fresh = shownSize != null && t.size > shownSize.n ? shownSize.n : null;
    const freshMgr = shownSize != null && t.mgr > shownSize.m;
    shownSize = { n: t.size, m: t.mgr };
    const now = E.plan(L, S).launch, effNow = E.efficiency(L, S), dailyNow = E.dailySalary(L, S);
    const opt = (kind, ok) => ok ? tryTeam(ui, () => act(ui, kind)) : null;
    const o = {
      hire: opt('hire', t.size < tm.max), fire: opt('fire', t.size > 1),
      mhire: opt('mhire', tm.mgrSalary && t.mgr < (tm.mgrMax || 2)), mfire: opt('mfire', t.mgr > 0)
    };
    const dd = to => { const d = Math.ceil(to) - Math.ceil(now); return (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d) + 'd'; };
    const pct = x => Math.round(x * 100) + '%';
    const sub = r => r ? `${dd(r.launch)} · ${r.daily >= dailyNow ? '+' : '−'}${SDT.money(Math.abs(r.daily - dailyNow))}/day · ${pct(r.eff)}` : '';
    const shape = E.teamShape(L, S);
    const effMsg = shape.tangled ? `Too many engineers for nobody managing. Meetings, merge fights and "who owns this?" eat ${100 - Math.round(effNow * 100)}% of their time.`
      : shape.idleMgr ? 'A team this small runs itself. The manager mostly adds salary.'
      : t.mgr && effNow < 0.85 ? 'More engineers than one manager can keep in sync.'
      : effNow >= 0.9 ? 'Running smoothly.' : 'A little coordination overhead. Normal.';
    const btn = (kind, label, r, title) => `<button type="button" class="btn hirebtn ${kind === 'hire' || kind === 'mhire' ? 'primary' : ''} ${kind[0] === 'm' ? 'mgrbtn' : ''}" data-team="${kind}" data-ghost="${r ? r.launch : ''}" ${r ? '' : 'disabled'} title="${SDT.esc(title)}"><span>${label}</span><small>${r ? sub(r) : (kind === 'hire' ? 'team is full' : '')}</small></button>`;
    const days = [0, 10, 20, 30];
    const mdays = t.mgr ? `<div class="mdays"><span class="bk">Manager starts</span>${days.map(d => {
      const r = tryTeam(ui, () => act(ui, 'mday:' + d));
      return `<button type="button" class="chipbtn ${(t.mgrDay || 0) === d ? 'on' : ''}" data-team="mday:${d}"><b>${d ? 'Day ' + d : 'Day 1'}</b><small>${dd(r.launch)} · ${SDT.money(r.cash - E.cashLeft(L, S))}</small></button>`;
    }).join('')}<p class="fine">Starting later saves salary, but the team runs tangled until then, and a late manager needs longer to get up to speed.</p></div>` : '';
    return `<section class="panel teampick"><div class="bench-in">
      <div class="bench-l"><b>Team</b><span>${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ` · ${t.mgr} manager${t.mgr > 1 ? 's' : ''}` : ''} · ${SDT.money(dailyNow)}/day</span>
        <div class="effm ${effNow < 0.8 ? 'bad' : effNow < 0.9 ? 'meh' : 'ok'}" title="How much of the team's time goes into building, not coordinating"><span class="k">Team efficiency</span><b>${pct(effNow)}</b><span class="effbar"><i style="width:${pct(effNow)}"></i></span></div>
        <p class="effmsg">${SDT.esc(effMsg)}</p></div>
      <div class="bench-people">${people(t.size, { mgr: t.mgr, freshFrom: fresh, freshMgr, tangled: shape.tangled, typing: true, mood: E.morale(L, S).value < 0.95 ? 'sweat' : 'idle' })}</div>
      <div class="bench-btns">
        <div class="bgroup"><span class="bk">Engineers <small>${SDT.money(tm.salary)}/day · build features</small></span>
          ${btn('hire', '+ Engineer', o.hire, 'Key: +')}${btn('fire', '− Engineer', o.fire, 'Key: -')}</div>
        ${tm.mgrSalary ? `<div class="bgroup"><span class="bk">Manager <small>${SDT.money(tm.mgrSalary)}/day · builds nothing, keeps ${tm.selfOrg}+ engineers in sync</small></span>
          ${btn('mhire', '+ Manager', o.mhire, 'Key: M')}${btn('mfire', '− Manager', o.mfire, '')}</div>` : ''}
        ${mdays}
      </div></div></section>`;
  };

  /* "Who stays after launch?" panel for the launch phase. */
  T.stayPanel = function (ui) {
    const L = ui.L, S = ui.S, t = E.team(L, S);
    const k = E.keep(L, S);
    const st = E.staffing(L, S, k);
    const daysLive = Math.max(0, L.season - Math.ceil(E.days(L, S).total));
    const scale = Math.max(st.cap, st.up) * 1.08 || 1;
    const covered = Math.min(st.up, st.cap), over = Math.max(0, st.up - st.cap), slack = Math.max(0, st.cap - st.up);
    const idleW = st.idlePeople * 5, goodSlack = Math.max(0, slack - idleW);
    const msg = st.status === 'under'
      ? `Understaffed: ${st.up} days of upkeep a week, only ${st.cap} days of people. Outages last ${Math.round(st.ratio * 10) / 10}x longer and fixes slip.`
      : st.status === 'over'
        ? `${st.idlePeople} ${st.idlePeople === 1 ? 'person has' : 'people have'} nothing to do: ${SDT.money(st.idlePeople * L.team.salary * 7)} of salary wasted each week.`
        : `Covered, with spare time to react fast when something breaks.`;
    return `<section class="panel stay ${st.status}"><h2>Who stays after launch? <small>the rest move to other projects</small></h2>
      <div class="stay-people">${people(t.size, { goneFrom: k })}</div>
      <div class="stay-ctl"><button type="button" class="btn small" data-keep="-1" ${k <= 1 ? 'disabled' : ''} aria-label="One fewer">−</button>
        <b class="keepn">${k} of ${t.size} stay</b>
        <button type="button" class="btn small" data-keep="1" ${k >= t.size ? 'disabled' : ''} aria-label="One more">+</button></div>
      <div class="wbar" aria-label="Weekly time">
        <i class="w-up" style="width:${covered / scale * 100}%"></i>${over ? `<i class="w-over" style="width:${over / scale * 100}%"></i>` : ''}${goodSlack ? `<i class="w-slack" style="width:${goodSlack / scale * 100}%"></i>` : ''}${idleW ? `<i class="w-idle" style="width:${idleW / scale * 100}%"></i>` : ''}
      </div>
      <div class="wlegend"><span><i class="sw up"></i>Upkeep ${st.up}d</span>${over ? `<span><i class="sw over"></i>Not covered ${Math.round(over * 10) / 10}d</span>` : ''}${goodSlack ? `<span><i class="sw slack"></i>Spare ${Math.round(goodSlack * 10) / 10}d</span>` : ''}${idleW ? `<span><i class="sw idle"></i>Idle ${idleW}d</span>` : ''}<span class="per">per week</span></div>
      <p class="stay-msg">${SDT.esc(msg)}</p>
      <p class="fine">Salary after launch: ${k} × ${SDT.money(L.team.salary)} × ${daysLive} days = <b>${SDT.money(k * L.team.salary * daysLive)}</b></p>
    </section>`;
  };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-team]');
    if (!b || b.disabled || document.body.dataset.screen !== 'game') return;
    const ui = SDT.ui, L = ui.L;
    const r = b.getBoundingClientRect();
    const k = b.dataset.team;
    act(ui, k);
    if (k === 'hire') { SDT.sound.play('hop'); ui.say(SDT.pick(['Welcome aboard!', 'More hands, sooner launch.', 'Another laptop on the bench.']), 'happy'); }
    else if (k === 'mhire') { SDT.sound.play('hop'); ui.say(E.teamShape(L, ui.S).idleMgr ? 'A manager for five people? Pricey.' : 'Finally, someone to run standup!', E.teamShape(L, ui.S).idleMgr ? 'sweat' : 'happy'); }
    else if (k.startsWith('mday:')) SDT.sound.play('click');
    else SDT.sound.play('crumple');
    ui.refresh(r);
    ui.render(true);
    ui.ghost(null);
  });
  const ghost = e => { const b = e.target.closest && e.target.closest('[data-ghost]'); SDT.ui.ghost(b && b.dataset.ghost !== '' ? +b.dataset.ghost : null); };
  document.addEventListener('mouseover', ghost);
  document.addEventListener('focusin', ghost);
  document.addEventListener('keydown', e => {
    if (document.body.dataset.screen !== 'game' || !T.enabled() || document.querySelector('.modal-back') || e.target.matches('input,select,textarea')) return;
    if (!document.querySelector('.teampick')) return;
    const el = document;
    if (e.key === '+' || e.key === '=') { const b = el.querySelector('[data-team="hire"]'); if (b) b.click(); }
    if (e.key === '-' || e.key === '_') { const b = el.querySelector('[data-team="fire"]'); if (b) b.click(); }
    if (e.key === 'm' || e.key === 'M') { const b = el.querySelector('[data-team="mhire"]'); if (b) b.click(); }
  });
})();
