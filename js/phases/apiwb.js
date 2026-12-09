/* The API workbench (Game focus, REST). One endpoint open at a time: its name, method
   and a path built from tiles (your entities, which one, topics), then what it takes,
   its rules, what it answers in each situation and what it sends back. Below, every
   requirement lists its checks; tap one to send it and see the request, the reply and
   what ran. The endpoints are the engine's own (S.api.eps), so launch day, the city and
   the report read exactly what was built here. Free: whether each call has an endpoint
   and whether replies carry data. Paid (Run this requirement): status codes, security
   and the risks launch day will find. */
(function () {
  const E = SDT.engine, esc = s => SDT.esc(s == null ? '' : String(s));

  /* What a field holds, in people's words, when the level says (Snip: shortCode is also the alias a brand picks). A fact, never a hint about which call needs it. */
  const fnote = (L, res, f) => { const n = ((L.fieldNotes || {})[res] || {})[f]; return n ? ` <small class="aw-fnote">${SDT.esc(n)}</small>` : ''; };  const W = SDT.apiWB = {};
  let sel = 0, tray = false, openRow = null, playing = null, conRow = null, mode = 'build', expanded = true, sending = null;
  /* The app has two tabs: Screens (one per requirement, where people use it: the checks) and Endpoints (where you build). */
  let tab = 'screens', openReq = null, backTo = null;
  W.reset = () => { sel = 0; tray = false; openRow = null; playing = null; conRow = null; mode = 'build'; expanded = true; };
  W.on = () => true;
  W.openTab = t => { tab = t; };
  const isRpc = ep => E.isRpc(ep);
  const RPC_ERR = [400, 401, 403, 404, 409, 410, 429];
  const RPC_ACTION_WHY = { Get: 'fetch one by id', List: 'fetch many', Search: 'find by a query', Create: 'make one', Update: 'change one', Delete: 'remove one' };

  const VERBS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  const OUTCOMES = [['success', 'Success'], ['queued', 'Accepted, done later'], ['bad', 'The request is wrong'], ['auth', 'Not signed in'], ['forbid', 'Not allowed'], ['notfound', 'Nothing with that id'], ['conflict', 'Clashes with how things are'], ['gone', 'Gone for good'], ['rate', 'Too many requests']];
  const CODE_OPTS = [200, 201, 202, 204, 301, 302, 400, 401, 403, 404, 409, 410, 422, 429];
  const CODE_NAME = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No content', 301: 'Moved permanently', 302: 'Found', 307: 'Temporary redirect', 308: 'Permanent redirect', 400: 'Bad request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not found', 409: 'Conflict', 410: 'Gone', 422: 'Unprocessable', 429: 'Too many requests' };
  const SLOT_OF_CODE = { 400: 'bad', 422: 'bad', 401: 'auth', 403: 'forbid', 404: 'notfound', 409: 'conflict', 410: 'gone', 429: 'rate' };
  const SECRET = ['passwordHash', 'cardNumber'];

  /* ---------- path tiles <-> the engine's endpoint shape ---------- */
  const R = L => L.api.resources;
  const byPath = L => Object.fromEntries(Object.entries(R(L)).map(([k, v]) => [v, k]));
  const onTable = (L, S, k) => !(S.model && (S.model.ents || S.model.slots)) || !!E.ent(L, S, k);
  function tiles(L, S) {
    const ents = Object.keys(R(L)).filter(k => onTable(L, S, k));
    return [['Entities', ents.map(k => R(L)[k])], ['Which one', ['{id}']], ['Topics', onTable(L, S, 'user') ? ['me'] : []]];
  }
  const tileKind = (L, g) => g === '{id}' ? 'id' : g === 'me' ? 'top' : 'ent';
  function parse(L, segs) {
    const bp = byPath(L); let i = 0, parent = null;
    if (segs[0] === 'me') { parent = 'me'; i = 1; }
    else if (segs.length >= 3 && bp[segs[0]] && segs[1] === '{id}' && bp[segs[2]]) { parent = bp[segs[0]]; i = 2; }
    const res = bp[segs[i]]; if (!res) return null;
    const rest = segs.slice(i + 1);
    if (!rest.length) return { parent, res, byId: false };
    if (rest.length === 1 && rest[0] === '{id}') return { parent, res, byId: true };
    return null;
  }
  function segsOf(L, ep) {
    if (ep.segs) return ep.segs;
    if (!ep.res) return [];
    const s = []; if (ep.parent === 'me') s.push('me'); else if (ep.parent) s.push(R(L)[ep.parent] || ep.parent, '{id}');
    s.push(R(L)[ep.res] || ep.res); if (ep.byId) s.push('{id}');
    return s;
  }
  /* What it answers in each situation, read back from a codes list (older saves, outsourcing). */
  function respOf(ep) {
    if (ep.resp) return ep.resp;
    const r = {}, codes = ep.codes || [];
    const ok = codes.find(c => c < 400 && c !== 202) || codes.find(c => c < 400); if (ok) r.success = ok;
    if (codes.includes(202) && ok !== 202) r.queued = 202;
    codes.filter(c => c >= 400).forEach(c => { const k = SLOT_OF_CODE[c]; if (k && !r[k]) r[k] = c; });
    return r;
  }
  const slotOf = c => c === 202 ? 'queued' : c < 400 ? 'success' : SLOT_OF_CODE[c];
  const codesOf = resp => [...new Set(Object.values(resp).filter(Boolean))].sort((a, b) => a - b);
  function fields(L, S, ep) { return ep.res ? E.entFields(L, S, ep.res).filter(f => !SECRET.includes(f)) : []; }
  /* Which requirement an endpoint is for, guessed from the calls its shape fits (the engine uses it for GET-writes and display). */
  function guessFid(L, S, ep) {
    const scope = E.buildable(L, S), ops = L.api.ops.filter(o => scope.includes(o.fid));
    ep = Object.assign({}, ep, E.normEp(ep));
    const shape = o => o.match.some(m => ep.res === m.res && (m.byId == null || !!ep.byId === m.byId) && (m.parent == null || ep.parent === m.parent));
    /* The call it fits best: right shape, read or change as it should, and every field the call sends. */
    const score = o => !shape(o) ? -1 : ((o.read ? ep.verb === 'GET' : ep.verb !== 'GET') ? 100 : 0) + ((o.body || []).every(f => (ep.body || []).includes(f)) ? 10 + (o.body || []).length : 0) + (o.codes || []).filter(c => (ep.codes || []).includes(c)).length;
    const best = ops.map(o => [score(o), o]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0])[0];
    const any = ops.find(o => o.match.some(m => ep.res === m.res));
    return (best ? best[1] : any || {}).fid || ep.fid || scope[0] || null;
  }
  /* Sensible defaults, so nobody ticks every field by hand: a write takes the fields a client
     sets (never ids, timestamps, counters or the level's known-risky fields), a read or write
     sends the item back, a delete sends nothing, and success gets its usual code. Anything the
     player changes stays theirs (bodySet, outSet, codeSet). */
  /* Quick mode only: Full asks the player to choose every field, as an interview would. */
  const SERVER = f => f === 'id' || /^(createdAt|updatedAt|version)$/.test(f) || /Count$/.test(f);
  function defaults(ui, ep) {
    const L = ui.L, fs = fields(L, ui.S, ep), traps = (L.api && L.api.traps) || {}, n = E.normEp(ep), verb = n.verb;
    const writes = isRpc(ep) ? ['Create', 'Update'].includes(ep.action) : ['POST', 'PUT', 'PATCH'].includes(verb);
    const del = isRpc(ep) ? ep.action === 'Delete' : verb === 'DELETE';
    if (!ep.bodySet) ep.body = writes ? fs.filter(f => !SERVER(f) && !traps[f]) : [];
    if (!ep.outSet) ep.out = del ? [] : ['id'].concat(fs.filter(f => f !== 'id'));
    if (!isRpc(ep) && !ep.codeSet) { const r = Object.assign({}, respOf(ep)); r.success = verb === 'POST' && !n.byId ? 201 : del ? 204 : 200; ep.resp = r; }
  }
  function settle(ui, ep) {
    const L = ui.L;
    if (ep.res && ep.auto) defaults(ui, ep);
    if (isRpc(ep)) {
      ep.resp = respOf(ep); ep.codes = codesOf(ep.resp);
      if (ep.res) { const fs = fields(L, ui.S, ep); ep.body = (ep.body || []).filter(f => fs.includes(f)); ep.out = (ep.out || []).filter(f => f === 'id' || fs.includes(f)); }
      if (!['List', 'Search'].includes(ep.action)) delete ep.page;
      ep.fid = guessFid(L, ui.S, ep);
      ['auth', 'idem', 'rate'].forEach(k => { if (!ep[k]) delete ep[k]; }); if (!ep.page) delete ep.page;
      return;
    }
    const p = parse(L, ep.segs || []);
    if (p) { ep.res = p.res; ep.byId = p.byId; if (p.parent) ep.parent = p.parent; else delete ep.parent; }
    else { ep.res = null; ep.byId = false; delete ep.parent; }
    ep.resp = respOf(ep); ep.codes = codesOf(ep.resp);
    if (ep.res) { const fs = fields(L, ui.S, ep); ep.body = (ep.body || []).filter(f => fs.includes(f)); ep.out = (ep.out || []).filter(f => f === 'id' || fs.includes(f)); }
    ep.fid = guessFid(L, ui.S, ep);
    ['auth', 'idem', 'rate', 'q'].forEach(k => { if (!ep[k]) delete ep[k]; }); if (!ep.page) delete ep.page;
  }
  /* Older endpoints get the workbench's extras without changing what they do. */
  function dress(ui, ep, n) {
    if (!ep.segs && !isRpc(ep)) ep.segs = segsOf(ui.L, ep);
    if (!ep.resp) ep.resp = respOf(ep);
    if (!ep.name) ep.name = 'Endpoint ' + n;
    /* An older endpoint with nothing chosen yet gets the same defaults as a new one. */
    if (!('auto' in ep) && ui.mode() === 'quick' && !(ep.body || []).length && !(ep.out || []).length && !(ep.codes || []).length) ep.auto = true;
    return ep;
  }
  const picked = S => !!(S.api.picked || S.api.style || (S.api.eps || []).length);
  W.picked = picked;
  W.blank = (ui, n) => E.apiStyle(ui.S) === 'rpc'
    ? { name: 'Method ' + n, style: 'rpc', action: 'Get', res: null, body: [], codes: [], resp: {}, out: [], auto: ui.mode() === 'quick', fid: E.buildable(ui.L, ui.S)[0] || null }
    : { name: 'Endpoint ' + n, verb: 'GET', segs: [], res: null, body: [], codes: [], resp: {}, out: [], auto: ui.mode() === 'quick', fid: E.buildable(ui.L, ui.S)[0] || null };
  const codeLabel = (ep, c) => isRpc(ep) ? `${E.codeName(c, true)}${c === 410 ? ' (gone)' : c === 422 ? ' (unprocessable)' : ''}` : `${c} ${CODE_NAME[c] || ''}`;

  /* ---------- what runs, in order ---------- */
  function steps(ui, ep) {
    const L = ui.L, n = E.normEp(ep), r = respOf(ep), nm = ep.res ? E.entDef(L, ep.res).name : 'item', out = [];
    const code = k => r[k] ? `<b>${esc(codeLabel(ep, r[k]))}</b>` : '<span class="aw-unset">no reply chosen</span>';
    if (!ep.res) return out;
    if (isRpc(ep)) {
      if (ep.auth) out.push({ k: 'auth', t: `Signed in? If not: ${code('auth')}` });
      if (ep.rate) out.push({ k: 'rate', t: `Under the rate limit? If not: ${code('rate')}` });
      if (ep.idem) out.push({ k: 'idem', t: 'Seen this request_id before? Then send the first answer again' });
      if ((ep.body || []).length) out.push({ k: 'body', t: `Read ${ep.body.map(esc).join(', ')} from the message` });
      if (n.byId) out.push({ k: 'find', t: `Find the ${esc(nm)} by its id. Nothing there? ${r.notfound ? code('notfound') : '<span class="aw-unset">not handled</span>'}` });
      out.push({ k: 'do', t: { Get: 'Read it', List: `List them${ep.page ? `, a page at a time (${ep.page})` : ', all at once'}`, Search: `Find the matches${ep.page ? `, a page at a time (${ep.page})` : ', all at once'}`, Create: `Save a new ${esc(nm)}`, Update: `Change ${(ep.body || []).length ? ep.body.map(esc).join(', ') : 'nothing (no fields sent)'}`, Delete: 'Delete it' }[ep.action] });
      out.push({ k: 'reply', t: `Reply <b>OK</b> with ${ep.out && ep.out.length ? ep.out.map(esc).join(', ') : 'an empty message'}` });
      return out;
    }
    if (ep.auth) out.push({ k: 'auth', t: `Signed in? If not: ${code('auth')}` });
    if (ep.rate) out.push({ k: 'rate', t: `Under the rate limit? If not: ${code('rate')}` });
    if (ep.idem) out.push({ k: 'idem', t: 'Seen this Idempotency-Key before? Then send the first answer again' });
    if ((ep.body || []).length) out.push({ k: 'body', t: `Read ${ep.body.map(esc).join(', ')} from the request` });
    if (ep.parent === 'me') out.push({ k: 'me', t: `Only the signed-in ${SDT.word('one')}’s ${esc(nm)}s` });
    else if (ep.parent) out.push({ k: 'par', t: `Find the ${esc(E.entDef(L, ep.parent).name)} in the path. Nothing there? ${r.notfound ? code('notfound') : '<span class="aw-unset">not handled</span>'}` });
    if (n.byId) out.push({ k: 'find', t: `Find the ${esc(nm)} by its id. Nothing there? ${r.notfound ? code('notfound') : '<span class="aw-unset">not handled</span>'}` });
    if (n.verb === 'GET') out.push({ k: 'do', t: n.byId ? `Read it` : `List them${ep.q ? ', matching ?q=' : ''}${ep.page ? `, a page at a time (${ep.page})` : ', all at once'}` });
    else if (n.verb === 'POST') out.push({ k: 'do', t: n.byId ? `Act on it` : `Save a new ${esc(nm)}` });
    else if (n.verb === 'DELETE') out.push({ k: 'do', t: 'Delete it' });
    else out.push({ k: 'do', t: `Change ${(ep.body || []).length ? ep.body.map(esc).join(', ') : 'nothing (no fields sent)'}` });
    const okc = r.success || 200, redirect = okc >= 300 && okc < 400;
    out.push({ k: 'reply', t: `Reply ${r.success ? code('success') : '<b>200 OK</b> <span class="aw-unset">(no success code chosen)</span>'}${redirect ? ' to the long URL' : okc === 204 ? ' with nothing' : ep.out == null ? ' with the item' : ep.out.length ? ` with ${ep.out.map(esc).join(', ')}` : ' with an empty body'}` });
    return out;
  }

  /* ---------- checks, grouped by requirement ---------- */
  /* Capitalise, but leave words like eRx or iPhone as they are. */
  const cap = x => /^[a-z][A-Z]/.test(x) ? x : x.charAt(0).toUpperCase() + x.slice(1);
  const clean = t => String(t).replace(/^[^:]*\([^)]*\): /, '').replace(/ Try [^.]*\.?$/, '');
  W.checks = (ui, ac, fid, ran) => {
    const L = ui.L, S = ui.S, rows = [];
    L.api.ops.filter(o => o.fid === fid && E.worldIs(L, S, o.when)).forEach(op => {
      const i = ac ? ac.served[op.id] : null, ep = i != null ? S.api.eps[i] : null;
      const br = ac && ac.issues.find(x => x.op === op.id && x.sev === 'break');
      rows.push({ id: op.id + ':c', op, i, kind: 'contract', name: cap(op.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '')), s: ep ? 'pass' : (op.optional ? 'warn' : 'fail'), why: ep ? `${E.epLine(L, ep)} answers it` : clean(br ? br.text : 'No endpoint answers this yet.') });
      if (ep && ep.out && !op.oneOf) {
        const make = !op.read && E.normEp(ep).verb === 'POST' && !E.normEp(ep).byId, okc = isRpc(ep) ? 200 : (respOf(ep).success || 200);
        const ok = okc === 204 ? !make && !op.read : make ? ep.out.includes('id') : op.read ? ep.out.length > 0 : true;
        rows.push({ id: op.id + ':b', op, i, kind: 'body', name: make ? 'Sends back the new item’s id' : op.read ? 'Sends back the data the app shows' : 'Answers in a way the app understands', s: ok ? 'pass' : 'fail', why: ok ? (ep.out.length ? 'Reply has ' + ep.out.join(', ') : 'An empty reply is fine here') : okc === 204 && (make || op.read) ? '204 sends nothing back' : make ? 'The app never learns which item was made' : 'The reply has no fields' });
      }
      if (ran && ac) ac.issues.filter(x => x.op === op.id && (x.sev === 'risk' || x.sev === 'style')).forEach((x, k) => rows.push({ id: op.id + ':r' + k, op, i, kind: 'risk', name: cap(clean(x.text)), s: x.sev === 'risk' ? 'fail' : 'warn', why: x.sev === 'risk' ? 'Launch day will find this' : 'Works, but bends convention' }));
    });
    return rows;
  };

  /* ---------- markup ---------- */
  const sw = (attr, on, label, help) => `<label class="aw-rl" ${help ? `title="${esc(help)}"` : ''}><span>${label}</span><input type="checkbox" class="aw-sw" ${attr} ${on ? 'checked' : ''}></label>`;
  function editor(ui, ac) {
    const L = ui.L, S = ui.S, eps = S.api.eps, ep = eps[sel];
    if (!ep) return `<div class="empty aw-empty">No endpoints yet. Tap <b>＋</b> in your app to add the first one; it opens here.</div>`;
    const segs = ep.segs || [], ok = !!ep.res, n = E.normEp(ep), r = respOf(ep), fs = fields(L, S, ep);
    const serves = ac ? ac.ops.filter(o => ac.served[o.id] === sel) : [];
    const outcomes = OUTCOMES.filter(([k]) => k === 'auth' ? ep.auth : k === 'rate' ? ep.rate : k === 'notfound' ? (isRpc(ep) || n.byId || (ep.parent && ep.parent !== 'me')) : isRpc(ep) ? !['success', 'queued'].includes(k) : true);
    const opts = isRpc(ep) ? RPC_ERR : CODE_OPTS;
    const sec = (t, body) => `<div class="aw-sec"><div class="aw-sech">${t}</div>${body}</div>`;
    return `<div class="aw-ed" id="aw-ed">
      <div class="aw-head"><input class="aw-name" data-awname="1" value="${esc(ep.name)}" aria-label="Endpoint name" spellcheck="false"><span class="fine">✎ name</span><button type="button" class="btn small ghost" data-del="${sel}" aria-label="Delete endpoint">${SDT.icon('x', 13)} Delete</button></div>
      ${isRpc(ep) ? `<div class="aw-route aw-rpc"><span class="aw-svc">${esc(L.api.styles.rpc.service)}.</span><select class="aw-act" data-awact="1" aria-label="Action">${E.RPC_ACTIONS.map(a => `<option value="${a}" ${ep.action === a ? 'selected' : ''}>${a} · ${RPC_ACTION_WHY[a]}</option>`).join('')}</select><select class="aw-res ${ep.res ? '' : 'unset'}" data-awres="1" aria-label="Entity"><option value="">— which entity? —</option>${Object.keys(R(L)).filter(k => onTable(L, S, k)).map(k => `<option value="${k}" ${ep.res === k ? 'selected' : ''}>${esc((L.api.styles.rpc.names || {})[k] || E.entDef(L, k).name)}</option>`).join('')}</select><code class="aw-call">${esc(E.epLine(L, ep))}</code></div>` : `<div class="aw-route"><select class="aw-verb v-${ep.verb}" data-awverb="1" aria-label="Method">${VERBS.map(v => `<option ${ep.verb === v ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <div class="aw-path ${ok || !segs.length ? '' : 'bad'}" data-awdrop="1"><span class="sl">${esc(host(L))}</span>${segs.map((g, i) => `<span class="sl">/</span><button type="button" class="aw-seg ${tileKind(L, g)}" data-awseg="${i}" draggable="true" title="Tap to remove · drag to reorder">${esc(g)}</button>`).join('')}${segs.length ? '' : '<span class="sl">/</span>'}${segs.length && !tray ? '<button type="button" class="lnk" data-awtray="1">✎ path</button>' : ''}</div></div>`}
      ${!isRpc(ep) && (!segs.length || tray) ? `<div class="aw-tray">${tiles(L, S).map(([g, vs]) => vs.length ? `<span class="g">${g}</span>${vs.map(v => `<button type="button" class="aw-tile ${tileKind(L, v)}" data-awtile="${esc(v)}" draggable="true">${esc(v)}</button>`).join('')}` : '').join('')}${segs.length ? '<button type="button" class="btn small" data-awtray="0">Done</button>' : ''}</div>` : ''}
      ${!isRpc(ep) && segs.length && !ok ? `<p class="fine aw-bad">Paths read as <code>[me or parent/{id}] / collection [/{id}]</code>. This one doesn’t, so nothing can reach it.</p>` : ''}
      ${clientPick(ui, ac, ep)}
      ${ok ? `<div class="aw-serves fine">${serves.length ? `Answers: ${serves.map(o => esc(o.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, ''))).join(' · ')}` : 'Answers no call yet.'}</div>
      <div class="aw-grid">
        ${sec('Request · what it takes' + (ep.auto && !ep.bodySet ? ' · filled in for you' : ''), fs.length ? `<div class="aw-checks">${fs.map(f => `<label class="aw-ck"><input type="checkbox" data-awbody="${esc(f)}" ${(ep.body || []).includes(f) ? 'checked' : ''}> ${esc(f)}${fnote(L, ep.res, f)}</label>`).join('')}</div>` : '<p class="fine">This entity has no fields yet.</p>')}
        ${sec('Rules', sw('data-awrule="auth"', ep.auth, 'Require sign-in', 'Rejects callers without a valid token') + sw('data-awrule="idem"', ep.idem, isRpc(ep) ? 'Honour a request_id' : 'Honour an Idempotency-Key', 'Repeating the same request does the work only once') + sw('data-awrule="rate"', ep.rate, 'Rate limit per caller', 'Caps how often one caller can hit it') + (isRpc(ep) ? '' : sw('data-awrule="q"', ep.q, 'Search with ?q=', 'Filter by a search query')) + `<label class="aw-rl"><span>Lists come back</span><select data-awpage="1"><option value="" ${!ep.page ? 'selected' : ''}>all at once</option><option value="offset" ${ep.page === 'offset' ? 'selected' : ''}>a page at a time (offset)</option><option value="cursor" ${ep.page === 'cursor' ? 'selected' : ''}>a page at a time (cursor)</option></select></label>`)}
        ${sec(isRpc(ep) ? 'Responses · the statuses it uses' : 'Responses · the codes it uses', (isRpc(ep) ? '<p class="fine aw-ok">Success is always OK, with the reply message. Tap the statuses it can also send.</p>' : `<p class="fine">Tap the codes it can send. ${r.success ? '' : 'With no success code picked, it answers 200.'}</p>`) + `<div class="aw-codes">${opts.map(c => { const sl = slotOf(c), on = r[sl] === c, lbl = (OUTCOMES.find(o => o[0] === sl) || [])[1]; return `<button type="button" class="aw-code ${on ? 'on' : ''} ${c < 300 ? 'c2' : c < 400 ? 'c3' : 'c4'}" data-awcode="${c}" aria-pressed="${on}" title="${esc(lbl || '')}">${isRpc(ep) ? `<b>${esc(codeLabel(ep, c))}</b>` : `<b>${c} <span>${esc(CODE_NAME[c] || '')}</span></b>`}<small>${esc(lbl || '')}</small></button>`; }).join('')}</div>` + `<details class="fine"><summary>What do these ${isRpc(ep) ? 'statuses' : 'codes'} mean?</summary>${opts.map(c => `<div><b>${esc(codeLabel(ep, c))}</b>${isRpc(ep) ? ` · like HTTP ${c}` : ''}</div>`).join('')}</details>`)}
        ${sec('Reply body · what it sends back' + (ep.auto && !ep.outSet ? ' · filled in for you' : ''), `<div class="aw-checks">${['id'].concat(fs).map(f => `<label class="aw-ck"><input type="checkbox" data-awout="${esc(f)}" ${(ep.out || []).includes(f) ? 'checked' : ''}> ${esc(f)}${fnote(L, ep.res, f)}</label>`).join('')}</div><p class="fine">${n.byId ? 'The item.' : n.verb === 'GET' ? 'For each item in the list.' : 'What the app gets back.'}${isRpc(ep) ? '' : ' 204, 301 and 302 send none.'}</p>`)}
      </div>
      <div class="aw-steps"><div class="aw-sech">What runs, in order</div><ol>${steps(ui, ep).map(x => `<li>${x.t}</li>`).join('')}</ol></div>` : ''}
      ${epHelp(ui, ac, ep)}
      ${hiTips()}
    </div>`;
  }
  /* Which client button this endpoint is for. The player decides; whether it actually answers is shown, never fixed for them. */
  function clientPick(ui, ac, ep) {
    const L = ui.L, S = ui.S, ops = L.api.ops.filter(o => E.buildable(L, S).includes(o.fid) && E.worldIs(L, S, o.when));
    const goal = ops.find(o => o.id === ep.goal), served = goal && ac && ac.served[goal.id] === sel;
    return `<div class="aw-client"><label><span class="aw-sech">Client button</span><select data-awgoal="1" aria-label="Which client button this endpoint is for">
      <option value="" ${goal ? '' : 'selected'}>None yet</option>${E.buildable(L, S).map(f => { const ft = L.features.find(x => x.id === f) || {}, os = ops.filter(o => o.fid === f); return os.length ? `<optgroup label="${esc(ft.title || f)}">${os.map(o => `<option value="${esc(o.id)}" ${ep.goal === o.id ? 'selected' : ''}>${esc(cap(o.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '')))}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>
      ${goal ? `<span class="aw-cst ${served ? 'ok' : 'no'}">${served ? '✓ answers it' : '✗ does not answer it yet'}</span>` : ''}</div>`;
  }
  /* Help for this one endpoint: a review (nudges) or have it configured for you (someone else's design). */
  function epHelp(ui, ac, ep) {
    if (SDT.isPrep && SDT.isPrep()) return '';
    const L = ui.L, H = E.apiHelp(L), notes = ep.reviewNotes, target = solveTarget(ui, ac, ep);
    return `<div class="aw-ephelp"><div class="aw-sech">Stuck on this endpoint?</div>
      <div class="aw-helpbtns"><button type="button" class="btn small" data-awepreview="1">Review this endpoint <span class="cost">${SDT.money(H.epReview.cost)} · +${H.epReview.days}d</span></button>
      <button type="button" class="btn small ghost" data-awepsolve="1" ${target ? '' : 'disabled title="Pick its client button first"'}>Configure it for me <span class="cost">${SDT.money(H.epSolve.cost)} · +${H.epSolve.days}d · max ★★</span></button></div>
      ${target ? '' : '<p class="fine">To have it configured for you, pick its client button first.</p>'}
      ${notes ? `<ol class="aw-epnotes">${notes.length ? notes.map(x => `<li>${esc(x)}</li>`).join('') : '<li>Nothing to flag on this endpoint.</li>'}</ol>` : ''}</div>`;
  }
  const solveTarget = (ui, ac, ep) => { const L = ui.L, op = L.api.ops.find(o => o.id === ep.goal) || (ac && ac.ops.find(o => ac.served[o.id] === sel)); return op && E.buildable(L, ui.S).includes(op.fid) ? op : null; };
  function epNotes(ui, ac, ep, i) {
    const L = ui.L, out = [], op = solveTarget(ui, ac, ep), n = E.normEp(ep);
    if (!ep.res) out.push('It has no path yet. Which entity is this button about, and is it one item or the collection?');
    if (op && ac && ac.served[op.id] !== i) out.push(`It does not answer “${op.need.toLowerCase()}” yet. ${op.read ? 'That button reads' : 'That button changes'} ${op.match[0].byId ? 'one item' : op.match[0].parent ? 'items under a parent' : 'the collection'}; check the method and the path.`);
    (ac ? ac.issues : []).filter(x => x.i === i || (x.op && ac.served[x.op] === i)).forEach(x => out.push(cap(clean(x.text))));
    W.checks(ui, ac, op ? op.fid : null, false).filter(r => r.i === i && r.kind === 'body' && r.s === 'fail').forEach(r => out.push(`${r.name}: ${r.why}.`));
    if (n.verb === 'GET' && (ep.body || []).length) out.push('A GET that takes a request body: reads should not change anything, and many clients cannot send a body on GET.');
    return [...new Set(out)].slice(0, 5);
  }
  /* Hello Interview's API advice, in our words, with a link to their article. Facts, not answers for this endpoint. */
  const HI_API = 'https://www.hellointerview.com/learn/system-design/core-concepts/api-design';
  const hiTips = () => `<details class="aw-hitips"><summary>API tips from Hello Interview</summary><ul>
      <li>Spend about five minutes on the API in an interview; a reasonable API beats a perfect one.</li>
      <li>REST by default. Paths are things, not actions: plural nouns, nested under a parent only when it is required; filters go in the query.</li>
      <li>GET reads and changes nothing; POST creates; PUT replaces; PATCH updates part; DELETE removes.</li>
      <li>Path identifies, query filters and pages, body carries the data. The user comes from the sign-in token, not the body.</li>
      <li>Common codes (200, 201, 400, 401, 404, 429, 500), and one consistent error shape.</li>
      <li>Say which endpoints need sign-in; check that a user may touch that item. Paginate lists. Idempotency keys on POSTs that matter. Rate limit at the gateway.</li>
    </ul><a href="${HI_API}" target="_blank" rel="noopener">Read Hello Interview’s API design article ↗</a></details>`;
  function epList(ui, ac) {
    const L = ui.L, eps = ui.S.api.eps;
    return `<div class="aw-list">${eps.map((ep, i) => { dress(ui, ep, i + 1); const used = ac && ac.ops.some(o => ac.served[o.id] === i); return `<button type="button" class="aw-ep ${i === sel ? 'on' : ''}" data-awsel="${i}"><span class="aw-m v-${isRpc(ep) ? 'RPC' : ep.verb}">${isRpc(ep) ? 'RPC' : ep.verb}</span><span><b>${esc(ep.name)}</b><code>${esc(isRpc(ep) ? E.epLine(L, ep).replace(L.api.styles.rpc.service + '.', '') : ep.res ? E.epPath(L, ep) : '/' + (ep.segs || []).join('/'))}</code></span><span class="aw-dot ${used ? 'ok' : ''}" title="${used ? 'answers a call' : 'answers no call yet'}"></span></button>`; }).join('')}
      <button type="button" class="btn small" data-awnew="1">+ New endpoint ${SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`)}</button></div>`;
  }
  /* A check, sent: the request, the reply and what ran, right under it. */
  function sent(ui, row) {
    const L = ui.L, S = ui.S, ep = row.i != null ? S.api.eps[row.i] : null;
    const c = !ep ? { bad: true, code: 404, why: row.why } : { i: row.i, code: isRpc(ep) ? 200 : (respOf(ep).success || 200), line: E.epLine(L, ep) };
    const w = SDT.apiWire(ui, c), st = ep ? steps(ui, ep) : [];
    return `<div class="aw-sent ${row.s}"><div class="w-io"><div class="w-req"><small>Request</small><pre>${esc(w.req)}</pre></div><div class="w-res"><small>Response</small><b class="jcode">${esc(w.head)}</b><pre>${esc(w.body)}</pre></div></div>
      ${st.length ? `<ol class="aw-run">${st.map((x, k) => `<li style="--k:${k}">${x.t}</li>`).join('')}</ol>` : ''}
      ${row.s !== 'pass' ? `<em>${esc(row.why)}</em>` : ''}</div>`;
  }
  /* Your app: a phone running the endpoints you built. Each endpoint is a tab; each check
     it answers is something a person does in the app; the reply shows as the app would
     show it (a card, a list, a browser arriving, an error), with the raw wire beside it. */
  const PEOPLE = { contract: ['👩', 'Ana'], body: ['🧑', 'Bo'], risk: ['🕶️', 'A stranger'], plain: ['👩', 'Ana'] };
  const host = L => L.domain || String(L.name || 'app').toLowerCase().replace(/[^a-z0-9]/g, '') + '.app';
  const parseBody = t => { const j = String(t).split('\n').filter(l => !/^(Location:|\/\/)/.test(l.trim())).join('\n'); try { return JSON.parse(j); } catch (e) { return null; } };
  const val = v => v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  function screen(ui, ep, row, w) {
    const L = ui.L, head = String(w.head), code = /^OK/.test(head) ? 200 : parseInt(head, 10), loc = (String(w.body).match(/Location: (\S+)/) || [])[1];
    const obj = parseBody(w.body), name = (E.entDef(L, ep.res) || {}).name || 'item';
    const warn = row.s === 'warn' ? `<div class="ap-warn">⚠ ${esc(row.why)}</div>` : '';
    if (!code || code >= 400 || row.s === 'fail' && !(code >= 200 && code < 400)) return `<div class="ap-res ap-err"><span class="big">😕</span><b>Something went wrong</b><small>${esc(head)}${obj && obj.error ? ` · ${esc(obj.error)}` : ''}</small></div>${row.s === 'fail' ? `<div class="ap-warn bad">✗ ${esc(row.why)}</div>` : ''}`;
    if (code >= 300 && code < 400) return `<div class="ap-browser"><div class="bar"><span>🔒</span><input readonly value="${esc(host(L) + (String(w.req).split('\n')[0].split(' ')[1] || '/x7Kp2'))}"></div><div class="page"><span class="big">🌐</span><b>${esc(loc || 'somewhere')}</b><small>Arrived.${code === 301 ? ' The browser will remember this for good.' : ''}</small></div></div>${warn}`;
    if (code === 204 || /gone/.test(w.body)) return `<div class="ap-res ap-ok"><span class="big">🗑️</span><b>Deleted</b><small>${esc(head)}</small></div>${warn}`;
    if (code === 202) return `<div class="ap-res ap-ok"><span class="big">⏳</span><b>On its way</b><small>Queued · it will finish in the background</small></div>${warn}`;
    const items = obj && Array.isArray(obj.items) ? obj.items.filter(x => !('…' in x)) : null;
    if (items) return `<div class="ap-list"><div class="ap-lh">${esc(name)}s <small>${esc(head)}</small></div>${items.length && Object.keys(items[0]).length ? items.map(x => `<div class="ap-li">${Object.entries(x).map(([k, v], n) => n ? `<small>${esc(val(v))}</small>` : `<b>${esc(val(v))}</b>`).join('')}</div>`).join('') + '<div class="ap-li more">…</div>' : `<div class="ap-empty">🤔 Rows came back, but with nothing in them</div>`}</div>${warn}`;
    const ks = obj ? Object.entries(obj) : [];
    if (!ks.length) return `<div class="ap-res ap-meh"><span class="big">🤔</span><b>It worked… I think?</b><small>${esc(head)} with an empty reply, so the app has nothing to show</small></div>${warn}${row.s === 'fail' ? `<div class="ap-warn bad">✗ ${esc(row.why)}</div>` : ''}`;
    const made = code === 201 && (obj.shortCode || obj.id) ? `<div class="ap-made"><small>Here’s yours</small><b>🔗 ${esc(host(L) + '/' + (obj.shortCode || obj.id))}</b></div>` : '';
    return `${made}<div class="ap-card"><div class="ap-ch">✓ ${code === 201 ? `New ${esc(name)} saved` : esc(name)}<small>${esc(head)}</small></div>${ks.map(([k, v], i) => `<div class="ap-kv" style="--i:${i}"><span>${esc(k)}</span><b>${esc(val(v))}</b></div>`).join('')}${ep.out && fields(L, ui.S, ep).some(f => !ep.out.includes(f)) ? `<div class="ap-note">The app shows what the reply sends back. <b>Reply body</b> decides that.</div>` : ''}</div>${warn}${row.s === 'fail' ? `<div class="ap-warn bad">✗ ${esc(row.why)}</div>` : ''}`;
  }
  /* The app's tab bar is the endpoint list: one tab per endpoint, and ＋ is the only way
     to add one (the same button whether the app is empty or not). */
  function tabsOf(ui, ac) {
    const L = ui.L, eps = ui.S.api.eps, cost = SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`);
    return `<div class="ap-tabs">${eps.map((x, k) => {
      const op = /^(Endpoint|Method) \d+$/.test(x.name) && ac && x.res ? ac.ops.find(o => ac.served[o.id] === k) : null, t = op ? cap(op.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '')) : x.name;
      return `<button type="button" class="${k === sel ? 'on' : ''} ${x.res ? '' : 'draft'}" data-awsel="${k}" title="${esc(x.name)} · ${esc(E.epLine(L, x) || 'no path yet')}"><span class="ap-vb v-${isRpc(x) ? 'RPC' : x.verb}">${isRpc(x) ? 'RPC' : x.verb}</span>${esc(t.length > 22 ? t.slice(0, 21) + '…' : t)}</button>`;
    }).join('')}<button type="button" class="ap-add ${eps.length ? '' : 'first'}" data-awnew="1" title="Add an endpoint">＋${eps.length ? '' : ' Add an endpoint'} ${cost}</button></div>`;
  }
  /* What the person sends, as the app's own form: each value types itself in, then Send is pressed. */
  function appForm(w, live) {
    const lines = String(w.req).split('\n'), first = lines[0] || '', body = parseBody(lines.slice(1).filter(l => !/^[A-Za-z-]+: /.test(l)).join('\n')) || {};
    const hdr = lines.slice(1).filter(l => /^[A-Za-z-]+: /.test(l));
    const rows = Object.entries(body).map(([k, v]) => [k, val(v)]);
    const path = first.replace(/^\S+\s+/, '');
    return `<div class="ap-form ${live ? 'live' : 'done'}">
      <div class="ap-addr"><span>${esc(first.split(' ')[0] || '')}</span><code>${esc(path)}</code></div>
      ${rows.map(([k, v], i) => `<label class="ap-in" style="--i:${i};--n:${Math.min(40, v.length)}"><small>${esc(k)}</small><span class="ap-ty">${esc(v)}</span></label>`).join('')}
      ${hdr.map(h => `<div class="ap-hdr">${esc(h)}</div>`).join('')}
      <div class="ap-gobtn" style="--i:${rows.length}">Send ▸</div></div>`;
  }
  /* The endpoint already started for a call (built from its screen), if any: tapping Build again opens it, never a second one. */
  const draftFor = (S, op) => op ? S.api.eps.findIndex(e => e.goal === op.id) : -1;
  /* The request and reply for one check, inside the app and under the hood. */
  function usePane(ui, ep, cur, idle) {
    const L = ui.L, who = r => PEOPLE[r.kind] || PEOPLE.plain, hood = `<div class="ap-wh">Under the hood</div><p>The request your app sends, the reply that comes back, and every step your endpoint runs show here.</p>`;
    if (!cur || !ep) return { pane: idle || '', wire: hood };
    const wire = SDT.apiWire(ui, { i: cur.i, code: isRpc(ep) ? 200 : (respOf(ep).success || 200), line: E.epLine(L, ep) }), st = steps(ui, ep);
    /* A real client, narrated: what the person tapped, what the app sent, what the server ran, what came back, what the app shows. */
    const reqLines = String(wire.req || '').split('\n').filter(Boolean), code = +((String(wire.head).match(/\b(\d{3})\b/) || [])[1] || 200), okc = isRpc(ep) ? !/[A-Z_]{5,}/.test(String(wire.head).replace(/^OK\b/, '')) : code < 400;
    const log = sending === cur.id ? '' : `<ol class="ap-log" aria-label="What the client did">
      <li><b>${who(cur)[1]}</b> taps “${esc(cur.name)}”</li>
      <li>App sends <code>${esc(reqLines[0] || '')}</code>${reqLines.slice(1).filter(x => /^[A-Za-z-]+:/.test(x)).map(x => `<br><small>with <code>${esc(x)}</code></small>`).join('')}</li>
      ${st.map(x => `<li class="srv">Server: ${x.t}</li>`).join('')}
      <li>App receives <code>${esc(wire.head)}</code></li>
      <li class="${okc ? 'ok' : 'bad'}">${okc ? (code === 204 ? 'App shows it is done; there is nothing to show.' : 'App shows the reply.') : 'App shows an error: ' + esc(String(wire.head).replace(/^\S+\s*/, '')) + '.'}${cur.s !== 'pass' ? ` <em>${esc(cur.why)}</em>` : ''}</li></ol>`;
    return {
      pane: `${appForm(wire, sending === cur.id)}${sending === cur.id ? `<div class="ap-send"><div class="lane"><span class="dev">📱</span><span class="trk"><span class="pk">✉️</span></span><span class="srv">🖥️</span></div><b>Sending <code>${esc(String(wire.req).split('\n')[0])}</code></b><span class="dots"><i></i><i></i><i></i></span></div>` : `<div class="ap-out" data-k="${esc(cur.id)}">${screen(ui, ep, cur, wire)}</div>${log}`}`,
      wire: `<div class="ap-wh">${who(cur)[0]} ${esc(who(cur)[1])} → ${esc(ep.name)}</div><div class="w-io"><div class="w-req"><small>Request</small><pre>${esc(wire.req)}</pre></div><div class="w-res"><small>Response</small>${sending === cur.id ? '<p class="ap-wait">waiting for the reply…</p>' : `<b class="jcode">${esc(wire.head)}</b><pre>${esc(wire.body)}</pre>`}</div></div>${sending !== cur.id && st.length ? `<small class="ap-rl">What ran</small><ol class="aw-run">${st.map((x, k) => `<li style="--k:${k}">${x.t}</li>`).join('')}</ol>` : ''}`
    };
  }
  /* Screens: the app as people use it. One screen per requirement above the line; each thing a
     person does there is a check. Tap it to send it for real (in the app); a call with no endpoint
     offers to build one; the requirement's paid run lives at its foot (no must-ship mark in the API: Dec 2, it added nothing). */
  function screens(ui, ac, ctx, bar, tabs) {
    const L = ui.L, S = ui.S, eps = S.api.eps, fids = ctx.reqs(ui), who = r => PEOPLE[r.kind] || PEOPLE.plain;
    if (openReq && !fids.includes(openReq)) openReq = null;
    let wire = null;
    const tiles = fids.map(fid => {
      const f = L.features.find(x => x.id === fid) || {}, st = ctx.rState(ui, fid), ran = !['unrun', 'stale'].includes(st), must = !!(S.api.must || {})[fid];
      const rows = W.checks(ui, ac, fid, ran), pass = rows.filter(r => r.s === 'pass').length, isOpen = openReq === fid;
      const tag = !ran ? (rows.some(r => r.s === 'fail') ? 'bad' : 'part') : st === 'verified' ? 'ok' : st === 'risky' ? 'part' : 'bad';
      let body = '';
      {
        body = `<div class="ap-scr"><p class="ap-scr-fr">${esc(SDT.word('Many'))} should be able to ${esc(f.fr)}</p><ul class="ap-dos">${rows.map(r => {
          const ep = r.i != null ? eps[r.i] : null, cur = isOpen && conRow === r.id && sel === r.i && ep ? r : null, u = cur ? usePane(ui, ep, cur) : null;
          if (u) wire = u.wire;
          const unconf = !ep && r.kind === 'contract', tried = unconf && isOpen && conRow === r.id;
          if (unconf) return `<li class="ap-do unconf k-${r.kind} ${tried ? 'on' : ''}"><button type="button" class="ap-act" data-awtry="${esc(r.id)}"><span class="who">${who(r)[0]}</span><span class="nm"><b>${esc(r.name)}</b><small>${esc(r.why)}</small></span><span class="ap-nc">Not configured</span></button>
            ${(() => { const k = draftFor(S, r.op); return k >= 0 ? `<button type="button" class="ap-build draft" data-apep="${k}">⚙️ Keep configuring ${esc(eps[k].name)} <small>· it does not answer this yet</small></button>` : `<button type="button" class="ap-build" data-awnewfor="${fid}" data-awop="${esc(r.op.id)}">⚙️ Configure it ${SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`)}</button>`; })()}
            ${tried ? `<ol class="ap-log"><li><b>${who(r)[1]}</b> taps “${esc(r.name)}”</li><li class="bad">The app has no endpoint configured for this button, so nothing is sent. Configure it.</li></ol>` : ''}</li>`;
          return `<li class="ap-do ${r.s} k-${r.kind} ${cur ? 'on' : ''}"><button type="button" class="ap-act ${r.s} ${cur ? 'on' : ''}" data-awtry="${esc(r.id)}"><span class="who">${who(r)[0]}</span><span class="nm"><b>${esc(r.name)}</b><small>${esc(r.why)}</small></span><span class="st">${r.s === 'pass' ? '✓' : r.s === 'warn' ? '!' : '✗'}</span><span class="go">${ep ? (cur ? '↻' : '▶') : ''}</span></button>
            ${ep ? `<button type="button" class="ap-eplink2" data-apep="${r.i}" title="Open this endpoint">🛠 <code>${esc(E.epLine(L, ep) || ep.name)}</code> ↗</button>` : (() => { const k = draftFor(S, r.op); return k >= 0 ? `<button type="button" class="ap-eplink2 draft" data-apep="${k}"><b>🛠 Keep building ${esc(eps[k].name)} ↗</b><small>${esc(E.epLine(L, eps[k]) || 'no path yet')} · does not answer this yet</small></button>` : `<button type="button" class="ap-build" data-awnewfor="${fid}" data-awop="${esc(r.op.id)}">＋ Build the endpoint for this ${SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`)}</button>`; })()}
            ${u ? u.pane : ''}</li>`;
        }).join('')}</ul>
          <div class="ap-scr-foot"><p class="ap-vwhy">Tapping a check above is a free try of that one call. <b>Verify</b> runs every call on this screen the way launch day will (sign-in, retries, abuse, status codes), and a verified screen builds faster.</p>
          <button type="button" class="btn small runone" data-rrun="${fid}">✓ ${ran ? 'Verify again' : 'Verify this screen'} <span class="cost">${SDT.checkCost(L, 1)}</span></button></div></div>`;
      }
      return `<div class="ap-ep ap-req ${isOpen ? 'open' : ''} t-${tag}" id="rq-${fid}" data-rid="${fid}"><button type="button" class="ap-row" data-apreq="${fid}" aria-expanded="${isOpen}"><span class="ap-ic">${SDT.icon(f.icon || 'spark', 16)}</span><span class="t"><b>${esc(f.title)}</b><small class="ap-sub">${pass} of ${rows.length} work${ran ? '' : ' · not run yet'}</small></span><span class="aw-tag ${tag}">${tag === 'ok' ? '✓' : tag === 'part' ? '!' : '✗'}</span></button>${body}</div>`;
    }).join('');
    const idle = fids.length ? `<div class="ap-idle"><span class="big">👆</span>Tap a screen to use it. Each thing people do there sends a real request to your API.</div>` : `<div class="ap-idle"><span class="big">📱</span>No requirement above the line needs an API.</div>`;
    return {
      phone: `<div class="ap-phone"><div class="ap-screen">${bar}${tabs}<div class="ap-list">${openReq ? '' : idle}${tiles}<button type="button" class="ap-addrow" data-awnew="1">＋ Configure an endpoint with no button ${SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`)}</button></div></div></div>`,
      wire: `<div class="ap-wire">${wire || usePane(ui, null, null).wire}</div>`
    };
  }
  function appConsole(ui, ac, ctx) {
    const L = ui.L, S = ui.S, eps = S.api.eps, ep = eps[sel];
    const bar = `<div class="ap-bar">${SDT.icon('phone', 16)} <b>${esc(L.name || 'Your app')}</b><small>${ep && ep.auth ? 'signed in as Ana' : 'built from your API'}</small></div>`;
    const tabs = `<div class="ap-tabs" role="tablist"><button type="button" role="tab" class="${tab === 'screens' ? 'on' : ''}" data-aptab="screens" aria-selected="${tab === 'screens'}">📱 Client</button><button type="button" role="tab" class="${tab === 'endpoints' ? 'on' : ''}" data-aptab="endpoints" aria-selected="${tab === 'endpoints'}">⚙️ Configure <small>${eps.length}</small></button>${SDT.isPrep && SDT.isPrep() ? '' : `<button type="button" role="tab" class="${tab === 'help' ? 'on' : ''}" data-aptab="help" aria-selected="${tab === 'help'}">🛟 Help</button>`}</div>`;
    if (tab === 'screens') return screens(ui, ac, ctx, bar, tabs);
    if (tab === 'help') return { phone: `<div class="ap-phone"><div class="ap-screen">${bar}${tabs}${helpTab(ui, ac, ctx)}</div></div>`, wire: 'show here.' };
    /* An endpoint is built here and used on its screens: a link back to each screen it serves
       (or the one it was started from), never a second way to use it. */
    mode = 'build';
    const forFids = ep ? [...new Set((ac ? ac.ops.filter(o => ac.served[o.id] === sel).map(o => o.fid) : []).concat(ep.fid && !(ac && ac.ops.some(o => ac.served[o.id] === sel)) ? [ep.fid] : []))].filter(f => E.buildable(L, S).includes(f)) : [];
    const seg = ep ? `<div class="ap-for">${forFids.length ? `<span>${ac && ac.ops.some(o => ac.served[o.id] === sel) ? 'Used on' : 'For'}</span>${forFids.map(f => `<button type="button" class="ap-forb" data-apback="${f}">📱 ${esc((L.features.find(x => x.id === f) || {}).title || f)} ↩</button>`).join('')}` : '<span>No screen uses it yet</span>'}</div>` : '';
    /* The app's home screen is the endpoint list, top to bottom. Tapping one opens it in place
       (Build it or Use it); Save closes it. ＋ at the bottom is the only way to add one. */
    const title = (x, k) => { const op = /^(Endpoint|Method) \d+$/.test(x.name) && ac && x.res ? ac.ops.find(o => ac.served[o.id] === k) : null; return op ? cap(op.need.replace(/^[A-Z][a-z]+ (?=[a-z])/, '')) : x.name; };
    const addBtn = `<button type="button" class="ap-addrow ${eps.length ? '' : 'first'}" data-awnew="1">＋ Add an endpoint ${SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`)}</button>`;
    /* Core entities arrive as the API's resources (Dec 3): each with its path and the data targets it carries. */
    const ents = E.ents(L, S), resStrip = ents.length && !(SDT.isPrep && SDT.isPrep()) ? `<div class="ap-res" role="group" aria-label="Resources, from your core entities"><div class="ap-resh">Resources <small>from your core entities</small></div><div class="ap-resl">${ents.map(e => { const ns = SDT.carry.entNfrs(L, S, e.id), used = eps.some(x => x.res === e.id); return `<span class="ap-r ${used ? 'used' : ''}" data-res="${esc(e.id)}"${SDT.carry && SDT.carry.vt ? ` style="view-transition-name:${SDT.carry.vtName(e.id)}"` : ''}><b>${esc(E.entName(L, S, e.id))}</b><code>/${esc(E.table(L, S, e.id))}</code>${ns.map(x => `<i title="${esc(x.q.name)} ${esc(x.target)}">${SDT.icon(x.q.icon || 'check', 11)} ${esc(x.target)}</i>`).join('')}${used ? '<em>✓ in use</em>' : ''}</span>`; }).join('')}</div></div>` : '';
    /* The API style is a setting of the app (Dec 5), not a gate before it: the entities arrive as resources first, then
       you choose how apps call them. Nothing is preselected until you choose; switching later keeps both sets. */
    const pk = picked(S), stNow = pk ? E.apiStyle(S) : null, A = L.api.styles;
    const sb = (k, t, pro, con, ex) => `<button type="button" class="ap-sty ${stNow === k ? 'on' : ''}" data-apstyle="${k}" aria-pressed="${stNow === k}"><b>${t}</b><code>${esc(ex)}</code><span class="pro">+ ${pro}</span><span class="con">− ${con}</span>${SDT.gameOnly(`<small>${A[k].epDays} day per endpoint</small>`)}</button>`;
    const styleRow = SDT.isPrep && SDT.isPrep() ? '' : `<div class="ap-style ${pk ? '' : 'ask'}" id="ap-style" role="group" aria-label="API style"><div class="ap-resh">API style <small>${pk ? 'how apps call your resources · switch any time, nothing is lost' : 'choose how apps call your resources'}</small></div><div class="ap-styl">${sb('rest', 'REST', 'Browsers, CDNs and every developer understand it. Reads can be cached at the edge.', 'More to design: paths, verbs and status codes.', 'GET /trips/{id}')}${sb('rpc', 'RPC (gRPC)', 'Typed methods from one contract: quicker to build.', 'Every call is a POST: CDNs cannot cache reads; browsers need gRPC-Web.', 'Rides.GetTrip(id)')}</div><details class="ap-stw"><summary>Which one?</summary><p>Who calls it? Browsers, phones, partners and CDNs in the path: REST. Your own services calling each other, where speed and typed contracts matter most: RPC. Real systems often use REST outside and RPC inside.</p></details></div>`;
    const shell = (pane, wire) => ({ phone: `<div class="ap-phone"${SDT.carry && SDT.carry.vt ? ' style="view-transition-name:vt-flow"' : ''}><div class="ap-screen">${bar}${tabs}<div class="ap-list">${resStrip}${styleRow}${eps.map((x, k) => {
        const open = k === sel && expanded;
        return `<div class="ap-ep ${open ? 'open' : ''}"><button type="button" class="ap-row" data-awsel="${k}" aria-expanded="${open}"><span class="ap-vb v-${isRpc(x) ? 'RPC' : x.verb}">${isRpc(x) ? 'RPC' : x.verb}</span><span class="t"><b>${esc(title(x, k))}</b><code>${esc(E.epLine(L, x) || 'no path yet')}</code></span><span class="chev">${open ? '▾' : '▸'}</span></button>${open ? `${seg}<div class="ap-pane ${mode === 'build' || !x.res ? 'build' : ''}">${mode === 'build' || !x.res ? editor(ui, ac) : pane}</div><div class="ap-save"><button type="button" class="btn primary" data-awsave="1">✓ Save</button><small>Everything saves as you go. Save closes it.</small></div>` : ''}</div>`;
      }).join('')}${eps.length ? '' : `<div class="ap-idle"><span class="big">📱</span>Your app does nothing yet. Every screen needs an endpoint behind it.</div>`}${addBtn}</div></div></div>`, wire: `<div class="ap-wire">${wire}</div>` });
    const hood = `<div class="ap-wh">Under the hood</div><p>The request your app sends, the reply that comes back, and every step your endpoint runs show here.</p>`;
    if (!ep) return shell('', hood);
    if (!ep.res) return shell('', hood);
    const rows = E.buildable(L, S).flatMap(f => W.checks(ui, ac, f, !['unrun', 'stale'].includes(ctx.rState(ui, f)))).filter(r => r.i === sel);
    const plain = { id: '_plain', i: sel, kind: 'plain', name: `Use ${ep.name}`, s: 'pass', why: 'A request as the app would send it' };
    const list = rows.length ? rows : [plain], cur = list.find(r => r.id === conRow) || null;
    const who = r => PEOPLE[r.kind] || PEOPLE.plain;
    let wire = null;
    if (cur) { const c = { i: cur.i, code: isRpc(ep) ? 200 : (respOf(ep).success || 200), line: E.epLine(L, ep) }; wire = SDT.apiWire(ui, c); }
    const st = cur ? steps(ui, ep) : [];
    return shell(`<div class="ap-acts">${list.map(r => `<button type="button" class="ap-act ${cur && cur.id === r.id ? 'on' : ''} ${r.s}" data-awcon="${esc(r.id)}"><span class="who">${who(r)[0]}</span><span>${esc(r.name)}</span><span class="go">${cur && cur.id === r.id ? '↻' : '▶'}</span></button>`).join('')}</div>
          ${cur ? appForm(wire, sending === cur.id) : ''}${cur && sending === cur.id ? `<div class="ap-send"><div class="lane"><span class="dev">📱</span><span class="trk"><span class="pk">✉️</span></span><span class="srv">🖥️</span></div><b>Sending <code>${esc(String(wire.req).split('\n')[0])}</code></b><span class="dots"><i></i><i></i><i></i></span></div>` : cur ? `<div class="ap-out" data-k="${esc(cur.id)}">${screen(ui, ep, cur, wire)}</div>` : `<div class="ap-idle"><span class="big">👆</span>${rows.length ? 'Tap something to do in the app. Each one is a check this endpoint answers.' : 'This endpoint answers no call yet. Try it anyway.'}</div>`}`,
      cur ? `<div class="ap-wh">${who(cur)[0]} ${esc(who(cur)[1])} → ${esc(ep.name)}</div><div class="w-io"><div class="w-req"><small>Request</small><pre>${esc(wire.req)}</pre></div><div class="w-res"><small>Response</small>${sending === cur.id ? '<p class="ap-wait">waiting for the reply…</p>' : `<b class="jcode">${esc(wire.head)}</b><pre>${esc(wire.body)}</pre>`}</div></div>${sending !== cur.id && st.length ? `<small class="ap-rl">What ran</small><ol class="aw-run">${st.map((x, k) => `<li style="--k:${k}">${x.t}</li>`).join('')}</ol>` : ''}` : hood);
  }
  W.reqCard = (ui, ac, fid, ctx) => {
    const L = ui.L, S = ui.S, f = L.features.find(x => x.id === fid) || {}, st = ctx.rState(ui, fid), ran = !['unrun', 'stale'].includes(st), must = !!(S.api.must || {})[fid];
    const rows = W.checks(ui, ac, fid, ran), pass = rows.filter(r => r.s === 'pass').length, bad = rows.some(r => r.s === 'fail');
    /* Calls of this requirement that no endpoint answers yet: the button to build one leads when there are any. */
    const open = ac ? ac.ops.filter(o => o.fid === fid && !(o.optional) && ac.served[o.id] == null).length : 0;
    const tag = !ran ? (bad ? 'bad' : 'part') : st === 'verified' ? 'ok' : st === 'risky' ? 'part' : 'bad';
    return `<section class="panel aw-req t-${tag}" id="rq-${fid}" data-rid="${fid}">
      <div class="aw-rh">${SDT.icon(f.icon || 'spark', 18)}<div><small>Functional requirement</small><b>${esc(f.title)}</b><span class="fine">${SDT.esc(SDT.word('Many'))} should be able to ${esc(f.fr)}</span></div><span class="aw-tag ${tag}">${pass}/${rows.length}${ran ? '' : ' · run it to check more'}</span></div>
      <ul class="aw-checks-l">${rows.map(r => `<li class="${r.s} k-${r.kind}"><button type="button" class="aw-row" data-awtry="${esc(r.id)}"><span class="ic">${r.s === 'pass' ? '✓' : r.s === 'warn' ? '!' : '✗'}</span><span class="nm"><b>${esc(r.name)}</b><small>${esc(r.why)}</small></span><span class="go">${r.i != null ? 'Try it in the app ▸' : openRow === r.id ? '▾' : 'Send ▸'}</span></button>${r.i != null && S.api.eps[r.i] ? `<button type="button" class="aw-eplink" data-awopen="${r.i}" title="Open this endpoint in the app"><span class="ap-vb v-${isRpc(S.api.eps[r.i]) ? 'RPC' : E.normEp(S.api.eps[r.i]).verb}">${isRpc(S.api.eps[r.i]) ? 'RPC' : E.normEp(S.api.eps[r.i]).verb}</span><code>${esc(E.epLine(L, S.api.eps[r.i]))}</code><span>${esc(S.api.eps[r.i].name)} ↗</span></button>` : ''}${openRow === r.id && r.i == null ? sent(ui, r) : ''}</li>`).join('')}</ul>
      <div class="srow-act">
        <button type="button" class="btn small runone" data-rrun="${fid}">▶ ${ran ? 'Run it again' : 'Run this requirement'} <span class="cost">${SDT.checkCost(L, 1)}</span></button>
        <button type="button" class="btn small ${open ? 'primary' : ''} aw-newfor" data-awnewfor="${fid}">＋ Build an endpoint for this ${SDT.gameOnly(`<span class="cost">+${L.api.styles.rest.epDays}d</span>`)}</button></div></section>`;
  };
  /* The app's Help tab (Dec 3): checking everything at once, priced against verifying screen by screen,
     and the Stuck? help. Nothing here shows what Verify on a screen does not; the choice is price. */
  function helpTab(ui, ac, ctx) {
    const L = ui.L, S = ui.S, fids = ctx.reqs(ui), n = fids.length, v = L.validate || {}, o = v.one || {}, f = v.fail || {}, pn = E.pen(L), r2 = x => Math.round(x * 100) / 100;
    const ok = fids.filter(x => ['verified', 'risky'].includes(ctx.rState(ui, x))).length;
    const failOne = r2(Math.max(0, (f.days || o.days || 0) - (o.days || 0)) * pn), failAll = r2((f.perItem || 0) * pn);
    const lab = { verified: '✓ works', risky: '⚡ works, with risks', breaks: '✗ breaks', stale: '↻ changed since', unrun: '· not run' };
    const all = n ? `<section class="aph aph-all"><h4>✅ Verify every screen at once</h4>
      <p>The same check as <b>Verify</b> on each screen, all in one go. <b>${ok} of ${n}</b> verified now.</p>
      <table class="aph-cmp"><thead><tr><th></th><th>All at once</th><th>One at a time</th></tr></thead><tbody>
        <tr><th scope="row">Price for ${n} screen${n === 1 ? '' : 's'}</th><td>${SDT.money(v.cost || 0)} · ${v.days || 0}d</td><td>${SDT.money(n * (o.cost || 0))} · ${r2(n * (o.days || 0))}d</td></tr>
        <tr><th scope="row">Each screen that breaks adds</th><td>+${failAll}d</td><td>+${failOne}d</td></tr></tbody></table>
      <p class="fine">All at once is cheaper in time when several screens break${n * (o.cost || 0) > (v.cost || 0) ? ', and cheaper in money here' : ''}. One at a time lets you fix as you go${n * (o.cost || 0) < (v.cost || 0) ? ' and costs less money here' : ''}. Either way, screens that work are proven and build faster.</p>
      <button type="button" class="btn primary" data-run="1">▶ Verify all ${n} screen${n === 1 ? '' : 's'} <span class="cost">${SDT.checkCost(L, 0, true)}</span></button>
      ${fids.some(x => ctx.rState(ui, x) !== 'unrun') ? `<ul class="aph-res">${fids.map(x => { const st = ctx.rState(ui, x); return `<li class="st-${st}"><button type="button" class="lnk" data-aphgo="${esc(x)}">📱 ${esc((L.features.find(y => y.id === x) || {}).title || x)}</button><span>${lab[st]}</span></li>`; }).join('')}</ul>` : ''}</section>` : '';
    return `<div class="ap-helptab">${all}${help(ui, ac, true)}</div>`;
  }
  /* Stuck? A senior engineer's review (nudges, not answers), or hand the API to an agency. */
  function help(ui, ac, inApp) {
    const L = ui.L, S = ui.S, H = E.apiHelp(L), notes = S.api.reviewNotes;
    if (SDT.isPrep && SDT.isPrep()) return '';
    return `<section class="${inApp ? 'aph' : 'panel'} aw-help">${inApp ? `<h4>🙋 Stuck?</h4><p class="fine">Help costs money and days.</p>` : `<h2>${SDT.icon('search', 18)} Stuck? <small>help costs money and days</small></h2>`}
      <div class="aw-helpbtns"><button type="button" class="btn" data-awreview="1">Ask a senior engineer to review it <span class="cost">${SDT.money(H.review.cost)} · +${H.review.days}d</span></button>
      <button type="button" class="btn ghost" data-awoutsource="1" ${E.outsourced(S) ? 'disabled' : ''}>${E.outsourced(S) ? 'Outsourced' : 'Outsource the whole API'} <span class="cost">${SDT.money(H.outsource.cost)} · +${H.outsource.days}d · max ★★</span></button></div>
      ${notes ? `<div class="aw-notes"><b>Review notes</b> <span class="fine">(as of when you asked)</span><ol>${notes.length ? notes.map(x => `<li>${esc(x)}</li>`).join('') : '<li>Nothing to flag. It looks solid.</li>'}</ol></div>` : ''}
      <p class="fine">A review points at problems and how they are usually solved; it never builds anything. Outsourcing replaces your endpoints with a working API built by someone else: it costs more, and someone else’s design tops out at two stars.</p></section>`;
  }
  function reviewNotes(ui, ac) {
    const L = ui.L, ft = id => (L.features.find(f => f.id === id) || {}).title || id, out = [];
    (ac ? ac.issues : []).filter(x => x.sev === 'break').forEach(x => {
      const op = ac.ops.find(o => o.id === x.op);
      out.push(op && x.i == null ? `${ft(op.fid)}: nothing answers “${op.need.toLowerCase()}”. Ask which entity it is about, whether it reads or changes it, and whether it is one item or the whole collection.` : `${op ? ft(op.fid) + ': ' : ''}${cap(clean(x.text))}`);
    });
    (ac ? ac.issues : []).filter(x => x.sev === 'risk').forEach(x => { const op = ac.ops.find(o => o.id === x.op); out.push(`${op ? ft(op.fid) + ': ' : ''}${cap(clean(x.text))}`); });
    E.buildable(L, ui.S).forEach(fid => W.checks(ui, ac, fid, false).filter(r => r.kind === 'body' && r.s === 'fail').forEach(r => out.push(`${ft(fid)}: ${r.name.toLowerCase()} fails. ${r.why}.`)));
    (ac ? ac.issues : []).filter(x => x.sev === 'waste').forEach(x => out.push(clean(x.text)));
    return out.slice(0, 5);
  }
  W.html = (ui, ac, ctx) => {
    const S = ui.S, eps = S.api.eps;
    if (sel >= eps.length) sel = Math.max(0, eps.length - 1);
    eps.forEach((ep, i) => dress(ui, ep, i + 1));
    const fids = ctx.reqs(ui);
    return `<section class="panel aw-wb" id="goalboard"><h2>${SDT.icon('phone', 18)} Your API <small>${eps.length} endpoint${eps.length === 1 ? '' : 's'}${SDT.gameOnly(` · ${E.endpointDays(ui.L, S)} days`)} · everything is live, nothing to save</small></h2>
      ${(() => { const a = appConsole(ui, ac, ctx);
        /* Everything lives in the app (bigger, one column). The raw request, reply and steps fold away inside it,
           under the screen, only once something has been sent; the room outside keeps the story. */
        let phone = a.phone; const sent = !/show here\./.test(a.wire);
        if (sent && phone.endsWith('</div></div>')) { let open = false; try { open = localStorage.getItem('sdt.apHood') === '1'; } catch (e) { /* fine */ }
          phone = phone.slice(0, -12) + `<details class="ap-hood"${open ? ' open' : ''}><summary>🔧 Under the hood <small>the raw request, the reply and every step your endpoint runs</small></summary>${a.wire}</details></div></div>`; }
        return `<div class="aw-cols2 one"><div class="aw-appcol">${phone}</div></div>`; })()}</section>
      `;
  };

  /* ---------- input ---------- */
  function touch(ui, root, redraw, hit) { const ep = ui.S.api.eps[sel]; if (ep) settle(ui, ep); ui.save(); redraw(); if (hit) ui.refresh(hit); }
  function send(ui, root, redraw, id) {
    conRow = id; sending = id; openRow = null; SDT.sound.play('whoosh'); redraw();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      if (sending !== id) return; sending = null; redraw();
      const out = root.querySelector('.ap-out'); if (!out) return;
      const bad = out.querySelector('.ap-err') || out.querySelector('.ap-warn.bad'), r = out.getBoundingClientRect();
      SDT.sound.play(bad ? 'error' : 'coin');
      if (bad) { const ph = root.querySelector('.ap-phone'); if (ph) { ph.classList.remove('ap-buzz'); void ph.offsetWidth; ph.classList.add('ap-buzz'); } return; }
      if (still) return;
      const cx = r.left + r.width / 2, cy = r.top + 30;
      for (let i = 0; i < 16; i++) { const p = document.createElement('i'), a = Math.PI * (1.1 + Math.random() * .8), d = 50 + Math.random() * 60; p.className = 'tspark'; p.style.cssText = `left:${cx + (Math.random() - .5) * 120}px;top:${cy}px;background:${['#ffd166', '#2e9e6a', 'var(--accent)', '#1e88e5'][i % 4]}`; document.body.appendChild(p); p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) rotate(${Math.random() * 360}deg) scale(.4)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => p.remove(); }
    }, still ? 150 : 1500);
  }
  /* Entities → API hand-off. */
  /* Entities → API hand-off (Dec 4): the entities glide off the blueprint into the app's Resources. */
  W.carryIn = (root, ui, redraw) => {
    const L = ui.L, S = ui.S, ents = E.ents(L, S); if (!ents.length) return;
    SDT.carry.flow({
      before: () => { tab = 'endpoints'; redraw(); const r = root.querySelector('.ap-res'); if (r) { r.classList.add('cr-wait'); r.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } },
      items: ents.map(e => ({ key: e.id, html: `<b>${esc(E.entName(L, S, e.id))}</b><code>/${esc(E.table(L, S, e.id))}</code>`, to: () => root.querySelector(`.ap-res [data-res="${CSS.escape(e.id)}"]`) })),
      after: () => { const r = root.querySelector('.ap-res'); if (r) { r.classList.remove('cr-wait'); r.classList.add('cr-land'); } } });
  };
  W.click = (e, ui, root, redraw) => {
    const g = q => e.target.closest(q), S = ui.S, ep = S.api.eps[sel], hit = g('button') ? g('button').getBoundingClientRect() : null;
    if (g('[data-awsel]')) { const k = +g('[data-awsel]').dataset.awsel; if (k === sel && expanded) expanded = false; else { sel = k; expanded = true; tray = false; openRow = null; conRow = null; } SDT.sound.play('click'); redraw(); return true; }
    if (g('[data-awsave]')) { const ep = S.api.eps[sel]; if (ep) settle(ui, ep); ui.save(); expanded = false; tray = false; SDT.sound.play('coin'); if (backTo) { tab = 'screens'; openReq = backTo; backTo = null; conRow = null; } ui.say(`${ep ? ep.name : 'Endpoint'} saved.`, 'happy'); redraw(); return true; }
    if (g('[data-aphgo]')) { tab = 'screens'; openReq = g('[data-aphgo]').dataset.aphgo; conRow = null; SDT.sound.play('click'); redraw(); return true; }
    if (g('[data-apstyle]')) {
      const k = g('[data-apstyle]').dataset.apstyle, was = picked(S);
      if (was && k === E.apiStyle(S)) return true;
      if (k !== E.apiStyle(S)) { const stash = S.api.stash || {}; stash[E.apiStyle(S)] = S.api.eps; S.api.eps = stash[k] || []; delete stash[k]; S.api.stash = stash; sel = -1; expanded = false; }
      S.api.style = k; S.api.picked = true; SDT.sound.play('pop');
      ui.say(k === 'rpc' ? 'RPC it is. Quick to build. Hope the CDN does not miss you.' : 'REST it is. The web speaks it fluently.', 'happy', 'eng2');
      ui.save(); redraw(); ui.refresh(hit); return true;
    }
    if ((g('[data-awnew]') || g('[data-awnewfor]')) && !picked(S)) {
      /* Endpoints need a style first: the app opens its setting and asks. */
      tab = 'endpoints'; SDT.sound.play('error'); redraw();
      const r = root.querySelector('#ap-style'); if (r) { r.classList.remove('nudge'); void r.offsetWidth; r.classList.add('nudge'); r.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
      ui.say('First choose the API style in Configure: REST or RPC.', 'idle', 'eng2');
      return true;
    }
    if (g('[data-aptab]')) { tab = g('[data-aptab]').dataset.aptab; SDT.sound.play('click'); redraw(); return true; }
    if (g('[data-apreq]')) { const f = g('[data-apreq]').dataset.apreq; openReq = openReq === f ? null : f; conRow = null; SDT.sound.play('click'); redraw(); const el = root.querySelector(`#rq-${CSS.escape(f)}`); if (el && openReq) el.scrollIntoView({ block: 'nearest' }); return true; }
    if (g('[data-awepreview]')) {
      const ep = S.api.eps[sel]; if (!ep) return true;
      S.api.epReviews = E.apiEpReviews(S) + 1; ep.reviewNotes = epNotes(ui, E.apiCheck(ui.L, S), ep, sel);
      SDT.sound.play('pop'); ui.save(); redraw(); ui.refresh(hit);
      ui.say(ep.reviewNotes.length ? `${ep.reviewNotes.length} thing${ep.reviewNotes.length === 1 ? '' : 's'} on ${ep.name}. Start with the first.` : `${ep.name} looks fine to me.`, ep.reviewNotes.length ? 'idle' : 'happy', 'eng2');
      return true;
    }
    if (g('[data-awepsolve]')) {
      const ep = S.api.eps[sel], ac0 = E.apiCheck(ui.L, S), op = ep && solveTarget(ui, ac0, ep); if (!op) return true;
      const H = E.apiHelp(ui.L);
      ui.modal(`<h3>Have ${esc(ep.name)} configured for you?</h3><p>A senior engineer configures it so it answers “${esc(op.need.toLowerCase())}”.</p><p><b>${SDT.money(H.epSolve.cost)}</b> and <b>${H.epSolve.days} day</b>. Someone else’s design tops out at two stars for this level.</p>`, [{ label: 'Not now', value: false }, { label: 'Configure it', value: true, primary: true }]).then(okd => {
        if (!okd) return;
        const cands = ((ui.L.api.reference) || []).filter(r => r.fid === op.fid).map(r => JSON.parse(JSON.stringify(r))).map(x => E.apiStyle(S) === 'rpc' ? E.toRpc(x) : x);
        const fits = x => { const eps = S.api.eps.slice(); eps[sel] = x; const a = E.apiCheck(ui.L, Object.assign({}, S, { api: Object.assign({}, S.api, { eps }) })); return a && a.served[op.id] === sel; };
        const x = cands.find(fits) || cands[0]; if (!x) return;
        if (!isRpc(x)) x.segs = segsOf(ui.L, x); x.resp = respOf(x); x.out = E.normEp(x).verb === 'GET' ? ['id'].concat(fields(ui.L, S, x).slice(0, 3)) : E.normEp(x).verb === 'POST' ? ['id'] : [];
        x.name = ep.name; x.goal = op.id; x.fid = op.fid; x.solved = true;
        S.api.eps[sel] = x; S.api.epSolves = E.apiEpSolves(S) + 1;
        SDT.sound.play('coin'); ui.save(); redraw(); ui.refresh(hit);
        ui.say(`${ep.name} is configured. It works. It is not yours.`, 'idle', 'eng2');
      });
      return true;
    }
    if (g('[data-apback]')) { const f = g('[data-apback]').dataset.apback; tab = 'screens'; openReq = f; backTo = null; conRow = null; SDT.sound.play('click'); redraw(); const el = root.querySelector(`#rq-${CSS.escape(f)}`); if (el) el.scrollIntoView({ block: 'nearest' }); return true; }
    if (g('[data-apep]')) { sel = +g('[data-apep]').dataset.apep; backTo = openReq; tab = 'endpoints'; mode = 'build'; expanded = true; conRow = null; SDT.sound.play('click'); redraw(); return true; }
    /* From a requirement: a new endpoint aimed at it (its first unanswered call), opened in the app on Build it. */
    if (g('[data-awnewfor]')) {
      const fid = g('[data-awnewfor]').dataset.awnewfor, ac = E.apiCheck(ui.L, S), want = g('[data-awnewfor]').dataset.awop;
      const op = ac && (ac.ops.find(o => o.id === want && ac.served[o.id] == null) || ac.ops.find(o => o.fid === fid && ac.served[o.id] == null && draftFor(S, o) < 0));
      const k0 = draftFor(S, op); if (k0 >= 0) { sel = k0; tab = 'endpoints'; mode = 'build'; expanded = true; backTo = fid; SDT.sound.play('click'); redraw(); return true; }
      const ep = W.blank(ui, S.api.eps.length + 1); ep.fid = fid; if (op) ep.goal = op.id;
      S.api.eps.push(ep); sel = S.api.eps.length - 1; tray = true; mode = 'build'; expanded = true; tab = 'endpoints'; backTo = fid; SDT.sound.play('pop'); ui.save(); redraw(); ui.refresh(hit);
      const app = root.querySelector('.aw-appcol') || root.querySelector('#goalboard'); if (app) app.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      ui.say(`New endpoint for ${(ui.L.features.find(f => f.id === fid) || {}).title || 'this requirement'}${op ? `: it should answer “${op.need.toLowerCase()}”` : ''}.`, 'idle', 'eng1');
      return true;
    }
    if (g('[data-awnew]')) { tab = 'endpoints'; S.api.eps.push(W.blank(ui, S.api.eps.length + 1)); sel = S.api.eps.length - 1; tray = true; mode = 'build'; expanded = true; SDT.sound.play('pop'); ui.save(); redraw(); ui.refresh(hit); const ed = root.querySelector('#aw-ed'); if (ed && ed.getBoundingClientRect().top > innerHeight - 120) ed.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return true; }
    if (g('[data-awtray]')) { tray = g('[data-awtray]').dataset.awtray === '1'; redraw(); return true; }
    if (g('[data-awtile]') && ep) { ep.segs = (ep.segs || []).concat([g('[data-awtile]').dataset.awtile]); SDT.sound.play('click'); touch(ui, root, redraw); return true; }
    if (g('[data-awseg]') && ep) { ep.segs.splice(+g('[data-awseg]').dataset.awseg, 1); SDT.sound.play('click'); touch(ui, root, redraw); return true; }
    if (g('[data-awcode]')) {
      /* One code per situation: tapping a code turns it on (replacing another code for the same situation) or off. */
      const ep = S.api.eps[sel], c = +g('[data-awcode]').dataset.awcode, sl = slotOf(c); if (!ep || !sl) return true; if (sl === 'success') ep.codeSet = true;
      ep.resp = Object.assign({}, respOf(ep)); if (ep.resp[sl] === c) delete ep.resp[sl]; else ep.resp[sl] = c;
      SDT.sound.play('click'); touch(ui, root, redraw); return true;
    }
    if (g('[data-awmode]')) { mode = g('[data-awmode]').dataset.awmode; SDT.sound.play('click'); redraw(); return true; }
    if (g('[data-awcon]')) { mode = 'use'; expanded = true; send(ui, root, redraw, g('[data-awcon]').dataset.awcon); return true; }
    /* A check with an endpoint runs in the app: the app opens that endpoint on Use it and shows the reply there. */
    const toApp = () => requestAnimationFrame(() => { const el = root.querySelector('.ap-ep.open .ap-send, .ap-ep.open .ap-out') || root.querySelector('.ap-ep.open') || root.querySelector('.ap-phone'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    if (g('[data-awopen]')) { sel = +g('[data-awopen]').dataset.awopen; expanded = true; mode = 'build'; tray = false; SDT.sound.play('click'); redraw(); toApp(); return true; }
    if (g('[data-awtry]')) {
      const id = g('[data-awtry]').dataset.awtry, ac0 = E.apiCheck(ui.L, S);
      let fid = null, row = null; E.buildable(ui.L, S).some(f => { row = W.checks(ui, ac0, f, true).find(r => r.id === id); if (row) fid = f; return !!row; });
      tab = 'screens'; if (fid) openReq = fid;
      if (row && row.i != null) { sel = row.i; send(ui, root, redraw, id); toApp(); return true; }
      conRow = id; SDT.sound.play('error'); ui.say('That button is not configured yet: nothing to send.', 'idle', 'eng1'); redraw(); return true;
    }
    if (g('[data-awreview]')) {
      const H = E.apiHelp(ui.L);
      S.api.reviews = E.apiReviews(S) + 1; S.api.reviewNotes = reviewNotes(ui, E.apiCheck(ui.L, S));
      SDT.sound.play('pop'); ui.save(); redraw(); ui.refresh(hit);
      ui.say(S.api.reviewNotes.length ? `${S.api.reviewNotes.length} thing${S.api.reviewNotes.length === 1 ? '' : 's'} to look at. Start with the first.` : 'Honestly? This looks solid.', S.api.reviewNotes.length ? 'idle' : 'happy', 'eng2');
      return true;
    }
    if (g('[data-awoutsource]')) {
      const H = E.apiHelp(ui.L);
      ui.modal(`<h3>Outsource the API?</h3><p>An agency builds a working API for every requirement above the line, replacing your ${S.api.eps.length} endpoint${S.api.eps.length === 1 ? '' : 's'}.</p><p><b>${SDT.money(H.outsource.cost)}</b> and <b>${H.outsource.days} day${H.outsource.days === 1 ? '' : 's'}</b>. Someone else’s design: this level tops out at <b>two stars</b>.</p>`, [{ label: 'Keep building it myself', value: false, primary: true }, { label: 'Outsource it', value: true }]).then(ok => {
        if (!ok) return;
        S.api.outsourced = true;
        S.api.eps = E.refEps(ui.L, S).map(x => E.apiStyle(S) === 'rpc' ? E.toRpc(x) : x).map((x, i) => { x.name = `Endpoint ${i + 1}`; if (!isRpc(x)) x.segs = segsOf(ui.L, x); x.resp = respOf(x); x.out = E.normEp(x).verb === 'GET' ? ['id'].concat(fields(ui.L, S, x).slice(0, 3)) : E.normEp(x).verb === 'POST' ? ['id'] : []; return x; });
        sel = 0; tray = false; openRow = null;
        SDT.sound.play('coin'); ui.save(); redraw(); ui.refresh(hit);
        ui.say('The agency delivered. It works. It is not yours.', 'idle', 'eng2');
      });
      return true;
    }
    return false;
  };
  W.change = (e, ui, root, redraw) => {
    const t = e.target, d = t.dataset, ep = ui.S.api.eps[sel]; if (!ep) return false;
    if (d.awverb) { ep.verb = t.value; if (ep.verb === 'GET') { ep.idem = false; } }
    else if (d.awact) ep.action = t.value;
    else if (d.awgoal != null) { ep.goal = t.value || null; const op = ui.L.api.ops.find(o => o.id === ep.goal); if (op) ep.fid = op.fid; }
    else if (d.awres != null) ep.res = t.value || null;
    else if (d.awrule) ep[d.awrule] = t.checked;
    else if (d.awpage != null) ep.page = t.value || null;
    else if (d.awresp) { ep.resp = Object.assign({}, respOf(ep)); if (t.value) ep.resp[d.awresp] = +t.value; else delete ep.resp[d.awresp]; }
    else if (d.awbody) { ep.bodySet = true; const f = d.awbody; ep.body = t.checked ? (ep.body || []).concat([f]) : (ep.body || []).filter(x => x !== f); }
    else if (d.awout) { ep.outSet = true; const f = d.awout; ep.out = t.checked ? (ep.out || []).concat([f]) : (ep.out || []).filter(x => x !== f); }
    else return false;
    SDT.sound.play('click'); touch(ui, root, redraw);
    return true;
  };
  W.input = (e, ui) => {
    const t = e.target; if (!t.dataset.awname) return false;
    const ep = ui.S.api.eps[sel]; if (!ep) return true;
    ep.name = t.value.trim() || 'Endpoint ' + (sel + 1); ui.save();
    const b = document.querySelector(`[data-awsel="${sel}"] b`); if (b) b.textContent = ep.name;
    return true;
  };
  /* Drag tiles into the path and reorder them on a computer; taps do the same on phones. */
  let drag = null;
  W.dragstart = e => { const t = e.target.closest('[data-awtile],[data-awseg]'); if (!t) return; drag = t.dataset.awtile != null ? { tile: t.dataset.awtile } : { seg: +t.dataset.awseg }; e.dataTransfer.setData('text/plain', 'x'); };
  W.dragover = e => { if (drag && e.target.closest('[data-awdrop]')) { e.preventDefault(); e.target.closest('[data-awdrop]').classList.add('over'); } };
  W.drop = (e, ui, root, redraw) => {
    const box = e.target.closest('[data-awdrop]'); if (!drag || !box) return; e.preventDefault(); box.classList.remove('over');
    const ep = ui.S.api.eps[sel]; if (!ep) return; const segs = ep.segs = ep.segs || [];
    const at = e.target.closest('[data-awseg]'); let i = at ? +at.dataset.awseg : segs.length;
    if (drag.tile != null) segs.splice(i, 0, drag.tile); else { const [x] = segs.splice(drag.seg, 1); if (drag.seg < i) i--; segs.splice(i, 0, x); }
    drag = null; touch(ui, root, redraw);
  };
  W.select = i => { sel = i; };
})();
