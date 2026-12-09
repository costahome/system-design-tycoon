/* Back of the envelope. Hello Interview's advice: skip estimates up front and do
   the math during the design, only when the number decides something. So each
   level's `estimates` are deep-dive decisions (one cache node or a sharded one,
   a database or Blob Storage, a direct write or a queue). The player works the
   number out (picks one of a few answers or types their own), then makes the
   decision with that number in front of them: bad math leads to a bad design,
   and the feedback says which. Interview prep only; Study teaches the method,
   Practice does not. State: S.est[id] = { val, dec }. */
(function () {
  const E = SDT.engine;
  /* 1,200 → "1.2k", 12,000,000 → "12M". */
  SDT.num = n => {
    if (!isFinite(n)) return String(n);
    const a = Math.abs(n), f = (v, s) => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + s;
    if (a >= 1e12) return f(n / 1e12, 'T'); if (a >= 1e9) return f(n / 1e9, 'B'); if (a >= 1e6) return f(n / 1e6, 'M'); if (a >= 1e3) return f(n / 1e3, 'k');
    return a >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
  };
  SDT.bytes = n => {
    const u = [['PB', 1e15], ['TB', 1e12], ['GB', 1e9], ['MB', 1e6], ['KB', 1e3]];
    for (const [s, v] of u) if (n >= v) { const x = n / v; return (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + ' ' + s; }
    return Math.round(n) + ' bytes';
  };
  /* "12k", "1.2e4", "12,000", "500 GB", "3 per second" → a number (bytes when a unit is given). */
  SDT.parseNum = s => {
    s = String(s || '').trim().toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ');
    const m = s.match(/^([0-9]*\.?[0-9]+(?:e[+-]?[0-9]+)?)\s*(k|m|b|t|thousand|million|billion|trillion|kb|mb|gb|tb|pb|bytes?)?/);
    if (!m) return null;
    const mult = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9, t: 1e12, trillion: 1e12, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, pb: 1e15, byte: 1, bytes: 1 };
    return parseFloat(m[1]) * (m[2] ? mult[m[2]] : 1);
  };
  const fmt = (d, n) => d.unit === 'bytes' || /^bytes/.test(d.unit) ? SDT.bytes(n) + (d.unit === 'bytes/day' ? ' a day' : '') : SDT.num(n) + ' ' + d.unit;

  /* The level's estimates with this game's numbers. */
  E.estimates = (L, S) => {
    const W0 = E.W(L, S), opt = k => { const d = (L.world || {})[k]; return d ? (d.options.find(o => o.id === (S.world || {})[k]) || d.options[0]) : {}; };
    const W = { L: W0, world: S.world || {}, dau: opt('dau') };
    return (L.estimates || []).map(d => {
      const truth = d.value(W), asked = (d.uses || []).filter(k => k !== 'size').every(k => !L.questions.some(q => q.world === k) || L.questions.filter(q => q.world === k).some(q => E.asked(S, q.id)));
      /* Plausible answers: right, the classic slips (per day treated as per second, a zero lost or gained, hours for seconds). */
      const slips = d.slips ? d.slips(W, truth) : [truth * 1000, truth / 1000, truth * 10];
      const opts = [truth].concat(slips).slice(0, 4);
      return Object.assign({}, d, { truth, given: d.given(W), asked, opts });
    });
  };
  const within = (a, b) => a > 0 && b > 0 && Math.max(a / b, b / a) <= 3;
  /* Feedback for the report and the interviewer. */
  E.estimateNotes = (L, S) => {
    const out = [];
    let pts = 0;
    E.estimates(L, S).forEach(d => {
      const st = (S.est || {})[d.id]; if (!st || st.val == null) { out.push({ w: 3, t: `${d.ask}: you never did the math, so the "${d.decision.options.find(o => o.id === d.decision.right(d.truth)).text.toLowerCase()}" call was a guess. Interviewers like a quick estimate where it decides the design.` }); return; }
      const okMath = within(st.val, d.truth), right = d.decision.right(d.truth), okDec = st.dec === right;
      if (okMath) pts += 1; if (okDec) pts += 1.5; else if (st.dec) pts -= 1;
      if (!okMath) out.push({ w: 6, t: `${d.ask}: you estimated ${fmt(d, st.val)}; it is about ${fmt(d, d.truth)}. ${d.how[0]}` });
      if (st.dec && !okDec) out.push({ w: 7, t: `${d.ask}: you chose "${d.decision.options.find(o => o.id === st.dec).text}". ${d.decision.why[st.dec]}` });
    });
    if (E.estimates(L, S).some(d => !d.asked)) out.push({ w: 4, t: 'You never asked how many users to plan for. Ask about scale (daily active users, reads to writes) when you set the non-functional requirements.' });
    return { notes: out, pts };
  };

  const study = ui => ui.prep && ui.prep() === 'study';
  /* The panel at the top of the deep dives (Interview prep only). */
  SDT.estFmt = (d, v) => fmt(d, v);
  SDT.estimatePanel = ui => {
    if (!(SDT.isPrep && SDT.isPrep())) return '';
    const L = ui.L, S = ui.S, list = E.estimates(L, S); if (!list.length) return '';
    S.est = S.est || {};
    const card = (d, k) => {
      const st = S.est[d.id] || {}, done = st.val != null;
      const seed = (S.world && JSON.stringify(S.world).length || 0) + k;
      const chips = d.opts.map((v, i) => ({ v, i })).sort((a, b) => ((a.i * 7 + seed) % 4) - ((b.i * 7 + seed) % 4));
      const dec = d.decision, right = dec.right(d.truth);
      return `<li class="est ${done ? 'done' : ''}" data-estid="${d.id}">
        <div class="est-h"><b>${SDT.esc(d.ask)}</b>${done ? `<span class="est-you">Your estimate: ${SDT.esc(fmt(d, st.val))}</span>` : ''}</div>
        ${d.asked ? '' : '<p class="est-warn">You did not ask about scale, so the interviewer tells you now.</p>'}
        <ul class="est-given">${d.given.map(g => `<li>${SDT.esc(g)}</li>`).join('')}</ul>
        ${study(ui) ? `<details class="est-how"><summary>How to work it out</summary><ol>${d.how.map(h => `<li>${SDT.esc(h)}</li>`).join('')}</ol></details>` : ''}
        ${done ? '' : `<div class="est-pick" role="group" aria-label="Pick your estimate">${chips.map(c => `<button type="button" class="btn small est-chip" data-estval="${d.id}|${c.v}">${SDT.esc(fmt(d, c.v))}</button>`).join('')}</div>
        <form class="est-own" data-estform="${d.id}"><label>Or type your own <input type="text" inputmode="decimal" placeholder="${d.unit === 'bytes' || /^bytes/.test(d.unit) ? 'e.g. 500 GB' : 'e.g. 12k'}" aria-label="Your estimate for ${SDT.esc(d.ask)}"></label><button type="submit" class="btn small">Use it</button></form>`}
        ${done ? `<div class="est-dec"><p>${SDT.esc(dec.q(st.val))}</p><div class="est-opts">${dec.options.map(o => `<button type="button" class="btn small est-o ${st.dec === o.id ? 'on' : ''}" data-estdec="${d.id}|${o.id}" aria-pressed="${st.dec === o.id}">${SDT.esc(o.text)}</button>`).join('')}</div>
          <button type="button" class="lnk est-redo" data-estredo="${d.id}">Redo the math</button>
          ${st.dec && study(ui) ? `<div class="est-check ${within(st.val, d.truth) && st.dec === right ? 'ok' : 'no'}"><b>${within(st.val, d.truth) ? '✓ Your math holds' : `✗ It is about ${SDT.esc(fmt(d, d.truth))}`}</b>${st.dec === right ? ` · ✓ ${SDT.esc(dec.why[st.dec])}` : ` · ✗ ${SDT.esc(dec.why[st.dec])}`}</div>` : ''}</div>` : ''}
      </li>`;
    };
    const left = list.filter(d => !((S.est[d.id] || {}).dec)).length;
    return `<section class="panel estpanel" id="estpanel"><h2>🧮 Back of the envelope <small>${left ? `${left} to decide` : 'all decided'}</small></h2>
      <p class="fine">Hello Interview's advice: skip estimates up front, and do the math during the design when the number decides something. Each card is one of those decisions. ${study(ui) ? 'Pick an answer or type your own; the check comes after you decide.' : 'Feedback comes at the end, as in an interview.'}</p>
      <ol class="est-list">${list.map(card).join('')}</ol>
      <p class="fine"><a href="https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery" target="_blank" rel="noopener">Hello Interview: when to estimate ↗</a></p></section>`;
  };
  const repaint = ui => { const el = document.getElementById('estpanel'); if (el) { const t = document.createElement('div'); t.innerHTML = SDT.estimatePanel(ui); el.replaceWith(t.firstElementChild); } ui.save(); };
  document.addEventListener('click', e => {
    const ui = SDT.ui; if (!ui || !ui.S || !e.target.closest) return;
    const v = e.target.closest('[data-estval]'), d = e.target.closest('[data-estdec]'), r = e.target.closest('[data-estredo]');
    if (!v && !d && !r) return;
    ui.S.est = ui.S.est || {};
    if (v) { const [id, n] = v.dataset.estval.split('|'); ui.S.est[id] = { val: +n }; SDT.sound.play('click'); }
    if (d) { const [id, o] = d.dataset.estdec.split('|'); ui.S.est[id] = Object.assign({}, ui.S.est[id], { dec: o }); SDT.sound.play('pop'); }
    if (r) { delete ui.S.est[r.dataset.estredo]; SDT.sound.play('click'); }
    repaint(ui);
    const id = v ? v.dataset.estval.split('|')[0] : d ? d.dataset.estdec.split('|')[0] : r.dataset.estredo;
    const li = document.querySelector(`[data-estid="${id}"]`); if (li) { const b = li.querySelector('.est-o, .est-chip, input'); if (b) b.focus({ preventScroll: true }); }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest && e.target.closest('[data-estform]'); if (!f) return;
    e.preventDefault();
    const ui = SDT.ui, inp = f.querySelector('input'), n = SDT.parseNum(inp.value);
    if (n == null || !(n > 0)) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); ui.toast && ui.toast('Type a number, like 12k, 1.2M or 500 GB.'); return; }
    ui.S.est = ui.S.est || {}; ui.S.est[f.dataset.estform] = { val: n }; SDT.sound.play('click'); repaint(ui);
  });
})();
