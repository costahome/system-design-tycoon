/* Records: your run history and your bests, kept in this browser (no accounts since Dec 5).
   Storage is a swappable provider, like currency or themes:
   - 'artifact': the claude.ai artifact database. History lives in each person's
     private data/users/<id>/ area; the leaderboard keeps one document per
     person (their best run per level) that everyone with access can read.
   - 'local': this browser only (when the database is not available).
   A future provider (your own backend) implements the same five methods. */
(function () {
  const E = SDT.engine;
  const MAX_LOCAL = 100;

  /* What a run stores: the decisions, not the derived results, so a review can
     replay them. Results are stored too, for lists and the board. */
  SDT.designOf = S => ({
    placed: S.scope.placed, asked: S.scope.asked, cells: S.invest.cells,
    ents: E.ents(E.level(), S), eps: S.api.eps,
    items: S.build.items, roads: S.build.roads, paths: S.build.paths || null, session: S.session ? { mode: S.session.mode, focus: S.session.focus, prep: S.session.prep, timed: S.session.timed } : null, team: S.team, rework: S.rework, world: S.world, fixes: (S.launch && S.launch.fixes) || null
  });
  SDT.stateFromDesign = (L, d, phase) => {
    const S = E.fresh(L);
    S.scope.placed = Object.assign({}, d.placed); S.scope.asked = (d.asked || []).slice();
    S.invest.cells = Object.assign({}, d.cells); S.invest.seeded = true;
    S.model = d.ents ? { ents: JSON.parse(JSON.stringify(d.ents)), runs: 0 } : { slots: JSON.parse(JSON.stringify(d.slots || [])), extra: 0 }; E.ents(L, S);
    S.api.eps = d.eps ? JSON.parse(JSON.stringify(d.eps)) : E.refEps(L, S); S.api.tested = true; S.api.style = S.api.eps.some(E.isRpc) ? 'rpc' : 'rest';
    S.build.items = JSON.parse(JSON.stringify(d.items || [])); S.build.roads = JSON.parse(JSON.stringify(d.roads || [])); if (d.paths) S.build.paths = JSON.parse(JSON.stringify(d.paths)); else { delete S.build.paths; SDT.engine.toPaths(L, S); }
    S.build.next = 1000; S.team = JSON.parse(JSON.stringify(Object.assign({ size: L.team.start, keep: null }, d.team || {}))); S.rework = d.rework || 0;
    S.world = Object.assign(E.defaultWorld(L), d.world || {});
    if (d.session) S.session = Object.assign({}, d.session);
    if (phase != null) { S.phase = phase; S.maxPhase = phase; }
    else if (d.fixes) S.launch = { fixes: Object.assign({}, d.fixes) };
    return S;
  };
  SDT.makeRun = (L, S, r) => ({
    id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    at: Date.now(), level: L.id, focus: (S.session && S.session.focus) || SDT.config.focus, mode: E.modeOf(S),
    score: ((S.session && S.session.focus) || SDT.config.focus) === 'coach' ? E.prepScore(L, S, r) : null,
    activeMs: S.playMs || 0, seconds: S.playMs ? Math.round(S.playMs / 1000) : null, ticket: S.ticket || null,
    profit: r.season.profit, ending: r.ending.id, endingName: r.ending.name, stars: r.season.stars,
    medals: r.medals.map(m => m.id), launchDay: r.season.launchDay, team: E.team(L, S).size, keep: r.season.keep,
    features: E.scopeIds(L, S), design: SDT.designOf(S)
  });

  SDT.define('recordStore', 'local', {
    name: 'This browser',
    shared: false,
    async init() { return true; },
    async me() { return 'me'; },
    async saveRun(run) {
      const all = SDT.store.load('runs', []);
      all.unshift(run);
      SDT.store.save('runs', all.slice(0, MAX_LOCAL));
    },
    async myRuns(level) { return SDT.store.load('runs', []).filter(r => r.level === level); },
    async submitBest(run) {
      const b = SDT.store.load('board', {});
      if (!b[run.level] || run.profit > b[run.level].profit) { b[run.level] = run; SDT.store.save('board', b); }
    },
    async board(level) { const b = SDT.store.load('board', {}); return b[level] ? [{ uid: 'me', run: b[level] }] : []; },
    async names(ids) { return Object.fromEntries(ids.map(id => [id, 'You'])); }
  });

  SDT.define('recordStore', 'artifact', {
    name: 'Shared with everyone who can open the game',
    shared: true,
    db: null, user: null, uid: null,
    async init() {
      if (!window.claude || typeof window.claude.use !== 'function') return false;
      const timeout = new Promise(res => setTimeout(() => res(null), 10000));
      this.db = await Promise.race([window.claude.use('db'), timeout]);
      this.user = await Promise.race([window.claude.use('user'), timeout]);
      if (!this.db || !this.user) return false;
      this.uid = await this.user.id();
      return !!this.uid;
    },
    async me() { return this.uid; },
    async saveRun(run) { await this.db.collection('data/users/' + this.uid).doc(run.id).set(run); },
    async myRuns(level) {
      const snap = await this.db.collection('data/users/' + this.uid).where('level', '==', level).get();
      return snap.docs.map(d => d.data()).filter(Boolean).sort((a, b) => b.at - a.at);
    },
    async submitBest(run) {
      const ref = this.db.doc('board/' + this.uid);
      const cur = await ref.get();
      const body = cur.exists ? JSON.parse(JSON.stringify(cur.data())) : { levels: {} };
      body.levels = body.levels || {};
      const prev = body.levels[run.level];
      if (prev && prev.profit >= run.profit) return;
      body.levels[run.level] = run;
      await ref.set(body);
    },
    async board(level) {
      const snap = await this.db.collection('board').limit(500).get();
      return snap.docs.map(d => ({ uid: d.id, run: ((d.data() || {}).levels || {})[level] })).filter(x => x.run && typeof x.run.profit === 'number');
    },
    async names(ids) {
      try { const ps = await this.user.profiles(ids); return Object.fromEntries(ids.map(id => [id, (ps[id] && ps[id].name) || 'Someone'])); }
      catch (e) { return Object.fromEntries(ids.map(id => [id, 'Someone'])); }
    }
  });

  /* This browser: the same questions, answered from the runs kept here (you are the only player). */
  const localRuns = () => SDT.store.load('runs', []);
  const bestBy = (runs, key, better) => { const m = {}; runs.forEach(r => { const k = key(r); if (!m[k] || better(r, m[k])) m[k] = r; }); return Object.values(m); };
  const local = SDT.get('recordStore', 'local');
  Object.assign(local, {
    async myRuns(level) { return localRuns().filter(r => !level || r.level === level); },
    async board(q) {
      const runs = localRuns().filter(r => (r.focus || 'game') === 'game' && (r.mode || 'full') === q.mode && r.ending !== 'bankrupt');
      const timed = runs.filter(r => r.seconds && (r.stars || 0) >= 1);
      if (q.scope === 'global') {
        if (q.kind === 'time') { const b = bestBy(timed, r => r.level, (a, c) => a.seconds < c.seconds); return b.length ? [{ uid: 'me', name: 'You', levels: b.length, total: b.reduce((t, r) => t + r.seconds, 0) }] : []; }
        const b = bestBy(runs, r => r.level, (a, c) => a.profit > c.profit); return b.length ? [{ uid: 'me', name: 'You', levels: b.length, total: b.reduce((t, r) => t + r.profit, 0), stars: b.reduce((t, r) => t + (r.stars || 0), 0) }] : [];
      }
      const pool = (q.kind === 'time' ? timed : runs).filter(r => r.level === q.level);
      const b = pool.slice().sort((a, c) => q.kind === 'time' ? a.seconds - c.seconds : c.profit - a.profit)[0];
      return b ? [{ uid: 'me', name: 'You', runId: b.id, profit: b.profit, seconds: b.seconds, stars: b.stars, launchDay: b.launchDay }] : [];
    },
    async run(id) { return localRuns().find(r => r.id === id) || null; },
    async hide() { /* nothing to hide locally */ }
  });

  /* Everything lives in this browser (Dec 5: no accounts or backend; the game is a static page on GitHub Pages). */
  const R = SDT.records = { status: 'local' };
  Object.defineProperty(R, 'provider', { get() { return local; } });
  R.ready = Promise.resolve(local);
  const call = async (fn, ...a) => { await R.ready; const p = R.provider; return p[fn] ? p[fn](...a) : local[fn](...a); };
  R.myRuns = level => call('myRuns', level);
  R.board = q => call('board', q);
  R.run = id => call('run', id);
  R.hide = (id, h) => call('hide', id, h);
  R.me = () => call('me');
  R.shared = () => !!(R.provider && R.provider.shared);
  /* Save a finished run once, in this browser. */
  R.record = async (L, S, r) => {
    if (S.report && S.report.savedId) return { ok: true, id: S.report.savedId, already: true };
    const run = SDT.makeRun(L, S, r);
    try {
      await local.saveRun(run);
      return { ok: true, id: run.id, shared: false };
    } catch (e) { return { ok: false, error: e && e.message ? e.message : String(e) }; }
  };
})();
