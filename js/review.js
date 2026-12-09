/* History, leaderboard and the decision review: the learning side of the game. */
(function () {
  const E = SDT.engine;
  const V = SDT.review = {};
  const $ = s => document.querySelector(s);
  const when = t => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const endChip = run => `<span class="echip e-${SDT.esc(run.ending)}">${SDT.esc(run.endingName || run.ending)}</span>`;
  const stars = n => [1, 2, 3].map(i => `<span class="mstar ${i <= n ? 'on' : ''}">${SDT.icon('star', 14)}</span>`).join('');
  let back = null;

  function page(html) {
    document.querySelectorAll('.confetti').forEach(c => c.remove());
    document.body.dataset.screen = 'menu';
    const m = $('#menu');
    m.className = 'menu review-screens';
    m.innerHTML = `<div class="menu-page">${html}</div>`;
    window.scrollTo(0, 0);
  }
  const head = (title, sub) => `<div class="opt-head"><button type="button" class="btn ghost small" data-rv="back">Back</button><h2 class="mh">${SDT.esc(title)}</h2><span class="fine">${SDT.esc(sub || '')}</span></div>`;
  const loading = t => `<section class="panel"><p class="fine">${SDT.esc(t)}</p></section>`;

  /* Profit across attempts, oldest to newest, with the star lines. */
  function progress(L, runs) {
    if (runs.length < 2) return '';
    const pts = runs.slice().reverse();
    const W = 640, H = 170, pad = 34;
    const vals = pts.map(r => r.profit).concat(L.stars, [0]);
    const lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    const x = i => pad + i * (W - pad * 2) / (pts.length - 1), y = v => H - 22 - (v - lo) / (hi - lo || 1) * (H - 44);
    let s = `<svg class="prog" viewBox="0 0 ${W} ${H}" role="img" aria-label="Profit per attempt">`;
    L.stars.forEach((t, i) => { s += `<line x1="${pad}" x2="${W - pad}" y1="${y(t)}" y2="${y(t)}" stroke="#f5b800" stroke-dasharray="4 4"/><text x="${W - pad + 4}" y="${y(t) + 4}" font-size="11" font-weight="800" fill="#b08400">${'★'.repeat(i + 1)}</text>`; });
    s += `<line x1="${pad}" x2="${W - pad}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" opacity=".3"/>`;
    s += `<polyline points="${pts.map((r, i) => x(i) + ',' + y(r.profit)).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>`;
    pts.forEach((r, i) => { s += `<circle cx="${x(i)}" cy="${y(r.profit)}" r="4.5" fill="${r.ending === 'bankrupt' ? 'var(--bad)' : r.profit >= L.stars[0] ? 'var(--good)' : 'var(--muted)'}"><title>${SDT.esc(when(r.at))}: ${SDT.esc(SDT.money(r.profit, true))}</title></circle>`; });
    s += `<text x="${pad}" y="${H - 4}" font-size="11" fill="currentColor" opacity=".6">first try</text><text x="${W - pad}" y="${H - 4}" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">latest</text>`;
    return `<section class="panel"><h2>Your progress <small>profit per attempt</small></h2>${s}</svg></section>`;
  }

  /* ---------- history and leaderboards ---------- */
  /* Levels in ladder order: the main game first, then the other campaigns. */
  const levels = () => { const ids = []; SDT.all('campaign').forEach(c => (c.ladder || []).forEach(x => { if (x && x.id && !ids.includes(x.id)) ids.push(x.id); }));
    const all = SDT.all('level').filter(L => !((SDT.config.levelOff || {})[L.id]));
    return all.sort((a, b) => (ids.indexOf(a.id) < 0 ? 999 : ids.indexOf(a.id)) - (ids.indexOf(b.id) < 0 ? 999 : ids.indexOf(b.id))); };
  const lvName = id => (SDT.get('level', id) || {}).name || id;
  const dur = sec => { if (sec == null) return '—'; sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s2 = sec % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')}` : `${m}:${String(s2).padStart(2, '0')}`; };
  const seg = (attr, cur, opts, label) => `<div class="seg rvseg" role="group" aria-label="${SDT.esc(label)}">${opts.map(([v, t]) => `<button type="button" class="${cur === v ? 'on' : ''}" ${attr}="${SDT.esc(v)}" aria-pressed="${cur === v}">${SDT.esc(t)}</button>`).join('')}</div>`;
  const lvChips = (attr, cur, withAll) => `<div class="lvchips" role="group" aria-label="Level">${(withAll ? [['', 'All levels']] : [['', 'Global']]).concat(levels().map(L => [L.id, L.name])).map(([v, t]) => `<button type="button" class="lvchip ${String(cur || '') === v ? 'on' : ''}" ${attr}="${SDT.esc(v)}" aria-pressed="${String(cur || '') === v}">${SDT.esc(t)}</button>`).join('')}</div>`;
  const where = () => SDT.records.shared() ? 'your account' : 'this browser';
  const signNote = () => '';
  const runScore = r => r.focus === 'coach' ? `<span class="rr-profit">${r.score != null ? r.score : '—'}<small>/100</small></span>` : `<span class="rr-profit ${r.profit < 0 ? 'neg' : ''}">${SDT.esc(SDT.money(r.profit, true))}</span>`;
  V.hq = V.hq || { level: '' };
  V.history = async function () {
    back = () => SDT.menu.title();
    const q = V.hq;
    page(head('Your history', '') + loading('Loading your runs...'));
    const runs = await SDT.records.myRuns(q.level || null).catch(() => []);
    V.cache = Object.fromEntries(runs.map(r => [r.id, r]));
    const L = q.level ? SDT.get('level', q.level) : null;
    const games = runs.filter(r => (r.focus || 'game') === 'game');
    const sum = runs.length ? `<div class="rv-sum"><span><b>${runs.length}</b> run${runs.length === 1 ? '' : 's'}</span><span><b>${new Set(runs.map(r => r.level)).size}</b> level${new Set(runs.map(r => r.level)).size === 1 ? '' : 's'}</span>${games.length ? `<span>Best <b>${SDT.esc(SDT.money(Math.max(...games.map(r => r.profit || 0)), true))}</b></span>` : ''}<span>Time played <b>${dur(runs.reduce((t, r) => t + (r.activeSeconds || r.seconds || 0), 0))}</b></span></div>` : '';
    page(head('Your history', `saved in ${where()}`) + signNote() + `<section class="panel">${lvChips('data-hlv', q.level, true)}${sum}</section>` +
      (runs.length ? (L ? progress(L, games) : '') + `<section class="panel"><div class="runs">${runs.map(r => `
        <button type="button" class="runrow" data-run="${SDT.esc(r.id)}">
          <span class="rr-when">${SDT.esc(when(r.at))}${q.level ? '' : ' · <b>' + SDT.esc(lvName(r.level)) + '</b>'} · ${r.focus === 'coach' ? 'Interview prep' : 'Game'} · ${(r.mode || 'full') === 'quick' ? 'Quick' : 'Full'}</span>
          ${runScore(r)}
          <span>${r.focus === 'coach' ? '' : endChip(r)}${r.focus === 'coach' ? '' : stars(r.stars || 0)}</span>
          <span class="rr-meta">${r.focus === 'coach' ? '' : `Day ${SDT.esc(String(r.launchDay))} · `}${SDT.icon('clock', 12)} ${dur(r.seconds != null ? r.seconds : r.activeSeconds)}${r.hidden ? ' · hidden from the boards' : ''}</span>
          <span class="rr-go">Review ›</span></button>`).join('')}</div></section>`
        : `<section class="panel"><p>No finished runs${q.level ? ' on ' + SDT.esc(lvName(q.level)) : ''} yet. Play a game to the report card and it shows up here.</p></section>`));
  };

  V.bq = V.bq || { scope: 'global', level: '', mode: 'full', kind: 'score' };
  /* Your bests (Dec 5: no accounts, so no shared leaderboard): per level, your best profit and your fastest finish
     with a star, from the runs kept in this browser, Quick and Full apart. Game runs only. */
  V.leaderboard = async function () {
    back = () => SDT.menu.title();
    const q = V.bq;
    const runs = (await SDT.records.myRuns().catch(() => [])).filter(r => (r.focus || 'game') === 'game' && (r.mode || 'full') === q.mode);
    const ctl = `<section class="panel rv-ctl"><div class="rv-segs">${seg('data-bmode', q.mode, [['quick', 'Quick'], ['full', 'Full']], 'Mode')}</div><p class="fine">Your best profit and your fastest finish with at least one star, level by level. Kept in this browser. Interview prep stays in your history.</p></section>`;
    const rows = levels().map(L => {
      const mine = runs.filter(r => r.level === L.id), ok = mine.filter(r => r.ending !== 'bankrupt');
      if (!mine.length) return null;
      const best = ok.slice().sort((a, c) => c.profit - a.profit)[0], fast = ok.filter(r => r.seconds && (r.stars || 0) >= 1).sort((a, c) => a.seconds - c.seconds)[0];
      return { L, best, fast, n: mine.length };
    }).filter(Boolean);
    const total = rows.reduce((t, r) => t + (r.best ? r.best.profit : 0), 0), starsAll = rows.reduce((t, r) => t + (r.best ? r.best.stars || 0 : 0), 0);
    page(head('Your bests', `${rows.length} level${rows.length === 1 ? '' : 's'} played`) + ctl + (rows.length ? `<section class="panel"><p class="bests-sum">All levels: <b class="${total < 0 ? 'neg' : ''}">${SDT.esc(SDT.money(total, true))}</b> · ${starsAll}★</p><ol class="board-list bests">${rows.map(r => `
      <li><span class="bl-name">${SDT.esc(r.L.name)}</span>
        ${r.best ? `<span class="rr-profit ${r.best.profit < 0 ? 'neg' : ''}">${SDT.esc(SDT.money(r.best.profit, true))}</span><span>${stars(r.best.stars || 0)}</span>` : '<span class="rr-meta">Bankrupt every time</span><span></span>'}
        <span class="rr-meta">${r.fast ? `${SDT.icon('clock', 12)} ${dur(r.fast.seconds)}` : 'no starred finish yet'} · ${r.n} run${r.n === 1 ? '' : 's'}</span>
        ${r.best ? `<button type="button" class="btn small" data-brun="${SDT.esc(r.best.id)}">View design</button>` : '<span></span>'}</li>`).join('')}</ol></section>`
      : `<section class="panel"><p>No ${q.mode === 'quick' ? 'Quick' : 'Full'} games finished yet. Finish one and your best shows here.</p></section>`));
  };


  /* Review one run: replay its decisions, show the city, and rank what mattered. */
  V.review = function (run, opts) {
    opts = opts || {};
    if (opts.back) back = opts.back;
    const L = SDT.get('level', run.level) || E.level();
    const S = SDT.stateFromDesign(L, run.design, SDT.ui.phases().indexOf('report'));
    const r = E.score(L, S), s = r.season;
    const imp = E.impacts(L, S);
    const paid = imp.items.filter(x => x.kind === 'kept' && (x.value > 0 || x.essential)).slice(0, 8);
    const hurt = imp.items.filter(x => x.kind === 'kept' && !x.essential && x.value < 0).slice(0, 4);
    const could = imp.items.filter(x => x.kind === 'change' && x.value > 0).slice(0, 6);
    const ref = (L.scenarios || []).find(x => x.id === 'ideal');
    const refS = ref ? E.season(L, E.buildState(L, ref)) : null;
    const refSt = ref ? E.buildState(L, ref) : null;
    const feats = E.scopeIds(L, S).map(id => L.features.find(f => f.id === id));
    const binned = L.features.filter(f => S.scope.placed[f.id] !== 'road');
    const needE = E.neededEnts(L, S), stcR = E.storyCheck(L, S);
    const ents = E.ents(L, S).map(e => { const ok = !E.isExtra(L, S, e); return `<span class="dchip ${ok ? 'ok' : 'no'}">${SDT.esc(E.entDef(L, e.id).name)}${ok ? '' : ' <b>not needed</b>'}</span>`; }).join('') + needE.filter(id => !E.ent(L, S, id)).map(id => `<span class="dchip no">${SDT.esc(E.entDef(L, id).name)} <b>missing</b></span>`).join('') + stcR.stories.filter(r => !r.ok).map(r => `<span class="dchip no">✗ ${SDT.esc(r.st.title)}</span>`).join('');
    const apiBad = [];
    const acr = E.apiCheck(L, S); if (acr) acr.issues.filter(x => x.sev !== 'style').forEach(x => apiBad.push(x.text));
    const cells = Object.entries(S.invest.cells).filter(([, t]) => t).map(([c, t]) => { const [fid, qid] = c.split('|'); const q = L.qualities.find(x => x.id === qid); const f = L.features.find(x => x.id === fid); return q && f ? `<span class="dchip">${SDT.esc(f.title)}: ${SDT.esc(q.name)} ${SDT.esc(q.tiers[t - 1])}</span>` : ''; }).join('');
    const val = x => x.essential ? `<b class="ess">Essential</b>` : `<b class="${x.value >= 0 ? 'pos' : 'neg'}">${x.value >= 0 ? '+' : '−'}${SDT.esc(SDT.money(Math.abs(x.value)))}</b>`;
    const item = (x, isChange) => `<li><span>${SDT.esc(isChange ? x.label : x.label)}${x.essential ? `<small>${SDT.esc(x.essential.join(', '))} would stop working without it</small>` : ''}</span>${val(x)}</li>`;
    const cmp = refS ? [
      ['Profit', SDT.money(s.profit, true), SDT.money(refS.profit, true)],
      ['Launch day', s.launchDay, refS.launchDay],
      ['Features', feats.length, E.scopeIds(L, refSt).length],
      ['Team before / after launch', `${E.team(L, S).size} / ${s.keep}`, `${E.team(L, refSt).size} / ${refS.keep}`],
      ['Buildings', S.build.items.length, refSt.build.items.length],
      ['Running cost', SDT.money(E.monthly(S)) + '/mo', SDT.money(E.monthly(refSt)) + '/mo']
    ] : [];
    const drift = Math.abs(s.profit - run.profit) > 1;
    page(head(opts.title || 'Run review', when(run.at)) + `
      <section class="panel rv-top">
        <div><div class="k">Profit</div><div class="profit ${s.profit < 0 ? 'neg' : ''}">${SDT.esc(SDT.money(s.profit, true))}</div><div class="end-name">${SDT.esc(r.ending.name)}</div>
          ${drift ? `<p class="fine">Recalculated with today's rules (was ${SDT.esc(SDT.money(run.profit, true))}).</p>` : ''}
          <div class="medals mini">${r.medals.map(m => `<span class="mdot ${m.good ? 'good' : 'bad'}" title="${SDT.esc(m.name)}">${SDT.icon(m.icon, 14)}</span>`).join('')}</div></div>
        <div class="rv-board" id="rv-board"></div>
      </section>
      <div class="two">
        <section class="panel"><h2>What paid off</h2><ul class="impacts">${paid.map(x => item(x)).join('') || '<li><span>Nothing stood out.</span></li>'}</ul>
          ${hurt.length ? `<h2 class="dr">What cost you money</h2><ul class="impacts">${hurt.map(x => item(Object.assign({}, x, { value: x.value }))).join('')}</ul>` : ''}</section>
        <section class="panel"><h2>What would have helped <small>one change at a time</small></h2><ul class="impacts">${could.map(x => item(x, true)).join('') || '<li><span>No single change beats this design. Nice.</span></li>'}</ul>
          <p class="fine">Each line re-runs the whole season with only that one decision changed.</p></section>
      </div>
      ${cmp.length ? `<section class="panel"><h2>Compared with the reference design</h2><table class="money cmp"><thead><tr><th></th><th>This run</th><th>Reference</th></tr></thead><tbody>${cmp.map(c => `<tr><td>${SDT.esc(c[0])}</td><td>${SDT.esc(String(c[1]))}</td><td>${SDT.esc(String(c[2]))}</td></tr>`).join('')}</tbody></table></section>` : ''}
      <section class="panel"><h2>The decisions</h2>
        <div class="dgrid">
          <div><b>Shipped</b><div class="dchips">${feats.map(f => `<span class="dchip ${f.kind === 'trap' ? 'no' : 'ok'}">${SDT.esc(f.title)}</span>`).join('') || '<span class="fine">Nothing</span>'}</div></div>
          <div><b>Binned</b><div class="dchips">${binned.map(f => `<span class="dchip ${f.kind === 'core' ? 'no' : ''}">${SDT.esc(f.title)}</span>`).join('') || '<span class="fine">Nothing</span>'}</div></div>
          <div><b>Investments</b><div class="dchips">${cells || '<span class="fine">None</span>'}</div></div>
          <div><b>Entities</b><div class="dchips">${ents || '<span class="fine">None</span>'}</div></div>
          <div><b>API problems</b><div class="dchips">${apiBad.map(t => `<span class="dchip no">${SDT.esc(t)}</span>`).join('') || '<span class="dchip ok">None</span>'}</div></div>
        </div></section>
      ${(() => { const ho = SDT.engine.hotfixOptions(L, S); if (!ho.length) return ''; return `<section class="panel"><h2>Cost of change <small>the same gap, fixed at three different times</small></h2>
        <table class="col3"><tr><th>Gap</th><th>In design</th><th>Hotfix after launch</th><th>Never fixed</th></tr>${ho.map(o => `<tr><td>${SDT.esc(o.title)}</td><td>${SDT.esc(o.hf.early)}</td><td>${SDT.money(o.hf.cost)} + ${o.hf.lag} days of damage${o.on ? ' <b>(you did this)</b>' : ''}</td><td>${o.on ? '' : `<b class="neg">-${SDT.money(Math.abs(o.delta))}</b> vs. hotfixing`}${o.on ? `hotfix saved <b class="pos">${SDT.money(Math.abs(o.delta))}</b>` : ''}</td></tr>`).join('')}</table>
        <p class="fine">Fixing it in design is almost free. After launch, contract changes are slowest: shipped apps have to update first.</p></section>`; })()}
      <section class="panel"><h2>Your questions <small>asking costs time; skipping is fine when you guess well</small></h2>
        <ul class="qreview">${SDT.engine.questionReview(L, S).map(r => `<li class="${r.tone}"><span class="qr-tag">${r.asked ? 'Asked' : 'Skipped'} · ${SDT.engine.qPhase(r.q) === 'invest' ? 'non-functional' : 'functional'}</span><b>${SDT.esc(r.q.q)}</b><span>${SDT.esc(r.text)}</span></li>`).join('')}</ul></section>
      <section class="panel end-actions"><button type="button" class="btn primary" data-rv="practice">Practice from this design</button><span class="fine">Opens it at the Build phase in a test session: change anything, nothing is recorded.</span></section>`);
    SDT.board.draw(document.getElementById('rv-board'), { L, S, view: 'main' }, { view: 'main' });
    V.current = { L, S };
  };

  document.addEventListener('click', e => {
    if (document.body.dataset.screen !== 'menu') return;
    const f = e.target.closest('[data-hlv],[data-blv],[data-bkind],[data-bmode],[data-brun],[data-bhide]');
    if (f && f.closest('.review-screens')) {
      SDT.sound.play('click');
      if (f.dataset.hlv != null) { V.hq.level = f.dataset.hlv; V.history(); return; }
      if (f.dataset.blv != null) { V.bq.level = f.dataset.blv; V.leaderboard(); return; }
      if (f.dataset.bkind) { V.bq.kind = f.dataset.bkind; V.leaderboard(); return; }
      if (f.dataset.bmode) { V.bq.mode = f.dataset.bmode; V.leaderboard(); return; }
      if (f.dataset.brun) { SDT.records.run(f.dataset.brun).then(run => { if (!run || !run.design) { SDT.ui.toast('That design is not available.', 'bad'); return; } V.review(run, { back: V.leaderboard }); back = V.leaderboard; }); return; }
    }
    const t = e.target.closest('[data-rv],[data-run]');
    if (!t || !t.closest('.review-screens')) return;
    SDT.sound.play('click');
    if (t.dataset.rv === 'back') { const b = back; back = null; (b || SDT.menu.title)(); }
    else if (t.dataset.rv === 'practice' && V.current) {
      const { L, S } = V.current;
      const st = JSON.parse(JSON.stringify(S));
      st.phase = SDT.ui.phases().indexOf('build'); st.maxPhase = st.phase; st.launch = null; st.report = null;
      SDT.menu.restore = SDT.menu.restore || Object.assign({}, SDT.config); SDT.store.save('restore', SDT.menu.restore);
      SDT.ui.begin({ state: st, testing: true });
    } else if (t.dataset.run && V.cache && V.cache[t.dataset.run]) {
      const prev = back;
      V.review(V.cache[t.dataset.run], { back: V.history });
      back = V.history;
    }
  });
})();
