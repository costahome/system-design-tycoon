/* Design codex: the "What this means" sheet for a requirement, concept
   details, and the codex screen. Nothing is locked: every concept can be read
   any time. Concepts you meet in play are marked discovered. */
(function () {
  function costLine(L, f) {
    const S = SDT.ui && SDT.ui.S;
    if (!S || !SDT.engine.featureCost) return `<p class="fine">Build days: ${f.days}</p>`;
    const c = SDT.engine.featureCost(L, S, f.id), ff = SDT.engine.feature(L, S, f.id);
    return `<div class="ex-next"><b>What it costs</b><ul>
      <li>${ff.days} days of feature work, ${Math.max(0, Math.round((c.days - ff.days) * 10) / 10)} more for the entities, API and buildings it brings: <b>${c.days} days</b> to launch with your team</li>
      <li>${SDT.money(c.salary)} in salaries for those days</li>
      <li>${SDT.money(c.build)} in buildings${c.monthly ? `, then ${SDT.money(c.monthly)}/month to run them` : ''}</li>
      <li><b>Total now: ${SDT.money(c.cash)}</b></li></ul></div>`;
  }
  const K = SDT.codex = {};
  const KEY = 'codex';
  K.seen = () => SDT.store.load(KEY, []);
  K.mark = ids => {
    const have = K.seen(), fresh = ids.filter(id => SDT.get('concept', id) && !have.includes(id));
    if (fresh.length) SDT.store.save(KEY, have.concat(fresh));
    return fresh;
  };
  const chip = id => { const c = SDT.get('concept', id); return c ? `<button type="button" class="cchip ${K.seen().includes(id) ? 'seen' : ''}" data-concept="${id}">${SDT.esc(c.name)}</button>` : ''; };

  function sheet(html) {
    let back = document.querySelector('.codex-back');
    if (!back) {
      back = document.createElement('div');
      back.className = 'modal-back codex-back';
      back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-cx="close"]')) back.remove(); });
      back.addEventListener('keydown', e => { if (e.key === 'Escape') back.remove(); });
      document.body.appendChild(back);
    }
    back.innerHTML = `<div class="modal codex-modal" role="dialog" aria-modal="true"><button type="button" class="x cx-close" data-cx="close" aria-label="Close">${SDT.icon('x', 18)}</button>${html}</div>`;
    const f = back.querySelector('.cx-close'); if (f) f.focus();
  }
  K.history = [];

  /* What a requirement implies for the design. */
  K.feature = function (L, fid) {
    const f = L.features.find(x => x.id === fid), im = f && f.implies;
    if (!im) return;
    K.history = [() => K.feature(L, fid)];
    const owner = SDT.charDef(f.by) || {};
    const ents = (L.needs[fid] || []).map(id => (L.entities.find(e => e.id === id) || {}).name).filter(Boolean);
    const fresh = K.mark(im.concepts);
    sheet(`<div class="cx-head" style="--c:${owner.body || '#999'}"><span class="fc-ico">${SDT.icon(f.icon, 22)}</span><div><div class="k">What this means for the design</div><h3>${SDT.esc(f.title)}</h3></div></div>
      <dl class="cx-dl">
        <dt>Traffic</dt><dd>${SDT.esc(im.shape)}</dd>
        <dt>Data</dt><dd>${SDT.esc(im.data)}</dd>
        <dt>Storage</dt><dd>${SDT.esc(im.store)}</dd>
      </dl>
      ${im.components.length ? `<div class="cx-sec"><b>You will probably build</b><div class="cx-comps">${im.components.map(k => { const st = SDT.componentStats(k); return `<span class="cx-comp"><span class="si-ico c-${st.cat}">${SDT.icon(SDT.catIcon(k), 14)}</span>${SDT.esc(SDT.skinName(k, true))}</span>`; }).join('')}</div></div>` : `<div class="cx-sec"><b>You will probably build</b><p class="fine">A whole extra system, outside this level's system. That is why it costs so many days.</p></div>`}
      ${ents.length ? `<div class="cx-sec"><b>Entities it needs</b><div class="cx-comps">${ents.map(n => `<span class="cx-comp">${SDT.esc(n)}</span>`).join('')}</div></div>` : ''}
      <div class="cx-sec"><b>Concepts it brings in</b> <small>${fresh.length ? `${fresh.length} new to your codex` : 'tap one to learn more'}</small><div class="cchips">${im.concepts.map(chip).join('')}</div></div>
      ${costLine(L, f)}${f.kind === 'trap' ? '<p class="fine">Ask yourself if launch really needs it.</p>' : ''}`);
    if (fresh.length) SDT.sound.play('pop');
  };

  /* One building in detail: what it is, when it fits, what to watch, how it
     differs from its neighbours, and where it touches this game's design.
     Facts and trade-offs only; it never says which one to pick. */
  K.component = function (ui, kind, fromBack) {
    const st = SDT.componentStats(kind), lr = st.learn;
    if (!lr) return;
    const L = ui.L, S = ui.S, E = SDT.engine, nm = k => SDT.skinName(k, true);
    const fill = t => SDT.esc(t).replace(/\{([a-z-]+)\}/g, (m, k) => `<b>${SDT.esc(nm(k))}</b>`);
    if (!fromBack) K.history = [() => K.component(ui, kind, true)];
    const ids = E.scopeIds ? E.scopeIds(L, S) : [];
    const rel = [];
    ids.forEach(id => { const f = L.features.find(x => x.id === id), b = (f && f.build) || {};
      const store = [].concat(b.store || []), ext = [].concat(b.ext || []);
      if (b.svc === kind) rel.push(`runs <b>${SDT.esc(f.title)}</b>`);
      if (store.includes(kind)) rel.push(`can store <b>${SDT.esc(f.title)}</b>${store.length > 1 ? ` (${store.map(k => SDT.esc(nm(k))).join(' or ')})` : ''}`);
      if (ext.includes(kind)) rel.push(`is called by <b>${SDT.esc(f.title)}</b>`);
      if (b.better === kind) rel.push(`is optional for <b>${SDT.esc(f.title)}</b> and changes its speed`);
    });
    const placed = S.build.items.filter(b => b.kind === kind), nodes = E.nodes(L, S), hosts = E.hosts ? E.hosts(L, S) : {};
    const pid = (nodes.find(n => n.kind === kind) || {}).id;
    const where = pid ? (() => { const h = hosts[pid] || { eps: [], tables: [] }, outs = S.build.roads.filter(r => r[0] === pid).map(r => nm((nodes.find(n => n.id === r[1]) || {}).kind)), ins = S.build.roads.filter(r => r[1] === pid).map(r => nm((nodes.find(n => n.id === r[0]) || {}).kind));
      return [placed.length > 1 ? `${placed.length} on the map` : 'On the map', h.eps.length ? `hosts ${h.eps.join(', ')}` : '', h.tables.length ? `holds ${h.tables.join(', ')}` : '', outs.length ? `calls ${outs.join(', ')}` : '', ins.length ? `called by ${ins.join(', ')}` : (kind !== 'internet' ? 'nothing calls it yet' : '')].filter(Boolean).join(' · '); })() : 'Not on the map yet.';
    const fresh = K.mark(lr.concepts || []);
    sheet(`${K.history.length > 1 ? `<button type="button" class="btn ghost small" data-cx="back">‹ Back</button>` : ''}<div class="cx-head"><span class="si-ico c-${st.cat}" style="width:40px;height:40px">${SDT.icon(SDT.catIcon(kind), 22)}</span><div><div class="k">${SDT.esc(st.generic || '')}</div><h3>${SDT.esc(nm(kind))}</h3></div></div>
      ${st.cost ? `<p class="cx-costs"><span class="cost">${SDT.money(st.cost)}</span> <span class="cost">+${st.days}d to build</span> <span class="fine">${SDT.money(st.monthly || 0)}/month to run · ${st.upkeep || 0} engineer-days a week to look after</span></p>` : ''}
      <p class="cx-short">${fill(lr.what)}</p>
      <dl class="cx-dl">
        <dt>Fits well</dt><dd><ul class="cx-ul">${lr.good.map(t => `<li>${fill(t)}</li>`).join('')}</ul></dd>
        <dt>Watch for</dt><dd><ul class="cx-ul">${lr.watch.map(t => `<li>${fill(t)}</li>`).join('')}</ul></dd>
        ${lr.vs.length ? `<dt>Compared with</dt><dd>${lr.vs.map(([k, t]) => `<p class="cx-vs"><button type="button" class="cchip" data-cxcomp="${k}">${SDT.esc(nm(k))}</button> ${fill(t)}</p>`).join('')}</dd>` : ''}
        <dt>In your design</dt><dd>${SDT.esc(where)}${rel.length ? `<br>For your requirements above the line, it ${rel.join('; ')}.` : ''}</dd>
      </dl>
      ${(lr.concepts || []).length ? `<div class="cx-sec"><b>Concepts</b> <small>${fresh.length ? `${fresh.length} new to your codex` : 'tap one to learn more'}</small><div class="cchips">${lr.concepts.map(chip).join('')}</div></div>` : ''}`);
    const back = document.querySelector('.codex-back');
    if (back && !back._cxc) { back._cxc = true; back.addEventListener('click', e => { const c = e.target.closest('[data-cxcomp]'); if (c) { SDT.sound.play('click'); K.history.push(() => K.component(ui, c.dataset.cxcomp, true)); K.component(ui, c.dataset.cxcomp, true); } }); }
    if (fresh.length) SDT.sound.play('pop');
  };

  /* One concept in detail. */
  K.concept = function (id, fromBack) {
    const c = SDT.get('concept', id);
    if (!c) return;
    K.mark([id]);
    const usedBy = [];
    SDT.all('level').forEach(L => L.features.forEach(f => { if (f.implies && f.implies.concepts.includes(id)) usedBy.push(f.title); }));
    const prev = K.history.length ? K.history[K.history.length - 1] : null;
    if (!fromBack) K.history.push(() => K.concept(id, true));
    sheet(`${prev && K.history.length > 1 ? `<button type="button" class="btn ghost small" data-cx="back">‹ Back</button>` : ''}
      <div class="k">${SDT.esc(c.group)}</div><h3>${SDT.esc(c.name)}</h3>
      <p class="cx-short">${SDT.esc(c.short)}</p>
      <dl class="cx-dl">
        <dt>Why it matters</dt><dd>${SDT.esc(c.why)}</dd>
        <dt>Reach for it when</dt><dd>${SDT.esc(c.when)}</dd>
        <dt>On Azure</dt><dd>${SDT.esc(c.azure)}</dd>
        <dt>Interview tip</dt><dd>${SDT.esc(c.tip)}</dd>
      </dl>
      ${usedBy.length ? `<p class="fine">Shows up in: ${SDT.esc(usedBy.join(', '))}</p>` : ''}
      ${c.related && c.related.length ? `<div class="cx-sec"><b>Related</b><div class="cchips">${c.related.map(chip).join('')}</div></div>` : ''}`);
  };

  /* The codex screen: every concept, grouped; discovered ones marked. */
  K.screen = function () {
    document.querySelectorAll('.confetti').forEach(c => c.remove());
    document.body.dataset.screen = 'menu';
    const all = SDT.all('concept'), seen = K.seen();
    const groups = [...new Set(all.map(c => c.group))];
    const m = document.getElementById('menu');
    m.className = 'menu codex-screen';
    m.innerHTML = `<div class="menu-page">
      <div class="opt-head"><button type="button" class="btn ghost small" data-cx="title">Back</button><h2 class="mh">Design codex</h2><span class="fine">${seen.filter(id => SDT.get('concept', id)).length} of ${all.length} discovered in play</span></div>
      <p class="fine">Every concept is open to read. Tap the Impact button on a requirement card, or play, to discover them along the way.</p>
      ${groups.map(g => `<section class="panel"><h2>${SDT.esc(g)}</h2><div class="cx-grid">${all.filter(c => c.group === g).map(c => `
        <button type="button" class="cx-card ${seen.includes(c.id) ? 'seen' : ''}" data-concept="${c.id}"><b>${SDT.esc(c.name)}</b><span>${SDT.esc(c.short)}</span>${seen.includes(c.id) ? '<i>Discovered</i>' : ''}</button>`).join('')}</div></section>`).join('')}
    </div>`;
    window.scrollTo(0, 0);
  };

  document.addEventListener('click', e => {
    const c = e.target.closest('[data-concept]');
    if (c) { e.preventDefault(); SDT.sound.play('click'); if (!e.target.closest('.codex-back')) K.history = []; K.concept(c.dataset.concept); if (document.querySelector('.codex-screen') && !e.target.closest('.codex-back')) c.classList.add('seen'); return; }
    const b = e.target.closest('[data-cx="back"]');
    if (b) { K.history.pop(); const fn = K.history[K.history.length - 1]; if (fn) fn(); return; }
    const t = e.target.closest('[data-cx="title"]');
    if (t) SDT.menu.title();
  });
})();
