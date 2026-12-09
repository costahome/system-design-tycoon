/* Phase 2: set promises (the NFRs) on the features you shipped.
   Rows are your roadmap cards from Scope. A promise costs points now; kept
   promises that matter add sales, broken ones cost reputation. */
(function () {
  const E = SDT.engine;
  let focus = null;   // the cell being explained

  function initLocks(ui) {
    if (ui.S.invest.seeded) return;
    Object.entries(ui.L.locked || {}).forEach(([cell, l]) => {
      if (E.inScope(ui.S, cell.split('|')[0]) && !(ui.S.invest.cells[cell] >= l.min)) ui.S.invest.cells[cell] = l.min;
    });
    ui.S.invest.seeded = true;
  }
  function explain(ui, cell) {
    const L = ui.L, S = ui.S;
    if (!cell) return `<div class="ex-empty">${SDT.icon('search', 18)} Hover or tap a cell to see what that promise means, what it protects against, and what you would have to build to keep it.</div>`;
    const [fid, qid] = cell.split('|');
    const f = L.features.find(x => x.id === fid), q = L.qualities.find(x => x.id === qid);
    const t = S.invest.cells[cell] || 0;
    const key = L.nfrKey.find(k => k.cell === cell);
    const risk = (L.risks || []).find(r => r.cells.includes(cell));
    const lock = (L.locked || {})[cell];
    const next = t + 1 > q.tiers.length ? 0 : t + 1;
    const coach = SDT.config.focus === 'coach';
    return `<button type="button" class="ex-close" data-exclose aria-label="Close">×</button><div class="ex-h">${SDT.icon(f.icon, 18)} <b>${SDT.esc(f.title)}</b> · ${SDT.icon(q.icon, 16)} <b>${SDT.esc(q.name)}</b></div>
      <p class="ex-what">${SDT.esc(q.what)}</p>
      <div class="ex-tiers">${q.tiers.map((tier, i) => `<span class="ex-tier ${t === i + 1 ? 'on' : ''}">${SDT.esc(tier)}${SDT.isPrep() ? '' : ` <i>${q.cost[i]} pt${q.cost[i] > 1 ? 's' : ''}</i>`}</span>`).join('')}</div>
      ${risk ? `<p class="ex-risk">${SDT.icon(risk.icon, 14)} Defends against: ${SDT.esc(risk.text)}</p>` : ''}
      ${E.hint(L, S, cell) && coach ? `<p class="ex-aim ${E.hint(L, S, cell).ok ? 'ok' : ''}">${SDT.icon('search', 14)} From your question: aim for <b>${SDT.esc(E.hint(L, S, cell).aim)}</b>.${E.hint(L, S, cell).ok ? ' You are there.' : ''}</p>` : ''}
      ${key && key.why && (coach || t) ? `<p class="ex-why">${SDT.esc(key.why)}</p>` : ''}
      <p class="ex-build"><b>${SDT.isPrep() ? 'To meet this requirement, designs usually use:' : 'To keep this promise you will need:'}</b> ${SDT.esc(q.deliver)}</p>
      ${lock ? `<p class="ex-risk warn">${SDT.icon('lock', 14)} ${SDT.esc(lock.why)}. You can remove it, but launching without it risks a fine.</p>` : ''}
      ${preview(L, S, cell)}
      <p class="fine">${SDT.isPrep() ? 'A requirement you state shapes the deep dives: name it with a number, and only where it matters for this system. The interviewer will ask how your design meets each one.' : 'A promise decides what you build. What you build decides how launch day goes. Kept promises on what matters add sales; broken ones cost reputation.'}</p>`;
  }
  const nm = k => SDT.skinName(k, true);
  function diffItems(a, b) {   // what b adds and drops compared with a
    const left = a.slice(), add = [];
    b.forEach(k => { const i = left.indexOf(k); if (i >= 0) left.splice(i, 1); else add.push(k); });
    return { add, drop: left };
  }
  function nextCells(L, S, cell) {
    const q = L.qualities.find(x => x.id === cell.split('|')[1]);
    const cur = S.invest.cells[cell] || 0, nxt = cur + 1 > q.tiers.length ? 0 : cur + 1;
    const c = Object.assign({}, S.invest.cells); if (nxt) c[cell] = nxt; else delete c[cell];
    return { c, cur, nxt, q };
  }
  /* The plan, priced: what keeping these promises will take, and what it should earn. */
  function forecastPanel(L, S) {
    const f = E.forecast(L, S);
    if (!f) return '';
    const base = E.forecast(L, S, {});
    const used = E.pointsUsed(L, S);
    const stars = n => n ? '★'.repeat(n) : (f.profit >= 0 ? 'no stars' : 'a loss');
    return `<section class="panel fcast" id="fcast"><h2>Your plan, priced out <small>updates with every promise</small></h2>
      <div class="fc-grid">
        <div class="fc-box"><span class="k">Promises now</span><b>${SDT.money(E.pointSpend(L, S))}</b><span class="fine">${used} point${used === 1 ? '' : 's'}</span></div>
        <div class="fc-box"><span class="k">Build to keep them</span><b>${SDT.money(f.cost)}</b><span class="fine">+${SDT.money(f.monthly)}/month · ${f.days} build days · ${f.upkeep} days/week upkeep</span></div>
        <div class="fc-box ${f.met < f.total ? 'warn' : 'ok'}"><span class="k">Promises you can keep</span><b>${f.met} of ${f.total}</b><span class="fine">${f.met < f.total ? 'Broken promises cost reputation' : f.total ? 'All of them' : 'You have not promised anything'}</span></div>
        <div class="fc-box big"><span class="k">Projected profit</span><b class="${f.profit < 0 ? 'neg' : ''}">${SDT.money(f.profit)}</b><span class="fine">${stars(f.stars)} · launch-day losses about ${SDT.money(f.losses)}</span></div>
      </div>
      <div class="fc-city"><span class="k">The design these promises call for:</span> ${f.items.filter(k => (SDT.get('component', k) || {}).cat !== 'service').map(k => `<span class="dchip ${base && !diffItems(base.items, [k]).add.length ? '' : 'ok'}">${SDT.esc(nm(k))}</span>`).join('')}</div>
      ${f.unmet.length ? `<ul class="fc-unmet">${f.unmet.map(g => `<li>${SDT.icon('fire', 14)} <b>${SDT.esc(g.feature)} ${SDT.esc(g.quality.toLowerCase())}: ${SDT.esc(g.target)}</b> can't be kept with the buildings in this level (best possible: ${SDT.esc(g.actual)}). It will count as a broken promise.</li>`).join('')}</ul>` : ''}
      <p class="fine">Projection: your choices so far, the cheapest design that keeps the most promises, and entities and API done well. You can still build differently.</p></section>`;
  }
  /* What a fact or risk points to, shown under it on hover, focus or tap (the table may be off-screen). */
  function pointsTo(L, r) {
    const parts = (r.cells || []).map(c => { const [fid, qid] = c.split('|'), f = L.features.find(x => x.id === fid), q = (L.qualities || []).find(x => x.id === qid); return f && q ? `<b>${SDT.esc(q.name)}</b> for ${SDT.esc(f.title)}` : ''; }).filter(Boolean);
    return parts.length ? `<span class="rpt">→ Points to ${parts.join(' · ')}</span>` : '';
  }
  function preview(L, S, cell) {
    if (SDT.isPrep()) return '';
    const f0 = E.forecast(L, S); if (!f0) return '';
    const n = nextCells(L, S, cell), f1 = E.forecast(L, S, n.c); if (!f1) return '';
    const d = diffItems(f0.items, f1.items);
    const dp = f1.profit - f0.profit, pts = (n.nxt ? n.q.cost[n.nxt - 1] : 0) - (n.cur ? n.q.cost[n.cur - 1] : 0);
    const keepable = f1.met - f0.met >= (n.nxt ? 1 : 0) - (n.cur ? 1 : 0) && !f1.unmet.some(g => g.cell === cell);
    return `<div class="ex-next"><b>${n.nxt ? `Next click: ${SDT.esc(n.q.tiers[n.nxt - 1])}` : 'Next click: remove this promise'}</b>
      <ul>
        <li>${pts >= 0 ? '+' : ''}${pts} point${Math.abs(pts) === 1 ? '' : 's'} now (${pts >= 0 ? '' : '-'}${SDT.money(Math.abs(pts) * L.pointCost)})</li>
        <li>${d.add.length || d.drop.length ? `${d.add.map(k => '+ ' + SDT.esc(nm(k))).concat(d.drop.map(k => '− ' + SDT.esc(nm(k)))).join(', ')} (${f1.cost - f0.cost >= 0 ? '+' : '-'}${SDT.money(Math.abs(f1.cost - f0.cost))}, ${f1.days - f0.days >= 0 ? '+' : ''}${Math.round((f1.days - f0.days) * 10) / 10} days, ${f1.monthly - f0.monthly >= 0 ? '+' : '-'}${SDT.money(Math.abs(f1.monthly - f0.monthly))}/month)` : 'No change to the design'}</li>
        ${n.nxt && !keepable ? `<li class="bad">Can't be kept here: it would be a broken promise</li>` : ''}
        <li class="${dp > 0 ? 'good' : dp < 0 ? 'bad' : ''}">Projected profit ${dp >= 0 ? '+' : '-'}${SDT.money(Math.abs(dp))}</li>
      </ul></div>`;
  }
  function floatDelta(rect, value) {
    if (!rect || !value || SDT.isPrep()) return;
    const el = document.createElement('div');
    el.className = 'pdelta ' + (value > 0 ? 'up' : 'down');
    el.textContent = (value > 0 ? '+' : '-') + SDT.money(Math.abs(value)) + ' projected';
    el.style.left = (rect.left + rect.width / 2) + 'px'; el.style.top = (rect.top + window.scrollY) + 'px';
    document.body.appendChild(el); setTimeout(() => el.remove(), 1400);
  }

  function hintMark(L, S, cell) {
    const h = E.hint(L, S, cell);
    if (SDT.scenes && SDT.scenes.on()) return '';
    return h ? `<span class="aim ${h.ok ? 'ok' : ''}" title="Aim: ${SDT.esc(h.aim)}">${h.ok ? '✓' : 'aim'}</span>` : '';
  }
  /* Redraws must not move what the player is looking at: keep the tapped
     element at the same spot on screen and the table's sideways scroll. */
  function keepPlace(root, sel, fn) {
    const a = sel && root.querySelector(sel), y0 = a ? a.getBoundingClientRect().top : null;
    const sc = root.querySelector('.invest-main .scroll'), sl = sc ? sc.scrollLeft : 0;
    fn();
    const sc2 = root.querySelector('.invest-main .scroll'); if (sc2) sc2.scrollLeft = sl;
    const b = sel && root.querySelector(sel);
    if (b && y0 != null) { const dy = b.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollBy(0, dy); }
  }
  /* On a phone the explanation is a sheet over the bottom of the screen:
     if the tapped cell ends up under it, slide the page just enough to clear it. */
  let lastClear = { cell: null, t: 0 };
  function clearSheet(root, cell) {
    const ex = root.querySelector('#explain'), c = cell && root.querySelector(`[data-cell="${cell}"]`);
    if (!ex || !c || getComputedStyle(ex).position !== 'fixed') return;
    if (lastClear.cell === cell && Date.now() - lastClear.t < 500) return;
    const top = ex.getBoundingClientRect().top, r = c.getBoundingClientRect();
    if (r.bottom > top - 24) { lastClear = { cell, t: Date.now() }; window.scrollBy({ top: r.bottom - top + 32, behavior: 'smooth' }); }
  }
  /* ---------- Game focus: the board room ----------
     Part 1, Alex raises a hand; part 2, the board raises its concerns one at a
     time and Alex answers each with promises, paid in the board's chips. The
     chips sit on the promise they pay for. "All at once" opens the full table. */
  /* Clarifying questions always run as their own part; the all-at-once sheet opens
     only once the board's concerns have begun. */
  const story = ui => SDT.scenes && SDT.scenes.on() && partOf(ui.S) === 'questions';
  const partOf = S => S.invest.part || 'questions';
  const concerns = (L, S) => (L.risks || []).map(r => Object.assign({}, r, { cells: r.cells.filter(c => E.inScope(S, c.split('|')[0]) && E.buildable(L, S).includes(c.split('|')[0])) })).filter(r => r.cells.length);
  const who = r => SDT.charName(r);
  const chips = (n, cls) => Array.from({ length: n }, () => `<i class="bchip ${cls || ''}"></i>`).join('');
  /* Chips are paid when you shake on a concern (or leave the room), not on each
     tap: until then they sit on the table as a running total. */
  const paidS = S => Object.assign({}, S, { invest: Object.assign({}, S.invest, { cells: S.invest.paid || {} }) });
  const pending = ui => (ui.S.invest.paid ? Math.max(0, E.pointSpend(ui.L, ui.S) - E.pointSpend(ui.L, paidS(ui.S))) : 0);
  const commit = ui => { ui.S.invest.paid = Object.assign({}, ui.S.invest.cells); };
  SDT.investPending = ui => (SDT.scenes && SDT.scenes.on() && ui.phases()[ui.S.phase] === 'invest' ? pending(ui) : 0);
  /* What came from Functional: the requirements above the line, so the hand-off has a home here (Dec 4). */
  function reqStrip(ui) {
    const rows = E.buildable(ui.L, ui.S).map(id => ui.L.features.find(f => f.id === id)).filter(Boolean);
    return rows.length ? `<div class="iv-reqs" role="group" aria-label="Your functional requirements"><div class="iv-reqh">Your functional requirements <small>above the line</small></div><div class="iv-reql">${rows.map(f => { const owner = SDT.charDef(f.by) || {}; return `<span class="rowcard" data-rowf="${f.id}" style="--c:${owner.body || '#999'}">${SDT.icon(f.icon, 14)} ${SDT.esc(f.title)}</span>`; }).join('')}</div></div>` : '';
  }
  function pot(ui) {
    const L = ui.L, S = ui.S, used = E.pointsUsed(L, S), left = L.points - used;
    const spent = Object.entries(S.invest.cells).filter(([, t]) => t).map(([cell, t]) => { const [fid, qid] = cell.split('|'), q = L.qualities.find(x => x.id === qid), f = L.features.find(x => x.id === fid); return { cell, n: q.cost[t - 1], label: `${f.title} · ${q.name}` }; });
    return `<div class="bpot"><div class="bpot-h"><b>The board's chips</b><small>${SDT.money(L.pointCost)} each · they pay for the promises you make${left < 0 ? ` · extra chips cost ${SDT.money(L.pointCost * L.overPointCost)}` : ''}</small></div>
      <div class="bpot-row"><span class="pile">${chips(Math.max(0, left))}${left < 0 ? chips(-left, 'over') : ''}</span><span class="bpot-n">${left >= 0 ? `<b>${left}</b> of ${L.points} left` : `<b class="warn">${-left} over</b>`}</span></div>
      ${pending(ui) ? `<div class="bpot-due">${SDT.icon('pay', 14)} On the table so far: <b>${SDT.money(pending(ui))}</b> · paid when you shake on the plan at the end</div>` : ''}
      ${spent.length ? `<div class="bpot-spent">${spent.map(x => `<span class="sp" data-cellref="${x.cell}">${chips(x.n, 'on')} ${SDT.esc(x.label)}</span>`).join('')}</div>` : '<p class="fine">No chips on the table yet.</p>'}</div>`;
  }
  function promiseRow(ui, cell) {
    const L = ui.L, S = ui.S, [fid, qid] = cell.split('|'), f = L.features.find(x => x.id === fid), q = L.qualities.find(x => x.id === qid);
    const t = S.invest.cells[cell] || 0, lock = (L.locked || {})[cell];
    let imp = '';
    const f1 = E.forecast(L, S);
    if (t && f1) {
      const c0 = Object.assign({}, S.invest.cells); delete c0[cell];
      const f0 = E.forecast(L, S, c0), d = f0 ? diffItems(f0.items, f1.items) : { add: [], drop: [] }, dp = f0 ? f1.profit - f0.profit : 0;
      const kept = !f1.unmet.some(g => g.cell === cell);
      imp = `<p class="pimp">${chips(q.cost[t - 1], 'on')} ${q.cost[t - 1]} chip${q.cost[t - 1] === 1 ? '' : 's'} (${SDT.money(q.cost[t - 1] * L.pointCost)})${d.add.length ? ` · to keep it: ${d.add.map(k => SDT.esc(nm(k))).join(', ')}` : ''}${!kept ? ' · <b>cannot be kept with this level\'s buildings</b>' : ''} · projected profit ${dp >= 0 ? '+' : '−'}${SDT.money(Math.abs(dp))} vs no promise</p>`;
    } else imp = `<p class="pimp fine">${SDT.esc(q.what)} To keep any of these you will need: ${SDT.esc(q.deliver)}</p>`;
    return `<div class="prom ${t ? 'set' : ''}" data-prom="${cell}"><div class="pl">${SDT.icon(f.icon, 16)} <b>${SDT.esc(f.title)}</b> · ${SDT.icon(q.icon, 14)} ${SDT.esc(q.name)}${lock ? ` <span class="lk" title="${SDT.esc(lock.why)}">${SDT.icon('lock', 12)} ${SDT.esc(lock.why)}</span>` : ''}</div>${t ? `<div class="pnfr">${SDT.esc(nfrLine(q, t, f))}</div>` : ''}
      <div class="ptiers"><button type="button" class="achip ${t ? '' : 'on'}" data-set="${cell}:0">No promise</button>${q.tiers.map((tier, i) => `<button type="button" class="achip ${t === i + 1 ? 'on' : ''}" data-set="${cell}:${i + 1}">${SDT.esc(tier)} <i class="pc">${chips(q.cost[i])}</i></button>`).join('')}</div>${imp}</div>`;
  }
  function boardBox(ui) {
    const L = ui.L, S = ui.S, nm2 = SDT.designer().name, asked = S.scope.asked;
    const qs = E.questions(L, S).filter(q => E.qPhase(q) === 'invest'), left = qs.filter(q => !asked.includes(q.id));
    if (partOf(S) === 'questions') {
      return `<div class="dlg"><div class="dlg-h"><b>Part 1 · Clarifying questions</b><small>${SDT.castOn() || SDT.isPrep() ? `${SDT.esc(nm2)} can ask before promising anything` : 'Ask before you promise anything'}${SDT.isPrep() ? '' : ` · ${SDT.costWord(L.questionDays)} each`}</small></div>
        <p class="dlg-hint">The board is about to ask what you will promise: how fast, how big, how safe. Some answers here change what is worth promising; they differ every game.</p>
        ${SDT.qList(ui, qs, id => asked.includes(id), who)}
        <div class="dlg-foot"><span class="fine">Done asking? <b>Next</b> lets the board raise its concerns.</span></div></div>`;
    }
    return '';
  }
  /* The agreement slide: what Alex promises, priced, and how the room takes it
     (facts about cost and keepability, never a verdict on the choices). */
  /* Hello Interview phrasing for a promise: "The system should …". */
  const nfrLine = (q, t, ft) => 'The system should ' + (q.nfr ? q.nfr.replace('{f}', ft.title.toLowerCase()).replace('{t}', q.tiers[t - 1].toLowerCase()) : `meet ${q.name.toLowerCase()} ${q.tiers[t - 1]} for ${ft.title.toLowerCase()}`) + '.';
  SDT.nfrLine = nfrLine;
  function planSlide(ui) {
    const L = ui.L, S = ui.S, f = E.forecast(L, S), used = E.pointsUsed(L, S), extra = used - L.points;
    const rows = Object.entries(S.invest.cells).filter(([, t]) => t).map(([cell, t]) => { const [fid, qid] = cell.split('|'), q = L.qualities.find(x => x.id === qid), ft = L.features.find(x => x.id === fid); return `<div class="srow nfr"><span>${SDT.esc(nfrLine(q, t, ft))}</span><b>${chips(q.cost[t - 1])}</b></div>`; }).join('');
    const reactions = [];
    if (!used) reactions.push({ who: 'investor0', text: 'No promises at all? Then there is nothing to hold you to, and nothing to sell on.' });
    if (extra > 0) reactions.push({ who: 'investor0', text: `That is ${extra} chip${extra === 1 ? '' : 's'} over our plan: ${SDT.money(extra * L.pointCost * L.overPointCost)} extra.` });
    if (f && f.unmet.length) reactions.push({ who: 'investor1', text: `${f.unmet.length} of these can't be kept with the buildings available here. They will count as broken.` });
    if (used && extra <= 0) reactions.push({ who: 'ceo', text: `${used} chip${used === 1 ? '' : 's'}, ${SDT.money(E.pointSpend(L, S))}. ${L.points - used} left in the plan.` });
    return { kicker: 'Slide · non-functional requirements', title: used ? `${Object.values(S.invest.cells).filter(Boolean).length} non-functional requirements (our promises)` : 'No non-functional requirements', body: `${rows}<div class="stot"><span>${used} chip${used === 1 ? '' : 's'} (${SDT.money(E.pointSpend(L, S))})</span>${f ? `<span class="${f.profit >= 0 ? 'good' : 'bad'}">Projected profit ${SDT.money(f.profit)}</span><span>${f.met} of ${f.total} keepable</span>` : ''}</div>`, reactions };
  }
  function storyDraw(root, ui) {
    if (ui.S.invest.paid == null) commit(ui);
    root.innerHTML = `<section class="panel boardroom">${reqStrip(ui)}${pot(ui)}${boardBox(ui)}</section>${forecastPanel(ui.L, ui.S)}`;
    const atEnd = partOf(ui.S) !== 'questions' && (ui.S.invest.ci || 0) >= concerns(ui.L, ui.S).length;
    if (SDT.layout) SDT.layout.slide(atEnd ? planSlide(ui) : null);
    const nb = document.querySelector('[data-act="next"]');
    if (nb) { const S = ui.S, cs = concerns(ui.L, S), i = S.invest.ci || 0; nb.innerHTML = `${partOf(S) === 'questions' ? (SDT.layout && SDT.layout.phone() ? 'Non-functional reqs ›' : 'Set non-functional requirements ›') : i < cs.length ? `Next concern (${i + 2 > cs.length ? 'then the plan' : `${i + 2} of ${cs.length}`}) ›` : `Shake on the plan${pending(ui) ? ` <span class="cost">−${SDT.money(pending(ui))}</span>` : ''} ›`} <kbd>Enter</kbd>`; }
  }

  function draw(root, ui) {
    const L = ui.L, S = ui.S;
    const rows = E.buildable(L, S).map(id => L.features.find(f => f.id === id));
    if (rows.length && story(ui)) return storyDraw(root, ui);
    if (SDT.layout) SDT.layout.slide(null);
    const game = SDT.scenes && SDT.scenes.on();
    if (game && S.invest.paid == null) commit(ui);
    { const nb = document.querySelector('[data-act="next"]'); if (nb && game) nb.innerHTML = `Shake on the plan${pending(ui) ? ` <span class="cost">−${SDT.money(pending(ui))}</span>` : ''} <kbd>Enter</kbd>`; }
    const iqLeft = game ? E.questions(L, S).filter(q => E.qPhase(q) === 'invest' && !S.scope.asked.includes(q.id)).length : 0;
    const used = E.pointsUsed(L, S), left = L.points - used;
    const asked = S.scope.asked;
    const qs = E.questions(L, S).filter(q => E.qPhase(q) === 'invest');
    if (!rows.length) {
      root.innerHTML = `<section class="panel empty-invest"><h2>Nothing to invest in</h2>
        <p>Non-functional requirements are promises about your functional requirements: how fast, how big, how safe. Nothing above the line needs a system${E.scopeIds(L, S).length ? ' (the ones you kept need none)' : ''}, so there is nothing to promise.</p>
        <p>Without features you will pay salaries and sell nothing.</p>
        <button type="button" class="btn primary" data-go="${ui.phases().indexOf('scope')}">Back to functional requirements (+1 day of rework)</button></section>`;
      return;
    }
    root.innerHTML = `
      <section class="panel invest-top">
        <div class="brief"><h2>${SDT.isPrep() ? 'What you know so far <small>hover or tap one to see which requirements it points to</small>' : 'Board briefing <small>hover or tap a risk to see which promises defend against it</small>'}</h2>
          <ul>${(L.risks || []).map(r => `<li class="risk" data-risk="${r.id}" tabindex="0">${SDT.icon(r.icon, 16)}<span>${SDT.esc(r.text)}${r.asked ? (asked.includes(r.asked) ? ` <b>${SDT.esc(r.detail || (E.q(L, S, r.asked) || {}).a || '')}</b>` : ` <i class="unk">${SDT.esc(r.unknown || 'Details unknown.')}</i>`) : ''}</span>${pointsTo(L, r)}</li>`).join('')}</ul>
          ${qs.length && !(SDT.scenes && SDT.scenes.on()) ? `<div class="iq"><h3>Raise your hand <small>non-functional questions${SDT.isPrep() ? ': ask about scale (daily users, reads to writes), the peak and the trade-offs' : ` · ${SDT.costWord(L.questionDays)} each`}</small></h3><div class="qlist">${qs.map(q => SDT.qchip(q, asked.includes(q.id))).join('')}</div></div>` : ''}</div>
        ${SDT.isPrep() ? `<div class="purse prep"><h2>Pick the few that matter</h2><p class="fine">In an interview you name the 3 to 5 non-functional requirements that shape this system, quantified where you can. No budget here: choose for the design.</p></div>` : ''}<div class="purse" ${SDT.isPrep() ? 'hidden' : ''}><h2>Investment points <small>${SDT.money(L.pointCost)} each</small></h2>
          <div class="coins">${Array.from({ length: Math.max(L.points, used) }, (_, i) => `<i class="pcoin ${i < used ? 'spent' : ''} ${i >= L.points ? 'over' : ''}"></i>`).join('')}</div>
          <div class="purse-n">${left >= 0 ? `<b>${left}</b> of ${L.points} left` : `<b class="warn">${-left} over the plan</b> · each extra point costs ${SDT.money(L.pointCost * L.overPointCost)}`}</div></div>
      </section>
      ${SDT.isPrep() ? '' : forecastPanel(L, S)}
      <div class="invest-main">
        <section class="panel"><h2>Non-functional requirements <small>${rows.length} functional requirement${rows.length === 1 ? '' : 's'} above the line · click a cell to raise the target${SDT.ui.mode() === 'quick' ? ` · <b>Quick: your top 3 (${Object.values(S.invest.cells).filter(Boolean).length} of 3)</b>` : ''}</small></h2>${iqLeft ? ` <button type="button" class="lnk" data-ipart="questions">✋ ${iqLeft} question${iqLeft === 1 ? '' : 's'} left</button>` : ''}
          <div class="scroll"><table class="nfr">
            <thead><tr><th>Functional requirement</th>${L.qualities.map(q => `<th title="${SDT.esc(q.what)}">${SDT.icon(q.icon, 14)} ${SDT.esc(q.name)}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(f => { const owner = SDT.charDef(f.by) || {}; return `<tr><th><span class="rowcard" data-rowf="${f.id}" style="--c:${owner.body || '#999'}">${SDT.icon(f.icon, 16)} ${SDT.esc(f.title)}</span></th>${L.qualities.map(q => {
              const cell = f.id + '|' + q.id, t = S.invest.cells[cell] || 0, lock = (L.locked || {})[cell];
              return `<td><button type="button" class="cell t${t} ${lock ? 'locked' : ''} ${focus === cell ? 'focus' : ''}" data-cell="${cell}" aria-label="${SDT.esc(f.title + ', ' + q.name)}">
                ${t ? `<span class="tv">${SDT.esc(q.tiers[t - 1])}</span><span class="pips">${'<i></i>'.repeat(q.cost[t - 1])}</span>` : '<span class="plus">+</span>'}
                ${lock ? `<span class="lk">${SDT.icon('lock', 12)}</span>` : ''}${hintMark(L, S, cell)}</button></td>`;
            }).join('')}</tr>`; }).join('')}</tbody>
          </table></div></section>
        <aside class="panel explain ${focus ? '' : 'idle'}" id="explain">${explain(ui, focus)}</aside>
      </div>`;
  }
  function show(root, ui, cell) {
    if (focus === cell) return;
    focus = cell;
    const ex = root.querySelector('#explain'); if (ex) { ex.innerHTML = explain(ui, cell); ex.classList.toggle('idle', !cell); }
    root.querySelectorAll('.cell.focus').forEach(c => c.classList.remove('focus'));
    const c = root.querySelector(`[data-cell="${cell}"]`); if (c) c.classList.add('focus');
    clearSheet(root, cell);
  }
  function highlight(root, ui, riskId) {
    root.querySelectorAll('.cell.hl').forEach(c => c.classList.remove('hl'));
    const r = (ui.L.risks || []).find(x => x.id === riskId);
    if (r) r.cells.forEach(cell => { const c = root.querySelector(`[data-cell="${cell}"]`); if (c) c.classList.add('hl'); });
  }
  SDT.define('phase', 'invest', {
    title: 'Non-functional requirements', short: 'Non-functional', hi: 'Requirements · non-functional',
    present: ui => planSlide(ui),
    commit(ui) { if (pending(ui)) commit(ui); },
    render(root, ui) {
      focus = null;
      initLocks(ui); ui.refresh();
      draw(root, ui);
      root.onclick = e => {
        const rk = e.target.closest && e.target.closest('[data-risk]');
        if (rk && !e.target.closest('button,a')) { root.querySelectorAll('.risk.open').forEach(x => x !== rk && x.classList.remove('open')); rk.classList.toggle('open'); }
        const ip = e.target.closest('[data-ipart]'), ci = e.target.closest('[data-ci]'), st = e.target.closest('[data-set]');
        const ag = e.target.closest('[data-agree]');
        if (ag) {
          if (ag.dataset.agree === 'present') { ui._presentedAt = ui.S.phase; ui.say('Agreed. Build it.', 'happy', 'investor0'); SDT.sound.play('cheer'); setTimeout(() => ui.next(), 450); }
          else { ui.S.invest.part = 'questions'; SDT.sound.play('whoosh'); draw(root, ui); ui.save(); }
          return;
        }
        if (ip) { ui.S.invest.part = ip.dataset.ipart; SDT.sound.play('whoosh'); draw(root, ui); ui.save(); return; }
        
        if (ci) { ui.S.invest.part = 'concerns'; ui.S.invest.ci = +ci.dataset.ci; SDT.sound.play('click'); draw(root, ui); ui.save(); window.scrollTo({ top: (root.querySelector('.boardroom') || root).getBoundingClientRect().top + scrollY - 140, behavior: 'smooth' }); return; }
        if (st) {
          const [cell, tv] = st.dataset.set.split(':'), L = ui.L, S = ui.S, t = +tv, cur = S.invest.cells[cell] || 0, q = L.qualities.find(x => x.id === cell.split('|')[1]), lock = (L.locked || {})[cell];
          if (t === cur) return;
          const br = st.getBoundingClientRect(), p0 = (E.forecast(L, S) || {}).profit;
          if (t && !cur && SDT.ui.mode() === 'quick' && Object.values(S.invest.cells).filter(Boolean).length >= 3) { SDT.sound.play('error'); ui.say('Quick mode: three promises, like the top 3 in an interview. Drop one to make room.', 'idle', 'investor0'); return; }
          if (t) S.invest.cells[cell] = t; else delete S.invest.cells[cell];
          SDT.sound.play(t > cur ? 'coin' : 'click');
          keepPlace(root, `[data-prom="${cell}"]`, () => draw(root, ui)); ui.refresh(br);
          const p1 = (E.forecast(L, S) || {}).profit; if (p0 != null && p1 != null) floatDelta(br, p1 - p0);
          if (SDT.scenes) SDT.scenes.hop(Math.random() < 0.5 ? 'investor0' : 'investor1');
          const extra = E.pointsUsed(L, S) - L.points;
          if (lock && t < lock.min) ui.say('Legal winces. ' + lock.why + '. Skipping it risks a fine.', 'sweat');
          else if (extra > 0 && t > cur) ui.say(`That is ${extra} chip${extra === 1 ? '' : 's'} over the board's plan. Extra chips cost ${SDT.money(L.pointCost * L.overPointCost)} each.`, 'sweat');
          else ui.say(t ? `${q.tiers[t - 1]}: ${q.cost[t - 1]} chip${q.cost[t - 1] === 1 ? '' : 's'} on the table.` : 'No promise there.', 'idle', 'investor' + (Math.random() < 0.5 ? 0 : 1));
          return;
        }
        const qb = e.target.closest('[data-q]');
        if (qb && !qb.disabled) {
          const qq = E.q(ui.L, ui.S, qb.dataset.q);
          const qr = qb.getBoundingClientRect();
          ui.S.scope.asked.push(qq.id);
          SDT.sound.play(E.qUseful(qq) ? 'pop' : 'click');
          keepPlace(root, `[data-qid="${qq.id}"]`, () => draw(root, ui)); { const nb = root.querySelector(`[data-qid="${qq.id}"]`); if (nb) nb.classList.add('just'); } ui.refresh(qr);
          ui.say(qq.a, E.qUseful(qq) ? 'happy' : 'sweat', SDT.scenes && SDT.scenes.on() ? (qq.who || 'ceo') : 'ceo');
          if (SDT.layout && SDT.layout.phone()) SDT.layout.beat('small', { lines: [{ who: qq.who || 'ceo', text: qq.a }] });
          (qq.effect.hints || []).forEach(cell => { const c = root.querySelector(`[data-cell="${cell}"]`); if (c) c.classList.add('hl', 'bump'); });
          const r = qq.effect.reveal && root.querySelector(`[data-risk="${qq.effect.reveal}"]`); if (r) r.classList.add('changed');
          return;
        }
        if (e.target.closest('[data-exclose]')) { show(root, ui, null); return; }
        const b = e.target.closest('[data-cell]');
        if (!b) return;
        const L = ui.L, S = ui.S, cell = b.dataset.cell;
        const q = L.qualities.find(x => x.id === cell.split('|')[1]);
        const lock = (L.locked || {})[cell];
        const cur = S.invest.cells[cell] || 0;
        const nxt = cur + 1 > q.tiers.length ? 0 : cur + 1;
        if (nxt && !cur && SDT.ui.mode() === 'quick' && Object.values(S.invest.cells).filter(Boolean).length >= 3) { SDT.sound.play('error'); ui.say('Quick mode: three promises, like the top 3 in an interview. Drop one to make room.', 'idle', 'investor0'); return; }
        const costDelta = (nxt ? q.cost[nxt - 1] : 0) - (cur ? q.cost[cur - 1] : 0);
        if (costDelta > 0 && E.pointsUsed(L, S) + costDelta > L.points) ui.say('That is over the board\'s plan. Extra points cost double.', 'sweat');
        const br = b.getBoundingClientRect();
        const p0 = (E.forecast(L, S) || {}).profit;
        S.invest.cells[cell] = nxt;
        if (!nxt) delete S.invest.cells[cell];
        SDT.sound.play(nxt > cur ? 'coin' : 'click');
        focus = cell;
        keepPlace(root, `[data-cell="${cell}"]`, () => draw(root, ui)); ui.refresh(br);
        clearSheet(root, cell);
        const nb = root.querySelector(`[data-cell="${cell}"]`);
        if (nb) nb.classList.add('bump');
        const p1 = (E.forecast(L, S) || {}).profit;
        if (p0 != null && p1 != null) floatDelta(br, p1 - p0);
        const fc = root.querySelector('#fcast'); if (fc) fc.classList.add('pulse');
        if (lock && nxt < lock.min) ui.say('Legal winces. ' + lock.why + '. Skipping it risks a fine.', 'sweat');
      };
      const over = e => {
        const c = e.target.closest && e.target.closest('[data-cell]');
        if (c) show(root, ui, c.dataset.cell);
        const r = e.target.closest && e.target.closest('[data-risk]');
        highlight(root, ui, r ? r.dataset.risk : null);
      };
      root.onmouseover = over;
      root.onfocusin = over;
    },
    /* In the board room, Next moves through the meeting: questions, then each
       concern ("Shake on it"), then out of the room. */
    step(ui) {
      if (!story(ui) || !E.buildable(ui.L, ui.S).length) return false;
      const S = ui.S, cs = concerns(ui.L, S), root = document.getElementById('stage');
      const phone = SDT.layout && SDT.layout.phone();
      if (partOf(S) === 'questions') {
        S.invest.part = 'concerns'; S.invest.ci = 0; ui.say('Our concerns, all on one sheet. Promise what you can keep.', 'idle', 'investor0');
        if (phone && cs[0]) SDT.layout.beat('big', { lines: [{ who: 'investor0', text: 'Our concerns, all on one sheet. Promise what you can keep.' }], sub: `${cs.length} concerns`, cta: 'See them all ›' });
      } else if ((S.invest.ci || 0) < cs.length) {
        const i = S.invest.ci || 0, c = cs[i], set = c.cells.filter(cell => S.invest.cells[cell]);
        const react = set.length ? { who: c.who === 'investor0' ? 'investor1' : 'investor0', text: `${set.map(cell => { const q = ui.L.qualities.find(x => x.id === cell.split('|')[1]); return q.tiers[S.invest.cells[cell] - 1]; }).join(', ')}. ${set.reduce((t, cell) => { const q = ui.L.qualities.find(x => x.id === cell.split('|')[1]); return t + q.cost[S.invest.cells[cell] - 1]; }, 0)} chips on the table.` } : { who: c.who || 'ceo', text: 'No promise there. Noted.' };
        S.invest.ci = i + 1; SDT.sound.play('pop'); if (SDT.scenes) SDT.scenes.hop('investor1');
        const nx = cs[i + 1];
        if (phone) SDT.layout.beat(nx ? 'small' : 'big', nx ? { lines: [react, { who: nx.who, text: nx.ask }] } : { lines: [react, { who: 'designer', text: 'That covers it. Here is the plan.' }], cta: 'See the plan ›' });
      } else return false;
      SDT.sound.play('whoosh'); draw(root, ui); ui.save(); window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    },
    validate() { return null; },
    reset(S) { S.invest = { cells: {} }; }
  });
})();
