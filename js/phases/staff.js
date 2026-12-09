/* Staff: after the design is done, pick who builds it. You now know the work,
   the buildings and the cash left, so the team is a balance against the
   design: more people launch sooner and cost more; past a handful of
   engineers you need a manager; crunch and cash trouble hurt morale. */
(function () {
  const E = SDT.engine;
  function outlook(ui) {
    const L = E.W(ui.L, ui.S), S = ui.S;
    const p = E.plan(L, S), cash = E.cashLeft(L, S), mo = E.morale(L, S);
    const credit = L.creditLine || 0;
    const P = JSON.parse(JSON.stringify(S)); P.launch = null;
    if (P.team.keep == null) P.team.keep = E.bestKeep(L, P);
    const se = E.season(L, P);
    const late = Math.ceil(p.launch) - L.days;
    const moPct = Math.round(mo.value * 100);
    const box = (cls, k, v, sub) => `<div class="fc-box ${cls}"><span class="k">${k}</span><b>${v}</b><span class="fine">${sub}</span></div>`;
    return `<section class="panel fcast staffout"><h2>Can you afford the plan? <small>updates with every hire</small></h2>
      <div class="fc-grid">
        ${box(late > 0 ? 'warn' : 'ok', 'Launch', 'Day ' + Math.ceil(p.launch), late > 0 ? `${late} day${late === 1 ? '' : 's'} late: ${SDT.money(L.latePenalty || 0)} penalty, and crunch` : `${-late} day${late === -1 ? '' : 's'} before the deadline`)}
        ${box(cash < 0 ? (-cash > credit ? 'warn' : 'meh') : 'ok', 'Cash at launch', SDT.money(cash), cash < 0 ? (-cash > credit ? `More than the ${SDT.money(credit)} credit line: bankrupt` : `Bridge loan, ${Math.round((L.loanFee || 0) * 100)}% fee, and payroll worries`) : 'No loan needed')}
        ${box(mo.value < 0.95 ? 'warn' : 'ok', 'Morale', moPct + '%', mo.reasons.length ? SDT.esc(mo.reasons.join('. ')) : 'Steady: no crunch, payroll is safe')}
        ${box('big', 'Projected profit', SDT.money(se.profit), (se.bankrupt ? 'Bankrupt' : (se.stars ? '★'.repeat(se.stars) : 'no stars')) + ' · if the right number stay after launch')}
      </div>
      ${mo.value < 1 ? `<p class="fine">Low morale slows everyone by ${100 - moPct}%. Missing the deadline and running out of cash both wear the team down, so sometimes you have to pick which one to live with.</p>` : ''}
    </section>`;
  }
  /* Game focus: the forecast is a live card pinned beside the hiring buttons (on
     phones it rides in the room strip), and each number flashes when a hire moves it. */
  let prevF = null;
  function liveCard(ui) {
    const L = E.W(ui.L, ui.S), S = ui.S, p = E.plan(L, S), cash = E.cashLeft(L, S), mo = E.morale(L, S), credit = L.creditLine || 0;
    const P = JSON.parse(JSON.stringify(S)); P.launch = null; if (P.team.keep == null) P.team.keep = E.bestKeep(L, P);
    const se = E.season(L, P), late = Math.ceil(p.launch) - L.days;
    const cells = [
      ['launch', 'Launch', 'Day ' + Math.ceil(p.launch), late > 0 ? `${late}d late` : `${-late}d early`, late > 0 ? 'warn' : 'ok'],
      ['cash', 'Cash at launch', SDT.money(cash), cash < 0 ? (-cash > credit ? 'bankrupt' : 'needs a loan') : 'no loan', cash < 0 ? 'warn' : 'ok'],
      ['morale', 'Morale', Math.round(mo.value * 100) + '%', mo.value < 0.95 ? 'strained' : 'steady', mo.value < 0.95 ? 'warn' : 'ok'],
      ['profit', 'Profit', SDT.money(se.profit), se.bankrupt ? 'bankrupt' : (se.stars ? '★'.repeat(se.stars) : 'no stars'), se.profit < 0 ? 'warn' : 'ok']
    ];
    const was = prevF || {}, next = {};
    const html = cells.map(([k, label, v, sub, cls]) => { next[k] = v; return `<div class="sf ${cls} ${prevF && was[k] !== v ? 'chg' : ''}"><span>${label}</span><b>${SDT.esc(v)}</b><small>${SDT.esc(sub)}</small></div>`; }).join('');
    prevF = next;
    return `<div class="xchg staffcard" aria-live="polite"><div class="xgoal">${SDT.icon('users', 13)} Every hire moves these numbers</div><div class="sfrow">${html}</div></div>`;
  }
  function dockStaff(ui, html) {
    const sc = document.querySelector('#scene.phone'); if (!sc) return false;
    const old = sc.querySelector('.xchg'); if (old) old.remove();
    sc.insertAdjacentHTML('beforeend', html); return true;
  }
  SDT.staffUI = { liveCard, outlook };
  SDT.define('phase', 'staff', {
    title: 'Staff', short: 'Staff',
    brief(ui) {
      const L = ui.L, W = E.W(L, ui.S), late = E.plan(L, ui.S).late;
      if (late > 0 && E.team(L, ui.S).size === L.team.start && !E.team(L, ui.S).mgr) {
        const cu = E.catchUp(L, ui.S);
        return { who: 'ceo', mood: 'sweat', text: cu && cu.reaches ? `We're ${late} days late. About ${cu.size} engineers${cu.mgr ? ' and a manager' : ''} wins that back.` : `We're ${late} days late. Even the fastest team lands about day ${Math.ceil(cu ? cu.best : 0)}.` };
      }
      return { who: 'ceo', mood: late > 0 ? 'sweat' : 'idle', text: `Who builds it? Each engineer is ${SDT.money(L.team.salary)}/day. Past ${L.team.selfOrg}, someone runs standup.` };
    },
    present(ui) {
      const L = E.W(ui.L, ui.S), S = ui.S, t = E.team(L, S), p = E.plan(L, S), cash = E.cashLeft(L, S), eff = E.efficiency(L, S), late = Math.ceil(p.launch) - L.days;
      const P = JSON.parse(JSON.stringify(S)); P.launch = null; if (P.team.keep == null) P.team.keep = E.bestKeep(L, P);
      const se = E.season(L, P);
      return {
        kicker: 'Team plan', title: `${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ` and ${t.mgr} manager${t.mgr > 1 ? 's' : ''}` : ''}`,
        body: `<div class="pr-facts"><span>Launch day ${Math.ceil(p.launch)} (${late > 0 ? late + ' late' : -late + ' early'})</span><span>${SDT.money(cash)} at launch</span><span>${Math.round(eff * 100)}% efficient</span><span>${SDT.money(se.profit)} projected</span></div>`,
        reactions: [
          { who: 'ceo', mood: cash < 0 ? 'sweat' : late > 0 ? 'sweat' : 'happy', text: cash < 0 ? `We land ${SDT.money(-cash)} short. That's a loan.` : late > 0 ? `${late} days late, but we can pay for it.` : `On time with ${SDT.money(cash)} left. I can sleep.` },
          { who: t.mgr ? 'manager' : 'eng0', mood: eff < 0.8 ? 'sweat' : 'happy', text: eff < 0.8 ? `${Math.round((1 - eff) * 100)}% of our week goes to meetings and merge fights.` : t.mgr ? 'Standups at nine. Everyone knows what they own.' : 'Small team, no meetings. We just build.', agree: 'Laptops open. Let us go live.' }
        ]
      };
    },
    render(root, ui) {
      const W = E.W(ui.L, ui.S), story = SDT.scenes && SDT.scenes.on();
      const card = story ? liveCard(ui) : '';
      const docked = story && SDT.layout && SDT.layout.phone();
      root.innerHTML = story ? `${docked ? '' : card}${SDT.teamUI.panel(ui)}<details class="panel staffmore"><summary>The full forecast</summary>${outlook(ui)}</details>`
        : `<section class="panel intro"><h2>Staff the build <small>your design is done; now pick who builds it</small></h2>
        <p>Until now the plan assumed ${ui.L.team.start} engineers. You have ${SDT.money(W.cash)} and ${W.days} days. More engineers launch sooner and cost salary every day. Past ${ui.L.team.selfOrg} engineers, coordination eats their time unless a manager keeps them in sync.</p></section>
        ${outlook(ui)}
        ${SDT.teamUI.panel(ui)}`;
      if (docked) { dockStaff(ui, card); requestAnimationFrame(() => dockStaff(ui, card)); }
      if (story) return;
      const t = E.team(ui.L, ui.S), late = E.plan(ui.L, ui.S).late;
      if (late > 0 && t.size === ui.L.team.start && !t.mgr) {
        const cu = E.catchUp(ui.L, ui.S);
        ui.say(cu && cu.reaches ? `Here's where we win back those ${late} days. About ${cu.size} engineers${cu.mgr ? ' and a manager' : ''} gets us there. Watch the launch bar as you hire.` : `We're ${late} days late. Hiring helps, but even the fastest team lands about day ${Math.ceil(cu ? cu.best : 0)}. Hire where it pays.`, cu && cu.reaches ? 'happy' : 'sweat');
      }
    },
    validate() { return null; },
    leave() { prevF = null; },
    reset(S, L) { S.team = { size: L.team.start, keep: null, mgr: 0, joins: [] }; }
  });
})();
