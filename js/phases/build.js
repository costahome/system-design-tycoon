/* Phase 5: build the city. Place components on lots and connect them with roads. */
(function () {
  /* The site lead talks on the build site, not the CEO. */
  /* In the phone editor the room is out of sight, so the engineer's line also shows in the editor's bar. */
  const say = (ui, line, mood) => { ui.say(line, mood || 'idle', 'eng3'); const h = document.querySelector('.hedsay'); if (h) { h.textContent = line; h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash'); } };
  const E = SDT.engine;
  const quickMode = () => { try { return SDT.ui && SDT.ui.S && SDT.ui.mode() === 'quick'; } catch (e) { return false; } };
  let placing = null, moving = null, drawFid = null, head = null, drawLog = [], selected = null, roadSel = null, crewSel = false, nfrSel = null, tracing = null, traceView = null, loadMode = false, openReq = null, walking = null, editing = false, linkMode = false, reqMin = false, edFresh = false, edRoot = null, edUi = null, popHooked = false;
  /* The app in high-level design (Dec 3): open or not, its tab, which call of the screen you are linking, and where a component added from the app gets linked from. */
  let appOpen = false, appTab = 'screens', callIx = 0, linkAdd = null, coachOff = false;
  let flowFid = null, flowPick = null, flowPend = null;
  const game = () => SDT.config.focus !== 'coach';

  /* Trace a request: walk one endpoint through the city, hop by hop. */
  const key = ep => JSON.stringify(ep);
  function tracePanel(ui) {
    const L = ui.L, S = ui.S, eps = S.api.eps || [], done = (S.build.traced = S.build.traced || {});
    if (!eps.length) return '';
    const n = eps.filter(ep => done[key(ep)]).length;
    const tv = traceView;
    return `<section class="panel tracep"><h2>Trace a request <small>${n} of ${eps.length} walked · build one endpoint at a time</small></h2>
      <div class="seg loadseg" role="group" aria-label="Traffic"><button type="button" class="${loadMode ? '' : 'on'}" data-load="0">Normal day</button><button type="button" class="${loadMode ? 'on' : ''}" data-load="1">${SDT.icon('bolt', 13)} ${SDT.word('Peak')} (${E.W(L, S).dropX || 10}x)</button></div>
      <p class="fine">${loadMode ? `Same request, ${SDT.word('peak')} traffic: see what each hop does with the rush, and where it breaks.` : 'Pick an endpoint and follow it through your design, the way you would narrate it at the whiteboard.'}</p>
      <ul class="tlist">${eps.map((ep, i) => { const ok = done[key(ep)]; return `<li><button type="button" class="trbtn ${ok ? 'ok' : ''} ${tracing === i ? 'on' : ''}" data-trace="${i}">${SDT.icon(ok ? 'check' : 'globe', 13)} <code>${SDT.esc(E.epLine(L, ep))}</code></button></li>`; }).join('')}</ul>
      ${tv ? `<ol class="hops">${tv.hops.map((h, k) => `<li class="${h.warn ? 'warn' : ''} ${k < tv.shown ? 'on' : ''}">${SDT.esc(h.text)}${h.load ? `<span class="hload ${h.lwarn ? 'bad' : ''}">${SDT.icon('bolt', 11)} ${SDT.esc(h.load)}</span>` : ''}</li>`).join('')}${tv.shown >= tv.hops.length ? (!tv.ok ? `<li class="stuck on">${SDT.icon('x', 14)} <span>${SDT.esc(tv.why)}</span></li>` : tv.load && !tv.holds ? `<li class="stuck on">${SDT.icon('x', 14)} <span><b>${SDT.esc(tv.reply)}</b> after ${tv.ms} ms. ${SDT.esc(tv.verdict)}</span></li>` : `<li class="reply on">${SDT.icon('check', 14)} <span><b>${SDT.esc(tv.reply)}</b> in ${tv.ms} ms${tv.load ? ` · ${SDT.esc(tv.verdict)}` : ''}</span></li>${tv.risk ? `<li class="warn on">${SDT.esc(tv.risk)}</li>` : ''}`) : ''}</ol>` : ''}
    </section>`;
  }
  function runTrace(root, ui, i) {
    const L = ui.L, S = ui.S, t = E.trace(L, S, i, { load: loadMode });
    if (!t) return;
    tracing = i; traceView = Object.assign({}, t, { shown: 0 });
    const step = () => {
      if (!traceView || tracing !== i) return;
      traceView.shown++;
      const status = {}, roadStatus = {};
      traceView.hops.slice(0, traceView.shown).forEach(h => { status[h.id] = 'handled'; });
      traceView.roads.slice(0, Math.max(0, traceView.shown - 1)).forEach(([a, b]) => { roadStatus[a + '>' + b] = 'trace'; });
      draw(root, ui, { status, roadStatus });
      if (traceView.shown < traceView.hops.length) { SDT.sound.play('click'); setTimeout(step, 650); return; }
      if (t.ok && t.load) {
        if (!t.holds) { status[t.hops[t.hops.length - 1].id] = 'down'; draw(root, ui, { status, roadStatus }); SDT.sound.play('error'); say(ui, SDT.pick(['It buckles under the drop. Better to see it now.', 'Fans see a 503. Fix the bottleneck and try again.']), 'sweat'); }
        else { SDT.sound.play(t.risk ? 'click' : 'coin'); say(ui, t.risk ? 'It holds, but two fans can win the last pair. Look at Inventory.' : `Holds at ${t.load}x. Let them come.`, t.risk ? 'sweat' : 'happy'); }
        return;
      }
      if (t.ok) {
        const done = S.build.traced = S.build.traced || {}, first = !Object.keys(done).length;
        done[key(S.api.eps[i])] = true; ui.save();
        draw(root, ui, { status, roadStatus });
        SDT.sound.play('coin');
        const all = (S.api.eps || []).every(ep => done[key(ep)]);
        if (all) { SDT.sound.play('cheer'); ui.confetti(50); say(ui, 'Every endpoint walked end to end. You could narrate this in your sleep.', 'happy'); }
        else say(ui, first ? 'That is exactly how you walk an interviewer through a request.' : SDT.pick(['Clean path.', 'Request in, response out.', 'Another one walks.']), 'happy');
      } else { SDT.sound.play('error'); say(ui, 'Stuck. Build what is missing, then trace it again.', 'sweat'); }
    };
    step();
  }

  /* ---------- requirement walks (Game focus) ----------
     Hello Interview: go through each functional requirement and draw the path its
     calls take. The same requirement cards as the API step; Walk it is free and
     plays on the map; the peak walk is the paid check. */
  const reqs = ui => E.buildable(ui.L, ui.S).filter(fid => ui.L.api.ops.some(o => o.fid === fid));
  function wState(ui, fid) {
    const w = ((ui.S.build.walks || {})[fid]);
    if (!w) return 'todo';
    if (w.snap !== E.buildSnap(ui.L, ui.S)) return 'stale';
    return w.ok ? (w.peak ? 'peak' : 'ok') : 'bad';
  }
  const WLAB = { todo: ['Not walked', '#546e7a'], stale: ['Design changed: walk again', '#546e7a'], ok: ['Walked', '#2e7d32'], peak: ['Holds at the peak', '#2e7d32'], bad: ['Path breaks', '#c62828'] };
  function stepWire(ui, st) {
    const ep = ui.S.api.eps[st.i], code = E.isRpc(ep) ? 'OK' : ((ep.codes || [200]).find(c => c < 400) || 200);
    const w = SDT.apiWire ? SDT.apiWire(ui, { i: st.i, code, line: st.line, need: (st.op || {}).need }) : null;
    return w ? `<div class="rc-wire bw"><div class="w-io"><div class="w-req"><small>Request</small><pre>${SDT.esc(w.req)}</pre></div><div class="w-res"><small>Response</small><b class="jcode">${SDT.esc(w.head)}</b><pre>${SDT.esc(w.body)}</pre></div></div></div>` : '';
  }
  /* A requirement the blueprint cannot hold: say what to change, and one tap back to the blueprint, opened on it. */
  function modelFixBtn(ui, fid) {
    const mf = E.modelFix(ui.L, ui.S, fid);
    if (!mf || ui.S.refine) return '';
    return `<div class="wk-fix">${mf.fix ? `<p><b>To fix:</b> ${SDT.esc(mf.fix)}</p>` : ''}<button type="button" class="btn small" data-act="refine" data-fid="${SDT.esc(fid)}">${SDT.icon('refresh', 14)} Fix it in the blueprint <span class="cost">+¼–1d per change</span></button></div>`;
  }
  function reqCard(ui, fid) {
    const L = ui.L, S = ui.S, f = L.features.find(x => x.id === fid) || {}, eps = E.reqEndpoints(L, S, fid), st = wState(ui, fid), w = (S.build.walks || {})[fid];
    const open = openReq === fid, must = !!((S.api.must || {})[fid]), one = (L.validate || {}).one || {}, apiOk = (() => { const tr = (S.api.rtrace || {})[fid]; return tr && tr.ok; })();
    const fresh = w && st !== 'stale', lab = WLAB[st];
    const summary = fresh && w.ok ? `${w.steps.map(x => x.line).join(' · ')} · ${w.ms} ms` : fresh ? w.why : eps.length ? eps.map(i => E.epLine(L, S.api.eps[i])).join(' · ') : 'no endpoint in the API answers it';
    const body = open && fresh ? `<ol class="wk-hops">${w.steps.map(x => x.hops.map((h, k) => `<li class="${h.warn || h.lwarn ? 'warn' : ''}"><span class="n">${k + 1}</span><span>${SDT.esc(h.text)}${h.load ? `<em>${SDT.icon('bolt', 11)} ${SDT.esc(h.load)}</em>` : ''}</span></li>`).join('')).join('')}</ol>
        ${w.ok ? stepWire(ui, w.steps[w.steps.length - 1]) : `<p class="wk-why">${SDT.esc(w.why)}</p>${modelFixBtn(ui, fid)}`}
        ${w.ok ? `<p class="wk-ms">${w.peak ? SDT.esc(w.steps.map(x => x.verdict).filter(Boolean).join(' ')) : `p99 about ${w.ms} ms`}</p>` : ''}` : '';
    return `<section class="panel wcard w-${st} ${open ? 'open' : ''} ${walking === fid ? 'walking' : ''} ${E.pathMode(S) ? 'haspath' : ''}" id="wk-${fid}" data-wopen="${fid}" style="--rq:${SDT.reqColor(L, fid)}">
      <div class="rc-head">${SDT.icon(f.icon || 'spark', 18)}<div><small>Functional requirement · ${eps.length} endpoint${eps.length === 1 ? '' : 's'}${must ? ' · <b class="mustc">🔒 must ship (from API)</b>' : ''}${apiOk ? ' · API ✓' : ''}</small><b>${SDT.esc(f.title)}</b></div><span class="ss-st" style="background:${lab[1]};color:#fff">${lab[0]}</span></div>
      <div class="wk-sum ${fresh && !w.ok ? 'bad' : ''}">${SDT.esc(summary)}</div>
      ${(() => { const gs = E.gauges(L, S, E.evaluate(L, S)).filter(x => x.fid === fid); return gs.length ? `<div class="wk-nfr"><span class="wk-nfr-l">Non-functional</span>${gs.map(x => `<button type="button" class="nfrpin ${x.met ? 'ok' : 'miss'} ${nfrSel === x.cell ? 'on' : ''}" data-nfr="${x.cell}">${x.met ? '✓' : '✗'} ${SDT.esc(x.quality)} ${SDT.esc(x.target)} <b>${SDT.esc(x.actual)}</b></button>`).join('')}</div>` : ''; })()}
      ${body}
      <div class="srow-act">${walkBtns(ui, fid)}</div></section>`;
  }
  /* Game focus: everything about requirements lives on the map. A bar at the top left (how many are
     walked, the peak, a design review, open warnings) and, for the requirement you picked or walked,
     its card as an overlay with the request and reply, its non-functional pins and Walk buttons. */
  function mapBar(ui) {
    const L = ui.L, S = ui.S, fids = reqs(ui), sts = fids.map(f => wState(ui, f)), walked = sts.filter(x => x === 'ok' || x === 'peak').length, broke = sts.filter(x => x === 'bad').length;
    const c = nfrChips(ui)[0], ev = E.evaluate(L, S), rv = L.review || {}, warns = [];
    if (ev.shared.length) warns.push(['A database is shared by two services', 'Deploys get slower and riskier.']);
    if (ev.exposed) warns.push(['The client reaches a service or database directly', 'Put a gateway in front.']);
    if (ev.unjustified.length) warns.push([`${ev.unjustified.length} component${ev.unjustified.length > 1 ? 's do' : ' does'} nothing yet`, 'No requirement\'s path uses it.']);
    return `<div class="mapbar${SDT.fold.cls('mapbar')}" data-ovf="mapbar" role="group" aria-label="Requirements on the map">${SDT.fold.btn('mapbar', 'Status')}
      <span class="mb-chip mb-walked">${SDT.icon('person', 14)} <b>${walked} of ${fids.length}</b> walked${broke ? ` · <span class="mb-bad">${broke} break</span>` : ''}</span>
      <button type="button" class="mb-chip mb-peak ${c.ok ? 'ok' : 'miss'} ${nfrSel === 'peak' ? 'on' : ''}" data-nfr="peak" aria-pressed="${nfrSel === 'peak'}">${SDT.icon('bolt', 14)} ${SDT.esc(c.label)}: <b>${c.ok ? '✓' : '⚠'} ${SDT.esc(c.val)}</b></button>
      ${warns.map(([t, d]) => `<span class="mb-chip mb-warn" title="${SDT.esc(d)}">⚠ ${SDT.esc(t)}</span>`).join('')}
      ${SDT.isPrep() ? '' : `<button type="button" class="mb-chip mb-team ${crewSel ? 'on' : ''}" data-crewchip aria-pressed="${crewSel}">${SDT.icon('users', 14)} Team ${E.team(L, S).size}</button>`}
      ${SDT.isPrep() ? '' : `<button type="button" class="mb-chip review" data-review>${SDT.icon('search', 13)} Design review <span class="cost">${SDT.money(rv.cost || 1000)} · +${rv.days || 0.25}d · max ★★</span></button>`}
    </div>`;
  }
  function reqOverlay(ui) {
    if (!openReq || !reqs(ui).includes(openReq)) return '';
    /* On a phone the card folds while a walk plays, so the walk stays in view. */
    const reqMin0 = reqMin; reqMin = reqMin || (!!walking && phone());
    try {
    const f = ui.L.features.find(x => x.id === openReq) || {};
    return `<div class="reqov ${reqMin ? 'min' : ''}" role="region" aria-label="${SDT.esc(f.title || 'Requirement')}">
      <div class="reqov-ctl"><button type="button" class="x" data-reqmin="1" aria-label="${reqMin ? 'Show the card' : 'Fold the card'}" aria-expanded="${!reqMin}">${SDT.icon(reqMin ? 'chevron-down' : 'chevron-up', 14)}</button><button type="button" class="x" data-reqclose="1" aria-label="Close the card">${SDT.icon('x', 14)}</button></div>
      ${reqMin ? `<button type="button" class="reqov-t" data-reqmin="1" style="--rq:${SDT.reqColor(ui.L, openReq)}"><i></i>${SDT.esc(f.title || '')} · ${SDT.esc(walking === openReq ? 'walking…' : WLAB[wState(ui, openReq)][0])}</button>` : reqCard(ui, openReq)}
    </div>`;
    } finally { reqMin = reqMin0; }
  }
  function walkPanel(ui) {
    const fids = reqs(ui), sts = fids.map(f => wState(ui, f)), walked = sts.filter(x => x === 'ok' || x === 'peak').length, broke = sts.filter(x => x === 'bad').length;
    const must = Object.keys(ui.S.api.must || {}).filter(f => fids.includes(f)).length;
    /* The requirement cards fold away (remembered), leaving one line with the count. */
    const folded = (() => { try { return localStorage.getItem('sdt.hldReqsFolded') === '1'; } catch (e) { return false; } })();
    const sum = `${walked} of ${fids.length} walked${broke ? ` · ${broke} path${broke === 1 ? '' : 's'} break` : ''}${must ? ` · 🔒 ${must} must-ship from API` : ''}`;
    const fold = `<button type="button" class="btn small ghost reqfold" data-reqfold="${folded ? 0 : 1}" aria-expanded="${!folded}">${SDT.icon(folded ? 'chevron-down' : 'chevron-up', 14)} ${folded ? 'Show' : 'Hide'} requirements</button>`;
    if (folded) return `<section class="panel wkhead folded"><h2>${SDT.icon('person', 18)} Functional requirements <small>${sum}</small></h2>${fold}</section>`;
    return `<section class="panel wkhead"><h2>${SDT.icon('person', 18)} Walk each requirement <small>${sum}</small></h2>${fold}
      <p class="fine">Hello Interview: go through each functional requirement and draw the path its calls take. Tap a customer on the map to walk their requirement (free), or check it at the ${SDT.word('peak')} (paid). Each card shows its non-functional requirements: tap one to see it on the map.</p>
      ${(() => { const c = nfrChips(ui)[0]; return `<button type="button" class="peakrow ${c.ok ? 'ok' : 'miss'} ${nfrSel === 'peak' ? 'on' : ''}" data-nfr="peak">${SDT.icon('bolt', 14)} <span>${SDT.esc(c.label)} on launch day</span><b>${c.ok ? '✓' : '⚠'} ${SDT.esc(c.val)}</b><small>${nfrSel === 'peak' ? 'Hide' : 'Show on the map'}</small></button>`; })()}
      ${helpBtn(ui)}</section>
      ${fids.map(f => reqCard(ui, f)).join('')}`;
  }
  /* Animate the walk on the map, endpoint by endpoint, then record it. */
  function walk(root, ui, fid, peak) {
    const L = ui.L, S = ui.S, r = E.walkReq(L, S, fid, { load: peak });
    if (peak) { S.build.peakRuns = (S.build.peakRuns || 0) + 1; if (!r.ok) S.build.failRuns = (S.build.failRuns || 0) + 1; ui.refresh(); }
    S.build.walks = Object.assign({}, S.build.walks, { [fid]: Object.assign({ snap: E.buildSnap(L, S) }, r) });
    if (r.ok) { const done = S.build.traced = S.build.traced || {}; r.steps.forEach(x => { done[key(S.api.eps[x.i])] = true; }); }
    openReq = fid; reqMin = false; walking = fid; tracing = null; traceView = null; ui.save();
    const hops = r.steps.flatMap(x => x.hops.map(h => ({ h, roads: x.roads }))), quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let k = 0;
    const status = {}, roadStatus = {};
    /* While walking, the map shows only this requirement's route, and nothing else moves. */
    const wo = () => ({ status, roadStatus, drawFid: fid, walking: true, noDoors: appOn(ui) });
    draw(root, ui, wo());
    /* Phones: frame the route in the space above the step card, so every stop is on screen. */
    if (phone()) { const sv = root.querySelector('#board svg.board'); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      if (sv) sv.querySelectorAll(`.bldg.onpath, .bldg[data-id="internet"]`).forEach(el => { try { const bb = el.getBBox(); x0 = Math.min(x0, bb.x); y0 = Math.min(y0, bb.y); x1 = Math.max(x1, bb.x + bb.width); y1 = Math.max(y1, bb.y + bb.height); } catch (er) { /* fine */ } });
      if (x1 > x0) { const asp = SDT.board.aspect || 1.6, bw = x1 - x0 + 70, bh = y1 - y0 + 70, w = Math.max(300, bw, bh / (0.56 * asp)), h = w * asp;
        SDT.board.view = { x: (x0 + x1) / 2 - w / 2, y: y0 - 35 - h * 0.1, w, h }; refreshCam(root, ui); } }
    /* The walker is the customer who wants this requirement (same look as in the queue). They walk the roads
       hop by hop and say what is happening to them; the technical line sits under their words. */
    const zone = root.querySelector('.board-zone'), guide = document.createElement('div');
    const inq = E.buildable(L, S).filter(x => E.inScope(S, x)), ci = Math.max(0, inq.indexOf(fid));
    const PC = ['#ef6c8a', '#42a5f5', '#66bb6a', '#ffa726', '#ab47bc', '#26c6da', '#8d6e63', '#ffca28'], SK = ['#ffd7b0', '#e0ac69', '#c68a5c', '#8d5a3b', '#f1c9a5'];
    let face = mood => `<svg viewBox="-12 -16 24 32" width="34" height="46" aria-hidden="true"><ellipse cx="0" cy="13" rx="8" ry="2.6" fill="rgba(0,0,0,.25)"/><rect x="-7" y="-1" width="14" height="13" rx="5" fill="${PC[(ci + 2) % 8]}"/><circle cx="0" cy="-6" r="6" fill="${SK[ci % 5]}"/><circle cx="-2" cy="-6.5" r=".9" fill="#2b2b2b"/><circle cx="2" cy="-6.5" r=".9" fill="#2b2b2b"/>${mood === 'happy' ? '<path d="M-2.4 -3.6 q2.4 2.2 4.8 0" stroke="#2b2b2b" stroke-width="1" fill="none"/>' : mood === 'sad' ? '<path d="M-2.2 -2.4 q2.2 -1.8 4.4 0" stroke="#2b2b2b" stroke-width="1" fill="none"/>' : '<path d="M-1.8 -3 h3.6" stroke="#2b2b2b" stroke-width="1"/>'}<rect x="7" y="-12" width="5" height="7" rx="1" fill="${SDT.reqColor(L, fid)}" stroke="#fff" stroke-width=".8"/></svg>`;
    /* In the system circuit the customer rides in a pod. */
    const podded = !!SDT.board.theme(ui.view).pods;
    const face0 = face;
    face = mood => podded ? `<svg viewBox="-22 -22 44 36" width="52" height="42" aria-hidden="true"><g>${SDT.board.podArt(mood === 'sad' ? '#e53935' : SDT.reqColor(L, fid), PC[(ci + 2) % 8], SK[ci % 5])}</g></svg>` : face0(mood);
    guide.className = 'guide cwalker' + (podded ? ' podw' : ''); guide.style.setProperty('--rq', SDT.reqColor(L, fid)); guide.innerHTML = `<div class="g-say" role="status"></div><div class="g-fig">${face('idle')}</div>`;
    if (zone && !quick) zone.appendChild(guide);
    /* Where the walk is: step N of M, the component, what happens there. A card at the bottom on phones; a small pill on wide screens (the bubble by the walker carries the words). */
    const stepEl = document.createElement('div'); stepEl.className = 'walkstep'; stepEl.style.setProperty('--rq', SDT.reqColor(L, fid)); stepEl.setAttribute('role', 'status');
    const ftitle = (L.features.find(x => x.id === fid) || {}).title || '';
    if (zone) { zone.appendChild(stepEl); zone.classList.add('wkon'); }
    const nameOf = id => { const n = E.nodes(L, S).find(x => x.id === id); return n ? E.nodeName(n) : id; };
    const stepIt = (h, kk, mood) => { stepEl.innerHTML = `<div class="ws-top"><span class="ws-n">Step ${kk + 1} of ${hops.length}</span><span class="ws-f">${SDT.esc(ftitle)}</span></div><div class="ws-dots" aria-hidden="true">${hops.map((x, j) => `<i class="${j < kk ? 'done' : j === kk ? 'now' : ''}"></i>`).join('')}</div><div class="ws-at ${mood || ''}">${SDT.esc(nameOf(h.id))}</div><b class="ws-say">${SDT.esc(h.say || h.text || '')}</b>${h.say && h.text ? `<small class="ws-tech">${SDT.esc(h.text)}${h.load ? ' ⚡ ' + SDT.esc(h.load) : ''}</small>` : ''}`; };
    const sayIt = (h, mood) => { const el = guide.querySelector('.g-say'); el.innerHTML = `<b>${SDT.esc(h.say || h.text)}</b>${h.say ? `<small>${SDT.esc(h.text)}${h.load ? ' ⚡ ' + SDT.esc(h.load) : ''}</small>` : ''}`; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      if (mood) guide.querySelector('.g-fig').innerHTML = face(mood);
      const zr = zone.getBoundingClientRect(); guide.classList.toggle('flip', parseFloat(guide.style.left) > zr.width * 0.6); guide.classList.toggle('flipl', parseFloat(guide.style.left) < 140);
      if (zr.width < 600) say(ui, h.say || h.text); };
    /* Screen positions: building centres, and road polylines (from the board's own hit lines). */
    const zxy = (svg, x, y) => { const m = svg.getScreenCTM(), zr = zone.getBoundingClientRect(); const pt = svg.createSVGPoint(); pt.x = x; pt.y = y; const q = pt.matrixTransform(m); return { x: q.x - zr.left, y: q.y - zr.top }; };
    const at = id => { const b = root.querySelector(`#board .bldg[data-id="${id}"]`); if (!b) return null; const br = b.getBoundingClientRect(), zr = zone.getBoundingClientRect(); return { x: br.left + br.width / 2 - zr.left, y: br.top + br.height * 0.6 - zr.top }; };
    const roadPts = (a, b) => { const svg = root.querySelector('#board svg.board'); if (!svg) return null;
      const g = root.querySelector(`#board [data-road="${a}>${b}"] .rhit`) || root.querySelector(`#board [data-road="${b}>${a}"] .rhit`); if (!g) return null;
      let P = g.getAttribute('points').trim().split(/\s+/).map(t => t.split(',').map(Number)).map(([x, y]) => zxy(svg, x, y));
      if (!root.querySelector(`#board [data-road="${a}>${b}"]`)) P = P.reverse(); return P; };
    /* The way from one stop to the next along the roads (either direction: replies come back the same way). */
    const route = (from, to) => { if (from === to) return [];
      const adj = {}; S.build.roads.forEach(([a, b]) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
      const prev = { [from]: null }, q = [from]; while (q.length) { const x = q.shift(); if (x === to) break; (adj[x] || []).forEach(y => { if (!(y in prev)) { prev[y] = x; q.push(y); } }); }
      if (!(to in prev)) { const a = at(from), b = at(to); return a && b ? [a, b] : []; }
      const ids = []; for (let x = to; x != null; x = prev[x]) ids.unshift(x);
      let pts = []; for (let k2 = 1; k2 < ids.length; k2++) { const seg = roadPts(ids[k2 - 1], ids[k2]) || [at(ids[k2 - 1]), at(ids[k2])].filter(Boolean); pts = pts.concat(seg); }
      return pts; };
    const walkTo = (from, to) => new Promise(done => {
      const pts = route(from, to); if (!guide.isConnected || pts.length < 2) { const p = at(to); if (p) { guide.style.left = p.x + 'px'; guide.style.top = p.y + 'px'; } return done(); }
      let len = 0; const d = [0]; for (let k2 = 1; k2 < pts.length; k2++) { len += Math.hypot(pts[k2].x - pts[k2 - 1].x, pts[k2].y - pts[k2 - 1].y); d.push(len); }
      const end = at(to) || pts[pts.length - 1], frames = pts.map((p, k2) => ({ left: p.x + 'px', top: p.y + 'px', offset: len ? d[k2] / len * 0.9 : k2 / pts.length })).concat([{ left: end.x + 'px', top: end.y + 'px', offset: 1 }]);
      guide.classList.add('walking');
      const an = guide.animate(frames, { duration: Math.max(500, Math.min(2600, len * 5)), easing: 'linear', fill: 'forwards' });
      an.onfinish = () => { guide.style.left = end.x + 'px'; guide.style.top = end.y + 'px'; an.cancel(); guide.classList.remove('walking'); done(); };
    });
    const hideMe = () => { const c = root.querySelector(`.cust[data-door="${fid}"]`); if (c) c.classList.add('away'); };
    let last = null;
    const tick = async () => {
      if (walking !== fid) { guide.remove(); stepEl.remove(); if (zone) zone.classList.remove('wkon'); if (SDT.board.flat !== baseFlat()) SDT.board.flatTo(baseFlat(), () => { const bd = root.querySelector('#board'); if (bd) SDT.board.draw(bd, ui, boardOpts(ui)); }, 500); return; }
      /* Left the step mid-walk: stop quietly. */
      if (!root.querySelector('#board')) { walking = null; guide.remove(); stepEl.remove(); return; }
      if (k < hops.length) {
        const { h, roads } = hops[k];
        if (last && !quick) { guide.querySelector('.g-say').innerHTML = ''; await walkTo(last, h.id); if (walking !== fid || !root.querySelector('#board')) return tick(); }
        else { const p = at(h.id); if (p) { guide.style.left = p.x + 'px'; guide.style.top = p.y + 'px'; } }
        status[h.id] = 'handled';
        roads.forEach(([a, b]) => { if (status[a] && status[b]) roadStatus[a + '>' + b] = 'trace'; });
        SDT.board.draw(root.querySelector('#board'), ui, wo()); hideMe();
        if (!quick) SDT.fx.use(root.querySelector('#board'), h.id, { ticket: h.id === 'internet' && /link/i.test(h.text || '') });
        const end = k === hops.length - 1;
        sayIt(h, end ? (r.ok ? 'happy' : 'sad') : h.warn ? 'sad' : null); stepIt(h, k, end ? (r.ok ? 'happy' : 'sad') : h.warn ? 'sad' : null);
        last = h.id;
        SDT.sound.play('click'); k++; setTimeout(tick, quick ? 0 : Math.min(3600, 1300 + ((h.say || '') + (h.text || '')).length * 14)); return;
      }
      if (!r.ok && r.steps.length) { const lst = r.steps[r.steps.length - 1], lh = lst.hops[lst.hops.length - 1]; if (lh) status[lh.id] = 'down'; }
      if (!r.ok && guide.isConnected) { sayIt({ say: `It got stuck. ${r.why}`, text: '' }, 'sad'); stepEl.innerHTML = `<div class="ws-top"><span class="ws-n bad">Stuck</span><span class="ws-f">${SDT.esc(ftitle)}</span></div><b class="ws-say">${SDT.esc(r.why || '')}</b>`; await new Promise(res => setTimeout(res, quick ? 0 : 2600)); }
      walking = null; guide.remove(); if (r.ok) { stepEl.innerHTML = `<div class="ws-top"><span class="ws-n ok">✓ Works end to end</span><span class="ws-f">${SDT.esc(ftitle)}</span></div>`; } setTimeout(() => { stepEl.remove(); if (zone && !walking) zone.classList.remove('wkon'); }, 2600); draw(root, ui, { status, roadStatus, drawFid: fid });
      if (!quick) { const bd = root.querySelector('#board'); if (r.ok) SDT.fx.win(bd, 'internet'); else { const lst = r.steps[r.steps.length - 1], lh = lst && lst.hops[lst.hops.length - 1]; if (lh) SDT.fx.fail(bd, lh.id); } }
      /* Back from overhead to the design tilt. */
      setTimeout(() => { const bd = root.querySelector('#board'); if (bd && !walking) SDT.board.flatTo(baseFlat(), () => SDT.board.draw(bd, ui, baseFlat() ? boardOpts(ui, { status, roadStatus }) : { status, roadStatus, noDoors: appOn(ui) }), 700); }, 1200);
      const f = L.features.find(x => x.id === fid) || {};
      if (r.ok) { SDT.sound.play('coin'); const all = reqs(ui).every(x => ['ok', 'peak'].includes(wState(ui, x))); if (all) { SDT.sound.play('cheer'); ui.confetti(50); say(ui, 'Every requirement walks end to end. You could narrate this in your sleep.', 'happy'); } else say(ui, `${f.title} works end to end.`, 'happy'); }
      else { SDT.sound.play('error'); say(ui, `${f.title} gets stuck. ${r.why}`, 'sweat'); }
    };
    /* A walk tilts the city straight overhead first, so the path reads clearly; it tilts back after. */
    const bd0 = root.querySelector('#board');
    if (bd0 && !quick) SDT.board.flatTo(SDT.board.walkFlat(ui.view, baseFlat()), () => SDT.board.draw(bd0, ui, wo()), 600).then(() => { if (walking === fid) tick(); }); else tick();
  }
  /* Short tags under buildings: what they host. */
  function hostSubs(ui) {
    const h = E.hosts(ui.L, ui.S), out = {};
    const nodes = Object.fromEntries(E.nodes(ui.L, ui.S).map(n => [n.id, n]));
    Object.entries(h).forEach(([id, o]) => { const cat = nodes[id] ? (SDT.get('component', nodes[id].kind) || {}).cat : '';
      out[id] = cat === 'service' ? `${o.eps.length} endpoint${o.eps.length === 1 ? '' : 's'}` : cat === 'data' ? o.tables.join(', ') : cat === 'cache' && o.tables.length ? 'hot ' + o.tables.join(', ') : cat === 'edge' && o.eps.length ? `caches ${o.eps.length} read${o.eps.length === 1 ? '' : 's'}` : ''; });
    return out;
  }

  /* Part 2 · Deep dives (Hello Interview: go deep where the design bends).
     Each load-bearing building is a pressure point: what it carries at the
     peak against what its busiest requirement asks for. Opening one costs
     design time; its scaling settings change only the monthly bill. */
  const dived = (ui, id) => (ui.S.build.dives || []).includes(id);
  function knobRow(ui, o, k) {
    const K = E.KNOBS[k], n = E.nodes(ui.L, ui.S).find(x => x.id === o.id), c = E.cfg(n), cur = c[k];
    const st = SDT.componentStats(n.kind), mo0 = E.monthlyOf(n);
    if (k === 'inst') {
      /* A count, not a menu: − and + (dropping another copy on the map does the same as +). */
      const at = i => Object.assign({}, n, { cfg: Object.assign({}, c, { inst: i }) }), cap = i => Math.round(o.cap * E.mult(at(i), true) / E.mult(n, true) * 10) / 10;
      const step = (i, sym, lab) => i < 0 || i >= K.opts.length ? `<button type="button" class="kstep" disabled aria-label="${lab}">${sym}</button>` : `<button type="button" class="kstep" data-knob="${o.id}:inst:${i}" aria-label="${lab}">${sym}<small>${(E.monthlyOf(at(i)) - mo0) > 0 ? '+' : '−'}${SDT.money(Math.abs(E.monthlyOf(at(i)) - mo0))}/mo</small></button>`;
      return `<div class="knob"><div class="kn-h"><b>${SDT.esc(K.how)}</b> <small>${SDT.esc(K.name)} · or drop another ${SDT.esc(SDT.skinName(n.kind, true))} on it</small></div><div class="kstepper">${step(cur - 1, '−', 'One fewer instance')}<span class="kn-now"><b>${cur + 1}</b> instance${cur ? 's' : ''}<small>carries ${cap(cur)}x</small></span>${step(cur + 1, '+', 'One more instance')}</div></div>`;
    }
    const chips = K.opts.map((label, i) => {
      const t = Object.assign({}, n, { cfg: Object.assign({}, c, { [k]: i }) });
      const dm = E.monthlyOf(t) - mo0, read = k === 'rep';
      const cap = K.mult ? Math.round(o.cap * E.mult(t, true) / E.mult(n, true) * 10) / 10 : null;
      const eff = k === 'red' ? (K.avail[i] ? `+${K.avail[i]}% uptime` : 'base uptime') : (read ? `reads ${cap}x` : `${cap}x`);
      return `<button type="button" class="kchip ${i === cur ? 'on' : ''}" data-knob="${o.id}:${k}:${i}" aria-pressed="${i === cur}"><b>${SDT.esc(label)}</b><small>${SDT.esc(eff)}</small><span class="kc ${dm > 0 ? 'up' : dm < 0 ? 'down' : ''}">${i === cur ? 'now' : (dm > 0 ? '+' : '−') + SDT.money(Math.abs(dm)) + '/mo'}</span></button>`;
    }).join('');
    return `<div class="knob"><div class="kn-h"><b>${SDT.esc(K.how)}</b> <small>${SDT.esc(K.name)}</small></div><div class="kchips">${chips}</div></div>`;
  }
  /* Camera: the overview and the zoom buttons follow the board's view. */
  function camExtras(root, ui) {
    const T = SDT.board.theme(ui.view), mm = root.querySelector('.mmwrap'), z = SDT.board.zoomed(T);
    if (mm) mm.innerHTML = z ? SDT.board.minimap(ui) : '';
    const wrap = root.querySelector('.board-wrap'); if (wrap) wrap.classList.toggle('zoomed', z);
  }
  function refreshCam(root, ui) {
    const T = SDT.board.theme(ui.view), vb = SDT.board.vbStr(T);
    root.querySelectorAll('#board svg.board, #board svg.crew-layer').forEach(sv => sv.setAttribute('viewBox', vb));
    camExtras(root, ui); placePop(root);
  }
  /* With no chip chosen, only trouble shows on the city: buildings that bend at the peak. */
  function bendMarks(ui) {
    const status = {}, hosts = {};
    /* Just the ! badge: the "9x of 10x" numbers show when the peak row is tapped, so the city stays readable. */
    E.pressure(ui.L, ui.S).filter(o => o.bends).forEach(o => { status[o.id] = 'warn'; });
    return Object.keys(status).length ? { status, hosts } : null;
  }
  /* The paid design review: nudges from a senior engineer, most serious first. */
  function reviewSheet(root, ui) {
    const L = ui.L, S = ui.S, rv = L.review || {}, items = E.review(L, S).slice(0, 5);
    let back = document.querySelector('.review-back');
    if (!back) { back = document.createElement('div'); back.className = 'modal-back review-back'; document.body.appendChild(back); }
    const sev = ['Broken', 'Exposed', 'Promise missed', 'Bends at the peak', 'Tidy-up'];
    back.innerHTML = `<div class="modal review-modal" role="dialog" aria-modal="true" aria-label="Design review"><button type="button" class="x cx-close" data-rvclose aria-label="Close">${SDT.icon('x', 18)}</button>
      <div class="rv-head"><svg viewBox="-30 -46 60 76" width="54" height="68" aria-hidden="true">${SDT.drawCharacter('eng2', 0, 0, items.length ? 'idle' : 'happy')}</svg><div><div class="k">Design review · review ${E.reviews(S)}</div><h3>${items.length ? `${items.length} thing${items.length === 1 ? '' : 's'} I would look at` : 'Nothing stands out'}</h3><p class="fine">Nudges, not answers: what is wrong, where to look, and how this kind of problem is usually solved. A reviewed design can earn two stars at most.</p></div></div>
      ${items.length ? `<ol class="rv-list">${items.map((x, i) => `<li><span class="rv-sev s${x.sev}">${sev[x.sev]}</span><b>${SDT.esc(x.t)}</b><p>${SDT.esc(x.n)}</p>${x.show ? `<button type="button" class="lnk" data-rvshow="${i}">Show me on the map</button>` : ''}</li>`).join('')}</ol>` : '<p>Every requirement works, every promise is kept and nothing bends at the peak. Walk each requirement at the peak to be sure.</p>'}</div>`;
    back.onclick = e => {
      if (e.target === back || e.target.closest('[data-rvclose]')) { back.remove(); return; }
      const sh = e.target.closest('[data-rvshow]'); if (!sh) return;
      const x = items[+sh.dataset.rvshow].show; back.remove();
      selected = null; roadSel = null; crewSel = false;
      if (x.nfr) nfrSel = x.nfr;
      if (x.node && x.node !== 'internet') selected = x.node;
      if (x.req) openReq = x.req;
      SDT.sound.play('click'); draw(root, ui);
      const tgt = x.req ? root.querySelector('#wk-' + x.req) : root.querySelector('.board-zone'); if (tgt) tgt.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  }
  /* Non-functional requirements on the map. A strip of chips above the city:
     the level's peak (always there, it is what launch day brings) and every
     promise from step 2, met or missed, live. Tapping one shows it on the
     city: the path it covers and, for scale, what each building carries. */
  function nfrChips(ui) {
    const L = ui.L, S = ui.S, ev = E.evaluate(L, S), pk = E.W(L, S).dropX || 10;
    const pr = E.pressure(L, S), bend = pr.filter(o => o.bends).length;
    const g = E.gauges(L, S, ev).filter(x => E.inScope(S, x.fid));
    return [{ id: 'peak', ico: 'bolt', label: `${SDT.word('Peak')} ${pk}x`, val: pr.length ? (bend ? `${bend} bend${bend === 1 ? 's' : ''}` : 'holds') : 'no path yet', ok: pr.length && !bend }]
      .concat(g.map(x => ({ id: x.cell, ico: (L.qualities.find(q => q.id === x.qid) || {}).icon || 'check', label: `${x.feature} · ${x.quality} ${x.target}`, val: x.actual, ok: x.met, g: x })));
  }
  function helpBtn(ui) {
    const rv = ui.L.review || {};
    return `<div class="helprow"><span>${SDT.icon('person', 15)} <b>Need help?</b></span><button type="button" class="btn small review" data-review>Request a design review <span class="cost">${SDT.money(rv.cost || 1000)} · +${rv.days || 0.25}d · max ★★</span></button></div>`;
  }
  function nfrStrip(ui) {
    const cs = nfrChips(ui);
    const rv = ui.L.review || {};
    return `<div class="nfrstrip" role="group" aria-label="Non-functional requirements on the map"><span class="nfr-l">Non-functional</span>${cs.map(c => `<button type="button" class="nfrc ${c.ok ? 'ok' : 'miss'} ${nfrSel === c.id ? 'on' : ''}" data-nfr="${c.id}" aria-pressed="${nfrSel === c.id}">${SDT.icon(c.ico, 13)}<span>${SDT.esc(c.label)}</span><b>${c.ok ? '✓' : '✗'} ${SDT.esc(c.val)}</b></button>`).join('')}</div>
`;
  }
  /* What the selected chip paints on the city, and one line saying it. */
  function nfrOverlay(ui) {
    if (!nfrSel) return null;
    const L = ui.L, S = ui.S, ev = E.evaluate(L, S), nodes = E.nodes(L, S), nm = id => E.nodeName(nodes.find(n => n.id === id));
    const status = {}, hosts = {};
    if (nfrSel === 'peak') {
      const pr = E.pressure(L, S);
      pr.forEach(o => { status[o.id] = o.bends ? 'down' : o.ratio < 1.25 ? 'warn' : 'handled'; hosts[o.id] = `${o.cap}x of ${o.load}x`; });
      const b = pr.filter(o => o.bends);
      return { status, hosts, line: !pr.length ? 'No requirement works end to end yet, so nothing carries load.' : b.length ? `At ${SDT.word('peak')}, ${b.map(o => `${nm(o.id)} carries ${o.cap}x of ${o.load}x`).join(', ')}. Tap a red component to deep dive into scaling it.` : `Every component on a working path carries its busiest requirement at ${SDT.word('peak')}.` };
    }
    const [fid, qid] = nfrSel.split('|'), m = ev.metrics[fid], g = E.gauges(L, S, ev).find(x => x.cell === nfrSel);
    if (!m || !m.working || !g) return { status, hosts, line: 'This requirement has no working path yet.' };
    const path = [m.svc].concat(m.lb || []);
    if (qid === 'scale') {
      const tgt = parseFloat(g.target) || 1;
      (m.lb || []).forEach(id => { const n = nodes.find(x => x.id === id), cap = Math.round(m.base * E.mult(n, m.read) * 10) / 10; status[id] = cap < tgt ? 'down' : 'handled'; hosts[id] = `${cap}x of ${tgt}x`; });
      const low = (m.lb || []).filter(id => status[id] === 'down');
      return { status, hosts, line: low.length ? `The promise is ${g.target}; the path carries ${g.actual}. ${low.map(nm).join(' and ')} limit${low.length === 1 ? 's' : ''} it: tap one to deep dive, or take load off it.` : `The path carries ${g.actual}, over the ${g.target} promised.` };
    }
    if (qid === 'avail') {
      (m.lb || []).forEach(id => { const r = E.cfg(nodes.find(x => x.id === id)).red; status[id] = g.met ? 'handled' : 'warn'; hosts[id] = E.KNOBS.red.opts[r].toLowerCase(); });
      return { status, hosts, line: `The promise is ${g.target}; the path gives ${g.actual}. A gateway, a queue and monitoring help; so does running every component on the path across zones (deep dive into one to change it).` };
    }
    path.forEach(id => { status[id] = g.met ? 'handled' : 'warn'; });
    return { status, hosts, line: `${g.feature} · ${g.quality}: promised ${g.target}, the design gives ${g.actual}. Its path is lit on the map.` };
  }
  /* The popover beside what you tapped: a building, a road or the team. */
  function pop(ui) {
    const L = ui.L, S = ui.S, nodes = E.nodes(L, S), nm = id => E.nodeName(nodes.find(n => n.id === id));
    if (roadSel) {
      const [a, b] = roadSel.split('>');
      const fs = E.pathFids(S, a, b);
      return `<div class="bpop rpop" data-anchor="road"><div class="bp-h"><b>${SDT.esc(nm(a))} → ${SDT.esc(nm(b))}</b><button type="button" class="x" data-popclose aria-label="Close">${SDT.icon('x', 14)}</button></div>
        ${E.pathMode(S) ? `<div class="seg rkind" role="group" aria-label="Kind of connection">${Object.entries(E.KINDS).map(([k, t]) => `<button type="button" class="${E.kindOf(L, S, a, b) === k ? 'on' : ''}" aria-pressed="${E.kindOf(L, S, a, b) === k}" data-kind="${a}>${b}|${k}">${k === 'rr' ? '→⇠' : k === 'one' ? '→' : '↔'} ${t}</button>`).join('')}</div>` : ''}
        <p class="fine">${SDT.esc(nm(a))} calls ${SDT.esc(nm(b))}${fs.length ? ' for:' : '.'}</p>${fs.length ? `<ul class="rp-fids">${fs.map(f => `<li style="--rq:${SDT.reqColor(L, f)}"><i class="rq-dot" aria-hidden="true"></i>${SDT.esc(reqTitle(L, f))}<button type="button" class="lnk" data-rqoff="${f}|${a}>${b}">Take off this path</button></li>`).join('')}</ul>` : ''}<button type="button" class="btn small danger" data-unroad="${a}>${b}">${SDT.icon('x', 13)} Remove road${fs.length > 1 ? ' from every path' : ''}</button></div>`;
    }
    if (crewSel) {
      const t = E.team(L, S);
      return `<div class="bpop" data-anchor="crew"><div class="bp-h"><b>Your team · ${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ' and a manager' : ''}</b><button type="button" class="x" data-popclose aria-label="Close">${SDT.icon('x', 14)}</button></div>
        <p>These are the engineers who build what you design. When you place a building, one walks over and builds it; on launch day they run to whatever breaks. Each building also needs looking after every week (its upkeep), which takes their time after launch.</p>
        <p class="fine">More people build faster and keep up with upkeep, but cost salary every day. You set the team in Staff.</p></div>`;
    }
    const n = selected && nodes.find(x => x.id === selected);
    if (!n) return '';
    const st = SDT.componentStats(n.kind);
    const outs = S.build.roads.filter(r => r[0] === n.id), ins = S.build.roads.filter(r => r[1] === n.id);
    const ho = (E.hosts(L, S))[n.id], hostTxt = ho ? [ho.eps.length ? `hosts ${ho.eps.join(', ')}` : '', ho.tables.length ? `holds ${ho.tables.join(', ')}` : ''].filter(Boolean).join(' · ') : '';
    const o = E.pressure(L, S).find(x => x.id === n.id), open = dived(ui, n.id), cat = st.cat;
    const load = o ? `<div class="bp-scale"><div class="bp-sh"><b>${SDT.icon('bolt', 13)} How it scales</b>${ui.mode() !== 'full' ? '' : open ? '<small>deep dive open</small>' : `<small>first change is a deep dive <span class="cost">+${L.diveDays || 0.25}d</span></small>`}</div>
      <div class="bp-load ${o.bends ? 'bends' : o.ratio < 1.25 ? 'tight' : 'holds'}"><div class="dbar"><i style="width:${Math.min(100, Math.round(o.ratio * 100))}%"></i></div><span>Carries <b>${o.cap}x</b> · ${SDT.esc((L.features.find(f => f.id === o.worst) || {}).title || '')} needs <b>${o.load}x</b> at ${SDT.esc(SDT.word('peak'))} · ${SDT.money(E.monthlyOf(n))}/mo</span></div>
      ${o.knobs.length && ui.mode() === 'full' ? `<div class="knobs">${o.knobs.map(k => knobRow(ui, o, k)).join('')}</div>` : o.knobs.length ? '<p class="fine">Scaling it (more copies, a bigger size, spare copies) is a deep dive: that is Full mode. In Quick, take load off it with what you build.</p>' : ''}
      <p class="fine">A path carries only what its weakest building carries: scaling this one helps only if it is the one holding the path back.</p></div>`
      : st.fixed ? '' : `<p class="fine bp-noscale">${SDT.icon('bolt', 12)} ${['edge', 'queue', 'ops', 'blob', 'realtime'].includes(cat) ? 'Managed: it scales on its own, so there is nothing to size here.' : 'Not on a working requirement\'s path yet, so it carries no load to scale.'}</p>`;
    return `<div class="bpop" data-anchor="bldg"><div class="bp-h"><span class="si-ico c-${st.cat}">${SDT.icon(SDT.catIcon(n.kind), 15)}</span><b>${SDT.esc(E.nodeName(n))}</b><button type="button" class="lnk" data-learn="${n.kind}">About it</button><button type="button" class="x" data-popclose aria-label="Close">${SDT.icon('x', 14)}</button></div>
      ${n.kind === E.GENERIC ? `<label class="bp-name">Name <input type="text" data-rename="${n.id}" value="${SDT.esc(n.name || '')}" placeholder="e.g. Link service" maxlength="24" spellcheck="false"></label>` : ''}
      ${hostTxt ? `<p class="bp-host">${SDT.esc(hostTxt)}</p>` : ''}${E.pathMode(S) ? onPaths(ui, n) : handles(ui, n)}
      <div class="bp-roads">${outs.map(r => `<span class="rd">calls ${SDT.esc(nm(r[1]))} <button type="button" class="x" data-unroad="${r[0]}>${r[1]}" aria-label="Remove road to ${SDT.esc(nm(r[1]))}">${SDT.icon('x', 12)}</button></span>`).join('')}${ins.map(r => `<span class="rd in">called by ${SDT.esc(nm(r[0]))} <button type="button" class="x" data-unroad="${r[0]}>${r[1]}" aria-label="Remove road from ${SDT.esc(nm(r[0]))}">${SDT.icon('x', 12)}</button></span>`).join('')}</div>
      ${E.pathMode(S) ? `<p class="fine">${SDT.icon('link', 12)} ${appOn(ui) ? 'To link it, tap 🔗 Create paths on a goal, then tap the components in the order the request reaches them.' : 'To connect it, turn on Link on the map and drag from it to the component it calls.'}</p>` : `<p class="fine">${ outs.length || ins.length ? 'Tap another component to add a road from this one.' : 'Tap the component it calls to add a road.'}</p>`}
      ${load}
      ${st.fixed ? '' : `<div class="bp-acts"><button type="button" class="btn small" data-move="${n.id}">${SDT.icon('move', 13)} Move</button><button type="button" class="btn small danger ghost" data-remove="${n.id}">Remove component <kbd>Del</kbd></button></div>`}</div>`;
  }
  /* Link mode (path mode): drag from one component to another. The call joins the path of the
     requirement being drawn (a customer picked), else of every requirement that already reaches the
     first component (all of them from the Client). Tap the road to take one off again. */
  function linkDrop(root, ui, from, to) {
    const S = ui.S, L = ui.L, nodes = E.nodes(L, S), nm = id => E.nodeName(nodes.find(x => x.id === id));
    const fs = E.buildable(L, S).filter(f => E.inScope(S, f));
    const has = f => (S.build.paths[f] || []).some(e => e[0] === from && e[1] === to);
    const reach = f => from === 'internet' || (S.build.paths[f] || []).some(e => e[1] === from);
    const fids = (drawFid ? [drawFid] : fs.filter(reach)).filter(f => !has(f));
    if (!fids.length) { SDT.sound.play('error'); say(ui, drawFid || fs.some(has) ? `${nm(from)} already calls ${nm(to)} for ${drawFid ? reqTitle(L, drawFid) : 'every requirement that reaches it'}.` : `No requirement reaches ${nm(from)} yet. Link from the Client first, or tap a customer to choose whose path this is.`, 'sweat'); return; }
    fids.forEach(f => { const es = S.build.paths[f] = S.build.paths[f] || []; es.push([from, to]); drawLog.push([f, from, to]); });
    if (drawFid) head = to;
    E.syncRoads(S); SDT.sound.play('whoosh'); draw(root, ui); ui.refresh(); ui.save();
    SDT.fx.use(root.querySelector('#board'), to);
    const ev = E.evaluate(L, S), ok = fids.filter(f => (ev.metrics[f] || {}).working);
    say(ui, `${nm(from)} → ${nm(to)} for ${fids.length === fs.length && fs.length > 1 ? `all ${fs.length} requirements` : fids.map(f => reqTitle(L, f)).join(', ')}.${ok.length ? ` ${ok.map(f => reqTitle(L, f)).join(', ')} ${ok.length === 1 ? 'works' : 'work'} end to end.` : ''}${!drawFid && fids.length > 1 ? ' Tap the road to take one off.' : ''}`);
  }
  /* Which requirements' paths run through a building, in their colours. */
  function onPaths(ui, n) {
    const L = ui.L, S = ui.S, fs = Object.keys(S.build.paths).filter(f => E.inScope(S, f) && E.onPath(S, f, n.id) && (S.build.paths[f] || []).length);
    if (!fs.length) return '';
    const ev = E.evaluate(L, S), mix = fs.map(f => ev.metrics[f]).find(m => m && m.shares && m.shares.others);
    return `<div class="bp-paths"><span class="fine">Paths through it:</span> ${fs.map(f => `<span class="rqtag" style="--rq:${SDT.reqColor(L, f)}"><i class="rq-dot" aria-hidden="true"></i>${SDT.esc(reqTitle(L, f))}</span>`).join(' ')}${mix && n.kind === E.GENERIC ? '<p class="fine bp-mix">It runs different kinds of work: at the peak they share its capacity.</p>' : ''}</div>`;
  }
  /* Read and write services: with two services of a kind, each can run its own
     requirements (item.only), so the busy read path scales on its own. With one,
     Full mode says the split exists. */
  function handles(ui, n) {
    const L = ui.L, S = ui.S, st = SDT.componentStats(n.kind);
    if (st.cat !== 'service') return '';
    const fids = E.buildable(L, S).filter(f => ((L.features.find(x => x.id === f) || {}).build || {}).svc === n.kind);
    if (fids.length < 2) return '';
    const twins = E.nodes(L, S).filter(x => x.kind === n.kind).length;
    const t = f => (L.features.find(x => x.id === f) || {}).title || f;
    if (twins < 2) return ui.mode() === 'full' && L.splitReads ? `<p class="fine bp-split">${SDT.icon('gear', 12)} Runs ${fids.length} requirements. Add a second ${SDT.esc(SDT.skinName(n.kind, true))} to give reads and writes their own service.</p>` : '';
    return `<div class="bp-handles"><span class="bk">Handles</span>${fids.map(f => `<button type="button" class="hchip ${E.serves(n, f) ? 'on' : ''}" data-only="${n.id}|${f}">${SDT.esc(t(f))}</button>`).join('')}</div>`;
  }
  /* Phone editor: the docked card covers the bottom of the map, so the picked component glides
     into the space above it (a short pan, never a page scroll). */
  function keepInView(root, pp, zr) {
    const b = selected && root.querySelector(`#board .bldg[data-id="${selected}"]`); if (!b) return;
    if (!SDT.board.view) SDT.board.view = Object.assign({}, SDT.board.full(SDT.board.theme(SDT.ui.view)));
    const v = SDT.board.view;
    const br = b.getBoundingClientRect(), top = zr.top + 56, bottom = pp.getBoundingClientRect().top - 12;
    if (bottom - top < 60) return;
    const mid = (br.top + br.bottom) / 2, want = (top + bottom) / 2; if (br.top >= top && br.bottom <= bottom) return;
    const sc = v.h / zr.height, dy = (mid - want) * sc, dx = ((br.left + br.right) / 2 - (zr.left + zr.width / 2)) * (v.w / zr.width) * (br.left < zr.left + 20 || br.right > zr.right - 20 ? 1 : 0);
    const y0 = v.y, x0 = v.x, t0 = performance.now(), T = 260; keepInView.busy = true;
    const ui = SDT.ui;
    const step = now => { const k = Math.min(1, (now - t0) / T), e = 1 - Math.pow(1 - k, 3); if (!SDT.board.view) { keepInView.busy = false; return; } SDT.board.view.y = y0 + dy * e; SDT.board.view.x = x0 + dx * e; refreshCam(root, ui); if (k < 1) requestAnimationFrame(step); else keepInView.busy = false; };
    requestAnimationFrame(step);
  }
  /* Put the popover beside its anchor; on narrow screens it sits along the
     bottom of the city instead. */
  function placePop(root) {
    const pp = root.querySelector('.bpop'), zone = root.querySelector('.board-zone'); if (!pp || !zone) return;
    const zr = zone.getBoundingClientRect();
    if (zr.width < 600) { pp.classList.add('docked'); if (fullEdit() && !keepInView.busy) keepInView(root, pp, zr); return; }
    let ar = null;
    if (pp.dataset.anchor === 'bldg' && selected) { const b = root.querySelector(`#board .bldg[data-id="${selected}"]`); if (b) ar = b.getBoundingClientRect(); }
    if (pp.dataset.anchor === 'road' && roadSel) ar = placePop.pt ? { left: placePop.pt.x - 4, right: placePop.pt.x + 4, top: placePop.pt.y - 4, bottom: placePop.pt.y + 4 } : null;
    if (pp.dataset.anchor === 'crew') { const h = root.querySelector('.crew-layer .hq') || root.querySelector('[data-crewchip]'); if (h) ar = h.getBoundingClientRect(); }
    if (!ar) return;
    const w = pp.offsetWidth, h = pp.offsetHeight, cx = (ar.left + ar.right) / 2 - zr.left, cy = (ar.top + ar.bottom) / 2 - zr.top;
    const clampT = t => Math.max(6, Math.min(t, zr.height - h - 6)), clampL = l => Math.max(6, Math.min(l, zr.width - w - 6));
    /* Beside it if there is room (right, then left), else under it, else over it. */
    let left, top;
    if (ar.right - zr.left + 10 + w <= zr.width - 6) { left = ar.right - zr.left + 10; top = clampT(cy - h / 2); }
    else if (ar.left - zr.left - 10 - w >= 6) { left = ar.left - zr.left - 10 - w; top = clampT(cy - h / 2); }
    else if (ar.bottom - zr.top + 8 + h <= zr.height - 6) { left = clampL(cx - w / 2); top = ar.bottom - zr.top + 8; }
    else { left = clampL(cx - w / 2); top = clampT(ar.top - zr.top - 8 - h); }
    pp.style.left = left + 'px'; pp.style.top = top + 'px';
  }
  function side(ui) {
    const L = ui.L, S = ui.S;
    const ev = E.evaluate(L, S);
    const gauges = E.gauges(L, S, ev);
    const nodes = E.nodes(L, S);
    let insp = '';
    if (selected) {
      const n = nodes.find(x => x.id === selected);
      if (n) {
        const st = SDT.componentStats(n.kind);
        const name = id => SDT.skinName(nodes.find(x => x.id === id).kind, true);
        const outs = S.build.roads.filter(r => r[0] === n.id), ins = S.build.roads.filter(r => r[1] === n.id);
        insp = `<section class="panel insp"><h2>${SDT.icon(SDT.catIcon(n.kind), 18)} ${SDT.esc(SDT.skinName(n.kind))}</h2>
          ${st.blurb ? `<p>${SDT.esc(st.blurb)}</p>` : ''}
          ${st.cost ? `<p class="fine">${SDT.money(st.cost)} to build · ${st.days}d · ${SDT.money(st.monthly)}/mo</p>` : ''}
          <p class="fine">Tap another component to add a road from this one. Tap the road's component again to remove it.</p>
          <div class="roads">${outs.map(r => `<span class="rd">calls ${SDT.esc(name(r[1]))} <button type="button" class="x" data-unroad="${r[0]}>${r[1]}" aria-label="Remove road">${SDT.icon('x', 12)}</button></span>`).join('')}${ins.map(r => `<span class="rd in">called by ${SDT.esc(name(r[0]))}</span>`).join('')}</div>
          ${st.fixed ? '' : `<div class="bp-acts"><button type="button" class="btn small" data-move="${n.id}">${SDT.icon('move', 13)} Move</button><button type="button" class="btn small danger" data-remove="${n.id}">Remove component <kbd>Del</kbd></button></div>`}
        </section>`;
      }
    }
    const feats = E.buildable(L, S).map(id => {
      const f = L.features.find(x => x.id === id), m = ev.metrics[id];
      return `<li class="${m && m.working ? 'ok' : 'no'}">${SDT.icon(m && m.working ? 'check' : 'x', 14)} ${SDT.esc(f.title)}${m && !m.working ? `<small>${SDT.esc(m.why)}</small>` : ''}</li>`;
    }).join('');
    const gs = gauges.map(g => `<div class="gauge ${g.met ? 'met' : 'miss'}"><div class="g-l"><b>${SDT.esc(g.feature)}</b> · ${SDT.esc(g.quality)}</div><div class="g-v"><span>${SDT.esc(g.actual)}</span><span class="tgt">target ${SDT.esc(g.target)}</span></div><div class="g-bar"><i style="width:${(g.met ? 1 : (g.pct || 0.3)) * 100}%"></i></div></div>`).join('');
    const warns = [];
    if (ev.shared.length) warns.push('A database is shared by two services. Deploys get slower and riskier.');
    if (ev.exposed) warns.push('The client reaches a service or database directly. Put a gateway in front.');
    if (ev.unjustified.length) warns.push(`${ev.unjustified.length} component${ev.unjustified.length > 1 ? 's do' : ' does'} nothing yet.`);
    side.insp = insp;
    return `${SDT.estimatePanel ? SDT.estimatePanel(ui) : ''}${game() ? walkPanel(ui) : tracePanel(ui)}
      <section class="panel"><h2>Requirements</h2><ul class="feats">${feats}</ul>${warns.map(w => `<p class="warnline">${SDT.esc(w)}</p>`).join('')}</section>
      ${game() ? `<p class="fine side-foot">Deploy time ${ev.deployMin} min · detection ${ev.detectMin} min</p>` : `<section class="panel"><h2>Non-functional requirements <small>your promises from step 2</small></h2>${gs || '<p class="fine">No investments made.</p>'}<p class="fine">Deploy time ${ev.deployMin} min · detection ${ev.detectMin} min</p></section>`}`;
  }

  /* The build tray sits right under the city: pick a building (or drag it on desktop)
     and drop it on a lot, without leaving the map. */
  /* A road from caller to callee. Tapping a pair that already has a road
     removes it; dragging onto one keeps it. Either way the selection ends,
     so the next tap starts a new road. */
  /* Requirement paths: the road is drawn for one requirement at a time, from Customers on. */
  const reqTitle = (L, fid) => (L.features.find(f => f.id === fid) || {}).title || fid;
  function pathAdd(root, ui, from, to, fidArg) {
    const S = ui.S, L = ui.L, nodes = E.nodes(L, S), nm = id => E.nodeName(nodes.find(n => n.id === id)), fid = fidArg || drawFid, P = S.build.paths;
    if (E.SEQ(S)) {
      if (from === to) return;
      const es = P[fid] = P[fid] || []; es.push([from, to]); drawLog.push([fid, from, to]); head = to; E.syncRoads(S);
      SDT.sound.play('whoosh'); draw(root, ui); ui.refresh(); ui.save();
      const sq = E.seqRead(L, S, fid), m = E.evaluate(L, S).metrics[fid];
      say(ui, m && m.working ? `${reqTitle(L, fid)} works end to end. Walk it to watch.` : sq.kinds[es.length - 1] === 'reply' ? `${nm(from)} answers ${nm(to)}. Next?` : to === 'internet' ? `Back at the app. Walk it to see if anything is missing.` : `${nm(from)} sends to ${nm(to)}. Next?`);
      return;
    }
    if (to === 'internet' && from === 'internet') { head = 'internet'; SDT.sound.play('click'); draw(root, ui); say(ui, `${reqTitle(L, fid)} starts at ${nm('internet')}. Tap the first component their request reaches.`); return; }
    if (!E.onPath(S, fid, from)) { SDT.sound.play('error'); say(ui, `A path stays in one piece: continue from ${nm('internet')} or a component already on ${reqTitle(L, fid)}'s path.`, 'sweat'); return; }
    const es = P[fid] = P[fid] || [], i = es.findIndex(e => e[0] === from && e[1] === to);
    if (i >= 0) { head = to; SDT.sound.play('click'); draw(root, ui); say(ui, `From ${nm(to)}: tap the next component, or a component on the path to branch from it.`); return; }
    es.push([from, to]); drawLog.push([fid, from, to]); head = to; E.syncRoads(S);
    SDT.sound.play('whoosh'); draw(root, ui); ui.refresh(); ui.save();
    const ev = E.evaluate(L, S), m = ev.metrics[fid];
    say(ui, m && m.working ? `${reqTitle(L, fid)} works end to end. Keep going for its other calls, or Done.` : `${reqTitle(L, fid)}: ${nm(from)} calls ${nm(to)}. Next?`);
  }
  SDT.pathHead = () => head;
  /* High-level design is a little more top-down than the 3/4 city: still a city of real buildings,
     but more open and easier to tap and wire. Fully overhead felt flat and lifeless. The same tilt
     for the whole step (re-tilting mid-design swallowed clicks); walks dip to overhead and come back. */
  const TILT = 0.35;
  const phone = () => matchMedia('(max-width: 700px)').matches;
  /* Phones: the map is a preview until you tap it; editing opens it full screen with the toolbox,
     an angle switch and Done (`editing`). The angle is remembered. */
  const ANGLES = [['city', '3D', 0], ['tilt', 'Tilted', TILT], ['top', 'Overhead', 1]];
  const angle = () => { try { const a = localStorage.getItem('sdt.hldView'); return ANGLES.find(x => x[0] === a) || ANGLES[0]; } catch (e) { return ANGLES[0]; } };
  const fullEdit = () => editing;
  /* The system circuit's parts only read at a tilt, so its "Overhead" stays a little tilted. */
  const baseFlat = () => angle()[0] === 'top' && SDT.board.theme().pods ? 0.72 : angle()[2];
  function boardOpts(ui, bopts) {
    const ov = !walking && nfrOverlay(ui), bend = !walking && !ov ? bendMarks(ui) : null;
    return Object.assign({ placing: !!placing || !!moving, moving, selected: drawFid ? (head === 'internet' ? null : head) : selected, roadSel, drawFid: drawFid || (flowOn(ui) ? curFlow(ui) : null), noDoors: appOn(ui) }, bend || {}, ov ? { status: ov.status, hosts: ov.hosts } : {}, bopts || {});
  }
  function tilt(root, ui) { const to = baseFlat(); if (Math.abs(SDT.board.flat - to) < 0.01) return; SDT.board.flatTo(to, () => { const bd = root.querySelector('#board'); if (bd) SDT.board.draw(bd, ui, boardOpts(ui)); }, 450); }
  /* Doors are keyboard buttons too. */
  document.addEventListener('keydown', e => { const d = e.target && e.target.closest && e.target.closest('[data-door]'); if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); d.dispatchEvent(new MouseEvent('click', { bubbles: true })); } }, true);
  function pathOff(ui, fid, a, b) { const S = ui.S; S.build.paths[fid] = (S.build.paths[fid] || []).filter(e => !(e[0] === a && e[1] === b)); E.syncRoads(S); }
  function connect(root, ui, from, to, toggle) {
    const S = ui.S, nodes = E.nodes(ui.L, S), nm = id => E.nodeName(nodes.find(n => n.id === id));
    if (E.pathMode(S)) {
      if (drawFid) { pathAdd(root, ui, from, to); return; }
      selected = null; SDT.sound.play('error'); draw(root, ui);
      say(ui, 'Every road belongs to a requirement now. Tap a customer in the blue Clients area, then each component their request passes through.', 'sweat'); return;
    }
    if (to === 'internet') { SDT.sound.play('error'); say(ui, 'Nothing calls the customers. Roads go from caller to callee.'); return; }
    const i = S.build.roads.findIndex(r => r[0] === from && r[1] === to);
    if (i >= 0 && toggle) { S.build.roads.splice(i, 1); SDT.sound.play('click'); say(ui, `Road removed: ${nm(from)} no longer calls ${nm(to)}.`); }
    else if (i >= 0) { SDT.sound.play('click'); say(ui, `${nm(from)} already calls ${nm(to)}.`); }
    else { S.build.roads.push([from, to]); SDT.sound.play('whoosh'); say(ui, `Road: ${nm(from)} calls ${nm(to)}.`); }
    selected = null;
    draw(root, ui); ui.refresh();
  }
  /* The toolbox has one Microservice instead of the level's named services: you name it. */
  function shopOf(L, S) {
    if (!E.pathMode(S)) return L.shop;
    const out = []; L.shop.forEach(k => { const k2 = E.isNamedSvc(k) ? E.GENERIC : k; if (!out.includes(k2)) out.push(k2); });
    return out;
  }
  /* The requirements, at the edge of the map: each with its colour; tap one to draw its path. */
  function rail(ui) {
    const L = ui.L, S = ui.S; if (!E.pathMode(S) || SDT.board.theme(ui.view).center) return '';
    const ev = E.evaluate(L, S), fids = E.buildable(L, S).filter(f => E.inScope(S, f));
    return `<div class="reqrail" role="group" aria-label="Requirement paths: pick one to draw its path"><span class="rr-h">Paths</span>${fids.map(f => {
      const n = (S.build.paths[f] || []).length, m = ev.metrics[f], st = m && m.working ? 'ok' : n ? 'no' : 'none';
      return `<button type="button" class="rq ${drawFid === f ? 'on' : ''} ${st}" data-rq="${f}" aria-pressed="${drawFid === f}" style="--rq:${SDT.reqColor(L, f)}"><i class="rq-dot" aria-hidden="true"></i><span class="rq-t">${SDT.esc(reqTitle(L, f))}</span><span class="rq-s" aria-label="${st === 'ok' ? 'works' : st === 'no' ? 'path does not work yet' : 'no path yet'}">${st === 'ok' ? '✓' : st === 'no' ? '✗' : '○'}</span></button>`; }).join('')}</div>`;
  }
  /* Phones: the path is built in a sheet under the map, with big buttons instead of small rooftops.
     Not drawing: the Client's doors, one per requirement. Drawing: the calls so far (tap one to carry
     on from where it lands, ✕ to take it off), then "next call" to every building on the map. Lit and
     unlit look different; nothing says why. */
  function pathSheet(ui) {
    const L = ui.L, S = ui.S, ev = E.evaluate(L, S), nodes = E.nodes(L, S), byId = Object.fromEntries(nodes.map(n => [n.id, n])), nm = id => E.nodeName(byId[id]);
    const fids = E.buildable(L, S).filter(f => E.inScope(S, f));
    if (!drawFid) {
      const ok = fids.filter(f => (ev.metrics[f] || {}).working).length;
      return `<div class="psheet" role="status"><p class="ps-h">${SDT.icon('users', 15)} Tap a customer by ${SDT.esc(nm('internet'))} to draw their path. ${ok} of ${fids.length} work end to end.</p><p class="fine">Tap the ${SDT.esc(nm('internet'))} component to zoom in on them.</p></div>`;
    }
    const es = S.build.paths[drawFid] || [], lit = E.litEdges(L, S, drawFid), m = ev.metrics[drawFid], col = SDT.reqColor(L, drawFid);
    const arrow = (a, b) => ({ rr: '→', one: '→', two: '↔' })[E.kindOf(L, S, a, b)];
    const calls = es.map(([a, b]) => `<li class="${lit.has(a + '>' + b) ? 'lit' : 'unlit'} ${head === b ? 'here' : ''}"><button type="button" class="ps-call" data-pshead="${b}" aria-label="${SDT.esc(nm(a))} to ${SDT.esc(nm(b))}: carry on from ${SDT.esc(nm(b))}">${SDT.esc(nm(a))} ${arrow(a, b)} <b>${SDT.esc(nm(b))}</b></button><button type="button" class="ps-x" data-rqoff="${drawFid}|${a}>${b}" aria-label="Take ${SDT.esc(nm(a))} to ${SDT.esc(nm(b))} off this path">${SDT.icon('x', 13)}</button></li>`).join('');
    const h = head || 'internet', targets = nodes.filter(n => n.id !== h);
    return `<div class="psheet drawing" style="--rq:${col}" role="group" aria-label="Drawing the path for ${SDT.esc(reqTitle(L, drawFid))}">
      <div class="ps-top"><i class="rq-dot" aria-hidden="true"></i><b class="ps-t">${SDT.esc(reqTitle(L, drawFid))}</b><span class="ps-st ${m && m.working ? 'ok' : ''}">${m && m.working ? '✓ works end to end' : 'not working yet'}</span><button type="button" class="btn small" data-rqdone="1">Done</button></div>
      <div class="ps-walk">${walkBtns(ui, drawFid)}</div>
      ${es.length ? `<ol class="ps-calls">${calls}</ol>` : '<p class="fine">No calls yet: it starts at the Client.</p>'}
      <p class="ps-from">Next call from <b>${SDT.esc(nm(h))}</b> to:</p>
      <div class="ps-next">${targets.map(n => `<button type="button" class="ps-to" data-psto="${n.id}">${SDT.icon(n.id === 'internet' ? 'users' : SDT.catIcon(n.kind), 16)}<span>${SDT.esc(E.nodeName(n))}</span></button>`).join('')}</div>
      <div class="ps-foot">${h !== 'internet' ? `<button type="button" class="lnk" data-pshead="internet">Start again from the Client</button>` : ''}${drawLog.some(x => x[0] === drawFid) ? '<button type="button" class="lnk" data-rqundo="1">Undo the last call</button>' : ''}</div>
    </div>`;
  }
  function bringBoard(root) { const z = root.querySelector('.board-zone'); if (!z) return; const top = z.getBoundingClientRect().top + window.scrollY - ((document.getElementById('hud') || {}).offsetHeight || 0) - 8; window.scrollTo({ top, behavior: 'smooth' }); }
  /* Walking lives with the requirement on the map: its path sheet (phones) or pill (desktop). */
  function walkBtns(ui, fid) {
    const L = ui.L, S = ui.S, w = (S.build.walks || {})[fid], st = wState(ui, fid);
    return `<span class="walkbtns"><button type="button" class="btn small ${st === 'todo' || st === 'stale' ? 'primary' : ''}" data-walk="${fid}">▶ ${w ? 'Walk again' : 'Walk it'} <span class="cost free">free</span></button><button type="button" class="btn small runone" data-peak="${fid}">${SDT.icon('bolt', 13)} At ${SDT.word('peak')} (${E.W(L, S).dropX || 10}x) <span class="cost">${SDT.checkCost(L, 1)}</span></button></span>`;
  }
  function drawPill(ui) {
    if (!drawFid) return '';
    const L = ui.L, nodes = E.nodes(L, ui.S), h = head ? E.nodeName(nodes.find(n => n.id === head)) : null;
    return `<div class="placepill drawpill" style="--rq:${SDT.reqColor(L, drawFid)}"><i class="rq-dot" aria-hidden="true"></i><span class="pp-t">${h ? `<b>${SDT.esc(reqTitle(L, drawFid))}</b> from <b>${SDT.esc(h)}</b>: tap the next component` : `<b>${SDT.esc(reqTitle(L, drawFid))}</b>: tap the Client to start`}</span>${drawLog.some(x => x[0] === drawFid) ? '<button type="button" class="lnk" data-rqundo="1">Undo</button>' : ''}${walkBtns(ui, drawFid)}<button type="button" class="btn small" data-rqdone="1">Done</button></div>`;
  }
  function tray(ui) {
    const L = ui.L;
    return `<div class="tray" role="toolbar" aria-label="Components to place"><span class="tray-l">Build</span><div class="tray-list">${shopOf(L, ui.S).map(k => {
      const st = SDT.componentStats(k);
      return `<span class="sitem-w"><button type="button" class="sinfo" data-learn="${k}" aria-label="About ${SDT.esc(SDT.skinName(k, true))}">i</button><button type="button" class="sitem ${placing === k ? 'on' : ''}" data-shop="${k}" draggable="true" title="${SDT.esc(st.blurb || '')}"><span class="si-ico c-${st.cat}">${SDT.icon(SDT.catIcon(k), 16)}</span><span class="si-n">${SDT.esc(SDT.skinName(k, true))}</span><span class="si-c">${st.generic && st.cat !== 'service' && st.generic !== SDT.skinName(k, true) ? `<span class="si-g">${SDT.esc(st.generic)}</span> · ` : ''}${SDT.money(st.cost)} · ${st.days}d</span></button></span>`;
    }).join('')}</div></div>`;
  }

  /* ---------- High-level design, driven from the app (Dec 3) ----------
     The app from the API step is the Client: it replaces the blue Clients strip and the wandering
     customers here (launch day keeps its crowd). Screens: each requirement, its calls, Create paths and
     Walk it. Components: the toolbox, as a grid. Help: how it works, and free drawing behind Advanced.
     Automated runs keep the old design view unless config.hldApp is 'force'. */
  const appOn = ui => game() && E.pathMode(ui.S) && !SDT.isPrep() && (!navigator.webdriver || SDT.config.hldApp === 'force');
  const appName = ui => ui.L.name || 'Your app';
  const callsOf = (ui, fid) => ui.L.api.ops.filter(o => o.fid === fid && E.worldIs(ui.L, ui.S, o.when));
  const capW = x => /^[a-z][A-Z]/.test(x) ? x : x.charAt(0).toUpperCase() + x.slice(1);
  const callName = op => capW(String(op.need || op.id).replace(/^[A-Z][a-z]+ (?=[a-z])/, ''));
  function scrState(ui, fid) { const m = E.evaluate(ui.L, ui.S).metrics[fid], n = (ui.S.build.paths[fid] || []).length, st = wState(ui, fid);
    if (m && m.working) return st === 'peak' ? 'peak' : st === 'ok' ? 'walked' : st === 'bad' ? 'bad' : 'linked';
    return n ? 'part' : 'none'; }
  const SCR = { none: ['no path yet', 'no'], part: ['path incomplete', 'part'], linked: ['linked · walk it', 'part'], walked: ['✓ works', 'ok'], peak: ['✓ holds at 10x', 'ok'], bad: ['✗ breaks', 'no'] };
  /* The goal: the first screen that does not work yet; then the first that has not faced 10x. */
  function goalFid(ui) { const fs = reqs(ui); return fs.find(f => !['walked', 'peak'].includes(scrState(ui, f))) || fs.find(f => scrState(ui, f) !== 'peak') || null; }
  function goalLine(ui) {
    const fs = reqs(ui), g = goalFid(ui), L = ui.L;
    if (!g) return `<div class="hgoal done" role="status"><span class="hg-k">ALL ${fs.length} SCREENS</span><b>Every screen works and holds at 10x</b></div>`;
    const st = scrState(ui, g), f = L.features.find(x => x.id === g) || {}, k = fs.indexOf(g) + 1;
    const s1 = ['linked', 'walked', 'peak', 'bad'].includes(st), s2 = ['walked', 'peak'].includes(st), s3 = st === 'peak';
    const chip = (t, done, now) => `<span class="${done ? 'done' : now ? 'now' : ''}">${done ? '✓ ' : ''}${t}</span>`;
    /* Dec 8 ("creating links isn't obvious"): the goal line carries the next action itself, so the first step is
       one tap from where the eye already is; the rest of the line still opens the screen in the app. */
    const busy = drawFid || walking;
    const go = busy ? '' : !s1 ? `<button type="button" class="btn small primary hg-go" data-hlink="${g}">🔗 Create paths</button>`
      : !s2 ? `<button type="button" class="btn small primary hg-go" data-walk="${g}">▶ Walk it <span class="cost">free</span></button>`
      : !s3 ? `<button type="button" class="btn small hg-go" data-peak="${g}">${SDT.icon('bolt', 13)} At ${E.W(L, ui.S).dropX || 10}x <span class="cost">${SDT.checkCost(L, 1)}</span></button>` : '';
    return `<div class="hgoal-w"><button type="button" class="hgoal" data-hgoal="${g}" aria-label="Goal ${k} of ${fs.length}: make ${SDT.esc(f.title)} work. Open it in the app"><span class="hg-k">GOAL ${k} OF ${fs.length}</span><b>Make “${SDT.esc(f.title)}” work</b><span class="hg-ch">${chip('① Create its paths', s1, !s1)}${chip('② Walk it', s2, s1 && !s2)}${chip(`③ Holds at ${E.W(L, ui.S).dropX || 10}x`, s3, s2 && !s3)}</span></button>${go}</div>`;
  }
  function trailOf(ui, fid) {
    const es = ui.S.build.paths[fid] || [], nodes = E.nodes(ui.L, ui.S), nm = id => E.nodeName(nodes.find(n => n.id === id) || { id });
    const to = head || 'internet', prev = { internet: null }, q = ['internet'];
    while (q.length) { const x = q.shift(); if (x === to) break; es.forEach(([a, b]) => { if (a === x && !(b in prev)) { prev[b] = x; q.push(b); } }); }
    const ids = []; if (to in prev) for (let x = to; x != null; x = prev[x]) ids.unshift(x); else ids.push('internet', to);
    return ids.map(nm);
  }
  function appScreens(ui) {
    const L = ui.L, S = ui.S, fs = reqs(ui), g = goalFid(ui), ac = E.apiCheck(L, S);
    return `<div class="ap-list ha-list">${fs.map(f => {
      const st = scrState(ui, f), t = (L.features.find(x => x.id === f) || {}).title || f, cs = callsOf(ui, f), open = f === (openReq === '_none' ? null : openReq || g), w = (S.build.walks || {})[f];
      const callRows = cs.map(op => { const i = ac && ac.served[op.id], ep = i != null ? S.api.eps[i] : null; return `<li><span class="who" aria-hidden="true">👩</span><span class="nm"><b>${SDT.esc(callName(op))}</b><small>${ep ? SDT.esc(E.epLine(L, ep)) : 'no endpoint answers it'}</small></span></li>`; }).join('');
      const gs = open ? E.gauges(L, S, E.evaluate(L, S)).filter(x => x.fid === f) : [];
      const acts = st === 'none' ? `<button type="button" class="btn primary" data-hlink="${f}">🔗 Create paths</button>`
        : `<button type="button" class="btn ${['linked', 'bad'].includes(st) ? 'primary' : ''}" data-walk="${f}">▶ ${w ? 'Walk again' : 'Walk it'} <span class="cost free">free</span></button><button type="button" class="btn" data-hlink="${f}">🔗 ${st === 'part' ? 'Finish paths' : 'Change paths'}</button>${['walked', 'peak'].includes(st) ? `<button type="button" class="btn runone" data-peak="${f}">${SDT.icon('bolt', 13)} At ${E.W(L, S).dropX || 10}x <span class="cost">${SDT.checkCost(L, 1)}</span></button>` : ''}`;
      const tg = SDT.carry.nfrs(L, S, f);
      return `<div class="ap-ep ap-req ha-req ${open ? 'open' : ''} ${f === g ? 'goal' : ''}" data-hrow="${f}" style="--rq:${SDT.reqColor(L, f)}"><button type="button" class="ap-row" data-hopen="${f}" aria-expanded="${open}"><i class="rq-dot" aria-hidden="true"></i><span class="t"><b>${SDT.esc(t)}</b><small class="ap-sub">${cs.length} call${cs.length === 1 ? '' : 's'}${tg.length ? ` · <span class="ha-tg">${tg.map(x => `<i data-tcell="${SDT.esc(x.cell)}" title="${SDT.esc(x.q.name)} ${SDT.esc(x.target)}">${SDT.icon(x.q.icon || 'check', 11)} ${SDT.esc(x.target)}</i>`).join('')}</span>` : ''}</small></span><span class="ha-tag ${SCR[st][1]}">${SCR[st][0]}</span></button>
        ${open ? `<div class="ha-body"><ul class="ha-calls">${callRows}</ul>${w && st === 'bad' ? `<p class="ha-why">${SDT.esc(w.why || '')}</p>${modelFixBtn(ui, f)}` : ''}${gs.length ? `<div class="wk-nfr"><span class="wk-nfr-l">Non-functional</span>${gs.map(x => `<button type="button" class="nfrpin ${x.met ? 'ok' : 'miss'} ${nfrSel === x.cell ? 'on' : ''}" data-nfr="${x.cell}">${x.met ? '✓' : '✗'} ${SDT.esc(x.quality)} ${SDT.esc(x.target)} <b>${SDT.esc(x.actual)}</b></button>`).join('')}</div>` : ''}<div class="ha-acts">${acts}</div></div>` : ''}</div>`; }).join('')}</div>`;
  }
  function appComps(ui) {
    const L = ui.L, ks = shopOf(L, ui.S), cats = [...new Set(ks.map(k => SDT.componentStats(k).cat))];
    const lab = { edge: 'Edge', gateway: 'Gateways', service: 'Compute', compute: 'Compute', data: 'Data', cache: 'Caches', queue: 'Messaging', realtime: 'Real time', search: 'Search', storage: 'Storage', ops: 'Operations', blob: 'Storage' };
    return `<div class="ha-comps">${linkAdd ? `<p class="ha-note">Adding a component for <b>${SDT.esc(reqTitle(L, drawFid || ''))}</b>: it gets linked from <b>${SDT.esc(E.nodeName(E.nodes(L, ui.S).find(n => n.id === linkAdd) || { id: linkAdd }))}</b>.</p>` : '<p class="ha-note">Tap one, then a free spot on the map. Tap <b>i</b> to learn what it does.</p>'}${cats.map(c => `<h4>${SDT.esc(lab[c] || capW(c))}</h4><div class="ha-grid">${ks.filter(k => SDT.componentStats(k).cat === c).map(k => { const st = SDT.componentStats(k);
      return `<span class="sitem-w"><button type="button" class="sinfo" data-learn="${k}" aria-label="About ${SDT.esc(SDT.skinName(k, true))}">i</button><button type="button" class="sitem ${placing === k ? 'on' : ''}" data-shop="${k}" title="${SDT.esc(st.blurb || '')}"><span class="si-ico c-${st.cat}">${SDT.icon(SDT.catIcon(k), 16)}</span><span class="si-n">${SDT.esc(SDT.skinName(k, true))}</span><span class="si-c">${st.generic && st.cat !== 'service' && st.generic !== SDT.skinName(k, true) ? `<span class="si-g">${SDT.esc(st.generic)}</span> · ` : ''}${SDT.money(st.cost)} · ${st.days}d</span></button></span>`; }).join('')}</div>`).join('')}</div>`;
  }
  /* Components live on the map, not inside the app (Dec 8: "it's not clear you need to open the app to grab the
     components; make it more intrinsic"). A tray along the bottom of the map: tap one (or drag it), then a free spot.
     While a screen is being linked, "Add a component" points here and the new one is linked from where you are. */
  let paneTop = {};
  function compTray(ui) {
    if (walking || placing || phone()) return '';
    const L = ui.L, ks = shopOf(L, ui.S);
    const item = k => { const st = SDT.componentStats(k); return `<span class="ht-w"><button type="button" class="ht-i ${placing === k ? 'on' : ''}" data-shop="${k}" draggable="true" title="${SDT.esc(st.blurb || '')}"><span class="si-ico c-${st.cat}">${SDT.icon(SDT.catIcon(k), 15)}</span><span class="ht-n">${SDT.esc(SDT.skinName(k, true))}</span><span class="ht-c">${SDT.money(st.cost)} · ${st.days}d</span></button><button type="button" class="sinfo" data-learn="${k}" aria-label="About ${SDT.esc(SDT.skinName(k, true))}">i</button></span>`; };
    const from = linkAdd ? E.nodeName(E.nodes(L, ui.S).find(n => n.id === linkAdd) || { id: linkAdd }) : '';
    return `<div class="hld-tray ${linkAdd ? 'ask' : ''}" role="toolbar" aria-label="Components: tap one, then a free spot on the map"><div class="ht-h"><b>🧩 Components <span class="ht-n0">${ks.length}</span></b><small>${linkAdd ? `pick one: it's linked from ${SDT.esc(from)}` : 'tap one, then a free spot'}</small>${linkAdd ? '<button type="button" class="btn small ghost" data-hadd="0">Cancel</button>' : ''}</div><div class="ht-scroll"><button type="button" class="ht-arr l" data-htscroll="-1" aria-label="Scroll components left" tabindex="-1">‹</button><div class="ht-list">${ks.map(item).join('')}</div><button type="button" class="ht-arr r" data-htscroll="1" aria-label="More components" tabindex="-1">›</button></div></div>`;
  }
  function appHelp(ui) {
    const rv = ui.L.review || {}, x = E.W(ui.L, ui.S).dropX || 10;
    return `<div class="ha-help"><section><h4>How a screen gets to work</h4><ol><li><b>Create paths.</b> Pick a screen. For each of its calls, tap every component the request reaches, in order, starting at the Client. One tap is one link.</li><li><b>Walk it</b> (free). Watch the request travel the map and see where it gets stuck.</li><li><b>At ${x}x</b> (paid). The same walk at launch day's peak: does it hold?</li></ol><p class="fine">Hello Interview: go through each functional requirement and draw the path its calls take.</p></section>
      <section><h4>Stuck?</h4><button type="button" class="btn" data-review>${SDT.icon('search', 14)} Ask for a design review <span class="cost">${SDT.money(rv.cost || 1000)} · +${rv.days || 0.25}d · max ★★</span></button></section>
      <section><h4>Advanced</h4><label class="htoggle"><input type="checkbox" data-linkmode="1" ${linkMode ? 'checked' : ''}> Draw paths freely: drag from a component to the one it calls, for any screen</label></section></div>`;
  }
  function linkCard(ui) {
    const L = ui.L, S = ui.S, cs = callsOf(ui, drawFid), n = cs.length, k = Math.min(callIx, Math.max(0, n - 1)), op = cs[k], ac = E.apiCheck(L, S);
    const i = op && ac ? ac.served[op.id] : null, ep = i != null ? S.api.eps[i] : null, h = head || 'internet', nodes = E.nodes(L, S), hn = E.nodeName(nodes.find(x => x.id === h) || { id: h });
    const m = E.evaluate(L, S).metrics[drawFid], tr = trailOf(ui, drawFid);
    return `<div class="ha-link" style="--rq:${SDT.reqColor(L, drawFid)}" role="group" aria-label="Creating paths for ${SDT.esc(reqTitle(L, drawFid))}">
      <span class="ha-k">🔗 ${SDT.esc(reqTitle(L, drawFid).toUpperCase())}${n ? ` · CALL ${k + 1} OF ${n}` : ''}${op ? ` · ${SDT.esc(callName(op).toUpperCase())}` : ''}</span>
      ${ep ? `<code>${SDT.esc(E.epLine(L, ep))}</code>` : ''}
      <b class="ha-q">${m && m.working ? '✓ This screen works end to end. Walk it, or keep linking.' : `Where does the request go after <span class="ha-at">${SDT.esc(hn)}</span>? Tap that component on the map.`}</b>
      ${linksList(ui, drawFid)}
      <div class="ha-acts">${drawLog.some(x => x[0] === drawFid) ? '<button type="button" class="btn small" data-rqundo="1">↶ Undo</button>' : ''}<button type="button" class="btn small" data-hadd="1">🧩 Add a component</button>${k < n - 1 ? `<button type="button" class="btn small" data-hnext="1">Next call ›</button>` : ''}${m && m.working ? `<button type="button" class="btn small primary" data-walk="${drawFid}">▶ Walk it</button>` : ''}<button type="button" class="btn small ${m && m.working ? '' : 'primary'}" data-rqdone="1">Done</button></div></div>`;
  }
  /* The flow builder (phones, Dec 8: "rework high-level design on the phone: creating links isn't intuitive, the screen
     is crowded, with many links it's hard to tell what a requirement is missing, and how do you represent Redis?").
     One requirement at a time: tabs say which ones work; the map draws only that requirement's path; below it, the
     request flow is a list that starts at the app. "X calls next…" picks the next component (on the map, or a new
     one you then place); ✕ removes a hop; "X also calls…" adds a branch, which is how a cache or a queue sits
     beside the main chain. Walk it shows whether it works and where it stops. */
  /* Ordered one-way paths (Dec 9): one numbered row per path, in the order the request takes them, each tagged as a
     call, a reply or one-way, with ▲ ▼ to change the order and ✕ to remove it. Order matters: asking Redis before
     the database is what makes a cache answer reads. */
  function seqRows(ui, fid, o) {
    o = o || {};
    const L = ui.L, S = ui.S, es = S.build.paths[fid] || [], nodes = E.nodes(L, S), nm = id => id === 'internet' ? appName(ui) + ' app' : E.nodeName(nodes.find(n => n.id === id) || { id });
    const sq = E.seqRead(L, S, fid), w = (S.build.walks || {})[fid], badAt = w && !w.ok && w.seq != null ? w.seq : -1;
    const tag = { call: ['call', 'sends a request'], reply: ['reply', 'answers'], one: ['one-way', 'hands off, no answer'] };
    if (!es.length) return `<p class="hf-tip">Every request starts at ${SDT.esc(nm('internet'))}. Add its first path.</p>`;
    return `<ol class="hp-list">${es.map(([a, b], i) => { const k = tag[sq.kinds[i]] || tag.call; return `<li class="hp-row ${k[0]} ${i === badAt ? 'bad' : ''}"><span class="hp-n">${i + 1}</span><span class="hp-t"><b>${SDT.esc(nm(a))} <span aria-hidden="true">→</span> ${SDT.esc(nm(b))}</b><small class="hp-k">${k[0]}</small></span><span class="hp-ctl"><button type="button" class="hp-b" data-fmove="${SDT.esc(fid)}|${i}|-1" aria-label="Move path ${i + 1} up" ${i === 0 ? 'disabled' : ''}>▲</button><button type="button" class="hp-b" data-fmove="${SDT.esc(fid)}|${i}|1" aria-label="Move path ${i + 1} down" ${i === es.length - 1 ? 'disabled' : ''}>▼</button><button type="button" class="hp-b x" data-fdel="${SDT.esc(fid)}|${i}" aria-label="Remove path ${i + 1}, ${SDT.esc(nm(a))} to ${SDT.esc(nm(b))}">✕</button></span></li>`; }).join('')}</ol>`;
  }
  const seqEnd = (ui, fid) => { const es = ui.S.build.paths[fid] || []; return es.length ? es[es.length - 1][1] : 'internet'; };
  const flowOn = ui => appOn(ui) && phone();
  const curFlow = ui => { const fs = reqs(ui); if (!flowFid || !fs.includes(flowFid)) flowFid = goalFid(ui) || fs[0] || null; return flowFid; };
  const FST = { none: ['○', 'none'], part: ['◐', 'part'], linked: ['◐', 'part'], bad: ['✗', 'no'], walked: ['✓', 'ok'], peak: ['✓', 'ok'] };
  function flowTabs(ui) {
    const fs = reqs(ui), L = ui.L, cur = curFlow(ui), ok = fs.filter(f => ['walked', 'peak'].includes(scrState(ui, f))).length;
    return `<div class="hf-tabs" role="tablist" aria-label="Requirements: ${ok} of ${fs.length} work">${fs.map(f => { const st = scrState(ui, f), [ic, cl] = FST[st]; return `<button type="button" role="tab" class="hf-tab ${f === cur ? 'on' : ''}" data-flowf="${f}" aria-selected="${f === cur}" style="--rq:${SDT.reqColor(L, f)}"><i class="rq-dot" aria-hidden="true"></i>${SDT.esc(reqTitle(L, f))}<span class="hf-st ${cl}" aria-label="${SCR[st][0]}">${ic}</span></button>`; }).join('')}</div>`;
  }
  const catOf = k => (SDT.componentStats(k) || {}).cat || '';
  function flowPanel(ui) {
    const L = ui.L, S = ui.S, f = curFlow(ui); if (!f) return '';
    const nodes = E.nodes(L, S), nd = id => nodes.find(n => n.id === id) || { id, kind: id }, nm = id => id === 'internet' ? appName(ui) + ' app' : E.nodeName(nd(id));
    const es = S.build.paths[f] || [], kids = id => es.filter(e => e[0] === id).map(e => e[1]);
    const st = scrState(ui, f), w = (S.build.walks || {})[f], ac = E.apiCheck(L, S), cs = callsOf(ui, f);
    const arrow = (a, b) => ({ one: '→', two: '↔' })[E.kindOf(L, S, a, b)] || '⇄';
    const end = seqEnd(ui, f);
    const addB = `<button type="button" class="hf-addp" data-fpick="${SDT.esc(end)}">+ Add a path from ${SDT.esc(nm(end))}</button>`;
    const why = w && st === 'bad' ? `<p class="hf-why">✗ ${SDT.esc(w.why || '')}</p>${modelFixBtn(ui, f)}` : '';
    const stLine = st === 'none' ? `<p class="hf-tip">Paths are one-way: build the request out to the data and every answer back, in order, ending at the app.</p>`
      : st === 'part' ? '<p class="hf-tip">Not complete yet. Walk it to see where it stops.</p>'
      : st === 'linked' ? '<p class="hf-tip">Linked. Walk it to check it works.</p>'
      : st === 'walked' ? `<p class="hf-ok">✓ Works end to end${w && w.ms ? ' · ' + w.ms + ' ms' : ''}</p>` : st === 'peak' ? `<p class="hf-ok">✓ Holds at ${E.W(L, S).dropX || 10}x</p>` : '';
    const acts = st === 'none' ? '' : `<div class="hf-acts"><button type="button" class="btn small ${['part', 'linked', 'bad'].includes(st) ? 'primary' : ''}" data-walk="${f}">▶ ${w ? 'Walk again' : 'Walk it'} <span class="cost free">free</span></button>${['walked', 'peak'].includes(st) ? `<button type="button" class="btn small" data-peak="${f}">${SDT.icon('bolt', 13)} At ${E.W(L, S).dropX || 10}x <span class="cost">${SDT.checkCost(L, 1)}</span></button>` : ''}</div>`;
    return `<section class="hflow" aria-label="Request flow for ${SDT.esc(reqTitle(L, f))}" style="--rq:${SDT.reqColor(L, f)}">
      <div class="hf-h"><b>Make “${SDT.esc(reqTitle(L, f))}” work</b><span class="ha-tag ${SCR[st][1]}">${SCR[st][0]}</span></div>
      ${cs.length ? `<p class="hf-calls">${cs.map(op => { const i = ac && ac.served[op.id], ep = i != null ? S.api.eps[i] : null; return `<code>${SDT.esc(ep ? E.epLine(L, ep) : callName(op))}</code>`; }).join(' ')}</p>` : ''}
      ${seqRows(ui, f)}${addB}
      ${stLine}${why}${acts}
    </section>`;
  }
  function flowPicker(ui) {
    if (!flowPick) return '';
    const L = ui.L, S = ui.S, f = curFlow(ui), from = flowPick, nodes = E.nodes(L, S), es = S.build.paths[f] || [];
    const nm = id => id === 'internet' ? appName(ui) + ' app' : E.nodeName(nodes.find(n => n.id === id) || { id });
    const here = (from === 'internet' || nodes.some(n => n.id === 'internet') ? [] : [{ id: 'internet', kind: 'internet' }]).concat(nodes.filter(n => n.id !== from));
    const reached = ['internet'].concat(es.map(e => e[1])).filter((x, i, arr) => arr.indexOf(x) === i);
    const item = n => { const st = SDT.componentStats(n.kind) || {}; return `<button type="button" class="hf-pi" data-fto="${SDT.esc(n.id)}"><span class="si-ico c-${st.cat || ''}">${SDT.icon(n.id === 'internet' ? 'phone' : SDT.catIcon(n.kind), 15)}</span><span><b>${SDT.esc(nm(n.id))}</b><small>${n.id === 'internet' ? 'answers or pushes to the app' : es.some(e => e[0] === n.id && e[1] === from) ? 'answers it' : 'on the map'}</small></span></button>`; };
    const shop = shopOf(L, S).map(k => { const st = SDT.componentStats(k); return `<span class="hf-pw"><button type="button" class="hf-pi new" data-fnew="${k}"><span class="si-ico c-${st.cat}">${SDT.icon(SDT.catIcon(k), 15)}</span><span><b>${SDT.esc(SDT.skinName(k, true))}</b><small>new · ${SDT.money(st.cost)} · ${st.days}d</small></span></button><button type="button" class="sinfo" data-learn="${k}" aria-label="About ${SDT.esc(SDT.skinName(k, true))}">i</button></span>`; }).join('');
    return `<div class="hf-back" data-fpick=""></div><div class="hf-pick" role="dialog" aria-modal="true" aria-label="New path from ${SDT.esc(nm(from))}"><div class="hf-ph"><b>New path: ${SDT.esc(nm(from))} → …</b><button type="button" class="ha-x" data-fpick="" aria-label="Close">✕</button></div>
      <div class="hf-pb">${reached.length > 1 ? `<div class="hf-from"><span>From</span>${reached.map(x => `<button type="button" class="hf-fc ${x === from ? 'on' : ''}" data-fpick="${SDT.esc(x)}" aria-pressed="${x === from}">${SDT.esc(nm(x))}</button>`).join('')}</div>` : ''}${here.length ? `<h4>On your map</h4><div class="hf-grid">${here.map(item).join('')}</div>` : ''}<h4>Add a new one <small>then tap a free spot</small></h4><div class="hf-grid">${shop}</div></div></div>`;
  }
  /* Dec 8 ("it's not intuitive how to link components or remove links"): the screen's links are listed one per
     row, each with ✕ to remove it; tapping a component's name in the list carries on from there (to branch). */
  function linksList(ui, fid) {
    const es = ui.S.build.paths[fid] || [], h = head || seqEnd(ui, fid), nodes = E.nodes(ui.L, ui.S), nm = id => id === 'internet' ? appName(ui) + ' app' : E.nodeName(nodes.find(n => n.id === id) || { id });
    const reached = ['internet'].concat(es.map(e => e[1])).filter((x, i, arr) => arr.indexOf(x) === i);
    const from = reached.length > 1 ? `<div class="hf-from"><span>Next path starts at</span>${reached.map(x => `<button type="button" class="hf-fc ${x === h ? 'on' : ''}" data-pshead="${SDT.esc(x)}" aria-pressed="${x === h}">${SDT.esc(nm(x))}</button>`).join('')}</div>` : '';
    return `<div class="ha-links"><div class="ha-lh">Paths for this screen <small>in order · one-way · ▲ ▼ to reorder · ✕ removes</small></div>${seqRows(ui, fid)}${from}</div>`;
  }
  function appHtml(ui) {
    const fs = reqs(ui), ok = fs.filter(f => ['walked', 'peak'].includes(scrState(ui, f))).length, dock = !phone();
    const bar = `<div class="ap-bar"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 3h10v18H7zM11 18h2"></path></svg> <b>${SDT.esc(appName(ui))}</b><small>${walking ? 'walking…' : drawFid ? 'creating paths' : `${ok} of ${fs.length} work`}</small>${!dock && !walking && !drawFid ? `<button type="button" class="ha-x" data-happ="0" aria-label="Close the app">${SDT.icon('chevron-down', 16)}</button>` : ''}</div>`;
    if (walking) return `<div class="hld-app slim ${dock ? 'dock' : ''}" role="region" aria-label="${SDT.esc(appName(ui))}"><div class="ap-phone"><div class="ap-screen">${bar}<div class="ha-walk"><span class="ha-k">▶ WALKING · ${SDT.esc(reqTitle(ui.L, walking).toUpperCase())}</span><span class="ha-send"><span class="who" aria-hidden="true">👩</span><b>${SDT.esc((callsOf(ui, walking)[0] && callName(callsOf(ui, walking)[0])) || reqTitle(ui.L, walking))}</b><em>sending…</em></span></div></div></div></div>`;
    if (drawFid) return `<div class="hld-app slim ${dock ? 'dock' : ''}" role="region" aria-label="${SDT.esc(appName(ui))}"><div class="ap-phone"><div class="ap-screen">${bar}${linkCard(ui)}</div></div></div>`;
    if (!dock && !appOpen) return '';
    const tabs = `<div class="ap-tabs" role="tablist">${[['screens', '📱 Screens'], ['help', '🛟 Help']].map(([k, t]) => `<button type="button" role="tab" class="${appTab === k ? 'on' : ''}" data-hatab="${k}" aria-selected="${appTab === k}">${t}</button>`).join('')}</div>`;
    return `${dock ? '' : '<div class="hld-appback" data-happ="0"></div>'}<div class="hld-app ${dock ? 'dock' : 'sheet'}" role="${dock ? 'region' : 'dialog'}" aria-label="${SDT.esc(appName(ui))}"><div class="ap-phone"><div class="ap-screen">${bar}${tabs}<div class="ha-pane" data-hpane="${appTab}">${appTab === 'help' ? appHelp(ui) : appScreens(ui)}</div></div></div></div>`;
  }
  /* API → high-level design hand-off (Dec 3): each screen arrives with its calls, the endpoints that
     answer them and its targets, and lands on its row in the app. */
  function carryIn(root, ui) {
    const L = ui.L, S = ui.S, fs = reqs(ui), ac = E.apiCheck(L, S); if (!fs.length) return;
    SDT.carry({ title: 'From your API', sub: 'Each screen of the app comes with the calls you built and the targets you set. Now give each one a path through the system.', go: 'Put them in the app',
      before: () => { appOpen = true; appTab = 'screens'; openReq = '_none'; draw(root, ui); },
      groups: [{ label: 'Screens and their calls', items: fs.map(f => { const t = (L.features.find(x => x.id === f) || {}).title || f, cs = callsOf(ui, f), tg = SDT.carry.nfrs(L, S, f);
        return { style: `--c:${SDT.reqColor(L, f)}`, html: `<div class="cr-card"><b>📱 ${SDT.esc(t)}</b><i>${cs.map(op => { const i = ac && ac.served[op.id], ep = i != null ? S.api.eps[i] : null; return ep ? SDT.esc(E.epLine(L, ep)) : SDT.esc(callName(op)) + ' (no endpoint)'; }).join(' · ')}</i>${tg.length ? `<span class="cr-tg">${tg.map(x => SDT.carry.chip(x)).join('')}</span>` : ''}</div>`, to: () => root.querySelector(`.hld-app [data-hrow="${f}"]`) }; }) }],
      after: () => { openReq = null; draw(root, ui); } });
  }
  SDT.guide.now.build = ui => { const g = goalFid(ui); if (!g) return 'Every screen works and holds at 10x. Go Next.'; const st = scrState(ui, g), t = reqTitle(ui.L, g); return st === 'none' || st === 'part' ? (flowOn(ui) ? `Pick “${t}” in the tabs and add its paths, in order, out and back to the app.` : `Open the app, pick “${t}” and tap Create paths.`) : st === 'linked' || st === 'bad' ? `Walk “${t}” from the app to see if it works.` : `Check “${t}” holds at 10x, or move on.`; };
  function hldFoot(ui) {
    const fs = reqs(ui), ok = fs.filter(f => ['walked', 'peak'].includes(scrState(ui, f))).length, nx = (SDT.get('phase', 'build').nextLabel || (() => 'Next'))(ui);
    return `<div class="hld-foot">${ui.S.phase > 0 ? '<button type="button" class="btn ghost" data-act="back">‹ Back <span class="cost">+1d</span></button>' : ''}${phone() && !drawFid && !walking ? `<button type="button" class="btn primary ha-open ${Object.values(ui.S.build.paths || {}).some(x => x.length) ? '' : 'pulse'}" data-happ="1">📱 Open ${SDT.esc(appName(ui))} <span class="cost">${ok}/${fs.length}</span></button>` : '<span class="hf-sp"></span>'}<button type="button" class="btn ${ok === fs.length ? 'primary' : ''}" data-act="next">${SDT.esc(nx)}</button></div>`;
  }
  function coach(ui) {
    if (coachOff || drawFid || walking || appOpen || Object.values(ui.S.build.paths || {}).some(x => x.length)) return '';
    return `<div class="hld-coach" role="note">${SDT.castOn() ? '<span class="who" aria-hidden="true">🧑‍💼</span>' : ''}<p>${SDT.castOn() ? '<b>Sam</b><br>' : ''}Our app is on the map now: it's the <b>Client</b>. ${phone() ? '<b>Open it</b>' : 'In the app on the left,'} pick a screen and tap <b>Create paths</b>. Every screen needs a path through the system. Components are in the tray at the bottom of the map.</p><button type="button" class="ha-x" data-hcoach="0" aria-label="Dismiss">${SDT.icon('x', 14)}</button></div>`;
  }
  function draw(root, ui, bopts) {
    const sideHtml = side(ui), insp = side.insp || '';
    { const pn = root.querySelector('.ha-pane'); if (pn) paneTop[pn.dataset.hpane] = pn.scrollTop; }
    const AO = appOn(ui); if (AO && !editing) editing = true;
    const fe = fullEdit(), peek = phone() && !editing && !walking;
    SDT.board.aspect = null;
    document.body.classList.toggle('hld-edit', fe);
    document.body.classList.toggle('hld-link', linkMode && E.pathMode(ui.S));
    const solo = game();
    root.innerHTML = `<div class="build ${solo ? 'solo' : ''}">
      <section class="panel boardp ${fe ? 'editing' : ''} ${AO ? 'appon ' + (phone() ? 'phone' : 'docked') : ''}" ${fe ? `role="dialog" aria-modal="true" aria-label="${AO ? 'High-level design' : 'Edit your design'}"` : ''}>
      ${fe && AO ? `<div class="hedbar"><div class="hed-row"><b class="hed-t">${SDT.icon('map', 16)} ${SDT.esc(SDT.get('phase', 'build').short)}</b>${SDT.guide.btn(ui, 'btn small guidebtn-q')}<button type="button" class="btn small" data-hedview="1">${SDT.esc(ui.view === 'alt' ? SDT.board.art().mainLabel : SDT.board.art().altLabel)}</button></div>${flowOn(ui) ? flowTabs(ui) : goalLine(ui) + coach(ui)}</div>` : ''}
      ${fe && !AO ? `<div class="hedbar"><div class="hed-row"><b class="hed-t">${SDT.icon('gear', 16)} Editing</b><button type="button" class="btn small" data-hedview="1">${SDT.esc(ui.view === 'alt' ? SDT.board.art().mainLabel : SDT.board.art().altLabel)}</button><button type="button" class="btn small primary" data-hedit="0">Done</button></div><p class="hedsay" role="status">${drawFid ? '' : (() => { const fs = E.buildable(ui.L, ui.S).filter(f => E.inScope(ui.S, f)), ev = E.evaluate(ui.L, ui.S), ok = fs.filter(f => (ev.metrics[f] || {}).working).length; return `Pick a component below, then a free spot. Tap a customer in the Clients area to draw their path (${ok} of ${fs.length} work end to end).`; })()}</p></div>` : ''}
      <div class="board-h"><h2>Your system</h2>
        <div class="seg" role="group" aria-label="View"><button type="button" class="${ui.view !== 'alt' ? 'on' : ''}" data-view="main">${SDT.esc(SDT.board.art().mainLabel)}</button><button type="button" class="${ui.view === 'alt' ? 'on' : ''}" data-view="alt">${SDT.esc(SDT.board.art().altLabel)} <kbd>V</kbd></button></div></div>
        ${AO ? '' : tray(ui)}
        ${(() => { const ov = nfrOverlay(ui); return ov ? `<p class="nfrline">${SDT.esc(ov.line)} <button type="button" class="lnk" data-nfr="${nfrSel}">Hide</button></p>` : ''; })()}
        ${AO ? '' : rail(ui)}
        <div class="board-zone">
          <div class="board-wrap ${placing ? 'placing' : ''} ${drawFid ? 'linking' : ''}" id="board"></div>${drawFid ? `<style>.board-wrap.linking .bldg[data-id="${CSS.escape(head || 'internet')}"]{animation:none;filter:drop-shadow(0 0 0 #ffd60a) drop-shadow(0 0 6px #ffd60a)}</style>` : ''}
          <div class="mapctl" role="group" aria-label="Zoom"><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-zoom="out" aria-label="Zoom out">−</button><button type="button" data-zoom="fit" aria-label="Fit: show the whole system" title="Fit: show the whole system">${SDT.icon('fit', 17)}</button><button type="button" data-rot="-1" aria-label="Rotate left" title="Rotate left">⟲</button><button type="button" data-rot="1" aria-label="Rotate right" title="Rotate right">⟳</button>${E.pathMode(ui.S) && (!AO || linkMode) ? `<button type="button" class="mc-link ${linkMode ? 'on' : ''}" data-linkmode="1" aria-pressed="${linkMode}" aria-label="Link: drag from one component to another" title="Link: drag from one component to another">${SDT.icon('link', 18)}</button>` : ''}${!phone() && !AO ? (fe ? `<button type="button" class="mc-full on" data-hedit="0" aria-label="Leave full screen" title="Leave full screen">${SDT.icon('shrink', 17)}</button>` : `<button type="button" class="mc-full" data-hedit="1" aria-label="Full screen" title="Full screen">${SDT.icon('expand', 17)}</button>`) : ''}<button type="button" class="mc-view" data-hedangle="1" aria-label="View: ${angle()[1]}. Tap to change" title="View: ${angle()[1]}"><span>${angle()[1]}</span></button></div>
          <div class="mmwrap"></div>
          ${solo && !placing ? mapBar(ui) + (AO ? '' : reqOverlay(ui)) : ''}
          ${AO ? (fe ? '' : coach(ui)) + (phone() ? '' : appHtml(ui)) : ''}
          ${AO && !peek ? compTray(ui) : ''}
          ${peek ? `<button type="button" class="editcover" data-hedit="1" aria-label="Edit your design, full screen"><span class="ec-chip">${SDT.icon('gear', 15)} Tap to edit</span></button>` : ''}
          ${placing || drawFid ? '' : pop(ui)}
          ${placing || phone() || AO ? '' : drawPill(ui)}
          ${E.pathMode(ui.S) && !placing ? `<div class="flowkey${SDT.fold.cls('key')}" data-ovf="key" role="group" aria-label="How to read the paths: tap one for what it means">${SDT.fold.btn('key', 'Key')}<button type="button" data-tipk="kind-one"><b aria-hidden="true">→</b>One-way</button><button type="button" data-tipk="kind-rr"><b aria-hidden="true">⇄</b>Request and reply</button><button type="button" data-tipk="kind-two"><b aria-hidden="true">↔</b>Two-way stream</button><button type="button" data-tipk="kind-off"><b class="off" aria-hidden="true">┄</b>Not wired right</button><span class="fk-q" aria-hidden="true">?</span></div>` : ''}
          ${placing ? `<div class="placepill">${SDT.icon(SDT.catIcon(placing), 15)}<span class="pp-t">Tap a spot for <b>${SDT.esc(SDT.skinName(placing, true))}</b></span> <span class="cost">${SDT.money(SDT.componentStats(placing).cost)} · ${SDT.componentStats(placing).days}d</span>${(() => { const have = ui.mode() === 'full' && E.nodes(ui.L, ui.S).some(n => n.kind === placing), rc = have ? E.replicaCost(ui.S, placing) : null; const same = E.nodes(ui.L, ui.S).find(n => n.kind === placing), dv = same && ui.mode() === 'full' && !dived(ui, same.id) ? ` · +${ui.L.diveDays || 0.25}d deep dive` : ''; return rc != null ? `<span class="pp-or">or tap a ${SDT.esc(SDT.skinName(placing, true))} to add a copy <span class="cost">+${SDT.money(rc)}/mo${dv}</span></span>` : ''; })()}<button type="button" class="lnk" data-shop="${placing}">Cancel</button></div>` : ''}
        </div>
        ${phone() && E.pathMode(ui.S) && !placing && !AO ? pathSheet(ui) : ''}
        ${flowOn(ui) && !drawFid ? flowPanel(ui) + flowPicker(ui) : ''}
        ${AO && phone() ? appHtml(ui) : ''}${AO && !(phone() && (drawFid || walking)) ? hldFoot(ui) : ''}
        ${traceView ? (() => { const tv = traceView, end = tv.shown >= tv.hops.length, good = tv.ok && (!tv.load || tv.holds), h = tv.hops[tv.shown - 1] || {};
          return `<p class="tracecap ${end ? (good ? 'ok' : 'no') : ''}">${SDT.esc(end ? (!tv.ok ? tv.why : tv.load ? `${tv.reply} · ${tv.verdict}` : `${tv.reply} in ${tv.ms} ms: ${tv.line}`) : (h.text || '') + (h.load ? ' ⚡ ' + h.load : ''))}</p>`; })() : ''}
        <p class="fine maphint">${matchMedia('(pointer: coarse)').matches ? 'Pinch or use + and − to zoom; drag sideways to look around.' : 'Ctrl + scroll (or pinch) to zoom, drag the ground to look around; the overview in the corner jumps anywhere.'}</p>
        <p class="fine">${placing ? 'Esc to cancel.' : E.pathMode(ui.S) && phone() ? 'Pick a component below, then tap a spot for it. To connect things, tap a customer in the blue Clients area: each one wants one requirement, and its path is built one call at a time.' : E.pathMode(ui.S) ? 'Pick a component below (or drag it onto the map), then tap a free spot. Each customer in the blue Clients area wants one requirement: tap one (or drag it onto a component), then tap each component their request passes through, in order. Tap a component already on the path to branch from it. Tap i on any component to learn what it does.' : 'Pick a component below (or drag it onto the map), then tap a free spot. Roads run the way calls go: tap a component, then the one it calls (or drag from one to the other). Tap i on any component to learn what it does.'}</p>
      </section>
      ${solo ? '' : `<div class="side">${sideHtml}</div>`}</div>`;
    { const pn = root.querySelector('.ha-pane'); if (pn && paneTop[pn.dataset.hpane]) pn.scrollTop = paneTop[pn.dataset.hpane]; }
    { const tl = root.querySelector('.hld-tray .ht-list'), tw = tl && tl.parentElement;
      if (tl) { const upd = () => { tw.classList.toggle('at-start', tl.scrollLeft < 4); tw.classList.toggle('at-end', tl.scrollLeft + tl.clientWidth >= tl.scrollWidth - 4); };
        tl.scrollLeft = paneTop.tray || 0; tl.addEventListener('scroll', () => { paneTop.tray = tl.scrollLeft; upd(); }, { passive: true }); upd();
        tw.querySelectorAll('[data-htscroll]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); tl.scrollBy({ left: +b.dataset.htscroll * tl.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); })); } }
    if (fe) { const z = (root.querySelector('.board-wrap') || root.querySelector('.board-zone')).getBoundingClientRect(); if (z.width > 0 && z.height > 0) SDT.board.aspect = z.height / z.width;
      /* The map's box changes height (a sheet opens or closes): keep the view's centre and width. */
      const v = SDT.board.view; if (v && SDT.board.aspect) { const cy = v.y + v.h / 2; v.h = v.w * SDT.board.aspect; v.y = cy - v.h / 2; }
      /* Opening the editor frames what is built, after the first draw (below). */
      if (edFresh) edFresh = 'post'; }
    SDT.board.draw(root.querySelector('#board'), ui, boardOpts(ui, bopts));
    /* Opening the phone editor frames what is built, from the queue at the Client, zoomed in enough
       to tap a customer (at most 560 wide), and never the empty sky above it. */
    if (fe && edFresh === 'post' && !phone()) edFresh = false;
    if (fe && edFresh === 'post') { edFresh = false; const sv = root.querySelector('#board svg.board'); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      sv.querySelectorAll('.bldg, .cust').forEach(el => { try { const bb = el.getBBox(); x0 = Math.min(x0, bb.x); y0 = Math.min(y0, bb.y); x1 = Math.max(x1, bb.x + bb.width); y1 = Math.max(y1, bb.y + bb.height); } catch (er) { /* fine */ } });
      if (x1 > x0) { const asp = SDT.board.aspect || 1.6, w = appOn(ui) ? Math.min(560, Math.max(300, (x1 - x0) + 30)) : Math.min(560, Math.max(360, (x1 - x0) + 60)), h = w * asp; SDT.board.view = { x: x0 - 16, y: (y0 + y1) / 2 - h * 0.4, w, h }; refreshCam(root, ui); } }
    /* Phones drawing a path: the room folds to its speech line and the sheet pins over the bottom, so the map stays in view. */
    document.body.classList.toggle('path-drawing', !!drawFid && phone() && E.pathMode(ui.S));
    { const bar = document.getElementById('ceo'); if (bar) document.documentElement.style.setProperty('--barh', bar.getBoundingClientRect().height + 'px'); }
    SDT.crew.attach(root.querySelector('#board'), ui.view, SDT.engine.team(ui.L, ui.S).size);
    /* Wider screens keep the top bar and the step tabs above the design view (Dec 4). */
    if (AO) { const sec = root.querySelector('.boardp.editing.appon'), st = document.getElementById('strip'); if (sec) { const wide = !phone() && st; if (wide && window.scrollY) window.scrollTo(0, 0); sec.style.top = wide ? Math.round(st.getBoundingClientRect().bottom) + 'px' : ''; } }
    camExtras(root, ui);
    requestAnimationFrame(() => placePop(root));
    /* No hand-off here (Dec 4): the step opens straight on the map. The screens' calls and targets are in the app. */
  }

  function place(root, ui, lot) {
    const S = ui.S, L = ui.L, c = +lot.dataset.c, r = +lot.dataset.r, lr = lot.getBoundingClientRect(), kind = placing;
    const id = 'b' + S.build.next++;
    S.build.items.push({ id, kind, c, r });
    const grew = E.grow(L, S, c, r), it = S.build.items[S.build.items.length - 1];
    if (grew.length) SDT.board.view = null;
    const st = SDT.componentStats(kind);
    SDT.sound.play('pop');
    placing = null; selected = null;
    draw(root, ui); ui.refresh(lr);
    const nb = root.querySelector(`.bldg[data-id="${id}"]`); if (nb) nb.classList.add('drop');
    if (linkAdd && drawFid && appOn(ui)) { const from = linkAdd; linkAdd = null; setTimeout(() => pathAdd(root, ui, from, id), 350); }
    if (flowPend && appOn(ui)) { const { fid, from, kind } = flowPend; flowPend = null; const it = (ui.S.build.items || []).find(x => x.id === id); if (!kind || !it || it.kind === kind) setTimeout(() => pathAdd(root, ui, from, id, fid), 350); }
    SDT.crew.send([{ c: it.c, r: it.r }], { n: Math.min(3, Math.ceil(st.days * 2)), work: 900 + st.days * 900, workMood: 'idle', doneMood: 'happy' });
    if (E.cashLeft(L, S) < 0) say(ui, 'We are out of money! Remove something.', 'sweat');
    else say(ui, `${SDT.skinName(kind, true)} is up.${grew.length ? ' The block grew ' + [grew.some(x => x === 'left' || x === 'right') && 'a column', grew.some(x => x === 'top' || x === 'bottom') && 'a row'].filter(Boolean).join(' and ') + ' beside it, so there is room to keep building.' : ''} Now connect it: tap it, then the component it calls.`);
  }
  /* The same building dropped on itself scales it out: one more instance (or read replica). Another kind there: the lot is taken. */
  function copyOnto(root, ui, b) {
    const S = ui.S, id = b.dataset.id, n = E.nodes(ui.L, S).find(x => x.id === id), kind = placing, br = b.getBoundingClientRect();
    if (!n) return;
    if (n.kind !== kind) { SDT.sound.play('error'); say(ui, `That spot already has ${E.nodeName(n)}. Pick a free spot${E.nodes(ui.L, S).some(x => x.kind === kind) ? `, or drop ${SDT.skinName(kind, true)} on the ${SDT.skinName(kind, true)} you have to add a copy` : ''}.`, 'sweat'); return; }
    if (ui.mode() !== 'full') { placing = null; selected = null; SDT.sound.play('error'); draw(root, ui); say(ui, `One ${SDT.skinName(kind, true)} is enough here. Scaling out with more copies is a deep dive, which is Full mode.`, 'sweat'); return; }
    const r = E.addReplica(S, id);
    placing = null; selected = null;
    if (!r.ok) { SDT.sound.play('error'); draw(root, ui); say(ui, r.why, 'sweat'); return; }
    SDT.sound.play('pop'); draw(root, ui); ui.refresh(br);
    const nb = root.querySelector(`.bldg[data-id="${id}"]`); if (nb) nb.classList.add('drop');
    const what = r.k === 'inst' ? `${r.n} instances now` : `${r.n - 1} read replica${r.n - 1 === 1 ? '' : 's'} beside the primary now`;
    say(ui, `${r.nm}: ${what}, scaled out horizontally. ${r.dm > 0 ? `+${SDT.money(r.dm)} a month.` : ''}${r.dive ? ` Deep dive opened: +${ui.L.diveDays || 0.25} day.` : ''} Fewer? Its deep dive has the count.`);
  }
  /* Move: the building picks up (roads, copies and settings come along) and lands on a free lot. */
  function startMove(root, ui, id) {
    moving = id; selected = null; placing = null; roadSel = null; crewSel = false; SDT.sound.play('click'); draw(root, ui);
    const n = E.nodes(ui.L, ui.S).find(x => x.id === id);
    say(ui, `Tap a free spot for ${E.nodeName(n)}. Its roads come with it. Tap it again or press Esc to keep it where it is.`);
  }
  function moveTo(root, ui, lot) {
    const S = ui.S, it = S.build.items.find(x => x.id === moving), lr = lot.getBoundingClientRect();
    moving = null; if (!it) { draw(root, ui); return; }
    it.c = +lot.dataset.c; it.r = +lot.dataset.r;
    const grew = E.grow(ui.L, S, it.c, it.r); if (grew.length) SDT.board.view = null;
    SDT.sound.play('pop'); draw(root, ui); ui.refresh(lr); ui.save();
    const nb = root.querySelector(`.bldg[data-id="${it.id}"]`); if (nb) nb.classList.add('drop');
    say(ui, `${E.nodeName(it)} moved. Same roads, new spot.`);
  }
  function remove(ui, id) {
    const S = ui.S;
    S.build.items = S.build.items.filter(n => n.id !== id);
    S.build.roads = S.build.roads.filter(r => r[0] !== id && r[1] !== id);
    if (E.pathMode(S)) { Object.keys(S.build.paths).forEach(f => { S.build.paths[f] = S.build.paths[f].filter(r => r[0] !== id && r[1] !== id); }); E.syncRoads(S); if (head === id) head = 'internet'; }
    selected = null;
    SDT.sound.play('crumple');
  }

  SDT.define('phase', 'build', {
    /* Quick has no deep dives (the scaling chips belong to Full), so it is plain High-level design there. */
    get title() { return quickMode() ? 'High-level design' : 'High-level design and deep dives'; },
    get short() { return quickMode() ? 'High-level design' : 'High-level / Deep dives'; },
    get hi() { return quickMode() ? 'High-level design' : 'High-level design · Deep dives'; }, nextLabel: ui => { const ph = ui.phases(), n = SDT.get('phase', ph[ph.indexOf('build') + 1]); return n ? (n.short || n.title) + ' ›' : 'Next'; },

    render(root, ui) {
      SDT.board.flat = baseFlat();
      /* An older save drew roads: it becomes requirement paths on the way in. */
      if (!E.pathMode(ui.S)) { E.toPaths(ui.L, ui.S); ui.save(); }
      /* The app-driven design uses ordered one-way paths (Dec 9); Interview prep and the older view keep the earlier rules. */
      if (appOn(ui) && !E.SEQ(ui.S)) { E.toSeq(ui.L, ui.S); ui.save(); }
      placing = null; moving = null; drawFid = null; head = null; drawLog = []; selected = null; roadSel = null; crewSel = false; nfrSel = null; tracing = null; traceView = null; walking = null; openReq = null; editing = false; linkMode = false; appOpen = false; appTab = 'screens'; callIx = 0; linkAdd = null; if (appOn(ui)) { editing = true; edFresh = true; }
      { SDT.board.size(ui.L, ui.S); const T = SDT.board.theme(ui.view), f = SDT.board.full(T);
        if (!SDT.board.view && innerWidth < 600 && f.w > 560) { const w = 560, h = w * f.h / f.w; SDT.board.view = { x: 0, y: (f.h - h) / 2, w, h }; } }
      draw(root, ui);
      /* The phone's Back button (or Esc) closes the full-screen editor. */
      edRoot = root; edUi = ui;
      if (!popHooked) { popHooked = true;
        addEventListener('popstate', () => { if (editing && edRoot && edRoot.isConnected) { editing = false; placing = null; drawFid = null; head = null; SDT.board.view = null; SDT.board.flat = baseFlat(); draw(edRoot, edUi); } });
        /* iOS pinches the page with gesture events: not while the editor is open. */
        ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => { if (editing && document.body.classList.contains('hld-edit')) e.preventDefault(); }, { passive: false }));
        document.addEventListener('touchmove', e => { if (editing && e.touches && e.touches.length > 1 && document.body.classList.contains('hld-edit') && !e.target.closest('.board-zone')) e.preventDefault(); }, { passive: false });
        addEventListener('keydown', e => { if (e.key === 'Escape' && edRoot && edRoot.isConnected && edUi && appOn(edUi) && appOpen && !placing) { appOpen = false; draw(edRoot, edUi); return; } if (e.key === 'Escape' && editing && !placing && !drawFid && !moving && edRoot && edRoot.isConnected && !(edUi && appOn(edUi))) { const d = edRoot.querySelector('[data-hedit="0"]'); if (d) d.click(); } }); }
      /* Desktop: drag a building from the tray straight onto a lot. */
      root.ondragstart = e => { const sh = e.target.closest && e.target.closest('[data-shop]'); if (!sh) return; placing = sh.dataset.shop; selected = null; e.dataTransfer.setData('text/plain', placing); e.dataTransfer.effectAllowed = 'copy'; root.querySelector('.board-wrap').classList.add('placing'); SDT.board.draw(root.querySelector('#board'), ui, boardOpts(ui, { placing: true })); };
      root.ondragover = e => { const bl = e.target.closest && e.target.closest('.bldg'); if (bl && placing && (E.nodes(ui.L, ui.S).find(n => n.id === bl.dataset.id) || {}).kind === placing) { e.preventDefault(); return; } const lot = e.target.closest && e.target.closest('.lot.free'); if (lot && placing) { e.preventDefault(); root.querySelectorAll('.lot.hover').forEach(x => x.classList.remove('hover')); lot.classList.add('hover'); } };
      root.ondrop = e => { const bl = e.target.closest && e.target.closest('.bldg'); if (bl && placing) { e.preventDefault(); copyOnto(root, ui, bl); return; } const lot = e.target.closest && e.target.closest('.lot.free'); if (lot && placing) { e.preventDefault(); place(root, ui, lot); } };
      root.ondragend = () => { if (placing && !root.querySelector('.placepill')) draw(root, ui); };
      /* Desktop: drag from one building to another to draw a road. A line
         follows the pointer; letting go on a building makes the road. */
      let drag = null, dragged = false;
      const endDrag = () => { if (drag && drag.svg) drag.svg.remove(); root.querySelectorAll('.bldg.dropto').forEach(x => x.classList.remove('dropto')); drag = null; };
      /* Pan (drag the ground), pinch (two fingers) and the overview. */
      const pts = new Map(); let pan = null, pinch = null;
      const svgOf = () => root.querySelector('#board svg.board'), TT = () => SDT.board.theme(ui.view);
      root.onpointerdown = e => {
        /* The map's own buttons are buttons: they never start a pan or a pinch. */
        if (e.target.closest('.mapctl')) { dragged = false; return; }
        const mmv = e.target.closest('.minimap');
        if (mmv) { const P = SDT.board.toCanvas(mmv, e.clientX, e.clientY); SDT.board.centerOn(TT(), P.x, P.y); refreshCam(root, ui); pan = { mm: mmv }; e.preventDefault(); return; }
        const onBoard = e.target.closest('#board');
        if (onBoard) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; pan = null; drag = null; return; }
        if (((e.pointerType === 'mouse' && e.button === 0) || (linkMode && e.target.closest('.bldg'))) && !placing && !walking && ui.phases()[ui.S.phase] === 'build') { const rqc = e.target.closest('[data-rq],[data-door]'); if (rqc) { drag = { rq: rqc.dataset.rq || rqc.dataset.door, x: e.clientX, y: e.clientY, el: rqc }; return; } const b = e.target.closest('.bldg'); if (b && b.dataset.id) { drag = { id: b.dataset.id, x: e.clientX, y: e.clientY, el: b }; return; } }
        if (onBoard && !e.target.closest('.bldg') && (e.button === 0 || e.pointerType !== 'mouse')) pan = { x: e.clientX, y: e.clientY, moved: false };
      };
      const panMove = e => {
        if (pan && pan.mm) { const P = SDT.board.toCanvas(pan.mm, e.clientX, e.clientY); SDT.board.centerOn(TT(), P.x, P.y); refreshCam(root, ui); return; }
        if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1; SDT.board.zoomAt(TT(), svgOf(), d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d; refreshCam(root, ui); dragged = true; return; }
        if (!pan || drag) return;
        const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
        if (!pan.moved && Math.hypot(dx, dy) < 6) return;
        const sv = svgOf(); if (!sv) return;
        const T = TT(); if (!SDT.board.zoomed(T)) return;
        pan.moved = true; dragged = true;
        const c = SDT.board.cam(T), k = c.w / sv.getBoundingClientRect().width;
        SDT.board.panBy(T, -dx * k, -dy * k); pan.x = e.clientX; pan.y = e.clientY; refreshCam(root, ui);
      };
      const endPtr = e => { pts.delete(e.pointerId); if (pts.size < 2 && pinch) { pinch = null; setTimeout(() => { dragged = false; }, 0); } if (pts.size < 2) pinch = null; if (pan && pan.moved) setTimeout(() => { dragged = false; }, 0); if (!pts.size) pan = null; };
      root.onpointercancel = endPtr;
      root.onwheel = e => {
        if (!e.target.closest('#board') || !(e.ctrlKey || e.metaKey)) return;
        e.preventDefault(); SDT.board.zoomAt(TT(), svgOf(), Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY); refreshCam(root, ui);
      };
      root.ondblclick = e => { if (!e.target.closest('#board') || e.target.closest('.bldg')) return; SDT.board.zoomAt(TT(), svgOf(), 1.6, e.clientX, e.clientY); refreshCam(root, ui); };
      root.onpointermove = e => {
        panMove(e);
        if (!drag) return;
        if (!e.buttons) { endDrag(); return; }
        if (!drag.svg && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        const wrap = root.querySelector('.board-wrap'); if (!wrap) return;
        const wr = wrap.getBoundingClientRect();
        if (!drag.svg) {
          const br = drag.el.getBoundingClientRect();
          drag.ox = br.left + br.width / 2 - wr.left; drag.oy = br.top + br.height / 2 - wr.top;
          drag.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); drag.svg.setAttribute('class', 'dragroad');
          drag.svg.innerHTML = '<defs><marker id="drg-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs><line marker-end="url(#drg-a)"/>';
          wrap.appendChild(drag.svg); drag.el.classList.add('dragfrom'); document.getSelection().removeAllRanges();
        }
        const ln = drag.svg.querySelector('line');
        ln.setAttribute('x1', drag.ox); ln.setAttribute('y1', drag.oy); ln.setAttribute('x2', e.clientX - wr.left); ln.setAttribute('y2', e.clientY - wr.top);
        const over = document.elementFromPoint(e.clientX, e.clientY), t = over && over.closest && over.closest('.bldg');
        root.querySelectorAll('.bldg.dropto').forEach(x => { if (x !== t) x.classList.remove('dropto'); });
        if (t && t.dataset.id !== drag.id) t.classList.add('dropto');
        e.preventDefault();
      };
      root.onpointerup = e => {
        endPtr(e);
        if (!drag) return;
        const was = drag.svg, from = drag.id, drag0rq = drag.rq; drag.el.classList.remove('dragfrom'); endDrag();
        if (!was) return;
        dragged = true; setTimeout(() => { dragged = false; }, 0);
        const over = document.elementFromPoint(e.clientX, e.clientY), t = over && over.closest && over.closest('.bldg');
        if (drag0rq) { drawFid = drag0rq; head = 'internet';
          if (t && t.dataset.id && t.dataset.id !== 'internet') pathAdd(root, ui, 'internet', t.dataset.id);
          else { SDT.sound.play('whoosh'); draw(root, ui); say(ui, `${reqTitle(ui.L, drawFid)}: this customer starts at the Client. Tap the first component their request reaches.`); }
          return; }
        if (t && t.dataset.id && t.dataset.id !== from) { if (E.pathMode(ui.S) && (linkMode || !drawFid)) linkDrop(root, ui, from, t.dataset.id); else if (drawFid) pathAdd(root, ui, from, t.dataset.id); else connect(root, ui, from, t.dataset.id, false); }
      };
      root.onchange = e => {
        const rn = e.target.closest && e.target.closest('[data-rename]'); if (!rn) return;
        const it = ui.S.build.items.find(x => x.id === rn.dataset.rename); if (!it) return;
        const v = rn.value.trim().slice(0, 24); if (v) it.name = v; else delete it.name;
        ui.save(); SDT.sound.play('click'); setTimeout(() => draw(root, ui), 0); say(ui, v ? `Renamed: ${v}. The name is for you and the interviewer; the design only cares which paths pass through it.` : 'Back to its plain name.');
      };
      root.onclick = e => {
        if (dragged && !e.target.closest('.mapctl')) { dragged = false; return; }
        dragged = false;
        /* The app (Dec 3). */
        if (appOn(ui)) { const g = sel => e.target.closest(sel), L0 = ui.L, S0 = ui.S;
          if (g('[data-happ]')) { appOpen = g('[data-happ]').dataset.happ === '1'; if (appOpen) { if (appTab === 'comps') appTab = 'screens'; coachOff = true; } SDT.sound.play(appOpen ? 'whoosh' : 'click'); draw(root, ui); if (appOpen) { const t = root.querySelector('.hld-app [data-hatab].on'); if (t) t.focus({ preventScroll: true }); } return; }
          if (g('[data-hcoach]')) { coachOff = true; SDT.sound.play('click'); draw(root, ui); return; }
          if (g('[data-hatab]')) { appTab = g('[data-hatab]').dataset.hatab; if (appTab !== 'comps') linkAdd = null; SDT.sound.play('click'); draw(root, ui); const t = root.querySelector(`[data-hatab="${appTab}"]`); if (t) t.focus({ preventScroll: true }); return; }
          if (g('[data-hopen]')) { const f = g('[data-hopen]').dataset.hopen; openReq = openReq === f ? '_none' : f; SDT.sound.play('click'); draw(root, ui); const b2 = root.querySelector(`[data-hopen="${f}"]`); if (b2) b2.focus({ preventScroll: true }); return; }
          if (g('[data-hgoal]')) { openReq = g('[data-hgoal]').dataset.hgoal; appOpen = true; appTab = 'screens'; coachOff = true; SDT.sound.play('click'); draw(root, ui); return; }
          if (g('[data-fmove]')) { const [f, i, d] = g('[data-fmove]').dataset.fmove.split('|'), es = S0.build.paths[f] || [], a = +i, b = a + +d; if (b < 0 || b >= es.length) return; [es[a], es[b]] = [es[b], es[a]]; E.syncRoads(S0); if (drawFid === f) head = seqEnd(ui, f); ui.save(); SDT.sound.play('click'); draw(root, ui); ui.refresh(); const nb = root.querySelector(`[data-fmove="${f}|${b}|${d}"]`) || root.querySelector(`[data-fmove="${f}|${b}|${-d}"]`); if (nb) nb.focus({ preventScroll: true }); return; }
          if (g('[data-fdel]')) { const [f, i] = g('[data-fdel]').dataset.fdel.split('|'), es = S0.build.paths[f] || []; const [x] = es.splice(+i, 1); drawLog = drawLog.filter(y => !(y[0] === f && y[1] === x[0] && y[2] === x[1])); E.syncRoads(S0); if (drawFid === f) head = seqEnd(ui, f); ui.save(); SDT.sound.play('click'); draw(root, ui); ui.refresh(); return; }
          if (g('[data-flowf]')) { flowFid = g('[data-flowf]').dataset.flowf; flowPick = null; selected = null; roadSel = null; SDT.sound.play('click'); draw(root, ui); return; }
          if (g('[data-fpick]')) { flowPick = g('[data-fpick]').dataset.fpick || null; SDT.sound.play('click'); draw(root, ui); if (flowPick) { const b = root.querySelector('.hf-pick .hf-pi'); if (b) b.focus({ preventScroll: true }); } return; }
          if (g('[data-fto]')) { const to = g('[data-fto]').dataset.fto, from = flowPick; flowPick = null; pathAdd(root, ui, from, to, curFlow(ui)); return; }
          if (g('[data-fnew]')) { const k = g('[data-fnew]').dataset.fnew; flowPend = { fid: curFlow(ui), from: flowPick, kind: k }; flowPick = null; placing = k; selected = null; roadSel = null; SDT.sound.play('click'); draw(root, ui); say(ui, `Tap a free spot for ${SDT.skinName(k, true)}. It gets linked from ${E.nodeName(E.nodes(ui.L, ui.S).find(n => n.id === flowPend.from) || { id: flowPend.from })}.`); return; }
          if (g('[data-hlink]') && flowOn(ui)) { flowFid = g('[data-hlink]').dataset.hlink; appOpen = false; coachOff = true; SDT.sound.play('click'); draw(root, ui); const pn = root.querySelector('.hflow'); if (pn) pn.scrollIntoView({ block: 'nearest' }); return; }
          if (g('[data-hlink]')) { const f = g('[data-hlink]').dataset.hlink; drawFid = f; openReq = f; head = 'internet'; callIx = 0; appOpen = false; linkAdd = null; coachOff = true; placing = null; moving = null; selected = null; roadSel = null; crewSel = false;
            SDT.sound.play('whoosh'); draw(root, ui); tilt(root, ui); say(ui, `${reqTitle(L0, f)}: start at the Client. Tap each component the request reaches, in order.`); return; }
          if (g('[data-hnext]')) { callIx++; head = 'internet'; SDT.sound.play('click'); draw(root, ui); say(ui, 'Next call: it starts at the Client again. Paths you already made are there to follow.'); return; }
          if (g('[data-hadd]')) { if (g('[data-hadd]').dataset.hadd === '0') { linkAdd = null; draw(root, ui); return; } linkAdd = head || 'internet'; SDT.sound.play('click'); draw(root, ui); const t = root.querySelector('.hld-tray'); if (t) { t.classList.remove('nudge'); void t.offsetWidth; t.classList.add('nudge'); const b = t.querySelector('.ht-i'); if (b) b.focus({ preventScroll: true }); } return; }
          if (g('[data-rqdone]')) { drawFid = null; head = null; linkAdd = null; appOpen = phone(); appTab = 'screens'; SDT.sound.play('click'); draw(root, ui); tilt(root, ui); return; }
          const cb = g('.bldg'); if (cb && cb.dataset.id === 'internet' && !drawFid && !placing && !moving && !walking) { appOpen = true; if (appTab === 'comps') appTab = 'screens'; coachOff = true; SDT.sound.play('whoosh'); draw(root, ui); return; }
          if (g('[data-walk]') || g('[data-peak]')) { appOpen = false; }
        }
        const he = e.target.closest('[data-hedit]');
        if (he) { editing = he.dataset.hedit === '1'; edFresh = editing; placing = null; moving = null; drawFid = null; head = null; selected = null; roadSel = null;
          SDT.sound.play(editing ? 'whoosh' : 'click'); SDT.board.view = null; SDT.board.flat = baseFlat();
          if (editing) { try { history.pushState({ hldEdit: 1 }, ''); } catch (er) { /* fine */ } }
          else if (history.state && history.state.hldEdit) { try { history.back(); } catch (er) { /* fine */ } }
          draw(root, ui); if (!editing) { bringBoard(root); const b = root.querySelector('[data-hedit="1"]'); if (b) b.focus({ preventScroll: true }); } else { const d = root.querySelector('[data-hedit="0"]'); if (d) d.focus(); } return; }
        if (e.target.closest('[data-hedangle]')) { const i = ANGLES.indexOf(angle()), nx = ANGLES[(i + 1) % ANGLES.length]; try { localStorage.setItem('sdt.hldView', nx[0]); } catch (er) { /* fine */ } SDT.sound.play('whoosh');
          SDT.board.flatTo(nx[2], () => { const bd = root.querySelector('#board'); if (bd) SDT.board.draw(bd, ui, boardOpts(ui)); }, 450).then(() => { draw(root, ui); const b = root.querySelector('[data-hedangle]'); if (b) b.focus(); }); return; }
        if (e.target.closest('[data-hedview]')) { ui.view = ui.view === 'alt' ? 'main' : 'alt'; SDT.sound.play('click'); draw(root, ui); return; }
        const rb = e.target.closest('[data-rot]');
        if (rb) { SDT.board.rotate(+rb.dataset.rot); SDT.sound.play('whoosh'); draw(root, ui); return; }
        const zb = e.target.closest('[data-zoom]');
        if (zb) { const T = SDT.board.theme(ui.view); if (zb.dataset.zoom === 'fit') SDT.board.view = null; else SDT.board.zoomAt(T, root.querySelector('#board svg.board'), zb.dataset.zoom === 'in' ? 1.4 : 1 / 1.4); SDT.sound.play('click'); refreshCam(root, ui); return; }
        const S = ui.S, L = ui.L;
        if (e.target.closest('[data-review]')) {
          const br = e.target.getBoundingClientRect(), rv = L.review || {};
          const go = () => { S.build.reviews = E.reviews(S) + 1; SDT.sound.play('pop'); ui.refresh(br); ui.save(); draw(root, ui); reviewSheet(root, ui); };
          if (E.reviews(S)) { go(); return; }
          ui.modal(`<h3>${SDT.icon('search', 18)} Ask for a design review?</h3><p>A senior engineer points at what is wrong and where to look. It costs ${SDT.money(rv.cost || 1000)} and ${rv.days || 0.25} day, and a reviewed design can earn <b>two stars at most</b> on this level.</p>`, [{ label: 'Not now', value: false }, { label: 'Ask for a review', value: true, primary: true }]).then(ok => { if (ok) go(); });
          return;
        }
        const dv = e.target.closest('[data-dive]'), kn = e.target.closest('[data-knob]'), nf = e.target.closest('[data-nfr]'), rd = e.target.closest('[data-road]'), cw = e.target.closest('.crew-layer .hq, [data-crewchip]');
        if (e.target.closest('[data-popclose]')) { selected = null; roadSel = null; crewSel = false; SDT.sound.play('click'); draw(root, ui); return; }
        if (nf) { nfrSel = nfrSel === nf.dataset.nfr ? null : nf.dataset.nfr; SDT.sound.play('click'); draw(root, ui); return; }
        if (cw && !placing) { crewSel = !crewSel; selected = null; roadSel = null; SDT.sound.play('click'); draw(root, ui); return; }
        if (rd && !placing && !e.target.closest('.bldg')) { roadSel = roadSel === rd.dataset.road ? null : rd.dataset.road; placePop.pt = { x: e.clientX, y: e.clientY }; selected = null; crewSel = false; SDT.sound.play('click'); draw(root, ui); return; }
        if (dv) {
          const id = dv.dataset.dive, br = dv.getBoundingClientRect();
          S.build.dives = (S.build.dives || []).concat(dived(ui, id) ? [] : [id]);
          SDT.sound.play('pop'); draw(root, ui); ui.refresh(br); ui.save();
          const o = E.pressure(L, S).find(x => x.id === id), nm = o && E.nodeName(E.nodes(L, S).find(x => x.id === id));
          if (o) say(ui, o.bends ? `${nm} tops out at ${o.cap}x, and ${SDT.word('peak')} brings ${o.load}x. Scale out, scale up, or take load off it.` : `${nm} carries ${o.cap}x against ${o.load}x. Room to spare, or room to save.`);
          return;
        }
        if (kn) {
          const [id, k, iv] = kn.dataset.knob.split(':'), it = S.build.items.find(x => x.id === id); if (!it) return;
          const o0 = E.pressure(L, S).find(x => x.id === id), mo0 = E.monthlyOf(it), y0 = kn.getBoundingClientRect().top;
          if (!dived(ui, id)) { S.build.dives = (S.build.dives || []).concat([id]); }
          it.cfg = Object.assign({}, it.cfg || {}, { [k]: +iv });
          const o1 = E.pressure(L, S).find(x => x.id === id), dm = E.monthlyOf(it) - mo0, nm = E.nodeName(it);
          SDT.sound.play(dm > 0 ? 'coin' : 'click');
          draw(root, ui); ui.refresh(); ui.save();
          const again = root.querySelector(`[data-knob="${id}:${k}:${iv}"]`); if (again) { const dy = again.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollBy(0, dy); }
          if (o0 && o1) say(ui, `${nm}: ${E.KNOBS[k].name.toLowerCase()} ${E.KNOBS[k].opts[+iv]}. ${k === 'red' ? 'Uptime changes, capacity does not.' : `Carries ${o0.cap}x → ${o1.cap}x.`} ${dm ? (dm > 0 ? '+' : '−') + SDT.money(Math.abs(dm)) + ' a month.' : ''}`);
          return;
        }
        const lrn = e.target.closest('[data-learn]');
        if (lrn) { SDT.sound.play('click'); SDT.codex.component(ui, lrn.dataset.learn); return; }
        const shop = e.target.closest('[data-shop]'), view = e.target.closest('[data-view]'), rm = e.target.closest('[data-remove]'), ur = e.target.closest('[data-unroad]');
        const b = e.target.closest('.bldg'), lot = e.target.closest('.lot');
        const tr = e.target.closest('[data-trace]'), lm = e.target.closest('[data-load]');
        const rm2 = e.target.closest('[data-rqmap]');
        if (rm2) { const f = rm2.dataset.rqmap; drawFid = f; head = 'internet'; placing = null; moving = null; selected = null; roadSel = null; crewSel = false;
          if (phone() && !editing) { editing = true; edFresh = true; SDT.board.view = null; SDT.board.flat = baseFlat(); try { history.pushState({ hldEdit: 1 }, ''); } catch (er) { /* fine */ } }
          SDT.sound.play('click'); draw(root, ui); if (!phone()) bringBoard(root);
          say(ui, `${reqTitle(L, f)}: walk it from here, or tap components to change its path.`); const wb = root.querySelector(`.walkbtns [data-walk="${f}"]`); if (wb) wb.focus({ preventScroll: true }); return; }
        const wk = e.target.closest('[data-walk]'), pk = e.target.closest('[data-peak]'), wo = e.target.closest('[data-wopen]');
        if (wk || pk) { drawFid = null; head = null; walk(root, ui, (wk || pk).dataset.walk || (wk || pk).dataset.peak, !!pk); if (window.innerWidth < 860) { const bz = root.querySelector('.board-zone'); if (bz) bz.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
        if (wo && !e.target.closest('button,a,input') && !wo.closest('.reqov')) { openReq = openReq === wo.dataset.wopen ? null : wo.dataset.wopen; SDT.sound.play('click'); draw(root, ui); return; }
        if (lm) { loadMode = lm.dataset.load === '1'; tracing = null; traceView = null; SDT.sound.play('click'); draw(root, ui); return; }
        if (tr) { runTrace(root, ui, +tr.dataset.trace); if (window.innerWidth < 860) root.querySelector('.boardp').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const onl = e.target.closest('[data-only]');
        if (onl) {
          const [id, f] = onl.dataset.only.split('|'), it = S.build.items.find(x => x.id === id); if (!it) return;
          const all = E.buildable(L, S).filter(x => ((L.features.find(y => y.id === x) || {}).build || {}).svc === it.kind);
          const cur = new Set(it.only && it.only.length ? it.only : all);
          if (cur.has(f)) cur.delete(f); else cur.add(f);
          if (cur.size === all.length) delete it.only; else it.only = [...cur];
          SDT.sound.play('click'); ui.save(); draw(root, ui); ui.refresh(); return;
        }
        if (shop || b || lot || rm || ur) { tracing = null; traceView = null; }
        const rqb = e.target.closest('[data-rq],[data-door]'), rqd = e.target.closest('[data-rqdone]'), rqu = e.target.closest('[data-rqundo]'), rqo = e.target.closest('[data-rqoff]');
        if (rqb) { const f = rqb.dataset.rq || rqb.dataset.door; if (drawFid === f) { drawFid = null; head = null; } else { drawFid = f; openReq = f; reqMin = false; head = 'internet'; placing = null; moving = null; selected = null; roadSel = null; crewSel = false; }
          SDT.sound.play('click'); draw(root, ui); tilt(root, ui); if (drawFid && phone()) bringBoard(root);
          if (drawFid) say(ui, (S.build.paths[f] || []).length ? `${reqTitle(L, f)}: tap a component on its path to carry on from there, or the Client component to start again.` : `${reqTitle(L, f)}: this customer starts at the Client. Tap the first component their request reaches.`);
          return; }
        const pst = e.target.closest('[data-psto]'), psh = e.target.closest('[data-pshead]');
        if (pst && drawFid) { const to = pst.dataset.psto; if (to === 'internet' && head === 'internet') return; pathAdd(root, ui, head || 'internet', to); return; }
        if (psh && drawFid) { const id = psh.dataset.pshead; if (!E.onPath(S, drawFid, id)) return; head = id; SDT.sound.play('click'); draw(root, ui); say(ui, `Carrying on from ${E.nodeName(E.nodes(L, S).find(n => n.id === id))}.`); return; }
        const rf = e.target.closest('[data-reqfold]');
        if (rf) { try { localStorage.setItem('sdt.hldReqsFolded', rf.dataset.reqfold); } catch (er) { /* fine */ } SDT.sound.play('click'); draw(root, ui); const nb = root.querySelector('[data-reqfold]'); if (nb) nb.focus(); return; }
        const kb = e.target.closest('[data-kind]');
        if (kb) { const [ab, k] = kb.dataset.kind.split('|'); S.build.kinds = Object.assign({}, S.build.kinds, { [ab]: k }); ui.save(); SDT.sound.play('click'); draw(root, ui); ui.refresh(); return; }
        if (rqd) { drawFid = null; head = null; SDT.sound.play('click'); draw(root, ui); tilt(root, ui); return; }
        if (rqu) { const i = drawLog.map(x => x[0]).lastIndexOf(drawFid); if (i >= 0) { const [f, a, c] = drawLog.splice(i, 1)[0]; pathOff(ui, f, a, c); head = a; ui.save(); SDT.sound.play('click'); draw(root, ui); ui.refresh(); } return; }
        if (rqo) { const [f, ac] = rqo.dataset.rqoff.split('|'), [a, c] = ac.split('>'); pathOff(ui, f, a, c); drawLog = drawLog.filter(x => !(x[0] === f && x[1] === a && x[2] === c)); if (drawFid === f && head && head !== 'internet' && !E.onPath(S, f, head)) head = E.onPath(S, f, a) || a === 'internet' ? a : 'internet'; roadSel = E.pathFids(S, a, c).length ? roadSel : null; ui.save(); SDT.sound.play('click'); draw(root, ui); ui.refresh(); say(ui, `${reqTitle(L, f)} no longer goes this way.`); return; }
        /* Drawing a path: tap the next building it calls; a building already on the path is where it carries on from. */
        if (drawFid && !placing && !moving && b) {
          /* A building back up the path (or one you already call from here) is where the path carries on
             from, to branch; anything else, even a building further down the path, is a new call from
             where you are (the client uploading straight to storage with a signed link, say). */
          const id = b.dataset.id, es = S.build.paths[drawFid] || [], on = E.onPath(S, drawFid, id);
          /* Ordered one-way paths: every tap is the next step, from where the request is now (the end of the last step). */
          if (E.SEQ(S)) { const at = head || 'internet'; if (id === at) return; pathAdd(root, ui, at, id); return; }
          const upstream = (x, y) => { const seen = new Set([x]), st = [x]; while (st.length) { const z = st.pop(); if (z === y) return true; es.forEach(e => { if (e[0] === z && !seen.has(e[1])) { seen.add(e[1]); st.push(e[1]); } }); } return false; };
          /* The Client: from a push hub or a delivery network it is the way back to the person; from anywhere else it starts again. */
          if (id === 'internet') { const hc = head && head !== 'internet' && (E.nodes(L, S).find(n => n.id === head) || {}).kind, cc = hc && SDT.get('component', hc) || {};
            if (cc.cat === 'realtime' || cc.delivers) { pathAdd(root, ui, head, 'internet'); return; }
            head = 'internet'; SDT.sound.play('click'); draw(root, ui); say(ui, 'From the Client: tap the first component the request reaches.'); return; }
          if (head === id) return;
          if (!head || (on && (upstream(id, head) || es.some(e => e[0] === head && e[1] === id)))) { if (!on) { SDT.sound.play('error'); say(ui, 'Start at the Client: every request comes from them.', 'sweat'); return; } head = id; SDT.sound.play('click'); draw(root, ui); say(ui, `Carrying on from ${E.nodeName(E.nodes(L, S).find(n => n.id === id))}: tap the next component.`); return; }
          pathAdd(root, ui, head, id); return;
        }
        if (drawFid && lot && !placing && !moving) return;
        /* Phones: tapping the Client zooms in on its doors. */
        if (!drawFid && !placing && !moving && b && b.dataset.id === 'internet' && E.pathMode(S) && matchMedia('(max-width: 700px)').matches) {
          const g = root.querySelector('#board .crowd'), T = SDT.board.theme(ui.view);
          if (g) { const bb = g.getBBox(), full = SDT.board.full(T), w = Math.min(full.w, Math.max(bb.width + 80, 300)), h = w * full.h / full.w;
            SDT.board.view = { x: bb.x + bb.width / 2 - w / 2, y: bb.y - 24, w, h }; selected = null; SDT.sound.play('click'); draw(root, ui); say(ui, 'Each customer wants one thing. Tap one to draw their path.'); return; }
        }
        const mv = e.target.closest('[data-move]');
        if (mv) { startMove(root, ui, mv.dataset.move); return; }
        if (moving && lot && lot.classList.contains('free')) { moveTo(root, ui, lot); return; }
        if (moving && b) { if (b.dataset.id === moving) { moving = null; SDT.sound.play('click'); draw(root, ui); say(ui, 'It stays where it is.'); } else { SDT.sound.play('error'); say(ui, 'That spot is taken. Pick a free one, or tap the component again to keep it where it is.', 'sweat'); } return; }
        if (moving && shop) moving = null;
        if (shop) {
          placing = placing === shop.dataset.shop ? null : shop.dataset.shop; selected = null; SDT.sound.play('click');
          if (appOn(ui) && placing) { appOpen = false; if (linkAdd) drawFid = drawFid || openReq; }
          draw(root, ui);
          if (placing && window.innerWidth < 860 && !fullEdit()) { const bw = root.querySelector('.board-zone'), r = bw.getBoundingClientRect(), top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin') || 0) || 170; if (r.top < top || r.bottom > innerHeight - 80) scrollTo({ top: scrollY + r.top - top, behavior: 'smooth' }); }
          return;
        }
        if (e.target.closest('[data-reqclose]')) { openReq = null; reqMin = false; SDT.sound.play('click'); draw(root, ui); return; }
        if (e.target.closest('[data-reqmin]')) { reqMin = !reqMin; SDT.sound.play('click'); draw(root, ui); const b = root.querySelector('[data-reqmin]'); if (b) b.focus({ preventScroll: true }); return; }
        if (e.target.closest('[data-linkmode]')) { linkMode = !linkMode; placing = null; moving = null; selected = null; roadSel = null; SDT.sound.play('click'); draw(root, ui); say(ui, linkMode ? 'Link is on: drag from a component to the one it calls. Drag the ground to look around; tap Link again to stop.' : 'Link is off: dragging moves the map again.'); const lb = root.querySelector('[data-linkmode]'); if (lb) lb.focus({ preventScroll: true }); return; }
        if (e.target.closest('[data-desel]')) { selected = null; draw(root, ui); return; }
        if (view) { ui.view = view.dataset.view; SDT.sound.play('whoosh'); draw(root, ui); return; }
        if (rm) { const rr = rm.getBoundingClientRect(); remove(ui, rm.dataset.remove); draw(root, ui); ui.refresh(rr); return; }
        if (ur) { const [a, c] = ur.dataset.unroad.split('>'), nodes = E.nodes(L, S), nm = id => E.nodeName(nodes.find(n => n.id === id)); S.build.roads = S.build.roads.filter(r => !(r[0] === a && r[1] === c)); if (E.pathMode(S)) { Object.keys(S.build.paths).forEach(f => pathOff(ui, f, a, c)); ui.save(); } roadSel = null; SDT.sound.play('click'); say(ui, `Road removed: ${nm(a)} no longer calls ${nm(c)}.`); draw(root, ui); ui.refresh(); return; }
        if (b && !placing) {
          const id = b.dataset.id;
          roadSel = null; crewSel = false;
          if (!selected || selected === id || E.pathMode(S)) { selected = selected === id ? null : id; SDT.sound.play('click'); draw(root, ui); return; }
          connect(root, ui, selected, id, true);
          return;
        }
        if (b && placing) { copyOnto(root, ui, b); return; }
        if (lot && placing && lot.classList.contains('free')) { place(root, ui, lot); return; }
        if (lot && !placing && (selected || roadSel || crewSel)) { selected = null; roadSel = null; crewSel = false; draw(root, ui); }
      };
    },
    key(e, ui) {
      const root = document.getElementById('stage');
      if (e.key === 'v' || e.key === 'V') { ui.view = ui.view === 'alt' ? 'main' : 'alt'; SDT.sound.play('whoosh'); this.redraw(root, ui); return true; }
      if (e.key === 'Escape' && drawFid && !placing) { drawFid = null; head = null; this.redraw(root, ui); return true; }
      if (e.key === 'Escape') { placing = null; moving = null; selected = null; roadSel = null; crewSel = false; this.redraw(root, ui); return true; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected && !SDT.componentStats((E.nodes(ui.L, ui.S).find(n => n.id === selected) || {}).kind).fixed) { remove(ui, selected); this.redraw(root, ui); ui.refresh(); return true; }
      return false;
    },
    redraw(root, ui) { draw(root, ui); },
    validate(ui) {
      return null;
    },
    confirm(ui) {
      const cash = SDT.isPrep() ? 0 : E.cashLeft(ui.L, ui.S), credit = ui.L.creditLine || 0;
      if (cash < -credit) return { title: 'You cannot afford this', text: `You need ${SDT.money(-cash)} more than you have, and the bank lends at most ${SDT.money(credit)}. The company will run out of money before launch. Go ahead anyway?`, yes: 'Go ahead' };
      if (cash < 0) return { title: 'You will need a bridge loan', text: `You are ${SDT.money(-cash)} short. The bank covers it for a ${Math.round(ui.L.loanFee * 100)}% fee (${SDT.money(-cash * ui.L.loanFee)}). Launch anyway?`, yes: 'Take the loan' };
      const ev = E.evaluate(ui.L, ui.S);
      const late = SDT.isPrep() ? 0 : Math.ceil(E.days(ui.L, ui.S).total - ui.L.days);
      { const rf = E.revenueFid(ui.L), ft = (ui.L.features.find(f => f.id === rf) || {}).title || rf; if (E.inScope(ui.S, rf) && !(ev.metrics[rf] && ev.metrics[rf].working)) return { title: `${ft} is not working`, text: ui.L.revenueWhy ? `${ui.L.revenueWhy}. Launch anyway?` : 'Nobody will be able to pay you. Launch anyway?', yes: 'Launch anyway' }; }
      if (late > 0) return { title: `You will launch ${late} days late`, text: 'The board will not be pleased. Launch anyway?', yes: 'Launch anyway' };
      return { title: 'Ready to launch?', text: 'The doors open and the launch-day test begins.', yes: 'Cut the ribbon' };
    },
    reset(S) { S.build = { items: [], roads: [], next: 1 }; placing = null; selected = null; }
  });
})();
