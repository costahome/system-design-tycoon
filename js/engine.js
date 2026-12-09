/* Game rules: state, budgets, design evaluation, incidents and scoring.
   Pure logic: no drawing. Reads the level's content and answer key. */
(function () {
  const E = {};
  E.level = () => SDT.get('level', SDT.config.level);

  E.fresh = L => ({
    v: 1, level: L.id, phase: 0, maxPhase: 0, rework: 0, world: E.rollWorld(L),
    scope: { placed: {}, asked: [] },
    invest: { cells: {} },
    model: { ents: [], runs: 0 },
    api: { eps: [] },
    build: { items: [], roads: [], paths: {}, next: 1 },
    team: { size: L.team ? L.team.start : 5, keep: null },
    launch: null, report: null
  });

  /* ---------- team ----------
     Engineers build. A few organize themselves; past that each extra engineer
     adds coordination drag unless a manager is there. A manager builds
     nothing, costs more, and removes most of the drag. Every hire joins on
     the day of the phase you hired them in, is paid from that day, and ramps
     up longer the later they arrive (they join a team already in motion). */
  /* Post-launch coverage (who stays) still uses the simple curve. */
  E.cap = n => Math.max(0, n * (1 - 0.04 * (n - 1)));
  E.team = (L, S) => {
    const t = S.team || (S.team = { size: L.team.start, keep: null });
    if (t.mgr == null) t.mgr = 0;
    if (!t.joins) t.joins = [];
    return t;
  };
  E.eff = (L, n, m, noDrag) => {
    const tm = L.team;
    if (noDrag || n <= 0) return 1;
    const limit = m > 0 ? m * (tm.span || 8) : (tm.selfOrg || 5);
    const drag = m > 0 ? (tm.dragManaged != null ? tm.dragManaged : 0.01) : (tm.drag != null ? tm.drag : 0.04);
    return Math.max(0.2, 1 - drag * (n - 1) - (tm.overDrag || 0) * Math.max(0, n - limit));
  };
  E.capT = (L, n, m, noDrag) => n * E.eff(L, n, m, noDrag);
  /* Everyone on the team, with the day they join and the day they are up to speed. */
  E.members = (L, S) => {
    const t = E.team(L, S), tm = L.team, out = [];
    const ej = t.joins.filter(j => j.role === 'eng'), mj = t.joins.filter(j => j.role === 'mgr');
    const eng0 = Math.max(0, t.size - ej.length), mgr0 = Math.max(0, t.mgr - mj.length);
    for (let i = 0; i < eng0; i++) out.push({ role: 'eng', join: 0, from: i < tm.start ? 0 : tm.rampDays, hired: i >= tm.start });
    for (let i = 0; i < mgr0; i++) out.push({ role: 'mgr', join: 0, from: tm.mgrRamp || 2, hired: true });
    t.joins.forEach(j => {
      const late = 1 + (tm.lateRamp || 0) * (j.day / (tm.phaseDays || 6));
      out.push({ role: j.role, join: j.day, from: j.day + (j.role === 'mgr' ? (tm.mgrRamp || 2) : tm.rampDays) * late, hired: true });
    });
    return out;
  };
  E.hires = (L, S) => E.members(L, S).filter(x => x.hired).length;
  E.rate = (L, role) => role === 'mgr' ? (L.team.mgrSalary || L.team.salary) : L.team.salary;
  E.dailySalary = (L, S) => E.members(L, S).reduce((t, x) => t + E.rate(L, x.role), 0);
  /* Calendar days to finish `work` (measured in days for the starting team). */
  E.finish = (L, S, work, noDrag, noMorale) => {
    if (!L.team) return work;
    if (work <= 0) return 0;
    const mood = noDrag || noMorale ? 1 : E.morale(L, S, work).value;
    let need = work * E.capT(L, L.team.start, 0, noDrag) / mood;
    const ms = E.members(L, S).slice().sort((a, b) => a.from - b.from);
    let n = 0, m = 0, time = 0, i = 0;
    while (i < ms.length && ms[i].from <= 0) { ms[i].role === 'mgr' ? m++ : n++; i++; }
    while (true) {
      const rate = Math.max(0.05, E.capT(L, n, m, noDrag));
      const next = i < ms.length ? ms[i].from : Infinity;
      if (time + need / rate <= next) return time + need / rate;
      need -= rate * (next - time); time = next;
      ms[i].role === 'mgr' ? m++ : n++; i++;
    }
  };
  /* Morale: crunching toward a missed deadline, or a company that cannot make
     payroll without a loan, wears people down. Measured on the plan before
     morale, so it never feeds on itself. Low morale slows everyone. */
  E.morale = (L, S, work) => {
    L = E.W(L, S);
    const out = { value: 1, crunch: 0, money: 0, reasons: [] };
    if (!L.team || !L.team.morale) return out;
    const mo = L.team.morale;
    if (work == null) work = E.days(L, S).work + E.estimate(L, S);
    if (work <= 0) return out;
    const launch = E.finish(L, S, work, false, true);
    const late = launch - L.days;
    if (late > 0) { out.crunch = Math.min(mo.crunchMax, mo.crunchBase + late * mo.crunchPerDay); out.reasons.push(`Crunch: the plan misses the deadline by ${Math.ceil(late)} day${Math.ceil(late) === 1 ? '' : 's'}`); }
    const cash = L.cash - E.spent(L, S) - E.teamCost(L, S, launch) - E.buildReserve(L, S);
    if (cash < 0) { out.money = Math.min(mo.moneyMax, mo.moneyBase + (-cash / L.cash) * mo.moneyPerShare); out.reasons.push(`Payroll worries: cash runs out ${SDT.money(-cash)} before launch`); }
    out.value = Math.round((1 - out.crunch - out.money) * 1000) / 1000;
    out.cash = cash; out.launch = launch;
    return out;
  };
  E.speed = (L, S) => { const w = 30; return E.finish(L, S, w) / w; };
  E.efficiency = (L, S) => { const t = E.team(L, S); return E.eff(L, t.size, t.mgr); };
  /* The manager decision replayed: none, from day 0, or the hire you made. */
  E.managerOptions = (L, S) => {
    if (!L.team || !L.team.mgrSalary) return [];
    const t = E.team(L, S), out = [];
    const run = mod => { const c = JSON.parse(JSON.stringify(S)); c.launch = null; mod(E.team(L, c)); const se = E.season(L, c); return { profit: se.profit, launch: se.launchDay }; };
    const late = t.joins.find(j => j.role === 'mgr');
    if (!t.mgr) out.push(Object.assign({ label: 'Hiring a manager on day 0', id: 'add' }, run(x => { x.mgr = 1; })));
    if (late) out.push(Object.assign({ label: `Hiring your manager on day 0 instead of day ${late.day}`, id: 'early' }, run(x => { x.joins = x.joins.filter(j => j !== x.joins.find(y => y.role === 'mgr')); })));
    if (t.mgr) out.push(Object.assign({ label: 'No manager at all', id: 'none' }, run(x => { x.mgr = 0; x.joins = x.joins.filter(j => j.role !== 'mgr'); })));
    return out;
  };
  /* Team review for the report: drag, and what the manager call was worth. */
  E.teamReview = (L, S) => {
    if (!L.team || !L.team.mgrSalary) return null;
    const d = E.days(L, S), t = E.team(L, S);
    const lost = Math.round((d.total - E.finish(L, S, d.work, true)) * 10) / 10;
    const base = E.season(L, S);
    const opts = E.managerOptions(L, S).map(o => Object.assign(o, { dProfit: o.profit - base.profit, dDays: o.launch - base.launchDay }));
    return { eff: E.efficiency(L, S), lost, eng: t.size, mgr: t.mgr, late: t.joins.find(j => j.role === 'mgr'), opts };
  };
  E.teamShape = (L, S) => {
    const t = E.team(L, S), tm = L.team;
    const eff = E.efficiency(L, S), tangled = t.mgr === 0 && t.size > (tm.selfOrg || 5), idleMgr = t.mgr > 0 && t.size <= (tm.selfOrg || 5) - 1;
    return { eff, tangled, idleMgr, eng: t.size, mgr: t.mgr };
  };
  /* Weekly upkeep after launch, in engineer-days. */
  E.upkeep = (L, S) => {
    const parts = [{ label: 'On call', d: L.team.onCall }];
    const byKind = {};
    S.build.items.forEach(b => { const u = SDT.componentStats(b.kind).upkeep || 0; if (u) byKind[b.kind] = (byKind[b.kind] || 0) + u; });
    Object.entries(byKind).forEach(([k, d]) => parts.push({ label: SDT.skinName(k, true), d }));
    const feats = E.buildable(L, S).length;
    if (feats) parts.push({ label: feats + ' features', d: feats * L.team.perFeature });
    const neps = (S.api.eps || []).length;
    if (neps && L.api && L.api.epUpkeep) parts.push({ label: neps + ' endpoints', d: Math.round(neps * L.api.epUpkeep * 100) / 100 });
    const total = Math.round(parts.reduce((t, p) => t + p.d, 0) * 100) / 100;
    return { total, parts };
  };
  /* How well k people cover the upkeep. */
  E.staffing = (L, S, k) => {
    const up = E.upkeep(L, S).total;
    const cap = Math.round(E.cap(k) * 5 * 100) / 100;
    const ratio = cap ? up / cap : 9;
    const slack = cap - up;
    const idlePeople = Math.max(0, Math.floor((slack - up * 0.25) / 5));
    const status = ratio > 1 ? 'under' : (idlePeople > 0 ? 'over' : 'good');
    return { up, cap, ratio, slack, idlePeople, status, k };
  };
  E.bestKeep = (L, S) => { for (let k = 1; k <= L.team.max; k++) { const st = E.staffing(L, S, k); if (st.slack >= st.up * 0.2) return k; } return L.team.max; };
  E.keep = (L, S) => { const t = E.team(L, S); return t.keep == null ? t.size : t.keep; };

  /* ---------- the world: facts rolled per game ---------- */
  E.rollWorld = (L, rnd) => {
    rnd = rnd || Math.random; const w = {};
    Object.entries(L.world || {}).forEach(([k, d]) => {
      const tot = d.options.reduce((t, o) => t + (o.weight || 1), 0);
      let r = rnd() * tot; w[k] = d.options[d.options.length - 1].id;
      for (const o of d.options) { r -= o.weight || 1; if (r < 0) { w[k] = o.id; break; } }
    });
    return w;
  };
  /* The level as this game sees it: world facts can change cash or the deadline. */
  const wCache = new Map();
  /* ---------- difficulty ----------
     One developer dial for every level (SDT.config.difficulty), on top of the level's
     own `tuning` baseline. pen scales punishment: launch-day losses, exploits,
     reputation hits, ongoing damage, the late penalty and the debugging time of a
     failed check. bar scales the star targets; cash scales the funding. The level's
     authored numbers are kept in L.__base, so the dial can move any time. */
  E.DIFFICULTY = {
    gentle: { name: 'Gentle', pen: 0.5, bar: 0.85, cash: 1.2, text: 'Mistakes cost half; star targets 15% lower; 20% more funding.' },
    easy: { name: 'Easy', pen: 0.75, bar: 0.93, cash: 1.1, text: 'Mistakes cost a quarter less; star targets 7% lower; 10% more funding.' },
    standard: { name: 'Standard', pen: 1, bar: 1, cash: 1, text: 'The level as designed.' },
    hard: { name: 'Hard', pen: 1.4, bar: 1.04, cash: 1, text: 'Mistakes cost 40% more; star targets 4% higher.' },
    brutal: { name: 'Brutal', pen: 2, bar: 1.08, cash: 0.9, text: 'Mistakes cost double; star targets 8% higher; 10% less funding.' }
  };
  E.DIFF_ORDER = ['gentle', 'easy', 'standard', 'hard', 'brutal'];
  /* The setting in force for a level: a forced one (economy previews), else the
     developer's per-level override, else the global dial. */
  E.diffOf = L => E._force || ((SDT.config.levelDifficulty || {})[L && L.id]) || SDT.config.difficulty || 'standard';
  E.tune = L => {
    const id = E.DIFFICULTY[E.diffOf(L)] ? E.diffOf(L) : 'standard', p = E.DIFFICULTY[id], b = (L && L.tuning) || {};
    return { id, pen: p.pen * (b.pen || 1), bar: p.bar * (b.bar || 1), cash: p.cash * (b.cash || 1) };
  };
  E.pen = L => (L && L.__tune ? L.__tune.pen : E.tune(L).pen);
  E.applyTuning = () => {
    SDT.all('level').forEach(L => {
      const root = Object.getPrototypeOf(L) && Object.getPrototypeOf(L).__base && L.__w ? Object.getPrototypeOf(L) : L;
      if (!root.__base) root.__base = { stars: root.stars.slice(), latePenalty: root.latePenalty || 0, cash: root.cash };
      const t = E.tune(root);
      root.stars = root.__base.stars.map(x => Math.round(x * t.bar / 1000) * 1000);
      root.latePenalty = Math.round(root.__base.latePenalty * t.pen / 1000) * 1000;
      root.cash = Math.round(root.__base.cash * t.cash / 1000) * 1000;
      root.__tune = t;
    });
    if (typeof wCache !== 'undefined') wCache.clear();
  };
  E.W = (L, S) => {
    if (!L || L.__w || !L.world || !S || !S.world) return L;
    const over = {}, nfr = {};
    Object.keys(L.world).forEach(k => { const o = E.worldOpt(L, S, k); if (o && o.level) Object.assign(over, o.level); if (o && o.nfr) Object.assign(nfr, o.nfr); });
    if (Object.keys(nfr).length) over.nfrKey = L.nfrKey.map(k => nfr[k.cell] ? Object.assign({}, k, nfr[k.cell]) : k).concat(Object.entries(nfr).filter(([c]) => !L.nfrKey.some(k => k.cell === c)).map(([cell, v]) => Object.assign({ cell }, v)));
    if (!Object.keys(over).length) return L;
    const t = L.__tune || E.tune(L);
    if (over.cash != null) over.cash = Math.round(over.cash * t.cash / 1000) * 1000;
    if (over.latePenalty != null) over.latePenalty = Math.round(over.latePenalty * t.pen / 1000) * 1000;
    const key = L.id + t.id + JSON.stringify(over);
    if (!wCache.has(key)) wCache.set(key, Object.assign(Object.create(L), over, { __w: true }));
    return wCache.get(key);
  };
  /* A world condition { key: id or [ids] } holds when every rolled fact matches. */
  E.worldIs = (L, S, cond) => !cond || Object.entries(cond).every(([k, v]) => [].concat(v).includes((E.worldOpt(L, S, k) || {}).id));
  /* Level design risks: a model flag that hurts only in some worlds, or without a building. */
  E.designRisks = (L, S) => (L.designRisks || []).filter(r => (!r.fid || E.inScope(S, r.fid)) && E.worldIs(L, S, r.world) && (S.model && (S.model.ents || []).some(e => e.id === r.e && (e.flags || {})[r.flag])) && !(r.unlessKind && (S.build.items || []).some(b => b.kind === r.unlessKind)));
  E.defaultWorld = L => Object.fromEntries(Object.entries(L.world || {}).map(([k, d]) => [k, d.options[0].id]));
  E.worldOpt = (L, S, k) => {
    const d = (L.world || {})[k]; if (!d) return null;
    const id = (S.world || {})[k];
    return d.options.find(o => o.id === id) || d.options[0];
  };
  /* Questions with this game's answers filled in. */
  E.question = (L, S, q) => {
    if (!q.world) return q;
    const o = E.worldOpt(L, S, q.world);
    const useful = L.world[q.world].options.some(x => x.effect && Object.keys(x.effect).length);
    return Object.assign({}, q, { a: o.a, effect: o.effect || {}, gain: o.gain, option: o.id, useful });
  };
  /* Questions come in a different order each game (kept for the whole game),
     so position never hints at which ones matter. */
  E.qOrder = (L, S) => {
    const ids = L.questions.map(q => q.id);
    if (!S.qOrder || ids.some(id => !S.qOrder.includes(id))) {
      const a = ids.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      S.qOrder = a;
    }
    return S.qOrder;
  };
  E.questions = (L, S) => { const o = E.qOrder(L, S); return L.questions.slice().sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)).map(q => E.question(L, S, q)); };
  E.q = (L, S, id) => { const q = L.questions.find(x => x.id === id); return q && E.question(L, S, q); };

  /* ---------- the model: the blueprint table ----------
     Entities have fields, belongs-to links (which give foreign keys), and two
     flags: contended (many writers race for it) and appendOnly (never
     edited). A status field makes an entity a process. */
  const FK = { user: 'userId', product: 'productId', sku: 'skuId', order: 'orderId', drop: 'dropId', cartitem: 'cartItemId', orderitem: 'orderItemId', payment: 'paymentId', shipment: 'shipmentId', inventory: 'inventoryId', wishitem: 'wishItemId', review: 'reviewId' };
  E.fk = id => FK[id] || id + 'Id';
  E.refEnt = (L, id) => { const r = (L.modelRef || {})[id] || {}; return { id, fields: (r.fields || []).slice(), links: (r.links || []).slice(), flags: Object.assign({}, r.flags || {}) }; };
  E.ents = (L, S) => {
    const m = S.model;
    if (!m.ents) { m.ents = (m.slots || []).filter(Boolean).map(sl => E.refEnt(L, sl.eid)); m.runs = m.runs || 0; delete m.slots; delete m.extra; }
    return m.ents;
  };
  E.ent = (L, S, id) => E.ents(L, S).find(e => e.id === id);
  /* Some entities change name with a design choice: a Payment kept as a row
     per try is a PaymentAttempt. */
  E.table = (L, S, id) => {
    if (/^x:/.test(id)) { const [, a, b] = id.split(':'); return `${E.table(L, S, a)}_${E.table(L, S, b)}`; }
    if (id === 'payment' && E.ent(L, S, id) && E.ent(L, S, id).flags.appendOnly) return 'payment_attempts';
    return (L.tables || {})[id] || SDT.snake(E.entDef(L, id).name) + 's';
  };
  E.entName = (L, S, id) => { const d = E.entDef(L, id), e = E.ent(L, S, id); const h = d.history; return h && e && e.flags.appendOnly && h.each.name ? h.each.name : (h && h.one.name) || d.name; };
  E.entDef = (L, id) => {
    const d = L.entities.find(e => e.id === id); if (d) return d;
    if (/^x:/.test(id)) { const [, a, b] = id.split(':'); const n = k => E.entDef(L, k).name.replace(/ \(.*\)/, ''); return { id, name: n(a) + n(b) + 'Link', extra: true, line: true, fields: ['createdAt'], hint: 'A line between ' + n(a) + ' and ' + n(b), why: 'Nothing needs a line between these. One side just belongs to the other.' }; }
    /* The player's own entity, made from any word they tapped (u_<word>). Nothing in
       the requirements needs it, so it costs days and earns nothing back. */
    if (/^u_/.test(id)) { const w = id.slice(2); return { id, name: w.charAt(0).toUpperCase() + w.slice(1), custom: true, extra: true, fields: ['name', 'createdAt'], hint: 'Your own entity: no functional requirement needs it yet' }; }
    return { id, name: id };
  };
  /* Follow belongs-to links: does a reach b through the chain? */
  E.reaches = (L, S, a, b) => {
    const ents = E.ents(L, S), seen = new Set([a]), st = [a];
    while (st.length) { const x = st.pop(); const e = ents.find(y => y.id === x); if (!e) continue; for (const l of e.links) { if (l === b && ents.some(y => y.id === b)) return true; if (!seen.has(l)) { seen.add(l); st.push(l); } } }
    return false;
  };
  /* Game focus: the routine fields an entity gets for free, and its design calls. */
  E.calls = (L, id) => (L.calls && L.calls[id]) || [];
  E.stdFields = (L, id) => {
    const d = E.entDef(L, id), ref = (L.modelRef || {})[id], call = new Set(E.calls(L, id).map(c => c.yes.f).filter(Boolean));
    const base = ref ? ref.fields : (d.fields || []).filter(f => !(L.fieldTraps || {})[f]);
    return base.filter(f => !call.has(f));
  };
  E.lineFor = (L, a, b) => (L.lines || []).find(x => (x.pair[0] === a && x.pair[1] === b) || (x.pair[0] === b && x.pair[1] === a));
  E.isExtra = (L, S, e) => { const d = E.entDef(L, e.id); return !E.neededEnts(L, S).includes(e.id) && !(d.optional && !d.decoy); };
  E.entFields = (L, S, id) => { const e = E.ent(L, S, id); if (!e) return []; return e.fields.concat(e.links.filter(l => E.ent(L, S, l)).map(E.fk)); };
  E.kindOf = (L, S, e) => {
    if (E.entDef(L, e.id).decoy) return 'Not data';
    if (e.id === 'user') return 'Actor';
    if (e.flags.appendOnly) return 'Record (never edited)';
    if (e.fields.includes('status')) return 'Process (has a lifecycle)';
    if (e.links.length >= 2 && e.fields.length <= 2) return 'Link';
    return 'Thing';
  };
  E.neededEnts = (L, S) => [...new Set(E.buildable(L, S).flatMap(id => L.needs[id] || []))];
  E.refModel = (L, S) => E.neededEnts(L, S).map(id => E.refEnt(L, id));
  /* Run the data stories against the model. */
  const storyCache = new Map();
  E.storyCheck = (L, S) => {
    const ents = E.ents(L, S), ids = E.buildable(L, S);
    const key = JSON.stringify([L.id, ents, ids]);
    if (storyCache.has(key)) return storyCache.get(key);
    const test = n => E.needTest(L, S, n);
    const testAny = n => { if (!n.any) return test(n); const alts = n.any.map(alt => alt.map(test).filter(Boolean)); return alts.some(a => !a.length) ? null : alts[0][0]; };
    /* Every entity of the player's own gets a story too: it always works, and no
       requirement depends on it. */
    /* At least one story per entity on the table. Level stories come first; any
       entity none of them starts from gets a plain one: saved and found again
       through what it belongs to (from the reference model), or just looked up.
       An entity no requirement needs says so: its days earn nothing back. */
    const lvl = (L.stories || []).filter(st => st.fids.some(f => ids.includes(f)));
    const firstE = st => { const n = st.needs.find(x => x.e || x.any); return n ? (n.e || n.any[0][0].e) : null; };
    const starts = new Set(lvl.map(firstE));
    const gen = ents.filter(e => !starts.has(e.id) && !E.entDef(L, e.id).line).map(e => {
      const d = E.entDef(L, e.id), n = d.name.replace(/ \(.*\)/, ''), ref = (L.modelRef || {})[e.id], par = ref && ref.links && ref.links[0];
      const fids = ids.filter(f => (L.needs[f] || []).includes(e.id)), pn = par ? E.entDef(L, par).name.replace(/ \(.*\)/, '') : null;
      return { id: 'gen-' + e.id, generated: true, custom: !fids.length, title: par ? `A ${n} is saved, then found again from its ${pn}.` : `Someone looks up a ${n}.`, who: 'eng1', needs: par ? [{ e: e.id, link: par }] : [{ e: e.id }], fids, win: fids.length ? `${n} found where we expected it.` : `${n} found. Nobody asked for it, but there it is.`, lose: `Engineer: I saved a ${n}, but I can't find it again from its ${pn}.`, fix: par ? `A ${n} belongs to its ${pn}: relate them on the card.` : '' };
    });
    const stories = lvl.concat(gen).map(st => {
      const misses = st.needs.map(testAny).filter(Boolean);
      return { st, ok: !misses.length, misses };
    });
    return finishStories(L, S, ents, key, stories);
  };
  /* One need of a data story against the model: null when it holds, else why not. */
  E.needTest = (L, S, n) => {
    const ents = E.ents(L, S), name = id => E.entDef(L, id).name, get = id => ents.find(e => e.id === id);
    const test = n => {
      if (n.no) { const e = get(n.no[0]); return !(e && e.fields.includes(n.no[1])) ? null : `${name(n.no[0])} stores ${SDT.snake(n.no[1])}. ${((L.fieldTraps || {})[n.no[1]] || {}).why || ''}`.trim(); }
      const e = get(n.e);
      if (!e) return `there is no ${name(n.e)}`;
      if (n.f && !e.fields.includes(n.f)) return `${name(n.e)} has no ${SDT.snake(n.f)}`;
      if (n.link && !(e.links.includes(n.link) && get(n.link))) return get(n.link) ? `${name(n.e)} does not belong to ${name(n.link)}` : `there is no ${name(n.link)} for ${name(n.e)} to belong to`;
      if (n.flag === 'unique' && !e.flags.unique) return `${name(n.e)} has no unique key, so two rows can share the same value`;
      if (n.flag && !e.flags[n.flag]) return n.flag === 'contended' ? `${name(n.e)} is not marked contended` : (E.entDef(L, n.e).history ? `${name(n.e)} is one row that gets edited, so earlier versions are lost` : `${name(n.e)} is not marked never edited`);
      return null;
    };
    return test(n);
  };
  /* What the team "runs" for each need when walking a story through the model:
     a query-like line, and whether the model can answer it. */
  E.storyLines = (L, S, st) => {
    const tb = id => E.table(L, S, id), sn = SDT.snake;
    const line = n => {
      if (n.any) { const alts = n.any.map(alt => alt.flatMap(line)); const ok = alts.find(a => a.every(x => !x.miss)); return ok || alts[0]; }
      if (n.no) return [{ sql: `CHECK ${tb(n.no[0])} does not store ${sn(n.no[1])}`, miss: E.needTest(L, S, n) }];
      let sql;
      if (n.link) sql = `SELECT … FROM ${tb(n.e)} JOIN ${tb(n.link)} ON ${tb(n.e)}.${sn(E.fk(n.link))} = ${tb(n.link)}.id`;
      else if (n.f) sql = `SELECT ${sn(n.f)} FROM ${tb(n.e)}`;
      else if (n.flag === 'contended') sql = `UPDATE ${tb(n.e)} SET … WHERE id = ? AND version = ?   -- 2,000 at once`;
      else if (n.flag === 'appendOnly') sql = `INSERT INTO ${tb(n.e)} …   -- history kept, never UPDATE`;
      else sql = `SELECT … FROM ${tb(n.e)}`;
      return [{ sql, miss: E.needTest(L, S, n) }];
    };
    return st.needs.flatMap(line);
  };
  /* Changes made to the blueprint after leaving it: small ones (relationships,
     ordinary fields) are routine in high-level design; big ones (entities,
     design calls, flags) ripple into the API and cost more. */
  E.modelDiff = (L, before, after) => {
    const ids = new Set(before.map(e => e.id).concat(after.map(e => e.id)));
    let minor = 0, major = 0;
    const callF = id => new Set(E.calls(L, id).map(c => c.yes.f).filter(Boolean));
    ids.forEach(id => {
      const a = before.find(e => e.id === id), b = after.find(e => e.id === id);
      if (!a || !b) { major++; return; }
      const cf = callF(id), sym = (x, y) => x.filter(v => !y.includes(v)).length + y.filter(v => !x.includes(v)).length;
      minor += sym(a.links, b.links);
      minor += sym(a.fields.filter(f => !cf.has(f)), b.fields.filter(f => !cf.has(f)));
      major += sym(a.fields.filter(f => cf.has(f)), b.fields.filter(f => cf.has(f)));
      major += sym(Object.keys(a.flags || {}).filter(k => a.flags[k]), Object.keys(b.flags || {}).filter(k => b.flags[k]));
    });
    return { minor, major, days: Math.round((minor * 0.25 + major * 1) * 100) / 100 };
  };
  /* Cost to fix a broken story while still designing (days): relationships and
     ordinary fields are small (0.25); missing entities, design calls and flags
     are big (1). */
  E.storyFixDays = (L, S, st) => {
    const big = n => {
      if (n.any) return n.any.every(alt => alt.some(big));
      if (!E.needTest(L, S, n)) return false;
      const isCall = (e, f) => E.calls(L, e).some(c => c.yes.f === f);
      if (n.no) return isCall(n.no[0], n.no[1]);
      if (!E.ent(L, S, n.e) || (n.link && !E.ent(L, S, n.link))) return true;
      if (n.flag) return true;
      if (n.f) return isCall(n.e, n.f);
      return false;
    };
    const failing = st.needs.filter(n => n.any ? n.any.every(alt => alt.some(x => E.needTest(L, S, x))) : E.needTest(L, S, n));
    return failing.some(big) ? 1 : failing.length ? 0.25 * failing.length : 0;
  };
  /* The foundation: every launch feature has its nouns, and every design call
     on the table has an answer (right or wrong is for the stories to tell). */
  /* Why the entities cannot hold a requirement, in words a player can act on, and what to change.
     null when the model is fine for it. A missing entity, or the first failing story that breaks it. */
  E.modelFix = (L, S, fid, sc) => {
    if (!S.model || !(S.model.ents || S.model.slots)) return null;
    const nm = id => E.entDef(L, id).name.replace(/ \(.*\)/, '');
    const miss = (L.needs[fid] || []).filter(id => !E.ent(L, S, id));
    if (miss.length) return { why: `The blueprint has no ${miss.map(nm).join(' or ')} entity to keep this in`, fix: `Add ${miss.map(nm).join(' and ')} to the blueprint.`, ents: miss };
    sc = sc || E.storyCheck(L, S);
    if (!sc.breaks.has(fid)) return null;
    const r = sc.stories.find(x => !x.ok && x.st.breaks === fid);
    if (!r) return { why: 'The blueprint cannot hold it yet', fix: '' };
    const miss0 = String(r.misses[0] || '').replace(/^./, c => c.toUpperCase()).replace(/\.$/, '');
    return { why: `The blueprint cannot hold it: ${miss0}`, fix: r.st.fix || '', story: r.st.id || r.st.title, title: r.st.title };
  };
  /* Interview prep's typed core entities: read what the player meant.
     Order: exact name or id, a word people said for it (level nouns, `aka`),
     a common synonym, a typo (edit distance), then a known name inside a
     compound ("FileMetadata" → File). Returns { d, via } or null. */
  E.norm = t => String(t || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '').replace(/ies$/, 'y').replace(/(ss)$/, '$1').replace(/([^s])s$/, '$1');
  const SYN = { account: ['user', 'patient'], customer: ['user', 'patient'], member: ['user'], person: ['user', 'patient'], people: ['user', 'patient'], profile: ['user', 'patient'], shopper: ['user'], buyer: ['user'], owner: ['user'], uploader: ['user'], creator: ['user'],
    url: ['link'], shorturl: ['link'], shortlink: ['link'], shortcode: ['link'], urlmapping: ['link'], mapping: ['link'], redirect: ['link', 'click'], visit: ['click'], hit: ['click'], analytic: ['click'], clickevent: ['click'],
    document: ['file'], doc: ['file'], upload: ['file'], filemetadata: ['file'], metadata: ['file'], blob: ['file'], permission: ['share'], acl: ['share'], sharing: ['share'], access: ['share'], collaborator: ['share'], directory: ['folder'], dir: ['folder'], workspace: ['folder'], revision: ['version'], part: ['chunk'], block: ['chunk'], segment: ['chunk'], client: ['device'], laptop: ['device'], phone: ['device'],
    purchase: ['order'], checkout: ['order'], transaction: ['payment'], charge: ['payment'], paymentattempt: ['payment'], basket: ['cart'], lineitem: ['orderitem', 'cartitem'], variant: ['sku'], stock: ['inventory'], inventory: ['inventory'], release: ['drop'], launch: ['drop'], sneaker: ['product'], shoe: ['product'], item: [], delivery: ['shipment'], parcel: ['shipment'],
    rx: ['prescription'], erx: ['prescription'], script: ['prescription'], medication: ['drug'], medicine: ['drug'], med: ['drug'], doctor: ['prescriber'], physician: ['prescriber'], clinician: ['prescriber'], store: ['pharmacy'], insurance: ['plan', 'coverage'], insurer: ['plan'], policy: ['coverage'], price: ['pricecard', 'priceoption'], quote: ['priceoption'], text: ['notification'], sms: ['notification'], message: ['notification'], alert: ['notification'], generic: ['alternative'], manufacturercoupon: ['program'], copaycard: ['program'] };
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  E.matchEntity = (L, typed) => {
    const v = E.norm(typed); if (!v) return null;
    const keys = L.entities.map(d => ({ d, own: [E.norm(d.name), E.norm(d.id)], said: (L.nouns || []).filter(n => n.ent === d.id && !n.alt && !n.line).map(n => E.norm(n.word)).concat((d.aka || []).map(E.norm)) }));
    let k = keys.find(x => x.own.includes(v)); if (k) return { d: k.d, via: 'name' };
    k = keys.find(x => x.said.includes(v)); if (k) return { d: k.d, via: 'said' };
    for (const c of (SYN[v] || [])) { k = keys.find(x => x.own.includes(c) || x.said.includes(c)); if (k) return { d: k.d, via: 'synonym' }; }
    let best = null; keys.forEach(x => x.own.concat(x.said).forEach(w => { if (w.length < 4) return; const dist = lev(v, w); if (dist <= (w.length > 6 ? 2 : 1) && (!best || dist < best.dist)) best = { d: x.d, dist }; }));
    if (best) return { d: best.d, via: 'typo' };
    k = keys.slice().sort((a, b) => Math.max(...b.own.map(w => w.length)) - Math.max(...a.own.map(w => w.length))).find(x => x.own.some(w => w.length >= 4 && v.includes(w)));
    if (k) return { d: k.d, via: 'compound' };
    return null;
  };
  /* Hello Interview's answer for a step: the handful that is enough, built from
     the level (core requirements of this world, the non-functional targets that
     matter, the entities those requirements need, their endpoints, the
     reference boxes). A level can override any step with L.hiAnswer[step]
     ({ intro, items }). `got` says how much of it the player's design covers. */
  E.hiAnswer = (L, S, step) => {
    const o = (L.hiAnswer || {})[step]; if (o) return Object.assign({ items: [] }, o);
    const core = L.features.filter(f => E.feature(L, S, f.id).kind === 'core'), kept = E.scopeIds(L, S), lc = t => t.charAt(0).toLowerCase() + t.slice(1);
    const entName = id => (E.entDef(L, id).name || id).replace(/ \(.*\)/, '');
    if (step === 'scope') return { intro: 'Hello Interview\'s advice: name the top three or so core requirements, and say the rest are out of scope. That is a complete answer.', lead: 'Users should be able to:', items: core.map(f => f.fr), got: core.filter(f => kept.includes(f.id)).length, of: core.length, gotText: n => `You put ${n} of the ${core.length} core requirements above the line.` };
    if (step === 'invest') {
      const want = (L.nfrKey || []).filter(k => k.want && k.want.length).slice(0, 4), bad = (L.nfrKey || []).filter(k => k.bad).slice(0, 1);
      const line = k => { const [fid, qid] = k.cell.split('|'), q = (L.qualities || []).find(x => x.id === qid), f = L.features.find(x => x.id === fid); if (!q || !f) return null; return 'The system should ' + q.nfr.replace('{f}', lc(f.title)).replace('{t}', q.tiers[(k.want ? k.want[0] : 1) - 1]) + '.'; };
      const chosen = want.filter(k => { const t = (S.invest && S.invest.cells || {})[k.cell] || 0; return t && k.want.includes(t); }).length;
      return { intro: 'Hello Interview\'s advice: three to five non-functional requirements, each with a number and only where it matters for this system.', items: want.map(line).filter(Boolean), also: bad.map(k => 'Not needed: ' + k.why), got: chosen, of: want.length, gotText: n => `Your targets match ${n} of these ${want.length}.` };
    }
    if (step === 'model') {
      const ids = [...new Set(core.flatMap(f => L.needs[f.id] || []))];
      return { intro: 'Hello Interview\'s advice: a short bulleted list of the core entities, about two minutes. Fields come later.', lead: 'Core entities:', items: ids.map(entName), got: ids.filter(id => E.ent(L, S, id)).length, of: ids.length, gotText: n => `Your list has ${n} of these ${ids.length}.` };
    }
    if (step === 'api') {
      const coreIds = core.map(f => f.id), eps = ((L.api || {}).reference || []).filter(ep => coreIds.includes(ep.fid));
      return { intro: 'Hello Interview\'s advice: one endpoint per core requirement, named in REST style, with the caller\'s identity from the auth token.', items: eps.map(ep => E.epLine(L, ep)) };
    }
    if (step === 'build') {
      const lay = (L.layouts || {}).full || { items: [] }, kinds = [...new Set(lay.items.map(i => i[1]))];
      return { intro: 'Hello Interview\'s advice: a simple design that satisfies each core requirement, walked through one by one, before any deep dives.', lead: 'The boxes:', items: [kinds.map(k => SDT.skinName(k, true)).join(', ')].concat(core.map(f => `Walk "${f.title}" through them.`)) };
    }
    return null;
  };
  E.foundation = (L, S) => {
    const feats = E.buildable(L, S), covered = feats.filter(id => (L.needs[id] || []).every(n => E.ent(L, S, n)));
    const calls = E.ents(L, S).flatMap(e => E.calls(L, e.id).map(c => ({ e: e.id, c, a: (e.calls || {})[c.id] })));
    const hist = E.ents(L, S).filter(e => E.entDef(L, e.id).history).map(e => ({ e: e.id, a: e.hist || (e.flags.appendOnly ? 'each' : null) }));
    const answered = calls.filter(x => x.a).length + hist.filter(x => x.a).length, total = calls.length + hist.length;
    const links = E.ents(L, S).reduce((t, e) => t + e.links.length, 0);
    return { feats: feats.length, covered: covered.length, uncovered: feats.filter(id => !covered.includes(id)), answered, total, links, laid: covered.length === feats.length && answered === total && feats.length > 0 };
  };
  const finishStories = (L, S, ents, key, stories) => {
    const byId = Object.fromEntries(stories.map(r => [r.st.id, r]));
    const penalties = stories.filter(r => !r.ok && r.st.fail).map(r => r.st.fail);
    const seen = new Set();
    ents.forEach(e => e.fields.forEach(f => { const t = (L.fieldTraps || {})[f]; if (t && t.penalty && !seen.has(f)) { seen.add(f); penalties.push(t.penalty); } }));
    const breaks = new Set(stories.filter(r => !r.ok && r.st.breaks).map(r => r.st.breaks));
    const out = { stories, byId, penalties, breaks, ok: id => !byId[id] || byId[id].ok };
    if (storyCache.size > 200) storyCache.clear();
    storyCache.set(key, out);
    return out;
  };
  /* Make one story pass the way the reference model would (for what-ifs). */
  E.fixStory = (L, S, st) => {
    const ents = E.ents(L, S);
    const get = id => { let e = ents.find(x => x.id === id); if (!e) { e = { id, fields: [], links: [], flags: {} }; ents.push(e); } return e; };
    st.needs.map(n => n.any ? n.any[0] : [n]).flat().forEach(n => {
      if (n.no) { const e = ents.find(x => x.id === n.no[0]); if (e) e.fields = e.fields.filter(f => f !== n.no[1]); return; }
      const e = get(n.e);
      if (n.f && !e.fields.includes(n.f)) e.fields.push(n.f);
      if (n.link) { get(n.link); if (!e.links.includes(n.link)) e.links.push(n.link); }
      if (n.flag) e.flags[n.flag] = true;
    });
  };
  /* Single-story walk-throughs (Entities): cheaper each, dearer in bulk than the full run. */
  E.oneRuns = S => (S.model && S.model.oneRuns) || 0;
  E.audits = S => (S.model && S.model.audits) || 0;
  E.validationRuns = S => ((S.model && S.model.runs) || 0) + ((S.api && S.api.runs) || 0);

  /* ---------- scope ---------- */
  E.feature = (L, S, id) => {
    const f = Object.assign({}, L.features.find(x => x.id === id));
    Object.keys(L.world || {}).forEach(k => { const o = E.worldOpt(L, S, k); if (o && o.features && o.features[id]) Object.assign(f, o.features[id]); });
    E.questions(L, S).forEach(q => {
      if (!E.asked(S, q.id)) return;
      if (q.effect.days && q.effect.days[id] != null) f.days = q.effect.days[id];
      if (q.effect.notNeeded && q.effect.notNeeded.includes(id)) f.notNeeded = true;
      if (q.effect.needed && q.effect.needed.includes(id)) f.needed = true;
    });
    return f;
  };
  /* Functional requirements are dealt per game: every requirement that is not a
     trap (core, ok and nice, as this world sees them), plus a random two thirds
     of the traps (at least two), in a random order. Nothing about the order or
     the set says which belong above the line. Made once, in the meeting
     (E.deal); states without a deal (scenarios, calibration) show everything. */
  E.deal = (L, S) => {
    const ids = L.features.map(f => f.id);
    if (S.scope.deal && ids.every(id => S.scope.deal.order.includes(id))) return S.scope.deal;
    const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const traps = sh(ids.filter(id => E.feature(L, S, id).kind === 'trap' && !S.scope.placed[id]));
    const keep = Math.min(traps.length, Math.max(2, Math.ceil(traps.length * 2 / 3)));
    S.scope.deal = { order: sh(ids), hide: traps.slice(keep), tint: Math.floor(Math.random() * 8) };
    return S.scope.deal;
  };
  /* The requirements this game shows, in its order: the deal, plus anything already placed. */
  E.dealt = (L, S) => {
    const d = S.scope.deal; if (!d) return L.features;
    return d.order.map(id => L.features.find(f => f.id === id)).filter(f => f && (!d.hide.includes(f.id) || S.scope.placed[f.id]));
  };
  E.features = (L, S) => L.features.map(f => E.feature(L, S, f.id));
  /* ---------- questions ---------- */
  E.qPhase = q => q.phase || 'scope';
  E.qUseful = q => q.useful != null ? q.useful : !!((q.effect && (q.effect.days || q.effect.notNeeded || q.effect.needed || q.effect.reveal || q.effect.hints)));
  E.asked = (S, id) => (S.scope.asked || []).includes(id);
  /* The answer key for one promise cell, if a question you asked revealed it. */
  E.hint = (L, S, cell) => {
    L = E.W(L, S);
    const q = E.questions(L, S).find(x => E.asked(S, x.id) && x.effect.hints && x.effect.hints.includes(cell));
    if (!q) return null;
    const k = L.nfrKey.find(x => x.cell === cell); if (!k) return null;
    const qual = L.qualities.find(x => x.id === cell.split('|')[1]);
    const t = S.invest.cells[cell] || 0;
    const ok = k.want ? k.want.includes(t) : !(k.bad || []).includes(t);
    const aim = k.want ? k.want.map(i => qual.tiers[i - 1]).join(' or ') : 'anything but ' + (k.bad || []).map(i => qual.tiers[i - 1]).join(', ');
    return { q, ok, aim, why: k.why };
  };
  /* What each question did for you, or what the team assumed without it.
     Neutral by design: skipping a question is fine if you guessed well. */
  E.questionReview = (L, S) => {
    L = E.W(L, S);
    const scope = E.scopeIds(L, S);
    const fitCell = cell => { const k = L.nfrKey.find(x => x.cell === cell); if (!k) return true; const t = S.invest.cells[cell] || 0; return k.want ? k.want.includes(t) : !(k.bad || []).includes(t); };
    return E.questions(L, S).map(q => {
      const asked = E.asked(S, q.id), useful = E.qUseful(q), ef = q.effect || {};
      let tone = 'neutral', text;
      if (asked && !useful) text = SDT.isPrep && SDT.isPrep() ? 'Nothing in the design changed. In an interview, that question used time you could spend on the design.' : `Nothing in the design changed. That cost ${L.questionDays} day.`;
      else if (asked) { tone = 'good'; text = q.gain || q.a; }
      else if (!useful) { tone = 'good'; text = 'Skipped, and it would not have changed anything.'; }
      else {
        const misses = [];
        Object.entries(ef.days || {}).forEach(([id, d]) => { if (scope.includes(id)) { const f = L.features.find(x => x.id === id); misses.push(`${f.title} was planned at ${f.days} days instead of ${d}${q.ifNot ? ` (${q.ifNot.toLowerCase()})` : ''}`); } });
        (ef.notNeeded || []).forEach(id => { if (scope.includes(id)) misses.push(`${L.features.find(x => x.id === id).title} shipped, but the CEO never wanted it`); });
        (ef.needed || []).forEach(id => { if (!scope.includes(id)) misses.push(`${L.features.find(x => x.id === id).title} was binned, but this game it was needed (${q.a})`); });
        const cells = (ef.hints || []).filter(c => scope.includes(c.split('|')[0]));
        const wrong = cells.filter(c => !fitCell(c));
        if (wrong.length) misses.push(`${wrong.length} promise${wrong.length > 1 ? 's were' : ' was'} set without knowing: ${q.a}`);
        if (misses.length) { tone = 'miss'; text = misses.join('. ') + '.'; }
        else { tone = 'good'; text = 'Skipped, and you got it right anyway.'; }
      }
      if (q.world && !asked && tone !== 'miss') text += ` This game's answer: ${q.a}`;
      return { q, asked, useful, tone, text };
    });
  };
  E.inScope = (S, id) => S.scope.placed[id] === 'road';
  E.scopeIds = (L, S) => L.features.filter(f => E.inScope(S, f.id)).map(f => f.id);
  E.buildable = (L, S) => E.scopeIds(L, S).filter(id => (L.features.find(f => f.id === id) || {}).build);

  /* ---------- budgets ---------- */
  E.pointsUsed = (L, S) => Object.entries(S.invest.cells).reduce((t, [cell, tier]) => {
    if (!tier) return t;
    const q = L.qualities.find(x => x.id === cell.split('|')[1]);
    return t + (q ? q.cost[tier - 1] : 0);
  }, 0);
  /* Proven requirements. A must-ship story that passed a run on the current model
     proves the entities it actually exercises, for the requirements it comes from.
     A proven requirement builds faster: the team is not guessing at the data. A
     story that joins four tables proves more than one that reads one. */
  E.storyEnts = st => [...new Set(st.needs.flatMap(n => n.no ? [] : n.any ? n.any[0].flatMap(x => [x.e, x.link]) : [n.e, n.link]).filter(Boolean))];
  E.proof = (L, S) => {
    const m = S.model || {}, must = m.must || {}, ver = m.verified || {}, cur = JSON.stringify(m.ents || []), rate = L.proofBonus == null ? 0.1 : L.proofBonus;
    if (!Object.keys(must).length) return { features: [], saved: 0 };
    const good = E.storyCheck(L, S).stories.filter(r => { const k = r.st.id || r.st.title; return r.ok && must[k] && ver[k] === cur; });
    const features = E.scopeIds(L, S).map(f => {
      /* A table proven by a story that also walks a join counts fully; one only read on its own counts half. */
      const need = L.needs[f] || [], w = e => Math.max(0, ...good.filter(r => (r.st.fids || []).includes(f) && E.storyEnts(r.st).includes(e)).map(r => E.storyEnts(r.st).length > 1 ? 1 : 0.5));
      const pts = need.reduce((t, e) => t + w(e), 0), frac = need.length ? pts / need.length : 0, days = E.feature(L, S, f).days;
      return { id: f, frac, covered: pts, of: need.length, saved: Math.round(days * rate * frac * 10) / 10 };
    });
    return { features, saved: Math.round(features.reduce((t, x) => t + x.saved, 0) * 10) / 10 };
  };
  /* API journeys. A shopper walks the features in order; at each one, every
     need of that feature calls the endpoint that serves it. The walk stops at the
     first need with no endpoint (or a broken one). Risks on the endpoints it
     called are what launch day will find; a run is where they come to light. */
  E.apiOneRuns = S => (S.api && S.api.oneRuns) || 0;
  /* Checks that fail cost debugging time on top of the run: the team stops to find
     out why. Getting it right first time keeps checks cheap. */
  E.buildRuns = S => (S.build && S.build.peakRuns) || 0;
  E.failRuns = S => ((S.model && S.model.failRuns) || 0) + ((S.api && S.api.failRuns) || 0) + ((S.build && S.build.failRuns) || 0);
  E.failItems = S => ((S.model && S.model.failItems) || 0) + ((S.api && S.api.failItems) || 0);
  E.failDays = (L, S) => { const v = L.validate || {}, f = v.fail || {}, one = (v.one || {}).days || 0; return (E.failRuns(S) * Math.max(0, (f.days || one) - one) + E.failItems(S) * (f.perItem || 0)) * E.pen(L); };
  /* What an endpoint does, without the workbench's labels (name, path tiles, reply fields). */
  E.epCore = ep => { if (!ep) return ep; const o = {}; Object.keys(ep).sort().forEach(k => { if (!['name', 'segs', 'resp', 'out', 'goal', 'bodySet', 'outSet', 'codeSet', 'auto'].includes(k)) o[k] = ep[k]; }); return o; };
  E.apiSnap = (L, S) => JSON.stringify([(S.api.eps || []).map(E.epCore), E.buildable(L, S), (S.model && S.model.ents) || null]);
  /* What one requirement's run depends on: the endpoints answering its calls, and the
     model. Editing another endpoint leaves this requirement's last run standing. */
  E.apiSnapFor = (L, S, fid) => {
    const ac = E.apiCheck(L, S), ops = L.api.ops.filter(o => o.fid === fid);
    return JSON.stringify([ops.map(o => { const i = ac ? ac.served[o.id] : null; return i == null ? null : E.epCore(S.api.eps[i]); }), E.inScope(S, fid), (S.model && S.model.ents) || null]);
  };
  E.journeyRun = (L, S, j) => {
    const ac = E.apiCheck(L, S), steps = [];
    if (!ac) return { ok: false, steps, risks: [] };
    for (const st of j.steps) {
      const fid = st.split('|').find(id => E.inScope(S, id) && E.buildable(L, S).includes(id));
      const f0 = L.features.find(x => x.id === st.split('|')[0]) || {};
      if (!fid) { steps.push({ fid: f0.id, calls: [{ need: `${f0.title} is not above the line`, line: '—', code: 'missing', bad: true }], bad: true, fix: `${f0.title} was left below the line, so nothing can serve it. That is a requirements call, made back in Requirements.` }); return { ok: false, steps, risks: [] }; }
      const calls = [];
      for (const op of L.api.ops.filter(o => o.fid === fid)) {
        const i = ac.served[op.id];
        if (i == null) {
          const br = ac.issues.find(x => x.op === op.id && x.sev === 'break');
          calls.push({ need: op.need, line: br && br.i != null ? E.epLine(L, S.api.eps[br.i]) : '???', code: br && br.i != null ? 'fails' : 404, bad: true, why: br ? br.text : `nothing lets ${op.need.charAt(0).toLowerCase() + op.need.slice(1)}` });
          steps.push({ fid, calls, bad: true, fix: op.call ? `${SDT.word('Many')} need to ${op.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase()}. In this style that is something like ${op.call}.` : '' });
          return { ok: false, steps, risks: steps.flatMap(s => s.calls.filter(c => c.risk).map(c => c.risk)) };
        }
        const ep = S.api.eps[i], rs = ac.issues.filter(x => x.op === op.id && x.sev === 'risk');
        calls.push({ need: op.need, line: E.epLine(L, ep), code: E.isRpc(ep) ? 'OK' : (ep.codes || [200]).find(c => c < 400) || 200, i, risk: rs[0] ? rs[0].text : null, risks: rs.map(x => x.text) });
      }
      steps.push({ fid, calls });
    }
    const risks = steps.flatMap(s => s.calls.flatMap(c => c.risks || []));
    return { ok: true, steps, risks, clean: !risks.length };
  };
  /* A requirement (or, in older saves, a must-ship journey) verified on the API as it is proves the features it walks:
     the team builds against a contract that is known to chain. Clean runs only. Every verified requirement counts; the API has no must-ship mark any more. */
  E.apiProof = (L, S) => {
    const a = S.api || {}, must = a.must || {}, ver = a.verified || {}, cur = E.apiSnap(L, S), rate = L.apiProofBonus == null ? 0.05 : L.apiProofBonus;
    const keys = [...new Set([...Object.keys(must), ...Object.keys(ver)])];
    if (!keys.length) return { features: [], saved: 0 };
    const fids = new Set();
    /* Must-ship keys are requirement ids (Game focus workbench) or, in older saves, journey names. */
    keys.forEach(k => { const isJ = (L.journeys || []).some(x => x.name === k); if (ver[k] !== (isJ ? cur : E.apiSnapFor(L, S, k))) return; const j = (L.journeys || []).find(x => x.name === k) || { steps: [k] }; const r = E.journeyRun(L, S, j); if (r.ok && r.clean) r.steps.forEach(s => fids.add(s.fid)); });
    const features = [...fids].map(f => ({ id: f, saved: Math.round(E.feature(L, S, f).days * rate * 10) / 10 }));
    return { features, saved: Math.round(features.reduce((t, x) => t + x.saved, 0) * 10) / 10 };
  };
  E.slotsFilled = S => (S.model.ents || (S.model.slots || []).filter(Boolean)).length;
  E.endpointDays = (L, S) => Math.round((S.api.eps || []).reduce((t, ep) => t + ((L.api && L.api.styles && L.api.styles[E.isRpc(ep) ? 'rpc' : 'rest'].epDays) || (L.api && L.api.epDays) || 0.5), 0) * 100) / 100;
  E.days = (L, S) => {
    const feat = E.scopeIds(L, S).reduce((t, id) => t + E.feature(L, S, id).days, 0);
    const q = S.scope.asked.length * L.questionDays;
    const build = S.build.items.reduce((t, b) => t + (SDT.componentStats(b.kind).days || 0), 0);
    const parts = { features: feat, questions: q, entities: E.slotsFilled(S) * (L.entityDays || 1), validation: E.validationRuns(S) * ((L.validate || {}).days || 0) + E.oneRuns(S) * (((L.validate || {}).one || {}).days || 0) + E.audits(S) * (((L.validate || {}).audit || {}).days || 0) + (E.apiOneRuns(S) + E.buildRuns(S)) * (((L.validate || {}).one || {}).days || 0) + E.failDays(L, S), api: E.endpointDays(L, S), build, rework: S.rework };
    parts.deep = E.dives(S) * (L.diveDays || 0.25) + E.reviews(S) * ((L.review || {}).days || 0.25);
    /* API help: a paid review (nudges) and outsourcing (someone else builds the reference API). */
    parts.apiHelp = E.apiReviews(S) * E.apiHelp(L).review.days + (E.outsourced(S) ? E.apiHelp(L).outsource.days : 0) + E.apiEpReviews(S) * E.apiHelp(L).epReview.days + E.apiEpSolves(S) * E.apiHelp(L).epSolve.days + E.modelReviews(S) * E.modelHelp(L).review.days + (E.modelOutsourced(S) ? E.modelHelp(L).outsource.days : 0);
    parts.proven = -E.proof(L, S).saved;
    parts.provenApi = -E.apiProof(L, S).saved;
    const work = Object.values(parts).reduce((a, b) => a + b, 0);
    parts.work = work;
    parts.total = Math.round(E.finish(L, S, work) * 10) / 10;
    /* Timed mode: once the clock passes the deadline, launch slips with it, day by day. */
    const clock = E.clockDay ? E.clockDay(L, S) : 0, dlDay = E.W(L, S).days || L.days;
    if (clock > dlDay && clock > parts.total) { parts.waiting = Math.round((clock - parts.total) * 10) / 10; parts.total = Math.round(clock * 10) / 10; }
    parts.ramp = 0;
    return parts;
  };
  E.pointSpend = (L, S) => { const u = E.pointsUsed(L, S), over = Math.max(0, u - L.points); return (u - over) * L.pointCost + over * L.pointCost * (L.overPointCost || 1); };
 E.apiHelp = L => ({ review: Object.assign({ cost: 750, days: 0.25 }, ((L.api || {}).help || {}).review), outsource: Object.assign({ cost: 6000, days: 1 }, ((L.api || {}).help || {}).outsource),
    /* Help for one endpoint: a short review of it, or a senior engineer configures it for you (someone else's design: max two stars). */
    epReview: Object.assign({ cost: 250, days: 0.1 }, ((L.api || {}).help || {}).epReview), epSolve: Object.assign({ cost: 1500, days: 0.25 }, ((L.api || {}).help || {}).epSolve) });
  E.apiEpReviews = S => (S.api && S.api.epReviews) || 0;
  E.apiEpSolves = S => (S.api && S.api.epSolves) || 0;
  E.apiReviews = S => (S.api && S.api.reviews) || 0;
  E.outsourced = S => !!(S.api && S.api.outsourced);
  /* Core entities help: the same two offers as the API (a review of nudges, or someone else's reference model). */
  E.modelHelp = L => ({ review: Object.assign({ cost: 750, days: 0.25 }, (L.modelHelp || {}).review), outsource: Object.assign({ cost: 5000, days: 1 }, (L.modelHelp || {}).outsource) });
  E.modelReviews = S => (S.model && S.model.reviews) || 0;
  E.modelOutsourced = S => !!(S.model && S.model.outsourced);
  E.anyOutsourced = S => E.outsourced(S) || E.modelOutsourced(S) || E.apiEpSolves(S) > 0;
  E.spent = (L, S) => E.apiReviews(S) * E.apiHelp(L).review.cost + (E.outsourced(S) ? E.apiHelp(L).outsource.cost : 0) + E.apiEpReviews(S) * E.apiHelp(L).epReview.cost + E.apiEpSolves(S) * E.apiHelp(L).epSolve.cost + E.modelReviews(S) * E.modelHelp(L).review.cost + (E.modelOutsourced(S) ? E.modelHelp(L).outsource.cost : 0) + E.reviews(S) * ((L.review || {}).cost || 1000) + E.pointSpend(L, S) + E.validationRuns(S) * ((L.validate || {}).cost || 0) + E.oneRuns(S) * (((L.validate || {}).one || {}).cost || 0) + E.audits(S) * (((L.validate || {}).audit || {}).cost || 0) + (E.apiOneRuns(S) + E.buildRuns(S)) * (((L.validate || {}).one || {}).cost || 0) + (L.team ? E.hires(L, S) * L.team.hireFee : 0) +
    S.build.items.reduce((t, b) => t + (SDT.componentStats(b.kind).cost || 0), 0);
  /* Planned launch: work so far plus an estimate for phases not done yet. */
  /* Follow-on work your scope implies in phases you haven't done yet:
     one day per entity it needs, one per endpoint, and for the build a gateway
     and edge, a little ops, and a service plus a store per service it needs. */
  E.estimate = (L, S) => {
    const ids = E.buildable(L, S);
    if (!ids.length) return 0;
    let est = 0;
    const order = (SDT.ui && SDT.ui.phases ? SDT.ui.phases() : null) || ['scope', 'invest', 'model', 'api', 'build'];
    const ahead = id => (S.phase || 0) <= order.indexOf(id);   // a phase you have passed adds no estimate
    if (ahead('model') && !E.slotsFilled(S)) est += E.neededEnts(L, S).length * (L.entityDays || 1);
    if (ahead('api') && !(S.api.eps || []).length) est += E.refEps(L, S).length * ((L.api && L.api.epDays) || 0.5);
    if (ahead('build') && !S.build.items.length) {
      const f = E.forecast(L, S);
      if (f) est += f.days;
      else {
        const svcs = new Set(ids.map(id => L.features.find(f => f.id === id).build.svc));
        const extras = new Set(ids.map(id => L.features.find(f => f.id === id).build.better).filter(Boolean));
        est += 3 + svcs.size * 3 + extras.size;
      }
    }
    return est;
  };
  E.plan = (L, S) => {
    L = E.W(L, S);
    const d = E.days(L, S), est = E.estimate(L, S);
    const launch = Math.round(E.finish(L, S, d.work + est) * 10) / 10;
    return { launch, firm: d.total, estimate: Math.round((launch - d.total) * 10) / 10, deadline: L.days, late: Math.max(0, Math.ceil(launch) - L.days), early: Math.max(0, L.days - Math.ceil(launch)) };
  };
  /* Catching up: the scope screen measures with the starting team, but the
     player sets the team in Staff (engineers count from day 0). The best
     launch day any team could reach, and the smallest team that gets there. */
  /* Quick mode picks the team for you: the size and manager that earn the most,
     with the right number staying after launch. */
  /* Who stays after launch, set for you: the number that earns the most. */
  E.keepBest = (L, S) => {
    const t = E.team(L, S); let best = null;
    for (let k = 1; k <= t.size; k++) { const c = JSON.parse(JSON.stringify(S)); c.launch = null; c.team.keep = k; const p = E.season(L, c).profit; if (!best || p > best.p) best = { p, k }; }
    return best ? best.k : E.bestKeep(L, S);
  };
  E.autoTeam = (L, S) => {
    if (!L.team) return null;
    const tm = L.team; let best = null;
    for (let n = 1; n <= tm.max; n++) for (let m = 0; m <= Math.min(1, tm.mgrSalary ? (tm.mgrMax || 1) : 0); m++) {
      const c = JSON.parse(JSON.stringify(S)); c.launch = null; c.team = { size: n, mgr: m, joins: [], keep: null };
      c.team.keep = E.bestKeep(L, c);
      const p = E.season(L, c).profit;
      if (!best || p > best.p) best = { p, team: c.team };
    }
    const out = Object.assign({ auto: true }, best.team), c = JSON.parse(JSON.stringify(S)); c.team = out; out.keep = E.keepBest(L, c);
    return out;
  };
  /* Quick mode picks the top 3 non-functional requirements for you: from the
     promises that matter for the functional requirements you kept, the three
     that add the most to the best design's forecast, chosen one at a time. */
  E.autoPromises = (L, S) => {
    const W = E.W(L, S), ids = E.buildable(L, S);
    const cands = (W.nfrKey || []).filter(k => k.want && ids.includes(k.cell.split('|')[0])).map(k => ({ cell: k.cell, tier: k.want[0], why: k.why }));
    const chosen = {}, picked = [];
    for (let n = 0; n < 3; n++) {
      const base = (E.forecast(L, S, chosen) || {}).profit || 0;
      let best = null;
      cands.filter(c => !chosen[c.cell]).forEach(c => { const f = E.forecast(L, S, Object.assign({}, chosen, { [c.cell]: c.tier })); const g = f ? f.profit - base : -Infinity; if (!best || g > best.g) best = Object.assign({ g }, c); });
      if (!best) break;
      chosen[best.cell] = best.tier; picked.push(best);
    }
    return { cells: chosen, picked };
  };
  E.catchUp = (L, S) => {
    if (!L.team) return null;
    const W = E.W(L, S), tm = L.team, t0 = E.team(L, S), out = [];
    for (let n = t0.size; n <= tm.max; n++) for (let m = 0; m <= Math.min(1, tm.mgrMax || 0); m++) {
      const c = Object.assign({}, S, { team: { size: n, mgr: m, joins: [], keep: t0.keep } });
      out.push({ size: n, mgr: m, day: E.plan(L, c).launch, hires: n - tm.start + m });
    }
    const best = Math.min(...out.map(o => o.day));
    const fit = out.filter(o => o.day <= Math.max(best + 1, W.days)).sort((a, b) => a.hires - b.hires || a.day - b.day)[0];
    const pick = fit || out.find(o => o.day === best);
    const fastest = out.filter(o => o.day === best).sort((a, b) => a.hires - b.hires)[0];
    return Object.assign({}, pick, { best, fastest, reaches: Math.ceil(pick.day) <= W.days, recruit: (pick.size - tm.start) * (tm.hireFee || 0) + pick.mgr * (tm.hireFee || 0), perDay: (pick.size - tm.start) * tm.salary + pick.mgr * (tm.mgrSalary || tm.salary) });
  };
  /* What launching late costs, roughly: the investors' penalty, sales lost
     while closed, and salaries paid while still building. */
  E.lateCost = (L, S, late) => {
    if (!late || late <= 0) return 0;
    const W = E.W(L, S);
    return Math.round(W.latePenalty + late * ((W.dailyRevenue || 0) + E.dailySalary(L, S)));
  };
  /* Ways to catch up, each priced in days. */
  const leverCache = new Map();
  E.levers = (L, S) => {
    const key = JSON.stringify([L.id, S.scope, S.team, S.model, S.api && S.api.eps, S.build && S.build.items.length, S.world, S.phase]);
    if (leverCache.has(key)) return leverCache.get(key);
    if (leverCache.size > 50) leverCache.clear();
    const r = levers(L, S); leverCache.set(key, r); return r;
  };
  const levers = (L, S) => {
    const W = E.W(L, S), plan = E.plan(L, S), ids = E.scopeIds(L, S);
    const cards = ids.map(id => E.feature(L, S, id)).filter(f => f && f.kind !== 'core').map(f => {
      const placed = Object.assign({}, S.scope.placed, { [f.id]: 'bin' });
      const c = Object.assign({}, S, { scope: Object.assign({}, S.scope, { placed }) });
      return { id: f.id, title: f.title, saves: Math.round((plan.launch - E.plan(L, c).launch) * 10) / 10 };
    }).filter(x => x.saves > 0).sort((a, b) => b.saves - a.saves);
    return { plan, late: plan.late, catchUp: E.catchUp(L, S), cards, lateCost: E.lateCost(L, S, plan.late), entityDays: W.entityDays || 0.5, epDays: (W.api && ((W.api.styles && W.api.styles.rest.epDays) || W.api.epDays)) || 0.5 };
  };
  E.teamCost = (L, S, days) => {
    const T = days == null ? E.plan(L, S).launch : days;
    return Math.round(E.members(L, S).reduce((t, x) => t + E.rate(L, x.role) * Math.max(0, T - x.join), 0));
  };
  /* Before Build, cash also reserves what the planned city will cost, so a
     card's price and the cash it takes always match. */
  E.buildReserve = (L, S) => {
    const order = (SDT.ui && SDT.ui.phases ? SDT.ui.phases() : null) || ['scope', 'invest', 'model', 'api', 'build'];
    if (S.build.items.length || (S.phase || 0) > order.indexOf('build')) return 0;
    const f = E.forecast(L, S); return f ? f.cost : 0;
  };
  E.cashLeft = (L, S) => E.W(L, S).cash - E.spent(L, S) - E.teamCost(L, S) - E.buildReserve(L, S);
  /* Deep dives: how a building is scaled. Scale out (more copies of a stateless
     building), scale up (a bigger size), read replicas (a relational database),
     and redundancy (one zone, across zones, across regions). Untouched buildings
     keep the defaults, which are exactly the old behaviour. */
  E.KNOBS = {
    /* Instances are a plain count, 1 to 8: one by default, one more each time you drop another copy on it. Each extra copy adds a little less (shared limits behind it). */
    inst: { name: 'Instances', how: 'Scale out', opts: ['1', '2', '3', '4', '5', '6', '7', '8'], mult: [1, 2, 3, 4, 5, 6, 7, 8].map(n => Math.round(n * Math.pow(0.95, Math.log2(n)) * 100) / 100), bill: [1, 2, 3, 4, 5, 6, 7, 8] },
    size: { name: 'Size', how: 'Scale up', opts: ['S', 'M', 'L', 'XL'], mult: [1, 1.9, 3.6, 6.8], bill: [1, 2, 4, 8] },
    rep: { name: 'Read replicas', how: 'Copies that serve reads', opts: ['0', '1', '2', '3'], mult: [1, 1.9, 2.8, 3.7], bill: [1, 1.8, 2.6, 3.4] },
    red: { name: 'Redundancy', how: 'Survive a failure', opts: ['One zone', 'Zones', 'Regions'], bill: [1, 1.3, 2.1], avail: [0, 0.3, 0.45] }
  };
  E.knobsFor = kind => {
    const cat = (SDT.get('component', kind) || {}).cat;
    if (cat === 'service' || cat === 'gateway') return ['inst', 'size', 'red'];
    if (kind === 'sql') return ['size', 'rep', 'red'];
    if (cat === 'data' || cat === 'cache') return ['size', 'red'];
    return [];
  };
  /* Dropping another copy of a building onto it: scale it out horizontally.
     Services and gateways get another instance; Azure SQL gets another read
     replica; managed pieces scale on their own. Returns what changed, or why not. */
  E.replicaKnob = kind => { const ks = E.knobsFor(kind); return ks.includes('inst') ? 'inst' : ks.includes('rep') ? 'rep' : null; };
  E.replicas = n => { const k = n && E.replicaKnob(n.kind), c = E.cfg(n); return k === 'inst' ? c.inst + 1 : k === 'rep' ? c.rep + 1 : 1; };
  E.addReplica = (S, id) => {
    const it = S.build.items.find(x => x.id === id); if (!it) return { ok: false, why: 'That component cannot be copied.' };
    const k = E.replicaKnob(it.kind), st = SDT.componentStats(it.kind), nm = E.nodeName(it);
    if (!k) return { ok: false, why: st.cat === 'data' || st.cat === 'cache' ? `${nm} spreads itself across partitions on its own. To give it more room, scale it up in its deep dive.` : `${nm} is managed: it scales out on its own, so one is all you need.` };
    const c = E.cfg(it), max = E.KNOBS[k].opts.length - 1;
    if (c[k] >= max) return { ok: false, why: `${nm} is already at ${E.KNOBS[k].opts[max]} ${k === 'inst' ? 'instances' : 'read replicas'}, the most this design allows.` };
    const mo0 = E.monthlyOf(it), dive = !(S.build.dives || []).includes(id);
    it.cfg = Object.assign({}, it.cfg || {}, { [k]: c[k] + 1 });
    if (!(S.build.dives || []).includes(id)) S.build.dives = (S.build.dives || []).concat([id]);
    return { ok: true, k, n: E.replicas(it), dm: E.monthlyOf(it) - mo0, nm, dive };
  };
  /* What another copy would cost a month, for the place pill (no hidden costs). */
  E.replicaCost = (S, kind) => { const k = E.replicaKnob(kind); if (!k) return null; const it = S.build.items.find(x => x.kind === kind); const n = it || { kind }; const c = E.cfg(n); if (c[k] >= E.KNOBS[k].opts.length - 1) return null; return E.monthlyOf(Object.assign({}, n, { cfg: Object.assign({}, c, { [k]: c[k] + 1 }) })) - E.monthlyOf(n); };
  E.cfg = n => Object.assign({ inst: 0, size: 0, rep: 0, red: 0 }, (n && n.cfg) || {});
  /* How many times the default load a building carries, for reads or writes. */
  E.mult = (n, read) => {
    const c = E.cfg(n), K = E.KNOBS, ks = E.knobsFor(n.kind);
    let m = 1;
    if (ks.includes('inst')) m *= K.inst.mult[c.inst];
    if (ks.includes('size')) m *= K.size.mult[c.size];
    if (ks.includes('rep') && read) m *= K.rep.mult[c.rep];
    return m;
  };
  E.billFactor = n => { const c = E.cfg(n), K = E.KNOBS, ks = E.knobsFor(n.kind); return ks.reduce((t, k) => t * K[k].bill[c[k]], 1); };
  E.monthlyOf = n => Math.round((SDT.componentStats(n.kind).monthly || 0) * E.billFactor(n));
  E.monthly = S => S.build.items.reduce((t, b) => t + E.monthlyOf(b), 0);
  E.dives = S => (S.build && S.build.dives ? S.build.dives.length : 0);
  /* Peak load for a requirement: the busiest of its calls. */
  E.peakLoad = (L, fid) => { const ops = ((L.api && L.api.ops) || []).filter(o => o.fid === fid); const pk = ops.length ? Math.max(...ops.map(o => o.peak != null ? o.peak : 1)) : 1; return Math.max(1, Math.round((L.dropX || 10) * pk)); };
  /* Where the design bends at the peak: every building that carries a working
     requirement's load, with what it carries and the most it is asked for. */
  E.pressure = (L, S) => {
    const ev = E.evaluate(L, S), byId = Object.fromEntries(E.nodes(L, S).map(n => [n.id, n])), out = {};
    E.scopeIds(L, S).forEach(fid => {
      const m = ev.metrics[fid]; if (!m || !m.working || !m.lb) return;
      const load = E.peakLoad(L, fid);
      m.lb.forEach(id => {
        const n = byId[id]; if (!n) return;
        const cap = Math.round(m.base * E.mult(n, m.read) * 10) / 10;
        const o = out[id] || (out[id] = { id, kind: n.kind, cap: Infinity, load: 1, fids: [], knobs: E.knobsFor(n.kind) });
        if (cap / load < o.cap / o.load) { o.cap = cap; o.load = load; o.worst = fid; }
        o.fids.push(fid);
      });
    });
    /* A Microservice running several requirements carries all of their traffic at once. */
    const roleP = f => (L.features.find(x => x.id === f).build || {}).svc;
    Object.values(out).forEach(o => { if (o.kind === E.GENERIC && new Set(o.fids.map(roleP)).size > 1) { o.load = o.fids.reduce((t, f) => t + E.peakLoad(L, f), 0); o.cap = Math.min(...o.fids.map(f => Math.round(ev.metrics[f].base * E.mult(byId[o.id], ev.metrics[f].read) * 10) / 10)); o.worst = o.fids.slice().sort((a, b) => E.peakLoad(L, b) - E.peakLoad(L, a))[0]; } });
    return Object.values(out).map(o => Object.assign(o, { ratio: o.cap / o.load, bends: o.cap < o.load })).sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1));
  };

  /* A paid design review: what a senior engineer would point at, as nudges.
     It names the problem and where to look, and how that kind of problem is
     usually solved, without laying out the design for you. Most serious first. */
  E.reviews = S => (S.build && S.build.reviews) || 0;
  E.review = (L, S) => {
    L = E.W(L, S);
    const ev = E.evaluate(L, S), nodes = E.nodes(L, S), nm = id => E.nodeName(nodes.find(n => n.id === id)), kn = k => SDT.skinName(k, true);
    const title = fid => (L.features.find(f => f.id === fid) || {}).title || fid, out = [];
    const add = (sev, t, n, show) => out.push({ sev, t, n, show });
    E.buildable(L, S).forEach(fid => { const m = ev.metrics[fid]; if (m && !m.working) add(0, `${title(fid)} does not work end to end`, `It stops because ${m.why}. Walk it to see the hop where it stops; every requirement needs a road from ${kn('internet')} to a service and from that service to where its data lives.`, { req: fid }); });
    if (ev.exposed) add(1, `The ${kn('internet').toLowerCase()} reaches a service or database directly`, `Anything customers can call directly is open to every bot on the internet. Designs usually put something in front that checks who is calling and how often.`, { node: 'internet' });
    const gs = E.gauges(L, S, ev).filter(g => E.inScope(S, g.fid) && !g.met);
    gs.forEach(g => {
      const m = ev.metrics[g.fid] || {};
      if (!m.working) return;
      const head = `${g.feature} · ${g.quality.toLowerCase()}: promised ${g.target}, the design gives ${g.actual}`;
      if (g.qid === 'avail') {
        const miss = [];
        if (!m.viaGw) miss.push(`a gateway guarding ${nm(m.svc)}`);
        if (m.read && !m.viaEdge) miss.push(`an edge in front (only reads gain from it, and only if ${kn('internet')} reach it first)`);
        if (!m.monitor) miss.push('monitoring, so failures are caught in minutes');
        if (!m.red) miss.push('spare copies of the components on the path in other zones (a deep dive on each)');
        add(2, head, `Uptime on a path comes from what guards the service and from spare copies when something fails. Not on this path yet: ${miss.join('; ') || 'nothing obvious; check the walk'}.`, { nfr: g.cell });
      } else if (g.qid === 'scale') {
        const low = (m.lb || []).filter(id => Math.round(m.base * E.mult(nodes.find(n => n.id === id), m.read) * 10) / 10 < parseFloat(g.target));
        add(2, head, `${low.map(nm).join(' and ') || 'The path'} cannot carry it. Two ways out: take load off (${m.read ? 'reads repeat, so something that remembers answers helps' : 'writes can wait in line instead of hitting everything at once'}), or give the limiting component more capacity (tap it: How it scales).`, { nfr: g.cell, node: low[0] });
      } else if (g.qid === 'latency') {
        add(2, head, m.read ? `Every read of ${g.feature.toLowerCase()} goes all the way to the database. Answers that many people ask for again and again can be kept closer to them.` : `Every hop adds time. Look at what sits on the path that the call does not need.`, { nfr: g.cell });
      } else if (g.qid === 'consist') {
        add(2, head, m.cacheFront ? `A cache answering these reads serves copies that can be slightly old. Strong consistency means reading the source of truth.` : `Strong consistency needs a store that confirms every write before it answers.`, { nfr: g.cell });
      } else if (g.qid === 'durab') {
        add(2, head, `Durable means the data survives a crash: a database that replicates it, and work that waits in line instead of being lost when a step fails.`, { nfr: g.cell });
      } else if (g.qid === 'security') {
        add(2, head, `Security here is layers in front of the service: something that checks keys and rate limits, and something at the edge that filters attacks before they arrive.`, { nfr: g.cell });
      } else add(2, head, 'Tap the chip to see its path on the map.', { nfr: g.cell });
    });
    E.pressure(L, S).filter(o => o.bends).forEach(o => add(3, `${nm(o.id)} bends at ${SDT.word('peak')}`, `It carries ${o.cap}x and ${title(o.worst)} brings ${o.load}x. Launch day will find this even without a promise. Take load off it, or tap it to see how it scales.`, { node: o.id }));
    ev.unjustified.forEach(id => {
      const k = (nodes.find(n => n.id === id) || {}).kind, st = SDT.componentStats(k);
      if (st.cat === 'edge') add(4, `${nm(id)} is on the map, but no traffic goes through it`, `An edge only helps when it is the first stop: ${kn('internet')} call it, and it calls whatever they used to call first. Roads go from caller to callee.`, { node: id });
      else add(4, `${nm(id)} is on no requirement's path`, `Either connect it where its job is (About it explains the job), or remove it and save ${SDT.money(E.monthlyOf(nodes.find(n => n.id === id)))} a month.`, { node: id });
    });
    /* Deep dive: a read path that dwarfs its write path should scale on its own (level `splitReads { read, write }`). */
    { const sp = L.splitReads, r = sp && ev.metrics[sp.read], w = sp && ev.metrics[sp.write];
      if (r && w && r.working && w.working && r.svc === w.svc) add(4, `${title(sp.read)} and ${title(sp.write)} run on one service`, `${title(sp.read)} sees far more traffic than ${title(sp.write)}. Many designs split them into a read service and a write service so each scales on its own, and a spike in one never slows the other.`, { node: r.svc }); }
    if (ev.shared.length) add(4, `${ev.shared.map(nm).join(', ')} ${ev.shared.length === 1 ? 'is' : 'are'} shared by two services`, 'Two services writing one store couple their releases: a change for one can break the other. Each service usually owns its data.', { node: ev.shared[0] });
    return out.sort((a, b) => a.sev - b.sev);
  };
  /* Pressure points keep a fixed order, the way a call travels, so a card
     never jumps when its numbers change. */
  const rank = o => ({ gateway: 0, service: 1, cache: 2, data: 3 })[(SDT.get('component', o.kind) || {}).cat] ?? 4;

  /* ---------- promise forecast ----------
     What the promises you set will cost to keep. Starts from the level's
     reference city for your scope, tries every mix of optional buildings
     (edge, cache, queue, monitoring, search index) and store types, and keeps
     the cheapest one that keeps the most promises. Then runs the whole season
     on it, assuming the entities and API are done well, for a projected profit.
     Shared buildings make some promises cheap together; conflicting ones
     (a cache for speed vs. strong consistency on the same reads) can't both
     be kept, and the forecast says so. */
  const fcCache = new Map();
  const OPTIONAL = ['edge', 'cache', 'queue', 'monitor', 'searchidx'];
  E.forecast = (L, S, cellsIn) => {
    const ids = E.buildable(L, S);
    const lay = L.layouts && L.layouts[L.reference || 'full'];
    if (!ids.length || !lay) return null;
    const cells = {}; Object.entries(cellsIn || S.invest.cells).forEach(([c, t]) => { if (t && ids.includes(c.split('|')[0])) cells[c] = t; });
    const key = JSON.stringify([L.id, ids, cells, S.scope.asked, S.team, S.model, S.api.eps, SDT.config.skin]);
    if (fcCache.has(key)) return fcCache.get(key);
    const svcs = new Set(ids.map(id => L.features.find(f => f.id === id).build.svc));
    let items = lay.items.map(([id, kind, c, r, only, cfg]) => Object.assign({ id, kind }, only ? { only } : {}, cfg ? { cfg: Object.assign({}, cfg) } : {})), roads = lay.roads.map(r => r.slice());
    Object.entries(L.layoutAdds || {}).forEach(([fid, add]) => { if (ids.includes(fid)) { items = items.concat(add.items.map(([id, kind]) => ({ id, kind }))); roads = roads.concat(add.roads.map(r => r.slice())); } });
    const fixed = new Set(L.fixed.map(n => n.id));
    items = items.filter(i => (SDT.get('component', i.kind) || {}).cat !== 'service' || svcs.has(i.kind) || i.kind === 'worker');   // workers serve whoever hands them work
    let changed = true;
    while (changed) {
      const have = new Set(items.map(i => i.id).concat([...fixed]));
      roads = roads.filter(([a, b]) => have.has(a) && have.has(b));
      const orphan = items.filter(i => i.kind !== 'edge' && i.kind !== 'monitor' && (SDT.get('component', i.kind) || {}).cat !== 'gateway' && !roads.some(r => r[1] === i.id));
      changed = orphan.length > 0;
      items = items.filter(i => !orphan.includes(i));
    }
    const opt = items.filter(i => OPTIONAL.includes(i.kind)).map(i => i.id);
    const swap = items.filter(i => i.kind === 'nosql').map(i => i.id);
    const without = (its, rds, gone) => {
      let r = rds.map(x => x.slice()), it = its.slice();
      gone.forEach(g => {
        const ins = r.filter(x => x[1] === g).map(x => x[0]), outs = r.filter(x => x[0] === g).map(x => x[1]);
        it = it.filter(x => x.id !== g); r = r.filter(x => x[0] !== g && x[1] !== g);
        ins.forEach(a => outs.forEach(o => { if (a !== o && !r.some(x => x[0] === a && x[1] === o)) r.push([a, o]); }));
      });
      return { it, r };
    };
    const months = L.season / 30, stat = k => SDT.componentStats(k);
    /* Before the model or the API exist, assume they will be done well (the
       forecast is about promises and buildings), instead of counting every
       feature as broken. */
    const plan = {};
    if (!(S.model && S.model.ents && S.model.ents.length)) plan.model = null;
    if (!(S.api && S.api.eps && S.api.eps.length)) plan.api = { eps: null };
    let best = null;
    for (let m = 0; m < (1 << opt.length); m++) {
      const gone = opt.filter((_, i) => m & (1 << i));
      const base = without(items, roads, gone);
      for (let w = 0; w < (1 << swap.length); w++) {
        const it = base.it.map(x => swap.includes(x.id) && (w & (1 << swap.indexOf(x.id))) ? { id: x.id, kind: 'sql' } : x);
        const c = Object.assign({}, S, { build: { items: it, roads: base.r }, invest: { cells } }, plan);
        const ev = E.evaluate(L, c);
        if (!ids.every(id => ev.metrics[id] && ev.metrics[id].working)) continue;
        const g = E.gauges(L, c, ev), met = g.filter(x => x.met).length;
        const price = it.reduce((t, x) => t + (stat(x.kind).cost || 0) + (stat(x.kind).monthly || 0) * months, 0);
        if (!best || met > best.met || (met === best.met && price < best.price)) best = { met, price, it, r: base.r, g };
      }
    }
    if (!best) { fcCache.set(key, null); return null; }
    const out = {
      items: best.it.map(x => x.kind), met: best.met, total: best.g.length, unmet: best.g.filter(x => !x.met),
      cost: best.it.reduce((t, x) => t + (stat(x.kind).cost || 0), 0),
      monthly: best.it.reduce((t, x) => t + (stat(x.kind).monthly || 0), 0),
      days: best.it.reduce((t, x) => t + (stat(x.kind).days || 0), 0),
      upkeep: best.it.reduce((t, x) => t + (stat(x.kind).upkeep || 0), 0)
    };
    /* Projected season: your choices so far, the forecast city, and a good model and API for whatever is not done yet. */
    const ref = E.buildState(L, { scope: E.scopeIds(L, S), layout: 'full' });
    const P = JSON.parse(JSON.stringify(S));
    P.launch = null; P.report = null; P.invest.cells = cells;
    if (!E.slotsFilled(P)) { P.model = ref.model; }
    else E.ents(L, P);
    if (!(P.api.eps || []).length) P.api = ref.api;
    P.build = { items: best.it.map((x, i) => ({ id: x.id, kind: x.kind, c: i % 6, r: Math.floor(i / 6) })), roads: best.r, next: 100 };
    const se = E.season(L, P);
    out.profit = se.profit; out.stars = se.stars || 0; out.bankrupt = !!se.bankrupt;
    out.losses = se.inc.reduce((t, r) => t + r.loss, 0);
    if (fcCache.size > 300) fcCache.clear();
    fcCache.set(key, out);
    return out;
  };

  /* What one feature card really costs: the launch days it adds (at your
     team's speed) paid in salaries, plus the buildings it needs. */
  E.featureCost = (L, S, fid) => {
    const on = JSON.parse(JSON.stringify(S)), off = JSON.parse(JSON.stringify(S));
    on.scope.placed[fid] = 'road'; off.scope.placed[fid] = 'bin';
    const pOn = E.plan(L, on), pOff = E.plan(L, off);
    const fOn = E.forecast(L, on), fOff = E.forecast(L, off);
    const days = Math.round((pOn.launch - pOff.launch) * 10) / 10;
    const salary = L.team ? E.teamCost(L, on, pOn.launch) - E.teamCost(L, off, pOff.launch) : 0;
    const build = (fOn ? fOn.cost : 0) - (fOff ? fOff.cost : 0);
    const monthly = (fOn ? fOn.monthly : 0) - (fOff ? fOff.monthly : 0);
    return { days, salary, build, monthly, cash: salary + build };
  };

  /* ---------- design evaluation ---------- */
  /* The board can grow while you build (see E.grow): growing on the left or top
     moves every lot along, so fixed pieces are offset by S.build.off. */
  E.nodes = (L, S) => { const o = S.build.off; return (o && (o.c || o.r) ? L.fixed.map(n => Object.assign({}, n, { c: n.c + (o.c || 0), r: n.r + (o.r || 0) })) : L.fixed).concat(S.build.items); };
  E.gridOf = (L, S) => { const g = (S && S.build && S.build.grid) || (L && L.grid) || {}; return { cols: g.cols || 7, rows: g.rows || 4 }; };
  E.GRID_MAX = { cols: 12, rows: 9 };
  /* Building on an edge lot adds a free row or column beside it, so there is always room to keep going. Returns which sides grew. */
  E.grow = (L, S, c, r) => {
    const g = E.gridOf(L, S), M = E.GRID_MAX, grew = [];
    let dc = 0, dr = 0;
    if (c === 0 && g.cols < M.cols) { dc = 1; g.cols++; grew.push('left'); }
    else if (c === g.cols - 1 && g.cols < M.cols) { g.cols++; grew.push('right'); }
    if (r === 0 && g.rows < M.rows) { dr = 1; g.rows++; grew.push('top'); }
    else if (r === g.rows - 1 && g.rows < M.rows) { g.rows++; grew.push('bottom'); }
    if (!grew.length) return grew;
    if (dc || dr) { S.build.items.forEach(it => { it.c += dc; it.r += dr; }); const o = S.build.off || { c: 0, r: 0 }; S.build.off = { c: (o.c || 0) + dc, r: (o.r || 0) + dr }; }
    S.build.grid = g;
    return grew;
  };
  /* Which services may run a requirement: a service with `only` set runs just those
     requirements (a read service and a write service); dedicated ones come first. */
  /* Requirement paths (Hello Interview's walk, drawn): each functional requirement has its
     own path, a set of calls [from, to] starting at Customers (S.build.paths[fid]). The roads
     on the map are every call some path makes (E.syncRoads). Without paths (older saves) the
     whole city is one graph, as before. A generic Microservice ('svc') runs whatever
     requirements pass through it; the named services remain for older saves. */
  E.GENERIC = 'svc';
  E.isNamedSvc = k => { const c = SDT.get('component', k); return !!c && c.cat === 'service' && k !== 'worker' && k !== 'svc' && !c.fixed; };
  E.pathMode = S => !!(S && S.build && S.build.paths);
  E.edgesFor = (S, fid) => E.pathMode(S) ? ((S.build.paths[fid]) || []) : S.build.roads;
  E.syncRoads = S => {
    if (!E.pathMode(S)) return;
    const seen = new Set(), out = [];
    Object.keys(S.build.paths).forEach(fid => (S.build.paths[fid] || []).forEach(([a, b]) => { const k = a + '>' + b; if (!seen.has(k) && !(E.SEQ(S) && seen.has(b + '>' + a))) { seen.add(k); out.push([a, b]); } }));
    S.build.roads = out;
  };
  /* Connections have a kind: 'rr' request and reply (the reply comes back the same way), 'one'
     one-way (fire and forget: into a queue, out to a device), 'two' a two-way stream (a WebSocket).
     The game picks the usual kind for a pair; the player can change it (S.build.kinds['a>b']). */
  const catOfId = (L, S, id) => { if (id === 'internet') return 'client'; const n = E.nodes(L, S).find(x => x.id === id); if (!n) return null; const c = SDT.get('component', n.kind) || {}; return c.cat === 'service' && n.kind === 'worker' ? 'worker' : c.cat === 'external' && c.delivers ? 'deliver' : c.cat; };
  E.KINDS = { rr: 'Request and reply', one: 'One-way', two: 'Two-way stream' };
  E.kindDefault = (L, S, a, b) => {
    const ca = catOfId(L, S, a), cb = catOfId(L, S, b);
    if (ca === 'client' && cb === 'realtime') return 'two';
    if (E.SEQ(S)) return 'one';
    if (cb === 'client' || ca === 'queue' || cb === 'queue' || cb === 'deliver' || cb === 'realtime') return 'one';
    return 'rr';
  };
  /* Two meanings share this name: an entity's kind (L, S, entity) and a call's kind (L, S, from, to). The call
     version used to replace the entity one, so entity cards read "rr" (request and reply) instead of their kind. */
  const entKind = E.kindOf;
  E.entKind = entKind;
  E.kindOf = (L, S, a, b) => a && typeof a === 'object' ? entKind(L, S, a) : (((S.build.kinds || {})[a + '>' + b]) || E.kindDefault(L, S, a, b));
  /* Which calls make sense, as facts: who can start a call to whom, and how. Stores never call
     anything; only a push hub or a delivery network reaches back to the client on its own; a
     two-way stream is a client holding a connection to a push hub. Anything else does not light
     up and carries nothing. */
  const CALLS = {
    client:   { edge: 'rr', gateway: 'rr', service: 'rr', blob: 'rr', realtime: 'two' },
    edge:     { gateway: 'rr', service: 'rr', blob: 'rr' },
    gateway:  { service: 'rr', worker: 'rr', cache: 'rr', data: 'rr' },
    service:  { data: 'rr', cache: 'rr', blob: 'rr', external: 'rr', deliver: 'rr one', queue: 'one', realtime: 'one rr', service: 'rr one', worker: 'rr one' },
    worker:   { data: 'rr', cache: 'rr', blob: 'rr', external: 'rr', deliver: 'rr one', queue: 'one', realtime: 'one rr', service: 'rr one', worker: 'rr one' },
    queue:    { worker: 'one', service: 'one', external: 'one' },
    realtime: { client: 'one' },
    deliver:  { client: 'one' }
  };
  E.canCallAny = (L, S, id) => !!CALLS[catOfId(L, S, id)];
  /* Ordered one-way paths (Dec 9: "call them paths; by default one-way, so the player connects the full path back
     to the service and then back to the user; the order matters, so a Redis check can come before a trip to SQL,
     and the order can be changed"). A requirement's path is an ordered list of steps [from, to]. Every step is
     one-way. A step that goes back the way an earlier one came (Redis → Link svc after Link svc → Redis) is a
     reply. Saves from before (pathV < 2) keep the old rules until high-level design converts them. */
  E.SEQ = S => E.pathMode(S) && (S.build.pathV || 0) >= 2;
  const ONEWAY = new Set(['queue', 'realtime', 'deliver']);
  /* Read a path in order: which steps are calls and which are replies, whether each starts somewhere the request
     has already reached, and whether every call hears back and the last step reaches the app. */
  E.seqRead = (L, S, fid) => {
    const es = (S.build.paths || {})[fid] || [], reached = new Set(['internet']), open = [], kinds = [], nm = id => id === 'internet' ? 'the app' : E.nodeName(E.nodes(L, S).find(n => n.id === id) || { id });
    let bad = null;
    es.forEach(([a, b], i) => {
      if (!bad && !reached.has(a)) bad = { at: i, why: `step ${i + 1} starts at ${nm(a)}, which the request has not reached yet` };
      const k = open.findIndex(o => o[0] === b && o[1] === a);
      if (k >= 0) { kinds.push('reply'); open.splice(k, 1); }
      else { const cb = catOfId(L, S, b), ca = catOfId(L, S, a); const one = ONEWAY.has(cb) || ca === 'queue' || ca === 'realtime' || ca === 'deliver' || (b === 'internet'); kinds.push(one ? 'one' : 'call'); if (!one) open.push([a, b, i]); }
      reached.add(b);
    });
    if (!bad && open.length) { const o = open[0]; bad = { at: o[2], why: `${nm(o[1])} never answers ${nm(o[0])}: add a path from ${nm(o[1])} back to ${nm(o[0])}` }; }
    if (!bad && es.length && es[es.length - 1][1] !== 'internet') bad = { at: es.length - 1, why: 'the answer never gets back to the app: the last path has to end at the app' };
    if (!bad && !es.length) bad = { at: 0, why: 'no path yet' };
    return { ok: !bad, why: bad ? bad.why : '', at: bad ? bad.at : -1, kinds };
  };
  /* Turn an unordered set of calls (reference designs, older saves) into an ordered path with replies: depth first
     from the app, caches before stores, each call answered before the next one starts. */
  E.seqify = (L, S, edges) => {
    const out = {}; edges.forEach(([a, b]) => { (out[a] = out[a] || []).push(b); });
    const rank = id => { const c = catOfId(L, S, id); return c === 'realtime' ? -1 : c === 'cache' ? 0 : c === 'data' ? 1 : c === 'blob' ? 2 : ONEWAY.has(c) ? 4 : 3; };
    const seq = [], done = new Set();
    const go = (a, stack) => {
      (out[a] || []).slice().sort((x, y) => rank(x) - rank(y)).forEach(b => {
        const k = a + '>' + b; if (done.has(k)) return; done.add(k);
        if (b === 'internet') { seq.push([a, b]); return; }
        const cb = catOfId(L, S, b), one = ONEWAY.has(cb) || ONEWAY.has(catOfId(L, S, a));
        seq.push([a, b]);
        if (!stack.includes(b)) go(b, stack.concat(b));
        if (!one) seq.push([b, a]);
      });
    };
    go('internet', ['internet']);
    edges.forEach(e => { const k = e[0] + '>' + e[1]; if (!done.has(k)) { done.add(k); seq.push(e.slice()); } });
    return seq;
  };
  E.toSeq = (L, S) => { if (!E.pathMode(S) || E.SEQ(S)) return S; Object.keys(S.build.paths || {}).forEach(f => { S.build.paths[f] = E.seqify(L, S, S.build.paths[f] || []); }); S.build.pathV = 2; E.syncRoads(S); return S; };
  E.edgeOk = (L, S, a, b, kind) => { const ca = catOfId(L, S, a), cb = catOfId(L, S, b); if (E.SEQ(S)) return !!((CALLS[ca] || {})[cb] || (CALLS[cb] || {})[ca]); const ok = (CALLS[ca] || {})[cb]; return !!ok && ok.split(' ').includes(kind || E.kindOf(L, S, a, b)); };
  /* The calls of one requirement that are wired correctly and reached from the client: these light up. */
  E.litEdges = (L, S, fid) => {
    const es = E.edgesFor(S, fid).filter(([a, b]) => E.edgeOk(L, S, a, b)), seen = new Set(['internet']), lit = new Set();
    let grew = true;
    while (grew) { grew = false; es.forEach(([a, b]) => { const two = E.kindOf(L, S, a, b) === 'two'; if (seen.has(a) || (two && seen.has(b))) { const k = a + '>' + b; if (!lit.has(k)) { lit.add(k); grew = true; } if (!seen.has(b)) { seen.add(b); grew = true; } if (two && !seen.has(a)) { seen.add(a); grew = true; } } }); }
    return lit;
  };
  E.pathFids = (S, a, b) => E.pathMode(S) ? Object.keys(S.build.paths).filter(f => (S.build.paths[f] || []).some(e => e[0] === a && e[1] === b)) : [];
  E.onPath = (S, fid, id) => id === 'internet' || E.edgesFor(S, fid).some(e => e[0] === id || e[1] === id);
  E.nodeName = n => (n && n.name) || (n ? SDT.skinName(n.kind, true) : '');
  E.serves = (n, fid) => !n.only || !n.only.length || n.only.includes(fid);
  E.svcsFor = (L, S, fid, kind) => E.nodes(L, S).filter(n => (n.kind === kind || (n.kind === E.GENERIC && E.isNamedSvc(kind))) && (n.kind === E.GENERIC ? (!E.pathMode(S) || E.onPath(S, fid, n.id)) : E.serves(n, fid))).sort((a, b) => ((b.only || []).includes(fid) ? 1 : 0) - ((a.only || []).includes(fid) ? 1 : 0));
  E.evaluate = (L, S) => {
    const nodes = E.nodes(L, S);
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    const pmode = E.pathMode(S);
    const graph = edges => {
      const out = {}, inn = {};
      nodes.forEach(n => { out[n.id] = []; inn[n.id] = []; });
      const add = (a, b) => { if (out[a] && inn[b] && !out[a].includes(b)) { out[a].push(b); inn[b].push(a); } };
      const fwd = []; if (E.SEQ(S)) { const seen = new Set(); edges.forEach(([a, b]) => { if (!seen.has(b + '>' + a)) fwd.push([a, b]); seen.add(a + '>' + b); }); }
      (E.SEQ(S) ? fwd : edges).forEach(([a, b]) => { if (!pmode) return add(a, b); if (!E.edgeOk(L, S, a, b)) return; add(a, b); if (E.kindOf(L, S, a, b) === 'two') add(b, a); });
      const memo = {};
      const reach = (a, b) => {
        const k = a + '>' + b;
        if (k in memo) return memo[k];
        const seen = new Set([a]), st = [a];
        while (st.length) { const x = st.pop(); if (x === b) return (memo[k] = true); (out[x] || []).forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); } }); }
        return (memo[k] = false);
      };
      return { out, inn, reach };
    };
    const G0 = graph(S.build.roads), out = G0.out, inn = G0.inn, reach = G0.reach, pm = E.pathMode(S);
    const cat = id => (SDT.get('component', byId[id].kind) || {}).cat;
    const kind = id => byId[id].kind;
    const ofKind = k => nodes.filter(n => n.kind === k);
    const hasMonitor = ofKind('monitor').length > 0;
    const exposed = out.internet.some(id => ['service', 'data', 'cache', 'queue'].includes(cat(id)));

    const metrics = {}, used = new Set(), problems = [];
    E.buildable(L, S).forEach(fid => {
      const f = L.features.find(x => x.id === fid);
      /* Each requirement is judged on its own path. */
      const { out, reach } = pm ? graph(S.build.paths[fid] || []) : G0;
      const svcs = E.svcsFor(L, S, fid, f.build.svc).filter(s => !pm || s.kind !== E.GENERIC || reach('internet', s.id));
      let best = null, why = '';
      if (!svcs.length) why = ofKind(f.build.svc).length ? 'no ' + SDT.skinName(f.build.svc, true) + ' is set to handle it' : 'no ' + SDT.skinName(f.build.svc, true) + ' on the board';
      svcs.forEach(s => {
        const pub = reach('internet', s.id);
        const stores = out[s.id].filter(id => f.build.store.includes(kind(id)));
        const extReach = !f.build.ext || reach(s.id, f.build.ext);
        /* A message handed to a delivery network (texts, email, phone push) has to come back to the client to count. */
        const delivers = f.build.ext && byId[f.build.ext] && (SDT.get('component', byId[f.build.ext].kind) || {}).delivers;
        const backOk = !pmode || !delivers || !extReach || reach(f.build.ext, 'internet');
        const extOk = extReach && backOk;
        if (pub && stores.length && extOk) { if (!best) best = { svc: s, stores }; }
        else if (!why) why = !pub ? 'customers can\'t reach ' + E.nodeName(s) : (!stores.length ? E.nodeName(s) + ' has no data store for it' : !extReach ? 'no road to ' + (f.build.extName || (byId[f.build.ext] ? SDT.skinName(byId[f.build.ext].kind, true) : 'the payment provider')) : 'it never reaches the person: nothing goes from ' + (f.build.extName || SDT.skinName(byId[f.build.ext].kind, true)) + ' back to the client');
      });
      if (!best) { metrics[fid] = { working: false, why }; problems.push({ fid, why }); return; }
      const sq = E.SEQ(S) ? E.seqRead(L, S, fid) : null;
      if (sq && !sq.ok) { metrics[fid] = { working: false, why: sq.why, seq: sq.at }; problems.push({ fid, why: sq.why }); return; }
      const sid = best.svc.id;
      const viaEdge0 = ofKind('edge').some(e => reach('internet', e.id) && reach(e.id, sid));
      const rpcApi = (S.api.eps || []).some(ep => E.isRpc(ep) && ep.fid === fid);
      const viaEdge = viaEdge0 && !rpcApi;   // CDNs cannot cache RPC calls
      const viaGw = ofKind('gateway').some(g => reach('internet', g.id) && reach(g.id, sid));
      /* With ordered paths, a cache only speeds up reads when the service asks it before it goes to the store. */
      const seqEs = sq ? (S.build.paths[fid] || []) : null, firstIx = pred => seqEs.findIndex(([a, b]) => a === sid && pred(b));
      const cacheFront = out[sid].some(id => kind(id) === 'cache') && (!seqEs || (() => { const ci = firstIx(b => byId[b] && kind(b) === 'cache'), si = firstIx(b => byId[b] && kind(b) !== 'cache' && f.build.store.includes(kind(b))); return ci >= 0 && (si < 0 || ci < si); })());
      const storeKinds = best.stores.map(kind);
      const durableStore = storeKinds.some(k => k === 'sql' || k === 'nosql');
      /* Feature traits come from the level (read, lat, cacheWrites, betterLat); the
         sneaker store's values are the defaults. */
      const queued = !!f.build.ext && out[sid].some(id => kind(id) === 'queue' && reach(id, f.build.ext));
      const read = !!f.read, cw = !!f.cacheWrites;   // feature traits are level data (read, lat, cacheWrites, betterLat)
      let lat = f.lat || 200;
      if (f.build.better && out[sid].some(id => kind(id) === f.build.better) && f.betterLat) lat = f.betterLat;
      if (cacheFront && read) lat -= 250;
      if (cacheFront && cw) lat -= 80;
      if (viaEdge && read) lat -= 80;
      if (queued) lat = 180;
      /* Data plane: a requirement that moves file bytes (build.bytes) needs storage the
         service can sign for. Bytes that reach storage straight from the app (or through
         the edge) skip the service; bytes through the service are slow and capped. */
      let bytes = null;
      if (f.build.bytes) {
        const signed = ofKind(f.build.bytes).filter(b => out[sid].includes(b.id));
        if (!signed.length) { const nm = SDT.skinName(f.build.bytes, true); metrics[fid] = { working: false, why: ofKind(f.build.bytes).length ? `${SDT.skinName(best.svc.kind, true)} has no road to ${nm}, so it cannot sign for the bytes` : `nowhere to keep the file bytes: no ${nm} on the board` }; problems.push({ fid, why: metrics[fid].why }); return; }
        const b = signed[0], edges = ofKind('edge').filter(e => reach('internet', e.id) && out[e.id].includes(b.id));
        bytes = { blob: b.id, direct: out.internet.includes(b.id) || edges.length > 0, edge: edges.length > 0 && read };
        if (!bytes.direct) lat += 300;
        used.add(b.id); edges.forEach(e => used.add(e.id));
      }
      /* Each extra service a request passes on its way to the one that answers adds a hop. */
      const extraSvcs = nodes.filter(n => n.id !== sid && n.kind !== 'worker' && cat(n.id) === 'service' && reach('internet', n.id) && reach(n.id, sid)).length;
      lat += 30 * extraSvcs;
      lat = Math.max(40, lat);
      let scale = 2;
      if (bytes && bytes.direct) scale += bytes.edge ? 12 : 6;
      if (viaEdge && read) scale += 4;
      if (cacheFront && (read || cw)) scale += 5;
      if (storeKinds.includes('nosql')) scale += 3;
      if (queued) scale += 8;
      /* Load-bearing buildings: the service, the gateway in front of it, and the
         store behind it (or the cache, when a cache answers the reads). */
      const gwIds = ofKind('gateway').filter(g => reach('internet', g.id) && reach(g.id, sid)).map(g => g.id);
      const cacheIds = out[sid].filter(id => kind(id) === 'cache');
      const lb = [sid].concat(gwIds, cacheFront && read ? cacheIds : best.stores.slice(0, 1).concat(cacheFront && cw ? cacheIds : []));
      const nodeOf = id => nodes.find(n => n.id === id);
      const base = scale;
      scale = Math.round(scale * Math.min(...lb.map(id => E.mult(nodeOf(id), read))) * 10) / 10;
      const red = Math.min(...lb.map(id => E.cfg(nodeOf(id)).red));
      let avail = 99.5 + (viaGw ? 0.3 : 0) + (viaEdge && read ? 0.1 : 0) + (queued ? 0.15 : 0) + (hasMonitor ? 0.1 : 0) + E.KNOBS.red.avail[red];
      avail = Math.min(99.99, Math.round(avail * 100) / 100);   // nothing is 100%
      const strong = durableStore && !(cacheFront && read) && !(cw && !durableStore);
      const durab = durableStore ? (queued ? 2 : 1) : 0;
      const security = exposed ? 0 : (viaGw ? 1 : 0) + (viaGw && viaEdge0 ? 1 : 0);
      metrics[fid] = { working: true, latency: lat, scale, avail, strong, durab, security, queued, svc: sid, lb, base, read, red, viaGw, viaEdge, cacheFront, monitor: hasMonitor, hops: extraSvcs };
      if (bytes) Object.assign(metrics[fid], { direct: bytes.direct, edgeBytes: bytes.edge, blob: bytes.blob });
      /* Push: devices hear about changes over a connection the service can publish to. */
      if (f.build.push) { const p = ofKind(f.build.push).find(n => out[sid].includes(n.id) && (reach('internet', n.id) || (pmode && reach(n.id, 'internet')))); metrics[fid].push = !!p; if (p) used.add(p.id); }
      /* Publishing an event: through a topic (or queue) to a worker, or called directly. */
      if (f.build.pub) {
        const viaBroker = out[sid].find(id => ['topic', 'queue'].includes(kind(id)) && out[id].some(w => kind(w) === 'worker'));
        const direct = out[sid].some(id => kind(id) === 'worker');
        if (viaBroker) { metrics[fid].notifyVia = kind(viaBroker); out[viaBroker].filter(w => kind(w) === 'worker').forEach(w => used.add(w)); used.add(viaBroker); }
        else if (direct) { metrics[fid].notifyVia = 'direct'; out[sid].filter(w => kind(w) === 'worker').forEach(w => used.add(w)); }
        else { metrics[fid] = { working: false, why: f.build.pubWhy || 'nothing carries "order shipped" to a worker that sends the email' }; problems.push({ fid, why: metrics[fid].why }); }
      }
      nodes.forEach(n => { if (reach('internet', n.id) && reach(n.id, sid)) used.add(n.id); });
      out[sid].forEach(id => { if (['data', 'cache', 'queue'].includes(cat(id))) used.add(id); });
      if (f.build.ext) nodes.forEach(n => { if (reach(sid, n.id) && reach(n.id, f.build.ext)) used.add(n.id); });
    });
    if (hasMonitor) used.add(ofKind('monitor')[0].id);
    /* One Microservice running different kinds of work (a monolith) carries all of their traffic
       at the peak: what is left for one requirement is its capacity minus what the other kinds
       need. A busy read path beside it leaves little; quiet ones barely matter. */
    const bySvc = {};
    Object.entries(metrics).forEach(([fid, m]) => { if (m.working && byId[m.svc] && kind(m.svc) === E.GENERIC) (bySvc[m.svc] = bySvc[m.svc] || []).push(fid); });
    Object.entries(bySvc).forEach(([sid, fids]) => {
      if (fids.length < 2) return;
      /* Requirements of the same kind of work (the level's own grouping, build.svc) are one job and share
         one flow of traffic; requirements of different kinds on one service are a monolith and compete. */
      const role = y => L.features.find(f => f.id === y).build.svc;
      fids.forEach(x => { const m = metrics[x], others = fids.filter(y => y !== x && role(y) !== role(x)).reduce((t, y) => t + E.peakLoad(L, y), 0);
        if (!others) return;
        const left = Math.max(0.1, Math.round((m.base * E.mult(byId[sid], m.read) - others) * 10) / 10);
        m.shares = { with: fids.filter(y => y !== x), others };
        if (left < m.scale) m.scale = left; });
    });
    /* What a service is for: a generic Microservice takes the role of the requirements it runs. */
    const roleOf = id => { if (kind(id) !== E.GENERIC) return kind(id); const fid = Object.keys(metrics).find(x => metrics[x].svc === id); return fid ? L.features.find(f => f.id === fid).build.svc : id; };
    /* The API gates features too: a feature with no way to call it does not work. */
    const ac = Array.isArray(S.api.eps) && L.api ? E.apiCheck(L, S) : null;
    if (ac) Object.entries(ac.features).forEach(([fid, r]) => { const m = metrics[fid]; if (m && m.working && !r.ok) { m.working = false; m.why = 'no API for it: ' + r.missing.join('; ').toLowerCase(); } });
    /* RPC from a browser needs a gateway that speaks gRPC-Web. */
    Object.keys(metrics).forEach(fid => {
      const m = metrics[fid]; if (!m || !m.working) return;
      if ((S.api.eps || []).some(ep => E.isRpc(ep) && ep.fid === fid) && !nodes.some(n => (SDT.get('component', n.kind) || {}).cat === 'gateway' && reach('internet', n.id))) { m.working = false; m.why = 'browsers cannot speak gRPC without a gateway that translates (gRPC-Web)'; }
    });
    /* So does the model: no entity, nowhere to keep the data. */
    if (S.model && (S.model.ents || S.model.slots)) {
      const sc = E.storyCheck(L, S);
      Object.keys(metrics).forEach(fid => {
        const m = metrics[fid]; if (!m || !m.working) return;
        const mf = E.modelFix(L, S, fid, sc);
        if (mf) { m.working = false; m.why = mf.why; m.model = mf; }
      });
    }
    const shared = nodes.filter(n => ['data', 'cache'].includes(cat(n.id)) && new Set(inn[n.id].filter(id => cat(id) === 'service' && kind(id) !== 'worker').map(roleOf)).size > 1).map(n => n.id);
    const unjustified = S.build.items.filter(n => !used.has(n.id)).map(n => n.id);
    const sec = Object.values(metrics).filter(m => m.working).map(m => m.security);
    const deployMin = 6 + 5 * shared.length + (exposed ? 4 : 0) + Math.max(0, S.build.items.filter(n => cat(n.id) === 'service').length - 3) * 2;
    return {
      metrics, problems, shared, unjustified, exposed, deployMin,
      detectMin: hasMonitor ? 2 : 10,
      security: sec.length ? Math.min.apply(null, sec) : 0,
      queuedPayments: !!(metrics[E.revenueFid(L)] && metrics[E.revenueFid(L)].queued),
      out, reach
    };
  };

  /* NFR gauges: each chip the player bought, measured against the design. */
  const THRESH = { latency: [500, 200, 100], scale: [3, 10, 30], avail: [99.5, 99.9, 99.99] };
  E.gauges = (L, S, ev) => Object.entries(S.invest.cells).filter(([, t]) => t > 0).map(([cell, tier]) => {
    const [fid, qid] = cell.split('|');
    const q = L.qualities.find(x => x.id === qid);
    const f = L.features.find(x => x.id === fid);
    const m = ev.metrics[fid];
    const g = { cell, fid, qid, tier, feature: f ? f.title : fid, quality: q.name, target: q.tiers[tier - 1] };
    if (!E.inScope(S, fid)) return Object.assign(g, { met: false, actual: 'not in scope' });
    if (!m || !m.working) return Object.assign(g, { met: false, actual: m ? 'path breaks first' : 'not built yet' });
    if (qid === 'latency') return Object.assign(g, { met: m.latency <= THRESH.latency[tier - 1], actual: 'p99 ' + m.latency + ' ms', pct: Math.min(1, THRESH.latency[tier - 1] / m.latency) });
    if (qid === 'scale') return Object.assign(g, { met: m.scale >= THRESH.scale[tier - 1], actual: m.scale + 'x', pct: Math.min(1, m.scale / THRESH.scale[tier - 1]) });
    if (qid === 'avail') return Object.assign(g, { met: m.avail >= THRESH.avail[tier - 1], actual: m.avail + '%', pct: m.avail >= THRESH.avail[tier - 1] ? 1 : 0.6 });
    if (qid === 'consist') return Object.assign(g, { met: tier === 1 || m.strong, actual: m.strong ? 'Strong' : 'Eventual' });
    if (qid === 'durab') return Object.assign(g, { met: m.durab >= tier, actual: ['Not durable', 'Replicated', 'Replicated + queued'][m.durab] });
    if (qid === 'security') return Object.assign(g, { met: m.security >= tier, actual: ['Exposed', 'Gateway auth', 'Gateway + WAF'][m.security] });
    return g;
  });

  /* ---------- API workbench ----------
     Players build any endpoints. An endpoint serves an operation if its shape
     fits: resource, by-id or list, parent, search. Lenient on style (the
     review points out conventions); strict where real systems break. */
  E.epPath = (L, ep) => {
    const A = L.api, q = [];
    if (!ep.res) return '/' + ((ep.segs || []).join('/') || '…');
    if (ep.q) q.push('q=…');
    if (ep.page === 'cursor') q.push('cursor=…'); else if (ep.page === 'offset') q.push('offset=…');
    const par = !ep.parent ? '' : ep.parent === 'me' ? '/me' : '/' + (A.resources[ep.parent] || ep.parent) + (ep.parent === 'user' ? '/{userId}' : '/{id}');
    return par + '/' + (A.resources[ep.res] || ep.res) + (ep.byId ? '/{id}' : '') + (q.length ? '?' + q.join('&') : '');
  };
  /* RPC endpoints: an action on a resource, like CreateOrder. They are matched
     through the same REST-shaped view so needs, scoring and journeys are shared. */
  const RPC_VERB = { Get: 'GET', List: 'GET', Search: 'GET', Create: 'POST', Update: 'PATCH', Delete: 'DELETE' };
  E.RPC_ACTIONS = Object.keys(RPC_VERB);
  E.isRpc = ep => ep && ep.style === 'rpc';
  E.normEp = ep => !E.isRpc(ep) ? ep : Object.assign({}, ep, { verb: RPC_VERB[ep.action] || 'POST', byId: ['Get', 'Update', 'Delete'].includes(ep.action), q: ep.action === 'Search', parent: null });
  E.rpcName = (L, ep) => { const st = L.api.styles.rpc, n = (st.names || {})[ep.res] || ep.res; return ep.action + n + (['List', 'Search'].includes(ep.action) ? 's' : ''); };
  E.toRpc = ep => {
    const action = ep.verb === 'GET' ? (ep.byId ? 'Get' : ep.q ? 'Search' : 'List') : ep.verb === 'DELETE' ? 'Delete' : ep.verb === 'PATCH' ? 'Update' : 'Create';
    const out = { style: 'rpc', fid: ep.fid, action, res: ep.res };
    ['auth', 'idem', 'rate', 'page', 'body', 'codes'].forEach(k => { if (ep[k] != null) out[k] = JSON.parse(JSON.stringify(ep[k])); });
    return out;
  };
  E.toRest = ep => {
    if (!E.isRpc(ep)) return ep;
    const n = E.normEp(ep), out = { fid: ep.fid, verb: n.verb, res: ep.res };
    if (n.byId) out.byId = true; if (n.q) out.q = true;
    ['auth', 'idem', 'rate', 'page', 'body'].forEach(k => { if (ep[k] != null) out[k] = JSON.parse(JSON.stringify(ep[k])); });
    const codes = (ep.codes || []).filter(c => c >= 400);
    out.codes = [n.verb === 'POST' ? 201 : n.verb === 'DELETE' ? 204 : 200].concat(codes);
    return out;
  };
  const GRPC = { 200: 'OK', 201: 'OK', 202: 'OK', 204: 'OK', 301: 'OK', 302: 'OK', 400: 'INVALID_ARGUMENT', 401: 'UNAUTHENTICATED', 403: 'PERMISSION_DENIED', 404: 'NOT_FOUND', 410: 'NOT_FOUND', 409: 'ABORTED', 422: 'INVALID_ARGUMENT', 429: 'RESOURCE_EXHAUSTED' };
  E.codeName = (c, rpc) => rpc ? (GRPC[c] || String(c)) : String(c);
  E.epLine = (L, ep) => {
    if (!E.isRpc(ep)) return `${ep.verb} ${E.epPath(L, ep)}`;
    if (!ep.res || !ep.action) return `${L.api.styles.rpc.service}.…()`;
    const args = ep.action === 'Get' || ep.action === 'Update' || ep.action === 'Delete' ? ['id'] : [];
    if (ep.action === 'Search') args.push('query');
    if (ep.page) args.push(ep.page === 'cursor' ? 'page_token' : 'offset');
    return `${L.api.styles.rpc.service}.${E.rpcName(L, ep)}(${args.concat(ep.body || []).join(', ')})`;
  };
  E.apiStyle = S => (S.api && S.api.style) || 'rest';
  E.refEps = (L, S) => { const ids = E.buildable(L, S); return ((L.api && L.api.reference) || []).filter(ep => ids.includes(ep.fid)).map(ep => JSON.parse(JSON.stringify(ep))); };
  const apiCache = new Map();
  E.apiCheck = (L, S) => {
    const A = L.api; if (!A) return null;
    const raw = S.api.eps || [], eps = raw.map(E.normEp);
    const scope = E.buildable(L, S);
    const modelOn = !!(S.model && (S.model.ents || S.model.slots));
    const ents = modelOn ? E.ents(L, S) : null;
    const key = JSON.stringify([L.id, eps, scope, ents, S.world || null]);
    if (apiCache.has(key)) return apiCache.get(key);
    const has = id => !ents || ents.some(e => e.id === id);
    const links = (a, b) => !ents || E.reaches(L, S, a, b);
    const avail = res => ents ? E.entFields(L, S, res) : null;
    const en = id => E.entDef(L, id).name;
    const ft = id => (L.features.find(f => f.id === id) || {}).title || id;
    const ops = A.ops.filter(o => scope.includes(o.fid) && E.worldIs(L, S, o.when));
    const issues = [], served = {}, used = new Set();
    const shape = (ep, m) => ep.res === m.res && (m.byId == null || !!ep.byId === m.byId) && (m.parent == null || ep.parent === m.parent) && (!m.q || !!ep.q);
    const verbFits = (op, ep) => op.read ? (ep.verb === 'GET' || (ep.verb === 'POST' && ep.q)) : (['POST', 'PUT', 'PATCH'].includes(ep.verb) || (ep.verb === 'GET' && ep.fid === op.fid));
    const add = x => issues.push(x);
    ops.forEach(op => {
      const cands = eps.map((ep, i) => ({ ep, i })).filter(({ ep }) => op.match.some(m => shape(ep, m)) && verbFits(op, ep));
      cands.sort((a, b) => ((a.ep.verb === 'GET') === op.read ? 0 : 1) - ((b.ep.verb === 'GET') === op.read ? 0 : 1) || (a.ep.fid === op.fid ? 0 : 1) - (b.ep.fid === op.fid ? 0 : 1));
      const ref = (A.reference || []).find(r => op.match.some(m => shape(r, m)) && verbFits(op, r));
      if (!cands.length) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, text: `${ft(op.fid)}: nothing lets ${op.need.charAt(0).toLowerCase() + op.need.slice(1)}. Try ${op.call}.`, fix: ref ? { addEp: ref } : null }); return; }
      let { ep, i } = cands[0];
      const rpc = E.isRpc(ep), cn = c => E.codeName(c, rpc);
      const where = `${op.need} (${E.epLine(L, raw[i])})`;
      /* The model decides what exists: no entity, no resource; no link, no nesting. */
      if (!has(ep.res)) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, i, text: `${where}: there is no ${en(ep.res)} entity, so there is nothing to serve.`, fix: { model: true } }); return; }
      /* "Me" is the signed-in entity: a User by default, or the level's meEntity (an API client). /me/x works when x belongs to it, or it belongs to x (my plan). */
      const meE = L.meEntity || 'user';
      if (ep.parent === 'me' && !links(ep.res, meE) && !links(meE, ep.res)) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, i, text: `${where}: ${en(ep.res)} does not belong to a ${en(meE)}, so the server cannot find the signed-in caller's.`, fix: { model: true } }); return; }
      if (ep.parent && ep.parent !== 'me' && !links(ep.res, ep.parent)) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, i, text: `${where}: ${en(ep.res)} does not belong to ${en(ep.parent)}, so that path leads nowhere.`, fix: { model: true } }); return; }
      const af = avail(ep.res);
      const body = (ep.body || []).filter(f => !af || af.includes(f));
      const noField = (op.body || []).filter(f => af && !af.includes(f));
      if (noField.length) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, i, text: `${where}: ${en(ep.res)} has no ${noField.join(', ')}${noField.some(f => /Id$/.test(f)) ? ' (it needs to belong to ' + noField.map(f => f.replace(/Id$/, '')).join(', ') + ')' : ''}, so the request cannot say what it means.`, fix: { model: true } }); return; }
      ep = Object.assign({}, ep, { body });
      const missingBody = (op.body || []).filter(f => !(ep.body || []).includes(f));
      if (missingBody.length) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, i, text: `${where}: the request has no ${missingBody.join(', ')}, so the server can't tell what to do.`, fix: { i, patch: { body: (ep.body || []).concat(missingBody) } } }); return; }
      /* An op can require a family of status codes to work at all (a redirect must answer 3xx). */
      if (op.oneOf && !op.oneOf.codes.some(c => (ep.codes || []).includes(c)) && !rpc) { served[op.id] = null; add({ sev: 'break', op: op.id, fid: op.fid, i, text: `${where}: ${op.oneOf.why}`, fix: { i, patch: { codes: (ep.codes || []).filter(c => c >= 300 || c < 200).concat([op.oneOf.codes[0]]) } } }); return; }
      served[op.id] = i; used.add(i);
      if (op.read && ep.verb !== 'GET' && !rpc) add({ sev: 'style', op: op.id, i, text: `${where}: reads should be GET, so browsers, CDNs and caches can store them.`, fix: { i, patch: { verb: 'GET' } } });
      if (!op.read && ep.verb === 'GET') add({ sev: 'risk', op: op.id, i, text: `${where}: a GET that changes data gets fired by link previews, prefetchers and crawlers.`, penalty: { rep: 0.04, cost: 10000, label: 'Crawlers fired a GET and created junk orders' }, fix: { i, patch: { verb: 'POST' } } });
      if (op.list && !ep.page) add({ sev: 'risk', op: op.id, i, text: `${where}: returns everything at once. Pages get slower as data grows.`, penalty: { rep: 0.03, label: `${ft(op.fid)} pages crawl as the data grows` }, fix: { i, patch: { page: 'cursor' } } });
      else if (op.list && ep.page === 'offset') add({ sev: 'style', op: op.id, i, text: `${where}: offset paging skips or repeats items when new ones arrive mid-scroll. Cursors don't.`, fix: { i, patch: { page: 'cursor' } } });
      if (op.own && !ep.auth) add({ sev: 'risk', op: op.id, i, text: `${where}: no sign-in check, so anyone can act on anyone's data.`, penalty: { rep: op.list || op.money ? 0.08 : 0.04, cost: op.list ? 20000 : 5000, label: `${ft(op.fid)}: other people's data exposed` }, fix: { i, patch: { auth: true } } });
      if (op.public && ep.auth) add({ sev: 'risk', op: op.id, i, text: `${where}: guests must sign in just to look. Many leave.`, penalty: { sales: 0.12, label: 'Guests had to sign in to browse' }, fix: { i, patch: { auth: false } } });
      if (ep.parent === 'user') add({ sev: 'style', op: op.id, i, text: `${where}: take identity from the sign-in token. Use /me, not /users/{userId}.`, fix: { i, patch: { parent: 'me' } } });
      (ep.body || []).filter(f => A.traps[f] && !(op.body || []).includes(f)).forEach(f => add({ sev: 'risk', op: op.id, i, text: `${where}: the client sends ${f}. ${A.traps[f].why}`, penalty: A.traps[f].penalty, fix: { i, patch: { body: (ep.body || []).filter(x => x !== f) } } }));
      if (op.money && !ep.idem) add({ sev: 'risk', op: op.id, i, text: `${where}: no ${rpc ? 'request_id for idempotency' : 'Idempotency-Key'}. When a phone retries, the shopper pays twice.`, fix: { i, patch: { idem: true } } });
      /* In RPC every success is just OK: a call that needs a 2xx or 3xx is met by any reply. */
      (op.codes || []).filter(c => !(ep.codes || []).includes(c) && !(rpc && c < 400)).forEach(c => add({ sev: 'risk', op: op.id, i, text: `${where}: never returns ${cn(c)}${(op.codeWhy || {})[c] ? ', ' + op.codeWhy[c] : c === 409 ? (rpc ? ' when the pair sells out' : ' Conflict') + ', so sold-out buyers get a generic error and keep retrying' : ''}.`, penalty: (op.codePenalty || {})[c] || { rep: 0.02, label: 'Sold-out buyers got errors and retried' }, fix: { i, patch: { codes: (ep.codes || []).concat([c]) } } }));
      if (!op.read && !rpc && ep.verb === 'POST' && !(ep.codes || []).some(c => c === 201 || c === 202)) add({ sev: 'style', op: op.id, i, text: `${where}: creating something should answer 201 Created (or 202 Accepted if it is queued).`, fix: { i, patch: { codes: (ep.codes || []).filter(c => c !== 200).concat([201]) } } });
    });
    raw.forEach((ep, i) => { if (!used.has(i)) add({ sev: 'waste', i, text: `${E.epLine(L, ep)}: nothing needs this. It still costs ${A.epDays} day to build and upkeep after launch.`, fix: { remove: i } }); });
    const features = {};
    /* An optional call (op.optional) never stops its requirement from working: missing it is a
       risk that launch day finds (a big upload that cannot resume), not a broken feature. */
    issues.forEach(x => { const o = x.op && ops.find(y => y.id === x.op); if (o && o.optional && x.sev === 'break') { x.sev = 'risk'; x.text = x.text + (o.optionalWhy ? ' ' + o.optionalWhy : ''); } });
    scope.forEach(fid => { const mine = ops.filter(o => o.fid === fid && !o.optional); if (ops.some(o => o.fid === fid)) features[fid] = { ok: mine.every(o => served[o.id] != null), missing: mine.filter(o => served[o.id] == null).map(o => o.need) }; });
    const out = { ops, served, issues, features, used, penalties: issues.filter(x => x.penalty).map(x => x.penalty),
      has: (opId, flag) => { const i = served[opId]; return i != null && !!eps[i][flag]; }, rpc: raw.some(E.isRpc) };
    if (apiCache.size > 200) apiCache.clear();
    apiCache.set(key, out);
    return out;
  };
  /* Apply one fix to a copy of the state (used by Review's what-ifs). */
  E.applyApiFix = (S, fix) => {
    const eps = S.api.eps = S.api.eps || [];
    if (fix.addEp) eps.push(JSON.parse(JSON.stringify(fix.addEp)));
    else if (fix.remove != null) eps.splice(fix.remove, 1);
    else if (fix.patch) Object.assign(eps[fix.i], JSON.parse(JSON.stringify(fix.patch)));
  };

  /* ---------- request trace ----------
     Walk one endpoint's request through the city, hop by hop, the way you
     would narrate it at the whiteboard: client, edge, gateway, service, the
     stores it touches, anything it hands off to, and the response. */
  /* High-level design: walk one functional requirement's calls through the city,
     endpoint by endpoint, stopping at the first one that cannot get through. */
  /* What a walk depends on: which buildings, how they are set up and wired, the API and the
     model. Moving a building to another lot changes nothing about the path. */
  E.buildSnap = (L, S) => JSON.stringify([S.build.items.map(it => { const o = {}; Object.keys(it).sort().forEach(k => { if (k !== 'c' && k !== 'r' && k[0] !== '_') o[k] = it[k]; }); return o; }).sort((a, b) => a.id < b.id ? -1 : 1), S.build.roads.map(r => r.join('>')).sort(), (S.api.eps || []).map(E.epCore), (S.model && S.model.ents) || null]);
  E.reqEndpoints = (L, S, fid) => { const ac = E.apiCheck(L, S); if (!ac) return []; return [...new Set(L.api.ops.filter(o => o.fid === fid).map(o => ac.served[o.id]).filter(i => i != null))]; };
  E.walkReq = (L, S, fid, opts) => {
    const eps = E.reqEndpoints(L, S, fid), steps = [];
    if (E.SEQ(S)) { const sq = E.seqRead(L, S, fid); if (!sq.ok) return { ok: false, steps, why: sq.why.charAt(0).toUpperCase() + sq.why.slice(1) + '.', seq: sq.at }; }
    if (!eps.length) return { ok: false, steps, why: 'No endpoint in your API answers this requirement, so nothing can walk it. Add one in the API step, or live with it.' };
    for (const i of eps) {
      const t = E.trace(L, S, i, Object.assign({}, opts, { fid, part: steps.length, parts: eps.length }));
      if (!t) continue;
      steps.push(Object.assign({ i }, t));
      if (!t.ok || (opts && opts.load && !t.holds)) return { ok: false, steps, why: t.ok ? (t.verdict || 'It buckles under the peak.') : t.why, peak: !!(opts && opts.load) };
    }
    return { ok: true, steps, ms: Math.max(0, ...steps.map(x => x.ms || 0)), peak: !!(opts && opts.load), risk: steps.some(x => x.risk) };
  };
  /* What each building hosts, read from the walks that get through: endpoints on
     services, tables on databases, hot tables on caches, cached reads on the edge. */
  E.hosts = (L, S) => {
    const ac = E.apiCheck(L, S), out = {}, nodes = Object.fromEntries(E.nodes(L, S).map(n => [n.id, n]));
    if (!ac) return out;
    const add = (id, k, v) => { const o = out[id] = out[id] || { eps: [], tables: [], fids: [] }; if (!o[k].includes(v)) o[k].push(v); };
    (S.api.eps || []).forEach((ep, i) => {
      const op = ac.ops.find(o => ac.served[o.id] === i); if (!op) return;
      const t = E.trace(L, S, i); if (!t || !t.ok) return;
      const tabs = (L.needs[op.fid] || []).filter(e => E.ent(L, S, e)).map(e => (L.tables || {})[e] || e);
      t.hops.forEach(h => { const n = nodes[h.id]; if (!n) return; const cat = (SDT.get('component', n.kind) || {}).cat;
        add(h.id, 'fids', op.fid);
        if (cat === 'service') add(h.id, 'eps', E.epLine(L, ep));
        else if (cat === 'data') tabs.forEach(x => add(h.id, 'tables', x));
        else if (cat === 'cache') tabs.forEach(x => add(h.id, 'tables', x));
        else if (cat === 'edge' && op.read && op.public) add(h.id, 'eps', E.epLine(L, ep)); });
    });
    return out;
  };
  E.trace = (L, S, i, opts) => {
    opts = opts || {}; L = E.W(L, S);
    const raw = (S.api.eps || [])[i]; if (!raw) return null;
    const ep = E.normEp(raw), ac = E.apiCheck(L, S);
    /* One endpoint can serve several requirements (an eRx that is stored, priced and texted): walk the one asked for. */
    const op = (opts.fid && ac.ops.find(o => ac.served[o.id] === i && o.fid === opts.fid)) || ac.ops.find(o => ac.served[o.id] === i);
    const nodes = E.nodes(L, S), byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    const cat = n => (SDT.get('component', n.kind) || {}).cat, nm = n => E.nodeName(n);
    const out = id => E.edgesFor(S, op ? op.fid : null).filter(r => r[0] === id).map(r => r[1]).filter(x => byId[x]);
    const hops = [], roads = [];
    const fail = why => ({ ok: false, hops, roads, why, line: E.epLine(L, raw) });
    if (!op) return fail(`Nothing a ${SDT.word('one')} does calls this endpoint. It is cost without a reason.`);
    const f = L.features.find(x => x.id === op.fid), b = f.build;
    const mm = E.evaluate(L, S).metrics[op.fid], svc = (mm && mm.svc && nodes.find(n => n.id === mm.svc)) || E.svcsFor(L, S, op.fid, b.svc)[0];
    if (!svc) return fail(`There is no ${SDT.skinName(b.svc, true)} in your design set to handle it.`);
    /* Shortest road path from the internet to the service. */
    const prev = { internet: null }, q = ['internet'];
    while (q.length) { const x = q.shift(); if (x === svc.id) break; out(x).forEach(y => { if (!(y in prev)) { prev[y] = x; q.push(y); } }); }
    if (!(svc.id in prev)) return fail(`No road leads from the internet to ${nm(svc)}. ${SDT.word('Many')} cannot reach it.`);
    const path = []; for (let x = svc.id; x; x = prev[x]) path.unshift(x);
    const rpc = E.isRpc(raw), read = op.read;
    hops.push({ id: 'internet', text: `${op.from ? op.from + ' sends' : `A ${SDT.word('one')}'s ${rpc ? 'app calls' : 'browser sends'}`} ${E.epLine(L, raw)}` });
    for (let k = 1; k < path.length; k++) {
      const n = byId[path[k]]; roads.push([path[k - 1], path[k]]);
      const c = cat(n);
      if (n.kind === 'edge') hops.push({ id: n.id, text: `${nm(n)}: screens out bots${rpc ? '; RPC calls cannot be cached here, so it passes them on' : read && op.public ? '; repeat reads of the same page come straight from the edge cache' : read ? '; personal data, so nothing is cached at the edge' : '; writes pass straight through'}.` });
      /* The gateway can itself be the building that serves a requirement (a rate limiter): it does the work instead of routing. */
      else if (c === 'gateway' && n.id === svc.id) hops.push({ id: n.id, text: `${nm(n)}: ${ep.auth ? 'checks the key, ' : ''}${b.svcText || `handles "${op.need}"`}.` });
      else if (c === 'gateway') hops.push({ id: n.id, text: `${nm(n)}: ${ep.auth ? 'checks the sign-in token, ' : (op.own ? 'no sign-in check (anyone could call this), ' : '')}${ep.rate ? 'applies the rate limit, ' : ''}${rpc ? 'translates gRPC-Web, ' : ''}routes to ${nm(svc)}.`, warn: op.own && !ep.auth });
      else if (n.id === svc.id) hops.push({ id: n.id, text: `${nm(n)}: handles "${op.need}"${ep.idem ? '; the idempotency key turns a retry into a no-op' : ''}.` });
      else hops.push({ id: n.id, text: `${nm(n)}: passes it along.` });
    }
    /* What the service touches. */
    const tc = op.touch || { r: L.needs[op.fid] || [] };
    const on = ids => (ids || []).filter(id => E.ent(L, S, id));
    const en = id => E.table(L, S, id);
    const ents = on([].concat(tc.w || [], tc.u || [], tc.r || []));
    const keyFields = id => { const fs = E.entFields(L, S, id).map(SDT.snake); return fs.slice(0, 4).join(', ') + (fs.length > 4 ? '…' : ''); };
    const touched = out(svc.id).map(id => byId[id]);
    const cache = touched.find(n => cat(n) === 'cache'), stores = touched.filter(n => cat(n) === 'data' && n.kind !== 'searchidx'), idx = touched.find(n => n.kind === 'searchidx');
    const useIdx = ((L.features.find(x => x.id === op.fid) || {}).build || {}).better === 'searchidx' && idx;   // a requirement whose better building is a search index reads from it
    /* Public reads are cached; a requirement can also cache personal reads (a precomputed feed) by saying what the cache holds (build.cacheText). */
    if (read && cache && (op.public || b.cacheText) && !useIdx) { roads.push([svc.id, cache.id]); hops.push({ id: cache.id, text: `${nm(cache)}: ${b.cacheText || 'hot items answered from memory; a miss falls through to the database'}.` }); }
    /* A requirement whose only store is a cache (token buckets in Redis): the cache is the store. */
    const cacheOnly = (b.store || []).length && b.store.every(k => (SDT.get('component', k) || {}).cat === 'cache');
    if (useIdx) { roads.push([svc.id, idx.id]); hops.push({ id: idx.id, text: `${nm(idx)}: finds what matches the query.` }); }
    else if (cacheOnly) { if (!cache) return fail(`${nm(svc)} has no road to ${SDT.skinName(b.store[0], true)}, so there is nowhere shared to keep the counts.`); roads.push([svc.id, cache.id]); hops.push({ id: cache.id, text: `${nm(cache)}: ${b.cacheText || 'reads and updates it in memory'}.` }); }
    else if (!stores.length) return fail(`${nm(svc)} has no database to ${read ? 'read' : 'store'} ${ents.map(id => E.entDef(L, id).name).join(', ') || 'anything'}.`);
    else if (!useIdx) {
      const st = stores[0]; roads.push([svc.id, st.id]);
      const inv = E.ent(L, S, 'inventory'), guarded = inv && inv.flags.contended && inv.fields.includes('version');
      const parts = [];
      if (on(tc.w).length) parts.push('writes ' + on(tc.w).map(id => `${en(id)} (${keyFields(id)})`).join(', '));
      if (on(tc.u).length) parts.push(on(tc.u).map(id => id === 'inventory' ? (guarded ? 'takes one from inventory only if its version still matches' : 'takes one from inventory, unguarded') : 'updates ' + en(id)).join(', '));
      if (on(tc.r).length) parts.push((parts.length ? 'checks ' : 'reads ') + on(tc.r).map(id => `${en(id)}${parts.length ? '' : ` (${keyFields(id)})`}`).join(', '));
      const tx = !read && st.kind === 'sql' && on([].concat(tc.w || [], tc.u || [])).length > 1;
      hops.push({ id: st.id, text: `${nm(st)}: ${parts.join('; ') || 'nothing to read or write: the model has none of it'}${tx ? ', all in one transaction' : ''}.`, warn: !!(tc.u && tc.u.includes('inventory') && inv && !guarded) });
    }
    /* Push: the service publishes to the open connections (Web PubSub), so the people waiting hear at once. */
    if (b.push) { const pn = touched.find(n => n.kind === b.push); if (pn) { roads.push([svc.id, pn.id]); hops.push({ id: pn.id, text: `${nm(pn)}: ${b.pushText || 'pushes it to every open connection that should hear about it'}.` }); } }
    if (b.bytes && op.bytes) {
      const bl = touched.find(n => n.kind === b.bytes);
      if (!bl) return fail(`${nm(svc)} has no road to ${SDT.skinName(b.bytes, true)}, so it cannot sign for the file's bytes.`);
      const m = E.evaluate(L, S).metrics[op.fid] || {};
      /* The signed link goes back to the client first; then the app itself carries the bytes to storage. */
      if (m.direct) { const eg = m.edgeBytes && nodes.find(n => n.kind === 'edge' && out(n.id).includes(bl.id));
        hops.push({ id: 'internet', back: true, text: `${nm(byId.internet)}: ${nm(svc)} hands back a short-lived signed link for ${nm(bl)}.`, say: `I get back a one-time link to ${read ? 'download' : 'upload'} my file.` });
        if (eg) { roads.push(['internet', eg.id], [eg.id, bl.id]); hops.push({ id: eg.id, text: `${nm(eg)}: the nearest edge carries the bytes the rest of the way.`, say: `My app goes through ${nm(eg)}, close to me.` }); } else roads.push(['internet', bl.id]);
        hops.push({ id: bl.id, text: `${nm(bl)}: the app ${read ? 'downloads' : 'uploads'} the bytes straight ${read ? 'from' : 'to'} storage with the link. The service never touches them.`, say: read ? `My file streams straight from ${nm(bl)}.` : `My app sends the file straight to ${nm(bl)}, in parts.` }); }
      else { roads.push([svc.id, bl.id]); hops.push({ id: bl.id, text: `${nm(bl)}: the bytes pass through ${nm(svc)} on their way, which ties it up and hits request-size limits for big files. Nothing on this path lets the app send them to ${nm(bl)} itself.`, warn: true }); }
    }
    if (b.ext && !read) {
      /* The hand-off: straight to the outside system, or through a queue (and the workers that read it). */
      const xn = byId[b.ext], xname = b.extName || (xn ? SDT.skinName(xn.kind, true) : 'Payment provider'), pay = b.ext === 'payment';
      const hand = [], seen = { [svc.id]: null }, bq = [svc.id];
      while (bq.length) { const x = bq.shift(); if (x === b.ext) break; out(x).forEach(y => { const n = byId[y]; if (!(y in seen) && n && (y === b.ext || cat(n) === 'queue' || n.kind === 'worker')) { seen[y] = x; bq.push(y); } }); }
      if (b.ext in seen) for (let x = b.ext; x !== svc.id; x = seen[x]) hand.unshift(x);
      if (!hand.length) return fail(`${nm(svc)} has no road to ${pay ? 'the payment provider' : xname}. ${pay ? 'Nobody gets charged.' : b.extFail || 'The hand-off never happens.'}`);
      const queued = hand.some(id => cat(byId[id]) === 'queue');
      let prevId = svc.id;
      hand.forEach(id => {
        roads.push([prevId, id]); prevId = id; const n = byId[id];
        if (id === b.ext) return;
        if (cat(n) === 'queue') hops.push({ id, text: `${nm(n)}: ${pay ? 'holds the payment job so the shopper is not left waiting' : b.queueText || 'holds the job, so nobody waits and nothing is lost if the next step is slow'}.` });
        else hops.push({ id, text: `${nm(n)}: ${b.workerText || 'picks up the job and calls ' + xname}.` });
      });
      const comp = SDT.get('component', xn && xn.kind) || {};
      hops.push({ id: b.ext, text: pay ? `Payment provider: charges the card${queued ? ' when the queue hands it over' : ' while the shopper waits'}.` : `${xname}: ${b.extText || comp.hop || 'does its part'}${queued ? '' : `, while ${nm(svc)} waits on it`}.` });
    }
    const m = E.evaluate(L, S).metrics[op.fid] || {};
    if (!m.working) return fail(m.why ? m.why.charAt(0).toUpperCase() + m.why.slice(1) + '.' : 'This feature does not work yet.');
    const code = (ep.codes || []).find(c => c < 300) || 200;
    const names = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content' };
    const reply = rpc ? 'OK' : `${code} ${names[code] || ''}`.trim();
    /* What the customer would say at each stop: what they did, what is happening for them, and how it ended
       (shown big in the walk; the technical line stays under it). */
    const who = (L.features.find(x => x.id === op.fid) || {}).title || op.need;
    hops.forEach((h, k) => {
      if (h.say) return;
      const n = byId[h.id], c = n ? cat(n) : null;
      h.say = k === 0 ? (opts && opts.part ? `Next, my app calls ${E.epLine(L, ep)}.` : `I tap "${who}" in the app.`)
        : c === 'edge' ? `${nm(n)} picks up my request close to where I am.`
        : c === 'gateway' && n.id === svc.id ? `${nm(n)} checks my request and decides.`
        : c === 'gateway' ? (ep.auth ? `${nm(n)} checks that it's really me.` : `${nm(n)} lets my request through.`)
        : n && n.id === svc.id ? `${nm(n)} gets to work on it.`
        : c === 'cache' ? `${nm(n)} already has it in memory: quick.`
        : c === 'data' || c === 'searchidx' ? (read ? `${nm(n)} finds what I asked for.` : `${nm(n)} saves it for me.`)
        : c === 'queue' ? `It's queued, so I don't have to wait.`
        : n && n.kind === 'worker' ? `A worker picks it up in the background.`
        : c === 'realtime' ? `Everyone with the app open sees it right away.`
        : c === 'external' ? `${nm(n)} does its part.`
        : `${nm(n)} passes it along.`;
    });
    /* Every walk circles back to the client: the reply returns the way it came, a delivery network
       reaches the person's device, a push hub shows the change on every open screen. */
    if (E.pathMode(S) && hops.length && hops[hops.length - 1].id !== 'internet') {
      const xn = b.ext && byId[b.ext], dl = xn && (SDT.get('component', xn.kind) || {}).delivers && !read;
      const ph = b.push && hops.some(h => byId[h.id] && byId[h.id].kind === b.push);
      if (dl) roads.push([b.ext, 'internet']);
      const ms = mm && mm.latency ? `about ${mm.latency} ms` : 'a moment';
      hops.push({ id: 'internet', back: true, say: dl ? `It arrives on my phone. That's what I wanted.` : opts && opts.parts > 1 && opts.part < opts.parts - 1 ? `That part's done in ${ms}. One more call to go.` : read ? `Done! I see what I asked for, after ${ms}.` : `Done! "${who}" worked, after ${ms}.`, text: dl ? `${nm(byId.internet)}: it arrives on the person's device.` : ph ? `${nm(byId.internet)}: the reply (${reply}) comes back, and the change shows up live on every open screen.` : `${nm(byId.internet)}: the reply comes back the same way, ${reply}.` });
    }
    if (!opts.load) return { ok: true, hops, roads, op, line: E.epLine(L, raw), reply, ms: m.latency };
    /* Drop day: the same request at the level's peak. Each hop says what it
       does with the extra traffic; the feature's capacity decides the end. */
    /* Drops hit browsing and checkout hardest; tracking an order barely moves. */
    const load = Math.max(1, Math.round((L.dropX || 10) * (op.peak != null ? op.peak : 1))), cap = m.scale;
    const add = (id, t, warn) => { const h = hops.find(x => x.id === id); if (h) { h.load = t; if (warn) h.lwarn = true; } };
    const has = k => touched.some(n => n.kind === k) || path.some(id => byId[id] && byId[id].kind === k);
    add('internet', `${SDT.word('Peak')}: about ${load}x the usual traffic hits this endpoint${load < (L.dropX || 10) ? ` (the peak is ${L.dropX || 10}x, but most of it lands on ${SDT.esc(L.peakLands || 'browsing and checkout')})` : ''}.`);
    path.forEach(id => {
      const n = byId[id]; if (!n) return;
      if (n.kind === 'edge') add(id, read && op.public && !rpc ? 'Takes most repeat reads off everything behind it.' : 'Cannot help: every call goes through to the services.');
      else if (cat(n) === 'gateway') add(id, ep.rate ? 'The rate limit turns away bot floods before they cost you.' : 'No rate limit: bots get the same access as fans.', !ep.rate && op.money);
      else if (n.id === svc.id) add(id, `Scales out with more instances; the hard limits are behind it.`);
    });
    if (cache && hops.some(h => h.id === cache.id)) add(cache.id, 'Hot items stay in memory: the database barely notices.');
    stores.slice(0, 1).forEach(st => add(st.id, st.kind === 'nosql' ? 'Spreads reads and writes across partitions.' : (read ? (cache ? 'One primary answers every read that misses the cache.' : 'No cache in front: one primary answers every single read.') : 'One primary takes every write; fine while writes are few.'), st.kind === 'sql' && read && !cache));
    const inv = E.ent(L, S, 'inventory'), guarded = inv && inv.flags.contended && inv.fields.includes('version');
    if (op.money && stores[0]) add(stores[0].id, guarded ? 'Thousands race for the same pairs; the version check lets exactly one win each.' : 'Thousands race for the same pairs, and nothing stops two from winning the last one.', !guarded);
    const qn = touched.find(n => cat(n) === 'queue');
    const qh = hops.find(h => byId[h.id] && cat(byId[h.id]) === 'queue');
    if (qh) add(qh.id, b.ext && b.ext !== 'payment' ? 'The rush piles up here; the workers drain it at their own pace.' : 'The rush piles up here instead of timing out at the provider.');
    if (b.ext && !read && !qh) add(b.ext, b.ext === 'payment' ? 'The provider slows under the rush, and every shopper waits on it.' : 'It slows under the rush, and every request waits on it.', true);
    const holds = cap >= load;
    const msLoad = Math.round(m.latency * (holds ? 1 + 0.6 * load / Math.max(cap, 1) : 4));
    const fixes = [];
    if (read && op.public && !rpc && !has('edge')) fixes.push('a CDN in front for repeat reads');
    if ((read || (L.features.find(x => x.id === op.fid) || {}).cacheWrites) && !has('cache')) fixes.push('a cache in front of the database');
    if (!stores.some(st => st.kind === 'nosql') && read) fixes.push('a store that scales out (Cosmos DB)');
    if (!read && b.ext && !qh) fixes.push('a queue to absorb the rush');
    return { ok: true, load, cap, holds, hops, roads, op, line: E.epLine(L, raw), reply: holds ? reply : (rpc ? 'UNAVAILABLE' : '503 Service Unavailable'), ms: msLoad,
      verdict: holds ? `Holds at ${load}x (this path carries about ${cap}x).` : `Breaks at ${load}x: this path tops out around ${cap}x.${fixes.length ? ' Try ' + fixes.slice(0, 2).join(', or ') + '.' : ''}`,
      risk: op.money && !guarded ? 'It answers, but it can sell the last pair twice.' : '' };
  };

  /* Hotfix choices after launch, each priced against the season. */
  E.hotfixOptions = (L, S) => {
    L = E.W(L, S);
    const base = E.season(L, S), fixes = (S.launch && S.launch.fixes) || {};
    return base.inc.filter(r => !r.ok).map(r => {
      const def = L.incidents.find(x => x.id === r.id) || {}, hf = def.hotfix; if (!hf) return null;
      const c = JSON.parse(JSON.stringify(S)); c.launch = c.launch || { results: base.inc }; c.launch.results = c.launch.results || base.inc;
      c.launch.fixes = Object.assign({}, fixes); if (fixes[r.id]) delete c.launch.fixes[r.id]; else c.launch.fixes[r.id] = true;
      const alt = E.season(L, c).profit;
      return { id: r.id, title: r.title, icon: r.icon, partial: r.partial, hf, on: !!fixes[r.id], delta: fixes[r.id] ? base.profit - alt : alt - base.profit, perDay: def.perDay };
    }).filter(Boolean);
  };

  /* ---------- launch day ---------- */
  E.ctx = (L, S, ev) => ({
    ev, state: S,
    inScope: id => E.inScope(S, id),
    storyOk: id => E.storyCheck(L, S).ok(id),
    api: E.apiCheck(L, S) || { has: () => false },
    dropX: L.dropX || 10,
    title: id => (L.features.find(f => f.id === id) || {}).title || id,
    nodeName: id => E.nodeName(E.nodes(L, S).find(n => n.id === id))
  });
  E.peakPerMin = L => L.dailyRevenue / 1440 * (L.dropX || 10);   // drop-day traffic multiple
  E.runIncidents = (L, S) => {
    const ev = E.evaluate(L, S), ctx = E.ctx(L, S, ev);
    const st = E.staffing(L, S, E.keep(L, S));
    const pace = st.ratio > 1 ? st.ratio : (st.slack >= st.up * 0.2 ? 0.85 : 1);
    const down = Math.round((ev.detectMin + ev.deployMin) * pace);
    const perMin = E.peakPerMin(L);
    return E.launchEvents(L, S).map(inc => {
      const r = inc.test(ctx);
      const k = inc.atRisk / 10;
      const pn = E.pen(L), unprotected = Math.round(perMin * down * k * 4 * pn);
      const loss = r.ok ? Math.round(perMin * 0.5 * k) : (r.partial ? Math.round(unprotected / 2) : unprotected);
      const rep = Math.min(0.9, (r.ok ? 0 : (r.partial ? (inc.rep || 0) / 2 : (inc.rep || 0))) * pn);
      return { id: inc.id, title: inc.title, icon: inc.icon, group: inc.group, tests: inc.tests || null, hits: inc.hits || inc.fids || null, ok: r.ok, partial: !!r.partial, why: r.why, fix: r.fix, loss, unprotected, rep, minutes: r.ok ? 0 : (r.partial ? Math.ceil(down / 2) : down) };
    });
  };
  /* The mode decides what launch day tests. Quick asks "does it work?": every
     functional requirement above the line is tried by real users, the level's
     correctness events play (kind 'works': data and API mistakes), and one mild
     spike arrives. Full asks "did you keep your promises?": every level event
     plays, each testing a non-functional requirement at the full peak. States
     without a session (scenarios, calibration) play Full. */
  E.modeOf = S => (S && S.session && S.session.mode) || 'full';
  E.quickSpike = L => {
    const q = L.quickSpike || {}, x = q.x || Math.max(2, Math.round((L.dropX || 10) / 3));
    return { x, hits: q.hits || [], title: q.title || `Launch-day buzz: ${x}x normal traffic` };
  };
  E.launchEvents = (L, S) => {
    const lv = L.incidents.filter(inc => (!inc.fids || inc.fids.some(f => E.inScope(S, f))) && E.worldIs(L, S, inc.when));
    if (E.modeOf(S) !== 'quick') return lv.map(inc => Object.assign({}, inc, { group: inc.kind === 'works' ? 'works' : 'promise' })).sort((a, b) => (a.group === 'works') - (b.group === 'works'));
    const many = (L.words && L.words.Many) || 'Customers';
    const smoke = E.buildable(L, S).map(fid => {
      const f = L.features.find(x => x.id === fid) || {};
      return { id: 'works:' + fid, group: 'works', hits: [fid], title: `${many} try it: ${f.title}`, icon: f.icon || 'check', atRisk: 6, rep: 0.03, test: ctx => {
        const m = ctx.ev.metrics[fid];
        return m && m.working ? { ok: true, why: '', fix: 'It works end to end, the way you walked it.' } : { ok: false, why: (m && m.why) || 'it does not work end to end', fix: '' };
      } };
    });
    const works = lv.filter(inc => inc.kind === 'works').map(inc => Object.assign({}, inc, { group: 'works' }));
    const sp = E.quickSpike(L), hits = sp.hits.filter(f => E.inScope(S, f));
    const spike = hits.length ? [{ id: 'buzz', group: 'spike', hits, title: sp.title, icon: 'bolt', atRisk: 10, rep: 0.05, test: ctx => {
      const low = hits.filter(f => { const m = ctx.ev.metrics[f]; return m && m.working && m.scale < sp.x; });
      const t = f => (L.features.find(x => x.id === f) || {}).title || f;
      return { ok: !low.length, partial: low.length && low.length < hits.length, why: low.map(f => `${t(f)} tops out at ${ctx.ev.metrics[f].scale}x`).join('; '), fix: `${sp.x}x is well inside what the design carries.` };
    } }] : [];
    return smoke.concat(works, spike);
  };
  /* Daily sales once live: base x feature boosts x page-speed effect. */
  E.daily = (L, S, ev) => {
    const boosts = [];
    const rf = E.revenueFid(L);
    if (!ev.metrics[rf] || !ev.metrics[rf].working) return { amount: 0, boosts: [{ label: L.revenueWhy || 'Checkout not working: no sales', pct: -100 }] };
    let m = 1;
    const inScope = E.scopeIds(L, S);
    E.features(L, S).forEach(f => { if (f.missing && !inScope.includes(f.id)) { m *= 1 - f.missing; boosts.push({ label: f.missingWhy || `Missing ${f.title}`, pct: -Math.round(f.missing * 100) }); } });
    inScope.forEach(id => {
      const f = E.feature(L, S, id);
      if (!f.boost) return;
      const mt = ev.metrics[id];
      if (f.build && !(mt && mt.working)) return;
      const slow = mt && mt.latency > 500;
      const b = slow ? f.boost / 2 : f.boost;
      m += b; boosts.push({ label: f.title + (slow ? ` (slow: p99 ${mt.latency} ms)` : ''), pct: Math.round(b * 100) });
    });
    const works = id => ev.metrics[id] && ev.metrics[id].working;
    const disc = L.discovery || [];
    const acd = L.api ? E.apiCheck(L, S) : null;
    if (acd) acd.penalties.filter(p => p.sales).forEach(p => { m *= 1 - p.sales; boosts.push({ label: p.label, pct: -Math.round(p.sales * 100) }); });
    if (disc.length && !disc.some(works)) { m *= 0.2; boosts.push({ label: 'No way to find products (browse or search)', pct: -80 }); }
    (L.brokenPenalties || []).forEach(bp => { if (L.features.some(f => f.id === bp.fid) && !works(bp.fid)) { m *= bp.keep; boosts.push({ label: bp.label, pct: -Math.round((1 - bp.keep) * 100) }); } });
    const b = ev.metrics[L.speedFeature || E.revenueFid(L)];
    if (b && b.working) {
      const sp = b.latency <= 100 ? 0.08 : b.latency <= 200 ? 0.06 : b.latency <= 500 ? 0 : -0.1;
      if (sp) { m += sp; boosts.push({ label: sp > 0 ? `Fast pages (p99 ${b.latency} ms)` : `Slow pages (p99 ${b.latency} ms)`, pct: Math.round(sp * 100) }); }
    }
    /* Promises from the Invest phase: keeping the ones that matter builds trust;
       breaking any costs it. */
    const keyCells = new Set(L.nfrKey.filter(k => k.want).map(k => k.cell));
    const g = E.gauges(L, S, ev).filter(x => E.inScope(S, x.fid));
    const kept = g.filter(x => x.met && keyCells.has(x.cell)), broken = g.filter(x => !x.met);
    if (kept.length) { m += kept.length * 0.01; boosts.push({ label: `Promises kept (${kept.length})`, pct: kept.length }); }
    if (broken.length) { m -= broken.length * 0.02; boosts.push({ label: `Promises broken: ${broken.map(x => x.feature + ' ' + x.quality.toLowerCase()).join(', ')}`, pct: -broken.length * 2 }); }
    return { amount: Math.round(L.dailyRevenue * m), boosts };
  };
  E.revenueDay = (L, S, ev) => E.daily(L, S, ev).amount;
  /* The requirement that earns the money: the level says which, else its first core requirement. */
  E.revenueFid = L => L.revenueFeature || ((L.features || []).find(f => f.kind === 'core') || {}).id;
  /* The score: profit over the season. No ceiling; stars come from the level's targets. */
  E.season = (L, S) => {
    L = E.W(L, S);
    const ev = E.evaluate(L, S);
    const inc = S.launch && S.launch.results ? S.launch.results : E.runIncidents(L, S);
    const launchDay = Math.ceil(E.days(L, S).total);
    const daysLive = Math.max(0, L.season - launchDay);
    const d = E.daily(L, S, ev);
    const exploits = [];
    const ac = E.apiCheck(L, S);
    const pn = E.pen(L), hurt = p => ({ cost: Math.round((p.cost || 0) * pn), rep: Math.min(0.9, (p.rep || 0) * pn), label: p.label });
    if (ac) ac.penalties.filter(p => p.cost || p.rep).forEach(p => exploits.push(hurt(p)));
    if (S.model && (S.model.ents || S.model.slots)) E.storyCheck(L, S).penalties.forEach(p => exploits.push(hurt(p)));
    E.designRisks(L, S).forEach(r => exploits.push(hurt(r.penalty)));
    const keep = E.keep(L, S), staff = E.staffing(L, S, keep);
    const drag = staff.ratio > 1 ? Math.min(0.25, (staff.ratio - 1) * 0.3) : 0;
    if (drag) d.boosts.push({ label: `Understaffed: upkeep slips (${staff.up} of ${staff.cap} days a week)`, pct: -Math.round(drag * 100) });
    const ckm0 = ev.metrics.checkout;
    if (L.pciFine && ckm0 && ckm0.working && ckm0.security < 1) exploits.push({ cost: L.pciFine, rep: 0.05, label: 'Card payments with no security: compliance fine', pci: true });
    /* Hotfixes after launch: the damage stops when the fix lands, but trust
       only partly comes back and money already lost stays lost. */
    const fixes = (S.launch && S.launch.fixes) || {};
    const live0 = Math.max(0, L.season - launchDay);
    const ongoing = [], fixed = [];
    const effRep = r => {
      const def = L.incidents.find(x => x.id === r.id) || {}, hf = def.hotfix;
      if (r.ok || !hf || !fixes[r.id]) return r.rep || 0;
      const share = live0 ? Math.min(1, hf.lag / live0) : 1;
      return (r.rep || 0) * ((L.hotfixResidual != null ? L.hotfixResidual : 0.35) + (1 - (L.hotfixResidual != null ? L.hotfixResidual : 0.35)) * share);
    };
    inc.forEach(r => {
      if (r.ok) return;
      const def = L.incidents.find(x => x.id === r.id) || {}, hf = def.hotfix, isFixed = hf && fixes[r.id];
      if (isFixed) fixed.push({ id: r.id, label: hf.label, cost: hf.cost, lag: hf.lag });
      if (def.perDay) { const d = isFixed ? Math.min(hf.lag, live0) : live0; ongoing.push({ id: r.id, label: def.perDay.label, cost: Math.round(def.perDay.cost * (r.partial ? 0.5 : 1) * d * E.pen(L)), days: d, quote: def.perDay.quote }); }
    });
    const repMult = inc.map(r => ({ rep: effRep(r) })).concat(exploits).reduce((m, r) => m * (1 - (r.rep || 0)), 1) * (1 - drag);
    const losses = inc.reduce((t, r) => t + r.loss, 0) + exploits.reduce((t, x) => t + (x.cost || 0), 0) + ongoing.reduce((t, o) => t + o.cost, 0) + fixed.reduce((t, f) => t + f.cost, 0);
    const spend = E.spent(L, S);
    const salaryNow = E.dailySalary(L, S);
    const team = E.teamCost(L, S, launchDay);
    const late = Math.max(0, launchDay - L.days);
    const latePenalty = late ? L.latePenalty : 0;
    const credit = L.creditLine || 0;
    /* Cash at launch; borrow up to the credit line, past it the company folds. */
    const preCash = L.cash - spend - team;
    let loan = 0, loanFee = 0, bankruptDay = null, bankruptBefore = false;
    if (preCash < 0) {
      if (-preCash > credit) { bankruptBefore = true; bankruptDay = Math.max(1, Math.floor((L.cash + credit - spend) / Math.max(1, salaryNow))); }
      else { loan = -preCash; loanFee = Math.round(loan * (L.loanFee || 0)); }
    }
    let live = daysLive, revenue = 0, teamAfter = 0, running = 0, lost = losses;
    const dailyRev = d.amount * repMult, dailyCost = keep * L.team.salary + E.monthly(S) / 30;
    if (bankruptBefore) { live = 0; lost = 0; }
    else {
      const cash0 = Math.max(0, preCash) - losses - loanFee - latePenalty;
      const room = cash0 + credit - loan;
      const net = dailyRev - dailyCost;
      if (room < 0) { bankruptDay = launchDay; live = 0; }
      else if (net < 0 && room / -net < daysLive) { live = Math.floor(room / -net); bankruptDay = launchDay + live; }
      revenue = Math.round(dailyRev * live);
      teamAfter = Math.round(keep * L.team.salary * live);
      running = Math.round(E.monthly(S) * live / 30);
    }
    const teamPaid = bankruptBefore ? Math.round(salaryNow * bankruptDay) : team;
    const profit = bankruptBefore ? -(spend + teamPaid) : revenue - lost - running - spend - teamPaid - teamAfter - latePenalty - loanFee;
    const bankrupt = bankruptDay != null;
    /* A design review is a hint: a reviewed design can earn two stars at most. */
    /* Outsourcing the API is someone else's design: it tops out at two stars too. */
    const starsRaw = bankrupt ? 0 : L.stars.filter(t => profit >= t).length, reviewCap = (E.reviews(S) > 0 || E.anyOutsourced(S)) && starsRaw > 2;
    const stars = reviewCap ? 2 : starsRaw;
    return { reviewCap, reviews: E.reviews(S), outsourced: E.anyOutsourced(S), outsourcedWhat: [E.modelOutsourced(S) ? 'core entities' : '', E.outsourced(S) ? 'API' : E.apiEpSolves(S) ? (E.apiEpSolves(S) === 1 ? 'one endpoint' : E.apiEpSolves(S) + ' endpoints') : ''].filter(Boolean).join(' and '), ev, inc, exploits, ongoing, fixed, launchDay, daysLive: live, daily: d.amount, boosts: d.boosts, repHit: Math.round((1 - repMult) * 100), revenue, losses: lost, running, spend, team: teamPaid, teamAfter, keep, staff, late, latePenalty: bankruptBefore ? 0 : latePenalty, loan, loanFee, bankrupt, bankruptDay, bankruptBefore, profit, stars };
  };

  /* ---------- scoring against the answer key ---------- */
  E.score = (L, S) => {
    L = E.W(L, S);
    const ev = E.evaluate(L, S), notes = [];
    let area = 'scope'; const note = (w, t) => notes.push({ w, t, area });
    const scope = E.scopeIds(L, S);
    // Requirements
    const FS = E.features(L, S);
    const shown = new Set(E.dealt(L, S).map(f => f.id));
    const core = FS.filter(f => f.kind === 'core'), traps = FS.filter(f => f.kind === 'trap' && shown.has(f.id));
    const coreIn = core.filter(f => scope.includes(f.id)).length;
    const trapsOut = traps.filter(f => S.scope.placed[f.id] === 'bin').length;
    let sScope = coreIn * 3 + 6 * (traps.length ? trapsOut / traps.length : 1) - (scope.length > Math.max(5, core.length) ? 2 : 0);
    core.filter(f => !scope.includes(f.id)).forEach(f => note(10, f.missingWhy ? `${f.missingWhy}. This game it was a must-have.` : `"Users can ${f.title.toLowerCase()}" is a core requirement and it was missing.`));
    traps.filter(f => scope.includes(f.id)).forEach(f => note(6, `${f.title} is scope creep for a launch. Name it as out of scope.`));
    // NFRs
    area = 'nfr';
    const key = L.nfrKey.filter(k => scope.includes(k.cell.split('|')[0]));
    const wants = key.filter(k => k.want), bads = key.filter(k => k.bad);
    const hit = wants.filter(k => k.want.includes(S.invest.cells[k.cell] || 0)).length;
    const keyCells = new Set(key.map(k => k.cell));
    const waste = Object.entries(S.invest.cells).filter(([c, t]) => t && !keyCells.has(c)).length;
    let sNfr = (wants.length ? hit / wants.length * 10 : 10) - waste * 0.5;
    /* Quick: the senior designer set the promises, so the board says nothing about choosing them. */
    const nfrNotes = E.modeOf(S) !== 'quick';
    bads.forEach(k => { if (k.bad.includes(S.invest.cells[k.cell])) { sNfr -= 2; if (nfrNotes) note(7, k.why); } });
    if (nfrNotes) wants.filter(k => !k.want.includes(S.invest.cells[k.cell] || 0)).slice(0, 2).forEach(k => note(5, k.why));
    // Model
    area = 'model';
    const needed = E.neededEnts(L, S), ents = E.ents(L, S);
    const have = needed.filter(id => ents.some(e => e.id === id));
    const extras = ents.filter(e => E.isExtra(L, S, e));
    const stc = E.storyCheck(L, S), passed = stc.stories.filter(r => r.ok).length;
    let sModel = (needed.length ? have.length / needed.length * 4 : 4) + (stc.stories.length ? passed / stc.stories.length * 6 : 6) - extras.length * 0.7;
    needed.filter(id => !have.includes(id)).slice(0, 2).forEach(id => note(8, `${E.entDef(L, id).name} is missing. ${E.entDef(L, id).why || ''}`));
    extras.slice(0, 2).forEach(e => { const d = E.entDef(L, e.id); note(5, d.decoy || d.extra ? `${d.name}: ${d.why}` : `${d.name}: nothing on the roadmap needs it.`); });
    stc.stories.filter(r => !r.ok).slice(0, 3).forEach(r => note(6, `"${r.st.title}" fails: ${r.misses[0]}. ${r.st.fix}`));
    E.designRisks(L, S).forEach(r => note(6, r.why));
    // API
    area = 'api';
    const acs = E.apiCheck(L, S);
    let sApi = 0;
    if (acs && acs.ops.length) {
      const servedN = acs.ops.filter(o => acs.served[o.id] != null).length;
      const risks = acs.issues.filter(x => x.sev === 'risk').length, styles = acs.issues.filter(x => x.sev === 'style' || x.sev === 'waste').length;
      sApi = Math.max(0, servedN / acs.ops.length * 10 - risks * 1 - styles * 0.4);
      if (acs.rpc) note(3, 'You chose RPC for a public, browser-facing API. It built faster, but CDNs could not cache your reads. RPC shines between your own services; REST is the usual pick for shoppers.');
      acs.issues.filter(x => x.sev === 'break').slice(0, 2).forEach(x => note(8, x.text));
      acs.issues.filter(x => x.sev === 'risk').slice(0, 2).forEach(x => note(6, x.text));
      acs.issues.filter(x => x.sev === 'style' || x.sev === 'waste').slice(0, 1).forEach(x => note(3, x.text));
    }
    // Design
    const gauges = E.gauges(L, S, ev);
    const met = gauges.filter(g => g.met).length;
    const built = E.buildable(L, S), working = built.filter(id => ev.metrics[id] && ev.metrics[id].working);
    let sDesign = (gauges.length ? met / gauges.length * 10 : 5) + (built.length ? working.length / built.length * 6 : 0) + (ev.shared.length ? 0 : 2) + (ev.unjustified.length ? 0 : 2);
    area = 'design';
    /* Back of the envelope (Interview prep): the math and the decision it drove. */
    if (L.estimates && L.estimates.length && E.estimateNotes && S.session && S.session.focus === 'coach') { const en = E.estimateNotes(L, S); sDesign += en.pts; en.notes.forEach(n => note(n.w, n.t)); }
    if (ev.shared.length) note(6, 'Two services share one database. Each service should own its store, or deploys couple your teams.');
    if (ev.unjustified.length) note(4, 'Some boxes don\'t trace to any requirement. Every box needs a reason.');
    /* How many Microservices: one per kind of work is the usual answer. Too few mixes busy and quiet work; too many costs days, money and upkeep for nothing. */
    { const svcN = S.build.items.filter(it => it.kind === E.GENERIC).length, kinds = new Set(working.map(id => (L.features.find(f => f.id === id).build || {}).svc).filter(k => E.isNamedSvc(k))).size;
      const mixed = working.filter(id => { const m = ev.metrics[id]; return m.shares && m.shares.others; });
      if (mixed.length) { sDesign -= 1; note(5, `One Microservice runs different kinds of work (${mixed.map(id => (L.features.find(f => f.id === id) || {}).title).slice(0, 3).join(', ')}): at the peak they compete for it. Splitting by kind of work lets each scale on its own.`); }
      else if (kinds && svcN > kinds + 1) { sDesign -= 1; note(4, `${svcN} Microservices for ${kinds} kind${kinds === 1 ? '' : 's'} of work. Each one costs build days, money and weekly upkeep; requirements that change together can share one.`); } }
    gauges.filter(g => !g.met).slice(0, 1).forEach(g => note(5, `You promised ${g.quality.toLowerCase()} of ${g.target} on ${g.feature.toLowerCase()} but delivered ${g.actual}.`));
    // Business
    const season = E.season(L, S);
    const late = season.late, inc = season.inc;
    const survived = inc.reduce((t, r) => t + (r.ok ? 1 : r.partial ? 0.5 : 0), 0);
    let sBiz = Math.max(0, 10 - late) + survived / inc.length * 20 + (E.cashLeft(L, S) >= 0 ? 5 : 0);
    area = 'biz';
    if (!season.daily) { sBiz = Math.min(sBiz, 8); note(9, L.revenueWhy ? L.revenueWhy + '.' : 'Nobody could pay you: checkout was not working.'); }
    if (late) note(6, `You launched ${late} days late and paid the investors' penalty. Smaller scope would have shipped on time.`);
    inc.filter(r => !r.ok).slice(0, 2).forEach(r => note(5, `${r.title}: ${r.why}.`));
    if (season.staff.status === 'over') note(5, `${season.staff.idlePeople} people had nothing to do after launch: about ${SDT.money(season.staff.idlePeople * L.team.salary * season.daysLive)} of idle salary.`);
    if (season.staff.status === 'under') note(6, `Upkeep outgrew the team (${season.staff.up} days a week for ${season.staff.cap} days of people): outages lasted longer and fixes slipped.`);

    const clamp = (v, m) => Math.max(0, Math.min(m, Math.round(v)));
    const parts6 = [
      { id: 'scope', name: 'Functional requirements', score: clamp(sScope, 15), max: 15 },
      { id: 'nfr', name: 'Non-functional requirements', score: clamp(sNfr, 10), max: 10 },
      { id: 'model', name: 'Core entities', score: clamp(sModel, 10), max: 10 },
      { id: 'api', name: 'API', score: clamp(sApi, 10), max: 10 },
      { id: 'design', name: 'High-level design', score: clamp(sDesign, 20), max: 20 },
      { id: 'biz', name: 'Business result', score: clamp(sBiz, 35), max: 35 }
    ];
    const total = parts6.reduce((t, p) => t + p.score, 0);
    notes.sort((a, b) => b.w - a.w);
    area = 'biz';
    if (season.bankrupt) note(10, season.bankruptBefore ? 'The plan cost more than the funding plus everything the bank would lend.' : `Daily costs were higher than daily sales, so the cash ran out on day ${season.bankruptDay}.`);
    if (season.loan) note(4, `You borrowed ${SDT.money(season.loan)} to launch and paid ${SDT.money(season.loanFee)} in fees.`);
    notes.sort((a, b) => b.w - a.w);
    return { parts: parts6, total, season, ending: E.ending(L, season), medals: E.medals(L, S, season), notes: notes.map(n => n.t).filter((t, i, a) => t && a.indexOf(t) === i).slice(0, 4), byArea: notes.reduce((m, n) => { if (n.t && !(m[n.area] = m[n.area] || []).includes(n.t)) m[n.area].push(n.t); return m; }, {}), ev };
  };

  /* Interview prep's score out of 100: the interview steps only, no business result. */
  E.prepScore = (L, S, r) => { r = r || E.score(L, S); const parts = r.parts.filter(p => p.id !== 'biz'); const got = parts.reduce((t, p) => t + p.score, 0), max = parts.reduce((t, p) => t + p.max, 0); return Math.round(got / Math.max(1, max) * 100); };

  /* ---------- endings and medals ---------- */
  E.LADDER = ['Bankrupt', 'Money pit', 'In the red', 'Still standing', '★', '★★', '★★★'];
  E.ending = (L, s) => {
    if (s.bankruptBefore) return { id: 'bankrupt', tier: 0, name: 'Bankrupt before launch', text: `The money ran out on day ${s.bankruptDay}, before the doors ever opened.` };
    if (s.bankrupt) return { id: 'bankrupt', tier: 0, name: `Bankrupt on day ${s.bankruptDay}`, text: 'Costs outran sales and the bank stopped lending. The shop closed.' };
    if (s.stars) return { id: 'stars', tier: 3 + s.stars, name: ['', 'One star', 'Two stars', 'Three stars'][s.stars], text: '' };
    if (s.profit >= 0) return { id: 'standing', tier: 3, name: 'Still standing', text: 'Profitable, but not by enough to impress the investors.' };
    if (s.profit > -250000) return { id: 'red', tier: 2, name: 'In the red', text: 'You lost money, but the company survives to try again.' };
    return { id: 'pit', tier: 1, name: 'Money pit', text: 'You lost a fortune. Somehow the doors stayed open.' };
  };
  E.MEDALS = {
    flawless: { name: 'Flawless launch', good: true, icon: 'shield' }, early: { name: 'Early bird', good: true, icon: 'clock' },
    rightsized: { name: 'Right-sized team', good: true, icon: 'users' }, firsttry: { name: 'Right first time', good: true, icon: 'check' }, three: { name: 'Three-star launch', good: true, icon: 'star' },
    ghost: { name: 'Ghost town', good: false, icon: 'store' }, sink: { name: 'Kitchen sink', good: false, icon: 'gift' },
    penny: { name: 'Penny sneakers', good: false, icon: 'card' }, oversold: { name: 'Oversold', good: false, icon: 'fire' },
    idle: { name: 'Paid to wait', good: false, icon: 'clock' }, late: { name: 'Fashionably late', good: false, icon: 'refresh' },
    open: { name: 'Open doors', good: false, icon: 'globe' }, shared: { name: 'One database to rule them all', good: false, icon: 'db' },
    pci: { name: 'Card sharks welcome', good: false, icon: 'lock' }, sharp: { name: 'Sharp questions', good: true, icon: 'search' }, architect: { name: 'Data architect', good: true, icon: 'grid' }, cleanapi: { name: 'Clean API', good: true, icon: 'check' }, tracer: { name: 'Request whisperer', good: true, icon: 'globe' }, bankrupt: { name: 'Closed for business', good: false, icon: 'x' }
  };
  E.medals = (L, S, s) => {
    L = E.W(L, S);
    const out = [], ev = s.ev, scope = E.scopeIds(L, S);
    const sells = !!(ev.metrics[E.revenueFid(L)] && ev.metrics[E.revenueFid(L)].working);
    const add = (id, text) => out.push(Object.assign({ id, text }, E.MEDALS[id]));
    if (s.inc.length && s.inc.every(i => i.ok) && sells && !s.bankrupt) add('flawless', 'Every launch-day event handled.');
    if (!s.bankruptBefore && sells && L.days - s.launchDay >= 10) add('early', `Launched ${L.days - s.launchDay} days early.`);
    if (s.staff.status === 'good' && sells && !s.bankrupt) add('rightsized', 'Upkeep covered, with spare time to react.');
    if (s.stars === 3) add('three', 'Hit the top profit target.');
    const mustN = Object.keys((S.model && S.model.must) || {}).length + Object.keys((S.api && S.api.must) || {}).length;
    if (mustN && !E.failRuns(S) && !E.failItems(S) && !S.rework && sells && !s.bankrupt) add('firsttry', `${mustN} must-ship check${mustN === 1 ? '' : 's'} passed on the first run, and nothing went back.`);
    const useful = E.questions(L, S).filter(E.qUseful), waste = E.questions(L, S).filter(q => !E.qUseful(q));
    const stm = E.storyCheck(L, S), need = E.neededEnts(L, S), ents = E.ents(L, S);
    if (stm.stories.length && stm.stories.every(r => r.ok) && !ents.some(e => E.isExtra(L, S, e)) && need.every(id => ents.some(e => e.id === id)) && !stm.penalties.length && sells) add('architect', 'Every data story held, with nothing extra on the table.');
    const apm = E.apiCheck(L, S);
    const tr = (S.build && S.build.traced) || {};
    if ((S.api.eps || []).length && (S.api.eps || []).every(ep => tr[JSON.stringify(ep)]) && sells) add('tracer', 'Walked every endpoint through the design before launch.');
    if (apm && apm.ops.length && !apm.issues.length && sells) add('cleanapi', 'Every need served, nothing risky, nothing extra.');
    if (useful.length && useful.every(q => E.asked(S, q.id)) && !waste.some(q => E.asked(S, q.id))) add('sharp', 'Asked every question that mattered, and none that did not.');
    if (!sells && !s.bankruptBefore) add('ghost', 'Nobody could buy a thing.');
    const traps = E.features(L, S).filter(f => f.kind === 'trap' && scope.includes(f.id)).length;
    if (traps >= 3) add('sink', `Shipped ${traps} trap features.`);
    if (s.exploits.some(x => /penny/i.test(x.label))) add('penny', 'Customers set their own prices.');
    const ov = s.inc.find(i => i.id === 'oversell');
    if (ov && !ov.ok && !ov.partial && sells) add('oversold', 'Sold pairs you did not have.');
    if (s.staff.status === 'over' && !s.bankruptBefore) add('idle', `${s.staff.idlePeople} people had nothing to do after launch.`);
    if (s.late >= 15) add('late', `${s.late} days past the deadline.`);
    if (ev.exposed) add('open', 'Services faced the internet with no gateway.');
    if (ev.shared.length) add('shared', 'Several services shared one database.');
    if (s.exploits.some(x => x.pci)) add('pci', 'Took card payments with no security.');
    if (s.bankrupt) add('bankrupt', s.bankruptBefore ? 'Ran out of money before launch.' : `Closed on day ${s.bankruptDay}.`);
    return out;
  };

  /* ---------- decision impact ---------- */
  /* Re-run the season with one decision changed at a time. 'kept' items say what
     a choice you made was worth; 'change' items say what a different choice
     would have added or cost. Values are profit in base units. */
  E.impacts = (L, S0) => {
    const clone = () => { const c = JSON.parse(JSON.stringify(S0)); c.launch = null; c.report = null; return c; };
    const profit = S => E.season(L, S).profit;
    const base = profit(clone());
    const out = [];
    const kept = (label, alt, group) => out.push({ kind: 'kept', group, label, value: base - alt });
    const change = (label, alt, group) => out.push({ kind: 'change', group, label, value: alt - base });
    const scope = E.scopeIds(L, S0);
    scope.forEach(id => {
      const f = L.features.find(x => x.id === id);
      const c = clone(); c.scope.placed[id] = 'bin'; c.api.eps = (c.api.eps || []).filter(ep => ep.fid !== id);
      kept(`Keeping ${f.title} above the line`, profit(c), 'Functional requirements');
    });
    E.features(L, S0).filter(f => !scope.includes(f.id) && f.kind !== 'trap').forEach(f => {
      const c = clone(); c.scope.placed[f.id] = 'road';
      c.api.eps = (c.api.eps || []).concat(((L.api && L.api.reference) || []).filter(ep => ep.fid === f.id).map(ep => JSON.parse(JSON.stringify(ep))));
      change(`Also putting ${f.title} above the line`, profit(c), 'Functional requirements');
    });
    E.questions(L, S0).filter(q => !S0.scope.asked.includes(q.id)).forEach(q => { const c = clone(); c.scope.asked.push(q.id); change(`Asking "${q.q}"`, profit(c), 'Functional requirements'); });
    const working = S => { const ev = E.evaluate(L, S); return Object.keys(ev.metrics).filter(id => ev.metrics[id].working); };
    const before = working(clone());
    S0.build.items.forEach(b => {
      /* Remove it and route around it: whatever called it now calls what it called. */
      const c = clone();
      const ins = c.build.roads.filter(r => r[1] === b.id).map(r => r[0]), outs = c.build.roads.filter(r => r[0] === b.id).map(r => r[1]);
      c.build.items = c.build.items.filter(x => x.id !== b.id);
      c.build.roads = c.build.roads.filter(r => r[0] !== b.id && r[1] !== b.id);
      ins.forEach(a => outs.forEach(o => { if (a !== o && !c.build.roads.some(r => r[0] === a && r[1] === o)) c.build.roads.push([a, o]); }));
      const lost = before.filter(id => !working(c).includes(id));
      const label = `Component ${E.nodeName(b)}`;
      if (lost.length) out.push({ kind: 'kept', group: 'Build', label, value: base - profit(c), essential: lost.map(id => L.features.find(f => f.id === id).title) });
      else kept(label, profit(c), 'High-level design');
    });
    E.ents(L, S0);
    E.storyCheck(L, S0).stories.filter(r => !r.ok).forEach(r => {
      const c = clone(); E.fixStory(L, c, r.st); change(`Modeling "${r.st.title}" right`, profit(c), 'Core entities');
    });
    E.neededEnts(L, S0).filter(id => !E.ent(L, S0, id)).forEach(id => { const c = clone(); E.ents(L, c).push(E.refEnt(L, id)); change(`Adding ${E.entDef(L, id).name}`, profit(c), 'Core entities'); });
    E.ents(L, S0).filter(e => E.isExtra(L, S0, e)).forEach(e => { const c = clone(); c.model.ents = E.ents(L, c).filter(x => x.id !== e.id); change(`Leaving out ${E.entDef(L, e.id).name}`, profit(c), 'Core entities'); });
    const ac0 = E.apiCheck(L, S0);
    if ((S0.api.eps || []).length) {
      const rpcNow = (S0.api.eps || []).some(E.isRpc), c = clone();
      c.api.eps = c.api.eps.map(ep => rpcNow ? E.toRest(ep) : E.toRpc(ep)); c.api.style = rpcNow ? 'rest' : 'rpc';
      change(rpcNow ? 'The same API as REST' : 'The same API as RPC', profit(c), 'API');
    }
    if (ac0) ac0.issues.filter(x => x.fix && !x.fix.model).slice(0, 10).forEach(x => {
      const c = clone(); E.applyApiFix(c, x.fix);
      const label = x.fix.addEp ? `Adding ${E.epLine(L, x.fix.addEp)}` : x.fix.remove != null ? `Dropping ${E.epLine(L, S0.api.eps[x.fix.remove])}` : `Fixing ${E.epLine(L, S0.api.eps[x.fix.i])}: ${Object.keys(x.fix.patch).join(', ')}`;
      change(label, profit(c), 'API');
    });
    if (L.team) {
      const t = E.team(L, S0), k = E.keep(L, S0);
      E.managerOptions(L, S0).forEach(o => change(o.label, o.profit, 'Team'));
      if (t.size < L.team.max) { const c = clone(); c.team.size++; if (c.team.keep == null) c.team.keep = k; change('One more engineer before launch', profit(c), 'Team'); }
      if (t.size > 1) { const c = clone(); c.team.size--; if (c.team.keep == null || c.team.keep > c.team.size) c.team.keep = Math.min(k, c.team.size); change('One fewer engineer before launch', profit(c), 'Team'); }
      /* Who stays after launch is set for you (it belongs to Simulation), so no what-ifs about it. */
    }
    return { base, items: out.filter(x => Math.abs(x.value) >= 1000).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)) };
  };

  /* Build a full game state from a scenario (testing mode and validation). */
  E.buildState = (L, sc, phase) => {
    const S = E.fresh(L);
    S.world = Object.assign(E.defaultWorld(L), sc.world || {});
    if (sc.fresh) return S;
    const scope = sc.scope === 'all' ? L.features.map(f => f.id) : sc.scope;
    L.features.forEach(f => { S.scope.placed[f.id] = scope.includes(f.id) ? 'road' : 'bin'; });
    S.scope.asked = sc.asked || ['pay', 'scale'];
    Object.entries(sc.cells || L.idealCells).forEach(([c, t]) => { if (scope.includes(c.split('|')[0])) S.invest.cells[c] = t; });
    Object.entries(L.locked || {}).forEach(([c, l]) => { if (scope.includes(c.split('|')[0]) && !(S.invest.cells[c] >= l.min)) S.invest.cells[c] = l.min; });
    S.model = { ents: [...new Set(scope.flatMap(id => L.needs[id] || []))].map(id => E.refEnt(L, id)), runs: 0 };
    Object.entries(sc.model || {}).forEach(([id, ch]) => {
      const e = S.model.ents.find(x => x.id === id); if (!e) return;
      if (ch.drop) e.fields = e.fields.filter(f => !ch.drop.includes(f));
      if (ch.add) e.fields = e.fields.concat(ch.add);
      if (ch.flags) e.flags = Object.assign({}, ch.flags);
      if (ch.links) e.links = ch.links.slice();
      if (ch.remove) S.model.ents = S.model.ents.filter(x => x.id !== id);
    });
    S.api.eps = ((sc.api === 'bad' ? L.api.bad : (Array.isArray(sc.api) && sc.api.length ? sc.api : L.api.reference)) || []).filter(ep => scope.includes(ep.fid)).map(ep => sc.api === 'rpc' ? E.toRpc(ep) : JSON.parse(JSON.stringify(ep)));
    if (sc.api === 'rpc') S.api.style = 'rpc';
    S.api.tested = true;
    const lay = sc.build || L.layouts[sc.layout] || { items: [], roads: [] };
    const drop = sc.drop || [];
    let lItems = lay.items.slice(), lRoads = lay.roads.slice();
    if (!sc.build) Object.entries(L.layoutAdds || {}).forEach(([fid, add]) => { if (scope.includes(fid)) { lItems = lItems.concat(add.items); lRoads = lRoads.concat(add.roads); } });
    lRoads = lRoads.concat(sc.addRoads || []);
    S.build.items = lItems.filter(i => !drop.includes(i[0])).map(([id, kind, c, r, only, cfg]) => Object.assign({ id, kind, c, r }, only ? { only: only.filter(f => scope.includes(f)) } : {}, cfg ? { cfg: Object.assign({}, cfg) } : {}));   // an optional sixth element presets deep-dive settings
    S.build.roads = lRoads.filter(r => !drop.includes(r[0]) && !drop.includes(r[1])).map(r => r.slice());
    S.build.next = 100;
    delete S.build.paths; if (!sc.legacyRoads) E.toPaths(L, S);
    if (sc.svcs && !sc.legacyRoads) E.reshapeSvcs(L, S, sc.svcs);
    S.team = { size: sc.team || L.team.start, keep: null, mgr: sc.mgr || 0, joins: (sc.joins || []).map(j => Object.assign({}, j)) };
    S.team.keep = sc.keep === 'all' ? null : (sc.keep != null && sc.keep !== 'best' ? sc.keep : E.bestKeep(L, S));
    if (phase != null) { S.phase = phase; S.maxPhase = phase; }
    return S;
  };

  /* Turn a city of roads (a level's reference layout, an older save) into requirement paths:
     each requirement keeps the calls its walk uses (Customers to its service, the service to
     its stores, queues, workers, storage and outside systems). Named services become generic
     Microservices that keep their names. Roads no path uses are dropped. */
  E.toPaths = (L, S) => {
    if (E.pathMode(S)) return S;
    const ev = E.evaluate(L, S), nodes = E.nodes(L, S), byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    const out = {}; nodes.forEach(n => { out[n.id] = []; }); S.build.roads.forEach(([a, b]) => { if (out[a] && byId[b]) out[a].push(b); });
    const cat = id => (SDT.get('component', byId[id].kind) || {}).cat;
    const from = (start, ok) => { const seen = new Set([start]), st = [start]; while (st.length) { const x = st.pop(); out[x].forEach(y => { if (!seen.has(y) && ok(y)) { seen.add(y); st.push(y); } }); } return seen; };
    const reachSet = id => from(id, () => true);
    const paths = {};
    E.buildable(L, S).forEach(fid => {
      const f = L.features.find(x => x.id === fid), m = ev.metrics[fid];
      const sid = (m && m.svc) || (E.svcsFor(L, S, fid, f.build.svc).find(s => reachSet('internet').has(s.id)) || {}).id;
      if (!sid) { paths[fid] = []; return; }
      const fromNet = reachSet('internet');
      const up = new Set(nodes.filter(n => fromNet.has(n.id) && reachSet(n.id).has(sid)).map(n => n.id)); up.add('internet'); up.add(sid);
      /* Downstream of the service: anything but another front door or another service (workers and brokers are fine). */
      const down = from(sid, y => !['edge', 'gateway'].includes(cat(y)) && !(cat(y) === 'service' && byId[y].kind !== 'worker'));
      const keep = new Set([...up, ...down]);
      /* Things the app reaches directly for this requirement (storage for bytes, a push hub). */
      [f.build.bytes, f.build.push].filter(Boolean).forEach(k => nodes.filter(n => n.kind === k && down.has(n.id)).forEach(n => nodes.forEach(x => { if (fromNet.has(x.id) && reachSet(x.id).has(n.id) && !['service', 'data', 'cache'].includes(cat(x.id))) keep.add(x.id); })));
      paths[fid] = S.build.roads.filter(([a, b]) => keep.has(a) && keep.has(b) && !(down.has(a) && up.has(b) && b !== sid && a !== sid) && !(a === sid && up.has(b))).map(e => e.slice());
    });
    /* Messages handed to a delivery network come back to the person: that call closes the loop. */
    E.buildable(L, S).forEach(fid => { const f = L.features.find(x => x.id === fid), x = f.build.ext, es = paths[fid] || [];
      if (x && byId[x] && (SDT.get('component', byId[x].kind) || {}).delivers && es.some(e => e[1] === x) && !es.some(e => e[0] === x && e[1] === 'internet')) es.push([x, 'internet']); });
    S.build.items.forEach(it => { if (E.isNamedSvc(it.kind)) { it.name = SDT.skinName(it.kind, true); it.kind = E.GENERIC; delete it.only; } });
    S.build.paths = paths; E.syncRoads(S);
    return S;
  };

  /* Calibration shapes: 'one' runs every requirement on a single Microservice (a monolith);
     'each' gives every requirement its own (too many). Paths are rewired to match. */
  E.reshapeSvcs = (L, S, how) => {
    const svcs = S.build.items.filter(it => it.kind === E.GENERIC); if (!svcs.length) return S;
    const fids = Object.keys(S.build.paths), first = svcs[0];
    const ofFid = fid => svcs.find(sv => (S.build.paths[fid] || []).some(e => e[0] === sv.id || e[1] === sv.id));
    const swap = (fid, from, to) => { S.build.paths[fid] = S.build.paths[fid].map(([a, b]) => [a === from ? to : a, b === from ? to : b]); };
    if (how === 'one') { fids.forEach(fid => { const sv = ofFid(fid); if (sv && sv !== first) swap(fid, sv.id, first.id); }); first.name = 'App'; S.build.items = S.build.items.filter(it => it.kind !== E.GENERIC || it === first); }
    if (how === 'each') {
      const taken = new Set(S.build.items.map(it => it.c + ',' + it.r).concat(E.nodes(L, S).map(n => n.c + ',' + n.r)));
      const g = E.gridOf(L, S), seen = new Set();
      fids.forEach(fid => { const sv = ofFid(fid); if (!sv) return; if (!seen.has(sv.id)) { seen.add(sv.id); return; }
        let spot = null; for (let r = 0; r < g.rows && !spot; r++) for (let c = 0; c < g.cols && !spot; c++) if (!taken.has(c + ',' + r)) spot = { c, r };
        if (!spot) spot = { c: g.cols, r: 0 };
        taken.add(spot.c + ',' + spot.r);
        const id = 'm' + S.build.next++; S.build.items.push({ id, kind: E.GENERIC, c: spot.c, r: spot.r, name: (L.features.find(f => f.id === fid) || {}).title + ' svc', cfg: sv.cfg ? Object.assign({}, sv.cfg) : undefined });
        swap(fid, sv.id, id); });
    }
    E.syncRoads(S);
    return S;
  };

  /* ---------- economy guardrails ----------
     How the level pays out for the ways people actually play, built from the level's
     own data (the 'ideal' scenario, its stories, journeys and bad API). Used by the
     Testing-mode checks and the difficulty preview, so every level is held to the
     same rule: getting a solid design right first time beats guessing until it is
     green, which still beats shipping a design nobody checked. */
  E.economy = (L, diff) => {
    const keep = E._force;
    if (diff) { E._force = diff; E.applyTuning(); }
    try {
      const sc = (L.scenarios || []).find(x => x.id === 'ideal');
      if (!sc) return { error: "The level needs an 'ideal' scenario" };
      const base = () => E.buildState(L, sc), v = L.validate || {};
      const S0 = base(), stories = E.storyCheck(L, S0).stories.filter(r => r.ok && !r.st.generated && E.storyEnts(r.st).length);
      const byRich = stories.slice().sort((a, b) => E.storyEnts(b.st).length - E.storyEnts(a.st).length);
      const rich = byRich.slice(0, 3).map(r => r.st.id), thin = byRich.slice(-3).map(r => r.st.id);
      /* The requirements a sharp designer would prove: the busiest ones that work clean. */
      const journeys = E.buildable(L, S0).filter(f => L.api.ops.some(o => o.fid === f)).map(f => ({ f, n: L.api.ops.filter(o => o.fid === f).length, d: E.feature(L, S0, f).days })).filter(x => { const r = E.journeyRun(L, S0, { steps: [x.f] }); return r.ok && r.clean; }).sort((a, b) => b.d - a.d).slice(0, 2).map(x => x.f);
      const prove = (S, ids, js, runs, fails) => {
        const cur = JSON.stringify(S.model.ents);
        S.model.must = {}; S.model.verified = {}; ids.forEach(id => { S.model.must[id] = true; S.model.verified[id] = cur; });
        S.api.must = {}; S.api.verified = {}; js.forEach(n => { S.api.must[n] = true; S.api.verified[n] = (L.journeys || []).some(x => x.name === n) ? E.apiSnap(L, S) : E.apiSnapFor(L, S, n); });
        const n = ids.length + js.length;
        S.model.oneRuns = ids.length * runs + Math.round(fails * ids.length / Math.max(1, n)); S.api.oneRuns = js.length * runs + (fails - Math.round(fails * ids.length / Math.max(1, n)));
        S.model.failRuns = Math.round(fails * ids.length / Math.max(1, n)); S.api.failRuns = fails - S.model.failRuns;
        return S;
      };
      const row = (id, name, S) => { const r = E.season(L, S); return { id, name, profit: r.profit, stars: r.stars, launch: r.launchDay, bankrupt: r.bankrupt }; };
      const rows = [];
      rows.push(row('right', 'Right first time: proves its key stories and journeys once', prove(base(), rich, journeys, 1, 0)));
      rows.push(row('unchecked', 'Right, but never checks', base()));
      rows.push(row('thin', 'Right, proves only one-table lookups', prove(base(), thin, [], 1, 0)));
      { const S = prove(base(), rich, journeys, 1, 4 * (rich.length + journeys.length)); S.model.runs = 2; S.api.runs = 2; S.model.failItems = Math.ceil(stories.length / 2) * 2; S.api.failItems = Math.ceil((L.journeys || []).length / 2) * 2; rows.push(row('brute', 'Guesses until green: 4 failed runs per check, 2 bulk runs a step', S)); }
      { const S = prove(base(), rich, journeys, 4, 0); S.model.runs = 3; S.model.audits = 2; S.api.runs = 3; rows.push(row('anxious', 'Right, but re-checks everything many times', S)); }
      { const S = base(); S.rework = 4; rows.push(row('rework', 'Right, but goes back two steps', S)); }
      if (L.api && L.api.bad) rows.push(row('badapi', 'Every API shortcut, never checked', E.buildState(L, Object.assign({}, sc, { id: 'x', api: 'bad' }))));
      const bm = (L.scenarios || []).find(x => x.id === 'badmodel');
      if (bm) rows.push(row('badmodel', 'Model mistakes, never checked', E.buildState(L, Object.assign({}, bm, { team: sc.team, mgr: sc.mgr }))));
      const by = Object.fromEntries(rows.map(r => [r.id, r]));
      return { rows, by, stars: L.stars.slice(), tune: E.tune(L), rich, thin, journeys };
    } finally {
      if (diff) { E._force = keep; E.applyTuning(); }
    }
  };
  /* The rules every level must meet, at every difficulty. Returns failures as text. */
  E.economyRules = (L, diff) => {
    const x = E.economy(L, diff), out = [];
    if (x.error) return [x.error];
    const b = x.by, st = x.stars, pct = (a, c) => Math.round((a - c) / Math.abs(c) * 1000) / 10, soft = ['gentle', 'easy', 'standard'].includes(diff || 'standard');
    const need = (ok, text) => { if (!ok) out.push(text); };
    const v = L.validate || {};
    need(v.one && v.fail && v.fail.days > v.one.days, 'A failed check must cost more time than a passing one (validate.fail.days > validate.one.days)');
    need(b.right.profit >= st[2], `Right first time should reach three stars: ${SDT.money(b.right.profit)} < ${SDT.money(st[2])}`);
    need(b.right.profit > b.unchecked.profit, 'Proving the key stories and journeys should pay for its runs');
    if (x.rich.join() !== x.thin.join() && b.thin.profit !== b.unchecked.profit) need(b.right.profit > b.thin.profit, 'Proving rich stories should pay more than proving one-table lookups');
    need(b.right.profit > b.anxious.profit, 'Re-checking everything should cost more than checking once');
    need(pct(b.right.profit, b.brute.profit) >= 3, `Right first time should beat guessing until green by 3% or more (now ${pct(b.right.profit, b.brute.profit)}%)`);
    need(b.brute.profit >= (soft ? st[1] : st[0]), `Guessing until green should stay recoverable (${soft ? 'two' : 'one'} star${soft ? 's' : ''}): ${SDT.money(b.brute.profit)}`);
    need(b.right.profit > b.rework.profit, 'Going back should cost something');
    if (b.badapi) need(pct(b.right.profit, b.badapi.profit) >= 25, `An unchecked bad API should cost at least 25% (now ${pct(b.right.profit, b.badapi.profit)}%)`);
    if (b.badmodel) need(pct(b.right.profit, b.badmodel.profit) >= 8, `An unchecked bad model should cost at least 8% (now ${pct(b.right.profit, b.badmodel.profit)}%)`);
    return out;
  };
  /* ---------- level order and developer jumps ---------- */
  /* Levels in the developer's order, without the ones switched off. */
  /* camp: only that campaign's levels ('main' for levels with no campaign). */
  E.levels = (all, camp) => {
    const order = SDT.config.levelOrder || [], off = SDT.config.levelOff || {};
    const ls = SDT.all('level').slice().filter(L => !camp || (L.campaign || 'main') === camp).sort((a, b) => { const ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 1e3 + (a.order || 0) : ia) - (ib < 0 ? 1e3 + (b.order || 0) : ib); });
    return all ? ls : ls.filter(L => !off[L.id]);
  };
  /* Design presets for the steps before a jump. Levels name their own 'good' and
     'bad' scenarios (`presets`); perfect is the 'ideal' scenario; none decides nothing. */
  E.PRESETS = { perfect: 'Perfect design', good: 'Good design, a few flaws', bad: 'Bad design', none: 'No design (skipped)' };
  E.presetScenario = (L, preset) => {
    const id = preset === 'perfect' ? 'ideal' : ((L.presets || {})[preset] || preset);
    return (L.scenarios || []).find(x => x.id === id) || null;
  };
  SDT.engine = E;
  E.applyTuning();
  if (SDT.bus) SDT.bus.on('config', p => { if (p && ('difficulty' in p || 'levelDifficulty' in p)) E.applyTuning(); });
})();
