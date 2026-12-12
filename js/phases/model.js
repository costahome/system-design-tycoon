/* Phase 3: the blueprint table. Pull nouns from what you heard, give each
   entity fields, link it to what it belongs to, flag what is contended or
   never edited. A status field makes it a process. Data stories test the
   model; running them costs a little, skipping them is a gamble. The API
   can only serve what the model has. */
(function () {
  const E = SDT.engine;
  let open = null, itemHelp = false, relOpen = null, relTo = null, history = [], lastRoot = null, prevCov = null, snapFk = null, con = { a: null, b: null, ab: null, ba: null };
  const SRC = { brief: 'From the CEO\'s brief', cards: 'From your functional requirements', tech: 'Tech talk', idea: 'Ideas from the team' };

  const snap = S => JSON.stringify(S.model.ents);
  const game = () => SDT.config.focus !== 'coach';
  /* A new entity: in Game focus its routine fields come filled in. */
  const newEnt = (L, id) => ({ id, fields: game() ? E.stdFields(L, id) : [], links: [], flags: {} });
  const pairKey = (a, b) => [a, b].sort().join('|');
  function remember(S) { history.push(snap(S)); if (history.length > 40) history.shift(); }

  function coverage(ui) {
    const L = ui.L, S = ui.S;
    return E.buildable(L, S).map(id => {
      const need = L.needs[id] || [], ok = need.every(n => E.ent(L, S, n));
      const f = L.features.find(x => x.id === id);
      const miss = need.filter(n => !E.ent(L, S, n)).length;
      return `<span class="cov ${ok ? 'ok' : ''}" data-cov="${id}" role="button" tabindex="0" title="Needs: ${SDT.esc(need.map(n => E.entDef(L, n).name).join(', '))}">${SDT.icon(ok ? 'check' : f.icon, 14)} ${SDT.esc(f.title)}${ok ? '' : ` <small>needs ${miss} more entit${miss === 1 ? 'y' : 'ies'}</small>`}</span>`;
    }).join('');
  }

  /* Game focus: no list of nouns. The player reads what people said and taps the
     words that name things the system stores; a tap puts the entity on the table.
     Words are not marked, so spotting them is the skill being practised. */
  let pickWord = null, showNouns = false, missWord = null, wordAt = -1;
  /* Any word can become an entity of the player's own (except little words). */
  const STOP = new Set('a an and the of to in on for with by at from as is are be we i me my you your our it its this that so or but no not will maybe what about where how many each every all some can take hit done tell let want put keep online first'.split(' '));
  const singular = w => /ies$/.test(w) ? w.slice(0, -3) + 'y' : /(ss|x|ch|sh)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w;
  const ownId = w => { const k = singular(String(w).toLowerCase().replace(/[^a-z]/g, '')); return k.length > 2 && !STOP.has(k) && !STOP.has(String(w).toLowerCase()) ? 'u_' + k : null; };
  function heard(ui, o) {
    o = o || {};
    const L = ui.L, S = ui.S, onTable = new Set(E.ents(L, S).map(e => e.id));
    const plOf = id => { const e = E.ent(L, S, id); return e && e.plate ? PLATES.find(p => p.k === e.plate) : null; };
    const plCls = id => { const p = plOf(id); return p ? 'pl-' + p.k : ''; };
    const plTag = id => { const p = plOf(id); return p ? `<span class="hw-pl">${p.k}</span>` : ''; };
    const plWord = id => { const p = plOf(id); return p ? `, sorted as ${p.name}` : ''; };
    const words = [...new Set(L.nouns.map(n => n.word))].sort((a, b) => b.length - a.length);
    const rx = new RegExp(`\\b(${words.map(w => w.replace(/ /g, '\\s+')).join('|')})(s|es)?\\b`, 'gi');
    const found = w => { const ns = L.nouns.filter(n => n.word === w); return ns.some(n => n.line ? n.makes.some(m => onTable.has(m)) : onTable.has(n.ent)); };
    const plain = t => t.split(/(\s+)/).map(x => {
      if (/^\s+$/.test(x) || !x || !/[A-Za-z]/.test(x)) return SDT.esc(x);
      const w = x.replace(/[^A-Za-z'-]/g, ''), id = ownId(w), tail = SDT.esc(x.slice(x.indexOf(w) + w.length));
      return id && onTable.has(id) ? `<button type="button" class="hw noun-w found own ${plCls(id)}" data-unword="${id}" title="“${SDT.esc(w)}” became ${SDT.esc(E.entDef(L, id).name)}, your own entity${plWord(id)}. Tap to take it off the table.">${SDT.esc(E.entDef(L, id).name)}${plTag(id)}</button>${tail}` : `<span class="hw" data-miss="${SDT.esc(w)}">${SDT.esc(x)}</span>`;
    }).join('');
    const mark = t => { let out = '', last = 0; t.replace(rx, (m, w, pl, i) => { out += plain(t.slice(last, i)); const key = words.find(x => x.toLowerCase() === w.toLowerCase().replace(/\s+/g, ' ')); const ns = L.nouns.filter(n => n.word === key), on = ns.find(n => !n.line && onTable.has(n.ent));
      out += on ? `<button type="button" class="hw noun-w found ${plCls(on.ent)}" data-unword="${on.ent}" title="“${SDT.esc(m)}” became ${SDT.esc(E.entDef(L, on.ent).name)}${plWord(on.ent)}. ${plateArmed ? ` Tap to sort it as ${PLATES.find(p => p.k === plateArmed).name}.` : ' Tap to take it off the table.'} Drag it onto a PLATES letter to sort it.">${SDT.esc(E.entDef(L, on.ent).name.replace(/ \(.*\)/, ''))}${plTag(on.ent)}</button>`
        : `<button type="button" class="hw noun-w ${found(key) ? 'found' : ''} ${showNouns ? 'hint' : ''}" data-word="${SDT.esc(key)}">${SDT.esc(m)}</button>`; last = i + m.length; return m; }); return out + plain(t.slice(last)); };
    let lines = (L.heard || []).filter(h => !h.fid || E.inScope(S, h.fid));
    /* A goal shows what its own customer said first, then what everyone said (the brief, tech talk), where shared nouns live. */
    if (o.fid) { const own = lines.filter(h => h.fid === o.fid); lines = own.concat(lines.filter(h => !h.fid)); }
    /* Without the cast (Dec 9), a line is labelled by where it comes from, not who said it. */
    const cast = SDT.castOn(), srcOf = h => h.fid ? ((L.features.find(f => f.id === h.fid) || {}).title || 'Requirement') : h.src === 'brief' ? 'The brief' : h.src === 'tech' ? 'Tech talk' : h.src === 'idea' ? 'Idea' : 'Note';
    const nameOf = r => SDT.charName(r), who = h => cast ? nameOf(h.who) : srcOf(h);
    const face = (h, w, ht) => cast ? `<svg viewBox="-30 -46 60 76" width="${w}" height="${ht}" aria-hidden="true">${SDT.drawCharacter(h.who, 0, 0, 'idle')}</svg>` : '';
    const choice = pickWord ? L.nouns.filter(n => n.word === pickWord && !n.line) : [];
    /* The answer to a tapped word opens right under the line it was tapped in, not at the bottom of the list. */
    const answer = (choice.length > 1 ? `<div class="hpick"><span>“${SDT.esc(pickWord)}” could become:</span>${choice.map(n => `<button type="button" class="btn small" data-add="${n.ent}">${SDT.esc(E.entDef(L, n.ent).name)}${E.entDef(L, n.ent).hint ? ` <small class="hph">${SDT.esc(E.entDef(L, n.ent).hint)}</small>` : ''} <span class="cost">+${L.entityDays}d</span></button>`).join('')}<button type="button" class="lnk" data-pickclose="1">never mind</button></div>` : '')
      + (missWord ? `<p class="hmiss">“${SDT.esc(missWord)}” is too small a word to store. Any other word can become an entity; the real ones are the things people name: who, what is bought, what is kept.</p>` : '');
    if (o.bare) return `<section class="heard qheard"><div class="hlines">${lines.map((h, i) => `<div class="hline ${o.fid && h.fid === o.fid ? 'own' : ''}">${face(h, 26, 33)}<p><b>${SDT.esc(who(h))}:</b> ${mark(SDT.briefing && h.src === 'brief' ? SDT.briefing.fill(L, h.text) : h.text)}</p></div>${i === Math.max(0, Math.min(wordAt, lines.length - 1)) ? answer : ''}`).join('')}</div></section>`;
    return `<section class="panel heard"><h2>What people said <small>tap a word to make it an entity · <span class="cost">+${L.entityDays}d</span> per entity · tap it again to take it back</small></h2>

      <div class="hlines">${lines.map((h, i) => `<div class="hline">${face(h, 30, 38)}<p><b>${SDT.esc(who(h))}:</b> ${mark(SDT.briefing && h.src === 'brief' ? SDT.briefing.fill(L, h.text) : h.text)}</p></div>${i === Math.max(0, Math.min(wordAt, lines.length - 1)) ? answer : ''}`).join('')}</div>
      <label class="htoggle"><input type="checkbox" data-shownouns="1" ${showNouns ? 'checked' : ''}> Underline the nouns for me</label>
    </section>`;
  }
  function platesRail(ui) {
    const tn = id => (TOOLS.find(t => t.id === id) || {}).name;
    return `<div class="plates-rail ${plateArmed ? 'armed' : ''}"><div class="pr-h"><b>PLATES</b> <small>${plateArmed ? '' : `<b class="pr-step">1</b> tap a letter, <b class="pr-step">2</b> tap words below${matchMedia('(pointer:fine)').matches ? ' (or drag a word up onto a letter)' : ''} · `}a memory aid, not part of Hello Interview's framework</small></div>
      <div class="pr-row">${PLATES.map(p => `<button type="button" class="pl ${plateArmed === p.k ? 'on' : ''}" data-plate="${p.k}" title="${p.name}: ${p.q}"><span class="pk">${p.k}</span><span class="pn">${p.name}</span><small>${p.link ? 'joins two' : p.tools.length ? '+ ' + p.tools.map(tn).join(' + ') : 'plain'}</small></button>`).join('')}</div>
      ${plateArmed ? `<p class="pr-tip">${SDT.esc(PLATES.find(p => p.k === plateArmed).name)} armed: every word you tap now gets its moves. Tap ${plateArmed} again to stop.</p>` : ''}</div>`;
  }
  function whyBox(ui) {
    return `<details class="panel whyp" ${E.ents(ui.L, ui.S).length ? '' : 'open'}><summary><b>Why nouns?</b> <span class="fine">what becomes a core entity</span></summary><div class="whyents">Every functional requirement needs somewhere to keep its data. The things people name when they talk (${(ui.L.examples || {}).nouns || 'a shopper, an order, a size'}) are what this system stores: each one becomes a table, and later an API resource. Screens, buttons and tools are not data. In an interview you underline the nouns in the problem statement; here you tap them.</div></details>`;
  }
  function nouns(ui) {
    if (game()) return (game() ? whyBox(ui) : '') + heard(ui) + (itemHelp ? itemHelpBox(ui) : '');
    const L = ui.L, S = ui.S, onTable = new Set(E.ents(L, S).map(e => e.id));
    const groups = Object.keys(SRC).map(src => {
      const ns = L.nouns.filter(n => n.src === src && (n.line ? !n.makes.every(m => onTable.has(m)) : !onTable.has(n.ent)));
      return ns.length ? `<div class="ngroup"><span class="bk">${SRC[src]}</span><div class="bchips">${ns.map(n => n.line
        ? `<button type="button" class="noun line ${itemHelp ? 'on' : ''}" data-item="${L.nouns.indexOf(n)}" title="One line in a list: a line item">“${SDT.esc(n.word)}” <small>→ line item?</small></button>`
        : `<button type="button" class="noun" data-add="${n.ent}" title="${SDT.esc(E.entDef(L, n.ent).hint || '')}">“${SDT.esc(n.word)}” <small>→ ${SDT.esc(E.entDef(L, n.ent).name)}</small><span class="cost">+${L.entityDays}d</span></button>`).join('')}</div></div>` : '';
    }).join('');
    const why = game() ? `<div class="whyents"><b>Why nouns?</b> Every feature needs somewhere to keep its data. The nouns people use (${(ui.L.examples || {}).nouns || 'shopper, order, size'}) are the things this system stores: each one becomes a table, and later an API resource. Put the real ones on the table; skip words that are only screens or labels.
      <span class="fine">Then say how they relate on each card with <b>+ relate</b>: ${(ui.L.examples || {}).relate || 'a shopper <i>has many</i> orders, a SKU <i>belongs to</i> one product, and an order holds many SKUs <i>through</i> a line item.'} Relationships decide where the keys go. You can refine them later, while drawing the design.</span></div>` : '';
    return `<section class="panel nouns">${why}<h2>Nouns we heard <small>tap one to put it on the table${SDT.gameOnly(` · ${L.entityDays} day each`)}</small></h2>${groups || '<div class="empty">Every noun is on the table.</div>'}${itemHelp ? itemHelpBox(ui) : ''}</section>`;
  }
  /* "Item" is a word, not an entity: an item is one line in a list. Explain
     the move and set up Connect, but let the player make the pairing. */
  function itemHelpBox(ui) {
    const L = ui.L, S = ui.S, n = L.nouns.find(x => x.line); if (!n) return '';
    const has = id => !!E.ent(L, S, id), lists = n.lists.map(id => nm(L, id)).join(' or ');
    const missing = n.lists.filter(id => !has(id)).concat(has(n.of) ? [] : [n.of]);
    return `<div class="itemhelp"><b>An “item” is usually one line in a list</b>, like a ${SDT.esc(lists.toLowerCase())}. When a list holds many things and the same thing can sit in many lists, designers put a <b>line item</b> in between: one row per pairing, holding the quantity and anything else about that pairing. Some lines also keep a <b>snapshot</b>: an order line freezes the price paid, so changing a product's price later never rewrites past orders.
      <p class="fine">${missing.length ? `First put ${missing.map(id => `<b>${SDT.esc(nm(L, id))}</b>`).join(' and ')} on the table. Then ` : ''}On the list's card (${SDT.esc(lists)}), tap <b>+ relate</b>, pick what goes in it, and say how they go together.</p></div>`;
  }

  function flagsRow(e, d) {
    return `<div class="ec-row"><span class="bk">Flags</span><div class="bchips">
        <button type="button" class="achip ${e.flags.contended ? 'on' : ''}" data-flag="${e.id}:contended" title="Many requests race to change the same row at once">${SDT.icon('fire', 13)} contended</button>
        ${d.history ? '' : `<button type="button" class="achip ${e.flags.appendOnly ? 'on' : ''}" data-flag="${e.id}:appendOnly" title="Rows are only ever added, never edited or deleted">${SDT.icon('lock', 13)} never edited</button>`}</div></div>`;
  }
  /* Game focus: routine fields come filled in and fold away; the design calls
     are the decisions. Expanding shows every field, the palette and the flags,
     for players who want to learn the details. */
  /* Game focus: design moves come from a toolbox instead of yes/no questions. A tool
     dropped on an entity applies the matching design call if the entity has one
     (same fields, flags and neutral notes); otherwise it applies the tool's own
     generic change. Nothing marks where a tool belongs. */
  const TOOLS = [
    { id: 'state', name: 'State', d: 'A status with rules for each step', match: c => c.yes.f === 'status', field: 'status', col: '#7e57c2' },
    { id: 'contended', name: 'Contended', d: 'Many requests race for the same row', match: c => c.yes.flag === 'contended', field: 'version', flag: 'contended', col: '#e53935' },
    { id: 'idem', name: 'Idempotency key', d: 'A repeated request does the work only once', match: c => c.yes.f === 'idempotencyKey', field: 'idempotencyKey', col: '#3949ab' },
    { id: 'snapshot', name: 'Snapshot', d: 'Copy a value as it was at that moment (the price paid)', match: c => c.yes.f === 'unitPrice', field: 'unitPrice', col: '#f9a825' },
    { id: 'append', name: 'Append-only', d: 'Rows are added, never edited', match: c => c.yes.flag === 'appendOnly', flag: 'appendOnly', col: '#00897b' },
    { id: 'history', name: 'History', d: 'Keep a row for every try or change', hist: true, flag: 'appendOnly', col: '#6d4c41' },
    { id: 'limit', name: 'Limit', d: 'Cap how much one person can do', match: c => c.yes.f === 'perPersonLimit', field: 'perPersonLimit', col: '#546e7a' },
    { id: 'json', name: 'Embed a list', d: 'Keep a whole list inside one field, as JSON', match: c => ['cartJson', 'items'].includes(c.yes.f), field: 'itemsJson', col: '#8d6e63' },
    { id: 'copy', name: 'Copy a count', d: 'Keep a copy of a number from elsewhere, for quick reads', match: c => c.yes.f === 'stockCount', field: 'cachedCount', col: '#0097a7' },
    { id: 'extref', name: 'External reference', d: 'Keep the id another system gave this row (a provider’s charge id)', match: c => c.yes.f === 'providerRef', field: 'externalRef', col: '#5e35b1' },
    { id: 'card', name: 'Card number', d: 'Keep the card number here', match: c => c.yes.f === 'cardNumber', field: 'cardNumber', col: '#ad1457' },
    { id: 'unique', name: 'Unique key', d: 'No two rows may share this value (a unique index)', match: c => c.yes.flag === 'unique', flag: 'unique', col: '#2e7d32' },
    { id: 'seq', name: 'Sequential ID', d: 'Number new rows from one shared counter (base62 for short codes)', match: c => c.yes.flag === 'counter', flag: 'counter', col: '#455a64' },
    { id: 'parts', name: 'Upload parts', d: 'Track which parts of a big upload have arrived, so it can resume', match: c => c.yes.f === 'parts', field: 'parts', col: '#1e88e5' },
    { id: 'hash', name: 'Content hash', d: 'A fingerprint of the content: spot duplicates and damaged copies', match: c => c.yes.f === 'fingerprint', field: 'fingerprint', col: '#6a1b9a' },
    { id: 'bytes', name: 'Bytes in a column', d: 'Keep the whole file inside the row', match: c => c.yes.f === 'content', field: 'content', col: '#bf360c' },
    { id: 'ttl', name: 'Expiry', d: 'A row stops counting after a date', match: c => c.yes.f === 'expiresAt', field: 'expiresAt', col: '#ef6c00' },
    /* Level tools: only in the toolbox of levels that list them in extraTools. */
    { id: 'approval', name: 'Needs approval', d: 'Someone must sign off before it takes effect', match: c => c.yes.f === 'requiresApproval', field: 'requiresApproval', col: '#c2185b', extra: true }
  ];
  const toolsFor = L => TOOLS.filter(t => !t.extra || ((L && L.extraTools) || []).includes(t.id));
  /* A level's design call can name its tool outright (`tool: 'copy'`). */
  TOOLS.forEach(t => { const m = t.match; t.match = c => c.tool ? c.tool === t.id : !!(m && m(c)); });
  const toolCall = (L, eid, t) => t.match ? E.calls(L, eid).find(t.match) : null;
  SDT.toolFor = (L, eid, cid) => { const c = E.calls(L, eid).find(x => x.id === cid); const t = c && TOOLS.find(x => x.match && x.match(c)); return t ? t.id : null; };
  function toolOn(L, e, t) {
    const c = toolCall(L, e.id, t);
    if (t.hist && E.entDef(L, e.id).history) return e.hist === 'each';
    if (c) return (e.calls || {})[c.id] === 'yes';
    return !!(e.tools || {})[t.id];
  }
  function toolNote(L, e, t) { const c = toolCall(L, e.id, t); if (t.hist && E.entDef(L, e.id).history) { const h = E.entDef(L, e.id).history; return h.each && h.each.name ? `Becomes ${h.each.name}: a row per try, kept as evidence.` : 'A row for every try or change, kept as evidence.'; } return c ? c.ifYes : `${t.d}. Nothing we heard depends on it here yet.`; }
  let toolPick = null, lastTool = null, dragTool = null, toolArmed = null, toolFrom = null;
  /* The landing: the tool flies from where it was picked up to the entity, bursts in its
     colour, and what it changed floats up off the entity. */
  function landTool(root, id, t, from, gains) {
    const vis = el => el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
    const target = [...root.querySelectorAll(`.bpm-pop .ecard[data-e="${CSS.escape(id)}"], [data-mapent="${CSS.escape(id)}"], .etable .ecard[data-e="${CSS.escape(id)}"]`)].find(vis);
    if (!target) return;
    const tr = target.getBoundingClientRect(), cx = tr.left + tr.width / 2, cy = tr.top + Math.min(tr.height / 2, 40);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const land = () => {
      target.style.setProperty('--tcol', t.col); target.classList.remove('tland'); void target.offsetWidth; target.classList.add('tland');
      SDT.sound.play('coin');
      if (!still) for (let i = 0; i < 14; i++) { const p = document.createElement('i'), a = (i / 14) * Math.PI * 2 + Math.random() * .4, d = 46 + Math.random() * 40; p.className = 'tspark'; p.style.cssText = `left:${cx}px;top:${cy}px;background:${i % 3 ? t.col : '#ffd166'}`; document.body.appendChild(p); p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(.3)`, opacity: 0 }], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => p.remove(); }
      const g = document.createElement('div'); g.className = 'tgain'; g.style.cssText = `left:${cx}px;top:${tr.top}px;--c:${t.col}`;
      g.innerHTML = `<b>+ ${SDT.esc(t.name)}</b>${gains.slice(0, 3).map(x => `<small>${SDT.esc(x)}</small>`).join('')}`; document.body.appendChild(g);
      g.animate([{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-34px) scale(1.08)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-46px) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-70px) scale(.96)', opacity: 0 }], { duration: still ? 1200 : 1900, easing: 'ease-out' }).onfinish = () => g.remove();
    };
    if (still || !from) return land();
    const fx = from.left + from.width / 2, fy = from.top + from.height / 2, chip = document.createElement('div');
    chip.className = 'tfly'; chip.style.cssText = `left:0;top:0;--c:${t.col}`; chip.textContent = t.name; document.body.appendChild(chip);
    const mx = (fx + cx) / 2, my = Math.min(fy, cy) - 90;
    chip.animate([{ transform: `translate(${fx}px,${fy}px) translate(-50%,-50%) scale(1) rotate(-6deg)` }, { transform: `translate(${mx}px,${my}px) translate(-50%,-50%) scale(1.15) rotate(4deg)`, offset: .45 }, { transform: `translate(${cx}px,${cy}px) translate(-50%,-50%) scale(.5) rotate(0)` }], { duration: 560, easing: 'cubic-bezier(.4,0,.3,1)' }).onfinish = () => { chip.remove(); land(); };
  }
  function toolGains(L, before, after) {
    const out = [];
    after.fields.filter(f => !before.fields.includes(f)).forEach(f => out.push(`+ ${SDT.snake(f)}`));
    Object.keys(after.flags || {}).filter(k => after.flags[k] && !(before.flags || {})[k]).forEach(k => out.push(({ contended: 'contended: many race for one row', appendOnly: 'rows are added, never edited', state: 'status with rules' })[k] || k));
    if (after.name !== before.name) out.push(`now ${after.name}`);
    return out;
  }
  /* PLATES: the player's memory aid for finding entities (not part of Hello Interview's
     framework). A word dropped on a letter, or tapped while a letter is armed, becomes an
     entity seeded with that letter's design moves. Any word on any letter is allowed; the
     moves undo on the card for free like any other. */
  const PLATES = [
    { k: 'P', name: 'Processes', q: 'goes through stages', tools: ['state'] },
    { k: 'L', name: 'Links', q: 'many-to-many, or a relationship with its own data', tools: [], link: true },
    { k: 'A', name: 'Actors', q: 'who acts', tools: [] },
    { k: 'T', name: 'Things', q: 'what is acted on, browsed or sold', tools: [] },
    { k: 'E', name: 'Evidence', q: 'what you must prove later', tools: ['snapshot', 'append'] },
    { k: 'S', name: 'Signals', q: 'high volume, short-lived', tools: ['ttl'] }
  ];
  let plateArmed = null, plateDrop = null;
  function applyTool(L, id, en, t, tid, add) {
    const c = toolCall(L, id, t);
          if (t.hist && E.entDef(L, id).history) { en.hist = add ? 'each' : 'one'; if (add) en.flags.appendOnly = true; else delete en.flags.appendOnly; }
          else if (c) { en.calls = en.calls || {}; en.calls[c.id] = add ? 'yes' : 'no'; if (c.yes.f) en.fields = add ? (en.fields.includes(c.yes.f) ? en.fields : en.fields.concat([c.yes.f])) : en.fields.filter(x => x !== c.yes.f); if (c.yes.flag) { if (add) en.flags[c.yes.flag] = true; else delete en.flags[c.yes.flag]; } }
          else { en.tools = Object.assign({}, en.tools, { [tid]: add }); if (!add) delete en.tools[tid]; if (t.field) en.fields = add ? (en.fields.includes(t.field) ? en.fields : en.fields.concat([t.field])) : en.fields.filter(x => x !== t.field); if (t.flag) { if (add) en.flags[t.flag] = true; else delete en.flags[t.flag]; } }
  }

  function toolsRow(ui, e) {
    const L = ui.L, on = TOOLS.filter(t => toolOn(L, e, t));
    const note = lastTool && lastTool.e === e.id ? `<div class="toolnote" style="--c:${lastTool.col}"><b>${SDT.esc(lastTool.name)}</b> ${SDT.esc(lastTool.note)}</div>` : '';
    /* Dec 11: in the quest there is no toolbox strip. Tablets and desktops show every move inside the card,
       tap to add, tap × to remove; phones open the moves as a sheet from "+ Add a move". */
    const inl = questOn() && !phoneTools(), off = toolsFor(L).filter(t => !on.includes(t));
    const onChips = on.map(t => `<button type="button" class="tchip" style="--c:${t.col}" data-untool="${e.id}|${t.id}" title="${SDT.esc(toolNote(L, e, t))} · tap to remove">${SDT.esc(t.name)} ×</button>`).join('');
    const grid = `<div class="toolpick">${off.map(t => `<button type="button" class="tpick" style="--c:${t.col}" data-tool="${e.id}|${t.id}"><b>${SDT.esc(t.name)}</b><small>${SDT.esc(t.d)}</small></button>`).join('')}</div>`;
    /* Dec 12: say plainly when a move on this entity is used by no data story in scope (a fact, never which move is right). */
    const inScope = (L.stories || []).filter(st => (st.fids || []).some(f => E.inScope(ui.S, f)));
    const used = t => inScope.some(st => (st.needs || []).some(n => (n.e === e.id && ((t.field && n.f === t.field) || (t.flag && n.flag === t.flag))) || (n.no && n.no[0] === e.id && t.field && n.no[1] === t.field)));
    const idle = questOn() ? on.filter(t => !used(t)) : [];
    const idleNote = idle.length ? `<p class="tidle">No data story here uses ${idle.map(t => `<b>${SDT.esc(t.name)}</b>`).join(' or ')} yet.</p>` : '';
    if (inl) return `<div class="ec-row tools inl"><span class="bk">Design moves <small class="bk-sub">rules: unique, expiry, status, history… · tap one to add it</small></span>${on.length ? `<div class="bchips">${onChips}</div>` : ''}${idleNote}${grid}${note}</div>`;
    const hint = questOn() ? 'tap + Add a move' : phoneTools() ? 'tap + tool to add a design move' : 'drag a tool from the toolbox here';
    return `<div class="ec-row tools"><span class="bk">Design moves${questOn() ? ' <small class="bk-sub">rules: unique, expiry, status, history…</small>' : ''}</span><div class="bchips">${onChips}${on.length ? '' : `<span class="tdrop-hint">${hint}</span>`}<button type="button" class="fchip add tpick-btn" data-toolpick="${e.id}">${toolPick === e.id ? '− close' : questOn() ? '+ Add a move' : '+ tool'}</button></div>
      ${idleNote}${toolPick === e.id ? grid : ''}${note}</div>`;
  }
  const phoneTools = () => matchMedia('(max-width: 700px)').matches;
  /* The design-move sheet (phones): every move with what it does; tap one to apply it to the entity. */
  function toolSheet(root, ui, id) {
    const L = ui.L, e = E.ent(L, ui.S, id); if (!e) return;
    document.querySelectorAll('.tsheet-back').forEach(x => x.remove());
    const on = TOOLS.filter(t => toolOn(L, e, t)), off = toolsFor(L).filter(t => !on.includes(t));
    const back = document.createElement('div'); back.className = 'tsheet-back';
    back.innerHTML = `<div class="tsheet" role="dialog" aria-label="Design moves for ${SDT.esc(E.entDef(L, id).name)}"><div class="ts-h"><b>Design moves · ${SDT.esc(E.entName(L, ui.S, id))}</b><button type="button" class="btn ghost small" data-tsclose>Done</button></div>
      ${on.length ? `<div class="ts-on">${on.map(t => `<button type="button" class="tchip" style="--c:${t.col}" data-tsoff="${t.id}" data-untool="${id}|${t.id}">${SDT.esc(t.name)} ×</button>`).join('')}</div>` : ''}
      <div class="ts-list">${off.map(t => `<button type="button" class="tpick" style="--c:${t.col}" data-tson="${t.id}" data-tool="${id}|${t.id}"><b>${SDT.esc(t.name)}</b><small>${SDT.esc(t.d)}</small></button>`).join('')}</div></div>`;
    document.body.appendChild(back);
    back.addEventListener('click', ev => {
      const x = ev.target.closest('[data-tson],[data-tsoff],[data-tsclose]');
      if (!x && ev.target !== back) return;
      back.remove();
      if (!x || x.dataset.tsclose != null) return;
      if (x.dataset.tson) { const r = x.getBoundingClientRect(); toolFrom = { left: r.left, top: r.top, width: r.width, height: r.height }; act(root, { tool: id + '|' + x.dataset.tson }); }
      else act(root, { untool: id + '|' + x.dataset.tsoff });
    });
  }
  function toolbox(L) {
    /* Drag a tool onto an entity, or tap a tool and then tap the entity (phones, or anyone who prefers taps). */
    const t0 = toolArmed && TOOLS.find(t => t.id === toolArmed);
    return `<aside class="toolbox ${t0 ? 'armed' : ''}" aria-label="Toolbox"><b>Toolbox <small><span class="t-fine">design moves · drag one onto an entity, or tap one, then tap the entity</span><span class="t-touch">design moves · tap one, then tap the entity that gets it</span></small></b><div class="tlist">${toolsFor(L || (SDT.ui && SDT.ui.L)).map(t => `<div class="tbox ${toolArmed === t.id ? 'on' : ''}" role="button" tabindex="0" draggable="true" data-dragtool="${t.id}" data-armtool="${t.id}" style="--c:${t.col}" title="${SDT.esc(t.d)}"><b>⠿ ${SDT.esc(t.name)}</b><small>${SDT.esc(t.d)}</small></div>`).join('')}</div>${t0 ? `<p class="tarmed">Now tap the entity that gets <b>${SDT.esc(t0.name)}</b> · <button type="button" class="lnk" data-armtool="${t0.id}">cancel</button></p>` : ''}</aside>`;
  }
  function gameFields(ui, e, d, fks, pal) {
    const L = ui.L, std = E.stdFields(L, e.id), exp = open === e.id, calls = E.calls(L, e.id);
    const stdOn = e.fields.filter(f => std.includes(f)), extra = e.fields.filter(f => !std.includes(f));
    const chip = f => `<button type="button" class="fchip on" data-f="${e.id}:${f}" title="Tap to remove">${SDT.esc(SDT.snake(f))}</button>`;
    const fk = fks.map(l => `<span class="fchip fk ${snapFk === e.id + ':' + l ? 'snap' : ''}" title="From: belongs to ${SDT.esc(E.entDef(L, l).name)}">${SDT.snake(E.fk(l))}</span>`).join('');
    const label = exp ? '▾ fewer' : stdOn.length ? `+${stdOn.length} standard field${stdOn.length === 1 ? '' : 's'}` : '+ field';
    const callRow = game() ? toolsRow(ui, e) : calls.length ? `<div class="ec-row calls"><span class="bk">Design calls</span><div class="clist">${calls.map(c => { const a = (e.calls || {})[c.id];
      return `<div class="call ${a ? 'set' : ''}"><span class="cq">${SDT.esc(c.q)}</span><span class="cbtn"><button type="button" class="achip ${a === 'yes' ? 'on' : ''}" data-call="${e.id}:${c.id}:yes">Yes</button><button type="button" class="achip ${a === 'no' ? 'on' : ''}" data-call="${e.id}:${c.id}:no">No</button></span>
        <p class="cimp"><span class="${a === 'yes' ? 'pick' : ''}"><b>Yes:</b> ${SDT.esc(c.ifYes || '')}</span><span class="${a === 'no' ? 'pick' : ''}"><b>No:</b> ${SDT.esc(c.ifNo || '')}</span></p></div>`; }).join('')}</div></div>` : '';
    const q = questOn();
    /* Dec 12: in the quest an entity reads the way Hello Interview writes one: Link { short_code long_url }. Each field is a line;
       tap it to remove it, "+ field" sits inside the braces. */
    if (q) { const line = f => `<button type="button" class="hif on" data-f="${e.id}:${f}" aria-label="Remove ${SDT.esc(SDT.snake(f))}"><code>${SDT.esc(SDT.snake(f))}</code><span class="hix" aria-hidden="true">×</span></button>`;
      return `<div class="ec-row"><span class="bk">Fields <small class="bk-sub">what each ${SDT.esc(nm(L, e.id))} stores · tap one to remove it</small></span>
        <div class="hient" aria-label="${SDT.esc(nm(L, e.id))} and its fields"><div class="hin">${SDT.esc(nm(L, e.id))}</div><div class="hib">{</div>
          <div class="hil"><span class="hif fixed"><code>id</code></span>${fks.map(l => `<span class="hif fk" title="Belongs to ${SDT.esc(E.entDef(L, l).name)}"><code>${SDT.snake(E.fk(l))}</code><small>from ${SDT.esc(E.entDef(L, l).name)}</small></span>`).join('')}${stdOn.concat(extra).map(line).join('')}
          <button type="button" class="hif add" data-open="${e.id}">${exp ? '▾ close' : '+ field'}</button></div><div class="hib">}</div></div>
        ${exp ? `<div class="stdbox">${pal.length ? `<div class="palette bchips">${pal.map(f => `<button type="button" class="fchip" data-f="${e.id}:${f}">${SDT.esc(SDT.snake(f))}</button>`).join('')}</div>` : ''}${flagsRow(e, d)}</div>` : ''}</div>${callRow}`; }
    return `<div class="ec-row"><span class="bk">Fields${q ? ` <small class="bk-sub">what each ${SDT.esc(nm(L, e.id))} stores · tap one to remove it</small>` : ''}</span><div class="bchips"><span class="fchip fixed">id</span>${fk}${q ? stdOn.map(chip).join('') : ''}${extra.map(chip).join('')}<button type="button" class="fchip add" data-open="${e.id}">${q ? (exp ? '▾ close' : '+ field') : label}</button></div>
        ${exp ? `<div class="stdbox">${q ? '' : `<div class="bchips">${stdOn.map(chip).join('')}</div>`}${pal.length ? `<div class="palette bchips">${pal.map(f => `<button type="button" class="fchip" data-f="${e.id}:${f}">${SDT.esc(SDT.snake(f))}</button>`).join('')}</div>` : ''}
          <p class="fine">Standard fields are filled in for you. Add or remove any to see what changes; it rarely decides the outcome.</p>${flagsRow(e, d)}</div>` : ''}</div>${callRow}`;
  }

  /* Interview focus: Hello Interview's core-entities step is a short list,
     about two minutes. Type the things the system stores, in your own words:
     nothing to pick from, since a list would hand over the answer. The game
     reads intent (E.matchEntity: names, what people said, common synonyms,
     typos, compound words) and says what it understood. Study coaches with a
     live count, per-requirement nudges that never name the missing entity, tips
     and Hello Interview links; Practice stays silent until the feedback. */
  function listMode(root, ui) {
    const L = ui.L, S = ui.S, ents = E.ents(L, S), chk = S.model.checked, study = ui.prep && ui.prep() === 'study';
    const needed = E.neededEnts(L, S), miss = needed.filter(id => !E.ent(L, S, id)), extra = ents.filter(e => E.isExtra(L, S, e));
    const have = needed.length - miss.length, said = S.model.said || {};
    const reqs = E.scopeIds(L, S).map(fid => { const f = L.features.find(x => x.id === fid), need = (L.needs[fid] || []); return { f, n: need.length, got: need.filter(id => E.ent(L, S, id)).length }; }).filter(r => r.f && r.n);
    root.innerHTML = `<section class="panel"><h2>Core entities <small>about 2 minutes in an interview</small></h2>
      <p>List the main things this system stores, in your own words, as a short bulleted list. Fields come later, next to each endpoint and database.</p>
      <ul class="elist">${ents.map(e => `<li>${SDT.esc(E.entName(L, S, e.id))}${said[e.id] && E.norm(said[e.id]) !== E.norm(E.entName(L, S, e.id)) ? ` <small class="said">you wrote "${SDT.esc(said[e.id])}"</small>` : ''} <button type="button" class="x" data-rm="${e.id}" aria-label="Remove ${SDT.esc(E.entName(L, S, e.id))}">${SDT.icon('x', 12)}</button></li>`).join('') || '<li class="empty">Nothing yet.</li>'}</ul>
      <form class="eadd" data-eadd="1"><label class="sr-only" for="ent-in">Add a core entity</label><input id="ent-in" placeholder="Type one or more, e.g. User, Order, Payment" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit" class="btn small primary">Add</button></form>
      <p class="eheard" id="eheard" aria-live="polite">${S.model.heard ? SDT.esc(S.model.heard) : ''}</p>
      ${study ? `<div class="ecoach"><div class="ecount ${miss.length ? '' : 'ok'}"><b>${have} of ${needed.length}</b> core entities the requirements above the line need${extra.length ? ` · ${extra.length} extra` : ''}</div>
        <ul class="ereq">${reqs.map(r => `<li class="${r.got === r.n ? 'ok' : ''}">${r.got === r.n ? SDT.icon('check', 13) : '○'} <b>${SDT.esc(r.f.title)}</b> <small>${r.got === r.n ? 'everything it stores is listed' : `stores ${r.n - r.got} thing${r.n - r.got === 1 ? '' : 's'} not listed yet`}</small></li>`).join('')}</ul>
        <details class="etips"><summary>How to find them</summary><ul>
          <li>Read your functional requirements and underline the nouns: "Users should be able to <u>share</u> a <u>file</u>" gives User and File.</li>
          <li>Who acts (users, partners), what they create (posts, orders, links), and what records that something happened (a click, a payment attempt).</li>
          <li>Two things related many to many usually need one between them (a Share between Users and Files).</li>
          <li>Skip infrastructure (database, server, cache) and single fields (a size, a date): they come later.</li>
        </ul><p><a href="https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery" target="_blank" rel="noopener">Hello Interview: core entities in the delivery framework ↗</a> · <a href="https://www.hellointerview.com/learn/system-design/core-concepts/data-modeling" target="_blank" rel="noopener">Data modeling ↗</a></p></details>
        <button type="button" class="btn small" data-check="1">Check my list</button></div>` : ''}
      ${chk && study ? `<div class="echeck">${!miss.length && !extra.length ? `<p class="ok">${SDT.icon('check', 14)} That covers what the requirements above the line need, and nothing extra.</p>` : ''}
        ${miss.length ? `<p class="no">${miss.length} still missing. ${SDT.esc(E.entDef(L, miss[0]).hint || 'Look at what the requirements still not covered store.')}</p>` : ''}
        ${extra.map(e => `<p class="meh">Extra: <b>${SDT.esc(E.entDef(L, e.id).name)}</b>. ${SDT.esc(E.entDef(L, e.id).why || '')}</p>`).join('')}</div>` : ''}
      </section>`;
    const f = root.querySelector('[data-eadd]');
    f.onsubmit = ev => {
      ev.preventDefault();
      /* One or many: "User, Link, Click" (commas, semicolons or new lines) adds each, read for intent. */
      const all = root.querySelector('#ent-in').value.split(/[,;\n]+/).map(x => x.trim().replace(/^[-*•]\s*/, '')).filter(Boolean);
      if (!all.length) return;
      const said = [], added = [];
      all.forEach(raw => {
        const m = E.matchEntity(L, raw), nm = d => d.name.replace(/ \(.*\)/, '');
        if (!m) { said.push(`"${raw}" is not one of the things this system stores${all.length > 1 ? '' : '. If it is a field or a detail of something else, it comes later'}.`); return; }
        const d = m.d;
        if (E.ent(L, S, d.id)) { said.push(`${nm(d)} is already on the list${m.via !== 'name' ? ` ("${raw}" reads as ${nm(d)})` : ''}.`); return; }
        const r = E.refEnt(L, d.id);
        S.model.ents.push({ id: d.id, fields: (r.fields || []).slice(), links: (r.links || []).slice(), flags: Object.assign({}, r.flags || {}), auto: true });
        S.model.said = Object.assign({}, S.model.said, { [d.id]: raw }); added.push(d.id);
        said.push(m.via === 'name' ? `Added ${nm(d)}.` : `Added ${nm(d)}: "${raw}" ${m.via === 'typo' ? 'looks like' : 'reads as'} ${nm(d)}.`);
      });
      S.model.heard = said.join(' ');
      if (!added.length) { const h = root.querySelector('#eheard'); if (h) h.textContent = S.model.heard; SDT.sound.play(all.length ? 'error' : 'click'); ui.save(); return; }
      S.model.checked = false; SDT.sound.play('pop'); listMode(root, ui); ui.refresh(); ui.save();
      const inp = root.querySelector('#ent-in'); if (inp) inp.focus();
    };
  }

  const plural = w => (/[^aeiou]y$/i.test(w) ? w.slice(0, -1) + 'ies' : /s$/i.test(w) ? w + 'es' : w + 's');
  /* Relationships live on the card: say how this entity goes with another,
     from this entity's side. The answer decides where the key goes, or puts
     a line item between them. */
  /* Game focus: each relationship is a pill with both ends: tap an end to flip it
     between one and many. Many on both ends puts a line item between them. */
  /* A pair can have both: a File belongs to its owner (direct) and is shared with
     many users (a line item). mode picks one; without it the line item comes first. */
  function relKind(L, S, a, b, mode) {
    const A = E.ent(L, S, a), B = E.ent(L, S, b); if (!A || !B) return null;
    const line = mode === 'direct' ? null : E.ents(L, S).find(x => E.entDef(L, x.id).line && x.links.includes(a) && x.links.includes(b));
    if (line) return { a: 'many', b: 'many', line: line.id };
    if (mode === 'line') return null;
    if (A.links.includes(b)) return { a: (A.one || []).includes(b) ? '1' : 'many', b: '1' };
    if (B.links.includes(a)) return { a: '1', b: (B.one || []).includes(a) ? '1' : 'many' };
    return null;
  }
  function pill(L, S, a, b, mode) {
    const k = relKind(L, S, a, b, mode); if (!k) return '';
    mode = k.line ? 'line' : 'direct';
    const end = (side, v) => `<button type="button" class="pend" data-flip="${a}|${b}|${side}|${mode}" title="Tap to make it ${v === 'many' ? 'one' : 'many'}">${v}</button>`;
    return `<span class="rpill">${SDT.esc(nm(L, a))} ${end('a', k.a)}—${end('b', k.b)} ${SDT.esc(nm(L, b))}${k.line ? ` <i>via ${SDT.esc(E.entDef(L, k.line).name)}</i>` : ''}<button type="button" class="pend x" data-unrel="${a}|${b}|${mode}" title="Remove this relationship">×</button></span>`;
  }
  /* A line item on its own: offer the pairings it can join, one tap each. Tapping
     one is the same as relating the two as many with many: both get linked. */
  function joinPick(ui, e) {
    const L = ui.L, pairs = (L.lines || []).filter(x => x.ent === e.id);
    const others = E.ents(L, ui.S).filter(o => o.id !== e.id && !E.entDef(L, o.id).decoy && !E.entDef(L, o.id).line);
    const opts = pairs.length ? pairs.map(x => x.pair) : others.flatMap((a, i) => others.slice(i + 1).map(b => [a.id, b.id]));
    return opts.length ? `<span class="fine">${e.links.length ? 'And…' : 'It joins…'}</span>${opts.map(([a, b]) => `<button type="button" class="achip" data-pair="${a}|${b}|line">${SDT.esc(nm(L, a))} × ${SDT.esc(nm(L, b))}</button>`).join('')}` : '<span class="fine">Put the two things it joins on the table, then pick them here.</span>';
  }
  function relRow(ui, e) {
    const L = ui.L, S = ui.S, ents = E.ents(L, S), me = SDT.esc(nm(L, e.id));
    if (game() && !E.entDef(L, e.id).line) {
      const others = new Set(); e.links.forEach(l => others.add(l)); ents.forEach(c => { if (c.links.includes(e.id) && !E.entDef(L, c.id).line) others.add(c.id); if (E.entDef(L, c.id).line && c.links.includes(e.id)) c.links.filter(x => x !== e.id).forEach(x => others.add(x)); });
      const direct = o => e.links.includes(o) || (E.ent(L, S, o) || { links: [] }).links.includes(e.id);
      const openHere = relOpen === e.id, cand = ents.filter(o => o.id !== e.id && !E.entDef(L, o.id).decoy && !E.entDef(L, o.id).line && !direct(o.id));
      return `<div class="ec-row"><span class="bk">Relationships${questOn() ? ` <small class="bk-sub">how ${SDT.esc(nm(ui.L, e.id))} connects to other entities</small>` : ''}</span><div class="bchips">${[...others].map(o => (direct(o) ? pill(L, S, e.id, o, 'direct') : '') + pill(L, S, e.id, o, 'line')).join('')}<button type="button" class="fchip add" data-rel="${e.id}">${openHere ? '− close' : '+ relate'}</button></div>
        ${openHere ? `<div class="relbox"><div class="bchips"><span class="fine">${me} relates to…</span>${cand.map(o => `<button type="button" class="achip" data-pair="${e.id}|${o.id}|ab">${SDT.esc(nm(L, o.id))}</button>`).join('') || '<span class="fine">nothing else on the table</span>'}</div><p class="fine">Pick one; then tap either end of the new link to say one or many. On a computer you can also drag “⇢ relate” onto another card.</p></div>` : ''}</div>`;
    }
    const chips = [];
    e.links.forEach(l => chips.push(`<button type="button" class="achip on" data-link="${e.id}:${l}" title="Tap to remove">belongs to ${SDT.esc(nm(L, l))} ×</button>`));
    ents.filter(c => c.links.includes(e.id) && !E.entDef(L, c.id).line).forEach(c => chips.push(`<button type="button" class="achip on" data-link="${c.id}:${e.id}" title="Tap to remove">has many ${SDT.esc(plural(nm(L, c.id)))} ×</button>`));
    ents.filter(c => E.entDef(L, c.id).line && c.links.includes(e.id)).forEach(c => { const o = c.links.find(x => x !== e.id); chips.push(`<button type="button" class="achip on" data-rm="${c.id}" title="Tap to remove the line item">many ↔ many ${SDT.esc(o ? plural(nm(L, o)) : '?')} · ${SDT.esc(E.entDef(L, c.id).name)} ×</button>`); });
    const others = ents.filter(o => o.id !== e.id && !E.entDef(L, o.id).decoy && !E.entDef(L, o.id).line);
    const openHere = relOpen === e.id;
    let pick = '';
    if (openHere) {
      pick = `<div class="relbox"><div class="bchips"><span class="fine">${me} and…</span>${others.map(o => `<button type="button" class="achip ${relTo === o.id ? 'on' : ''}" data-relto="${e.id}:${o.id}">${SDT.esc(nm(L, o.id))}</button>`).join('') || '<span class="fine">Put another entity on the table first.</span>'}</div>`;
      if (relTo) { const O = SDT.esc(nm(L, relTo)), Os = SDT.esc(plural(nm(L, relTo))), Ms = SDT.esc(plural(nm(L, e.id)));
        pick += `<div class="bchips relans">
          <button type="button" class="achip" data-pair="${e.id}|${relTo}|ab">Each ${me} belongs to one ${O}</button>
          <button type="button" class="achip" data-pair="${e.id}|${relTo}|ba">Each ${me} has many ${Os}</button>
          <button type="button" class="achip" data-pair="${e.id}|${relTo}|line">Many ${Ms} go with many ${Os}</button>
          <button type="button" class="achip" data-pair="${e.id}|${relTo}|one">Exactly one ${O} per ${me}</button></div>
          <p class="fine">Belongs to one: this side gets a key column. Has many: the other side gets the key. Many with many: a line item goes between them, one row per pairing. One per: one side keeps the other's key, though the two could also be one entity.</p>`; }
      pick += '</div>';
    }
    return `<div class="ec-row"><span class="bk">Relationships${questOn() ? ` <small class="bk-sub">how ${SDT.esc(nm(ui.L, e.id))} connects to other entities</small>` : ''}</span><div class="bchips">${chips.join('')}<button type="button" class="fchip add" data-rel="${e.id}">${openHere ? '− close' : '+ relate'}</button></div>${pick}</div>`;
  }

  function card(ui, e) {
    const L = ui.L, S = ui.S, d = E.entDef(L, e.id), others = E.ents(L, S).filter(x => x.id !== e.id && !E.entDef(L, x.id).decoy);
    const fks = e.links.filter(l => E.ent(L, S, l));
    const pal = (d.fields || []).filter(f => !e.fields.includes(f));
    const kind = E.kindOf(L, S, e);
    return `<div class="ecard ${d.decoy ? 'decoy' : ''}" data-e="${e.id}">
      <div class="ec-h">${e.plate ? `<span class="ec-pl pl-${e.plate}" title="${SDT.esc((PLATES.find(p => p.k === e.plate) || {}).name || '')} (PLATES)">${e.plate}</span>` : ''}<b>${SDT.esc(E.entName(L, S, e.id))}</b><span class="kind" title="${SDT.esc(kind)}">${SDT.esc(kind.split(' (')[0])}</span>${game() && !d.decoy ? `<span class="lhandle" draggable="true" data-draglink="${e.id}" title="Drag onto another entity to relate them">⇢ relate</span>` : ''}<button type="button" class="x ${questOn() ? 'x-word' : ''}" data-rm="${e.id}" aria-label="Remove ${SDT.esc(d.name)}">${questOn() ? 'Remove' : SDT.icon('x', 14)}</button></div>
      <p class="fine">${d.decoy ? '' : `<code class="tbl" title="Table name">${SDT.esc(E.table(L, S, e.id))}</code> · `}${SDT.esc(d.hint || '')}</p>
      ${d.decoy && d.why ? `<p class="ec-why">${SDT.icon('search', 13)} ${SDT.esc(d.why)}</p>` : ''}
      ${game() ? goalHead(ui, e) : ''}
      ${d.decoy ? '' : `${game() ? gameFields(ui, e, d, fks, pal) : `<div class="ec-row"><span class="bk">Fields</span><div class="bchips"><span class="fchip fixed">id</span>${fks.map(l => `<span class="fchip fk ${snapFk === e.id + ':' + l ? 'snap' : ''}" title="From: belongs to ${SDT.esc(E.entDef(L, l).name)}">${SDT.snake(E.fk(l))}</span>`).join('')}${e.fields.map(f => `<button type="button" class="fchip on" data-f="${e.id}:${f}" title="Tap to remove">${SDT.esc(SDT.snake(f))}</button>`).join('')}${pal.length ? `<button type="button" class="fchip add" data-open="${e.id}">${open === e.id ? '− close' : '+ field'}</button>` : ''}</div>
        ${open === e.id ? `<div class="palette bchips">${pal.map(f => `<button type="button" class="fchip" data-f="${e.id}:${f}">${SDT.esc(SDT.snake(f))}</button>`).join('')}</div>` : ''}</div>`}
      ${d.line ? `<div class="ec-row"><span class="bk">Joins</span><div class="bchips">${e.links.map(l => `<button type="button" class="achip on" data-link="${e.id}:${l}" title="Tap to unlink">${SDT.esc(E.entDef(L, l).name)} ×</button>`).join('')}${e.links.length < 2 ? joinPick(ui, e) : ''}</div></div>` : relRow(ui, e)}
      ${d.history && !game() ? `<div class="ec-row hist"><span class="bk">Design question</span><p class="hq">${SDT.esc(d.history.q)}</p><div class="bchips">${['one', 'each'].map(k => { const on = k === 'each' ? !!e.flags.appendOnly : (e.hist === 'one' && !e.flags.appendOnly); return `<button type="button" class="achip ${on ? 'on' : ''}" data-hist="${e.id}:${k}">${SDT.esc(d.history[k].label)}</button>`; }).join('')}</div>${e.flags.appendOnly || e.hist === 'one' ? `<p class="fine hnote">${SDT.esc(d.history[e.flags.appendOnly ? 'each' : 'one'].note)}</p>` : ''}</div>` : ''}
      ${game() ? '' : flagsRow(e, d)}`}
      ${game() ? (goalHead(ui, e) ? goalBlock(ui, e) : cardStories(ui, e)) : ''}
    </div>`;
  }
  /* In the quest, an entity's card starts with what it is for (Dec 8: "you tap to edit it, and then it's not clear
     what to do; everything is hidden behind a collapsed thing"): the requirement it serves, whether its data stories
     can happen, the stories themselves (open), and the three things you can change, each with a one-line why.
     The story and its complaint are the clue; nothing says which field or rule is missing. */
  function goalOf(ui, e) {
    if (!questOn() || E.entDef(ui.L, e.id).decoy) return null;
    const L = ui.L, gs = goals(ui).filter(x => x.found && (L.needs[x.fid] || []).includes(e.id));
    const g = gs.find(x => x.fid === qFid) || gs.find(x => !x.done) || gs[0];
    return g && g.st.length ? g : null;
  }
  /* Dec 11: the goal leads, then the definition (what you change), then the data story that tests it. */
  function goalHead(ui, e) {
    const g = goalOf(ui, e); if (!g) return '';
    const n = SDT.esc(nm(ui.L, e.id));
    return `<div class="ec-goal ecg-top ${g.done ? 'done' : ''}" style="--c:${reqCol(ui.L, ui.S, g.fid)}">
      <div class="ecg-h">${g.done ? '✓' : '🎯'} ${g.done ? `“${SDT.esc(g.f.title)}” works` : `Make “${SDT.esc(g.f.title)}” work`}</div>
      ${g.done ? `<p class="ecg-how">Nothing left to change here.</p>` : `<p class="ecg-how"><b>Change ${n} below</b> until its data stor${g.st.length === 1 ? 'y' : 'ies'} can happen: what it stores, its rules and how it connects.</p>`}
    </div>
    <div class="ecg-step"><span>1</span>Change ${n}</div>`;
  }
  function goalBlock(ui, e) {
    const g = goalOf(ui, e); if (!g) return '';
    const L = ui.L, bad = g.st.filter(r => !r.ok), sc = E.storyCheck(L, ui.S);
    const row = r => storyRow(ui, r, sc.stories.indexOf(r), { open: !r.ok, quest: true });
    return `<div class="ecg-step"><span>2</span>Check its data stor${g.st.length === 1 ? 'y' : 'ies'}</div>
    <div class="ec-goal ecg-test ${g.done ? 'done' : ''}" style="--c:${reqCol(L, ui.S, g.fid)}">
      <p class="ecg-st"><b>${g.okN} of ${g.st.length}</b> can happen${g.done ? '.' : '. Each turns ✓ the moment your changes above make it possible.'}</p>
      <ul class="slist ecg-list">${(bad.length ? bad : g.st).map(row).join('')}</ul>
      ${bad.length && bad.length < g.st.length ? `<p class="fine">${g.st.length - bad.length} more already work${g.st.length - bad.length === 1 ? 's' : ''}.</p>` : ''}
    </div>`;
  }
  /* Game focus: the data stories that start from this entity, right on its card. */
  const storiesOpen = {};
  function cardStories(ui, e) {
    const L = ui.L, S = ui.S, sc = E.storyCheck(L, S);
    const rows = sc.stories.map((r, k) => ({ r, k, h: storyHome(L, S, r.st) })).filter(x => x.h.home === e.id && !x.h.missing);
    /* Collapsed until opened: the card stays short; the count says whether to look. */
    const okN = rows.filter(x => x.r.ok).length;
    return rows.length ? `<details class="ec-row ec-stories" data-stories="${e.id}" ${storiesOpen[e.id] ? 'open' : ''}><summary class="bk">Data stories <small class="${okN === rows.length ? 'ok' : 'no'}">${okN} of ${rows.length} can happen</small></summary><ul class="slist">${rows.map(x => storyRow(ui, x.r, x.k)).join('')}</ul></details>` : '';
  }
  /* Stories that cannot even start: a core entity they need is not on the table. */
  function waiting(ui) {
    const L = ui.L, S = ui.S, sc = E.storyCheck(L, S);
    const rows = sc.stories.map((r, k) => ({ r, k, h: storyHome(L, S, r.st) })).filter(x => x.h.missing);
    return rows.length ? `<details class="waiting" ${(waitOpen == null ? rows.length <= 4 : waitOpen) ? 'open' : ''}><summary><b>Stories missing a core entity</b> <span class="wn">${rows.length}</span> <small>each needs something stored that has no entity yet; the nouns above are the place to look</small></summary><ul class="slist compact">${rows.map(x => storyRow(ui, x.r, x.k)).join('')}</ul></details>` : '';
  }

  /* Connect two entities by answering how many of each go together.
     One-to-many: the many side belongs to the one. Many-to-many: a line item
     in between, where the pairing's own data lives. */
  const nm = (L, id) => E.entDef(L, id).name.replace(/ \(.*\)/, '');
  function outcome(ui) {
    const L = ui.L, { a, b, ab, ba } = con;
    if (!a || !b || !ab || !ba) return null;
    if (ab === 'many' && ba === 'one') return { kind: 'belongs', child: b, parent: a };
    if (ab === 'one' && ba === 'many') return { kind: 'belongs', child: a, parent: b };
    if (ab === 'one' && ba === 'one') return { kind: 'one', child: a, parent: b };
    const ln = E.lineFor(L, a, b);
    return { kind: 'line', ent: ln ? ln.ent : 'x:' + a + ':' + b, lives: ln ? ln.lives : 'something about the pairing' };
  }
  /* Connect: you pick any two entities (finding which pairs relate is your
     call), then say in one tap how they go together. The answer decides
     where the key goes, or whether a line item sits between them. */
  function connect(ui) {
    const L = ui.L, S = ui.S, ents = E.ents(L, S).filter(e => !E.entDef(L, e.id).decoy && !E.entDef(L, e.id).line);
    if (ents.length < 2) return '';
    const { a, b } = con;
    const pick = (slot, other) => ents.filter(e => e.id !== other).map(e => `<button type="button" class="achip ${con[slot] === e.id ? 'on' : ''}" data-con="${slot}:${e.id}">${SDT.esc(nm(L, e.id))}</button>`).join('');
    const A = a && SDT.esc(nm(L, a)), B = b && SDT.esc(nm(L, b));
    const links = E.ents(L, S).flatMap(e => E.entDef(L, e.id).line ? [`${SDT.esc(nm(L, e.id))} (${e.links.map(l => SDT.esc(nm(L, l))).join(' × ')})`] : e.links.map(l => `${SDT.esc(nm(L, e.id))} → ${SDT.esc(nm(L, l))}`));
    return `<section class="panel connect"><h2>Connect two entities <small>how many of each go together decides where the keys go</small></h2>
      <div class="cpick"><span class="bk">Connect</span><div class="bchips">${pick('a', null)}</div></div>
      ${a ? `<div class="cpick"><span class="bk">with</span><div class="bchips">${pick('b', a)}</div></div>` : ''}
      ${a && b ? `<div class="cans"><span class="bk">How?</span><div class="bchips">
          <button type="button" class="achip" data-pair="${a}|${b}|ab">Each ${A} belongs to one ${B}</button>
          <button type="button" class="achip" data-pair="${a}|${b}|ba">Each ${B} belongs to one ${A}</button>
          <button type="button" class="achip" data-pair="${a}|${b}|line">Many of each</button>
          <button type="button" class="achip" data-pair="${a}|${b}|one">Exactly one of each</button></div>
        <p class="fine">Belongs to: the other side gets a key column. Many of each: a line item goes between them. One of each: one side keeps the other's key, though the two could also be one entity.</p></div>` : ''}
      ${links.length ? `<p class="fine csofar"><b>Connected so far:</b> ${links.join(' · ')}</p>` : ''}</section>`;
  }

  /* Enough to build on? Nouns for every feature and an answer to every design
     call. Relationships and ordinary fields can be refined later. */
  /* Ship stoppers: stories marked must work to ship. Verified means it passed a run
     on the model exactly as it is now. */
  function shipStatus(ui) {
    const L = ui.L, S = ui.S, must = S.model.must || {}, ver = S.model.verified || {}, cur = snap(S), tr = S.model.trace || {};
    return E.storyCheck(L, S).stories.map((r, k) => ({ r, k, sid: r.st.id || r.st.title })).filter(x => must[x.sid]).map(x => Object.assign(x, {
      state: ver[x.sid] === cur && x.r.ok ? 'verified' : tr[x.sid] && tr[x.sid].snap === cur ? (tr[x.sid].ok ? 'verified' : 'breaks') : tr[x.sid] ? 'stale' : 'unrun'
    }));
  }
  /* The requirements on the blueprint: one sticky note per functional requirement
     above the line, with its non-functional pins and what is settled. Tapping one
     traces it: lines to the entities it stores, the rest dimmed. */
  const REQCOL = ['#42a5f5', '#ab47bc', '#ef6c00', '#26a69a', '#8d6e63', '#ec407a', '#7cb342', '#5c6bc0'];
  let focusReq = null;
  const reqCol = (L, S, f) => REQCOL[Math.max(0, E.buildable(L, S).indexOf(f)) % REQCOL.length];
  function reqNotes(ui) {
    const L = ui.L, S = ui.S, fids = E.buildable(L, S), ss = shipStatus(ui);
    if (!fids.length) return '';
    return `<div class="reqrow">${fids.map(fid => {
      const f = L.features.find(x => x.id === fid), need = L.needs[fid] || [], have = need.filter(n => E.ent(L, S, n)).length;
      const pins = Object.entries(S.invest.cells || {}).filter(([c, t]) => t && c.startsWith(fid + '|')).map(([c, t]) => { const q = L.qualities.find(x => x.id === c.split('|')[1]); return q ? `<span class="pin">${SDT.esc(q.tiers[t - 1])}</span>` : ''; }).join('');
      const stops = ss.filter(x => (x.r.st.fids || []).includes(fid)), sv = stops.filter(x => x.state === 'verified').length;
      return `<button type="button" class="reqnote ${focusReq === fid ? 'on' : ''}" data-req="${fid}" style="--c:${reqCol(L, S, fid)}">
        <b>${SDT.esc(f.title)}</b><i>Users should be able to ${SDT.esc(f.fr || f.title.toLowerCase())}</i>${pins ? `<span class="pins">${pins}</span>` : ''}
        <span class="rstat"><span class="${have === need.length ? 'ok' : 'no'}">Stores ${have}/${need.length}</span><span class="${stops.length && sv < stops.length ? 'no' : ''}">🔒 ${sv}/${stops.length}</span></span></button>`;
    }).join('')}</div>`;
  }
  /* A dashed "?" card for each requirement that stores something with no entity yet.
     It names the requirement, never the missing entity. */
  function ghosts(ui) {
    const L = ui.L, S = ui.S;
    return E.buildable(L, S).filter(fid => (L.needs[fid] || []).some(n => !E.ent(L, S, n))).map(fid => {
      const f = L.features.find(x => x.id === fid), miss = (L.needs[fid] || []).filter(n => !E.ent(L, S, n)).length;
      return `<div class="ecard ghost ${focusReq && focusReq !== fid ? 'dim' : ''}" data-ghost="${fid}" style="--c:${reqCol(L, S, fid)}"><b>?</b><p>${SDT.esc(f.title)} stores ${miss === 1 ? 'something' : miss + ' things'} with no entity yet.</p><small>Read what people said about it, above.</small></div>`;
    }).join('');
  }
  /* Draw the trace lines for the focused requirement (desktop only). */
  /* Cards keep their own height: each spans as many small grid rows as it needs, so a short
     card never stretches to match a tall neighbour and the gaps close up like a pinboard. */
  let packObs = null;
  function pack(root) {
    const grid = root.querySelector('.etable'); if (!grid) return;
    const cs = getComputedStyle(grid), row = parseFloat(cs.gridAutoRows) || 6, gap = parseFloat(cs.rowGap) || 10;
    grid.querySelectorAll(':scope > *').forEach(c => { c.style.gridRowEnd = ''; const h = c.getBoundingClientRect().height; c.style.gridRowEnd = `span ${Math.max(1, Math.ceil((h + gap) / (row + gap)))}`; });
    if (window.ResizeObserver) { if (packObs) packObs.disconnect(); let t = null; packObs = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if (document.body.contains(grid)) { packObs.disconnect(); pack(root); } }, 60); }); grid.querySelectorAll(':scope > *').forEach(c => packObs.observe(c)); }
  }
  function drawLines(root, ui) {
    const svg = root.querySelector('.reqlines'), work = root.querySelector('.bpwork');
    if (!svg || !work) return;
    const L = ui.L, S = ui.S, wr = work.getBoundingClientRect();
    svg.setAttribute('width', wr.width); svg.setAttribute('height', wr.height); svg.innerHTML = '';
    const col0 = focusReq ? reqCol(L, S, focusReq) : '';
    root.querySelectorAll('.etable .ecard[data-e]').forEach(c => { const stores = !!focusReq && (L.needs[focusReq] || []).includes(c.dataset.e); c.classList.toggle('dim', !!focusReq && !stores && !storiesOf(L, S, focusReq).has(c.dataset.e)); c.classList.toggle('traced', stores); c.style.setProperty('--tc', col0); });
    /* Lines only where cards sit side by side; in a single column the coloured outline says it. */
    const lefts = new Set([...root.querySelectorAll('.etable .ecard')].map(c => Math.round(c.getBoundingClientRect().left)));
    if (!focusReq || window.innerWidth < 900 || lefts.size < 2) return;
    const note = root.querySelector(`[data-req="${focusReq}"]`); if (!note) return;
    const nr = note.getBoundingClientRect(), col = reqCol(L, S, focusReq), x1 = nr.left + nr.width / 2 - wr.left, y1 = nr.bottom - wr.top;
    const targets = [...root.querySelectorAll('.etable .ecard')].filter(c => (c.dataset.e && (L.needs[focusReq] || []).includes(c.dataset.e)) || c.dataset.ghost === focusReq);
    svg.innerHTML = targets.map(c => { const r = c.getBoundingClientRect(), x2 = r.left + r.width / 2 - wr.left, y2 = r.top - wr.top, my = (y1 + y2) / 2;
      return `<path d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" stroke="${col}" stroke-width="3" fill="none" ${c.dataset.ghost ? 'stroke-dasharray="7 6"' : ''} opacity=".9"/><circle cx="${x2}" cy="${y2}" r="5" fill="${col}"/>`; }).join('');
  }
  const storiesOf = (L, S, fid) => new Set(E.storyCheck(L, S).stories.filter(r => (r.st.fids || []).includes(fid)).flatMap(r => E.storyEnts(r.st)));
  function foundation(ui) {
    const L = ui.L, S = ui.S, fd = E.foundation(L, S), ss = shipStatus(ui), sv = ss.filter(x => x.state === 'verified').length, pf = E.proof(L, S);
    const fname = id => (L.features.find(f => f.id === id) || {}).title || id;
    if (game()) {
      /* Game focus: the foundation is the ship gate (must be true to leave) beside the
         nice-to-haves (fine to settle later), plus what proof has saved. */
      const moves = E.ents(L, S).reduce((t, e) => t + TOOLS.filter(x => toolOn(L, e, x)).length, 0);
      const nice = E.storyCheck(L, S).stories.filter(r => !(S.model.must || {})[r.st.id || r.st.title] && !r.ok).length;
      const homesOk = fd.covered === fd.feats && fd.feats > 0, stopsOk = sv === ss.length;
      return `<div class="gatebar"><div class="gbox gate ${homesOk && stopsOk ? 'ok' : ''}"><b>${SDT.icon('lock', 14)} Ship gate <small>must be true to leave</small></b>
          <span class="${homesOk ? 'ok' : 'no'}">Requirements with a home for all their data: <b>${fd.covered} of ${fd.feats}</b></span>
          <span class="${stopsOk ? 'ok' : 'no'}">Ship stoppers verified: <b>${sv} of ${ss.length}</b>${ss.length ? '' : ' (mark the stories you will not launch without)'}</span></div>
        <div class="gbox nice"><b>Nice to have <small>fine to settle later</small></b>
          <span>Design moves applied: <b>${moves}</b> (drag tools onto entities)</span>
          <span>Relationships: <b>${fd.links}</b> (often found in the high-level design${SDT.gameOnly('; refine later for 0.25 day each')})</span>
          <span>Stories not marked must-ship that cannot happen yet: <b>${nice}</b> (each shows its launch cost)</span></div>
        <div class="gbox proof ${pf.saved ? 'ok' : ''}"><b>Proven</b><span><b>${pf.saved}</b> day${pf.saved === 1 ? '' : 's'} saved on the build</span>${pf.features.filter(x => x.frac > 0).map(x => `<span class="pf ${x.frac >= 1 ? 'full' : 'part'}">${SDT.esc(fname(x.id))} ${Math.round(x.frac * 100)}%</span>`).join('')}</div></div>`;
    }
    const row = (ok, txt, sub) => `<li class="${ok === null ? 'later' : ok ? 'ok' : 'no'}"><span class="sic">${ok === null ? '↻' : SDT.icon(ok ? 'check' : 'x', 14)}</span><div><b>${txt}</b><small>${sub}</small></div></li>`;
    return `<section class="foundation ${fd.laid ? 'laid' : ''}"><h2>Foundation <small>${fd.laid ? 'laid: enough to build on' : 'what has to be settled before building'} · <span class="livetag">live</span> updates as you edit</small></h2>
      <ul class="flist">
        ${row(fd.covered === fd.feats && fd.feats > 0, `Data homes: ${fd.covered} of ${fd.feats} functional requirements have every entity they store`, `These are functional requirements, not entities. Each one stores things (Checkout stores orders, payments, stock), and each of those needs an entity on the table. Tap one to see which. Adding an entity later costs about 1 day while designing.<span class="covs">${coverage(ui)}</span>`)}
        ${game() ? row(null, `Design moves: ${E.ents(L, S).reduce((t, e) => t + TOOLS.filter(x => toolOn(L, e, x)).length, 0)} applied`, 'Drag a tool from the toolbox onto an entity (or use + tool on its card): state, contended, idempotency key, snapshot, history and more. None are required to leave; each changes what the data stories and launch day can do. Changing one after you leave costs about a day.') : row(fd.answered === fd.total, `Design calls: ${fd.answered} of ${fd.total} decided`, 'Processes, repeats, races and history. Changing one later costs about 1 day while designing, and a hotfix after launch.')}
        ${row(null, `Relationships: ${fd.links} so far`, 'Often found while drawing the high-level design. Add or fix them during API or Build' + SDT.gameOnly(' for 0.25 day each') + '.')}
        ${game() ? row(ss.length ? sv === ss.length : null, `${SDT.icon('lock', 13)} Ship stoppers: ${sv} of ${ss.length} verified`, ss.length ? 'The gate: you cannot leave the blueprint until every story you marked must work to ship has passed a run on the model as it is now. Unmarking one is your call.' : 'Mark the data stories you will not launch without. Each one you verify proves part of the model.') : ''}
        ${game() ? row(pf.saved > 0 ? true : null, `Proven: ${pf.saved} day${pf.saved === 1 ? '' : 's'} saved on the build`, `A verified ship stopper proves the tables it walks through, for the requirements it comes from. Proven requirements build faster (up to 10% of their days). A table walked through a join counts fully; a table only read on its own counts half, so a story that joins several tables proves more than one that reads one.${pf.features.length ? `<span class="pfs">${pf.features.map(x => `<span class="pf ${x.frac >= 1 ? 'full' : x.frac > 0 ? 'part' : ''}">${SDT.esc(fname(x.id))} <b>${Math.round(x.frac * 100)}%</b>${x.saved ? ` · −${x.saved}d` : ''}</span>`).join('')}</span>` : ''}`) : ''}
      </ul></section>`;
  }
  /* Came back from a later step to refine the blueprint: say what it costs. */
  function refineBanner(ui) {
    const L = ui.L, S = ui.S, r = S.refine;
    if (!r) return '';
    const d = E.modelDiff(L, JSON.parse(r.snap), S.model.ents), back = SDT.get('phase', ui.phases()[r.from]).title;
    return `<section class="panel refine"><h2>${SDT.icon('refresh', 18)} Refining the blueprint <small>from ${SDT.esc(back)}</small></h2>
      <p>Relationships and ordinary fields: <b>0.25 day</b> per change. Entities, design calls and flags: <b>1 day</b> each, since they ripple into the API.</p>
      ${r.focus ? `<div class="rfix"><b>${SDT.esc((L.features.find(f => f.id === r.focus.fid) || {}).title || '')}:</b> ${SDT.esc(r.focus.why)}.${r.focus.fix ? `<br><b>To fix:</b> ${SDT.esc(r.focus.fix)}` : ''}${(() => { const now = E.modelFix(L, S, r.focus.fid); return now ? '' : '<br><b class="ok">✓ Fixed: the blueprint holds it now.</b>'; })()}</div>` : ''}
      <p class="rcost">So far: ${d.minor} small, ${d.major} big · <b>${d.days} day${d.days === 1 ? '' : 's'}</b></p>
      <button type="button" class="btn primary" data-refinedone="1">Back to ${SDT.esc(back)} ›</button></section>`;
  }

  /* The story run, played out: each story's queries are typed in, checked
     against your model line by line, then stamped. A summary closes it, with
     what each break costs to fix now, later in design, or after launch.
     Skippable: "Faster" speeds it up, "Skip to results" jumps to the summary. */
  function runLab(ui, sc) {
    const L = ui.L, S = ui.S;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || ui.testing;
    const old = document.getElementById('lab'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'lab'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Data stories run');
    el.innerHTML = `<div class="lab-card"><div class="lab-top"><b>Data stories</b><span class="lab-prog"></span><span class="lab-tools"><button type="button" class="btn small ghost" data-lab="fast">Faster</button><button type="button" class="btn small" data-lab="skip">Skip to results</button></span></div><div class="lab-body"></div></div>`;
    document.body.appendChild(el);
    const body = el.querySelector('.lab-body'), prog = el.querySelector('.lab-prog');
    let speed = 1, skipped = false;
    const wait = ms => new Promise(r => setTimeout(r, skipped || reduce ? 0 : ms / speed));
    const summary = () => {
      const bad = sc.stories.filter(r => !r.ok), good = sc.stories.length - bad.length;
      prog.textContent = '';
      el.querySelector('.lab-tools').innerHTML = '';
      body.innerHTML = `<div class="lab-sum ${bad.length ? '' : 'allgood'}"><div class="lab-big"><b>${good}</b> of ${sc.stories.length} hold</div>
        ${bad.length ? `<p>${bad.length} break. Here is what each costs to fix, depending on when:</p><ul class="lab-fix">${bad.map(r => `<li><b>${SDT.esc(r.st.title)}</b><small>${SDT.esc(r.misses[0] || '')}</small>
          <div class="when"><span class="now">Now: free</span><span class="mid">During API or Build: ~${E.storyFixDays(L, S, r.st)} day</span><span class="late">After launch: ${r.st.fail ? SDT.money(r.st.fail.cost) + ' and lost trust' : 'a hotfix'}</span></div></li>`).join('')}</ul>` : '<p>Every story holds. Build away.</p>'}
        <button type="button" class="btn primary" data-lab="close">Back to the blueprint</button></div>`;
      SDT.sound.play(bad.length ? 'error' : 'cheer');
    };
    return new Promise(res => {
      const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 220); document.removeEventListener('keydown', key, true); res(); };
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); skipped = true; if (el.querySelector('[data-lab="close"]')) close(); } };
      document.addEventListener('keydown', key, true);
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-lab]'); if (!b) return;
        if (b.dataset.lab === 'fast') { speed = speed === 1 ? 3 : 1; b.textContent = speed === 1 ? 'Faster' : 'Normal speed'; }
        if (b.dataset.lab === 'skip') skipped = true;
        if (b.dataset.lab === 'close') close();
      });
      (async () => {
        for (let i = 0; i < sc.stories.length && !skipped; i++) {
          const r = sc.stories[i], lines = E.storyLines(L, S, r.st);
          prog.textContent = `Story ${i + 1} of ${sc.stories.length}`;
          body.innerHTML = `<div class="lab-story"><div class="lab-head"><svg viewBox="-24 -44 48 74" width="44" height="58" aria-hidden="true">${SDT.drawCharacter(r.st.who || 'customer', 0, 0, 'idle')}</svg><b>${SDT.esc(r.st.title)}</b></div><ol class="lab-q"></ol><div class="lab-stamp"></div></div>`;
          const ol = body.querySelector('.lab-q');
          for (const ln of lines) {
            if (skipped) break;
            const li = document.createElement('li'); li.innerHTML = `<code></code><span class="res"></span>`; ol.appendChild(li);
            const code = li.querySelector('code');
            for (let k = 0; k <= ln.sql.length && !skipped; k += 3) { code.textContent = ln.sql.slice(0, k); await wait(14); }
            code.textContent = ln.sql;
            li.classList.add('check'); await wait(260);
            li.classList.remove('check'); li.classList.add(ln.miss ? 'no' : 'ok');
            li.querySelector('.res').innerHTML = ln.miss ? `${SDT.icon('x', 12)} ${SDT.esc(ln.miss)}` : `${SDT.icon('check', 12)} ok`;
            SDT.sound.play(ln.miss ? 'error' : 'click');
            await wait(200);
          }
          if (skipped) break;
          const stamp = body.querySelector('.lab-stamp');
          stamp.className = 'lab-stamp ' + (r.ok ? 'ok' : 'no');
          stamp.innerHTML = `<span class="st">${r.ok ? 'HOLDS' : 'BREAKS'}</span><span class="say">${SDT.esc(r.ok ? r.st.win : r.st.lose)}</span>`;
          const face = body.querySelector('.lab-head svg'); if (face) face.innerHTML = SDT.drawCharacter(r.st.who || 'customer', 0, 0, r.ok ? 'happy' : 'sweat');
          SDT.sound.play(r.ok ? 'coin' : 'error');
          await wait(1100);
        }
        summary();
      })();
    });
  }

  /* Paid walk-through extra: fields that are risky to store, found before launch. */
  function audit(ui) {
    const L = ui.L, S = ui.S, traps = L.fieldTraps || {}, hits = [];
    E.ents(L, S).forEach(e => e.fields.forEach(f => { if (traps[f] && !hits.some(h => h.f === f)) hits.push({ f, e: E.entDef(L, e.id).name, t: traps[f] }); }));
    return `<div class="audit ${hits.length ? 'bad' : 'ok'}"><b>Field audit:</b> ${hits.length ? hits.map(h => `<div>${SDT.icon('fire', 13)} <code>${SDT.esc(h.e)}.${SDT.esc(h.f)}</code> ${SDT.esc(h.t.why)}${h.t.penalty ? ` <i>At launch: ${SDT.esc(h.t.penalty.label)}${h.t.penalty.cost ? ', ' + SDT.money(h.t.penalty.cost) : ''}.</i>` : ''}</div>`).join('') : 'no risky fields found.'}</div>`;
  }
  /* One data story row: live mark, stake if red, per-story walk-through, and the
     why and fix once it has been walked through. */
  /* Redraw without the page jumping: keep the tapped element where it was. */
  function keepPlace(root, sel, fn) {
    const el = root.querySelector(sel), y = el ? el.getBoundingClientRect().top : null;
    fn();
    const el2 = root.querySelector(sel);
    if (el2 && y != null) window.scrollBy(0, el2.getBoundingClientRect().top - y);
  }
  function storyRow(ui, r, k, opt) {
    opt = opt || {};
    const L = ui.L, S = ui.S, v = L.validate || {};
    const ran = S.model.lastRun != null, stale = ran && S.model.lastRun !== snap(S), live = SDT.scenes && SDT.scenes.on();
    const mk = ran || live, sid = r.st.id || r.st.title, o = v.one || {};
    const stake = live && !r.ok && (r.st.fail || r.st.breaks) ? `<div class="stake">If it still fails at launch: ${SDT.esc(r.st.fail ? r.st.fail.label + (r.st.fail.cost ? ', ' + SDT.money(r.st.fail.cost) : '') : '')}${r.st.breaks ? `${r.st.fail ? '; ' : ''}${SDT.esc((L.features.find(f => f.id === r.st.breaks) || {}).title || r.st.breaks)} stops working` : ''}</div>` : '';
    if (!live) {
      return `<li class="${mk ? (r.ok ? 'ok' : 'no') : ''}"><span class="sic">${mk ? SDT.icon(r.ok ? 'check' : 'x', 14) : '?'}</span><div><b>${SDT.esc(r.st.title)}</b>${ran && !stale ? `<div class="sline"><svg viewBox="-24 -44 48 74" width="30" height="40" aria-hidden="true">${SDT.drawCharacter(r.st.who || 'customer', 0, 0, r.ok ? 'happy' : 'sweat')}</svg><span class="bub">${SDT.esc(r.ok ? r.st.win : r.st.lose)}</span></div>` : ''}${ran && !stale && !r.ok ? `<div class="why">${SDT.esc(r.misses[0].charAt(0).toUpperCase() + r.misses[0].slice(1))}. <i>${SDT.esc(r.st.fix)}</i></div>` : ''}</div></li>`;
    }
    /* Game focus: run the story and watch it walk through your tables, one query at
       a time, until it gets through or stops at the step that fails. The failing
       query is the clue; the fix stays behind a hint. */
    const tr = (S.model.trace || {})[sid], old = tr && tr.snap !== snap(S), play = tr && justRan.has(sid) && !old, must = !!(S.model.must || {})[sid];
    const from = (r.st.fids || []).filter(f => E.inScope(S, f)).map(f => (L.features.find(x => x.id === f) || {}).title).filter(Boolean);
    let failAt = -1; if (tr) failAt = tr.lines.findIndex(x => x.miss);
    const plan = E.storyLines(L, S, r.st).map(x => x.sql);
    /* Dec 12 (stuck in Define): in the quest the steps say, for free, where the story stops on the model as it is now.
       Running it stays paid: the walk, the reaction and the hint. */
    const live0 = opt.quest ? E.storyLines(L, S, r.st) : null, stop0 = live0 ? live0.findIndex(x => x.miss) : -1;
    const openIt = play || openStories.has(sid) || (opt.open && !closedStories.has(sid));
    const summary = live0 && (!tr || old) ? (stop0 >= 0 ? `stops at step ${stop0 + 1} of ${live0.length}` : `all ${live0.length} steps work`) : tr ? (old ? 'last run is out of date' : failAt >= 0 ? `last run: stopped at step ${failAt + 1} of ${tr.lines.length}` : (tr.lines.length === 1 ? 'last run: it worked' : `last run: all ${tr.lines.length} steps worked`)) : 'not run yet';
    const steps = tr ? `<ol class="trace ${play ? 'play' : ''} ${old ? 'old' : ''}">${tr.lines.map((x, i) => `<li class="${failAt >= 0 && i > failAt ? 'unreached' : x.miss ? 'bad' : 'good'}" style="--i:${i}"><span class="tk">${failAt >= 0 && i > failAt ? '·' : x.miss ? '✗' : '✓'}</span><code>${SDT.esc(x.sql)}</code></li>`).join('')}</ol>
      <div class="sline ${play ? 'late' : ''}" style="--i:${tr.lines.length}"><svg viewBox="-24 -44 48 74" width="30" height="40" aria-hidden="true">${SDT.drawCharacter(r.st.who || 'customer', 0, 0, tr.ok ? 'happy' : 'sweat')}</svg><span class="bub">${SDT.esc(tr.ok ? r.st.win : r.st.lose)}</span></div>
      ${!tr.ok && !old ? `<details class="hint"><summary>Stuck? A hint</summary>${SDT.esc(r.st.fix)}</details>` : ''}${old ? '<div class="fine">You changed the model since this run.</div>' : ''}` : '';
    return `<li class="${r.ok ? 'ok' : 'no'} ${flipped.includes(sid) ? 'flip' : ''}" data-sid="${SDT.esc(sid)}"><span class="sic">${SDT.icon(r.ok ? 'check' : 'x', 14)}</span><div><b>${SDT.esc(r.st.title)}</b>
        ${r.st.custom ? '<div class="sfrom">no functional requirement needs this entity, so the days spent on it earn nothing back</div>' : from.length ? `<div class="sfrom">from ${from.map(t => `<span>${SDT.esc(t)}</span>`).join('')}</div>` : ''}${stake}
        <details class="sdet" data-sdet="${SDT.esc(sid)}" ${openIt ? 'open' : ''}><summary>Steps (${plan.length}) · ${summary}</summary>
          ${live0 && (!tr || old) ? `<ol class="trace">${live0.map((x, i) => `<li class="${stop0 >= 0 && i > stop0 ? 'unreached' : x.miss ? 'bad' : 'good'}"><span class="tk">${stop0 >= 0 && i > stop0 ? '·' : x.miss ? '✗' : '✓'}</span><code>${SDT.esc(x.sql)}</code></li>`).join('')}</ol>${stop0 >= 0 ? `<div class="fine">It stops at the ✗. Run it to watch it happen.</div>` : ''}` : steps || `<ol class="trace plan">${plan.map((q, i) => `<li style="--i:${i}"><span class="tk">${i + 1}</span><code>${SDT.esc(q)}</code></li>`).join('')}</ol><div class="fine">Run it to see which steps work.</div>`}
        </details>
        <div class="srow-act">${opt.quest ? '' : `<label class="must ${must ? 'on' : ''}"><input type="checkbox" data-must="${SDT.esc(sid)}" ${must ? 'checked' : ''}> Must work to ship</label>`}
        ${o.cost ? `<button type="button" class="btn small runone" data-runone="${k}">▶ <span class="lbl">${tr ? 'Run it again' : 'Run this story'}</span><span class="lbs">Run</span> <span class="cost">${SDT.checkCost(L, 1)}</span></button>` : ''}</div></div></li>`;
  }
  /* Which card a story sits on (its first entity), and whether a core entity it
     needs is not on the table yet. */
  function storyHome(L, S, st) {
    const base = n => n.e ? [n.e] : n.any ? null : [];
    let home = null, missing = false;
    st.needs.forEach(n => {
      if (n.no) return;
      if (n.any) { const alts = n.any.map(a => a.map(x => x.e)); if (!home) home = alts[0][0]; if (!alts.some(a => a.every(id => E.ent(L, S, id)))) missing = true; return; }
      if (!home) home = n.e; if (!E.ent(L, S, n.e)) missing = true;
    });
    return { home, missing };
  }
  /* Game focus: the bottom panel is the ship-stopper board: each marked story, its
     state, a run button and a jump to where it lives on the blueprint. */
  function shipBoard(ui) {
    const L = ui.L, S = ui.S, v = L.validate || {}, o = v.one || {}, a = v.audit || {}, ss = shipStatus(ui), sc = E.storyCheck(L, S), okN = sc.stories.filter(r => r.ok).length;
    const lab = { verified: ['check', 'Verified'], breaks: ['x', 'Breaks'], stale: ['refresh', 'Model changed: run again'], unrun: ['lock', 'Not run yet'] };
    const todo = ss.filter(x => x.state !== 'verified');
    return `<section class="panel stories shipboard"><h2>${SDT.icon('lock', 18)} Ship stoppers <small>${ss.length ? `${ss.length - todo.length} of ${ss.length} verified` : 'none marked yet'} · ${okN} of ${sc.stories.length} stories can happen</small></h2>
      <p class="fine">Every entity has at least one data story, from your functional requirements above the line (a requirement below the line, or one nobody raised, brings none, so gaps there show up only at launch). Mark the stories you will not launch without as <b>must work to ship</b>. They become this gate: you leave the blueprint only when each one has passed a run on the model as it is. Each verified one proves the tables it walks through, and proven requirements build faster.</p>
      ${ss.length ? `<ul class="shiplist">${ss.map(x => `<li class="ss-${x.state}"><span class="ss-st">${SDT.icon(lab[x.state][0], 13)} ${lab[x.state][1]}</span><b>${SDT.esc(x.r.st.title)}</b>
        <span class="ss-act"><button type="button" class="btn small runone" data-runone="${x.k}">▶ Run <span class="cost">${SDT.checkCost(L, 1)}</span></button><button type="button" class="lnk" data-goto="${SDT.esc(x.sid)}">Show on the blueprint ›</button></span></li>`).join('')}</ul>` : '<p class="empty">No ship stoppers yet. Tap “Must work to ship” on any story in the blueprint.</p>'}
      ${S.model.audited === snap(S) ? audit(ui) : ''}
      <div class="sbtns">${todo.length ? `<button type="button" class="btn primary" data-runmust="1">▶ Run the ${todo.length} unverified <span class="cost">${SDT.checkCost(L, todo.length)}</span></button>` : ''}
        <button type="button" class="btn" data-audit="1">Audit fields for risky data <span class="cost">+${SDT.money(a.cost || 0)} · ${a.days || 0}d</span></button></div></section>`;
  }
  function stories(ui) {
    if (SDT.scenes && SDT.scenes.on()) return shipBoard(ui);
    const L = ui.L, S = ui.S, v = L.validate || {}, sc = E.storyCheck(L, S);
    const ran = S.model.lastRun != null, stale = ran && S.model.lastRun !== snap(S);
    const live = SDT.scenes && SDT.scenes.on(), okN = sc.stories.filter(r => r.ok).length;
    return `<section class="panel stories"><h2>Data stories <small>${live ? `${okN} of ${sc.stories.length} can happen with this model` : 'moments your model must handle'}</small></h2>
      <p class="fine">${live ? `<span class="livetag">live</span> Every entity on the table gets at least one story: the moments from your functional requirements above the line (tags show which), plus a plain one for any entity they do not cover. Requirements below the line bring no stories, and one nobody raised brings none either, so a gap in the requirements shows up only on launch day. The ✓ and ✗ update as you edit. <b>Run a story</b> (a small cost each time) to watch it walk your tables query by query and stop where it breaks. Mark the ones that <b>must work to ship</b>: that is your bar, not the game's. The rest can stay red; each shows what it costs at launch.` : `Ask the team to walk each story through your model before anything gets built. It costs ${SDT.money(v.cost || 0)} and ${v.days || 0} day per run. Skip it if you are sure, and find out on launch day.`}</p>
      ${stale ? '<p class="stale">You changed the model since the last run. These results may be out of date.</p>' : ''}
      ${ran && !stale && sc.stories.every(r => r.ok) ? `<div class="solid"><svg viewBox="-30 -46 60 76" width="44" height="56" aria-hidden="true">${SDT.drawCharacter('ceo', 0, 0, 'happy')}</svg><div><b>Rock-solid model.</b> Every story holds. The team can build this with their eyes closed.</div></div>` : ''}
      ${live ? '' : `<ul class="slist">${sc.stories.map((r, k) => storyRow(ui, r, k)).join('')}</ul>`}
      ${live ? (() => { const m = sc.stories.filter(r => (S.model.must || {})[r.st.id || r.st.title]), mOk = m.filter(r => r.ok).length, o = v.one || {}, a = v.audit || {};
        return `<div class="mustsum ${m.length && mOk < m.length ? 'bad' : ''}">${m.length ? `Must work to ship: <b>${mOk} of ${m.length}</b> work` : 'No story is marked “must work to ship” yet. Mark the ones you will not launch without.'}</div>
        ${S.model.audited === snap(S) ? audit(ui) : ''}
        <div class="sbtns">${m.length ? `<button type="button" class="btn primary" data-runmust="1">▶ Run the ${m.length} must-ship stor${m.length === 1 ? 'y' : 'ies'} <span class="cost">${SDT.checkCost(L, m.length)}</span></button>` : ''}
        <button type="button" class="btn" data-audit="1">Audit fields for risky data <span class="cost">+${SDT.money(a.cost || 0)} · ${a.days || 0}d</span></button></div>`; })()
      : `${ran && !stale ? audit(ui) : ''}<button type="button" class="btn primary" data-runstories="1">Run the stories <span class="cost">${SDT.checkCost(L, 0, true)}</span></button>`}</section>`;
  }

  /* Game focus: free live marks on the stories (whether, not why). When an edit makes
     a story possible, its customer says so in the room. */
  let prevOk = null, flipped = [], justRan = new Set(), waitOpen = null, openStories = new Set(), closedStories = new Set();
  function storyFlips(ui) {
    if (!(SDT.scenes && SDT.scenes.on())) return;
    const sc = E.storyCheck(ui.L, ui.S), now = sc.stories.filter(r => r.ok).map(r => r.st.id || r.st.title);
    flipped = prevOk ? now.filter(k => !prevOk.includes(k)) : [];
    if (prevOk && flipped.length) {
      const r = sc.stories.find(x => (x.st.id || x.st.title) === flipped[0]);
      setTimeout(() => { ui.say(`${r.st.title.replace(/[.!?]$/, '')}: that can happen now.`, 'happy', r.st.who || 'customer'); SDT.sound.play('pop'); }, 30);
    }
    prevOk = now;
  }
  /* Synthetic actions (drops) go through the same click handler as taps. */
  function act(root, attrs) { const b = document.createElement('button'); b.type = 'button'; b.hidden = true; Object.keys(attrs).forEach(k => { b.dataset[k] = attrs[k]; }); root.appendChild(b); b.click(); b.remove(); }
  /* Desktop: drag a tool onto a card, or drag a card's link handle onto another card. */
  function wireDrag(root) {
    root.querySelectorAll('[data-dragtool]').forEach(el => el.addEventListener('dragstart', ev => {
      ev.dataTransfer.setData('text/plain', 'tool:' + el.dataset.dragtool); ev.dataTransfer.effectAllowed = 'copy'; document.body.classList.add('dragging-tool');
      /* The tool itself rides under the pointer, as a chip in its colour. */
      const t = TOOLS.find(x => x.id === el.dataset.dragtool); dragTool = t;
      const ghost = document.createElement('div'); ghost.className = 'tghost'; ghost.style.setProperty('--c', t.col); ghost.textContent = t.name; document.body.appendChild(ghost);
      try { ev.dataTransfer.setDragImage(ghost, 20, 16); } catch (er) { /* older browsers */ }
      setTimeout(() => ghost.remove(), 0); SDT.sound.play('click');
    }));
    /* PLATES: drag a heard word onto a letter. Pointer events, not HTML5 drag: buttons
       are not draggable in every browser. A drag that moves suppresses the word's tap. */
    root.querySelectorAll('.heard [data-word], .heard [data-miss], .heard [data-unword]').forEach(el => el.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'touch' || ev.button !== 0 || el.closest('.quest')) return;
      const x0 = ev.clientX, y0 = ev.clientY, v = el.dataset.word != null ? ['word', el.dataset.word] : el.dataset.unword != null ? ['replate', el.dataset.unword] : ['miss', el.dataset.miss];
      let ghost = null, over = null;
      const move = e => {
        if (!ghost) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return; ghost = document.createElement('div'); ghost.className = 'wghost'; ghost.textContent = el.textContent; document.body.appendChild(ghost); document.body.classList.add('dragging-word'); SDT.sound.play('click'); }
        e.preventDefault(); ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
        const t = document.elementFromPoint(e.clientX, e.clientY), pl = t && t.closest('[data-plate]');
        if (pl !== over) { if (over) over.classList.remove('dropping'); over = pl; if (over) over.classList.add('dropping'); }
      };
      const up = () => {
        document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
        if (!ghost) return;
        ghost.remove(); document.body.classList.remove('dragging-word'); if (over) over.classList.remove('dropping');
        if (over) { if (v[0] === 'replate') act(root, { replate: v[1] + '|' + over.dataset.plate }); else { plateDrop = over.dataset.plate; act(root, { [v[0]]: v[1] }); } }
        /* The browser's own click follows this pointerup: swallow it so the drag is not also a tap. */
        const swallow = e => { e.stopPropagation(); e.preventDefault(); }; document.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 50);
      };
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    }));
    root.querySelectorAll('[data-draglink]').forEach(el => el.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/plain', 'link:' + el.dataset.draglink); ev.dataTransfer.effectAllowed = 'link'; document.body.classList.add('dragging-link'); }));
    root.addEventListener('dragend', () => { document.body.classList.remove('dragging-tool', 'dragging-link'); dragTool = null; root.querySelectorAll('.dropping').forEach(c => c.classList.remove('dropping')); });
    root.querySelectorAll('.ecard[data-e], [data-mapent]').forEach(card => {
      card.addEventListener('dragover', ev => { ev.preventDefault(); if (!card.classList.contains('dropping')) { card.classList.add('dropping'); card.dataset.droplabel = dragTool ? `Drop ${dragTool.name} on ${(card.querySelector('.ec-h b') || {}).textContent || 'this'}` : 'Relate to this'; } });
      card.addEventListener('dragleave', () => card.classList.remove('dropping'));
      card.addEventListener('drop', ev => {
        ev.preventDefault(); card.classList.remove('dropping'); document.body.classList.remove('dragging-tool', 'dragging-link');
        const v = ev.dataTransfer.getData('text/plain') || '', id = card.dataset.e || card.dataset.mapent;
        if (v.startsWith('tool:')) {
          toolFrom = { left: ev.clientX - 20, top: ev.clientY - 60, width: 40, height: 20 }; act(root, { tool: id + '|' + v.slice(5) });
          /* The landing: the card pulses and the new move pops in. */
          requestAnimationFrame(() => { const c = root.querySelector(`.ecard[data-e="${CSS.escape(id)}"]`), chip = c && c.querySelector(`[data-untool="${CSS.escape(id + '|' + v.slice(5))}"]`); if (c) c.classList.add('gotool'); if (chip) chip.classList.add('landing'); });
        }
        else if (v.startsWith('link:') && v.slice(5) !== id) act(root, { pair: v.slice(5) + '|' + id + '|ab' });
      });
    });
  }

  /* ---------- The blueprint map: requirements → entities → data stories, with real lines.
     Pan by dragging the ground, zoom with the buttons, Ctrl + scroll or a pinch. Tapping a
     requirement traces it; tapping an entity opens its card beside the map. ---------- */
  /* Tap to edit (phones) or Full screen (any screen): the blueprint map fills the screen with its tools, a bar on top and what people said in a drawer. */
  let bpEdit = false, bpWords = false;
  /* Phones, Game focus: the quest view. One goal per functional requirement above the line ("Give X a home"),
     the customer's words with tappable nouns, the blueprint filling the screen, details in sheets, one main button.
     "Overview" leaves it for the full page (stories, checks, help); automated runs keep the page unless config.quest is 'force'. */
  let qStuck = false;
  let quest = null, qFid = null, qWin = null, qDraw = false, qSeen = null, qLanded = new Set(); const qPrev = {};
  const questOn = () => game() && quest !== false && (!navigator.webdriver || SDT.config.quest === 'force');
  /* A goal has two halves (Dec 3): find the requirement's core entities, then define them so its data
     stories can happen on launch day. Done means both. */
  SDT.guide.now.model = ui => { const g = goals(ui).find(x => !x.done); if (!g) return 'Every requirement has its core entities, and every story works. Go Next.'; return g.found ? `Define the entities for “${g.f.title}”: tap a glowing entity and fix what its stories need.` : `Find the core entities in “${g.f.title}”: tap them in what people said.`; };
  function goals(ui) { const L = ui.L, S = ui.S, sc = E.storyCheck(L, S); return E.buildable(L, S).map(fid => { const need = L.needs[fid] || [], have = need.filter(n => E.ent(L, S, n)).length, found = have >= need.length;
    const st = sc.stories.filter(r => !r.st.generated && (r.st.fids || []).includes(fid)), okN = st.filter(r => r.ok).length;
    return { fid, f: L.features.find(x => x.id === fid), need: need.length, have, found, st, okN, done: found && okN === st.length }; }); }
  function questHtml(ui) {
    const L = ui.L, S = ui.S, gs = goals(ui), ents = E.ents(L, S);
    if (!gs.length) return '';
    if (!qFid || !gs.find(g => g.fid === qFid)) qFid = (gs.find(g => !g.done) || gs[gs.length - 1]).fid;
    const k = gs.findIndex(g => g.fid === qFid), g = gs[k], all = gs.every(x => x.done), col = reqCol(L, S, g.fid), pct = g.need ? Math.round(100 * g.have / g.need) : 100;
    const nextOpen = gs.find((x, j) => j !== k && !x.done);
    const who = ((L.heard || []).find(h => h.fid === g.fid) || {}).who;
    return `<div class="bpwork bpmap bpfull quest" role="dialog" aria-modal="true" aria-label="Core entities: find and define them for each requirement">
      <div class="bped-bar"><b>Core entities</b><span class="q-days">${ents.length} entit${ents.length === 1 ? 'y' : 'ies'}</span><button type="button" class="btn small ghost" data-undo="1" ${history.length ? '' : 'disabled'} aria-label="Undo">${SDT.icon('refresh', 13)}</button>${SDT.guide.btn(ui, 'btn small guidebtn-q')}<button type="button" class="q-help" data-act="help" aria-label="Help: tap anything to learn">?</button>${SDT.isPrep && SDT.isPrep() ? '' : '<button type="button" class="btn small q-stuckbtn" data-qstuck="1" aria-label="Stuck? Get a review, or have it solved">🙋<span class="mlabel"> Stuck?</span></button>'}<button type="button" class="btn small ghost" data-qover="1">Overview</button></div>
      <div class="q-goal" style="--c:${col}"><button type="button" class="q-arrow" data-qgo="-1" aria-label="Previous goal" ${k ? '' : 'disabled'}>‹</button><div class="q-gt"><small>GOAL ${k + 1} OF ${gs.length}${g.done ? ' · ✓ DONE' : ''}</small><b>${g.found && g.st.length ? 'Define' : 'Find'} the core entities ${g.found && g.st.length ? 'for' : 'in'} “${SDT.esc(g.f.title)}”</b><span class="q-steps"><span class="${g.found ? 'done' : 'now'}">${g.found ? '✓ ' : ''}① Find them ${g.have}/${g.need}</span>${g.st.length ? `<span class="${g.done ? 'done' : g.found ? 'now' : ''}">${g.done ? '✓ ' : ''}② Define them ${g.okN}/${g.st.length}</span>` : ''}</span></div><span class="q-count ${g.done ? 'ok' : ''}">${g.found ? g.okN : g.have} / ${g.found ? g.st.length : g.need}</span><button type="button" class="q-arrow" data-qgo="1" aria-label="Next goal" ${k < gs.length - 1 ? '' : 'disabled'}>›</button></div>
      ${mapHtml(ui)}
      ${qStuck ? `<div class="q-stuck" role="dialog" aria-modal="true" aria-label="Stuck?"><div class="q-stuckbox"><button type="button" class="gd-x" data-qstuck="0" aria-label="Close">${SDT.icon('x', 16)}</button>${modelHelp(ui)}</div></div>` : ''}
      ${qWin ? (() => { const wg = gs.find(x => x.fid === qWin); return wg ? `<div class="q-win" role="status" style="--c:${reqCol(L, S, wg.fid)}"><div class="q-tick">✓</div><b>“${SDT.esc(wg.f.title)}” is ready for launch day</b><p>${wg.st.length ? 'Every story works.' : 'Its core entities are in place.'}</p><button type="button" class="btn primary" data-qwin="1">${gs.every(x => x.done) ? 'All goals done' : 'Next goal'}</button></div>` : ''; })() : ''}
      <div class="q-foot">${S.phase > 0 ? `<button type="button" class="btn ghost q-backstep" data-act="back" title="Going back costs rework: 1 day for one step, more for further">‹ Back <span class="cost">+1d</span></button>` : ''}${all ? `<span class="q-hint">Every requirement has its core entities, defined for its stories.</span><button type="button" class="btn primary" data-act="next">${SDT.esc((() => { const p = ui.current(); return (p && (typeof p.nextLabel === 'function' ? p.nextLabel(ui) : p.nextLabel)) || 'Next'; })())} ›</button>`
        : g.done ? `<span class="q-hint">Done. ${nextOpen ? 'Next: ' + SDT.esc(nextOpen.f.title) : ''}</span><button type="button" class="btn primary" data-qnext="1">Next goal</button>`
        : `<span class="q-hint">${g.have && !g.found ? `${g.have} of ${g.need} found. ` : ''}${g.found ? (mapOpen && E.ent(ui.L, ui.S, mapOpen) ? `Change ${SDT.esc(nm(ui.L, mapOpen))} until its data story can happen` : 'Tap a glowing entity to open it') : 'Tap what the system stores or sends'}</span>`}</div>
    </div>`;
  }
  const narrow = () => matchMedia('(max-width: 700px)').matches;
  let bpView = (() => { try { return localStorage.getItem('sdt.bpView') || (navigator.webdriver ? 'cards' : 'map'); } catch (e) { return 'map'; } })();
  const cam = { x: 20, y: 20, k: 1, fit: false };
  let mapOpen = null, mapStory = null;
  function relEdges(L, S) {
    const ents = E.ents(L, S), out = [];
    ents.forEach(c => {
      if (E.entDef(L, c.id).decoy) return;
      const line = !!E.entDef(L, c.id).line;
      c.links.filter(l => E.ent(L, S, l)).forEach(l => out.push({ a: c.id, b: l, la: line ? 'many' : (c.one || []).includes(l) ? '1' : 'many', lb: '1', line }));
    });
    return out;
  }
  /* What the requirements steps decided, carried onto the blueprint (Dec 3): each requirement wears its
     non-functional targets, and an entity wears the data targets (consistency, durability) of the
     requirements that store it, so the link from a decision to the data is on the page. */
  const nfrsOf = (L, S, fid) => SDT.carry.nfrs(L, S, fid);
  const DATAQ = ['consist', 'durab'];
  const nfrChip = (x, cls = '') => `<span class="bpm-nfr ${cls}" data-cell="${SDT.esc(x.cell)}" title="${SDT.esc(x.q.name)}: ${SDT.esc(x.target)}">${SDT.icon(x.q.icon || 'check', 12)} ${SDT.esc(x.q.name)} <b>${SDT.esc(x.target)}</b></span>`;
  const entNfrs = (L, S, eid) => SDT.carry.entNfrs(L, S, eid);
  function mapHtml(ui) {
    const L = ui.L, S = ui.S, fids = E.buildable(L, S), ents = E.ents(L, S), sc = E.storyCheck(L, S), ss = shipStatus(ui);  /* every entity you added shows, so you can see and remove it */
    /* Entities in the order the requirements first store them, so lines cross as little as they can. */
    const rank = e => { const i = fids.findIndex(f => (L.needs[f] || []).includes(e.id)); return i < 0 ? 99 : i; };
    const order = ents.slice().sort((a, b) => rank(a) - rank(b));
    const must = S.model.must || {};
    const stories = sc.stories.map((r, k) => ({ r, k, sid: r.st.id || r.st.title })).filter(x => !x.r.st.generated || x.r.ok === false);
    const reqN = fid => { const f = L.features.find(x => x.id === fid), need = L.needs[fid] || [], have = need.filter(n => E.ent(L, S, n)).length, stops = ss.filter(x => (x.r.st.fids || []).includes(fid)), sv = stops.filter(x => x.state === 'verified').length;
      return `<button type="button" class="bpm-n bpm-req ${focusReq === fid ? 'on' : ''}" data-req="${fid}" data-mid="r:${fid}" style="--c:${reqCol(L, S, fid)}"><b>${SDT.esc(f.title)}</b><i>Users should be able to ${SDT.esc(f.fr || f.title.toLowerCase())}</i><span class="rstat"><span class="${have === need.length ? 'ok' : 'no'}">Stores ${have}/${need.length}</span><span>🔒 ${sv}/${stops.length}</span></span>${(() => { const ns = nfrsOf(L, S, fid); return ns.length ? `<span class="bpm-nfrs">${ns.map(x => nfrChip(x)).join('')}</span>` : ''; })()}</button>`; };
    const entN = e => { if (mapOpen === e.id) return `<div class="bpm-pop bpm-inl" data-mid="e:${e.id}" data-inl="${e.id}"><button type="button" class="bpm-x" data-mapclose="1" aria-label="Collapse ${SDT.esc(E.entName(L, S, e.id))}" title="Collapse">${SDT.icon('shrink', 14)} Done</button>${card(ui, e)}</div>`;
      const d = E.entDef(L, e.id), kind = E.kindOf(L, S, e), fs = (e.fields || []).filter(f => f !== 'id'), pl = e.plate;
      const editMe = qg && qg.found && !qg.done && (L.needs[qg.fid] || []).includes(e.id);
      return `<button type="button" class="bpm-n bpm-ent ${mapOpen === e.id ? 'on' : ''} ${qLanded.has(e.id) ? 'landed' : ''} ${editMe ? 'edit-me' : ''}" ${editMe ? `aria-label="${SDT.esc(E.entName(L, S, e.id))}: tap to edit"` : ''} data-mapent="${e.id}" data-mid="e:${e.id}"><span class="bpm-eh">${pl ? `<span class="ec-pl pl-${pl}">${pl}</span>` : ''}<b>${SDT.esc(E.entName(L, S, e.id))}</b><span class="kind" title="${SDT.esc(kind)}">${SDT.esc(String(kind).replace(/ \(.*\)/, ''))}</span></span>${questOn() ? (() => { const fk = (e.links || []).filter(l => E.ent(L, S, l)).map(l => E.fk(l)), all = fk.concat(fs.map(f => SDT.snake(f)));
        return `<span class="bpm-hi"><span class="b">{</span>${all.length ? all.slice(0, 7).map(f => `<span class="f">${SDT.esc(f)}</span>`).join('') + (all.length > 7 ? `<span class="f more">+${all.length - 7} more</span>` : '') : '<span class="f none">no fields yet</span>'}<span class="b">}</span></span>`; })()
        : `<code>${SDT.esc(E.table(L, S, e.id))}</code><span class="bpm-fs">${fs.slice(0, 6).map(f => `<span>${SDT.esc(SDT.snake(f))}</span>`).join('')}${fs.length > 6 ? `<span class="more">+${fs.length - 6}</span>` : ''}</span>`}${d.line ? '<small class="bpm-li">line item</small>' : ''}${editMe ? '<span class="bpm-edit">✎ Tap to edit</span>' : ''}${(() => { const ns = entNfrs(L, S, e.id); return ns.length ? `<span class="bpm-nfrs ent">${ns.map(x => `<span class="bpm-nfr d" data-ecell="${SDT.esc(e.id + '|' + x.q.id)}" title="${SDT.esc(x.q.name)} ${SDT.esc(x.target)}, from ${SDT.esc(x.from.map(f => (L.features.find(y => y.id === f) || {}).title || f).join(', '))}">${SDT.icon(x.q.icon || 'check', 12)} <b>${SDT.esc(x.target)}</b> <i>from ${SDT.esc((L.features.find(y => y.id === x.from[0]) || {}).title || x.from[0])}${x.from.length > 1 ? ' +' + (x.from.length - 1) : ''}</i></span>`).join('')}</span>` : ''; })()}</button>`; };
    const qg = qDraw ? goals(ui).find(x => x.fid === qFid) : null;
    const defHtml = qg && qg.found && !qg.done ? defN(qg) : '';
    /* The second half of a goal: why defining the entities matters, and the requirement's stories, live. */
    function defN(g) { const ids = (L.needs[g.fid] || []).filter(n => E.ent(L, S, n)), names = ids.map(id => SDT.esc(E.entName(L, S, id))).join(' and ');
      return `<div class="bpm-n bpm-pick bpm-def" data-mid="g:${g.fid}" style="--c:${reqCol(L, S, g.fid)}" role="note" aria-label="${SDT.esc(g.f.title)}: its stories">
        <div class="pk-h"><span class="pk-q" aria-hidden="true">②</span><b><small>Now define ${names}</small>Will “${SDT.esc(g.f.title)}” work?</b></div>
        <p class="pk-why">Entities need the right fields, keys and links. Miss one and the requirement breaks.</p>
        <ul class="pk-stories">${g.st.map(r => `<li class="${r.ok ? 'ok' : 'no'}"><span class="pk-sx">${r.ok ? '✓ Works' : '✗ Breaks'}</span><b>${SDT.esc(r.st.title)}</b>${r.ok ? '' : `<i>${SDT.esc(r.st.lose || '')}</i>`}</li>`).join('')}</ul>
        <p class="pk-do"><span class="pk-tap up" aria-hidden="true">👆</span><span>Tap ${names} above to edit ${ids.length === 1 ? 'it' : 'them'}.</span></p>
        <button type="button" class="lnk pk-from" data-carry="1">↺ From your requirements</button></div>`; }
    const ghostN = fids.filter(fid => (L.needs[fid] || []).some(n => !E.ent(L, S, n))).map(fid => { const f = L.features.find(x => x.id === fid), miss = (L.needs[fid] || []).filter(n => !E.ent(L, S, n)).length;
      if (qDraw && fid === qFid) return pickN(fid, f, miss);
      return qDraw ? `<button type="button" class="bpm-n bpm-ghost" data-qgoto="${fid}" data-mid="g:${fid}" style="--c:${reqCol(L, S, fid)}" aria-label="Go to the goal: ${SDT.esc(f.title)}"><b>?</b> ${SDT.esc(f.title)}: ${miss === 1 ? 'a core entity' : miss + ' core entities'} to find</button>`
        : `<div class="bpm-n bpm-ghost" data-mid="g:${fid}" style="--c:${reqCol(L, S, fid)}"><b>?</b> ${SDT.esc(f.title)} stores ${miss === 1 ? 'something' : miss + ' things'} with no entity yet</div>`; }).join('');
    /* The quest's open slot: the requirement's empty home holds what people said, and the words are tapped right here. */
    function pickN(fid, f, miss) { const need = (L.needs[fid] || []).length, got = need - miss;
      return `<div class="bpm-n bpm-pick" data-mid="g:${fid}" style="--c:${reqCol(L, S, fid)}" role="group" aria-label="${SDT.esc(f.title)}: find its core entities">
        <div class="pk-h"><span class="pk-q" aria-hidden="true">?</span><b><small>The requirement</small>Users should be able to ${SDT.esc(f.fr || String(f.title).toLowerCase())}.</b></div>
        <details class="pk-what" ${E.ents(L, S).length ? '' : 'open'}><summary>What's a core entity?</summary><p>A thing your system stores or sends. Each one becomes a database table and an API resource.</p><p class="pk-ex"><b>Example</b> (not this problem): a ride app's core entities are Rider, Driver and Trip.</p></details>
        <p class="pk-do"><span class="pk-tap" aria-hidden="true">👆</span><span><b>Tap only what this requirement can't work without.</b> <span class="cost">+${L.entityDays}d</span> each<small class="pk-focus">Most words below are distractions. Every extra entity costs days and clutters the design.</small></span></p>
        ${(() => { const ns = nfrsOf(L, S, fid).filter(x => DATAQ.includes(x.q.id)); return ns.length ? `<p class="pk-nfr">You decided ${ns.map(x => nfrChip(x)).join(' ')} What it stores carries that.</p>` : ''; })()}
        ${heard(ui, { fid, bare: true })}
        <div class="pk-ft">${need > 1 ? `<span class="pk-n">${got} of ${need} found</span>` : ''}<label class="htoggle"><input type="checkbox" data-shownouns="1" ${showNouns ? 'checked' : ''}> Underline the nouns for me</label><button type="button" class="lnk pk-from" data-carry="1">↺ From your requirements</button></div></div>`; }
    const stN = x => { const st = ss.find(y => y.sid === x.sid), lock = !!must[x.sid];
      return `<button type="button" class="bpm-n bpm-story ${x.r.ok ? 'ok' : 'no'} ${mapStory === x.sid ? 'on' : ''}" data-mapstory="${SDT.esc(x.sid)}" data-mid="s:${x.k}"><span class="st">${x.r.ok ? '✓ can happen' : '✗ cannot yet'}${lock ? ` · 🔒 ${st && st.state === 'verified' ? 'verified' : 'ship stopper'}` : ''}</span><b>${SDT.esc(x.r.st.title)}</b></button>`; };
    return `<div class="bpm ${qDraw ? 'qspot' : ''}" data-bpm="1">
      <div class="bpm-world" style="transform:translate(${cam.x}px,${cam.y}px) scale(${cam.k})">
        <svg class="bpm-lines" aria-hidden="true"></svg>
        <div class="bpm-col c0"><div class="bpm-ch">Functional requirements</div>${fids.map(reqN).join('') || '<p class="fine">None above the line.</p>'}</div>
        <div class="bpm-col c1"><div class="bpm-ch">Core entities</div>${order.map(entN).join('')}${ghostN}${defHtml}${order.length || qDraw ? '' : '<p class="bpm-empty">Tap the nouns people said, above. Each one lands here.</p>'}</div>
        <div class="bpm-col c2"><div class="bpm-ch">Data stories</div>${stories.map(stN).join('') || '<p class="fine">Stories appear as entities do.</p>'}</div>
      </div>
      <div class="bpm-ctl"><button type="button" data-mapzoom="in" aria-label="Zoom in">+</button><button type="button" data-mapzoom="out" aria-label="Zoom out">−</button><button type="button" data-mapzoom="fit" aria-label="Fit: show the whole blueprint" title="Fit: show the whole blueprint">${SDT.icon('fit', 16)}</button>${bpEdit ? `<button type="button" data-bpedit="0" aria-label="Leave full screen" title="Leave full screen">${SDT.icon('shrink', 16)}</button>` : narrow() ? '' : `<button type="button" data-bpedit="1" aria-label="Full screen" title="Full screen">${SDT.icon('expand', 16)}</button>`}</div>
      ${E.buildable(L, S).length ? `<button type="button" class="bpm-from" data-carry="1">↺ From your requirements</button>` : ''}
      <div class="bpm-key"><span><i class="k1"></i>stores</span><span><i class="k2"></i>story walks it</span><span><i class="k3"></i>relationship</span></div>
    </div>`;
  }
  function mapPaint(root, ui) {
    const m = root.querySelector('[data-bpm]'); if (!m) return;
    const L = ui.L, S = ui.S, w = m.querySelector('.bpm-world'), svg = m.querySelector('.bpm-lines');
    const box = id => { const n = w.querySelector(`[data-mid="${CSS.escape(id)}"]`); if (!n) return null; let x = 0, y = 0, el = n; while (el && el !== w) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return { x, y, w: n.offsetWidth, h: n.offsetHeight }; };
    const W = w.scrollWidth, H = w.scrollHeight; svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const sc = E.storyCheck(L, S), fids = E.buildable(L, S), parts = [], lit = new Set();
    const curve = (a, b, cls, col, dash) => `<path class="${cls}" d="M${a[0]},${a[1]} C${(a[0] + b[0]) / 2},${a[1]} ${(a[0] + b[0]) / 2},${b[1]} ${b[0]},${b[1]}" ${col ? `stroke="${col}"` : ''} ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
    const focusStory = mapStory ? sc.stories.find(r => (r.st.id || r.st.title) === mapStory) : null, storyEnts = focusStory ? new Set(E.storyEnts(focusStory.st)) : null;
    fids.forEach(fid => {
      const r = box('r:' + fid); if (!r) return; const col = reqCol(L, S, fid), on = focusReq === fid, dim = (focusReq && !on) || mapStory;
      (L.needs[fid] || []).forEach(n => { const b = box(E.ent(L, S, n) ? 'e:' + n : 'g:' + fid); if (!b) return; if (on) lit.add(n);
        parts.push(curve([r.x + r.w, r.y + r.h / 2], [b.x, b.y + Math.min(b.h / 2, 26)], `ln st ${on ? 'on' : ''} ${dim ? 'dim' : ''} ${qDraw && fid === qFid && !E.ent(L, S, n) ? 'topick' : ''}`, col, E.ent(L, S, n) ? '' : '7 6')); });
    });
    sc.stories.forEach((r, k) => { const s = box('s:' + k); if (!s) return; const sid = r.st.id || r.st.title, on = mapStory === sid, rel = focusReq && (r.st.fids || []).includes(focusReq);
      E.storyEnts(r.st).forEach(n => { const b = box('e:' + n); if (!b) return; parts.push(curve([b.x + b.w, b.y + Math.min(b.h / 2, 26)], [s.x, s.y + s.h / 2], `ln sw ${r.ok ? 'ok' : 'no'} ${on || rel ? 'on' : ''} ${(mapStory && !on) || (focusReq && !rel) ? 'dim' : ''}`, '', '5 5')); });
    });
    /* Relationships: bows out to the right of the entity column, one ⇄ many at the ends. */
    relEdges(L, S).forEach((e, i) => { const a = box('e:' + e.a), b = box('e:' + e.b); if (!a || !b) return;
      const ax = a.x + a.w, ay = a.y + a.h - 14, bx = b.x + b.w, by = b.y + 14, bow = 34 + (i % 4) * 16, mid = (ay + by) / 2, hot = (focusReq && (lit.has(e.a) || lit.has(e.b))) || (storyEnts && storyEnts.has(e.a) && storyEnts.has(e.b));
      parts.push(`<path class="ln rel ${hot ? 'on' : ''} ${(focusReq || mapStory) && !hot ? 'dim' : ''}" d="M${ax},${ay} C${ax + bow},${ay} ${bx + bow},${by} ${bx},${by}"/><text class="rl" x="${ax + 6}" y="${ay - 4}">${e.la === 'many' ? '∞' : '1'}</text><text class="rl" x="${bx + 6}" y="${by - 4}">${e.lb === 'many' ? '∞' : '1'}</text><text class="rl mid" x="${Math.max(ax, bx) + bow * .75}" y="${mid + 4}">${e.line ? 'via line' : ''}</text>`); });
    svg.innerHTML = parts.join('');
    w.querySelectorAll('[data-mid^="e:"]').forEach(n => { const id = n.dataset.mid.slice(2); n.classList.toggle('dim', !!(focusReq && !lit.has(id) && !storiesOf(L, S, focusReq).has(id)) || !!(storyEnts && !storyEnts.has(id))); n.classList.toggle('traced', !!(focusReq && lit.has(id))); n.style.setProperty('--tc', focusReq ? reqCol(L, S, focusReq) : ''); });
    w.querySelectorAll('[data-mid^="r:"]').forEach(n => n.classList.toggle('on', n.dataset.req === focusReq));
  }
  /* Bounds: the blueprint never leaves the frame. Smaller than the frame, it stays fully inside;
     bigger, its edges can come in no further than a small margin. */
  function camClamp(m, w) {
    const pad = 40, fw = m.clientWidth, fh = m.clientHeight, W = w.scrollWidth * cam.k, H = w.scrollHeight * cam.k;
    const lim = (v, size, frame) => size <= frame ? Math.min(Math.max(v, 0), frame - size) : Math.min(Math.max(v, frame - size - pad), pad);
    cam.x = lim(cam.x, W, fw); cam.y = lim(cam.y, H, fh);
  }
  function camApply(m) { const w = m.querySelector('.bpm-world'); if (w) camClamp(m, w); if (w) w.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`; }
  function camFit(m) { const w = m.querySelector('.bpm-world'); if (!w) return; const fw = m.clientWidth, fh = m.clientHeight, W = w.scrollWidth, H = w.scrollHeight; cam.k = Math.max(carrying ? Math.min(.55, (fh - 30) / H, (fw - 20) / W) : .55, Math.min(1, (fw - 30) / W, carrying ? (fh - 30) / H : 9)); cam.x = Math.max(10, (fw - W * cam.k) / 2); cam.y = 12; cam.fit = true; camApply(m); }
  function camZoom(m, f, cx, cy) { const r = m.getBoundingClientRect(); cx = cx == null ? r.width / 2 : cx - r.left; cy = cy == null ? r.height / 2 : cy - r.top; const k = Math.max(.45, Math.min(2.2, cam.k * f)); cam.x = cx - (cx - cam.x) * k / cam.k; cam.y = cy - (cy - cam.y) * k / cam.k; cam.k = k; camApply(m); }
  /* An entity opens in place (Dec 11): the card grows where the entity sits, the camera glides to it at full size,
     and the card scrolls inside itself when it is taller than the frame. */
  let inlFramed = null;
  function camInl(m) {
    const n = m.querySelector('.bpm-inl'), w = m.querySelector('.bpm-world');
    if (!n || !w) { inlFramed = null; if (w) w.style.gridTemplateColumns = ''; return; }
    const fw = m.clientWidth, fh = m.clientHeight;
    /* Wide enough for the design moves in three columns; the stories column moves over to make room. */
    const nw = Math.min(fw > 900 ? 560 : 390, fw - 72); n.style.width = nw + 'px'; w.style.gridTemplateColumns = `250px ${Math.max(260, nw)}px 250px`;
    if (inlFramed !== n.dataset.inl) {
      inlFramed = n.dataset.inl; cam.k = 1;
      let x = 0, y = 0, el = n; while (el && el !== w) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { w.style.transition = 'transform .45s cubic-bezier(.4,0,.2,1)'; setTimeout(() => { w.style.transition = ''; }, 500); }
      cam.x = Math.max(12, (fw - 52 - nw) / 2) - x; cam.y = 12 - y; camApply(m);
    }
    n.style.maxHeight = Math.max(200, (fh - 24) / cam.k) + 'px';
  }
  /* The quest frames its open slot: whole at a readable size, near the top, the requirement's line coming in from the left. */
  function camPick(m) {
    const n = m.querySelector('.bpm-pick'), w = m.querySelector('.bpm-world'); if (!n || !w) return;
    let x = 0, y = 0, el = n; while (el && el !== w) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
    const fw = m.clientWidth, fh = m.clientHeight, nw = n.offsetWidth;
    const shows = cam.k >= .85 && cam.x + x * cam.k >= 0 && cam.x + (x + nw) * cam.k <= fw && cam.y + (y + Math.min(n.offsetHeight, fh * .7)) * cam.k <= fh;
    if (shows) return;
    cam.k = Math.min(1, (fw - 20) / nw); cam.x = (fw - nw * cam.k) / 2 - x * cam.k; cam.y = 14 - y * cam.k + (y > 0 ? 0 : 0); camApply(m);
  }
  /* The hand-off (Dec 3): the first time the blueprint shows, what Requirements decided appears on its own,
     functional cards and non-functional targets, then each flies to its place on the blueprint. */
  let carrying = false;
  /* The seamless hand-off from Non-functional (carry.js spec 'invest>model') shows the whole blueprint while
     the requirements land, then glides to the goal. */
  SDT.modelFit = on => {
    const m = document.querySelector('#stage [data-bpm]');
    if (on) { carrying = true; cam.fit = false; return; }
    carrying = false; cam.fit = false; if (!m) return;
    const w = m.querySelector('.bpm-world'); if (w && !matchMedia('(prefers-reduced-motion: reduce)').matches) { w.style.transition = 'transform .8s cubic-bezier(.4,0,.2,1)'; setTimeout(() => { w.style.transition = ''; }, 850); }
    camFit(m); camPick(m);
  };
  function runCarry(root, ui) {
    const L = ui.L, S = ui.S, m = root.querySelector('[data-bpm]'), fids = E.buildable(L, S); if (!m || !fids.length || carrying) return;
    const ft = f => L.features.find(x => x.id === f) || {};
    SDT.carry({ title: 'From your requirements', sub: 'What you decided comes with you. Watch where it lands on the blueprint.', go: 'Put them on the blueprint',
      before: () => { carrying = true; cam.fit = true; camFit(m); mapPaint(root, ui); },
      groups: [
        { label: 'Functional · above the line', items: fids.map(f => ({ style: `--c:${reqCol(L, S, f)}`, html: `<div class="cr-card"><b>${SDT.esc(ft(f).title)}</b><i>Users should be able to ${SDT.esc(ft(f).fr || String(ft(f).title).toLowerCase())}</i></div>`, to: () => m.querySelector(`[data-mid="${CSS.escape('r:' + f)}"]`) })) },
        { label: 'Non-functional', chips: true, none: 'No non-functional targets set.', items: fids.flatMap(f => nfrsOf(L, S, f)).map(x => ({ style: `--c:${reqCol(L, S, x.fid)}`, html: `<span class="cr-chip">${SDT.icon(x.q.icon || 'check', 13)} ${SDT.esc(x.q.name)} <b>${SDT.esc(x.target)}</b><small>${SDT.esc(ft(x.fid).title || '')}</small></span>`, to: () => m.querySelector(`.bpm-req .bpm-nfr[data-cell="${CSS.escape(x.cell)}"]`) })) }],
      after: () => { carrying = false; cam.fit = false; draw(root, ui); } });
  }
  function wireMap(root, ui) {
    const m = root.querySelector('[data-bpm]'); if (!m) return;
    if (!cam.fit) { camFit(m); if (!carrying) camPick(m); } else camApply(m);
    camInl(m);
    mapPaint(root, ui);
    const pts = new Map(); let start = null, moved = false, pinch = null;
    m.addEventListener('pointerdown', ev => {
      if (ev.target.closest('.bpm-pop, .bpm-ctl, .bp-cover') || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pts.size === 1) { start = { x: ev.clientX, y: ev.clientY, cx: cam.x, cy: cam.y }; moved = false; }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: cam.k }; }
    });
    m.addEventListener('pointermove', ev => {
      if (!pts.has(ev.pointerId)) return; pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); camZoom(m, (pinch.k * d / pinch.d) / cam.k, (a.x + b.x) / 2, (a.y + b.y) / 2); moved = true; return; }
      if (!start) return; const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) { moved = true; try { m.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ } m.classList.add('panning'); }
      cam.x = start.cx + dx; cam.y = start.cy + dy; camApply(m);
    });
    const end = ev => { pts.delete(ev.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { start = null; m.classList.remove('panning'); if (moved) { const sw = e => { e.stopPropagation(); e.preventDefault(); }; m.addEventListener('click', sw, { capture: true, once: true }); setTimeout(() => m.removeEventListener('click', sw, { capture: true }), 60); } } };
    m.addEventListener('pointerup', end); m.addEventListener('pointercancel', end);
    m.addEventListener('wheel', ev => { if (!(ev.ctrlKey || ev.metaKey)) return; ev.preventDefault(); camZoom(m, ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX, ev.clientY); }, { passive: false });
    m.addEventListener('dblclick', ev => { if (ev.target.closest('.bpm-n, .bpm-pop, .bpm-ctl')) return; camZoom(m, 1.4, ev.clientX, ev.clientY); });
  }
  /* Stuck? A senior engineer's review (nudges, never the answer), or a contractor's reference model. */
  function modelReviewNotes(ui) {
    const L = ui.L, S = ui.S, out = [], sc = E.storyCheck(L, S), must = S.model.must || {}, ft = id => (L.features.find(f => f.id === id) || {}).title || id;
    E.buildable(L, S).forEach(fid => { const miss = (L.needs[fid] || []).filter(n => !E.ent(L, S, n)).length; if (miss) out.push([0, `${ft(fid)} has ${miss === 1 ? 'a core entity' : miss + ' core entities'} to find. Reread what people said about it and look for the thing nobody has made an entity yet.`]); });
    sc.stories.filter(r => !r.ok && !r.st.generated).sort((a, b) => (must[b.st.id || b.st.title] ? 1 : 0) - (must[a.st.id || a.st.title] ? 1 : 0)).forEach(r => {
      const m = r.misses[0] || '', vague = /^there is no /.test(m);
      out.push([1, `“${r.st.title}” cannot happen yet. ${vague ? 'Its walk needs something that is not on the table.' : `Where it stops: ${m}.`} ${/belong/.test(m) ? 'Relationships decide which side keeps the key.' : /contended/.test(m) ? 'Think about many people racing for the same row.' : /edited|earlier versions/.test(m) ? 'Think about whether you keep one row or a row per try.' : ''}`.trim()]);
    });
    E.ents(L, S).forEach(e => { const d = E.entDef(L, e.id); if (d.decoy) out.push([2, `${d.name.replace(/ \(.*\)/, '')} is on the table but nothing above the line stores it. It costs days and earns nothing back.`]); e.fields.forEach(f => { const t = (L.fieldTraps || {})[f]; if (t) out.push([2, `${E.entDef(L, e.id).name.replace(/ \(.*\)/, '')} keeps ${SDT.snake(f)}. ${t.why || 'That field causes trouble later.'}`]); }); });
    return out.sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 5);
  }
  function modelHelp(ui) {
    const L = ui.L, S = ui.S, H = E.modelHelp(L), notes = S.model.reviewNotes;
    if (SDT.isPrep && SDT.isPrep()) return '';
    return `<section class="panel aw-help"><h2>${SDT.icon('search', 18)} Stuck? <small>help costs money and days</small></h2>
      <div class="aw-helpbtns"><button type="button" class="btn" data-mreview="1">Ask a senior engineer to review it <span class="cost">${SDT.money(H.review.cost)} · +${H.review.days}d</span></button>
      <button type="button" class="btn ghost" data-moutsource="1" ${E.modelOutsourced(S) ? 'disabled' : ''}>${E.modelOutsourced(S) ? 'Outsourced' : 'Outsource the core entities'} <span class="cost">${SDT.money(H.outsource.cost)} · +${H.outsource.days}d · max ★★</span></button></div>
      ${notes ? `<div class="aw-notes"><b>Review notes</b> <span class="fine">(as of when you asked)</span><ol>${notes.length ? notes.map(x => `<li>${SDT.esc(x)}</li>`).join('') : '<li>Nothing to flag. It looks solid.</li>'}</ol></div>` : ''}
      <p class="fine">A review points at problems and how they are usually solved; it never changes your blueprint. Outsourcing replaces your entities with a working model built by someone else for every requirement above the line: it costs more, and someone else’s design tops out at two stars.</p></section>`;
  }
  function draw(root, ui) {
    storyFlips(ui);
    const L = ui.L, S = ui.S, ents = E.ents(L, S);
    if (!game()) return listMode(root, ui);
    const qOn = questOn();
    /* A goal finished since the last draw: celebrate it once. */
    if (qOn) goals(ui).forEach(g => { if (g.done && qPrev[g.fid] === false && g.fid === qFid) { qWin = g.fid; SDT.sound.play('cheer'); } qPrev[g.fid] = g.done; });
    const bpViewSaved = bpView; if (qOn) bpView = 'cards';
    { const now = ents.map(e => e.id); qLanded = new Set(qSeen ? now.filter(x => !qSeen.includes(x)) : []); qSeen = now; }
    if (qOn) { const gs = goals(ui); if (gs.length && (!qFid || !gs.find(g => g.fid === qFid))) qFid = (gs.find(g => !g.done) || gs[gs.length - 1]).fid; if (!focusReq) focusReq = qFid; }
    root.innerHTML = `
      ${game() ? '' : `<section class="panel"><h2>Feature coverage <small>a feature works only if its data has somewhere to live</small></h2><div class="covs">${coverage(ui)}</div></section>`}
      ${refineBanner(ui)}
      ${qOn ? '' : `${quest === false && game() && (!navigator.webdriver || SDT.config.quest === 'force') ? `<button type="button" class="btn primary q-back" data-qback="1">${SDT.icon('wrench', 14)} Back to the goals</button>` : ''}${nouns(ui)}`}
      <section class="panel blueprint">${game() ? `<div class="hiflow"><span>Hello Interview:</span><i>Requirements ›</i><b>Core entities</b><i>› API › High-level design › Deep dives</i></div>` : ''}<h2>${game() ? 'Core entities blueprint' : 'The blueprint table'} <small>${ents.length} entit${ents.length === 1 ? 'y' : 'ies'} · ${game() ? 'each tied to the functional requirements it serves · tap a requirement to trace it' : 'what the API can serve and the build must store'}</small>
        <button type="button" class="btn small ghost undo" data-undo="1" ${history.length ? '' : 'disabled'} title="Ctrl+Z">${SDT.icon('refresh', 13)} Undo</button></h2>
        ${foundation(ui)}
        <details class="plates"><summary>${SDT.icon('search', 14)} How to model well</summary>
          <ul class="tips"><li><b>Only what a requirement needs.</b> Every entity costs time; an unused one is pure cost.</li>
          <li><b>Relate</b> entities on their cards with <b>+ relate</b>. Belongs to one: that side gets a key (SKU gets product_id). Many with many: a line item goes in between (Order × SKU = OrderItem).</li>
          <li><b>A status field</b> makes an entity a process with rules for each step.</li>
          <li><b>Contended</b>: many requests race for the same row (a stock count on a drop).</li>
          <li><b>Never edited</b>: money records are added, never changed (receipt lines, payment attempts).</li>
          <li><b>Weigh convenience against cost:</b> some fields save work now and cost more later. Each design call says what it changes.</li>
          <li><b>Names</b> follow Hello Interview: tables lowercase and plural (<code>order_items</code>), keys <code>id</code> and <code>user_id</code>. The API's JSON bodies use camelCase (<code>skuId</code>), a common web convention.</li>
          <li class="fine">In a real interview you list the core entities and add fields as the API needs them. The game goes deeper so you learn why.</li></ul></details>
        <div class="bpview" role="tablist"><button type="button" class="${bpView === 'map' ? 'on' : ''}" data-bpview="map">🗺 Map</button><button type="button" class="${bpView === 'cards' ? 'on' : ''}" data-bpview="cards">▦ Cards</button><small class="fine">${bpView === 'map' ? 'Drag to pan · + − or pinch to zoom · tap a requirement to trace it, an entity to open it' : 'Every entity as a card'}</small></div>
        ${game() && bpView === 'cards' ? reqNotes(ui) : ''}
        ${bpView === 'map' ? `<div class="bpwork bpmap ${bpEdit ? 'bpfull' : ''}" ${bpEdit ? 'role="dialog" aria-modal="true" aria-label="Core entities blueprint, full screen"' : ''}>${bpEdit ? `<div class="bped-bar"><b>Core entities</b><small>${ents.length} entit${ents.length === 1 ? 'y' : 'ies'}</small><button type="button" class="btn small ghost ${bpWords ? 'on' : ''}" data-bpwords="1" aria-expanded="${bpWords}">${SDT.icon('chat', 14)} What people said</button><button type="button" class="btn small primary" data-bpedit="0">Done</button></div>` : ''}${toolbox()}${mapHtml(ui)}${!bpEdit && narrow() ? `<button type="button" class="bp-cover editcover" data-bpedit="1" aria-label="Edit the blueprint full screen"><span>${SDT.icon('wrench', 14)} Tap to edit</span></button>` : ''}${bpEdit && bpWords ? `<div class="bped-words">${nouns(ui)}</div>` : ''}</div>` : ''}
        <div class="bpwork" ${bpView === 'map' ? 'hidden' : ''}>${toolbox()}<div class="etable">${ents.map(e => card(ui, e)).join('')}${game() ? ghosts(ui) : ''}${ents.length ? '' : '<div class="empty">Tap nouns above to start the model.</div>'}</div><svg class="reqlines" aria-hidden="true"></svg></div>
        ${waiting(ui)}
      </section>
      ${stories(ui)}
      ${game() ? modelHelp(ui) : ''}${qOn ? (() => { qDraw = true; try { return questHtml(ui); } finally { qDraw = false; } })() : ''}`;
    if (qOn) [...root.children].forEach(c => { if (!c.classList.contains('quest')) { c.inert = true; c.setAttribute('aria-hidden', 'true'); } });
    if (qOn) { const st = document.getElementById('strip'), wide = !narrow(); if (wide && window.scrollY) window.scrollTo(0, 0); const q = root.querySelector('.quest'); if (q) q.style.top = wide && st ? Math.round(st.getBoundingClientRect().bottom) + 'px' : ''; }
    bpView = bpViewSaved;
    document.body.classList.toggle('bp-edit', (bpEdit && bpView === 'map') || qOn);
    if (!root._bpEsc) { root._bpEsc = true; document.addEventListener('keydown', e => { if (e.key === 'Escape' && qStuck && root.isConnected && !document.querySelector('.modal-back')) { e.stopPropagation(); qStuck = false; draw(root, ui); return; } if (e.key === 'Escape' && bpEdit && root.isConnected && !document.querySelector('.modal-back')) { if (mapOpen) return; e.preventDefault(); bpEdit = false; bpWords = false; cam.fit = false; draw(root, ui); } }, true); }
    const w = root.querySelector('.waiting'); if (w) w.addEventListener('toggle', () => { waitOpen = w.open; });
    wireDrag(root);
    requestAnimationFrame(() => { pack(root); drawLines(root, ui); wireMap(root, ui); if (!ui.S.model.carried && SDT.carry.due(ui.S, 'model') && root.querySelector('[data-bpm]') && E.buildable(ui.L, ui.S).length) { SDT.carry.mark(ui.S, 'model'); setTimeout(() => runCarry(root, ui), 250); } const on = root.querySelector('.bpwork:not([hidden]) .tbox.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' }); });
    root.querySelectorAll('details[data-stories]').forEach(d => d.addEventListener('toggle', () => { storiesOpen[d.dataset.stories] = d.open; pack(root); drawLines(root, ui); }));
    if (!root._lines) { root._lines = true; window.addEventListener('resize', () => { if (document.body.dataset.phase === 'model') drawLines(root, ui); }); }
    root.querySelectorAll('[data-sdet]').forEach(d => d.addEventListener('toggle', () => { if (d.open) { openStories.add(d.dataset.sdet); closedStories.delete(d.dataset.sdet); } else { openStories.delete(d.dataset.sdet); closedStories.add(d.dataset.sdet); } }));
  }

  /* Joy: a feature whose data now has a home pops and its pitcher cheers. */
  function celebrate(root, ui) {
    const L = ui.L, S = ui.S;
    const now = new Set(E.buildable(L, S).filter(id => (L.needs[id] || []).every(n => E.ent(L, S, n))));
    if (prevCov) {
      const fresh = [...now].filter(id => !prevCov.has(id));
      fresh.forEach((id, i) => {
        const el = root.querySelector(`[data-cov="${id}"]`); if (el) el.classList.add('pop');
        if (i === 0) { const f = L.features.find(x => x.id === id); setTimeout(() => SDT.sound.play('coin'), 120); ui.say(`${f.title}: its data has a home now.`, 'happy'); }
      });
    }
    prevCov = now; snapFk = null;
  }
  function undo(root, ui) {
    if (!history.length) return;
    ui.S.model.ents = JSON.parse(history.pop());
    SDT.sound.play('click'); draw(root, ui); celebrate(root, ui); ui.refresh(); ui.save();
  }

  SDT.define('phase', 'model', {
    title: 'Core entities', short: 'Entities', hi: 'Core entities',
    render(root, ui) {
      if (SDT.ui.mode() === 'quick' && !ui.phases().includes('invest')) {   // Game Quick: the senior designer sets them; Interview prep states its own
        const S = ui.S, key = JSON.stringify(E.buildable(ui.L, S));
        if (S.invest.autoFor !== key) {
          const ap = E.autoPromises(ui.L, S);
          S.invest.cells = ap.cells; S.invest.paid = Object.assign({}, ap.cells); S.invest.autoFor = key; S.invest.auto = ap.picked.map(p => p.cell); ui.save(); ui.hud();
          const L = ui.L, line = ap.picked.map(p => { const [fid, qid] = p.cell.split('|'), q = L.qualities.find(x => x.id === qid), f = L.features.find(x => x.id === fid); return `${f.title} · ${q.name} ${q.tiers[p.tier - 1]}`; });
          if (line.length) setTimeout(() => { ui.banner('Non-functional requirements, set by your senior designer', line.join(' · '), 'good'); ui.say(`Senior designer here. I've set our top 3 non-functional requirements for what we're building: ${line.join('; ')}. You make it work.`, 'happy', 'eng2'); }, 900);
        }
      }
      open = null; itemHelp = false; relOpen = null; relTo = null; history = []; lastRoot = root; prevCov = null; con = { a: null, b: null, ab: null, ba: null };
      /* Came from a broken requirement: open its failing story and bring it into view. */
      const fz = ui.S.refine && ui.S.refine.focus;
      if (fz && fz.story) openStories.add(fz.story);
      draw(root, ui); celebrate(root, ui);
      if (fz) setTimeout(() => { const el = fz.story ? root.querySelector(`li[data-sid="${CSS.escape(fz.story)}"]`) : root.querySelector('.panel.refine'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('rfocus'); } }, 250);
      root.onclick = e => {
        const S = ui.S, L = ui.L, g = sel => e.target.closest(sel);
        const hit = g('button') || g('[data-miss]'), hr = hit ? hit.getBoundingClientRect() : null;
        let forcedAdd = null, itemIdx = null;
        if (g('[data-undo]')) return undo(root, ui);
        if (g('[data-cov]')) {
          /* Tap a requirement (phones cannot hover): say which entities it stores. */
          const id = g('[data-cov]').dataset.cov, f = ui.L.features.find(x => x.id === id), need = ui.L.needs[id] || [];
          ui.toast(`${f.title} stores: ${need.map(n => E.entDef(ui.L, n).name + (E.ent(ui.L, ui.S, n) ? ' ✓' : '')).join(', ')}`); SDT.sound.play('click'); return;
        }
        if (g('[data-flip]') || g('[data-unrel]')) {
          const flip = !!g('[data-flip]'), parts = (flip ? g('[data-flip]').dataset.flip : g('[data-unrel]').dataset.unrel).split('|'), [a, b] = parts, side = flip ? parts[2] : null, mode = flip ? parts[3] : parts[2], k = relKind(L, S, a, b, mode); if (!k) return;
          remember(S);
          const A = S.model.ents.find(x => x.id === a), B = S.model.ents.find(x => x.id === b);
          const clear = () => { if (k.line) { S.model.ents = S.model.ents.filter(x => x.id !== k.line); return; } [A, B].forEach(x => { x.links = x.links.filter(l => l !== a && l !== b); x.one = (x.one || []).filter(l => l !== a && l !== b); }); };
          let na = k.a, nb = k.b; if (flip) { if (side === 'a') na = na === 'many' ? '1' : 'many'; else nb = nb === 'many' ? '1' : 'many'; }
          clear(); relOpen = null;
          if (!flip) SDT.sound.play('crumple');
          else if (na === 'many' && nb === 'many') { keepPlace(root, `[data-e="${a}"]`, () => {}); act(root, { pair: `${a}|${b}|line` }); return; }
          else if (na === 'many') { if (!A.links.includes(b)) A.links.push(b); }
          else if (nb === 'many') { if (!B.links.includes(a)) B.links.push(a); }
          else { if (!A.links.includes(b)) A.links.push(b); A.one = (A.one || []).concat([b]); }
          if (flip) { SDT.sound.play('pop'); ui.say(na === 'many' && nb === '1' ? `Each ${nm(L, a)} belongs to one ${nm(L, b)}: ${nm(L, a)} gets ${SDT.snake(E.fk(b))}.` : nb === 'many' && na === '1' ? `Each ${nm(L, b)} belongs to one ${nm(L, a)}: ${nm(L, b)} gets ${SDT.snake(E.fk(a))}.` : `One of each: ${nm(L, a)} keeps ${SDT.snake(E.fk(b))}.`); }
          ui.save(); ui.refresh(hr); keepPlace(root, `[data-e="${a}"]`, () => draw(root, ui)); return;
        }
        if (g('[data-mreview]')) {
          S.model.reviews = E.modelReviews(S) + 1; S.model.reviewNotes = modelReviewNotes(ui);
          SDT.sound.play('pop'); ui.save(); keepPlace(root, '.aw-help', () => draw(root, ui)); ui.refresh(hr);
          ui.say(S.model.reviewNotes.length ? `${S.model.reviewNotes.length} thing${S.model.reviewNotes.length === 1 ? '' : 's'} to look at. Start with the first.` : 'Honestly? This blueprint looks solid.', S.model.reviewNotes.length ? 'idle' : 'happy', 'eng1');
          return;
        }
        if (g('[data-moutsource]')) {
          const H = E.modelHelp(L), n = E.ents(L, S).length;
          ui.modal(`<h3>Outsource the core entities?</h3><p>A contractor models every requirement above the line, replacing your ${n} entit${n === 1 ? 'y' : 'ies'}.</p><p><b>${SDT.money(H.outsource.cost)}</b> and <b>${H.outsource.days} day${H.outsource.days === 1 ? '' : 's'}</b>. Someone else’s design: this level tops out at <b>two stars</b>.</p>`, [{ label: 'Keep designing it myself', value: false, primary: true }, { label: 'Outsource it', value: true }]).then(ok => {
            if (!ok) return;
            remember(S);
            S.model.ents = E.refModel(L, S); S.model.outsourced = true; qStuck = false; mapOpen = null; focusReq = null;
            SDT.sound.play('coin'); ui.save(); draw(root, ui); ui.refresh(hr);
            ui.say('The contractor delivered. It works. It is not yours.', 'idle', 'eng1');
          });
          return;
        }
        if (g('[data-qgo]')) { const gs = goals(ui), k = gs.findIndex(x => x.fid === qFid), n = gs[Math.max(0, Math.min(gs.length - 1, k + +g('[data-qgo]').dataset.qgo))]; qFid = n.fid; qWin = null; pickWord = null; focusReq = qFid; cam.fit = false; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-qnext]') || g('[data-qwin]')) { const gs = goals(ui), k = gs.findIndex(x => x.fid === qFid), n = gs.slice(k + 1).concat(gs.slice(0, k)).find(x => !x.done); qWin = null; if (n) { qFid = n.fid; focusReq = qFid; cam.fit = false; } SDT.sound.play('whoosh'); draw(root, ui); return; }
        if (g('[data-qstuck]')) { qStuck = g('[data-qstuck]').dataset.qstuck === '1'; SDT.sound.play('click'); draw(root, ui); const f = root.querySelector(qStuck ? '.q-stuck [data-mreview]' : '[data-qstuck="1"]'); if (f) f.focus({ preventScroll: true }); return; }
        if (g('[data-carry]')) { runCarry(root, ui); return; }
        if (g('[data-qgoto]')) { qFid = g('[data-qgoto]').dataset.qgoto; qWin = null; pickWord = null; focusReq = qFid; cam.fit = false; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-qover]')) { quest = false; qWin = null; SDT.sound.play('click'); draw(root, ui); window.scrollTo(0, 0); return; }
        if (g('[data-qback]')) { quest = null; cam.fit = false; SDT.sound.play('whoosh'); draw(root, ui); return; }
        if (g('[data-bpedit]')) { bpEdit = g('[data-bpedit]').dataset.bpedit === '1'; bpWords = false; cam.fit = false; SDT.sound.play(bpEdit ? 'whoosh' : 'click'); draw(root, ui); if (bpEdit) { const d = root.querySelector('.bpfull [data-bpedit="0"]'); if (d) d.focus({ preventScroll: true }); } else { const c = root.querySelector('.bpmap'); if (c) c.scrollIntoView({ block: 'nearest' }); } return; }
        if (g('[data-bpwords]')) { bpWords = !bpWords; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-bpview]')) { bpView = g('[data-bpview]').dataset.bpview; try { localStorage.setItem('sdt.bpView', bpView); } catch (e) { /* ok */ } cam.fit = false; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-mapzoom]')) { const m = root.querySelector('[data-bpm]'), z = g('[data-mapzoom]').dataset.mapzoom; if (m) { if (z === 'fit') camFit(m); else camZoom(m, z === 'in' ? 1.25 : 0.8); } return; }
        if (g('[data-mapclose]')) { mapOpen = null; draw(root, ui); return; }
        if (g('[data-armtool]')) { const id = g('[data-armtool]').dataset.armtool; toolArmed = toolArmed === id ? null : id; SDT.sound.play('click'); if (toolArmed) ui.say(`${TOOLS.find(t => t.id === id).name}: now tap the entity that gets it.`, 'idle', 'eng1'); draw(root, ui); return; }
        if (toolArmed && (g('[data-mapent]') || (g('.ecard[data-e]') && !g('button, input, select, summary, label')))) {
          const id = (g('[data-mapent]') || g('.ecard[data-e]')).dataset.mapent || g('.ecard[data-e]').dataset.e, tid = toolArmed; toolArmed = null; const tb = root.querySelector('.bpwork:not([hidden]) .tbox.on'); toolFrom = tb ? tb.getBoundingClientRect() : null;
          act(root, { tool: id + '|' + tid });
          return;
        }
        if (g('[data-mapent]') && !g('.bpm-pop')) { const id = g('[data-mapent]').dataset.mapent; mapOpen = mapOpen === id ? null : id; mapStory = null; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-mapstory]')) { const id = g('[data-mapstory]').dataset.mapstory; mapStory = mapStory === id ? null : id; focusReq = null; SDT.sound.play('click'); mapPaint(root, ui); root.querySelectorAll('[data-mapstory]').forEach(n => n.classList.toggle('on', n.dataset.mapstory === mapStory)); return; }
        if (g('[data-req]')) { mapStory = null; const id = g('[data-req]').dataset.req; focusReq = focusReq === id ? null : id; SDT.sound.play('click'); root.querySelectorAll('[data-req]').forEach(n => n.classList.toggle('on', n.dataset.req === focusReq)); root.querySelectorAll('.ecard.ghost').forEach(gc => gc.classList.toggle('dim', !!focusReq && gc.dataset.ghost !== focusReq)); drawLines(root, ui); mapPaint(root, ui); if (focusReq) { const f = ui.L.features.find(x => x.id === id); ui.say(`${f.title}: users should be able to ${f.fr || f.title.toLowerCase()}. Here is what it stores.`, 'idle', 'eng1'); } return; }
        if (g('[data-toolpick]')) {
          const id = g('[data-toolpick]').dataset.toolpick; SDT.sound.play('click');
          /* Phones: the moves open as a sheet over the screen, so the list is never off below the fold. */
          if (phoneTools()) { toolSheet(root, ui, id); return; }
          toolPick = toolPick === id ? null : id; keepPlace(root, `[data-e="${id}"]`, () => draw(root, ui)); return;
        }
        if (g('[data-tool]') || g('[data-untool]')) {
          const add = !!g('[data-tool]'), [id, tid] = (add ? g('[data-tool]').dataset.tool : g('[data-untool]').dataset.untool).split('|');
          const t = TOOLS.find(x => x.id === tid), en = S.model.ents.find(x => x.id === id); if (!t || !en) return;
          const c = toolCall(L, id, t);
          remember(S); toolPick = null;
          const before = { fields: en.fields.slice(), flags: Object.assign({}, en.flags), name: E.entName(L, S, id) }, from = toolFrom || (hr && hr.width ? hr : null); toolFrom = null;
          applyTool(L, id, en, t, tid, add);
          if (add) { const gains = toolGains(L, before, { fields: en.fields, flags: en.flags, name: E.entName(L, S, id) }); requestAnimationFrame(() => requestAnimationFrame(() => landTool(root, id, t, from, gains))); }
          lastTool = add ? { e: id, name: t.name, col: t.col, note: toolNote(L, en, t) } : null;
          SDT.sound.play(add ? 'pop' : 'click'); ui.save(); ui.refresh(hr);
          keepPlace(root, `[data-e="${id}"]`, () => draw(root, ui)); return;
        }
        if (g('[data-must]')) { const id = g('[data-must]').dataset.must; S.model.must = Object.assign({}, S.model.must, { [id]: g('[data-must]').checked }); if (!S.model.must[id]) delete S.model.must[id]; SDT.sound.play('click'); ui.save(); keepPlace(root, `[data-sid="${id}"]`, () => draw(root, ui)); return; }
        if (g('[data-goto]')) {
          const sid = g('[data-goto]').dataset.goto, row = root.querySelector(`.etable [data-sid="${CSS.escape(sid)}"], .waiting [data-sid="${CSS.escape(sid)}"]`);
          if (row) { const w = row.closest('.waiting'); if (w) { w.open = true; waitOpen = true; } row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.remove('ping'); void row.offsetWidth; row.classList.add('ping'); }
          return;
        }
        if (g('[data-audit]')) { S.model.audits = (S.model.audits || 0) + 1; S.model.audited = snap(S); SDT.sound.play('click'); draw(root, ui); ui.refresh(hr); ui.save(); const a = root.querySelector('.audit'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
        if (g('[data-runmust]')) {
          const sc = E.storyCheck(L, S), m = shipStatus(ui).filter(x => x.state !== 'verified').map(x => x.r);
          S.model.oneRuns = (S.model.oneRuns || 0) + m.length;
          S.model.failRuns = (S.model.failRuns || 0) + m.filter(r => !r.ok).length;
          m.forEach(r => { const sid = r.st.id || r.st.title; S.model.trace = Object.assign({}, S.model.trace, { [sid]: { snap: snap(S), ok: r.ok, lines: E.storyLines(L, S, r.st).map(x => ({ sql: x.sql, miss: !!x.miss })) } }); justRan.add(sid); openStories.add(sid); if (r.ok) S.model.verified = Object.assign({}, S.model.verified, { [sid]: snap(S) }); });
          draw(root, ui); ui.refresh(hr); ui.save();
          const bad = m.filter(r => !r.ok).length, quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
          setTimeout(() => { justRan.clear(); ui.say(bad ? `${bad} of the ${m.length} must-ship stories still break.` : `All ${m.length} must-ship stories work.`, bad ? 'sweat' : 'happy', 'eng1'); if (!bad) { SDT.sound.play('cheer'); ui.confetti(40); } }, quick ? 0 : 2600);
          return;
        }
        if (g('[data-runone]')) {
          const sc = E.storyCheck(L, S), r = sc.stories[+g('[data-runone]').dataset.runone], sid = r.st.id || r.st.title;
          S.model.oneRuns = (S.model.oneRuns || 0) + 1; if (!r.ok) S.model.failRuns = (S.model.failRuns || 0) + 1;
          S.model.trace = Object.assign({}, S.model.trace, { [sid]: { snap: snap(S), ok: r.ok, lines: E.storyLines(L, S, r.st).map(x => ({ sql: x.sql, miss: !!x.miss })) } });
          justRan.add(sid); openStories.add(sid); SDT.sound.play('click');
          if (r.ok) S.model.verified = Object.assign({}, S.model.verified, { [sid]: snap(S) }); if (g('[data-runone]').closest('.waiting')) waitOpen = true;
          keepPlace(root, `[data-sid="${sid}"]`, () => draw(root, ui)); ui.refresh(hr); ui.save();
          const n = S.model.trace[sid].lines.length, fail = S.model.trace[sid].lines.findIndex(x => x.miss), steps = fail >= 0 ? fail + 1 : n;
          const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
          for (let i = 0; i < steps; i++) setTimeout(() => SDT.sound.play(fail === i ? 'error' : 'click'), quick ? 0 : 450 * i + 200);
          setTimeout(() => { justRan.delete(sid); ui.say((r.ok ? r.st.win : r.st.lose).replace(/^[A-Z][a-z]+: /, ''), r.ok ? 'happy' : 'sweat', r.st.who || 'customer'); if (r.ok) { SDT.sound.play('cheer'); } }, quick ? 0 : 450 * steps + 300);
          return;
        }
        if (g('[data-runstories]')) {
          S.model.runs = (S.model.runs || 0) + 1; S.model.lastRun = snap(S);
          S.model.trace = Object.assign({}, S.model.trace, Object.fromEntries(E.storyCheck(L, S).stories.map(r => [r.st.id || r.st.title, { snap: snap(S), ok: r.ok, lines: E.storyLines(L, S, r.st).map(x => ({ sql: x.sql, miss: !!x.miss })) }])));
          const sc = E.storyCheck(L, S), bad = sc.stories.filter(r => !r.ok).length;
          S.model.failItems = (S.model.failItems || 0) + bad;
          draw(root, ui); ui.refresh(hr); ui.save();
          ui.say('The team walks each story through your model...');
          runLab(ui, sc).then(() => {
            const st = root.querySelector('.stories'); if (st) st.scrollIntoView({ behavior: 'smooth', block: 'start' });
            if (!bad) ui.confetti(50);
            ui.say(bad ? `${bad} of ${sc.stories.length} stories break. Cheapest to fix now, while it is still a drawing.` : 'Rock solid. Every story holds.', bad ? 'sweat' : 'happy');
          });
          return;
        }
        if (g('[data-plate]')) { const k = g('[data-plate]').dataset.plate; plateArmed = plateArmed === k ? null : k; SDT.sound.play('click'); keepPlace(root, '.heard', () => draw(root, ui)); return; }
        if (g('[data-shownouns]')) { showNouns = g('[data-shownouns]').checked; draw(root, ui); return; }
        if (g('[data-pickclose]')) { pickWord = null; plateDrop = null; draw(root, ui); return; }
        { const w = g('[data-word]') || g('[data-miss]'), hl = w && w.closest('.hline'); if (hl) wordAt = [...root.querySelectorAll('.heard .hline')].indexOf(hl); }
        if (g('[data-miss]')) {
          /* Any word can become your own entity. The system obliges; whether it earns
             anything back is for the stories and launch day to say. */
          const w = g('[data-miss]').dataset.miss, id = ownId(w); pickWord = null;
          if (!id) { missWord = w; SDT.sound.play('click'); keepPlace(root, '.heard', () => draw(root, ui)); return; }
          missWord = null; forcedAdd = id;
          setTimeout(() => ui.say(SDT.pick([`${E.entDef(L, id).name}? Sure, it's on the board. Nothing we heard needs it yet.`, `Okay, a ${E.entDef(L, id).name} table. Not sure who reads it, but it's yours.`]), 'idle', 'eng1'), 30);
        }
        let forcedRm = null;
        if (g('[data-unword]') && plateArmed) { act(root, { replate: g('[data-unword]').dataset.unword + '|' + plateArmed }); return; }
        if (g('[data-replate]')) {
          /* Sort (or re-sort) an entity already on the table: the old letter's moves come off, the new letter's go on. */
          const [id, k] = g('[data-replate]').dataset.replate.split('|'), en = S.model.ents.find(x => x.id === id), pl = PLATES.find(p => p.k === k);
          if (!en || !pl || E.entDef(L, id).decoy) return;
          if (en.plate === k) { ui.say(`${nm(L, id)} is already sorted as ${pl.name}.`); return; }
          remember(S);
          const old = PLATES.find(p => p.k === en.plate);
          if (old) old.tools.filter(t => !pl.tools.includes(t)).forEach(tid => { const t = TOOLS.find(x => x.id === tid); if (t) applyTool(L, id, en, t, tid, false); });
          pl.tools.forEach(tid => { const t = TOOLS.find(x => x.id === tid); if (t) applyTool(L, id, en, t, tid, true); });
          en.plate = k; if (pl.link) { relOpen = id; relTo = null; }
          SDT.sound.play('pop'); ui.say(`${nm(L, id)} as ${pl.name.replace(/s$/, '')}${pl.tools.length ? `: ${pl.tools.map(x => TOOLS.find(t => t.id === x).name).join(' and ')} added` : pl.link ? ': pick the two it joins' : ''}${old && old.tools.some(t => !pl.tools.includes(t)) ? `, ${old.tools.filter(t => !pl.tools.includes(t)).map(x => TOOLS.find(t => t.id === x).name).join(' and ')} removed` : ''}.`, 'happy', 'eng1');
          keepPlace(root, '.heard', () => draw(root, ui)); ui.refresh(hr); ui.save(); return;
        }
        if (g('[data-unword]')) { forcedRm = g('[data-unword]').dataset.unword; missWord = null; pickWord = null; }
        if (g('[data-word]')) {
          /* A tapped word: one meaning adds it; two meanings ask which; "item" opens the line-item help. */
          const w = g('[data-word]').dataset.word, ns = L.nouns.filter(n => n.word === w);
          missWord = null;
          if (ns.some(n => n.line)) itemIdx = L.nouns.indexOf(ns.find(n => n.line));
          else {
            const off = ns.filter(n => !E.ent(L, S, n.ent));
            if (!off.length) { const c = root.querySelector(`[data-e="${ns[0].ent}"]`); ui.say(`${E.entDef(L, ns[0].ent).name} is already on the table.`); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.remove('ping'); void c.offsetWidth; c.classList.add('ping'); } return; }
            if (off.length > 1) { pickWord = w; SDT.sound.play('click'); keepPlace(root, '.heard', () => draw(root, ui)); return; }
            forcedAdd = off[0].ent; pickWord = null;
          }
        }
        if (g('[data-add]')) pickWord = null;
        if (g('[data-item]') || itemIdx != null) {
          const n = L.nouns[itemIdx != null ? itemIdx : +g('[data-item]').dataset.item];
          itemHelp = !itemHelp; SDT.sound.play('pop');
          if (itemHelp) {
            const list = n.lists.find(id => E.ent(L, S, id) && !E.ents(L, S).some(e => E.entDef(L, e.id).line && e.links.includes(id)));
            if (list) { relOpen = list; relTo = null; }
            ui.say('Nobody stores an “item” on its own. It is a line in a list. What is the list, and what is in it?');
          }
          draw(root, ui);
          const box = root.querySelector('.itemhelp'); if (box && box.getBoundingClientRect().bottom > innerHeight - 120) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        if (g('[data-refinedone]')) { ui.finishRefine(); return; }
        if (g('[data-rel]')) { const id = g('[data-rel]').dataset.rel; relOpen = relOpen === id ? null : id; relTo = null; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-relto]')) { const [, o] = g('[data-relto]').dataset.relto.split(':'); relTo = relTo === o ? null : o; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-con]')) { const [slot, id] = g('[data-con]').dataset.con.split(':'); con[slot] = con[slot] === id ? null : id; if (slot === 'a') con.b = null; con.ab = con.ba = null; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-card]')) { const [k, v] = g('[data-card]').dataset.card.split(':'); con[k] = v; SDT.sound.play('click'); draw(root, ui); return; }
        if (g('[data-open]')) { open = open === g('[data-open]').dataset.open ? null : g('[data-open]').dataset.open; SDT.sound.play('click'); draw(root, ui); return; }
        const ents = E.ents(L, S);
        let changed = false;
        if (g('[data-add]') || forcedAdd) {
          const id = forcedAdd || g('[data-add]').dataset.add; remember(S);
          const ne = newEnt(L, id); ents.push(ne); open = game() || E.entDef(L, id).decoy ? null : id; changed = true;
          const pl = PLATES.find(p => p.k === (plateDrop || plateArmed)); plateDrop = null;
          if (pl && game() && !E.entDef(L, id).decoy) {
            pl.tools.forEach(tid => { const t = TOOLS.find(x => x.id === tid); if (t) applyTool(L, id, ne, t, tid, true); });
            ne.plate = pl.k; if (pl.link) { relOpen = id; relTo = null; }
            setTimeout(() => ui.say(`${nm(L, id)} as ${pl.name.replace(/s$/, '').replace(/sse$/, 'ss')}${pl.tools.length ? `: ${pl.tools.map(x => TOOLS.find(t => t.id === x).name).join(' and ')} added` : pl.link ? ': pick the two it joins' : pl.k === 'T' ? '. If many people race for the same one, Contended is in the toolbox' : ''}.`, 'happy', 'eng1'), 40);
          }
          SDT.sound.play('pop');
          if (E.entDef(L, id).decoy) ui.say(SDT.pick(['Hmm. Is that really data?', 'Interesting choice...']));
        } else if (g('[data-doconnect]')) {
          const o = outcome(ui); if (!o) return; remember(S);
          const get = id => { let e = ents.find(x => x.id === id); if (!e) { e = newEnt(L, id); ents.push(e); } return e; };
          if (o.kind === 'line') {
            const ln = get(o.ent); [con.a, con.b].forEach(id => { if (!ln.links.includes(id)) ln.links.push(id); });
            open = game() ? null : o.ent; snapFk = o.ent + ':' + con.b; SDT.sound.play('cheer'); itemHelp = false;
            ui.say(`${E.entDef(L, o.ent).name}: one row per pairing. Give it what lives on the line.`, 'happy');
          } else {
            const c = get(o.child); if (!c.links.includes(o.parent)) c.links.push(o.parent);
            snapFk = o.child + ':' + o.parent; SDT.sound.play('pop');
            ui.say(`${nm(L, o.child)} belongs to ${nm(L, o.parent)}. Key added.`, 'happy');
          }
          con = { a: null, b: null, ab: null, ba: null }; changed = true;
        } else if (g('[data-call]')) {
          const [id, cid, ans] = g('[data-call]').dataset.call.split(':'), en = ents.find(x => x.id === id), c = E.calls(L, id).find(x => x.id === cid); remember(S);
          en.calls = en.calls || {}; if (en.calls[cid] === ans) delete en.calls[cid]; else en.calls[cid] = ans;
          const yes = en.calls[cid] === 'yes';
          if (c.yes.f) en.fields = yes ? (en.fields.includes(c.yes.f) ? en.fields : en.fields.concat([c.yes.f])) : en.fields.filter(x => x !== c.yes.f);
          if (c.yes.flag) { if (yes) en.flags[c.yes.flag] = true; else delete en.flags[c.yes.flag]; }
          changed = true; SDT.sound.play(yes ? 'pop' : 'click');
          ui.say(`${nm(L, id)}: ${yes ? (c.yes.f ? SDT.snake(c.yes.f) + ' added' : 'noted') : (c.yes.f ? 'no ' + SDT.snake(c.yes.f) : 'noted')}.`);
        } else if (g('[data-pair]')) {
          const [a, b, k] = g('[data-pair]').dataset.pair.split('|'); remember(S); con = { a: null, b: null, ab: null, ba: null }; itemHelp = false; relOpen = null; relTo = null;
          const get = id => { let e = ents.find(x => x.id === id); if (!e) { e = newEnt(L, id); ents.push(e); } return e; };
          if (k === 'none') { S.model.skip = (S.model.skip || []).concat([pairKey(a, b)]); SDT.sound.play('click'); }
          else if (k === 'line') {
            const ln = E.lineFor(L, a, b), lid = ln ? ln.ent : 'x:' + a + ':' + b, le = get(lid);
            [a, b].forEach(x => { if (!le.links.includes(x)) le.links.push(x); });
            snapFk = lid + ':' + b; SDT.sound.play('cheer');
            ui.say(`${E.entDef(L, lid).name}: a line item, one row per pairing${ln ? `, holding ${ln.lives}` : ''}.`);
          } else {
            const child = k === 'ab' ? a : b, parent = k === 'ab' ? b : a, c = get(child);   // 'one' links b to a
            if (!c.links.includes(parent)) c.links.push(parent);
            snapFk = child + ':' + parent; SDT.sound.play('pop');
            ui.say(k === 'one' ? `One of each: ${nm(L, child)} keeps ${SDT.snake(E.fk(parent))}.` : `${nm(L, child)} belongs to ${nm(L, parent)}: it gets ${SDT.snake(E.fk(parent))}.`);
          }
          changed = true;
        } else if (g('[data-check]')) {
          S.model.checked = true; SDT.sound.play('pop'); draw(root, ui); ui.save(); return;
        } else if (g('[data-rm]') || forcedRm) {
          const id = forcedRm || g('[data-rm]').dataset.rm; remember(S);
          S.model.ents = ents.filter(x => x.id !== id); S.model.ents.forEach(x => { x.links = x.links.filter(l => l !== id); });
          if (open === id) open = null; changed = true; SDT.sound.play('crumple');
        } else if (g('[data-f]')) {
          const [id, f] = g('[data-f]').dataset.f.split(':'), en = ents.find(x => x.id === id); remember(S);
          en.fields = en.fields.includes(f) ? en.fields.filter(x => x !== f) : en.fields.concat([f]); changed = true; SDT.sound.play('click');
        } else if (g('[data-link]')) {
          const [id, to] = g('[data-link]').dataset.link.split(':'), en = ents.find(x => x.id === id); remember(S);
          const on = !en.links.includes(to);
          en.links = on ? en.links.concat([to]) : en.links.filter(x => x !== to); changed = true; SDT.sound.play(on ? 'pop' : 'click');

        } else if (g('[data-hist]')) {
          const [id, k] = g('[data-hist]').dataset.hist.split(':'), en = ents.find(x => x.id === id); remember(S);
          en.hist = k; if (k === 'each') en.flags.appendOnly = true; else delete en.flags.appendOnly;
          changed = true; SDT.sound.play(k === 'each' ? 'pop' : 'click');
          const h = E.entDef(L, id).history;
          if (k === 'each' && h.each.name) ui.say(`${h.one.name || E.entDef(L, id).name} becomes ${h.each.name}: a row per try, kept as evidence.`, 'happy');
        } else if (g('[data-flag]')) {
          const [id, fl] = g('[data-flag]').dataset.flag.split(':'), en = ents.find(x => x.id === id); remember(S);
          en.flags[fl] = !en.flags[fl]; if (!en.flags[fl]) delete en.flags[fl]; changed = true; SDT.sound.play('click');
        }
        if (changed) {
          draw(root, ui); celebrate(root, ui); ui.refresh(hr); ui.save();
          const c = g('[data-add]') ? root.querySelector(`[data-e="${E.ents(L, S).slice(-1)[0].id}"]`) : null;
          if (c) c.classList.add('drop');
        }
      };
      root.onkeydown = null;
      if (!document.__modelUndo) {
        document.__modelUndo = true;
        document.addEventListener('keydown', ev => {
          if ((ev.ctrlKey || ev.metaKey) && ev.key === 'z' && SDT.ui && SDT.ui.phases()[SDT.ui.S.phase] === 'model' && document.body.dataset.screen === 'game') {
            ev.preventDefault(); if (lastRoot) undo(lastRoot, SDT.ui);
          }
        });
      }
    },
    /* Present beat: the blueprint review. Facts, then the room's reactions. */
    present(ui) {
      const L = ui.L, S = ui.S, ents = E.ents(L, S), links = ents.reduce((t, e) => t + e.links.length, 0), sc = E.storyCheck(L, S);
      const ok = sc.stories.filter(r => r.ok).length, n = sc.stories.length, open = sc.stories.find(r => !r.ok);
      return {
        kicker: 'Core entities · review', title: 'Here is the data model',
        body: `<div class="pr-facts"><span>${ents.length} entities</span><span>${links} relationships</span><span>${ok} of ${n} stories can happen</span></div><ul class="pr-list">${ents.slice(0, 12).map(e => `<li><b>${SDT.esc(E.entDef(L, e.id).name)}</b>${e.links.length ? ' → ' + e.links.map(l => SDT.esc(E.entDef(L, l).name)).join(', ') : ''}</li>`).join('')}${ents.length > 12 ? `<li>and ${ents.length - 12} more</li>` : ''}</ul>`,
        reactions: [
          { who: 'eng1', mood: ents.length > 16 ? 'sweat' : 'happy', text: ents.length <= 8 ? `${ents.length} tables. Lean. I like it.` : ents.length <= 16 ? `${ents.length} tables. Very buildable.` : `${ents.length} tables? That is a lot of joins.`, agree: 'Blueprint locked. On to the API.' },
          { who: 'ceo', mood: ok === n ? 'happy' : 'sweat', text: ok === n ? 'Every customer story works on paper. Nice.' : `${n - ok} customer stor${n - ok === 1 ? 'y' : 'ies'} can't happen yet, like "${open.st.title}".` }
        ]
      };
    },
    validate() { return null; },
    step(ui) {
      if (ui.S.refine) { ui.finishRefine(); return true; }
      /* The gate: every ship stopper must be verified on the model as it is. */
      if (!game()) return false;
      const todo = shipStatus(ui).filter(x => x.state !== 'verified'), L = ui.L, fd = E.foundation(L, ui.S);
      if (!todo.length && !fd.uncovered.length) return false;
      if (ui._gateOk === ui.S.phase && !todo.length) return false;
      const why = { breaks: 'breaks', stale: 'not run since you changed the model', unrun: 'not run yet' }, fname = id => (L.features.find(f => f.id === id) || {}).title || id;
      ui.modal(`<h3>${SDT.icon('lock', 18)} Not ready to ship</h3>
        ${fd.uncovered.length ? `<p>${fd.uncovered.length} functional requirement${fd.uncovered.length === 1 ? ' stores' : 's store'} something with no entity yet: <b>${fd.uncovered.map(fname).join(', ')}</b>. ${fd.uncovered.length === 1 ? 'It' : 'They'} will not work at launch.</p>` : ''}
        ${todo.length ? `<p>${todo.length} stor${todo.length === 1 ? 'y' : 'ies'} you marked must work to ship ${todo.length === 1 ? 'is' : 'are'} not verified:</p><ul>${todo.map(x => `<li><b>${SDT.esc(x.r.st.title)}</b>: ${why[x.state]}</li>`).join('')}</ul>` : ''}
        <p class="fine">Fix it on the blueprint, or go on and live with it. Either is your call.</p>`,
        [{ label: 'Keep working', value: false, primary: true }, { label: todo.length ? `Unmark ${todo.length === 1 ? 'it' : 'them'} and go on` : 'Go on anyway', value: true }]).then(ok => {
        if (!ok) { const b = document.querySelector(todo.length ? '.shipboard' : '.gatebar'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        todo.forEach(x => { delete ui.S.model.must[x.sid]; }); ui._gateOk = ui.S.phase; ui.save(); ui.next();
      });
      return true;
    },
    confirm(ui) {
      const L = ui.L, S = ui.S, miss = E.neededEnts(L, S).filter(id => !E.ent(L, S, id));
      const fd = E.foundation(L, S), fname = id => (L.features.find(f => f.id === id) || {}).title || id;
      if (S.refine) return null;
      if (fd.uncovered.length && !game()) return { title: `${fd.uncovered.length} feature${fd.uncovered.length === 1 ? ' has' : 's have'} nowhere to keep data`, text: `${fd.uncovered.map(fname).join(', ')} ${fd.uncovered.length === 1 ? 'has' : 'have'} no home for some of ${fd.uncovered.length === 1 ? 'its' : 'their'} data, so ${fd.uncovered.length === 1 ? 'it' : 'they'} will not work. Adding an entity later costs about 1 day while still designing.`, yes: 'Go ahead', no: 'Keep modelling', stay: true };
      if (false && game() && fd.answered < fd.total) return { title: `${fd.total - fd.answered} design call${fd.total - fd.answered === 1 ? '' : 's'} undecided`, text: 'Undecided counts as No. Changing a call later costs about 1 day while still designing (it ripples into the API), and a hotfix after launch.', yes: 'Continue', no: 'Decide now' };
      if (game()) return null;
      if (S.model.lastRun == null && !SDT.isPrep()) return { title: 'Build without checking?', text: `The team can walk the data stories through your model for ${SDT.money((L.validate || {}).cost || 0)}. Or trust it and find out on launch day.`, yes: 'Trust it' };
      return null;
    },
    reset(S) { prevOk = null; const m = S.model || {}; S.model = { ents: [], runs: m.runs || 0, oneRuns: m.oneRuns || 0, audits: m.audits || 0, failRuns: m.failRuns || 0, failItems: m.failItems || 0 }; }
  });
})();
