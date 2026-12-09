/* Report card: season profit is the score. The ending ladder runs from Bankrupt
   to three stars; medals call out what went well and what went badly. The
   design review (graded against the answer key) shows in Coach mode. */
(function () {
  /* Joy: the moments your model and API quietly saved during the season. */
  function savedPanel(L, S, se) {
    const E = SDT.engine;
    if (se.bankruptBefore || !L.stories) return '';
    const st = E.storyCheck(L, S).stories.filter(r => r.ok && r.st.payoff);
    const api = E.apiCheck(L, S);
    const lines = st.slice(0, 5).map(r => `<li><svg viewBox="-24 -44 48 74" width="28" height="38" aria-hidden="true">${SDT.drawCharacter(r.st.who || 'customer', 0, 0, 'happy')}</svg><span>${SDT.esc(r.st.payoff)}</span></li>`);
    if (api && api.ops.length && !api.issues.length) lines.push(`<li><svg viewBox="-24 -44 48 74" width="28" height="38" aria-hidden="true">${SDT.drawCharacter('customer', 0, 0, 'happy')}</svg><span>Not one ${SDT.word('one')} got stuck in your API all season.</span></li>`);
    return lines.length ? `<section class="panel saved"><h2>Your design saved the day <small>things that went right because you modeled them</small></h2><ul>${lines.join('')}</ul></section>` : '';
  }
  /* How the team was shaped, and what the manager call was worth. */
  function teamPanel(L, S, coach) {
    if (coach || !L.team || !L.team.mgrSalary) return '';
    const r = SDT.engine.teamReview(L, S); if (!r) return '';
    const pct = Math.round(r.eff * 100);
    const line = o => `<li class="${o.dProfit > 0 ? 'good' : 'miss'}"><b>${SDT.esc(o.label)}:</b> launch ${o.dDays === 0 ? 'on the same day' : `${Math.abs(o.dDays)} day${Math.abs(o.dDays) === 1 ? '' : 's'} ${o.dDays < 0 ? 'sooner' : 'later'}`}, ${o.dProfit >= 0 ? '+' : '-'}${SDT.money(Math.abs(o.dProfit))} profit</li>`;
    return `<section class="panel teamrev"><h2>Your team <small>${r.eng} engineer${r.eng === 1 ? '' : 's'}${r.mgr ? `, ${r.mgr} manager${r.late ? ` (joined day ${r.late.day})` : ' from day 1'}` : ', no manager'}</small></h2>
      ${(() => { const mo = SDT.engine.morale(L, S); return mo.value < 1 ? `<p><b>Morale ${Math.round(mo.value * 100)}%.</b> ${SDT.esc(mo.reasons.join('. '))}. That slowed everyone by ${100 - Math.round(mo.value * 100)}%.</p>` : ''; })()}
      <p><b>Efficiency ${pct}%.</b> ${r.lost > 0.5 ? `Coordination cost you about <b>${r.lost} days</b> before launch.` : 'Almost no time lost to coordination.'}</p>
      ${r.opts.length ? `<p class="fine">The same season replayed with one change:</p><ul class="qreview">${r.opts.map(line).join('')}</ul>` : ''}
    </section>`;
  }
  const E = SDT.engine;
  /* The mode's own question, answered. Quick: did it work? Full: did you keep
     your promises, and how deep did you dive? */
  function modePanel(ui, s) {
    const L = ui.L, S = ui.S;
    if (s.bankruptBefore) return '';
    const li = (ok, b, small) => `<li class="${ok ? 'ok' : 'no'}"><span class="pm">${ok ? '✓' : '✗'}</span><div><b>${SDT.esc(b)}</b>${small ? `<small>${SDT.esc(small)}</small>` : ''}</div></li>`;
    if (ui.mode() === 'quick') {
      const inc = s.inc || [], smoke = inc.filter(r => String(r.id).startsWith('works:')), other = inc.filter(r => !String(r.id).startsWith('works:'));
      const ok = smoke.filter(r => r.ok).length;
      return `<section class="panel modepanel"><h2>Does it work? <small>${ok} of ${smoke.length} requirements worked on launch day</small></h2>
        <ul class="pmlist">${smoke.map(r => li(r.ok, r.title.replace(/^[^:]+: /, ''), r.ok ? '' : r.why)).join('')}${other.map(r => li(r.ok, r.title, r.ok ? '' : r.why)).join('')}</ul>
        <p class="fine">That is Quick mode's test. Full mode adds every promise, deep dives and your own team, and launch day pushes each promise to ${SDT.word('peak')}.</p></section>`;
    }
    const g = E.gauges(L, S, s.ev).filter(x => E.inScope(S, x.fid)), kept = g.filter(x => x.met).length, dv = E.dives ? E.dives(S) : 0;
    const scaled = (S.build.items || []).filter(b => b.cfg && Object.values(b.cfg).some(Boolean)).length;
    const pr = (s.inc || []).filter(r => r.group === 'promise');
    return `<section class="panel modepanel"><h2>Your promises <small>${kept} of ${g.length} kept · ${pr.filter(r => r.ok).length} of ${pr.length} peak events held</small></h2>
      <ul class="pmlist">${g.map(x => li(x.met, `${x.feature} · ${x.quality} ${x.target}`, `design: ${x.actual}`)).join('')}</ul>
      <p class="fine">${dv} deep dive${dv === 1 ? '' : 's'}${scaled ? `, ${scaled} component${scaled === 1 ? '' : 's'} scaled` : ''}${s.reviews ? ` · ${s.reviews} design review${s.reviews === 1 ? '' : 's'}` : ''}. Each kept promise added 1% to daily sales; each broken one cost 2%.</p></section>`;
  }
  /* The culmination: everything you built, start to finish, each step in its own look, with what
     launch day said about it. The city is shown overhead, the way the walks showed it. */
  function designRecap(ui, s) {
    const L = ui.L, S = ui.S, fids = E.buildable(L, S), ev = s.ev || E.evaluate(L, S), ac = E.apiCheck(L, S);
    const works = fid => ev.metrics[fid] && ev.metrics[fid].working;
    const need = [...new Set(fids.flatMap(f => L.needs[f] || []))], ents = E.ents(L, S).filter(e => !E.entDef(L, e.id).decoy);
    const eps = (S.api.eps || []).filter(ep => ep.res);
    const nodes = E.nodes(L, S).filter(n => n.kind !== 'internet');
    const okN = fids.filter(works).length, missE = need.filter(n => !E.ent(L, S, n)), unserved = ac ? ac.ops.filter(o => fids.includes(o.fid) && !o.optional && ac.served[o.id] == null) : [];
    return `<section class="panel recap"><h2>Your design, start to finish <small>every step you built, and what launch day made of it</small></h2>
      <div class="rc-grid">
        <div class="rc rc-req"><small>1 · Functional requirements</small>${fids.map(f => { const ft = L.features.find(x => x.id === f) || {}; return `<div class="rc-note ${works(f) ? 'ok' : 'no'}"><b>${SDT.esc(ft.title)}</b><span>${works(f) ? '✓ worked' : '✗ broke'}</span></div>`; }).join('')}<p>${okN} of ${fids.length} worked end to end.</p></div>
        <div class="rc rc-ent"><small>2 · Core entities</small><div class="rc-chips">${ents.map(e => `<span class="${need.includes(e.id) ? '' : 'extra'}">${e.plate ? `<i class="pl-${e.plate}">${e.plate}</i>` : ''}${SDT.esc(E.entName(L, S, e.id))}</span>`).join('')}${missE.map(n => `<span class="miss">${SDT.esc(E.entDef(L, n).name.replace(/ \(.*\)/, ''))}?</span>`).join('')}</div><p>${missE.length ? `${missE.length} thing${missE.length === 1 ? '' : 's'} the requirements store had no table.` : 'Every requirement had somewhere to keep its data.'}</p></div>
        <div class="rc rc-api"><small>3 · API</small><div class="rc-app"><b>📱 ${SDT.esc(L.name || 'Your app')}</b>${eps.slice(0, 7).map(ep => `<code>${SDT.esc(E.epLine(L, ep))}</code>`).join('')}${eps.length > 7 ? `<code>+${eps.length - 7} more</code>` : ''}</div><p>${unserved.length ? `${unserved.length} call${unserved.length === 1 ? '' : 's'} had no endpoint.` : 'Every call the app needed had an endpoint.'}</p></div>
        <div class="rc rc-city"><small>4 · High-level design</small><div class="rc-board" id="rc-board"></div><p>${nodes.length} component${nodes.length === 1 ? '' : 's'} · ${S.build.roads.length} roads.</p></div>
      </div></section>`;
  }
  /* Interview prep: feedback on the interview, not a business result. The score is
     the five interview steps; launch day reads as the deep dives; Practice adds
     the time per step. No money, stars or medals. */
  function prepReport(root, ui) {
    const L = ui.L, S = ui.S, r = E.score(L, S), s = r.season, P = L.problem || { name: L.name };
    const parts = r.parts.filter(p => p.id !== 'biz' && (p.id !== 'nfr' || ui.phases().includes('invest')));
    const pct = E.prepScore(L, S, r);
    const verdict = pct >= 85 ? ['Strong', 'An interviewer would come away impressed.'] : pct >= 70 ? ['Solid', 'A good interview with a few things to tighten.'] : pct >= 50 ? ['Mixed', 'The core is there; the notes below are what to work on.'] : ['Needs work', 'Go through the notes below, then try again.'];
    const STEP = { scope: 'scope', nfr: 'invest', model: 'model', api: 'api', design: 'build' };
    const inc = s.inc || [], held = inc.filter(x => x.ok).length;
    S.report = Object.assign({}, S.report, { score: pct, ending: 'prep' }); ui.save();
    root.innerHTML = `<section class="panel prepreport">
        <div class="pr-head"><div><span class="sl-k">${ui.prep() === 'study' ? 'Study' : 'Practice'} · ${ui.mode() === 'full' ? 'Full' : 'Quick'} interview</span><h2>${SDT.esc(P.name)}</h2></div>
          <div class="pr-score ${pct >= 70 ? 'ok' : pct >= 50 ? 'meh' : 'no'}"><b>${pct}</b><small>of 100</small></div></div>
        <p class="pr-verdict"><b>${verdict[0]}.</b> ${verdict[1]}</p>
        ${ui.prep() === 'practice' && SDT.timer ? SDT.timer.report(ui) : ''}${ui.prep() === 'study' && SDT.timer && SDT.timer.swReport ? SDT.timer.swReport(ui) : ''}
        <div class="parts">${parts.map(p => { const n = (r.byArea || {})[p.id] || [], h = SDT.HI && SDT.HI.steps[STEP[p.id]]; return `<div class="prstep"><div class="prow"><span>${SDT.esc(p.name)}</span><span class="pbar"><i style="width:${p.score / p.max * 100}%"></i></span><b>${p.score}/${p.max}</b></div>
          ${n.length ? `<ul>${n.slice(0, 3).map(t => `<li>${SDT.esc(t)}</li>`).join('')}</ul>` : '<p class="fine">Nothing an interviewer would flag.</p>'}
          ${SDT.hiAnswerHtml ? SDT.hiAnswerHtml(L, S, STEP[p.id], false, true) : ''}${h ? `<a class="fine" href="${h.link}" target="_blank" rel="noopener">Hello Interview on ${SDT.esc(h.term.toLowerCase())} ↗</a>` : ''}</div>`; }).join('')}</div>
      </section>
      <section class="panel"><h2>Deep dives, tested live <small>${held} of ${inc.length} launch-day events held</small></h2>
        <ul class="pmlist">${inc.map(x => `<li class="${x.ok ? 'ok' : 'no'}"><span class="pm">${x.ok ? '✓' : '✗'}</span><div><b>${SDT.esc(x.title)}</b><small>${SDT.esc(x.ok ? x.fix : x.why)}</small></div></li>`).join('')}</ul>
        <p class="fine">In an interview these are the "what happens when…" questions after the high-level design. Each one you could not answer is a deep dive to study.</p></section>
      <section class="panel end-actions">
        <button type="button" class="btn primary" data-replay="1">Try it again</button>
        <button type="button" class="btn" data-review="1">${SDT.icon('search', 16)} Review my decisions</button>
        <button type="button" class="btn ghost" data-go="${ui.phases().indexOf('build')}">Back to the design</button>
        <button type="button" class="btn ghost" data-title="1">Title screen</button>
        ${L.problem && L.problem.hi ? `<a class="btn ghost" href="${L.problem.hi}" target="_blank" rel="noopener">Hello Interview's breakdown ↗</a>` : ''}
      </section>`;
    SDT.sound.play(pct >= 70 ? 'cheer' : 'pop'); if (pct >= 85) ui.confetti(60);
    ui.say(verdict[1], pct >= 70 ? 'happy' : 'idle', 'interviewer');
    if (!ui.testing) SDT.records.record(L, S, r).catch(() => {});
    root.onclick = async e => {
      if (e.target.closest('[data-title]')) { SDT.menu.title(); return; }
      if (e.target.closest('[data-review]')) { const run = SDT.makeRun(L, S, r); SDT.review.review(run, { title: 'Your decisions', back: () => SDT.ui.showGame() }); return; }
      if (e.target.closest('[data-replay]')) { const sess = ui.S.session; ui.S = E.fresh(L); ui.S.session = sess; ui.save(); ui.render(); }
    };
  }
  SDT.define('phase', 'report', {
    title: 'Report card', short: 'Report',
    render(root, ui) {
      if (SDT.isPrep()) return prepReport(root, ui);
      const L = ui.L, S = ui.S;
      const r = E.score(L, S), s = r.season, end = r.ending;
      const coach = SDT.config.focus === 'coach';
      const best = ui.testing ? null : SDT.store.load('best:' + L.id, null);
      const isBest = !ui.testing && !s.bankrupt && (best == null || s.profit > best);
      if (isBest) SDT.store.save('best:' + L.id, s.profit);
      let fresh = [];
      if (!ui.testing) {
        const have = SDT.store.load('medals:' + L.id, []);
        fresh = r.medals.filter(m => !have.includes(m.id)).map(m => m.id);
        SDT.store.save('medals:' + L.id, have.concat(fresh));
      }
      S.report = Object.assign({}, S.report, { profit: s.profit, stars: s.stars, ending: end.id }); ui.save();
      const nextT = L.stars.find(t => s.profit < t);
      const top = L.stars[L.stars.length - 1];
      const pct = Math.max(0, Math.min(100, s.profit / (top * 1.15) * 100));
      const row = (label, v, cls) => `<tr class="${cls || ''}"><td>${label}</td><td>${v}</td></tr>`;
      const medal = m => `<div class="medal ${m.good ? 'good' : 'bad'} ${fresh.includes(m.id) ? 'new' : ''}"><span class="mico">${SDT.icon(m.icon, 22)}</span><span><b>${SDT.esc(m.name)}</b><small>${SDT.esc(m.text)}</small></span>${fresh.includes(m.id) ? '<i>New</i>' : ''}</div>`;
      root.innerHTML = `
        <section class="panel report ${s.bankrupt ? 'is-bankrupt' : ''}">
          <div class="grade">
            <div class="k">Profit after ${L.season / 30} months</div>
            <div class="profit ${s.profit < 0 ? 'neg' : ''}">${SDT.money(s.profit, true)}</div>
            ${s.bankrupt ? '<div class="stamp-big">Bankrupt</div>' : `<div class="stars">${[1, 2, 3].map(i => `<span class="star ${i <= s.stars ? 'on' : ''}" style="--d:${i * 0.25}s">${SDT.icon('star', 34)}</span>`).join('')}</div>`}
            <div class="end-name">${SDT.esc(end.name)}</div>
            ${end.text ? `<div class="fine">${SDT.esc(end.text)}</div>` : ''}
            ${ui.testing ? '<div class="fine">Test session: nothing recorded</div>' : isBest && best != null ? '<div class="newbest">New high score!</div>' : `<div class="fine">${best != null ? 'Your best: ' + SDT.money(Math.max(best, s.bankrupt ? best : s.profit), true) : ''}</div>`}
          </div>
          <div class="goals">
            <div class="ladder">${E.LADDER.map((n, i) => `<span class="rung ${i === end.tier ? 'on' : ''} ${i < 3 ? 'low' : ''} ${i >= 4 ? 'star' : ''}">${SDT.esc(n)}</span>`).join('')}</div>
            ${s.bankrupt ? '' : `<div class="track-goal"><i style="width:${pct}%"></i>${L.stars.map((t, i) => `<span class="mark ${s.profit >= t ? 'hit' : ''}" style="left:${t / (top * 1.15) * 100}%"><b>${'★'.repeat(i + 1)}</b>${SDT.money(t)}</span>`).join('')}</div>
            ${SDT.timer ? SDT.timer.report(ui) : ''}<p class="goal-line">${s.reviewCap ? (s.outsourced ? `Profit enough for three stars, but the ${s.outsourcedWhat || 'API'} ${/ and |endpoints/.test(s.outsourcedWhat || '') ? 'were' : 'was'} outsourced: someone else’s design tops out at two. Try building it yourself.` : `Profit enough for three stars, but you asked for ${s.reviews === 1 ? 'a design review' : s.reviews + ' design reviews'}: a reviewed design tops out at two. Try again without one.`) : nextT ? `${SDT.money(nextT - s.profit)} more profit for the next star.` : 'All three stars. Now beat your high score.'}</p>`}
            <table class="money"><tbody>
              ${s.bankruptBefore ? '' : row(`Sales: ${s.daysLive} days live × ${SDT.money(s.daily)}/day${s.repHit ? ` × ${100 - s.repHit}% reputation` : ''}`, SDT.money(s.revenue))}
              ${row(s.bankruptBefore ? `Team until the money ran out: day ${s.bankruptDay}` : `Team before launch: ${E.team(L, S).size} people × ${s.launchDay} days`, '-' + SDT.money(s.team))}
              ${s.bankruptBefore ? '' : row(`Team after launch: ${s.keep} people × ${s.daysLive} days`, '-' + SDT.money(s.teamAfter))}
              ${row('Spent component', '-' + SDT.money(s.spend))}
              ${s.bankruptBefore ? '' : row('Running costs', '-' + SDT.money(s.running))}
              ${s.bankruptBefore ? '' : row('Lost to incidents and exploits', '-' + SDT.money(s.losses - (s.ongoing || []).reduce((t, o) => t + o.cost, 0) - (s.fixed || []).reduce((t, f) => t + f.cost, 0)))}
              ${s.bankruptBefore ? '' : (s.ongoing || []).map(o => row(`${o.label} (${o.days} days)`, '-' + SDT.money(o.cost))).join('')}
              ${s.bankruptBefore ? '' : (s.fixed || []).map(f => row(`Hotfix: ${f.label}`, '-' + SDT.money(f.cost))).join('')}
              ${s.latePenalty ? row(`Late launch penalty (${s.late} days late)`, '-' + SDT.money(s.latePenalty), 'bad') : ''}
              ${s.loanFee ? row(`Bridge loan fee (borrowed ${SDT.money(s.loan)})`, '-' + SDT.money(s.loanFee), 'bad') : ''}
              ${s.bankrupt && !s.bankruptBefore ? row(`Closed on day ${s.bankruptDay}: no more sales`, '', 'bad') : ''}
              ${row('<b>Profit</b>', `<b>${SDT.money(s.profit, true)}</b>`, 'total')}
            </tbody></table>
            ${(() => { const runs = E.validationRuns(S) + E.oneRuns(S) + E.apiOneRuns(S) + E.audits(S), fails = E.failRuns(S) + E.failItems(S), fd = Math.round(E.failDays(L, S) * 100) / 100; return runs ? `<p class="fine checksline">${SDT.icon('check', 13)} Checks: ${runs} run${runs === 1 ? '' : 's'}, ${fails ? `${fails} failed, ${fd} day${fd === 1 ? '' : 's'} debugging` : 'none failed'}${S.rework ? ` · ${S.rework} day${S.rework === 1 ? '' : 's'} of rework from going back` : ''}.</p>` : ''; })()}
          </div>
        </section>
        ${modePanel(ui, s)}
        ${s.bankruptBefore ? '' : designRecap(ui, s)}
        ${r.medals.length ? `<section class="panel"><h2>Medals <small>${r.medals.filter(m => m.good).length} earned, ${r.medals.filter(m => !m.good).length} you would rather not have</small></h2><div class="medals">${r.medals.map(medal).join('')}</div></section>` : ''}
        <div class="two">
          <section class="panel"><h2>What moved your sales</h2>
            <ul class="boosts">
              ${s.bankruptBefore ? `<li class="neg"><span>The shop never opened</span><b>0 selling days</b></li>` : `<li><span>Launched on day ${s.launchDay}</span><b>${s.daysLive} selling days</b></li>`}
              ${s.bankruptBefore ? '' : s.boosts.map(b => `<li class="${b.pct < 0 ? 'neg' : ''}"><span>${SDT.esc(b.label)}</span><b>${b.pct > 0 ? '+' : ''}${b.pct}%</b></li>`).join('')}
              ${s.exploits.map(x => `<li class="neg"><span>${SDT.esc(x.label)}</span><b>${x.rep ? '-' + Math.round(x.rep * 100) + '%' : ''}${x.rep && x.cost ? ' · ' : ''}${x.cost ? '-' + SDT.money(x.cost) : ''}</b></li>`).join('')}
              ${s.bankruptBefore ? '' : s.inc.filter(i => i.rep).map(i => `<li class="neg"><span>${SDT.esc(i.title)}: customers remember</span><b>-${Math.round(i.rep * 100)}%</b></li>`).join('')}
            </ul>
            <p class="fine">Every day you launch earlier is another day of sales. Every feature adds sales but costs days.</p>
          </section>
          ${savedPanel(L, S, s)}
          ${ui.mode() === 'full' ? teamPanel(L, S, coach) : ''}
          <section class="panel notes"><h2>${coach ? 'What an interviewer would say' : 'What the board said'}</h2>
            <div class="iv"><svg viewBox="-24 -44 48 74" aria-hidden="true">${SDT.drawCharacter(coach ? 'interviewer' : 'ceo', 0, 0, s.stars >= 2 ? 'happy' : s.bankrupt ? 'grumpy' : 'idle')}</svg>
            <ul>${r.notes.map(n => `<li>${SDT.esc(n)}</li>`).join('') || '<li>Nothing to add. That was textbook.</li>'}</ul></div>
            ${coach ? `<h2 class="dr">Design review <small>${r.total}/100 against the answer key</small></h2><div class="parts">${r.parts.map(p => `<div class="prow"><span>${SDT.esc(p.name)}</span><span class="pbar"><i style="width:${p.score / p.max * 100}%"></i></span><b>${p.score}/${p.max}</b></div>`).join('')}</div>` : ''}
          </section>
        </div>
        <div class="ad-slot" id="ad-report"></div>
        <section class="panel end-actions">
          <button type="button" class="btn primary" data-replay="1">Play again</button>
          <button type="button" class="btn" data-review="1">${SDT.icon('search', 16)} Review my decisions</button>
          <button type="button" class="btn ghost" data-go="${ui.phases().indexOf('build')}">Improve the build</button>
          <button type="button" class="btn ghost" data-title="1">Title screen</button>
          <span class="fine" id="save-status">${ui.testing ? 'Test session: not saved' : 'Saving to your history...'}</span>
        </section>`;
      /* The city, overhead, as the walks showed it. */
      { const rb = root.querySelector('#rc-board'); if (rb && SDT.board) { const f0 = SDT.board.flat, v0 = SDT.board.view; SDT.board.flat = 1; SDT.board.view = null; try { SDT.board.draw(rb, ui, { view: 'main' }); } catch (e) { /* the recap still reads without it */ } SDT.board.flat = f0; SDT.board.view = v0; } }
      SDT.monetize.slot(root.querySelector('#ad-report'), 'report-banner');
      if (s.bankrupt) { SDT.sound.play('error'); root.querySelector('.stamp-big').classList.add('slam'); }
      else if (s.stars >= 2 || isBest) { SDT.sound.play('cheer'); ui.confetti(isBest && best != null ? 140 : 90); }
      ui.say(s.bankrupt ? 'We\'re out of money. The lights are going off.' : s.stars === 3 ? 'Three stars! The investors want a sequel.' : s.stars === 2 ? 'Solid quarter. There is more money on the table.' : s.stars === 1 ? 'We made money. Not enough to brag about.' : s.profit >= 0 ? 'We survived. Barely worth the effort.' : 'We lost money. Let\'s plan better next time.', s.stars >= 2 ? 'happy' : 'sweat');
      if (!ui.testing) SDT.records.record(L, S, r).then(res => {
        const el = document.getElementById('save-status');
        if (res.ok) { S.report.savedId = res.id; ui.save(); }
        if (el) el.textContent = res.ok ? (res.shared ? 'Saved to your history and the leaderboard' : 'Saved to your history in this browser') : 'Could not save this run (' + res.error + ')';
      });
      root.onclick = async e => {
        if (e.target.closest('[data-title]')) { SDT.menu.title(); return; }
        if (e.target.closest('[data-review]')) { const run = SDT.makeRun(L, S, r); SDT.review.review(run, { title: 'Your decisions', back: () => SDT.ui.showGame() }); return; }
        if (e.target.closest('[data-replay]')) {
          await SDT.monetize.interstitial('level-complete');
          const sess = ui.S.session; ui.S = E.fresh(L); ui.S.session = sess; ui.save(); ui.render();
        }
      };
    },
    validate() { return null; },
    reset() {}
  });
})();
