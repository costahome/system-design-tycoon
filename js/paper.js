/* Interview prep: "Your page". A read-only sheet showing what you would have written on the
   whiteboard so far, in the shape Hello Interview expects: requirements, entities, API, and
   the high-level design. It is your own answer, not the reference, with no buttons and no
   commentary. It updates as you work (each save) and remembers whether it is open. */
(function () {
  const E = SDT.engine, esc = s => SDT.esc(String(s == null ? '' : s));
  const KEY = 'sdt.paper';
  const lc = t => t.charAt(0).toLowerCase() + t.slice(1);
  const wide = () => matchMedia('(min-width: 1100px)').matches;
  function isOpen() {
    try { const v = localStorage.getItem(KEY); if (v != null) return v === '1'; } catch (e) { /* storage may be off */ }
    return wide();
  }
  function setOpen(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* fine */ } }

  const ul = (items, cls) => items.length ? `<ul class="${cls || ''}">${items.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="pp-empty">Nothing written yet.</p>';

  const SECTIONS = {
    scope(L, S) {
      const kept = E.scopeIds(L, S), feats = L.features.filter(f => kept.includes(f.id));
      const below = E.dealt(L, S).filter(f => !kept.includes(f.id) && S.scope.placed && S.scope.placed[f.id]);
      return { h: 'Functional requirements', body: `<p class="pp-lead">Users should be able to:</p>${ul(feats.map(f => esc(f.fr || f.title)))}${below.length ? `<p class="pp-out"><b>Below the line:</b> ${below.map(f => esc(f.title)).join(', ')}</p>` : ''}` };
    },
    invest(L, S) {
      const cells = (S.invest && S.invest.cells) || {}, rows = [];
      Object.keys(cells).forEach(cell => {
        const t = cells[cell]; if (!t) return;
        const [fid, qid] = cell.split('|'), q = (L.qualities || []).find(x => x.id === qid), f = L.features.find(x => x.id === fid);
        if (!q || !f || !q.nfr) return;
        rows.push(esc('The system should ' + q.nfr.replace('{f}', lc(f.title)).replace('{t}', q.tiers[t - 1]) + '.'));
      });
      return { h: 'Non-functional requirements', body: ul(rows) };
    },
    model(L, S) {
      const ents = E.ents(L, S).map(e => (E.entDef(L, e.id).name || e.id).replace(/ \(.*\)/, ''));
      return { h: 'Core entities', body: ul(ents.map(esc)) };
    },
    api(L, S) {
      const eps = (S.api && S.api.eps) || [];
      const line = ep => {
        const rpc = E.isRpc(ep), n = E.normEp(ep), name = ep.res ? (E.entDef(L, ep.res).name || ep.res).replace(/ \(.*\)/, '') : '';
        const body = !rpc && (ep.body || []).length ? ` <span class="pp-body">{ ${esc(ep.body.join(', '))} }</span>` : '';
        const del = rpc ? ep.action === 'Delete' : n.verb === 'DELETE';
        const back = del ? '' : name ? ` <span class="pp-ret">→ ${esc(!rpc && !n.byId && n.verb === 'GET' ? name + '[]' : name)}</span>` : '';
        return `<code>${esc(E.epLine(L, ep))}</code>${body}${back}`;
      };
      return { h: 'API', body: ul(eps.map(line), 'pp-api') };
    },
    build(L, S) {
      const nodes = Object.fromEntries(E.nodes(L, S).map(n => [n.id, n]));
      const kinds = [...new Set(E.nodes(L, S).map(n => n.kind))].filter(k => k !== 'internet' && SDT.get('component', k) && !(SDT.get('component', k) || {}).fixed);
      const flows = E.buildable(L, S).filter(fid => E.scopeIds(L, S).includes(fid)).map(fid => {
        const f = L.features.find(x => x.id === fid), w = E.walkReq(L, S, fid), st = w.steps[0];
        if (!st || !st.hops) return null;
        const names = st.hops.map(h => h.id === 'internet' ? 'Client' : nodes[h.id] ? (nodes[h.id].name || SDT.skinName(nodes[h.id].kind, true)) : null).filter(Boolean);
        return names.length > 1 ? `<b>${esc(f.title)}:</b> ${names.map(esc).join(' → ')}${w.ok ? '' : ' <span class="pp-gap">(breaks)</span>'}` : null;
      }).filter(Boolean);
      const est = (E.estimates ? E.estimates(L, S) : []).filter(d => ((S.est || {})[d.id] || {}).val != null).map(d => `${esc(d.ask)}: <b>${esc(SDT.estFmt ? SDT.estFmt(d, S.est[d.id].val) : S.est[d.id].val)}</b>`);
      return { h: 'High-level design', body: (est.length ? `<p class="pp-lead">Back of the envelope:</p>${ul(est)}` : '') + (kinds.length ? `<p class="pp-lead">Boxes: ${kinds.map(k => esc(SDT.skinName(k, true))).join(', ')}</p>` : '') + ul(flows, 'pp-flow') };
    }
  };

  function html(ui) {
    const L = ui.L, S = ui.S, ph = ui.phases(), now = ph[S.phase];
    const upto = ph.slice(0, S.phase + 1).filter(id => SECTIONS[id]);
    const secs = upto.map(id => { let s; try { s = SECTIONS[id](L, S); } catch (e) { s = { h: (SDT.get('phase', id) || {}).title || id, body: '<p class="pp-empty">Nothing written yet.</p>' }; }
      return `<section class="pp-sec ${id === now ? 'now' : ''}"><h4>${esc(s.h)}</h4>${s.body}</section>`; }).join('');
    return `<div class="pp-head"><span>${SDT.icon('paper', 16)} Your page</span><button type="button" class="pp-x" data-paper="0" aria-label="Close your page">${SDT.icon('x', 14)}</button></div>
      <div class="pp-sheet" tabindex="0" aria-label="What you would have written so far">${secs || '<p class="pp-empty">Your answers appear here as you go.</p>'}</div>`;
  }

  const P = SDT.paper = {
    on: ui => SDT.isPrep() && ui && ui.current && ui.current().id !== 'report' && !!SECTIONS[ui.phases()[0]],
    open: isOpen,
    btn: ui => P.on(ui) ? `<button type="button" title="Your page" class="tbtn paperbtn ${isOpen() ? 'on' : ''}" data-paper="${isOpen() ? 0 : 1}" aria-pressed="${isOpen()}" aria-label="Your page: what you would have written so far">${SDT.icon('paper', 18)}<span class="mlabel"> Your page</span></button>` : '',
    render(ui) {
      let el = document.getElementById('paper');
      const show = P.on(ui) && isOpen();
      document.body.classList.toggle('paper-on', show);
      if (!show) { if (el) el.remove(); return; }
      const fresh = !el || el.dataset.phase !== String(ui.S.phase);
      if (!el) { el = document.createElement('aside'); el.id = 'paper'; el.className = 'paper'; el.setAttribute('aria-label', 'Your page'); document.getElementById('play').appendChild(el); }
      el.innerHTML = html(ui); el.dataset.phase = ui.S.phase;
      /* Arriving at a step: show its section (the newest writing), like turning to the page. */
      if (fresh) { const sh = el.querySelector('.pp-sheet'), now = el.querySelector('.pp-sec.now'); if (sh && now) sh.scrollTop = Math.max(0, now.offsetTop - sh.offsetTop - 8); }
    },
    refresh(ui) {
      if (P._raf) return;
      P._raf = requestAnimationFrame(() => { P._raf = 0; if (document.getElementById('paper')) { const sh = document.querySelector('#paper .pp-sheet'), y = sh ? sh.scrollTop : 0; P.render(ui); const s2 = document.querySelector('#paper .pp-sheet'); if (s2) s2.scrollTop = y; } });
    },
    toggle(ui, v) { setOpen(v); P.render(ui); if (ui.hud) ui.hud(); }
  };
  P.html = html;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-paper]'); if (!b || !SDT.ui || !SDT.ui.S) return;
    const v = b.dataset.paper === '1'; P.toggle(SDT.ui, v); SDT.sound && SDT.sound.play(v ? 'pop' : 'click');
    if (v) { const s = document.querySelector('#paper .pp-sheet'); if (s && !wide()) s.focus(); }
    else { const t = document.querySelector('#hud .paperbtn'); if (t) t.focus(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !wide() && document.getElementById('paper') && !document.querySelector('.modal-back')) { P.toggle(SDT.ui, false); e.stopPropagation(); } }, true);
})();
