/* Launch-day event templates. A level describes an event with data (what it
   hits, what it tests, its hotfix) and picks one of these tests, instead of
   writing the test by hand. Each template returns a full incident:
     SDT.events.spike({ id, title, hits, paths: [{ fid, label, hint }], ... })
   Fields every incident keeps: id, title, icon, atRisk, rep, hits or fids,
   tests (quality id), kind ('works' plays in Quick too), affects, hotfix, perDay.
   A level may still write its own `test(ctx)` for something no template covers. */
(function () {
  const T = SDT.events = {};
  const out = (base, test) => Object.assign({}, base, { test });

  /* Traffic at the level's peak (ctx.dropX). Each path names a requirement whose
     path must carry the peak; `extra` adds story checks (only when `when` is in
     scope). Partial when exactly one thing fails; with partial: 'scaleOk', only
     when every path carried the peak and an extra check failed. */
  T.spike = p => out(p, ctx => {
    const need = []; let low = 0;
    (p.paths || []).forEach(h => { const m = ctx.ev.metrics[h.fid]; if (m && m.scale < ctx.dropX) { low++; need.push(`${h.label} tops out at ${m.scale}x${h.hint ? ' ' + h.hint : ''}`); } });
    /* shared { read, write, why }: fails when one service runs both, so the write path stalls under the read spike. */
    if (p.shared) { const r = ctx.ev.metrics[p.shared.read], w = ctx.ev.metrics[p.shared.write]; if (r && w && r.working && w.working && r.svc === w.svc && ctx.inScope(p.shared.write)) need.push(p.shared.why); }
    (p.extra || []).forEach(x => { if ((!x.when || ctx.inScope(x.when)) && !ctx.storyOk(x.story)) need.push(x.why); });
    /* A monolith: a requirement that shares its Microservice with the spiking work has nothing left
       for its own traffic at the peak, so it stalls too. */
    const hot = new Set((p.paths || []).map(h => ctx.ev.metrics[h.fid] && ctx.ev.metrics[h.fid].svc).filter(Boolean));
    Object.entries(ctx.ev.metrics).forEach(([fid, m]) => { if (m.working && m.shares && m.shares.others && m.scale < 1 && hot.has(m.svc) && ctx.inScope(fid) && !(p.paths || []).some(h => h.fid === fid)) need.push(`${ctx.title(fid)} stalls: ${ctx.nodeName ? ctx.nodeName(m.svc) : 'its service'} also runs the spike and has nothing left for it`); });
    const allOk = (p.paths || []).every(h => { const m = ctx.ev.metrics[h.fid]; return m && m.scale >= ctx.dropX; });
    const partial = need.length === 1 && (p.partial === 'scaleOk' ? allOk : true);
    return { ok: need.length === 0, partial, why: need.join('; '), fix: p.fix };
  });

  /* Correctness that the data model decides: every listed data story must pass
     (and, optionally, a requirement's data must be strongly consistent). */
  T.stories = p => out(p, ctx => {
    const need = [];
    (p.stories || []).forEach(x => { if (!ctx.storyOk(x.story)) need.push(x.why); });
    if (p.strong) { const m = ctx.ev.metrics[p.strong.fid]; if (m && !m.strong) need.push(p.strong.why); }
    return { ok: need.length === 0, partial: p.partial === false ? undefined : need.length === 1, why: need.join('; '), fix: p.fix };
  });

  /* Abuse: bots or spammers on one API call. A gateway plus a rate limit on the
     call stops it; with waf: true, a WAF at the edge stops it on its own. */
  T.abuse = p => out(p, ctx => {
    const s = ctx.ev.security, rl = ctx.api.has(p.op, 'rate');
    const ok = p.waf ? (s >= 2 || (s >= 1 && rl)) : (s >= 1 && rl);
    const w = p.whys || {};
    return { ok, partial: !ok && (s >= 1 || rl), why: s === 0 ? (w.open || 'the service is open to the internet with no gateway') : (!rl ? w.noLimit : w.other), fix: p.fix };
  });

  /* A dependency restarts or fails: the requirement's path must keep its availability. */
  T.availability = p => out(p, ctx => {
    const m = ctx.ev.metrics[p.fid];
    const ok = !!(m && m.avail >= p.ok);
    return { ok, partial: !ok && !!(m && m.avail >= (p.partialAt || p.ok)), why: p.why, fix: p.fix };
  });

  /* An API call must carry a flag (idempotency key, rate limit…); only when its requirement is in scope. */
  T.apiFlag = p => out(p, ctx => {
    if (p.scope && !ctx.inScope(p.scope)) return { ok: true, why: '', fix: '' };
    return { ok: ctx.api.has(p.op, p.flag), why: p.why, fix: p.fix };
  });

  /* An API call must answer one of these status codes (302 not 301, 410 for expired…). */
  T.apiCodes = p => out(p, ctx => {
    const i = ctx.api.served && ctx.api.served[p.op], ep = i != null ? (ctx.state.api.eps || [])[i] : null;
    const ok = !ep || (p.any || []).some(c => (ep.codes || []).includes(c));
    return { ok, why: p.why, fix: p.fix };
  });
})();
