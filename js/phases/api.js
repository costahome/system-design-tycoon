/* Phase 4: the API workbench. Build any endpoints you like from parts:
   requirement, verb, path (from the entities on your shelf), add-ons, body
   and status codes. Then run the shoppers' journeys against your API. Any
   sensible design that works is accepted; the problems list says where it
   breaks or bends convention, and launch day probes the same gaps. */
(function () {
  const E = SDT.engine;
  let undoDel = null, running = false, draft = null, editing = null, prevServed = null, restyle = false, prevX = null, prevServes = '', lastServes = null, lastXHtml = '', building = false;
  const VERBS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  const CODES = [[200, 'OK'], [201, 'Created'], [202, 'Accepted (queued)'], [204, 'No content'], [301, 'Moved for good (cached)'], [302, 'Found: redirect for now'], [400, 'Bad request'], [401, 'Sign in first'], [404, 'Not found'], [410, 'Gone: it existed, and now it is gone for good'], [409, 'Conflict: sold out or changed'], [429, 'Slow down: rate limited']];
  /* A plain-words sheet for status codes, so nobody has to remember them. Neutral:
     it says what each code means and when people use it, never which goal needs it. */
  const CODE_LEARN = {
    200: ['OK', 'It worked; here is the answer.', 'Reads, and updates that send the item back.'],
    201: ['Created', 'Something new was made.', 'A POST that creates; send back the new item or its id.'],
    202: ['Accepted', 'Got it; the work happens later.', 'Queued work, like sending an email.'],
    204: ['No content', 'It worked; nothing to send back.', 'Deletes, or updates with no reply.'],
    301: ['Moved permanently', 'It lives elsewhere for good. Browsers remember that and stop asking.', 'Pages that moved forever.'],
    302: ['Found', 'Go there for now. Browsers ask again next time.', 'Redirects you may change later, or want to count.'],
    400: ['Bad request', 'The request is malformed or missing something.', 'Validation errors in what the app sent.'],
    401: ['Unauthorized', 'Sign in first: no valid token came with the request.', 'Anything that has to know who is calling.'],
    403: ['Forbidden', 'Signed in, but not allowed to do this.', 'Someone else\'s data. (Not on the chips here.)'],
    404: ['Not found', 'Nothing lives at this address.', 'Unknown ids or codes.'],
    410: ['Gone', 'It existed, and it is gone for good. Unlike 404, the caller should stop asking.', 'Expired or deleted items: an expired link, a withdrawn offer.'],
    409: ['Conflict', 'Clashes with how things stand now.', 'A taken name, sold-out stock, two edits at once.'],
    429: ['Too many requests', 'Slow down: this caller hit the rate limit.', 'Endpoints with a rate limit.'],
    500: ['Server error', 'Something broke on your side.', 'Never chosen on purpose: it is what callers see when the server fails.']
  };
  function codeSheet(rpc) {
    const g = [['2xx', 'Success', c => c < 300], ['3xx', 'Go somewhere else', c => c >= 300 && c < 400], ['4xx', 'The caller must change something', c => c >= 400 && c < 500], ['5xx', 'Your side broke', c => c >= 500]];
    return `<details class="codesheet"><summary>${SDT.icon('search', 13)} What do these codes mean?</summary>
      ${rpc ? '<p class="fine">In RPC, success is just the reply message; errors are status names (NOT_FOUND, ALREADY_EXISTS…). The HTTP meanings below map onto them.</p>' : ''}
      ${g.map(([k, n, f]) => `<div class="cs-g"><b>${k} · ${n}</b><dl>${Object.entries(CODE_LEARN).filter(([c]) => f(+c)).map(([c, [nm, what, when]]) => `<dt><code>${c}</code> ${nm}${rpc ? ` <small>${SDT.esc(E.codeName(+c, true))}</small>` : ''}</dt><dd>${what} <i>Used for: ${when}</i></dd>`).join('')}</dl></div>`).join('')}
      <p class="fine">Pick every code your endpoint can really answer. Extra codes are allowed; a code you never send is simply never seen.</p></details>`;
  }
  const VERB_WHY = { GET: 'Read. Safe to repeat; caches can store it.', POST: 'Create something new.', PUT: 'Put this exact thing here. Repeating it changes nothing.', PATCH: 'Change part of something.', DELETE: 'Remove something.' };

  const blank = (fid, style) => style === 'rpc'
    ? { style: 'rpc', fid: fid || null, action: 'Get', res: null, page: null, auth: false, idem: false, rate: false, body: [], codes: [200] }
    : { fid: fid || null, verb: 'GET', parent: null, res: null, byId: false, q: false, page: null, auth: false, idem: false, rate: false, body: [], codes: [200] };
  const ACTION_WHY = { Get: 'Fetch one item by id.', List: 'Fetch many, a page at a time.', Search: 'Find items matching a query.', Create: 'Make something new.', Update: 'Change part of something.', Delete: 'Remove something.' };
  /* Game focus: the style is the first call at the desk. Nothing is preselected, a tap
     on either card decides and moves straight on to building; the choice then shrinks
     to one line that can still be changed. Interview focus keeps the open form. */
  const story = ui => SDT.scenes && SDT.scenes.on();
  /* Scroll a panel to just under whatever is pinned on top (HUD, phone stage). */
  function bringUp(el) {
    if (!el) return;
    let cover = 0; ['#hud', '#scene.phone'].forEach(q => { const x = document.querySelector(q); if (x && getComputedStyle(x).position.match(/sticky|fixed/)) cover = Math.max(cover, x.getBoundingClientRect().bottom); });
    if (!cover) { const h = document.getElementById('hud'); cover = h ? h.offsetHeight : 0; }
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - cover - 8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const picked = S => !!(S.api.picked || S.api.style || (S.api.eps || []).length);
  function styleBar(ui) {
    const rpc = E.apiStyle(ui.S) === 'rpc', A = ui.L.api.styles;
    return `<section class="panel stylebar"><span>Style: <b>${rpc ? 'RPC (gRPC)' : 'REST'}</b>${SDT.gameOnly(` · ${A[rpc ? 'rpc' : 'rest'].epDays} day per endpoint`)}</span><button type="button" class="btn small" data-restyle="1">Change</button></section>`;
  }
  function stylePanel(ui) {
    const L = ui.L, S = ui.S, A = L.api.styles, ask = story(ui) && !picked(S), st = ask ? null : E.apiStyle(S);
    const card = (k, title, pros, cons, ex) => `<button type="button" class="stylecard ${st === k ? 'on' : ''} ${ask ? 'ask' : ''}" data-style="${k}">${ask ? '<span class="pickme">Tap to choose</span>' : ''}<b>${title}</b><code>${SDT.esc(ex)}</code><span class="pro">+ ${pros}</span><span class="con">− ${cons}</span><small>${A[k].epDays} day per endpoint</small></button>`;
    return `<section class="panel stylepick" id="stylepick"><h2>${ask ? 'First call: the public API style' : 'Public API style'} <small>how ${SDT.poss('many')} apps talk to you · switch any time, nothing is lost</small></h2>
      <div class="stylecards">
        ${card('rest', 'REST', 'Browsers, CDNs and every developer understand it. Reads can be cached at the edge.', 'More to design: paths, verbs and status codes.', 'GET /products/{id}')}
        ${card('rpc', 'RPC (gRPC)', 'Typed methods generated from one contract: quicker to build, fewer ways to get it wrong.', 'Every call is a POST over HTTP/2: CDNs cannot cache reads, and browsers need a gateway that translates (gRPC-Web).', A.rpc.service + '.GetProduct(id)')}
      </div>
      <p class="whenpick"><b>Rule of thumb:</b> who calls it? Browsers, phones, partners and CDNs in the path: REST. Your own services calling each other, where speed and typed contracts matter most: RPC. Real systems pick one style per surface, often REST outside and RPC inside. Later levels add that inside surface. <button type="button" class="linkbtn" data-concept="rest-vs-rpc">Learn more</button></p></section>`;
  }
  const isWrite = v => v !== 'GET';

  function shelfRes(ui) {
    const A = ui.L.api, onTable = new Set(E.ents(ui.L, ui.S).map(e => e.id));
    return Object.keys(A.resources).filter(id => onTable.has(id));
  }
  const parentLabel = (L, k) => k === 'me' ? '/me' : '/' + L.api.resources[k] + (k === 'user' ? '/{userId}' : '/{id}');

  /* Game focus: the goal board is the hub. Every goal is listed with plain facts about
     it (which feature, which shopper journeys walk through it, whether drop-day traffic
     hits it); the player picks any goal in any order, or builds without one. */
  function goalBoard(ui, ac) {
    const L = ui.L, S = ui.S, eps = S.api.eps, gs = goals(ui), met = gs.filter(o => ac && ac.served[o.id] != null).length;
    const journeys = fid => (L.journeys || []).filter(j => j.steps.some(st => st.split('|').includes(fid))).map(j => `${j.name} ${j.goal}`);
    const cards = gs.map(o => {
      const f = L.features.find(x => x.id === o.fid) || {}, i = ac ? ac.served[o.id] : null, ok = i != null, js = journeys(o.fid);
      return `<button type="button" class="gcard ${ok ? 'ok' : ''} ${building && draft && draft.goal === o.id ? 'cur' : ''}" data-needfor="${o.fid}" data-need="${o.id}">
        <span class="gc-top">${SDT.icon(f.icon || 'spark', 14)} ${SDT.esc(f.title || '')}<span class="gc-st">${ok ? SDT.icon('check', 13) + ' met' : 'open'}</span></span>
        <b>${SDT.esc(o.need)}</b>
        ${ok ? `<code>${SDT.esc(E.epLine(L, eps[i]))}</code>` : ''}
        <span class="gc-tags">${js.length ? `<i>in ${SDT.esc(js.join(', '))}</i>` : '<i>in no journey test</i>'}${o.peak ? `<i>${SDT.word('peak')} traffic</i>` : ''}${o.read ? '<i>reads</i>' : '<i>changes data</i>'}</span>
      </button>`;
    }).join('');
    return `<section class="panel needs goalboard" id="goalboard"><h2>Goals <small>${met} of ${gs.length} met</small></h2>
      <p class="gb-how">Each goal is one thing a ${SDT.word('one')}'s app must be able to do. A goal with no endpoint leaves that part of its feature broken at launch. One endpoint can meet more than one goal. Pick any goal, in any order.</p>
      <div class="gcards">${cards || '<div class="empty">No functional requirement above the line needs an API.</div>'}</div>
      <div class="gb-foot"><button type="button" class="btn small ghost" data-freebuild="1">Build an endpoint for no call</button></div></section>`;
  }
  function needsPanel(ui, ac) {
    if (story(ui)) return goalBoard(ui, ac);
    const L = ui.L, S = ui.S, coach = SDT.config.focus === 'coach', eps = S.api.eps;
    const fids = E.buildable(L, S).filter(fid => L.api.ops.some(o => o.fid === fid));
    const nOps = fids.reduce((t, fid) => t + L.api.ops.filter(o => o.fid === fid).length, 0), nMet = ac ? Object.values(ac.served).filter(v => v != null).length : 0;
    return `<section class="panel needs"><h2>${story(ui) ? `Goals <small>${nMet} of ${nOps} met · each is one thing a ${SDT.word('one')} must be able to do · tap one to work on it</small>` : 'What shoppers need <small>each line is one thing someone has to be able to do · tap an open one to build for it</small>'}</h2>
      <div class="needgrid">${fids.map(fid => {
        const f = L.features.find(x => x.id === fid);
        return `<div class="needf"><b>${SDT.icon(f.icon, 16)} ${SDT.esc(f.title)}</b>${L.api.ops.filter(o => o.fid === fid).map(o => {
          const i = ac ? ac.served[o.id] : null, ok = i != null;
          return `<div class="need ${ok ? 'ok' : ''} ${draft && draft.goal === o.id ? 'cur' : ''}" data-need="${o.id}" ${ok ? '' : `role="button" tabindex="0" data-needfor="${fid}"`}>${SDT.icon(ok ? 'check' : 'x', 13)} ${SDT.esc(o.need)}${ok ? `<code>${SDT.esc(E.epLine(L, eps[i]))}</code>` : (coach ? `<code class="hint">${SDT.esc(o.call)}</code>` : '')}</div>`;
        }).join('')}</div>`;
      }).join('') || '<div class="empty">No functional requirement above the line needs an API.</div>'}</div></section>`;
  }

  function chip(attr, val, on, label, title, dis) {
    return `<button type="button" class="achip ${on ? 'on' : ''}" ${attr}="${SDT.esc(String(val))}" ${title ? `title="${SDT.esc(title)}"` : ''} ${dis ? 'disabled' : ''}>${label}</button>`;
  }


  /* The live exchange: what a shopper's app sends and gets back with the endpoint as
     it stands. Every tap changes a line here, and the changed line flashes, so the
     player sees each choice land on the consumer. Facts only: no verdicts, no risks
     (those stay with the paid journey test). */
  function exchange(ui, d) {
    const L = ui.L, S = ui.S, rpc = d.style === 'rpc', A = L.api, out = [];
    const list = rpc ? ['List', 'Search'].includes(d.action) : !d.byId;
    const write = rpc ? ['Create', 'Update', 'Delete'].includes(d.action) : isWrite(d.verb);
    const ent = d.res ? E.entDef(L, d.res).name : null;
    const flds = d.res ? E.entFields(L, S, d.res) : [];
    const one = `{ ${['id'].concat(flds.slice(0, 3)).join(', ')}${flds.length > 3 ? ', …' : ''} }`;
    const esc = SDT.esc;
    const tag = (k, cls, html) => out.push({ k, cls, html });
    if (!d.res) tag('line', 'req', `<i>→</i> <code>${esc(rpc ? `${A.styles.rpc.service}.${d.action}…()` : `${d.verb} /…`)}</code> <em>pick a resource</em>`);
    else if (rpc) tag('line', 'req', `<i>→</i> <code>${esc(E.epLine(L, d))}</code>`);
    else {
      const qs = [d.q ? 'q=air+max' : '', list && d.page === 'cursor' ? 'cursor=…' : '', list && d.page === 'offset' ? 'offset=40&limit=20' : ''].filter(Boolean).join('&');
      tag('line', 'req', `<i>→</i> <code>${esc(E.epLine(L, d))}${qs ? `<b class="qs">?${esc(qs)}</b>` : ''}</code>`);
    }
    if (d.auth) tag('auth', 'hdr', rpc ? `<code>authorization: Bearer eyJ…</code> <em>the ${SDT.word('one')} comes from this token</em>` : `<code>Authorization: Bearer eyJ…</code> <em>the ${SDT.word('one')} comes from this token</em>`);
    if (d.idem && write) tag('idem', 'hdr', `<code>${rpc ? 'request_id' : 'Idempotency-Key'}: 7f3c-91ab</code> <em>a retry with the same key does nothing twice</em>`);
    if (write && d.body.length) tag('body', 'hdr', `<code>{ ${esc(d.body.join(', '))} }</code> <em>sent by the app</em>`);
    const codes = d.codes.slice().sort((a, b) => a - b), ok = codes.filter(c => c < 400), bad = codes.filter(c => c >= 400);
    const okc = ok[0];
    let resp = '';
    if (!okc) resp = '<em>no success reply chosen</em>';
    else if (okc === 204) resp = '<em>no body</em>';
    else if (okc >= 300) resp = `<code>Location: ${esc(d.res && E.entFields(L, S, d.res).includes('longUrl') ? 'https://the-long-url…' : '/somewhere-else')}</code> <em>${okc === 301 ? 'the browser goes there, and remembers it for next time' : 'the browser goes there, and asks again next time'}</em>`;
    else if (okc === 202) resp = '<code>{ status: "queued" }</code> <em>the work happens after the reply</em>';
    else if (!d.res) resp = '<code>…</code>';
    else if (write) resp = `<code>${esc(ent)} ${esc(one)}</code>`;
    else if (list) resp = d.page === 'cursor' ? `<code>{ items: [20 × ${esc(ent)}], next_cursor }</code>` : d.page === 'offset' ? `<code>{ items: [20 × ${esc(ent)}], total }</code>` : `<code>[ every ${esc(ent)} row ]</code>`;
    else resp = `<code>${esc(ent)} ${esc(one)}</code>`;
    tag('resp', 'res', `<i>←</i> <b class="st">${okc ? esc(E.codeName(okc, rpc)) : '?'}</b> ${resp}`);
    if (d.rate) tag('rate', 'hdr', `<code>${rpc ? 'x-ratelimit-remaining' : 'RateLimit-Remaining'}: 59</code> <em>per caller</em>`);
    if (bad.length || ok.length > 1) tag('codes', 'alt', `<span class="or">or</span> ${ok.slice(1).concat(bad).map(c => `<b class="st ${c >= 400 ? 'err' : ''}">${esc(E.codeName(c, rpc))}</b>`).join(' ')}`);
    return out;
  }
  /* Which shopper needs this endpoint would serve if it were saved now. */
  function serves(ui, d) {
    const L = ui.L, S = ui.S;
    if (!d.res || !d.fid) return { now: [], also: [] };
    const eps = S.api.eps.slice(), idx = editing != null ? editing : eps.length;
    eps[idx] = d;
    const base = E.apiCheck(L, S), trial = E.apiCheck(L, Object.assign({}, S, { api: Object.assign({}, S.api, { eps }) }));
    if (!trial) return { now: [], also: [] };
    const now = trial.ops.filter(o => trial.served[o.id] === idx && (editing != null || !base || base.served[o.id] == null));
    const also = trial.ops.filter(o => trial.served[o.id] === idx && !now.includes(o));
    return { now, also };
  }
  function xcard(ui, d) {
    const rows = exchange(ui, d), sv = serves(ui, d), was = prevX || {};
    const next = {}; rows.forEach(r => { next[r.k] = r.html; });
    const html = rows.map(r => `<div class="xl ${r.cls} ${prevX ? (was[r.k] == null ? 'in' : was[r.k] !== r.html ? 'chg' : '') : ''}">${r.html}</div>`).join('');
    prevX = next;
    const goal = d.goal && ui.L.api.ops.find(o => o.id === d.goal), hit = goal && sv.now.concat(sv.also).some(o => o.id === goal.id);
    const other = goal && !hit ? sv.now.concat(sv.also).filter(o => o.id !== goal.id) : [];
    const who = goal ? (hit ? `<div class="xserve on goal">${SDT.icon('check', 15)} <span><b>Answers the call.</b> The app can ${SDT.esc(goal.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase())}.</span></div>`
        : other.length ? `<div class="xserve">${SDT.icon('person', 15)} <span>This fits a different call: ${other.map(o => SDT.esc(o.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase())).join('; ')}</span></div>`
        : `<div class="xserve off">${SDT.icon('person', 15)} <span>${d.res ? 'Not yet: the app cannot do this with that endpoint' : 'Start with the noun the call is about'}</span></div>`)
      : sv.now.length ? `<div class="xserve on">${SDT.icon('person', 15)} <span>Lets ${SDT.word('many')}: <b>${sv.now.map(o => SDT.esc(o.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase())).join('; ')}</b></span></div>`
      : sv.also.length ? `<div class="xserve">${SDT.icon('person', 15)} <span>Serves: ${sv.also.map(o => SDT.esc(o.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase())).join('; ')}</span></div>`
      : `<div class="xserve off">${SDT.icon('person', 15)} <span>${d.res ? `No ${SDT.word('one')} need calls this shape yet` : 'Pick a resource to see who can use it'}</span></div>`;
    const rpcD = d.style === 'rpc', days = ui.L.api.styles[rpcD ? 'rpc' : 'rest'].epDays, can = !!(d.fid && d.res);
    const act = editing != null ? '' : `<div class="xact ${hit ? 'ready' : ''}"><span>${!d.res ? 'Next: pick the noun below' : hit ? 'Answered. Add it, or refine the parts below first.' : goal ? 'Change the parts below until it answers the call' : 'Add it when it looks right'}</span><button type="button" class="btn small ${hit ? 'primary' : ''}" data-xsave="1" ${can ? '' : 'disabled'}>Add endpoint${SDT.gameOnly(` · ${days}d`)}</button></div>`;
    const gl = goal ? `<div class="xgoal">${SDT.icon('spark', 13)} Call ${goalNo(ui, goal.id)}: let ${SDT.poss('many')} apps <b>${SDT.esc(goal.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase())}</b></div>` : story(ui) && editing == null ? `<div class="xgoal">${SDT.icon('grid', 13)} Building freely · no call</div>` : '';
    return { html: `<div class="xchg" aria-live="polite">${gl}<div class="xhead"><span>${SDT.icon('phone', 13)} A ${SDT.word('one')}'s app calls it</span></div>${html}${who}${act}</div>`, sv };
  }

  function builder(ui) {
    const L = ui.L, A = L.api, d = draft;
    const feats = L.features.filter(f => A.ops.some(o => o.fid === f.id));
    const res = shelfRes(ui);
    const list = d.style === 'rpc' ? ['List', 'Search'].includes(d.action) : !d.byId;
    const write = d.style === 'rpc' ? ['Create', 'Update', 'Delete'].includes(d.action) : isWrite(d.verb);
    const rpc = d.style === 'rpc';
    const fields = d.res ? E.entFields(L, ui.S, d.res) : [];
    const parents = [null].concat(E.ent(L, ui.S, 'user') ? ['me'] : []).concat(res);
    const line = d.res ? E.epLine(L, d) : (d.style === 'rpc' ? `${L.api.styles.rpc.service}.${d.action}…()` : `${d.verb} /…`);
    const xc = xcard(ui, d); lastServes = xc.sv; lastXHtml = xc.html;
    const xHere = !phoneX(ui);
    const Q = (q, plain) => d.goal ? `<b class="bq">${q}</b><span class="bplain">${plain}</span>` : plain;
    const row = (label, inner, help) => `<div class="brow"><span class="bl">${label}</span><div class="bchips">${inner}</div>${help ? `<p class="fine">${help}</p>` : ''}</div>`;
    const goal = d.goal && L.api.ops.find(o => o.id === d.goal);
    /* Each part of the endpoint as one row; Game focus asks them as the questions that
       lead from a goal to an endpoint, in the order Hello Interview reasons. */
    const R = {
      for: row('For', feats.map(f => chip('data-bf', f.id, d.fid === f.id, `${SDT.icon(f.icon, 13)} ${SDT.esc(f.title)}${E.inScope(ui.S, f.id) ? '' : ' <small>(binned)</small>'}`)).join('')),
      verb: rpc ? row(Q('Read it or change it?', 'Action'), E.RPC_ACTIONS.map(a => chip('data-ba', a, d.action === a, a, ACTION_WHY[a])).join(''), SDT.esc(ACTION_WHY[d.action])) : row(Q('Read it or change it?', 'Verb'), VERBS.map(v => chip('data-bv', v, d.verb === v, v, VERB_WHY[v])).join(''), SDT.esc(VERB_WHY[d.verb])),
      under: rpc ? '' : row(Q('Does it belong to something?', 'Under'), parents.map(k => chip('data-bp', k || '', d.parent === k, k ? SDT.esc(parentLabel(L, k)) : 'nothing', k === 'me' ? 'The signed-in shopper, from their token' : '')).join(''), 'Nesting only works if the resource belongs to its parent in your model.'),
      res: row(Q('Which noun is it about?', 'Resource'), res.map(r => chip('data-br', r, d.res === r, rpc ? SDT.esc(A.styles.rpc.names[r] || r) : '/' + SDT.esc(A.resources[r]))).join('') || '<span class="fine">Put entities on the blueprint table first.</span>', 'Your entities are your resources.'),
      /* Plain words: the whole collection, or one item picked by its id, with the path each makes. */
      shape: rpc ? '' : (() => { const base = d.res ? '/' + A.resources[d.res] : '/…', nm = d.res ? E.entDef(L, d.res).name.toLowerCase() : 'item';
        return row(Q('The whole collection, or one item?', 'Shape'),
          chip('data-bid', 0, !d.byId, `The collection <small class="cn">${SDT.esc(base)}</small>`, 'The path names the whole set: read it as a list, or add a new item to it') +
          chip('data-bid', 1, d.byId, `One ${SDT.esc(nm)} by id <small class="cn">${SDT.esc(base)}/{id}</small>`, 'The path names one item: read, change or delete that one'),
          d.byId ? `${SDT.esc(d.verb)} ${SDT.esc(base)}/{id} works on one ${SDT.esc(nm)}, the one whose id (or code) is in the path. Use it to open, change or delete a single item.`
                 : `${SDT.esc(d.verb)} ${SDT.esc(base)} works on the whole collection: GET lists them (a page at a time), POST adds a new one.`); })(),
      addons: row(Q('Who may call it, and how often?', 'Add-ons'), [
        rpc ? '' : chip('data-bt', 'q', d.q, '?q= search', 'Filter by a search query', d.verb !== 'GET' && d.verb !== 'POST'),
        chip('data-bt', 'auth', d.auth, 'sign-in required', `Rejects callers without a valid token; the ${SDT.word('one')} comes from the token`),
        chip('data-bt', 'idem', d.idem, rpc ? 'request_id' : 'Idempotency-Key', 'Repeating the same request does the work only once', !write),
        chip('data-bt', 'rate', d.rate, 'rate limit', 'Caps how often one caller can hit it')
      ].join('')),
      paging: list && (rpc || d.verb === 'GET') ? row(Q('How much comes back at once?', 'Paging'), [[null, 'none: return everything'], ['offset', 'offset'], ['cursor', 'cursor']].map(([k, n]) => chip('data-bpg', k || '', d.page === k, n)).join('')) : '',
      body: write && d.res ? row(Q('What does the app send?', 'Body'), fields.map(f => chip('data-bb', f, d.body.includes(f), f)).join('') || '<span class="fine">This entity has no fields yet.</span>', 'Fields come from your model. The server should decide anything that could be faked.') : '',
      codes: rpc ? row(Q('What can go wrong for the caller?', 'Errors'), CODES.filter(([c]) => c >= 400).map(([c, n]) => chip('data-bc', c, d.codes.includes(c), E.codeName(c, true), `${(CODE_LEARN[c] || [n])[0]}: ${(CODE_LEARN[c] || ['', n])[1]}`)).join('') + codeSheet(true), 'Success is just the reply message. Errors are status names, not numbers.') : row(Q('What can the app get back?', 'Responds'), CODES.map(([c, n]) => chip('data-bc', c, d.codes.includes(c), `${c}<small class="cn">${SDT.esc((CODE_LEARN[c] || [n])[0])}</small>`, `${(CODE_LEARN[c] || [n])[0]}: ${(CODE_LEARN[c] || ['', n])[1]}`)).join('') + codeSheet(false))
    };
    const order = goal ? ['res', 'verb', 'shape', 'under', 'paging', 'body', 'addons', 'codes'] : ['for', 'res', 'shape', 'verb', 'under', 'body', 'paging', 'addons', 'codes'];
    const fr = !goal && story(ui) && editing == null ? (L.features.find(f => f.id === d.fid) || null) : null;
    const freeHead = story(ui) && !goal && editing == null ? `<div class="goalhead free">${SDT.icon('grid', 18)}<div><small>Building freely · no call</small><b>${fr ? `For ${SDT.esc(fr.title)}` : 'Pick what it is for'}</b><span class="fine">Every part below is yours to set. Nothing is locked in.</span></div><span class="gh-acts">${d.wasGoal ? '<button type="button" class="btn small" data-goalback="1">Back to that call</button>' : ''}<button type="button" class="${d.wasGoal ? 'lnk' : 'btn small'}" data-closebuild="1">Close</button></span></div>` : '';
    const head = goal ? `<div class="goalhead slim"><small>New endpoint · ${A.styles[rpc ? 'rpc' : 'rest'].epDays}d<span class="gh-hi"> · questions in Hello Interview order</span></small><span class="gh-acts"><button type="button" class="lnk" data-goalfree="1" title="Drop the call and set every part yourself">Build freely</button><button type="button" class="lnk" data-closebuild="1">Close</button></span></div>` : '';
    return `<section class="panel builder ${goal ? 'goaled' : ''}" id="builder"><h2 class="${goal && story(ui) ? 'hidden' : ''}">${editing != null ? 'Edit endpoint' : goal ? 'Endpoint for this call' : 'New endpoint'} <small>${SDT.gameOnly(`${A.styles[rpc ? 'rpc' : 'rest'].epDays} day each · a little upkeep after launch`)}</small></h2>
      ${head}${freeHead}${xHere ? xc.html : ''}
      ${order.map(k => R[k]).join('')}
      <div class="bact"><button type="button" class="btn primary" data-bsave="1" ${d.fid && d.res ? '' : 'disabled'}>${editing != null ? 'Save changes' : `Add ${rpc ? 'method' : 'endpoint'}${SDT.gameOnly(` (${A.styles[rpc ? 'rpc' : 'rest'].epDays} day)`)}`}</button>${editing != null ? '<button type="button" class="btn" data-bcancel="1">Cancel</button>' : ''}${!d.fid || !d.res ? `<span class="fine">${d.goal ? 'Start with the noun.' : 'Pick what it is for and a resource.'}</span>` : ''}</div>
    </section>`;
  }

  function listPanel(ui, ac) {
    const L = ui.L, S = ui.S, eps = S.api.eps;
    const tested = S.api.tested;
    return `<section class="panel eplist"><h2>Your API <small>${eps.length} endpoint${eps.length === 1 ? '' : 's'}${SDT.gameOnly(` · ${E.endpointDays(L, S)} days`)}</small></h2>
      ${eps.length ? `<ul class="eprows">${eps.map((ep, i) => {
        const f = L.features.find(x => x.id === ep.fid) || {};
        const serves = ac ? ac.ops.filter(o => ac.served[o.id] === i) : [];
        const probs = ac && tested ? ac.issues.filter(x => x.i === i && x.sev !== 'waste') : [];
        return `<li class="${editing === i ? 'editing' : ''}"><div class="epl"><code>${SDT.esc(E.epLine(L, ep))}</code>${ep.auth ? '<span class="pb">sign-in</span>' : ''}${ep.idem ? '<span class="pb">idem</span>' : ''}${ep.rate ? '<span class="pb">rate</span>' : ''}<span class="pb codes">${(ep.codes || []).map(c => E.codeName(c, E.isRpc(ep))).filter((x, i, a) => a.indexOf(x) === i).join(' ')}</span></div>
          ${story(ui) ? trail(ui, ep) : ''}<div class="eps-meta">for ${SDT.esc(f.title || ep.fid)}${tested ? (serves.length ? ` · serves: ${serves.map(o => SDT.esc(o.need.toLowerCase())).join('; ')}` : ' · <b class="unused">nothing needs this</b>') : ''}${probs.length ? ` · <b class="probn">${probs.length} problem${probs.length === 1 ? '' : 's'}</b>` : ''}</div>
          <div class="epbtns"><button type="button" class="btn small" data-edit="${i}">Edit</button><button type="button" class="btn small ghost" data-del="${i}" aria-label="Delete">${SDT.icon('x', 14)}</button></div></li>`;
      }).join('')}</ul>` : '<div class="empty">No endpoints yet. Build one above.</div>'}</section>`;
  }

  function issuesPanel(ui, ac) {
    if (!ui.S.api.tested || !ac) return '';
    const groups = [['break', `Broken: ${SDT.word('many')} get stuck`], ['risk', 'Risky: launch day will find these'], ['style', 'Works, but bends convention'], ['waste', 'Not needed']];
    const any = ac.issues.length;
    return `<section class="panel issues"><h2>What the test found <small>${any ? 'tap one to edit that endpoint' : 'clean'}</small></h2>
      ${!any ? `<div class="solid"><svg viewBox="-30 -46 60 76" width="44" height="56" aria-hidden="true">${SDT.drawCharacter('ceo', 0, 0, 'happy')}</svg><div><b>Clean API.</b> Every need served, nothing risky, nothing extra. Ship it.</div></div>` : ''}
      ${any ? groups.map(([g, t]) => { const xs = ac.issues.filter(x => x.sev === g); return xs.length ? `<div class="ig ${g}"><b>${t}</b><ul>${xs.map(x => `<li ${x.i != null ? `data-edit="${x.i}"` : ''}>${SDT.esc(x.text)}</li>`).join('')}</ul></div>` : ''; }).join('') : ''}</section>`;
  }

  function counter(ui) {
    const L = ui.L;
    return `<section class="panel counter"><h2>Run the ${SDT.poss('many')} journeys <small>they call your API, step by step</small></h2>
      <div class="lanes">${L.journeys.map((j, ji) => `<div class="lane" data-j="${ji}">
        <div class="who"><svg viewBox="-24 -44 48 74" aria-hidden="true">${SDT.drawCharacter(j.who, 0, 0, 'idle')}</svg><span><b>${SDT.esc(j.name)}</b> ${SDT.esc(j.goal)}</span></div>
        <div class="track">${j.steps.map((st, si) => { const f = L.features.find(x => x.id === st.split('|')[0]); return `<span class="station" data-s="${si}">${SDT.icon(f.icon, 16)}</span>`; }).join('')}<span class="walker">${SDT.icon('person', 18)}</span></div>
        <div class="verdict"></div><ol class="calls"></ol></div>`).join('')}</div>
      <button type="button" class="btn primary" data-run="1">Run the journeys <span class="cost">${SDT.checkCost(L, 0, true)}</span></button>
      <p class="fine">The team tries your API the way ${SDT.word('many')} will. Each run costs a little. Skip it if you are sure.</p></section>`;
  }

  /* ---------- test data for runs ----------
     A run sends a real-looking request and shows a real-looking reply, built from
     your model's fields, so you can see the endpoint actually doing its job. */
  const SAMPLE = {
    email: 'ava@example.com', name: 'Ava Reyes', passwordHash: '$2b$12$…', shortCode: 'x7Gq2', longUrl: 'https://shop.example.com/spring-sale?utm=ig',
    title: 'Air Dunk Low "Midnight"', price: 189, priceCents: 18900, size: '10', sizeUs: 10, qty: 1, quantity: 1, status: 'paid', state: 'paid', total: 189,
    stock: 4, stockCount: 4, available: 4, version: 7, sku: 'DNK-LOW-MID-10', amount: 189, currency: 'USD', carrier: 'UPS', tracking: '1Z999AA10123456784',
    referrer: 'instagram.com', country: 'US', userAgent: 'Safari/17', idempotencyKey: '7f3c…e21', providerRef: 'pi_3Nf…', cardNumber: '•••• 4242',
    expiresAt: '2026-12-01T00:00:00Z', createdAt: '2026-11-27T14:02:11Z', updatedAt: '2026-11-27T14:02:11Z', at: '2026-11-27T14:02:11Z', placedAt: '2026-11-27T14:02:11Z',
    dropAt: '2026-11-28T15:00:00Z', shippingAddress: '12 Main St, Austin TX', address: '12 Main St, Austin TX', query: 'dunk 9', q: 'dunk 9', note: 'gift wrap please', description: 'Black suede, white sole', phone: '+1 512 555 0142', userId: 'user_8f2k', startsAt: '2026-11-28T15:00:00Z', clickCount: 18204, brand: 'Kicks & Co.', color: 'black', image: 'https://cdn.example.com/dunk.jpg'
  };
  /* A level can give its own sample values (L.sample), so a forecast is not named after a sneaker. */
  const sval = f => { const ls = (SDT.ui && SDT.ui.L && SDT.ui.L.sample) || {}; return ls[f] !== undefined ? ls[f] : sval0(f); };
  const sval0 = f => SAMPLE[f] !== undefined ? SAMPLE[f] : /At$/.test(f) ? '2026-11-27T14:02:11Z' : /Id$/.test(f) ? f.replace(/Id$/, '').slice(0, 3) + '_8f2k' : /(count|Count|qty|num)/.test(f) ? 3 : /(price|amount|total|Cents)/i.test(f) ? 189 : /(url|Url)$/.test(f) ? 'https://example.com/' + f.toLowerCase() : f.replace(/([A-Z])/g, ' $1').toLowerCase() + ' …';
  const idOf = res => res === 'link' ? 'x7Gq2' : (res || 'item') + '_8f2k';
  function sampleObj(ui, res, only) {
    const o = { id: idOf(res) };
    (only || E.entFields(ui.L, ui.S, res).filter(f => f !== 'passwordHash' && f !== 'cardNumber').slice(0, 5)).forEach(f => { o[f] = sval(f); });
    return o;
  }
  const js = (o, cut) => { let t = JSON.stringify(o, null, 2); const lines = t.split('\n'); return lines.length > (cut || 9) ? lines.slice(0, (cut || 9) - 1).join('\n') + '\n  …' : t; };
  /* One call of a run, as the app would see it. */
  function wireOf(ui, c) {
    const L = ui.L, ep = c.i != null ? ui.S.api.eps[c.i] : null;
    const so = (res, only) => ep && ep.out ? Object.fromEntries(ep.out.map(f => [f, f === 'id' ? idOf(res) : sval(f)])) : sampleObj(ui, res, only);
    if (!ep) return { req: `${'???'}  ${c.need ? '// ' + c.need : ''}`, head: '404 Not found', body: '{ "error": "no endpoint answers this" }' };
    const rpc = E.isRpc(ep), n = E.normEp(ep), res = ep.res, line = E.epLine(L, ep).replace('{id}', idOf(res)).replace('{userId}', 'user_8f2k');
    const hdr = [ep.auth ? 'Authorization: Bearer eyJ…' : '', ep.idem ? 'Idempotency-Key: 7f3c…e21' : ''].filter(Boolean).join('\n');
    const body = (ep.body || []).length ? js(Object.fromEntries(ep.body.map(f => [f, sval(f)]))) : '';
    const req = (rpc ? `${line}(${body ? body : `{ "id": "${idOf(res)}" }`})` : line) + (hdr ? '\n' + hdr : '') + (!rpc && body ? '\n' + body : '');
    const code = typeof c.code === 'number' ? c.code : null, name = code ? `${code} ${((CODE_LEARN[code] || [])[0] || '')}` : String(c.code);
    if (c.bad) return { req, head: c.code === 'fails' ? '✗ fails' : name, body: '{ "error": "' + String(c.why || 'cannot do this').replace(/^[^:]*\([^)]*\): /, '').slice(0, 90).replace(/"/g, "'") + '" }' };
    if (code >= 300 && code < 400) return { req, head: name, body: `Location: ${sval('longUrl')}\n// the browser goes there${code === 301 ? ' and remembers it' : ''}` };
    if (code === 204) return { req, head: name, body: '// no body' };
    if (code === 202) return { req, head: name, body: js({ status: 'queued', id: idOf(res) }) };
    if (ep.out && !ep.out.length && !rpc) return { req, head: name, body: '{}' };
    if (rpc) return { req, head: 'OK', body: js(n.byId || !E.normEp(ep).verb || n.verb !== 'GET' ? sampleObj(ui, res) : { items: [sampleObj(ui, res, ['id'])], next_page_token: 'c_2' }) };
    if (n.verb === 'GET' && !n.byId) return { req, head: name, body: js(Object.assign({ items: [so(res), ep.out && !ep.out.length ? {} : { '…': '…' }] }, ep.page === 'cursor' ? { nextCursor: 'c_2' } : ep.page === 'offset' ? { page: 1 } : {}), 12) };
    if (n.verb === 'DELETE') return { req, head: name, body: '// gone' };
    return { req, head: name, body: js(so(res)) + (code === 201 ? `\nLocation: /${L.api.resources[res]}/${idOf(res)}` : '') };
  }

  /* Game focus: one workbench card per functional requirement. Inside it, every call
     the requirement needs, the endpoint that answers it (or a button to build one, right
     there), and a paid run that walks the requirement through your API call by call,
     like the data stories in Core entities. Free: whether each call has an endpoint.
     Paid: whether the calls really work, and what launch day will find on them.
     Must-ship requirements gate leaving the API; a clean verified one proves itself. */
  const justRanR = new Set();
  const rLab = { verified: ['check', 'Works'], risky: ['bolt', 'Works, with risks'], breaks: ['x', 'Breaks'], stale: ['refresh', 'API changed: run again'], unrun: ['lock', 'Not run yet'] };
  const reqs = ui => E.buildable(ui.L, ui.S).filter(fid => ui.L.api.ops.some(o => o.fid === fid));
  function rState(ui, fid) {
    const tr = (ui.S.api.rtrace || {})[fid];
    if (!tr) return 'unrun';
    if (tr.snap !== E.apiSnapFor(ui.L, ui.S, fid)) return 'stale';
    return tr.ok ? (tr.clean ? 'verified' : 'risky') : 'breaks';
  }
  const rShips = st => st === 'verified' || st === 'risky';
  const trim = x => String(x).replace(/^[^:]*\([^)]*\): /, ''), cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const verbOf = need => need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase();
  function rTrace(ui, fid) {
    const r = E.journeyRun(ui.L, ui.S, { steps: [fid] });
    ui.S.api.rtrace = Object.assign({}, ui.S.api.rtrace, { [fid]: { snap: E.apiSnapFor(ui.L, ui.S, fid), ok: r.ok, clean: !!r.clean, steps: r.steps } });
    if (r.ok) ui.S.api.verified = Object.assign({}, ui.S.api.verified, { [fid]: E.apiSnapFor(ui.L, ui.S, fid) });
    justRanR.add(fid);
    return r;
  }
  const rLine = (f, r) => r.ok ? (r.clean ? (f.apiWin || `My app can ${f.fr} now.`) : (f.apiMeh || `It works. Something about it feels shaky, though.`)) : (f.apiLose || `My app still can't ${f.fr}.`);
  /* The endpoint row inside a call: the line, its chips and codes, and how you got there. */
  function epRow(ui, ac, i, op, ran) {
    const L = ui.L, ep = ui.S.api.eps[i], rpc = E.isRpc(ep), also = ac ? ac.ops.filter(o => ac.served[o.id] === i && o.id !== op.id) : [];
    return `<div class="rc-ep"><div class="epl ${ran ? 'ran' : ''}"><code>${SDT.esc(E.epLine(L, ep))}</code>${ep.auth ? '<span class="pb">sign-in</span>' : ''}${ep.idem ? '<span class="pb">idem</span>' : ''}${ep.rate ? '<span class="pb">rate</span>' : ''}${ep.page ? `<span class="pb">${ep.page} pages</span>` : ''}<span class="pb codes">${(ep.codes || []).map(c => `<b title="${SDT.esc((CODE_LEARN[c] || [''])[0])}">${SDT.esc(E.codeName(c, rpc))}</b>`).join(' ')}</span></div>
      ${trail(ui, ep)}${also.length ? `<div class="fine">Also answers: ${also.map(o => SDT.esc(verbOf(o.need))).join('; ')}</div>` : ''}
      <div class="epbtns"><button type="button" class="btn small" data-edit="${i}">Edit</button><button type="button" class="btn small ghost" data-del="${i}" aria-label="Delete endpoint">${SDT.icon('x', 13)} Delete</button></div></div>`;
  }
  /* Endpoints built for a call stay with that call even when they do not answer it
     yet, so a wrong first try is fixed in place instead of drifting to "Other". */
  const tiedTo = (ui, ac, opId) => { const used = new Set(ac ? Object.values(ac.served).filter(x => x != null) : []); return ui.S.api.eps.map((ep, i) => i).filter(i => ui.S.api.eps[i].goal === opId && !used.has(i)); };
  function tiedRow(ui, i, ran) {
    const L = ui.L, ep = ui.S.api.eps[i];
    return `<div class="rc-ep tied"><div class="epl"><code>${SDT.esc(E.epLine(L, ep))}</code><span class="pb codes">${(ep.codes || []).map(c => SDT.esc(E.codeName(c, E.isRpc(ep)))).join(' ')}</span><span class="pb notyet">${SDT.icon('x', 11)} does not answer this call yet</span></div>
      <div class="fine">${ran ? 'The run above shows where it falls short.' : 'Edit it until the ✓ appears, or run the requirement to see why it falls short.'}</div>
      <div class="epbtns"><button type="button" class="btn small primary" data-edit="${i}">Edit</button><button type="button" class="btn small ghost" data-del="${i}">${SDT.icon('x', 13)} Delete</button></div></div>`;
  }
  function reqCard(ui, fid, ac, bld) {
    const L = ui.L, S = ui.S, f = L.features.find(x => x.id === fid) || {}, ops = L.api.ops.filter(o => o.fid === fid);
    const st = rState(ui, fid), tr = (S.api.rtrace || {})[fid], old = st === 'stale', play = tr && justRanR.has(fid) && !old, must = !!(S.api.must || {})[fid];
    const res = {}; if (tr && !old) tr.steps.forEach(stp => stp.calls.forEach(c => { const op = ops.find(o => o.need === c.need); if (op) res[op.id] = c; }));
    const met = ops.filter(o => ac && ac.served[o.id] != null).length;
    let placed = false;
    const calls = ops.map((op, k) => {
      const i = ac ? ac.served[op.id] : null, c = res[op.id], ran = tr && !old;
      const state = ran ? (c ? (c.bad ? 'bad' : c.risk ? 'warnc' : 'good') : 'unreached') : (i != null ? 'met' : 'open');
      const tied = i == null ? tiedTo(ui, ac, op.id) : [];
      const here = bld && !placed && ((draft.goal === op.id && editing == null) || (editing != null && (i === editing || tied.includes(editing))));
      if (here) placed = true;
      return `<li class="rcall ${state}" style="--i:${k}" data-need="${op.id}">
        <div class="rc-need"><span class="tk">${ran ? (c ? (c.bad ? '✗' : c.risk ? '!' : '✓') : '·') : (i != null ? SDT.icon('check', 12) : k + 1)}</span><b>${SDT.esc(cap(verbOf(op.need)))}</b><span class="gc-tags">${op.read ? '<i>reads</i>' : '<i>changes data</i>'}${op.peak >= 0.5 ? `<i>${SDT.word('Peak')}</i>` : ''}</span></div>
        ${ran && c ? (() => { const w = wireOf(ui, c); return `<div class="rc-wire">
          <div class="w-lane"><span class="w-app" title="The app">${SDT.icon('phone', 16)}</span><span class="w-path"><i class="pkt out"></i><i class="pkt back"></i></span><span class="w-ep"><code>${SDT.esc(c.line)}</code></span></div>
          <div class="w-io"><div class="w-req"><small>Request</small><pre>${SDT.esc(w.req)}</pre></div><div class="w-res"><small>Response</small><b class="jcode">${SDT.esc(w.head)}</b><pre>${SDT.esc(w.body)}</pre></div></div>
          ${c.bad && c.why ? `<em>${SDT.esc(cap(trim(c.why)))}</em>` : ''}${(c.risks || []).map(x => `<em>${SDT.esc(cap(trim(x)))}</em>`).join('')}</div>`; })() : ''}
        ${i != null ? (here ? '' : epRow(ui, ac, i, op, ran && c)) : tied.length ? tied.filter(t => !(here && t === editing)).map(t => tiedRow(ui, t, ran && c)).join('') : (here ? '' : `<button type="button" class="btn small ${k === ops.findIndex(o => !ac || ac.served[o.id] == null) ? 'primary' : ''} rc-add" data-needfor="${fid}" data-need="${op.id}">＋ Build an endpoint for this <span class="cost">+${L.api.styles[E.apiStyle(S) === 'rpc' ? 'rpc' : 'rest'].epDays}d</span></button>`)}
        ${here ? builder(ui) : ''}</li>`;
    }).join('');
    const o = (L.validate || {}).one || {};
    const fix = tr && !tr.ok && !old ? (tr.steps[tr.steps.length - 1] || {}).fix : '';
    return `<section class="panel rcard r-${st} ${play ? 'play' : ''}" id="rq-${fid}" data-rid="${fid}">
      <div class="rc-head">${SDT.icon(f.icon || 'spark', 20)}<div><small>Functional requirement · ${met} of ${ops.length} call${ops.length === 1 ? '' : 's'} answered</small><b>${SDT.esc(f.title)}</b><span class="rc-fr">Users should be able to ${SDT.esc(f.fr)}</span></div><span class="ss-st">${SDT.icon(rLab[st][0], 12)} ${rLab[st][1]}</span></div>
      <ol class="rc-calls">${calls}</ol>
      ${tr && !old ? `<div class="sline ${play ? 'late' : ''}" style="--i:${ops.length}"><svg viewBox="-24 -44 48 74" width="30" height="40" aria-hidden="true">${SDT.drawCharacter(f.by || 'customer', 0, 0, tr.ok ? (tr.clean ? 'happy' : 'idle') : 'sweat')}</svg><span class="bub">${SDT.esc(rLine(f, tr))}</span></div>` : ''}
      ${fix ? `<details class="hint"><summary>Stuck? A hint</summary>${SDT.esc(fix)}</details>` : ''}${old ? '<div class="fine">You changed the API since the last run.</div>' : ''}
      <div class="srow-act">
        <button type="button" class="btn small runone" data-rrun="${fid}">▶ <span class="lbl">${tr ? 'Run it again' : 'Run this requirement'}</span><span class="lbs">Run</span> <span class="cost">${SDT.checkCost(L, 1)}</span></button></div></section>`;
  }
  function workbench(ui, ac) {
    const L = ui.L, S = ui.S, fids = reqs(ui), eps = S.api.eps, v = L.validate || {};
    const usedIdx = new Set(ac ? Object.values(ac.served).filter(x => x != null) : []);
    const inCalls = new Set(fids.flatMap(f => L.api.ops.filter(o => o.fid === f).map(o => o.id)));
    const others = eps.map((ep, i) => i).filter(i => !usedIdx.has(i) && !(eps[i].goal && inCalls.has(eps[i].goal)));
    const freeHere = building && editing == null && !draft.goal, editOther = editing != null && !usedIdx.has(editing);
    const must = S.api.must || {}, mine = fids.filter(f => must[f]), todo = mine.filter(f => !rShips(rState(ui, f))), pr = E.apiProof(L, S);
    const nOps = fids.reduce((t, f) => t + L.api.ops.filter(o => o.fid === f).length, 0), nMet = ac ? fids.reduce((t, f) => t + L.api.ops.filter(o => o.fid === f && ac.served[o.id] != null).length, 0) : 0;
    /* Every endpoint in one list: what it answers, how its last run went, Edit, and Run
       (which runs the requirements it answers). Tap a row to jump to its card. */
    const epState = i => {
      let ops = ac ? ac.ops.filter(o => ac.served[o.id] === i) : [];
      const tiedOp = !ops.length && eps[i].goal ? L.api.ops.find(o => o.id === eps[i].goal && inCalls.has(o.id)) : null;
      if (tiedOp) ops = [tiedOp];
      const fs = [...new Set(ops.map(o => o.fid))];
      if (!fs.length) return { st: 'none', fs };
      if (tiedOp) return { st: 'breaks', fs, tied: true };
      const sts = fs.map(f => rState(ui, f));
      if (sts.some(x => x === 'unrun' || x === 'stale')) return { st: sts.includes('stale') ? 'stale' : 'unrun', fs };
      const calls = fs.flatMap(f => (S.api.rtrace[f].steps || []).flatMap(x => x.calls)).filter(c => c.i === i || ops.some(o => o.need === c.need));
      if (tiedOp) return { st: 'breaks', fs, tied: true };
      return { st: calls.some(c => c.bad) ? 'breaks' : calls.some(c => c.risk) ? 'risky' : 'verified', fs };
    };
    const lab = { verified: ['check', 'works'], risky: ['bolt', 'risks'], breaks: ['x', 'breaks'], stale: ['refresh', 'changed: run again'], unrun: ['lock', 'not run'], none: ['grid', 'answers no call'] };
    const list = eps.length ? `<ul class="eplist2">${eps.map((ep, i) => { const x = epState(i); return `<li class="e-${x.st}"><button type="button" class="eprow2" data-gorq="${x.fs[0] || ''}" data-goi="${i}"><code>${SDT.esc(E.epLine(L, ep))}</code><span class="pb codes">${(ep.codes || []).map(c => SDT.esc(E.codeName(c, E.isRpc(ep)))).join(' ')}</span><span class="ess">${SDT.icon(lab[x.st][0], 11)} ${x.tied && x.st === 'breaks' ? 'not answering yet' : lab[x.st][1]}</span><small>${x.fs.length ? x.fs.map(f => SDT.esc((L.features.find(y => y.id === f) || {}).title || f)).join(' · ') : 'no requirement'}</small></button><span class="epbtns"><button type="button" class="btn small" data-edit="${i}">Edit</button><button type="button" class="btn small ghost" data-del="${i}" aria-label="Delete endpoint">${SDT.icon('x', 13)} Delete</button>${x.fs.length ? `<button type="button" class="btn small runone" data-eprun="${i}">▶ Run <span class="cost">${SDT.checkCost(L, x.fs.length)}</span></button>` : ''}</span></li>`; }).join('')}</ul>` : '';
    const top = `<section class="panel apisum" id="goalboard"><h2>${SDT.icon('phone', 18)} Your API <small>${eps.length} endpoint${eps.length === 1 ? '' : 's'}${SDT.gameOnly(` · ${E.endpointDays(L, S)} days`)} · ${nMet} of ${nOps} calls answered${pr.saved ? ` · proven −${pr.saved}d` : ''}</small></h2>
      <p class="gb-how">Each functional requirement needs one or more calls from the app. Each call is answered by one endpoint, and one endpoint can answer calls for more than one requirement. Build in any order; anything you build is allowed, even if it is more than a call needs. Free: the ✓ says a call has an endpoint. A run (paid) says whether the calls really work and what launch day will find. Edit any endpoint any time; its requirements then need a fresh run.</p>${undoDel ? `<div class="undodel">${SDT.icon('x', 13)} Deleted <code>${SDT.esc(E.epLine(L, undoDel.ep))}</code> <button type="button" class="btn small" data-undodel="1">Undo</button></div>` : ''}${list}</section>`;
    const other = `<section class="panel rcard others" id="otherEps"><div class="rc-head">${SDT.icon('grid', 20)}<div><small>Not tied to a requirement</small><b>Other endpoints</b></div></div>
      ${others.length ? `<ul class="eprows">${others.map(i => `<li class="${editing === i ? 'editing' : ''}">${editing === i ? builder(ui) : epRow(ui, ac, i, {})}<div class="fine">No call needs this one yet${S.api.tested ? ': it still costs build time and upkeep' : ''}.</div></li>`).join('')}</ul>` : '<p class="fine">Endpoints that answer no call land here.</p>'}
      ${freeHere ? builder(ui) : `<button type="button" class="btn small ghost" data-freebuild="1">Build an endpoint for no call</button>`}</section>`;
    const review = `<section class="panel review"><div class="sbtns">
        <button type="button" class="btn" data-run="1">Run every requirement and review the whole API <span class="cost">${SDT.checkCost(L, 0, true)}</span></button></div>
      <p class="fine">The full review also lists what no single run shows: endpoints nothing needs, and calls that work but bend convention.</p></section>`;
    return top + fids.map(f => reqCard(ui, f, ac, building || editing != null)).join('') + (fids.length ? '' : '<section class="panel"><div class="empty">No functional requirement above the line needs an API.</div></section>') + other + review;
  }
  const STEP = 1100;
  function playR(root, ui, fids) {
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let longest = 0;
    fids.forEach(f => {
      const tr = ui.S.api.rtrace[f], calls = tr.steps.flatMap(s => s.calls), fail = calls.findIndex(c => c.bad), n = fail >= 0 ? fail + 1 : calls.length;
      longest = Math.max(longest, n);
      if (fids.length === 1) for (let i = 0; i < n; i++) { setTimeout(() => SDT.sound.play('click'), quick ? 0 : STEP * i + 150); setTimeout(() => SDT.sound.play(fail === i ? 'error' : calls[i].risk ? 'pop' : 'coin'), quick ? 0 : STEP * i + 750); }
    });
    return new Promise(res => setTimeout(() => { fids.forEach(f => justRanR.delete(f)); root.querySelectorAll('.rcard.play').forEach(c => c.classList.remove('play')); res(); }, quick ? 0 : STEP * longest + 500));
  }

  SDT.apiDraft = () => draft;
  SDT.apiWire = (ui, c) => wireOf(ui, c);
  /* Goals: the shopper needs of the features being built, in roadmap order. */
  const goals = ui => ui.L.api.ops.filter(o => E.buildable(ui.L, ui.S).includes(o.fid));
  const goalNo = (ui, id) => { const g = goals(ui); return `${g.findIndex(o => o.id === id) + 1} of ${g.length}`; };
  const openGoals = (ui, ac) => goals(ui).filter(o => !ac || ac.served[o.id] == null);
  /* The body fills itself in: a write takes the fields this call needs (or, building freely,
     every field a client sets: never ids, timestamps, counters, secrets or the level's risky
     fields). The player can still tick anything, risky ones included; then it stays theirs. */
  const SERVER_F = f => f === 'id' || /^(createdAt|updatedAt|version)$/.test(f) || /Count$/.test(f) || ['passwordHash', 'cardNumber'].includes(f);
  function autoBody(ui, d) {
    if (d.bodySet) return;
    const L = ui.L, write = d.style === 'rpc' ? ['Create', 'Update'].includes(d.action) : ['POST', 'PUT', 'PATCH'].includes(d.verb);
    if (!write || !d.res) { d.body = []; return; }
    const fs = E.entFields(L, ui.S, d.res), traps = (L.api && L.api.traps) || {};
    const op = L.api.ops.find(o => o.id === d.goal) || L.api.ops.find(o => o.fid === d.fid && !o.read && o.body && o.match.some(m => m.res === d.res && (m.byId == null || !!m.byId === !!d.byId)));
    d.body = op && op.body ? op.body.filter(f => fs.includes(f)) : fs.filter(f => !SERVER_F(f) && !traps[f]);
  }
  const goalDraft = (ui, op) => Object.assign(blank(op.fid, E.apiStyle(ui.S)), { goal: op.id });
  /* How we got here: the reasoning from a goal to the endpoint, for learning. */
  function trail(ui, ep) {
    const L = ui.L, rpc = E.isRpc(ep), n = E.normEp(ep), op = ep.goal && L.api.ops.find(o => o.id === ep.goal);
    const bits = [];
    if (op) bits.push(`<span>${SDT.esc(op.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').replace(/^./, c => c.toUpperCase()))}</span>`);
    bits.push(`<span>noun: <b>${SDT.esc(E.entDef(L, ep.res).name)}</b></span>`);
    bits.push(`<span>${n.verb === 'GET' ? 'reads' : 'changes'} it</span>`);
    bits.push(`<span>${n.byId ? 'one by id' : 'the collection'}</span>`);
    if (!rpc && ep.parent) bits.push(`<span>under ${SDT.esc(parentLabel(L, ep.parent))}</span>`);
    const adds = [ep.auth ? 'signed in' : '', ep.idem ? 'safe to retry' : '', ep.rate ? 'rate limited' : '', ep.page ? ep.page + ' pages' : ''].filter(Boolean);
    if (adds.length) bits.push(`<span>${adds.join(', ')}</span>`);
    return `<div class="trail" title="How this endpoint was reasoned"><small>How you got here:</small> ${bits.join('<i>›</i>')}</div>`;
  }
  /* Phones: the live card joins the pinned room, which slims down, so the endpoint
     and the chips that change it are on screen together. */
  const phoneX = ui => !!(SDT.layout && SDT.layout.phone() && story(ui) && picked(ui.S) && (building || editing != null));
  function dockCard(ui) {
    const sc = document.querySelector('#scene.phone');
    if (!sc) return;
    const old = sc.querySelector('.xchg'); if (old) old.remove();
    if (phoneX(ui) && lastXHtml) sc.insertAdjacentHTML('beforeend', lastXHtml);
    /* Phones, while building: the live card is the only thing pinned under a slim HUD.
       The room, its speech and the HUD's extras step aside until the builder closes. */
    document.body.classList.toggle('xbuild', !!(phoneX(ui) && lastXHtml));
    pin();
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-xsave]'); if (!x) return;
    const sv = document.querySelector('#builder [data-bsave]'); if (sv && !sv.disabled) sv.click();
  });
  function pin() {
    const h = document.getElementById('hud'), sc = document.querySelector('#scene.phone');
    const pm = document.querySelector('.pitch-mini.on'), pmH = pm && getComputedStyle(pm).position === 'fixed' ? Math.max(0, pm.getBoundingClientRect().bottom - (h ? h.offsetHeight : 0)) + 4 : 0;
    document.body.style.setProperty('--xpin', ((h ? h.offsetHeight : 0) + (sc ? sc.offsetHeight + 10 : pmH) + 6) + 'px');
  }
  function draw(root, ui) {
    pin();
    const ac = E.apiCheck(ui.L, ui.S);
    if (!draft || (draft.style === 'rpc') !== (E.apiStyle(ui.S) === 'rpc')) {
      const og = story(ui) && picked(ui.S) ? openGoals(ui, ac) : [];
      draft = og[0] ? goalDraft(ui, og[0]) : blank(E.buildable(ui.L, ui.S)[0], E.apiStyle(ui.S));
    }
    const inApp = story(ui) && SDT.apiWB && SDT.apiWB.on(ui);
    if (story(ui) && !picked(ui.S) && !inApp) { root.innerHTML = stylePanel(ui); prevServed = null; return; }
    root.innerHTML = story(ui)
      ? (inApp ? `${SDT.apiWB.html(ui, ac, { rState, reqs })}` : `${restyle ? stylePanel(ui) : styleBar(ui)}${workbench(ui, ac)}${issuesPanel(ui, ac)}`)
      : `${stylePanel(ui)}${needsPanel(ui, ac)}<div class="two apiw">${builder(ui)}${listPanel(ui, ac)}</div>${issuesPanel(ui, ac)}${counter(ui)}`;
    /* Joy: a need lighting up pops; a requirement fully served gets a cheer. */
    const now = new Set(ac ? ac.ops.filter(o => ac.served[o.id] != null).map(o => o.id) : []);
    if (prevServed) {
      const fresh = [...now].filter(id => !prevServed.has(id));
      fresh.forEach(id => { const el = root.querySelector(`[data-need="${id}"]`); if (el) el.classList.add('pop'); });
      if (fresh.length) setTimeout(() => SDT.sound.play('coin'), 150);
      const done = [...new Set(fresh.map(id => ac.ops.find(o => o.id === id).fid))].filter(fid => ac.features[fid] && ac.features[fid].ok);
      if (done.length) { const f = ui.L.features.find(x => x.id === done[0]); setTimeout(() => ui.say(`${f.title} is open for business!`, 'happy'), 200); }
    }
    prevServed = now;
    if (SDT.layout && SDT.layout.docked() && SDT.scenes) SDT.scenes.render(ui);
    dockCard(ui); requestAnimationFrame(() => dockCard(ui));
    /* The entities flow in every time you arrive from Core entities (Dec 4), and on a first visit. */
    if (story(ui) && picked(ui.S) && SDT.apiWB && SDT.apiWB.on(ui) && SDT.carry && E.ents(ui.L, ui.S).length && !SDT.isPrep()) {
      const fresh = SDT.carry.snap && Object.keys(SDT.carry.snap.ents).length && Date.now() - SDT.carry.snap.at < 600000;
      if (fresh || SDT.carry.due(ui.S, 'api')) { SDT.carry.mark(ui.S, 'api'); SDT.carry.used = SDT.carry.snap; setTimeout(() => { SDT.apiWB.carryIn(root, ui, () => draw(root, ui)); SDT.carry.snap = null; }, 400); SDT.carry.snap = fresh ? SDT.carry.snap : null; }
    }
  }

  /* One journey: each step's needs, in order, against the endpoints. */
  function journey(ui, j, ac) {
    const L = ui.L, S = ui.S, steps = [];
    for (const st of j.steps) {
      const fid = st.split('|').find(id => E.inScope(S, id));
      if (!fid) { const f = L.features.find(x => x.id === st.split('|')[0]); steps.push({ ok: false, why: `${f.title.toLowerCase()} isn't above the line`, calls: [] }); return { steps, ok: false }; }
      const calls = [];
      let ok = true, warn = null;
      for (const op of L.api.ops.filter(o => o.fid === fid)) {
        const i = ac.served[op.id];
        if (i == null) { calls.push({ line: '???', code: 404, text: op.need }); ok = false; steps.push({ ok: false, why: `nothing lets them ${op.need.charAt(0).toLowerCase() + op.need.slice(1)}`, calls }); return { steps, ok: false }; }
        const ep = S.api.eps[i], risk = ac.issues.find(x => x.op === op.id && x.sev === 'risk');
        calls.push({ line: E.epLine(L, ep), code: E.isRpc(ep) ? 'OK' : (ep.codes || [200])[0], text: op.need });
        if (risk && !warn) warn = risk.text;
      }
      steps.push({ ok, warn, calls });
    }
    return { steps, ok: true, warn: steps.map(s => s.warn).find(Boolean) };
  }

  function run(root, ui) {
    if (running) return;
    running = true;
    ui.S.api.tested = true; ui.S.api.runs = (ui.S.api.runs || 0) + 1; ui.save(); ui.refresh(root.querySelector('[data-run]') && root.querySelector('[data-run]').getBoundingClientRect());
    draw(root, ui);
    const L = ui.L, ac = E.apiCheck(L, ui.S);
    const results = L.journeys.map(j => journey(ui, j, ac));
    ui.S.api.failItems = (ui.S.api.failItems || 0) + results.filter(r => !r.ok).length; ui.save();
    root.querySelectorAll('.lane').forEach((lane, ji) => {
      const r = results[ji], walker = lane.querySelector('.walker'), stations = lane.querySelectorAll('.station'), calls = lane.querySelector('.calls');
      r.steps.forEach((st, si) => setTimeout(() => {
        const s = stations[si]; if (!s) return;
        walker.style.left = `calc(${(si + 0.5) / stations.length * 100}% - 10px)`;
        s.classList.add(st.ok ? (st.warn ? 'warn' : 'ok') : 'no');
        st.calls.forEach(c => { const li = document.createElement('li'); li.className = c.line === '???' ? 'no' : ''; li.innerHTML = `<code>${SDT.esc(c.line)}</code> <span class="code">${c.line === '???' ? 'no endpoint' : c.code}</span>`; calls.appendChild(li); });
        SDT.sound.play(st.ok ? 'coin' : 'error');
      }, ji * 250 + si * 600 + 300));
      setTimeout(() => {
        const v = lane.querySelector('.verdict');
        if (!r.ok) { lane.classList.add('fail'); v.textContent = 'Gave up: ' + r.steps[r.steps.length - 1].why + '.'; }
        else if (r.warn) { lane.classList.add('meh'); v.textContent = 'Made it, but: ' + r.warn; }
        else { lane.classList.add('pass'); v.innerHTML = `Happy customer! <span class="bub">“${SDT.esc(L.journeys[ji].win || 'Easy.')}”</span>`; const w = lane.querySelector('.who svg'); if (w) w.innerHTML = SDT.drawCharacter(L.journeys[ji].who, 0, 0, 'happy'); }
      }, ji * 250 + r.steps.length * 600 + 500);
    });
    const total = Math.max(...results.map((r, ji) => ji * 250 + r.steps.length * 600 + 600));
    setTimeout(() => {
      running = false;
      const pass = results.filter(r => r.ok && !r.warn).length;
      if (pass === results.length) { SDT.sound.play('cheer'); ui.confetti(40); ui.say('Every customer got through. Lovely API.', 'happy'); }
      else if (results.some(r => r.ok)) ui.say(`${pass} of ${results.length} customers were happy. The test lists what went wrong.`);
      else { SDT.sound.play('error'); ui.say('Nobody got through. Customers can\'t use this.', 'sweat'); }
    }, total);
  }

  SDT.define('phase', 'api', {
    title: 'API', short: 'API', hi: 'API or system interface',
    brief(ui) {
      return picked(ui.S) ? { who: 'customer', text: 'Each requirement needs a few calls from my app. Start anywhere.' }
        : { who: 'eng2', text: `${SDT.poss('Many')} apps only ever see this part. Your entities are its resources; choose REST or RPC in Configure.` };
    },
    render(root, ui) {
      undoDel = null; running = false; draft = null; editing = null; prevServed = null; restyle = false; prevX = null; lastServes = null; building = false;
      if (SDT.apiWB) SDT.apiWB.reset();
      draw(root, ui);
      /* The workbench (Game focus, REST) edits endpoints in place: selects, switches and the name field. */
      const wb = () => story(ui) && picked(ui.S) && SDT.apiWB && SDT.apiWB.on(ui), redraw = () => draw(root, ui);
      root.onchange = e => { if (wb()) SDT.apiWB.change(e, ui, root, redraw); };
      root.oninput = e => { if (wb()) SDT.apiWB.input(e, ui); };
      root.ondragstart = e => { if (wb()) SDT.apiWB.dragstart(e); };
      root.ondragover = e => { if (wb()) SDT.apiWB.dragover(e); };
      root.ondrop = e => { if (wb()) SDT.apiWB.drop(e, ui, root, redraw); };
      if (!root._hoodT) { root._hoodT = true; root.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('ap-hood')) try { localStorage.setItem('sdt.apHood', e.target.open ? '1' : '0'); } catch (x) { /* fine */ } }, true); }
      root.onclick = e => {
        const S = ui.S, d = draft, t = e.target;
        const g = sel => t.closest(sel);
        const hit = g('button'), hr = hit ? hit.getBoundingClientRect() : null;
        if (story(ui) && SDT.apiWB && SDT.apiWB.on(ui) && SDT.apiWB.click(e, ui, root, () => draw(root, ui))) return;
        let redraw = true;
        if (g('[data-run]') && story(ui)) {
          /* The full review: every requirement, plus the list of what no single run shows. */
          S.api.tested = true; S.api.runs = (S.api.runs || 0) + 1;
          const fids = reqs(ui), res = fids.map(f => ({ f, r: rTrace(ui, f) }));
          S.api.failItems = (S.api.failItems || 0) + res.filter(x => !x.r.ok).length;
          building = false; editing = null;
          draw(root, ui); ui.refresh(hr); ui.save();
          playR(root, ui, fids).then(() => {
            const pass = res.filter(x => x.r.ok && x.r.clean).length;
            if (pass === res.length) { SDT.sound.play('cheer'); ui.confetti(40); ui.say('Every requirement works through the API. Lovely.', 'happy', 'customer'); }
            else ui.say(`${pass} of ${res.length} requirements work clean. The review lists the rest.`, 'sweat', 'eng2');
          });
          return;
        }
        if (g('[data-run]')) { run(root, ui); return; }
        if (g('[data-rmust]')) { const id = g('[data-rmust]').dataset.rmust; S.api.must = Object.assign({}, S.api.must, { [id]: g('[data-rmust]').checked }); if (!S.api.must[id]) delete S.api.must[id]; SDT.sound.play('click'); ui.save(); draw(root, ui); return; }
        if (g('[data-gorq]') && !g('[data-edit]')) { const f = g('[data-gorq]').dataset.gorq, el = f ? root.querySelector(`#rq-${CSS.escape(f)}`) : root.querySelector('#otherEps'); if (el) { bringUp(el); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 900); } return; }
        if (g('[data-rrun]') || g('[data-rrunmust]') || g('[data-eprun]')) {
          const ac0 = E.apiCheck(ui.L, S), ei = g('[data-eprun]') ? +g('[data-eprun]').dataset.eprun : null;
          const L = ui.L, list = ei != null ? [...new Set(ac0.ops.filter(o => ac0.served[o.id] === ei).map(o => o.fid))] : g('[data-rrun]') ? [g('[data-rrun]').dataset.rrun] : reqs(ui).filter(f => (S.api.must || {})[f] && !rShips(rState(ui, f)));
          if (!list.length) return;
          S.api.oneRuns = (S.api.oneRuns || 0) + list.length;
          const res = list.map(f => ({ f, r: rTrace(ui, f) }));
          S.api.failRuns = (S.api.failRuns || 0) + res.filter(x => !x.r.ok).length;
          building = false; editing = null;
          SDT.sound.play('click'); draw(root, ui); ui.refresh(hr); ui.save();
          const card = root.querySelector(`#rq-${CSS.escape(list[0])}`); if (card && list.length === 1) { const b = card.getBoundingClientRect(); if (b.top < 80 || b.bottom > innerHeight - 80) bringUp(card); }
          playR(root, ui, list).then(() => {
            if (list.length === 1) { const { f, r } = res[0], ft = L.features.find(x => x.id === f) || {}; ui.say(rLine(ft, r), r.ok ? (r.clean ? 'happy' : 'idle') : 'sweat', ft.by || 'customer'); if (r.ok && r.clean) SDT.sound.play('cheer'); }
            else { const bad = res.filter(x => !x.r.ok).length; ui.say(bad ? `${bad} of the ${res.length} must-ship requirements still break.` : `All ${res.length} must-ship requirements work.`, bad ? 'sweat' : 'happy', 'eng2'); if (!bad) { SDT.sound.play('cheer'); ui.confetti(40); } }
          });
          return;
        }
        if (g('[data-restyle]')) { restyle = true; draw(root, ui); bringUp(root.querySelector('#stylepick')); return; }
        if (g('[data-style]')) {
          const k = g('[data-style]').dataset.style, first = story(ui) && !picked(S);
          if (first || restyle) {
            /* Choosing is the move: the desk reacts and the build opens right here. */
            S.api.picked = true; restyle = false;
            if (k !== E.apiStyle(S)) { const stash = S.api.stash || {}; stash[E.apiStyle(S)] = S.api.eps; S.api.eps = stash[k] || []; delete stash[k]; S.api.stash = stash; }
            S.api.style = k; editing = null; prevX = null; SDT.sound.play('pop');
            draft = blank(d && d.fid, k); building = false;
            const line = k === 'rpc' ? 'RPC it is. Quick to build. Hope the CDN does not miss you.' : 'REST it is. The web speaks it fluently.';
            ui.say(line, 'happy', 'eng2');
            if (SDT.layout && SDT.layout.phone()) SDT.layout.beat('small', { lines: [{ who: 'eng2', text: line }, { who: 'customer', text: 'Each requirement needs a few calls from my app. Start anywhere.' }] });
            draw(root, ui); ui.save();
            window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
            return;
          }
          if (k === E.apiStyle(S)) return;
          const stash = S.api.stash || {}; stash[E.apiStyle(S)] = S.api.eps; S.api.eps = stash[k] || []; delete stash[k]; S.api.stash = stash; S.api.style = k;
          editing = null; draft = blank(d && d.fid, k); SDT.sound.play('pop');
          ui.say(k === 'rpc' ? 'RPC it is. Quick to build. Hope the CDN does not miss you.' : 'REST it is. The web speaks it fluently.');
          draw(root, ui); ui.refresh(hr); ui.save(); return;
        }
        else if (g('[data-needfor]')) {
          /* Tap a need: the builder opens for that feature, right where the thumb is. */
          const op = ui.L.api.ops.find(o => o.id === g('[data-needfor]').dataset.need);
          editing = null; building = true; draft = story(ui) && op ? goalDraft(ui, op) : blank(g('[data-needfor]').dataset.needfor, E.apiStyle(S)); prevX = null; SDT.sound.play('click'); draw(root, ui);
          bringUp(root.querySelector('#builder'));
          return;
        }
        else if (g('[data-freebuild]')) { editing = null; building = true; draft = blank(E.buildable(ui.L, S)[0], E.apiStyle(S)); prevX = null; SDT.sound.play('click'); draw(root, ui); bringUp(root.querySelector('#builder')); return; }
        else if (g('[data-closebuild]')) { const fid = d && d.fid; building = false; editing = null; prevX = null; SDT.sound.play('click'); draw(root, ui); bringUp(root.querySelector(`#rq-${CSS.escape(fid || '')}`) || root.querySelector('#goalboard')); return; }
        else if (g('[data-goalfree]')) { d.wasGoal = d.goal; delete d.goal; prevX = null; SDT.sound.play('click'); draw(root, ui); bringUp(root.querySelector('#builder')); return; }
        else if (g('[data-goalback]')) {
          /* Back to goals keeps what was built so far and returns to the goal you left. */
          const og = openGoals(ui, E.apiCheck(ui.L, S)), back = d.wasGoal || (og[0] && og[0].id);
          if (back) { d.goal = back; d.fid = (ui.L.api.ops.find(o => o.id === back) || {}).fid || d.fid; } delete d.wasGoal; prevX = null;
          SDT.sound.play('click'); draw(root, ui); bringUp(root.querySelector('#builder')); return;
        }
        else if (g('[data-ba]')) { { d.action = g('[data-ba]').dataset.ba; if (!['List', 'Search'].includes(d.action)) d.page = null; if (!['Create', 'Update', 'Delete'].includes(d.action)) { d.idem = false; d.body = []; } } autoBody(ui, d); }
        else if (g('[data-bf]')) { d.fid = g('[data-bf]').dataset.bf; autoBody(ui, d); }
        else if (g('[data-bv]')) { { d.verb = g('[data-bv]').dataset.bv; if (d.verb !== 'GET') d.page = null; else { d.idem = false; d.body = []; } } autoBody(ui, d); }
        else if (g('[data-bp]')) d.parent = g('[data-bp]').dataset.bp || null;
        else if (g('[data-br]')) { { d.res = g('[data-br]').dataset.br; d.body = d.body.filter(f => E.entFields(ui.L, ui.S, d.res).includes(f)); } autoBody(ui, d); }
        else if (g('[data-bid]')) { { d.byId = g('[data-bid]').dataset.bid === '1'; if (d.byId) d.page = null; } autoBody(ui, d); }
        else if (g('[data-bt]')) { const k = g('[data-bt]').dataset.bt; d[k] = !d[k]; }
        else if (g('[data-bpg]')) d.page = g('[data-bpg]').dataset.bpg || null;
        else if (g('[data-bb]')) { const f = g('[data-bb]').dataset.bb; d.body = d.body.includes(f) ? d.body.filter(x => x !== f) : d.body.concat([f]); d.bodySet = true; }
        else if (g('[data-bc]')) { const c = +g('[data-bc]').dataset.bc; d.codes = d.codes.includes(c) ? d.codes.filter(x => x !== c) : d.codes.concat([c]).sort(); }
        else if (g('[data-bsave]')) {
          undoDel = null;
          const ep = JSON.parse(JSON.stringify(d)); delete ep.bodySet;
          Object.keys(ep).forEach(k => { if (ep[k] === false || ep[k] === null) delete ep[k]; });
          const at = editing != null ? editing : S.api.eps.length, xr = root.querySelector('.xchg') ? root.querySelector('.xchg').getBoundingClientRect() : null;
          if (editing != null) S.api.eps[editing] = ep; else S.api.eps.push(ep);
          SDT.sound.play('coin');
          ui.say(editing != null ? 'Updated.' : SDT.pick(['Another endpoint on the board.', 'Nice. Will anyone call it?', 'Built.']));
          const ac2 = E.apiCheck(ui.L, S), og = openGoals(ui, ac2), met = d.goal && ac2 && ac2.served[d.goal] != null;
          editing = null; prevX = null;
          draft = blank(d.fid, E.apiStyle(S)); if (story(ui)) building = false;
          if (story(ui)) {
            const n = og.length, line = d.goal ? (met ? (n ? `Goal met. ${n} still open: pick the next one.` : 'Every goal has an endpoint. Test it, or move on.') : `Saved. That goal is still open. ${n} open in all.`) : (n ? `Added. ${n} goal${n === 1 ? '' : 's'} still open.` : 'Added. Every goal has an endpoint.');
            ui.say(line, met ? 'happy' : 'idle', 'customer');
            if (SDT.layout && SDT.layout.phone()) SDT.layout.beat('small', { lines: [{ who: 'customer', text: line }] });
          }
          draw(root, ui); ui.refresh(hr); ui.save();
          if (story(ui)) { const nx = og[0] ? root.querySelector(`[data-need="${og[0].id}"]`) : null, card = nx || root.querySelector(`#rq-${CSS.escape(d.fid || '')}`); if (card) setTimeout(() => bringUp(card.closest('.rcard') || card), 500); }
          else { const li = root.querySelectorAll('.eprows li')[at]; if (li && xr) { li.classList.add('landed'); ui.flip(li, xr); } }
          return;
        }
        else if (g('[data-bcancel]')) { editing = null; draft = blank(d.fid, E.apiStyle(S)); prevX = null; if (story(ui)) building = false; }
        else if (g('[data-edit]')) {
          editing = +g('[data-edit]').dataset.edit; prevX = null; building = true;
          draft = Object.assign(blank(null, E.isRpc(S.api.eps[editing]) ? 'rpc' : 'rest'), JSON.parse(JSON.stringify(S.api.eps[editing])));
          draw(root, ui);
          bringUp(root.querySelector('#builder'));
          return;
        }
        else if (g('[data-del]')) {
          /* Deleting is one tap and free to undo. */
          const i = +g('[data-del]').dataset.del;
          undoDel = { ep: S.api.eps[i], at: i };
          S.api.eps.splice(i, 1); if (editing != null) { editing = null; building = false; draft = blank(d.fid, E.apiStyle(S)); }
          SDT.sound.play('crumple'); draw(root, ui); ui.refresh(hr); ui.save(); return;
        }
        else if (g('[data-undodel]')) {
          if (undoDel) { S.api.eps.splice(Math.min(undoDel.at, S.api.eps.length), 0, undoDel.ep); undoDel = null; SDT.sound.play('pop'); draw(root, ui); ui.refresh(hr); ui.save(); }
          return;
        }
        else redraw = false;
        if (redraw) {
          const before = (lastServes ? lastServes.now : []).map(o => o.id).join();
          draw(root, ui);
          const nowS = lastServes ? lastServes.now : [], after = nowS.map(o => o.id).join();
          if (after && after !== before) {
            /* The moment the shape fits a shopper's need, the shopper notices. */
            SDT.sound.play('pop');
            const o = nowS[0], line = SDT.pick(['Oh, that works for me:', 'My app can use that:', 'Yes, I can do that now:']) + ' ' + o.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase() + '.';
            ui.say(line, 'happy', 'customer');
            const x = root.querySelector('.xserve'); if (x) x.classList.add('pop');
          } else SDT.sound.play('click');
        }
      };
    },
    /* Never blocks: a need with no endpoint simply breaks that feature. */
    present(ui) {
      const L = ui.L, S = ui.S, ac = E.apiCheck(L, S), gs = goals(ui), met = gs.filter(o => ac && ac.served[o.id] != null), open = gs.find(o => !ac || ac.served[o.id] == null);
      const eps = S.api.eps, days = eps.length * L.api.styles[E.isRpc({ style: E.apiStyle(S) }) ? 'rpc' : 'rest'].epDays;
      return {
        kicker: 'API · review', title: 'Here is the public API',
        body: `<div class="pr-facts"><span>${E.apiStyle(S) === 'rpc' ? 'RPC (gRPC)' : 'REST'}</span><span>${eps.length} endpoints</span><span>${met.length} of ${gs.length} goals met</span><span>${days} days to build</span></div><ul class="pr-list">${eps.slice(0, 10).map(ep => `<li><code>${SDT.esc(E.epLine(L, ep))}</code></li>`).join('')}${eps.length > 10 ? `<li>and ${eps.length - 10} more</li>` : ''}</ul>`,
        reactions: [
          { who: 'customer', mood: open ? 'sweat' : 'happy', text: open ? `My app still can't ${open.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '').toLowerCase()}.` : 'My app can do everything I need. Ship it!' },
          { who: 'eng2', mood: days > 6 ? 'sweat' : 'happy', text: eps.length ? `${eps.length} endpoints, about ${days} days of work.` : 'No endpoints? The apps will have nothing to call.', agree: 'Contract agreed. Let us pour some concrete.' }
        ]
      };
    },
    validate() { return null; },
    /* The gate: every must-ship requirement has to work on the API as it is. */
    step(ui) {
      /* No must-ship gate in the API (Dec 2): marking requirements added a chore and no decision. Verifying still pays: it proves the requirement and it builds faster. */
      if (true) return false;
      const L = ui.L, todo = reqs(ui).filter(f => (ui.S.api.must || {})[f]).map(f => ({ f, st: rState(ui, f) })).filter(x => !rShips(x.st));
      if (!todo.length) return false;
      const why = { breaks: 'breaks', stale: 'not run since you changed the API', unrun: 'not run yet' }, name = f => (L.features.find(x => x.id === f) || {}).title || f;
      ui.modal(`<h3>${SDT.icon('lock', 18)} Not ready to ship</h3>
        <p>${todo.length} requirement${todo.length === 1 ? '' : 's'} you marked must work to ship ${todo.length === 1 ? 'does' : 'do'} not work yet:</p><ul>${todo.map(x => `<li><b>${SDT.esc(name(x.f))}</b>: ${why[x.st]}</li>`).join('')}</ul>
        <p class="fine">Fix it here, or go on and live with it. Either is your call.</p>`,
        [{ label: 'Keep working', value: false, primary: true }, { label: `Unmark ${todo.length === 1 ? 'it' : 'them'} and go on`, value: true }]).then(ok => {
        if (!ok) { const b = document.getElementById('rq-' + todo[0].f); if (b) bringUp(b); return; }
        todo.forEach(x => { delete ui.S.api.must[x.f]; }); ui.save(); ui.next();
      });
      return true;
    },
    confirm(ui) {
      if (story(ui)) return null;
      const ac = E.apiCheck(ui.L, ui.S);
      if (!ac) return null;
      const open = ac.ops.filter(o => ac.served[o.id] == null);
      if (open.length) return { title: `${open.length} need${open.length === 1 ? ' has' : 's have'} no endpoint`, text: `Those features will not work: ${open.map(o => o.need.toLowerCase()).join('; ')}. Go ahead anyway?`, yes: 'Go ahead' };
      if (!ui.S.api.tested && !SDT.isPrep()) return { title: 'Build without testing?', text: `Running the journeys (${SDT.money((ui.L.validate || {}).cost || 0)}) shows where shoppers get stuck and what launch day will find. Or trust it.`, yes: 'Trust it' };
      return null;
    },
    reset(S) { const a = S.api || {}; S.api = { eps: [], runs: a.runs || 0, oneRuns: a.oneRuns || 0, failRuns: a.failRuns || 0, failItems: a.failItems || 0 }; }
  });
})();
