/* Testing mode: configure a session (level, focus, mode, looks, stack, currency,
   ads, scenario, start phase) and run automated validation.
   Automation: SDT.testing.run() returns every check as data; open the page with
   #testing to land here. */
(function () {
  const E = SDT.engine;
  const T = SDT.testing = {};
  const SOUNDS = ['click', 'pop', 'whoosh', 'crumple', 'coin', 'error', 'alarm', 'handled', 'cheer', 'hop'];
  const MOODS = ['idle', 'happy', 'grumpy', 'greedy', 'sweat'];
  const STATUSES = ['', 'selected', 'warn', 'idle', 'down', 'handled'];
  let last = null;

  /* A stand-in for the UI so phases can render into a detached box. */
  function proxy(L, S) {
    const noop = () => {};
    return Object.assign(Object.create(SDT.ui), { L, S, view: 'main', testing: true, save: noop, refresh: noop, say: noop, toast: noop, banner: noop, confetti: noop, flip: noop, hud: noop });
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  function finishLaunch(L, S) { S.launch = { cut: true, results: E.runIncidents(L, S) }; S.launch.step = S.launch.results.length; return S; }

  T.run = function () {
    const out = [];
    const check0 = (group, name, fn) => {
      try {
        const r = fn();
        if (r === true || r == null) out.push({ group, name, status: 'pass', detail: '' });
        else if (typeof r === 'string') out.push({ group, name, status: 'fail', detail: r });
        else out.push(Object.assign({ group, name }, r));
      } catch (e) { out.push({ group, name, status: 'fail', detail: 'Threw: ' + e.message }); }
    };
    const check = check0;
    const keep = { muted: SDT.config.muted, art: SDT.config.art, characters: SDT.config.characters, focus: SDT.config.focus, mode: SDT.config.mode };
    SDT.config.muted = true;

    /* Economy guardrails: every level, at every difficulty, pays best for a solid
       design got right first time, keeps guessing-until-green recoverable but behind,
       and makes an unchecked bad design hurt. */
    SDT.all('level').forEach(L => E.DIFF_ORDER.forEach(d => {
      check('Economy: ' + L.name, `${E.DIFFICULTY[d].name}: right first time wins, guessing stays recoverable, bad designs hurt`, () => { const f = E.economyRules(L, d); return f.length ? f.join(' · ') : true; });
    }));
    SDT.all('level').forEach(L => {
      check('Economy: ' + L.name, 'Harder difficulty punishes more and raises the bar', () => {
        const xs = E.DIFF_ORDER.map(d => E.economy(L, d));
        const worse = xs.every((x, i) => i === 0 || (x.by.brute.profit <= xs[i - 1].by.brute.profit && x.stars[2] >= xs[i - 1].stars[2]));
        return worse || 'Each step up the difficulty should lower the guessing profit and raise the star targets';
      });
    });
    /* Checks written around the sneaker store's own cases (its scenarios, entities and
       incidents). Other levels skip them; the economy guardrails and the generic
       content checks hold every level to the same principles. */
    const OWN = { 'sneakers-1': ['A manager pays off for a big team, the earlier the better, and not for a small one', 'Crunch and cash trouble both lower morale, and low morale slows the team', 'Model mistakes cost something real, and break the API where they should', 'API mistakes cost something real', 'REST and RPC are a real trade-off: RPC builds faster, REST caches reads at the edge', 'RPC from browsers needs a gateway', 'Either cart design works: CartItem on the User, or Cart plus CartItem', 'A needless line item costs, and a missing one breaks a story', 'A trace stops where the design is missing a piece', 'Keeping one payment row and editing it loses the retry and audit stories', 'Smaller drops need a smaller design; a strict-cart world needs strong carts', 'On drop day the reference holds everywhere; a lean design breaks and names the fix', 'Pub/sub pays only when built right: a topic and an outbox beat calling the worker directly', 'Fixing early beats hotfixing, and hotfixing beats living with it', 'A plan late at the starting team shows a way back: hiring reaches the date, cutting a card saves days, and lateness has a price', 'Too many engineers is slower than the right team (coordination drag)'] };
    const ownOf = name => Object.keys(OWN).find(id => OWN[id].includes(name));
    SDT.all('level').forEach(L => {
      const G = 'Content: ' + L.name;
      const check = (g, name, fn) => { const o = ownOf(name); if (o && o !== L.id) return; return check0(g, name, fn); };
      const fids = L.features.map(f => f.id);
      const ents = L.entities.map(e => e.id);
      check(G, 'Feature ids are unique', () => new Set(fids).size === fids.length || 'Duplicate feature id');
      check(G, 'Every buildable feature has an endpoint and entity needs', () => {
        const bad = L.features.filter(f => f.build && ((!f.build.pub && !L.api.ops.some(o => o.fid === f.id)) || !L.needs[f.id])).map(f => f.id);
        return bad.length ? 'Missing for: ' + bad.join(', ') : true;
      });
      check(G, 'Entity needs point at real entities', () => {
        const bad = Object.values(L.needs).flat().filter(id => !ents.includes(id));
        return bad.length ? 'Unknown: ' + bad.join(', ') : true;
      });
      check(G, 'Every endpoint part has a correct option', () => {
        const bad = [];
        /* An op may be served by another requirement's endpoint (one eRx call that is stored, priced and texted). */
        L.api.ops.forEach(o => { if (!L.api.reference.some(r => r.fid === o.fid || o.match.some(m => r.res === m.res && (m.byId == null || !!r.byId === m.byId) && (m.parent == null || r.parent === m.parent)))) bad.push(o.id + ' has no reference endpoint'); });
        return bad.length ? 'No correct option: ' + bad.join(', ') : true;
      });
      check(G, 'Every entity a requirement needs can be heard while it is above the line', () => {
        /* A noun for it sits in a line shown whenever that requirement is in scope (line items come from relationships instead). */
        const bad = [];
        Object.entries(L.needs || {}).forEach(([fid, ents]) => ents.forEach(e => {
          const d = (L.entities || []).find(x => x.id === e); if (!d || d.line && !(L.nouns || []).some(n => n.ent === e)) return;
          const ok = (L.nouns || []).filter(n => n.ent === e).some(n => (L.heard || []).some(h => (!h.fid || h.fid === fid) && h.text.toLowerCase().includes(n.word.toLowerCase())));
          if (!ok) bad.push(fid + ' → ' + e);
        }));
        return bad.length ? 'Nothing said names: ' + bad.join(', ') : true;
      });
      check(G, 'Each requirement with data stories checks the fields it writes', () => {
        /* Dec 11: Snip's Shorten goal never checked long_url, so adding it did nothing for that goal and the player could not tell why.
           For every write call (API op with a body), each body field that a stored entity really holds must appear in a need of a story
           of that same requirement, when the requirement has stories at all (one with none finishes when its entities are found). */
        const ref = L.modelRef || {}, bad = [];
        L.api.ops.filter(o => !o.read && (o.body || []).length).forEach(o => {
          const sts = (L.stories || []).filter(st => (st.fids || []).includes(o.fid)); if (!sts.length) return;
          const ws = (o.touch && o.touch.w) || o.match.map(m => m.res);
          o.body.forEach(f => {
            const holders = ws.filter(e => ((ref[e] || {}).fields || []).includes(f)); if (!holders.length) return;
            const ok = sts.some(st => (st.needs || []).some(n => n.f === f && holders.includes(n.e)));
            if (!ok) bad.push(`${o.fid} writes ${holders[0]}.${f}`);
          });
        });
        return bad.length ? 'No story of the requirement checks: ' + [...new Set(bad)].join(', ') : true;
      });
      check(G, 'NFR key and locks use real features and qualities', () => {
        const qs = L.qualities.map(q => q.id);
        const cells = L.nfrKey.map(k => k.cell).concat(Object.keys(L.locked || {}));
        const bad = cells.filter(c => !fids.includes(c.split('|')[0]) || !qs.includes(c.split('|')[1]));
        return bad.length ? 'Bad cells: ' + bad.join(', ') : true;
      });
      check(G, 'The ideal NFR plan fits the points budget', () => {
        const S = E.fresh(L); S.invest.cells = Object.assign({}, L.idealCells || {});
        L.features.forEach(f => { S.scope.placed[f.id] = 'road'; });
        const used = E.pointsUsed(L, S);
        return used <= L.points || `Uses ${used} of ${L.points} points`;
      });
      check(G, 'Question effects use real features', () => {
        const bad = [];
        E.questions(L, E.buildState(L, { fresh: true })).forEach(q => { Object.keys(q.effect.days || {}).concat(q.effect.notNeeded || []).forEach(id => { if (!fids.includes(id)) bad.push(q.id + ':' + id); }); });
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Questions sit in a real phase, and assumptions point at a day change', () => {
        const bad = E.questions(L, E.buildState(L, { fresh: true })).filter(q => !['scope', 'invest'].includes(E.qPhase(q)) || (q.ifNot && !q.effect.days) || ((q.effect.hints || []).some(c => !L.nfrKey.find(k => k.cell === c)))).map(q => q.id);
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Each phase has a question that only burns time', () => ['scope', 'invest'].every(p => E.questions(L, E.buildState(L, { fresh: true })).some(q => E.qPhase(q) === p && !E.qUseful(q))) || 'Add a wasted question so asking is a choice');
      check(G, 'Skipped questions are never scolded', () => {
        const S = E.fresh(L); const txt = E.questionReview(L, S).map(r => r.text).join(' ');
        return !/never asked|you should have|failed to/i.test(txt) || txt;
      });
      check(G, 'Every target the answer key wants can actually be kept', () => {
        const S = E.buildState(L, L.scenarios[0]); const bad = [];
        L.nfrKey.filter(k => k.want).forEach(k => k.want.forEach(t => { const f = E.forecast(L, S, { [k.cell]: t }); if (!f || f.met < 1) bad.push(k.cell + '=' + t); }));
        return bad.length ? 'Unreachable: ' + bad.join(', ') : true;
      });
      check(G, 'The promise forecast keeps every promise in the ideal plan', () => {
        const S = E.buildState(L, L.scenarios[0]); const f = E.forecast(L, S, L.idealCells);
        return (f && f.met === f.total) || (f ? `${f.met} of ${f.total}` : 'no forecast');
      });
      check(G, 'A manager pays off for a big team, the earlier the better, and not for a small one', () => {
        const sc = id => E.season(L, E.buildState(L, L.scenarios.find(x => x.id === id))).profit;
        const early = sc('ideal'), late = sc('latemgr'), none = sc('nomgr'), small = sc('small'), idle = sc('idlemgr');
        return (early > late && late > none && idle < small) || `day 0 ${early}, at Build ${late}, none ${none}; 5 alone ${small}, 5 + manager ${idle}`;
      });
      check(G, 'Every randomized fact matters: the right call beats the wrong one in each world', () => {
        const bad = [];
        Object.entries(L.world || {}).forEach(([k, d]) => d.options.forEach(o => {
          const ef = o.effect || {}; const ids = (ef.needed || []).concat(ef.notNeeded || []);
          ids.forEach(fid => {
            const sc = L.scenarios[0], base = sc.scope.filter(x => x !== fid);
            const p = scope => E.season(L, E.buildState(L, Object.assign({}, sc, { world: { [k]: o.id }, scope }))).profit;
            const ship = p(base.concat([fid])), skip = p(base);
            const right = (ef.needed || []).includes(fid) ? ship > skip : skip > ship;
            if (!right) bad.push(`${k}=${o.id}: ship ${fid} ${ship} vs skip ${skip}`);
          });
        }));
        return bad.length ? bad.join('; ') : true;
      });
      check(G, 'New games roll every world fact, and each answer comes up', () => {
        const seen = {}; for (let i = 0; i < 400; i++) Object.entries(E.rollWorld(L)).forEach(([k, v]) => { seen[k + '=' + v] = 1; });
        const want = Object.entries(L.world || {}).flatMap(([k, d]) => d.options.map(o => k + '=' + o.id));
        const miss = want.filter(x => !seen[x]); return miss.length ? 'Never rolled: ' + miss.join(', ') : true;
      });
      check(G, 'Crunch and cash trouble both lower morale, and low morale slows the team', () => {
        const S1 = E.buildState(L, L.scenarios.find(x => x.id === 'rushbig'));
        const S2 = E.buildState(L, Object.assign({}, L.scenarios[0], { team: 12, mgr: 1 }));
        const m1 = E.morale(L, S1), m2 = E.morale(L, S2), ok = E.morale(L, E.buildState(L, L.scenarios[0]));
        const w1 = E.days(L, S1).work, slower = E.finish(L, S1, w1) > E.finish(L, S1, w1, false, true);
        return (m1.crunch > 0 && m2.money > 0 && ok.value === 1 && slower) || `rush crunch ${m1.crunch}, big-team money ${m2.money}, reference ${ok.value}, slower ${slower}`;
      });
      check(G, 'Every needed entity has a reference model, and every reference field is on its palette', () => {
        const all = [...new Set(Object.values(L.needs).flat())], bad = [];
        all.forEach(id => { const r = L.modelRef[id], d = L.entities.find(e => e.id === id); if (!r || !d) bad.push(id + ' has no reference'); else (r.fields || []).forEach(f => { if (!(d.fields || []).includes(f)) bad.push(id + '.' + f); }); });
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Every entity explains itself, and every noun maps to an entity', () => {
        const bad = L.entities.filter(e => !e.why || !e.hint).map(e => e.id).concat(L.nouns.filter(n => n.line ? !(n.makes || []).every(m => L.entities.find(e => e.id === m)) : !L.entities.find(e => e.id === n.ent)).map(n => n.word));
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'The reference model passes every data story', () => {
        const S = E.buildState(L, Object.assign({}, L.scenarios[0], { scope: L.features.filter(f => f.build).map(f => f.id) }));
        const bad = E.storyCheck(L, S).stories.filter(r => !r.ok).map(r => r.st.id + ': ' + r.misses.join('; '));
        return bad.length ? bad.join(' | ') : true;
      });
      check(G, 'Model mistakes cost something real, and break the API where they should', () => {
        const base = L.scenarios[0], prof = x => E.season(L, E.buildState(L, Object.assign({}, base, x))).profit, ref = prof({});
        const cases = {
          'stock on Product, no SKU': { model: { sku: { remove: true }, product: { add: ['stockCount'] } } },
          'no unitPrice on OrderItem': { model: { orderitem: { drop: ['unitPrice'] } } },
          'card numbers stored': { model: { payment: { add: ['cardNumber'] } } },
          'CartItem not linked to SKU': { model: { cartitem: { links: ['user'] } } },
          'Inventory not contended': { model: { inventory: { flags: {} } } }
        };
        const bad = Object.entries(cases).filter(([, x]) => !(prof(x) < ref)).map(([k]) => k);
        const S = E.buildState(L, Object.assign({}, base, { model: { cartitem: { links: ['user'] } } }));
        const api = E.apiCheck(L, S), brokeCart = api.issues.some(x => x.sev === 'break' && x.fid === 'cart');
        return bad.length ? 'No cost for: ' + bad.join(', ') : (brokeCart || 'A CartItem with no SKU link should break adding to cart');
      });
      check(G, 'Validation costs money and time; skipping it is free', () => {
        const S = E.buildState(L, L.scenarios[0]), d0 = E.days(L, S).total, c0 = E.spent(L, S);
        S.model.runs = 2; S.api.runs = 1;
        return (E.days(L, S).total > d0 && E.spent(L, S) - c0 === 3 * L.validate.cost) || 'Runs did not cost';
      });
      check(G, 'The reference API serves every need with no breaks or risks', () => {
        const S = E.buildState(L, Object.assign({}, L.scenarios[0], { scope: L.features.filter(f => f.build).map(f => f.id) }));
        const ac = E.apiCheck(L, S), bad = ac.issues.filter(x => x.sev === 'break' || x.sev === 'risk' || x.sev === 'waste');
        return bad.length ? bad.map(x => x.text).join(' | ') : true;
      });
      check(G, 'API mistakes cost something real', () => {
        const base = L.scenarios[0], prof = x => E.season(L, E.buildState(L, Object.assign({}, base, x))).profit;
        const ref = prof({}), refEps = L.api.reference.filter(e => base.scope.includes(e.fid));
        const tweak = (pred, patch) => refEps.map(e => pred(e) ? Object.assign({}, e, patch) : e);
        const cases = {
          'no paging on browse': tweak(e => e.fid === 'browse' && !e.byId, { page: null }),
          'no sign-in on orders': tweak(e => e.fid === 'orders', { auth: false }),
          'client sends total': tweak(e => e.fid === 'checkout', { body: ['cartId', 'total'] }),
          'no idempotency key': tweak(e => e.fid === 'checkout', { idem: false }),
          'missing view cart': refEps.filter(e => !(e.fid === 'cart' && e.verb === 'GET')),
          'extra useless endpoint': refEps.concat([{ fid: 'browse', verb: 'DELETE', res: 'product', byId: true, codes: [204] }])
        };
        const bad = Object.entries(cases).filter(([, eps]) => !(prof({ api: eps }) < ref)).map(([k]) => k);
        return bad.length ? 'No cost for: ' + bad.join(', ') : true;
      });
      check(G, 'REST and RPC are a real trade-off: RPC builds faster, REST caches reads at the edge', () => {
        const rest = E.buildState(L, L.scenarios[0]), rpc = E.buildState(L, Object.assign({}, L.scenarios[0], { api: 'rpc' }));
        const faster = E.endpointDays(L, rpc) < E.endpointDays(L, rest);
        const slowerReads = E.evaluate(L, rpc).metrics.browse.latency > E.evaluate(L, rest).metrics.browse.latency;
        const clean = !E.apiCheck(L, rpc).issues.length;
        return (faster && slowerReads && clean) || `faster ${faster}, slower reads ${slowerReads}, clean ${clean}`;
      });
      check(G, 'RPC from browsers needs a gateway', () => {
        const S = E.buildState(L, L.scenarios.find(x => x.id === 'rpcexposed'));
        return !E.evaluate(L, S).metrics.checkout.working || 'Checkout worked with RPC and no gateway';
      });
      check(G, 'Either cart design works: CartItem on the User, or Cart plus CartItem', () => {
        const base = L.scenarios[0];
        const S = E.buildState(L, base);
        E.ents(L, S).push({ id: 'cart', fields: [], links: ['user'], flags: {} });
        E.ent(L, S, 'cartitem').links = ['cart', 'sku'];
        const story = E.storyCheck(L, S).ok('cart'), api = E.apiCheck(L, S).issues.filter(x => x.sev === 'break');
        return (story && !api.length && !E.isExtra(L, S, E.ent(L, S, 'cart'))) || `story ${story}, api breaks ${api.map(x => x.text).join('; ')}`;
      });
      check(G, 'Every line item has a pair that creates it', () => {
        const bad = L.entities.filter(e => e.line && !(L.lines || []).some(x => x.ent === e.id)).map(e => e.id);
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'A needless line item costs, and a missing one breaks a story', () => {
        const base = L.scenarios[0], prof = S => E.season(L, S).profit;
        const ref = prof(E.buildState(L, base));
        const extra = E.buildState(L, base); E.ents(L, extra).push({ id: 'x:user:order', fields: [], links: ['user', 'order'], flags: {} });
        const noLine = E.buildState(L, base); noLine.model.ents = E.ents(L, noLine).filter(e => e.id !== 'orderitem');
        return (prof(extra) < ref && E.isExtra(L, extra, E.ent(L, extra, 'x:user:order')) && !E.storyCheck(L, noLine).ok('price')) || 'no cost or no break';
      });
      check(G, 'Every reference endpoint walks through the reference design', () => {
        const S = E.buildState(L, L.scenarios[0]);
        const bad = (S.api.eps || []).map((ep, i) => E.trace(L, S, i)).filter(t => !t.ok).map(t => t.line + ': ' + t.why);
        return bad.length ? bad.join(' | ') : true;
      });
      check(G, 'A trace stops where the design is missing a piece', () => {
        const S = E.buildState(L, Object.assign({}, L.scenarios[0], { drop: ['q'] }));
        S.build.roads = S.build.roads.filter(r => r[1] !== 'payment'); if (S.build.paths) Object.keys(S.build.paths).forEach(f => { S.build.paths[f] = S.build.paths[f].filter(r => r[1] !== 'payment'); });
        const i = S.api.eps.findIndex(ep => ep.fid === 'checkout'), t = E.trace(L, S, i);
        return (!t.ok && /payment/i.test(t.why)) || 'Checkout traced with no road to payment';
      });
      check(G, 'Keeping one payment row and editing it loses the retry and audit stories', () => {
        const S = E.buildState(L, Object.assign({}, L.scenarios[0], { model: { payment: { flags: {} } } }));
        const sc = E.storyCheck(L, S);
        return (!sc.ok('retry') && !sc.ok('audit') && E.entName(L, S, 'payment') === 'Payment' && E.entName(L, E.buildState(L, L.scenarios[0]), 'payment') === 'PaymentAttempt') || 'history choice had no effect';
      });
      check(G, 'Raise-your-hand questions have answers that vary between games', () => {
        const bad = L.questions.filter(q => !q.world || !L.world[q.world] || L.world[q.world].options.length < 2).map(q => q.id);
        return bad.length ? 'Constant answers (tell these in the brief instead): ' + bad.join(', ') : true;
      });
      check(G, 'Smaller drops need a smaller design; a strict-cart world needs strong carts', () => {
        const lean = { scope: L.scenarios[0].scope, layout: 'full', drop: ['ca'], team: 8, mgr: 1 };
        const inc = w => E.season(L, E.buildState(L, Object.assign({}, lean, { world: { drop: w } }))).inc.find(r => r.id === 'drop');
        const softOk = inc('soft').ok, bigOk = inc('big').ok;
        const S = E.buildState(L, Object.assign({}, L.scenarios[0], { world: { consist: 'carts' } }));
        const W = E.W(L, S), k = W.nfrKey.find(x => x.cell === 'cart|consist');
        const f = k && E.forecast(W, S, { 'cart|consist': 2 });
        return (softOk && !bigOk && k && f && f.met === 1) || `soft ${softOk}, big ${bigOk}, cart key ${!!k}, keepable ${f && f.met}`;
      });
      check(G, 'On drop day the reference holds everywhere; a lean design breaks and names the fix', () => {
        const S = E.buildState(L, L.scenarios[0]);
        const weak = (S.api.eps || []).map((ep, i) => E.trace(L, S, i, { load: true })).filter(t => !t.ok || !t.holds).map(t => t.line);
        const lean = E.buildState(L, L.scenarios.find(x => x.id === 'lean'));
        const t = E.trace(L, lean, lean.api.eps.findIndex(ep => ep.fid === 'browse' && !ep.byId), { load: true });
        return (!weak.length && t.ok && !t.holds && /CDN|cache/.test(t.verdict)) || `weak: ${weak.join(', ')}; lean: ${t && t.verdict}`;
      });
      check(G, 'Pub/sub pays only when built right: a topic and an outbox beat calling the worker directly', () => {
        const sc = id => E.season(L, E.buildState(L, L.scenarios.find(x => x.id === id)));
        const right = sc('notify'), sync = sc('notifysync'), base = sc('ideal');
        const noOutbox = E.season(L, E.buildState(L, Object.assign({}, L.scenarios.find(x => x.id === 'notify'), { model: { outbox: { remove: true } } })));
        const sInc = sync.inc.find(r => r.id === 'emaildown');
        return (right.profit > base.profit && sync.profit < right.profit && !sInc.ok && noOutbox.profit < right.profit) || `right ${right.profit}, base ${base.profit}, sync ${sync.profit}, no outbox ${noOutbox.profit}`;
      });
      check(G, 'Fixing early beats hotfixing, and hotfixing beats living with it', () => {
        const base = L.scenarios[0], ref = L.api.reference.filter(e => base.scope.includes(e.fid));
        const S = E.buildState(L, Object.assign({}, base, { api: ref.map(e => e.fid === 'checkout' ? Object.assign({}, e, { idem: false }) : e) }));
        const broken = E.season(L, S); S.launch = { results: broken.inc, fixes: { retry: true } };
        const fixedLate = E.season(L, S), early = E.season(L, E.buildState(L, base));
        const dbl = broken.ongoing.find(o => o.id === 'retry');
        return (early.profit > fixedLate.profit && fixedLate.profit > broken.profit && dbl && dbl.cost > 0) || `early ${early.profit}, hotfix ${fixedLate.profit}, never ${broken.profit}`;
      });
      check(G, 'Level wiring: every event has a test, names real requirements and worlds; design risks and the read/write split name real things', () => {
        const fids = new Set(L.features.map(f => f.id)), bad = [];
        L.incidents.forEach(i => { if (typeof i.test !== 'function') bad.push(i.id + ': no test'); (i.hits || []).concat(i.fids || []).forEach(f => { if (!fids.has(f)) bad.push(i.id + ': ' + f); }); Object.keys(i.when || {}).forEach(k => { if (!(L.world || {})[k]) bad.push(i.id + ': world ' + k); }); });
        (L.designRisks || []).forEach(r => { if (!L.entities.some(e => e.id === r.e)) bad.push('risk entity ' + r.e); if (!E.calls(L, r.e).some(c => c.yes.flag === r.flag)) bad.push('risk flag ' + r.flag); });
        if (L.splitReads && !(fids.has(L.splitReads.read) && fids.has(L.splitReads.write))) bad.push('splitReads');
        if (!E.revenueFid(L)) bad.push('no revenue requirement');
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Every failing attack has a hotfix with a price, a delay and the design-time alternative', () => {
        const bad = L.incidents.filter(i => !(i.hotfix && i.hotfix.cost > 0 && i.hotfix.lag > 0 && i.hotfix.early)).map(i => i.id);
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'A plan late at the starting team shows a way back: hiring reaches the date, cutting a card saves days, and lateness has a price', () => {
        const S = E.fresh(L); ['browse', 'cart', 'checkout', 'search', 'orders', 'notify', 'chat'].forEach(f => { S.scope.placed[f] = 'road'; });
        const lv = E.levers(L, S), cu = lv.catchUp;
        return (lv.late > 0 && cu && cu.reaches && cu.day < lv.plan.launch && cu.best <= cu.day && lv.cards.length && lv.cards[0].saves > 0 && lv.lateCost > L.latePenalty) || JSON.stringify({ late: lv.late, cu, cards: lv.cards.length, cost: lv.lateCost });
      });
      check(G, 'Too many engineers is slower than the right team (coordination drag)', () => {
        const S = E.fresh(L); ['browse', 'cart', 'checkout', 'search', 'orders', 'notify', 'reviews'].forEach(f => { S.scope.placed[f] = 'road'; });
        const at = (n, m) => E.plan(L, Object.assign({}, S, { team: { size: n, mgr: m, joins: [], keep: null } })).launch;
        return (at(8, 1) < at(5, 0) && at(L.team.max, 0) > at(8, 1)) || `5: ${at(5, 0)}, 8+1: ${at(8, 1)}, ${L.team.max}: ${at(L.team.max, 0)}`;
      });
      check(G, 'Questions come in a varied order between games, and a fixed order within one', () => {
        const orders = new Set(); for (let i = 0; i < 30; i++) { const S = E.fresh(L); const a = E.questions(L, S).map(q => q.id).join(); if (a !== E.questions(L, S).map(q => q.id).join()) return 'order changed within a game'; orders.add(a); }
        return orders.size > 3 || `only ${orders.size} orders`;
      });
      check(G, 'The designer has a room in every step after Scope, drawn from the game state', () => {
        const S = E.buildState(L, L.scenarios.find(x => x.id === 'ideal')), ui = { L, S, phases: () => ['scope', 'invest', 'model', 'api', 'build', 'staff', 'launch', 'report'] };
        S.launch = { step: 2, results: E.runIncidents(L, S) }; S.report = { profit: 100, stars: 1 };
        const bad = ['invest', 'model', 'api', 'build', 'staff', 'launch', 'report'].filter(id => { const m = SDT.scenes.markup(ui, id); return !m.includes('<svg') || !m.includes('data-actor="designer"'); });
        const notes = (SDT.scenes.markup(ui, 'model').match(/class="note"/g) || []).length;
        return (!bad.length && notes === Math.min(E.ents(L, S).length, window.innerWidth < 640 ? 15 : 21)) || `missing: ${bad.join(', ')}; notes ${notes}`;
      });
      check(G, 'Questions have someone in the meeting to answer them', () => {
        const ok = r => r === 'ceo' || L.stakeholders.includes(r) || SDT.get('character', 'toy:' + r);
        const bad = L.questions.filter(q => !q.who || !ok(q.who)).map(q => q.id);
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Game focus: every field a data story checks is either filled in for you or a design call', () => {
        const bad = [];
        L.stories.forEach(st => JSON.stringify(st.needs).replace(/\{"e":"(\w+)","f":"(\w+)"\}/g, (m, e, f) => { if (!E.stdFields(L, e).includes(f) && !E.calls(L, e).some(c => c.yes.f === f)) bad.push(e + '.' + f); }));
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Game focus: standard fields plus good design calls (no traps) pass every data story', () => {
        const S = E.buildState(L, L.scenarios.find(x => x.id === 'ideal'));
        S.model.ents = E.refModel(L, S).map(r => { const e = { id: r.id, fields: E.stdFields(L, r.id), links: r.links.slice(), flags: {} };
          E.calls(L, r.id).filter(c => !c.trap).forEach(c => { if (c.yes.f) e.fields.push(c.yes.f); if (c.yes.flag) e.flags[c.yes.flag] = true; });
          if (r.flags.appendOnly && E.entDef(L, r.id).history) e.flags.appendOnly = true; return e; });
        const bad = E.storyCheck(L, S).stories.filter(r => !r.ok).map(r => r.st.id);
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Every trap field is offered as a tempting design call', () => {
        const miss = Object.keys(L.fieldTraps || {}).filter(f => !Object.values(L.calls || {}).some(cs => cs.some(c => c.trap && c.yes.f === f)));
        return miss.length ? miss.join(', ') : true;
      });
      check(G, 'Every proposer has a character in every pack', () => {
        const roles = [...new Set(L.features.map(f => f.by).concat(L.stakeholders, ['ceo', 'interviewer']))];
        const miss = [];
        SDT.all('characterPack').forEach(p => roles.forEach(r => { if (!SDT.get('character', p.id + ':' + r)) miss.push(p.id + ':' + r); }));
        const orphan = L.features.filter(f => !L.stakeholders.includes(f.by)).map(f => f.id);
        if (orphan.length) return 'Proposed by someone not at the table: ' + orphan.join(', ');
        return miss.length ? 'Missing: ' + miss.join(', ') : true;
      });
      check(G, 'Every requirement explains its design impact with real concepts and components', () => {
        const bad = [];
        L.features.forEach(f => {
          if (!f.implies) { bad.push(f.id + ': no impact sheet'); return; }
          f.implies.concepts.forEach(c => { if (!SDT.get('concept', c)) bad.push(f.id + ': concept ' + c); });
          f.implies.components.forEach(k => { if (!SDT.get('component', k)) bad.push(f.id + ': component ' + k); });
        });
        SDT.all('concept').forEach(c => (c.related || []).forEach(r => { if (!SDT.get('concept', r)) bad.push('concept ' + c.id + ' relates to ' + r); }));
        return bad.length ? bad.join('; ') : { status: 'pass', detail: SDT.all('concept').length + ' concepts' };
      });
      check(G, 'Journeys use real features', () => {
        const bad = L.journeys.flatMap(j => j.steps.flatMap(s => s.split('|'))).filter(id => !fids.includes(id));
        return bad.length ? bad.join(', ') : true;
      });
      check(G, 'Icons exist for features and incidents', () => {
        const ids = L.features.map(f => f.icon).concat(L.incidents.map(i => i.icon), L.shop.map(k => SDT.catIcon(k)));
        const bad = ids.filter(id => !SDT.get('icon', id));
        return bad.length ? 'Missing icons: ' + [...new Set(bad)].join(', ') : true;
      });
      check(G, 'Shop components exist and every skin names them', () => {
        const kinds = L.shop.concat(L.fixed.map(f => f.kind));
        const unknown = kinds.filter(k => !SDT.get('component', k));
        if (unknown.length) return 'Unknown components: ' + unknown.join(', ');
        const miss = [];
        SDT.all('skin').forEach(sk => kinds.forEach(k => { if (!(sk.names || {})[k]) miss.push(sk.id + ':' + k); }));
        return miss.length ? { status: 'warn', detail: 'Falls back to generic names: ' + miss.join(', ') } : true;
      });
      check(G, 'Layouts use free, valid lots and real roads', () => {
        const errs = [];
        Object.entries(L.layouts || {}).forEach(([name, lay]) => {
          const taken = new Set(L.fixed.map(f => f.c + ',' + f.r));
          const ids = new Set(L.fixed.map(f => f.id));
          lay.items.forEach(([id, kind, c, r]) => {
            if (c < 0 || r < 0 || c >= ((L.grid || {}).cols || 7) || r >= ((L.grid || {}).rows || 4)) errs.push(`${name}/${id} off the board`);
            if (taken.has(c + ',' + r)) errs.push(`${name}/${id} on a taken lot`);
            taken.add(c + ',' + r); ids.add(id);
            if (!SDT.get('component', kind)) errs.push(`${name}/${id} unknown kind ${kind}`);
          });
          lay.roads.forEach(([a, b]) => { if (!ids.has(a) || !ids.has(b)) errs.push(`${name} road ${a}>${b}`); });
        });
        return errs.length ? errs.join('; ') : true;
      });
      check(G, 'Star targets rise and the season outlasts the deadline', () => {
        const up = L.stars.every((t, i) => i === 0 || t > L.stars[i - 1]);
        if (!up) return 'Star targets are not ascending';
        return L.season > L.days || 'Season is shorter than the deadline';
      });

      if (L.team) {
        const TG = 'Team: ' + L.name;
        check(TG, 'Every shop component has weekly upkeep', () => {
          const bad = L.shop.filter(k => !(SDT.componentStats(k).upkeep > 0));
          return bad.length ? 'No upkeep: ' + bad.join(', ') : true;
        });
        check(TG, 'More people launch sooner, with diminishing returns', () => {
          const sc = (L.scenarios || []).find(x => x.id === 'ideal'); if (!sc) return true;
          const day = n => E.days(L, E.buildState(L, Object.assign({}, sc, { team: n }))).total;
          const s0 = L.team.start, sizes = [Math.ceil(s0 * 0.6), s0, Math.ceil(s0 * 1.6), Math.ceil(s0 * 2.2)], d = sizes.map(day);
          if (!(d[0] > d[1] && d[1] > d[2] && d[2] > d[3])) return 'Days do not fall as the team grows: ' + d.join(', ');
          const gain1 = d[1] - d[2], gain2 = d[2] - d[3];
          return gain2 < gain1 ? { status: 'pass', detail: `${sizes.join(', ')} people: days ${d.join(', ')}` } : 'No diminishing returns: ' + d.join(', ');
        });
        check(TG, 'Recommended staffing covers upkeep with spare time', () => {
          const sc = (L.scenarios || []).find(x => x.id === 'ideal'); if (!sc) return true;
          const S = E.buildState(L, sc), k = E.bestKeep(L, S), st = E.staffing(L, S, k);
          return st.status === 'good' ? { status: 'pass', detail: `${k} people for ${st.up} days a week of upkeep` } : 'Status ' + st.status;
        });
        check(TG, 'The reference team fits the budget', () => {
          const sc = (L.scenarios || []).find(x => x.id === 'ideal'); if (!sc) return true;
          const c = E.cashLeft(L, E.buildState(L, sc));
          return c >= 0 ? { status: 'pass', detail: SDT.money(c) + ' left' } : 'Over budget by ' + SDT.money(-c);
        });
      }

      const R = 'Rendering';
      check(R, `Every theme draws every component in every state (${L.name})`, () => {
        let n = 0;
        SDT.all('theme').forEach(th => L.shop.concat(['internet', 'payment']).forEach(k => STATUSES.forEach(st => {
          const svg = th.building(1, 1, k, SDT.skinName(k, true), st, 'sub', 'x');
          if (!/^<g/.test(svg)) throw new Error(th.id + ' ' + k + ' ' + st);
          n++;
        })));
        return { status: 'pass', detail: n + ' drawings' };
      });
      check(R, 'Every character pack draws every role and mood', () => {
        let n = 0;
        SDT.all('characterPack').forEach(p => {
          SDT.config.characters = p.id;
          ['ceo', 'interviewer'].concat(L.stakeholders).forEach(r => MOODS.forEach(m => { if (!SDT.drawCharacter(r, 0, 0, m)) throw new Error(p.id + ':' + r); n++; }));
        });
        SDT.config.characters = keep.characters;
        return { status: 'pass', detail: n + ' drawings' };
      });
      check(R, 'Every scenario board draws in every art theme', () => {
        let n = 0;
        SDT.all('artTheme').forEach(a => {
          SDT.config.art = a.id;
          (L.scenarios || []).forEach(sc => ['main', 'alt'].forEach(v => {
            const d = document.createElement('div');
            SDT.board.draw(d, { L, S: E.buildState(L, sc), view: v }, { view: v });
            if (!d.querySelector('svg')) throw new Error(a.id + '/' + sc.id + '/' + v);
            n++;
          }));
        });
        SDT.config.art = keep.art;
        return { status: 'pass', detail: n + ' boards' };
      });

      const X = 'Scenarios: ' + L.name;
      (L.scenarios || []).forEach(sc => check(X, sc.name, () => {
        const S = E.buildState(L, sc);
        const r = E.season(L, S);
        const ex = sc.expect || {};
        const errs = [];
        if (ex.stars && (r.stars < ex.stars[0] || r.stars > ex.stars[1])) errs.push(`${r.stars} stars, expected ${ex.stars[0]} to ${ex.stars[1]}`);
        (ex.working || []).forEach(id => { if (!(r.ev.metrics[id] && r.ev.metrics[id].working)) errs.push(id + ' not working'); });
        if (ex.onTime === true && r.late) errs.push(r.late + ' days late');
        if (ex.onTime === false && !r.late) errs.push('expected a late launch');
        const end = E.ending(L, r);
        if (ex.ending && end.id !== ex.ending) errs.push(`ending ${end.id}, expected ${ex.ending}`);
        const got = E.medals(L, S, r).map(m => m.id);
        (ex.medals || []).forEach(id => { if (!got.includes(id)) errs.push('missing medal ' + id); });
        const detail = `${SDT.money(r.profit, true)} · ${end.name} · day ${r.launchDay}${got.length ? ' · medals: ' + got.join(', ') : ''}`;
        return errs.length ? { status: 'fail', detail: errs.join('; ') + ' (' + detail + ')' } : { status: 'pass', detail };
      }));
      check(X, 'A saved design replays to the same profit', () => {
        const bad = [];
        (L.scenarios || []).forEach(sc => {
          const S = E.buildState(L, sc, SDT.ui.order.full.indexOf('report'));
          const a = E.season(L, S).profit;
          const back = SDT.stateFromDesign(L, JSON.parse(JSON.stringify(SDT.designOf(S))), SDT.ui.order.full.indexOf('report'));
          const b = E.season(L, back).profit;
          if (a !== b) bad.push(`${sc.id}: ${a} vs ${b}`);
        });
        return bad.length ? bad.join('; ') : true;
      });
      check(X, 'Decision review works for every scenario', () => {
        let n = 0;
        (L.scenarios || []).forEach(sc => { const r = E.impacts(L, E.buildState(L, sc)); n += r.items.length; });
        return { status: 'pass', detail: n + ' what-if runs ranked' };
      });
      check(X, 'Scoring is repeatable', () => {
        const sc = (L.scenarios || [])[0]; if (!sc) return true;
        const a = E.season(L, E.buildState(L, sc)).profit, b = E.season(L, E.buildState(L, sc)).profit;
        return a === b || `Got ${a} then ${b}`;
      });

      const U = 'UI smoke: ' + L.name;
      const ideal = (L.scenarios || []).find(s => s.id === 'ideal');
      ['game', 'coach'].forEach(focus => {
        SDT.config.focus = focus;
        Object.entries(SDT.ui.order).forEach(([mode, order]) => {
          if (mode !== 'quick') return;
          (L.scenarios || []).filter(s => ['ideal', 'lean', 'empty'].includes(s.id)).forEach(sc => check(U, `${focus} · ${sc.name}: every phase renders`, () => {
            const errs = [];
            order.forEach((pid, i) => {
              const S = E.buildState(L, sc, i);
              if (pid === 'report') finishLaunch(L, S);
              const box = document.createElement('div');
              try { SDT.get('phase', pid).render(box, proxy(L, S)); if (!box.innerHTML.length) errs.push(pid + ' is empty'); }
              catch (e) { errs.push(pid + ': ' + e.message); }
            });
            return errs.length ? errs.join('; ') : { status: 'pass', detail: order.length + ' phases' };
          }));
        });
      });
      SDT.config.focus = keep.focus;
      if (ideal) check(U, 'The reference design passes every phase gate', () => {
        const errs = [];
        SDT.ui.phases().forEach((pid, i) => {
          const S = E.buildState(L, ideal, i);
          if (pid === 'launch') finishLaunch(L, S);
          const p = SDT.get('phase', pid);
          const msg = p.validate ? p.validate(proxy(L, S)) : null;
          if (msg) errs.push(pid + ': ' + msg);
        });
        return errs.length ? errs.join('; ') : true;
      });
    });

    const Y = 'Systems';
    check(Y, 'Every phase in every mode is registered', () => {
      const miss = [];
      Object.entries(SDT.ui.order).forEach(([m, order]) => order.forEach(id => { const p = SDT.get('phase', id); if (!p || !p.render || !p.validate || !p.reset) miss.push(m + ':' + id); }));
      return miss.length ? 'Incomplete: ' + miss.join(', ') : true;
    });
    check(Y, 'Monetization providers implement every hook', () => {
      const need = ['slot', 'interstitial', 'rewarded', 'has', 'offers'];
      const bad = SDT.all('monetizer').flatMap(p => need.filter(k => typeof p[k] !== 'function').map(k => p.id + '.' + k));
      return bad.length ? bad.join(', ') : { status: 'pass', detail: SDT.all('monetizer').length + ' providers, ' + SDT.all('placement').length + ' placements' };
    });
    check(Y, 'Currencies format short and exact amounts', () => {
      const bad = SDT.all('currency').filter(c => typeof c.format(-1234567) !== 'string' || typeof (c.full ? c.full(1234567) : '') !== 'string' || !c.full).map(c => c.id);
      return bad.length ? 'Missing exact format: ' + bad.join(', ') : true;
    });
    check(Y, 'Sound packs cover every game sound', () => {
      const miss = SDT.all('soundPack').flatMap(p => SOUNDS.filter(n => !p.sounds[n]).map(n => p.id + ':' + n));
      return miss.length ? { status: 'warn', detail: 'Silent: ' + miss.join(', ') } : true;
    });
    check(Y, 'Art themes point at real board themes', () => {
      const bad = SDT.all('artTheme').filter(a => !SDT.get('theme', a.main) || !SDT.get('theme', a.alt)).map(a => a.id);
      return bad.length ? bad.join(', ') : true;
    });

    Object.assign(SDT.config, keep);
    last = out;
    return out;
  };

  T.summary = r => ({ pass: r.filter(x => x.status === 'pass').length, warn: r.filter(x => x.status === 'warn').length, fail: r.filter(x => x.status === 'fail').length });
  T.text = r => {
    const s = T.summary(r);
    return `System Design Tycoon validation, ${new Date().toISOString()}\n${s.pass} passed, ${s.warn} warnings, ${s.fail} failed\n\n` +
      r.map(x => `[${x.status.toUpperCase()}] ${x.group} | ${x.name}${x.detail ? ' | ' + x.detail : ''}`).join('\n');
  };

  /* ---------- developer portal ---------- */
  /* A state for jumping into a level at any step: the steps before it designed with a
     preset (perfect, good, bad, none, or a named scenario), the step itself and every
     later one blank, the way a player would arrive. */
  T.jumpState = (L, preset, phase) => {
    const order = SDT.ui.phases(), at = order[phase];
    const sc = preset === 'none' ? null : (L.scenarios || []).find(x => x.id === preset) || E.presetScenario(L, preset);
    if (!sc) { const S = E.fresh(L); S.phase = phase; S.maxPhase = phase; return S; }
    const S = E.buildState(L, sc, phase);
    if (E.PRESETS[preset] && !['launch', 'report'].includes(at)) order.slice(phase).forEach(id => { const ph = SDT.get('phase', id); if (ph && ph.reset && !['launch', 'report', 'staff'].includes(id)) ph.reset(S); });
    if (at === 'api' && E.PRESETS[preset]) S.api.tested = false;
    if (at === 'report') finishLaunch(L, S);
    return S;
  };
  T.tab = 'play';
  T.screen = function () {
    document.body.dataset.screen = 'menu';
    const L = E.level(), c = SDT.config, ls = E.levels(true), off = c.levelOff || {}, ldiff = c.levelDifficulty || {};
    const opt = (list, cur) => list.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${SDT.esc(x.name)}</option>`).join('');
    const diffOpts = cur => E.DIFF_ORDER.map(d => `<option value="${d}" ${d === cur ? 'selected' : ''}>${E.DIFFICULTY[d].name}</option>`).join('');
    const phases = SDT.ui.phases();
    const tabs = [['play', 'Jump in'], ['levels', 'Levels'], ['economy', 'Difficulty and economy'], ['checks', 'Checks'], ['look', 'Look and feel']];
    const m = document.getElementById('menu');
    m.className = 'menu testing';
    m.innerHTML = `<div class="menu-page devportal">
      <div class="opt-head"><button type="button" class="btn ghost small" data-t="back">Back</button><h2 class="mh">Developer portal</h2><span></span></div>
      <nav class="dtabs">${tabs.map(([id, n]) => `<button type="button" class="dtab ${T.tab === id ? 'on' : ''}" data-dtab="${id}">${n}</button>`).join('')}</nav>

      <section class="panel dpane ${T.tab === 'play' ? '' : 'hidden'}" data-pane="play"><h2>Play a level from the start <small>briefing, scenes and all · a test session: no save over your game, no high score</small></h2>
        <div class="dintro"><label class="field">Mode<select id="t-imode"><option value="quick" ${c.mode !== 'full' ? 'selected' : ''}>Quick</option><option value="full" ${c.mode === 'full' ? 'selected' : ''}>Full</option></select></label>
          ${ls.map((x, i) => `<button type="button" class="btn ${i ? '' : 'primary'}" data-t="intro" data-lv="${x.id}"><b>${i + 1}</b> ${SDT.esc(x.name)}</button>`).join('')}</div>
      </section>
      <section class="panel dpane ${T.tab === 'play' ? '' : 'hidden'}" data-pane="play"><h2>Jump into a level <small>test sessions save separately and record no high score</small></h2>
        <div class="opt-row grid3">
          <label class="field">Level<select id="t-level">${opt(ls, c.level)}</select></label>
          <label class="field">Start at step<select id="t-phase">${phases.map((id, i) => `<option value="${i}" ${id === 'model' ? 'selected' : ''}>${i + 1}. ${SDT.esc(SDT.get('phase', id).title)}</option>`).join('')}</select></label>
          <label class="field">Steps before it<select id="t-preset">${Object.entries(E.PRESETS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}<option value="scenario">Exact scenario (below)</option></select></label>
          <label class="field">Scenario<select id="t-scen">${opt(L.scenarios || [], 'ideal')}</select></label>
          <label class="field">Focus<select id="t-focus">${opt([{ id: 'game', name: 'Game' }, { id: 'coach', name: 'Interview prep' }], c.focus)}</select></label>
          <label class="field">Difficulty for this level<select id="t-ldiff"><option value="">Global (${E.DIFFICULTY[c.difficulty || 'standard'].name})</option>${diffOpts(ldiff[c.level])}</select></label>
        </div>
        <div id="t-preview" class="fine"></div>
        <div class="sbtns"><button type="button" class="btn primary" data-t="start">Start test session</button><button type="button" class="btn" data-t="random">${SDT.icon('refresh', 16)} Random level, step and preset</button></div>
      </section>

      <section class="panel dpane ${T.tab === 'levels' ? '' : 'hidden'}" data-pane="levels"><h2>Levels <small>order, on or off, and difficulty per level · saved in this browser</small></h2>
        <ol class="dlevels">${ls.map((x, i) => `<li class="${off[x.id] ? 'off' : ''}"><span class="dn">${i + 1}</span><div><b>${SDT.esc(x.name)}</b><small>${SDT.esc(x.subtitle || '')} · ${x.id}</small></div>
          <label class="field">Difficulty<select data-ldiff="${x.id}"><option value="">Global</option>${diffOpts(ldiff[x.id])}</select></label>
          <label class="must ${off[x.id] ? '' : 'on'}"><input type="checkbox" data-lon="${x.id}" ${off[x.id] ? '' : 'checked'}> In the game</label>
          <span class="dmove"><button type="button" class="btn small" data-lmove="${x.id}:-1" ${i ? '' : 'disabled'} aria-label="Move up">▲</button><button type="button" class="btn small" data-lmove="${x.id}:1" ${i < ls.length - 1 ? '' : 'disabled'} aria-label="Move down">▼</button></span></li>`).join('')}</ol>
        <label class="must ${c.unlockAll ? 'on' : ''}"><input type="checkbox" id="t-unlock" ${c.unlockAll ? 'checked' : ''}> Unlock every level on the level select (this browser)</label>
        <p class="fine">Players see the levels in this order on the level select, each unlocked by finishing the one before with a star. A level switched off is hidden from players and still playable here.</p>
      </section>

      <section class="panel dpane tdiff ${T.tab === 'economy' ? '' : 'hidden'}" data-pane="economy"><h2>Difficulty <small>global dial · applies to every level without its own setting</small></h2>
        <div class="tdiff-row"><input type="range" id="t-diff" min="0" max="${E.DIFF_ORDER.length - 1}" step="1" value="${Math.max(0, E.DIFF_ORDER.indexOf(c.difficulty || 'standard'))}" aria-label="Difficulty"><b id="t-diffname"></b></div>
        <p class="fine" id="t-difftext"></p>
        <label class="field">Economy for<select id="t-elevel">${opt(ls, c.level)}</select></label>
        <div id="t-econ"></div>
      </section>

      <section class="panel dpane ${T.tab === 'checks' ? '' : 'hidden'}" data-pane="checks"><h2>Automated validation <small>content, economy, rendering, scenarios, UI and systems</small></h2>
        <div class="trun"><button type="button" class="btn primary" data-t="run">Run all checks</button><button type="button" class="btn" data-t="copy" ${last ? '' : 'disabled'}>Copy report</button><span id="t-sum" class="tsum"></span></div>
        <div id="t-results"></div>
      </section>

      <section class="panel dpane ${T.tab === 'look' ? '' : 'hidden'}" data-pane="look"><h2>Look and feel for test sessions</h2>
        <div class="opt-row grid3">
          <label class="field">Length<select id="t-mode">${opt([{ id: 'quick', name: 'Quick (15 min)' }], 'quick')}</select></label>
          <label class="field">Art theme<select id="t-art">${opt(SDT.all('artTheme'), c.art)}</select></label>
          <label class="field">Characters<select id="t-chars">${opt(SDT.all('characterPack'), c.characters)}</select></label>
          <label class="field">Sound pack<select id="t-sound">${opt(SDT.all('soundPack'), c.soundPack)}</select></label>
          <label class="field">Currency<select id="t-cur">${opt(SDT.all('currency'), c.currency)}</select></label>
          <label class="field">Tech stack<select id="t-skin">${opt(SDT.all('skin'), c.skin)}</select></label>
          <label class="field">Ad placements<select id="t-mon">${opt(SDT.all('monetizer'), c.monetization)}</select></label>
        </div></section></div>`;
    const $ = id => document.getElementById(id);
    const preview = () => {
      const Lx = SDT.get('level', $('t-level').value), pre = $('t-preset').value, ph = +$('t-phase').value;
      const sc = pre === 'scenario' ? (Lx.scenarios || []).find(s => s.id === $('t-scen').value) : pre === 'none' ? null : E.presetScenario(Lx, pre);
      const step = SDT.get('phase', phases[ph]).title;
      if (!sc) { $('t-preview').textContent = pre === 'none' ? `Starts at ${step} with nothing decided before it.` : `This level has no "${pre}" preset (add presets: { ${pre}: 'scenarioId' }).`; return; }
      const r = E.season(Lx, E.buildState(Lx, sc));
      $('t-preview').textContent = `Starts at ${step}. Earlier steps: ${sc.name}. Played through as is, that design scores ${SDT.money(r.profit, true)} (${r.stars} star${r.stars === 1 ? '' : 's'}), launching on day ${r.launchDay}.`;
    };
    const econ = () => {
      const Lx = SDT.get('level', $('t-elevel').value), d = E.DIFF_ORDER[+$('t-diff').value];
      $('t-diffname').textContent = E.DIFFICULTY[d].name;
      $('t-difftext').textContent = E.DIFFICULTY[d].text + (ldiff[Lx.id] ? ` ${Lx.name} has its own setting (${E.DIFFICULTY[ldiff[Lx.id]].name}); the table shows the dial's setting.` : '') + (Lx.tuning ? ' On top of this level\'s own tuning.' : '');
      const x = E.economy(Lx, d), f = E.economyRules(Lx, d);
      if (x.error) { $('t-econ').innerHTML = `<p class="fine">${SDT.esc(x.error)}</p>`; return; }
      const top = x.by.right.profit;
      $('t-econ').innerHTML = `<table class="money econ"><thead><tr><th>How someone plays</th><th>Profit</th><th>vs right first time</th><th>Stars</th><th>Launch</th></tr></thead><tbody>${x.rows.map(r => `<tr class="${r.id === 'right' ? 'best' : ''}"><td>${SDT.esc(r.name)}</td><td>${SDT.money(r.profit, true)}</td><td>${r.id === 'right' ? '' : (Math.round((r.profit - top) / Math.abs(top) * 1000) / 10) + '%'}</td><td>${'★'.repeat(r.stars) || '—'}</td><td>day ${r.launch}</td></tr>`).join('')}</tbody></table>
        <p class="fine">Star targets: ${x.stars.map(t => SDT.money(t)).join(' · ')}. ${f.length ? `<b class="no">Rules broken:</b> ${f.map(SDT.esc).join(' · ')}` : '<b class="ok">Every economy rule holds.</b>'}</p>`;
    };
    $('t-diff').oninput = () => { SDT.setConfig({ difficulty: E.DIFF_ORDER[+$('t-diff').value] }); econ(); preview(); };
    $('t-elevel').onchange = econ;
    $('t-level').onchange = () => { const Lx = SDT.get('level', $('t-level').value); $('t-scen').innerHTML = opt(Lx.scenarios || [], 'ideal'); $('t-ldiff').value = ldiff[Lx.id] || ''; preview(); };
    $('t-scen').onchange = () => { $('t-preset').value = 'scenario'; preview(); };
    $('t-preset').onchange = preview; $('t-phase').onchange = preview;
    $('t-ldiff').onchange = () => { const v = $('t-ldiff').value, id = $('t-level').value, nd = Object.assign({}, SDT.config.levelDifficulty); if (v) nd[id] = v; else delete nd[id]; SDT.setConfig({ levelDifficulty: nd }); preview(); };
    m.querySelectorAll('[data-ldiff]').forEach(sel => sel.onchange = () => { const nd = Object.assign({}, SDT.config.levelDifficulty); if (sel.value) nd[sel.dataset.ldiff] = sel.value; else delete nd[sel.dataset.ldiff]; SDT.setConfig({ levelDifficulty: nd }); });
    const ul = m.querySelector('#t-unlock'); if (ul) ul.onchange = () => { SDT.setConfig({ unlockAll: ul.checked }); ul.closest('.must').classList.toggle('on', ul.checked); };
    m.querySelectorAll('[data-lon]').forEach(cb => cb.onchange = () => { const no = Object.assign({}, SDT.config.levelOff); if (cb.checked) delete no[cb.dataset.lon]; else no[cb.dataset.lon] = true; SDT.setConfig({ levelOff: no }); T.screen(); });
    preview(); econ();
    if (last) T.show(last);
  };
  T.show = function (r) {
    const s = T.summary(r);
    document.getElementById('t-sum').innerHTML = `<b class="ok">${s.pass} passed</b>${s.warn ? ` · <b class="wn">${s.warn} warnings</b>` : ''} · <b class="${s.fail ? 'no' : 'ok'}">${s.fail} failed</b>`;
    const groups = [...new Set(r.map(x => x.group))];
    document.getElementById('t-results').innerHTML = groups.map(g => {
      const items = r.filter(x => x.group === g);
      const bad = items.some(x => x.status === 'fail');
      return `<details class="tgroup" ${bad ? 'open' : ''}><summary><b>${SDT.esc(g)}</b> <span class="${bad ? 'no' : 'ok'}">${items.filter(x => x.status === 'pass').length}/${items.length}</span></summary>
        <ul>${items.map(x => `<li class="t-${x.status}"><span class="tdot"></span><span>${SDT.esc(x.name)}${x.detail ? `<small>${SDT.esc(x.detail)}</small>` : ''}</span></li>`).join('')}</ul></details>`;
    }).join('');
    const cp = document.querySelector('[data-t="copy"]'); if (cp) cp.disabled = false;
  };

  document.addEventListener('click', e => {
    if (document.body.dataset.screen !== 'menu') return;
    const tb = e.target.closest('[data-dtab]');
    if (tb) { T.tab = tb.dataset.dtab; document.querySelectorAll('.dtab').forEach(b => b.classList.toggle('on', b === tb)); document.querySelectorAll('.dpane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== T.tab)); return; }
    const mv = e.target.closest('[data-lmove]');
    if (mv) {
      const [id, d] = mv.dataset.lmove.split(':'), ids = E.levels(true).map(x => x.id), i = ids.indexOf(id), j = i + +d;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]]; SDT.setConfig({ levelOrder: ids }); SDT.sound.play('click'); T.screen();
    }
  });
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-t]');
    if (!t || document.body.dataset.screen !== 'menu') return;
    const a = t.dataset.t;
    if (a === 'back') SDT.menu.title();
    else if (a === 'random') {
      const ls = E.levels(true), Lx = SDT.pick(ls), ps = Object.keys(E.PRESETS).filter(p => p === 'none' || E.presetScenario(Lx, p));
      document.getElementById('t-level').value = Lx.id; document.getElementById('t-level').onchange();
      document.getElementById('t-phase').value = String(Math.floor(Math.random() * (SDT.ui.phases().length - 1)));
      document.getElementById('t-preset').value = SDT.pick(ps); document.getElementById('t-preset').onchange();
      SDT.sound.play('pop');
    }
    else if (a === 'run') {
      t.disabled = true; t.textContent = 'Running...';
      setTimeout(() => { const r = T.run(); T.show(r); t.disabled = false; t.textContent = 'Run all checks'; SDT.sound.play(T.summary(r).fail ? 'error' : 'handled'); }, 30);
    } else if (a === 'copy' && last) {
      const txt = T.text(last);
      try { await navigator.clipboard.writeText(txt); SDT.ui.toast('Report copied'); }
      catch (err) { SDT.ui.modal(`<h3>Copy the report</h3><textarea class="tcopy" readonly>${SDT.esc(txt)}</textarea>`, [{ label: 'Done', value: true, primary: true }]); }
    } else if (a === 'intro') {
      const v = id => document.getElementById(id).value, lv = t.dataset.lv;
      SDT.menu.restore = SDT.menu.restore || Object.assign({}, SDT.config); SDT.store.save('restore', SDT.menu.restore);
      SDT.setConfig({ level: lv, focus: v('t-focus'), mode: v('t-imode') });
      SDT.store.remove('test:' + lv);
      SDT.ui.begin({ fresh: true, testing: true, intro: true, focus: v('t-focus'), mode: v('t-imode'), timed: SDT.config.timed || 'on' });
    } else if (a === 'start') {
      const v = id => document.getElementById(id).value;
      SDT.menu.restore = SDT.menu.restore || Object.assign({}, SDT.config); SDT.store.save('restore', SDT.menu.restore);
      SDT.setConfig({ level: v('t-level'), focus: v('t-focus'), mode: v('t-mode'), art: v('t-art'), characters: v('t-chars'), soundPack: v('t-sound'), currency: v('t-cur'), skin: v('t-skin'), monetization: v('t-mon') });
      const L = E.level(), phase = +v('t-phase'), pre = v('t-preset');
      const S = T.jumpState(L, pre === 'scenario' ? v('t-scen') : pre, phase);
      S.session = { focus: v('t-focus'), mode: v('t-mode') };
      SDT.ui.begin({ state: S, testing: true });
    }
  });
})();
