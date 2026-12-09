/* Characters and props. A character pack maps role ids to looks and lines.
   Props are separate so any character can carry any prop.
   Add a character: SDT.define('character', 'toy:finance', {...}).
   Add a prop: SDT.define('prop', 'calculator', { draw: (x, y) => '<svg markup>' }). */
(function () {
  SDT.define('prop', 'tie', { draw: (x, y) => `<polygon points="${x - 3},${y + 4} ${x + 3},${y + 4} ${x + 2},${y + 20} ${x - 2},${y + 20}" fill="#e53935"/>` });
  SDT.define('prop', 'megaphone', { draw: (x, y) => `<polygon points="${x + 14},${y + 10} ${x + 32},${y} ${x + 32},${y + 22} ${x + 14},${y + 14}" fill="#ffd54f" stroke="#c79a00" stroke-width="1.5"/>` });
  SDT.define('prop', 'briefcase', { draw: (x, y) => `<rect x="${x + 10}" y="${y + 20}" width="20" height="14" rx="3" fill="#6d4c41"/><rect x="${x + 16}" y="${y + 16}" width="8" height="5" rx="2" fill="none" stroke="#6d4c41" stroke-width="2"/>` });
  SDT.define('prop', 'wrench', { draw: (x, y) => `<line x1="${x + 14}" y1="${y + 26}" x2="${x + 30}" y2="${y + 4}" stroke="#78909c" stroke-width="5" stroke-linecap="round"/><circle cx="${x + 30}" cy="${y + 4}" r="5" fill="#78909c"/><circle cx="${x + 31}" cy="${y + 3}" r="2.2" fill="#fff"/>` });
  SDT.define('prop', 'bag', { draw: (x, y) => `<rect x="${x + 12}" y="${y + 16}" width="16" height="16" rx="3" fill="#ff8a65"/><path d="M${x + 16} ${y + 16} q4 -8 8 0" fill="none" stroke="#bf360c" stroke-width="2"/>` });
  SDT.define('prop', 'laptop', { draw: (x, y) => `<rect x="${x - 12}" y="${y + 14}" width="24" height="14" rx="2" fill="#cfd8dc" stroke="#78909c" stroke-width="1.5"/><rect x="${x - 14}" y="${y + 27}" width="28" height="3" rx="1.5" fill="#90a4ae"/>` });
  SDT.define('prop', 'clipboard', { draw: (x, y) => `<rect x="${x + 12}" y="${y + 10}" width="16" height="20" rx="2" fill="#fff" stroke="#90a4ae" stroke-width="1.5"/><line x1="${x + 15}" y1="${y + 17}" x2="${x + 25}" y2="${y + 17}" stroke="#90a4ae" stroke-width="1.5"/><line x1="${x + 15}" y1="${y + 22}" x2="${x + 25}" y2="${y + 22}" stroke="#90a4ae" stroke-width="1.5"/>` });

  SDT.define('prop', 'pillbottle', { draw: (x, y) => `<rect x="${x + 13}" y="${y + 12}" width="13" height="17" rx="2.5" fill="#ff9e40"/><rect x="${x + 12}" y="${y + 8}" width="15" height="5" rx="1.5" fill="#fff" stroke="#cfd8dc"/><rect x="${x + 15}" y="${y + 17}" width="9" height="7" rx="1" fill="#fff" opacity=".9"/>` });
  SDT.define('prop', 'stethoscope', { draw: (x, y) => `<path d="M${x - 7} ${y + 1} q-2 14 7 16 q9 -2 7 -16" fill="none" stroke="#455a64" stroke-width="2"/><line x1="${x}" y1="${y + 17}" x2="${x}" y2="${y + 22}" stroke="#455a64" stroke-width="2"/><circle cx="${x}" cy="${y + 24}" r="3.2" fill="#90a4ae" stroke="#455a64" stroke-width="1.5"/>` });
  SDT.define('prop', 'mortar', { draw: (x, y) => `<path d="M${x + 11} ${y + 20} h18 q-1 10 -9 10 q-8 0 -9 -10z" fill="#eceff1" stroke="#90a4ae" stroke-width="1.5"/><line x1="${x + 18}" y1="${y + 22}" x2="${x + 30}" y2="${y + 8}" stroke="#8d6e63" stroke-width="4" stroke-linecap="round"/>` });
  SDT.define('prop', 'coupon', { draw: (x, y) => `<g transform="rotate(-12 ${x + 20} ${y + 20})"><rect x="${x + 10}" y="${y + 13}" width="22" height="13" rx="2" fill="#ffe082" stroke="#f9a825" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${x + 21}" y="${y + 23}" text-anchor="middle" font-size="9" font-weight="800" fill="#e65100">%</text></g>` });
  SDT.define('prop', 'shieldrx', { draw: (x, y) => `<path d="M${x + 20} ${y + 8} l10 4 v7 q0 8 -10 12 q-10 -4 -10 -12 v-7z" fill="#5c6bc0" stroke="#fff" stroke-width="1.5"/><path d="M${x + 16} ${y + 19} l3 3 l6 -7" fill="none" stroke="#fff" stroke-width="2"/>` });
  SDT.define('prop', 'pencil', { draw: (x, y) => `<line x1="${x + 13}" y1="${y + 26}" x2="${x + 26}" y2="${y + 8}" stroke="#ffb300" stroke-width="4" stroke-linecap="round"/><path d="M${x + 25} ${y + 10} l4 -6 l-1 7z" fill="#5d4037"/>` });
  SDT.define('prop', 'investor', { draw: (x, y) => `<polygon points="${x - 3},${y + 4} ${x + 3},${y + 4} ${x + 2},${y + 20} ${x - 2},${y + 20}" fill="#1565c0"/><rect x="${x - 16}" y="${y}" width="5" height="26" fill="rgba(0,0,0,.18)"/><rect x="${x + 11}" y="${y}" width="5" height="26" fill="rgba(0,0,0,.18)"/>` });

  /* The player's designer: name and look come from the options. */
  SDT.designerLooks = { body: ['#ff7043', '#42a5f5', '#66bb6a', '#ab47bc', '#ffca28', '#26c6da'], skin: ['#ffd7b0', '#f1c9a5', '#e0ac69', '#c68a5c', '#8d5a3b'], hair: ['#3e2723', '#212121', '#8d6e63', '#ffb74d', '#e57373', '#90a4ae'] };
  SDT.designer = () => {
    const d = SDT.config.designer || {}, lk = SDT.designerLooks;
    return { name: (d.name || '').trim() || 'Alex', body: d.body || lk.body[0], skin: d.skin || lk.skin[0], hair: d.hair || lk.hair[0] };
  };

  const toy = {
    ceo:       { name: 'Dana (CEO)', body: '#455a64', skin: '#ffd7b0', prop: 'tie' },
    customer:  { name: 'Sam (Customer)', body: '#26a69a', skin: '#c68a5c', prop: 'bag' },
    marketing: { name: 'Max (Marketing)', body: '#ec407a', skin: '#ffe0c2', prop: 'megaphone' },
    ops:       { name: 'Rio (Ops)', body: '#ffa726', skin: '#8d5a3b', prop: 'wrench' },
    legal:     { name: 'Lee (Legal)', body: '#5c6bc0', skin: '#f1c9a5', prop: 'briefcase' },
    interviewer: { name: 'The Interviewer', body: '#37474f', skin: '#e8c4a0', prop: 'clipboard' },
    manager:   { name: 'Morgan (Eng manager)', body: '#7b1fa2', skin: '#e0ac69', prop: 'clipboard' },
    investor0: { name: 'Pat (Investor)', body: '#37474f', skin: '#f1c9a5', prop: 'investor', hair: '#9e9e9e' },
    investor1: { name: 'Jo (Investor)', body: '#4e342e', skin: '#8d5a3b', prop: 'investor', hair: '#212121' }
  };
  ['#26a69a', '#5c8dd6', '#ffa726', '#8d6e63'].forEach((body, i) => { toy['eng' + i] = { name: 'Engineer', body, skin: ['#ffd7b0', '#c68a5c', '#f1c9a5', '#8d5a3b'][i], prop: 'laptop' }; });
  Object.entries(toy).forEach(([role, d]) => SDT.define('character', 'toy:' + role, d));
  /* A second pack: same roles, different looks. Packs are listed in the options menu. */
  const pastel = {
    ceo:       { name: 'Dana (CEO)', body: '#7e57c2', skin: '#f3d3b8', prop: 'tie' },
    customer:  { name: 'Sam (Customer)', body: '#4dd0e1', skin: '#a86f4c', prop: 'bag' },
    marketing: { name: 'Max (Marketing)', body: '#f06292', skin: '#ffe3cc', prop: 'megaphone' },
    ops:       { name: 'Rio (Ops)', body: '#aed581', skin: '#6d4430', prop: 'wrench' },
    legal:     { name: 'Lee (Legal)', body: '#90a4ae', skin: '#e9bf9b', prop: 'briefcase' },
    interviewer: { name: 'The Interviewer', body: '#5d4037', skin: '#d7a77f', prop: 'clipboard' },
    manager:   { name: 'Morgan (Eng manager)', body: '#ba68c8', skin: '#e0ac69', prop: 'clipboard' }
  };
  ['#4dd0e1', '#9575cd', '#f48fb1', '#aed581'].forEach((body, i) => { pastel['eng' + i] = { name: 'Engineer', body, skin: ['#f3d3b8', '#a86f4c', '#ffe3cc', '#6d4430'][i], prop: 'laptop' }; });
  Object.entries(pastel).forEach(([role, d]) => SDT.define('character', 'pastel:' + role, d));
  /* Prescryptive's cast: the same roles, told as a pharmacy story. The campaign
     picks this pack while one of its levels is on (not listed in the options). */
  const rx = {
    ceo:        { name: 'Imani (CEO)', body: '#00796b', skin: '#8d5a3b', prop: 'tie', coat: true, hair: '#212121' },
    customer:   { name: 'Rosa (Patient)', body: '#ef6c8a', skin: '#e0ac69', prop: 'pillbottle', hair: '#4e342e' },
    marketing:  { name: 'Theo (Partnerships)', body: '#f9a825', skin: '#ffd7b0', prop: 'coupon' },
    ops:        { name: 'June (Pharmacist)', body: '#26a69a', skin: '#f1c9a5', prop: 'mortar', coat: true, hair: '#8d6e63', badge: '#26a69a' },
    legal:      { name: 'Lee (Compliance)', body: '#5c6bc0', skin: '#c68a5c', prop: 'shieldrx' },
    prescriber: { name: 'Dr. Okafor (Prescriber)', body: '#1e88e5', skin: '#6d4430', prop: 'stethoscope', coat: true },
    designer:   { prop: 'pencil' },
    interviewer: { name: 'The Interviewer', body: '#37474f', skin: '#e8c4a0', prop: 'clipboard' },
    manager:    { name: 'Morgan (Eng manager)', body: '#7b1fa2', skin: '#e0ac69', prop: 'clipboard' },
    investor0:  { name: 'Pat (Investor)', body: '#37474f', skin: '#f1c9a5', prop: 'investor', hair: '#9e9e9e' },
    investor1:  { name: 'Jo (Investor)', body: '#4e342e', skin: '#8d5a3b', prop: 'investor', hair: '#212121' }
  };
  /* Engineers in scrubs colours. */
  ['#4db6ac', '#64b5f6', '#9575cd', '#81c784'].forEach((body, i) => { rx['eng' + i] = { name: 'Engineer', body, skin: ['#ffd7b0', '#c68a5c', '#f1c9a5', '#8d5a3b'][i], prop: 'laptop' }; });
  Object.entries(rx).forEach(([role, d]) => SDT.define('character', 'rx:' + role, d));
  /* The prescriber outside Prescryptive (if a main-game level ever needs one). */
  SDT.define('character', 'toy:prescriber', rx.prescriber);
  SDT.define('characterPack', 'toy', { name: 'Toy town' });
  SDT.define('characterPack', 'pastel', { name: 'Pastel crew' });

  /* Who a role is right now: the campaign's cast first (Imani in Prescryptive), then the chosen pack, then toy town. */
  SDT.charDef = r => { const C = SDT.campaignNow && SDT.campaignNow(), pk = C && C.chars; return (pk && SDT.get('character', pk + ':' + r)) || SDT.get('character', SDT.config.characters + ':' + r) || SDT.get('character', 'toy:' + r); };
  SDT.charName = r => r === 'designer' ? SDT.designer().name : ((SDT.charDef(r) || {}).name || r).split(' (')[0];
  SDT.charRole = r => { const m = /\(([^)]*)\)/.exec((SDT.charDef(r) || {}).name || ''); return m ? m[1] : ''; };
  /* Draw a character as SVG markup. mood: 'idle' | 'happy' | 'grumpy' | 'greedy' | 'sweat'.
     opts.hand raises an arm (asking a question). */
  SDT.drawCharacter = function (role, x, y, mood, opts) {
    opts = opts || {};
    /* A campaign's own cast comes first (opts.pack names one outright), then the chosen pack, then toy town. */
    const C = !opts.pack && SDT.campaignNow ? SDT.campaignNow() : null, pk = opts.pack || (C && C.chars);
    const d = role === 'designer' ? Object.assign({ prop: 'pencil' }, SDT.designer(), pk && SDT.get('character', pk + ':designer') ? { coat: SDT.get('character', pk + ':designer').coat, prop: SDT.get('character', pk + ':designer').prop || 'pencil' } : {}) : ((pk && SDT.get('character', pk + ':' + role)) || SDT.get('character', SDT.config.characters + ':' + role) || SDT.get('character', 'toy:' + role));
    if (!d) return '';
    const prop = SDT.get('prop', d.prop);
    let eyes;
    if (mood === 'greedy') eyes = `<text x="${x - 5}" y="${y - 23}" font-size="10" font-weight="800" fill="#2e7d32" text-anchor="middle">$</text><text x="${x + 5}" y="${y - 23}" font-size="10" font-weight="800" fill="#2e7d32" text-anchor="middle">$</text>`;
    else if (mood === 'happy') eyes = `<path d="M${x - 7} ${y - 26} q2 -3 4 0 M${x + 3} ${y - 26} q2 -3 4 0" stroke="#2b2b2b" stroke-width="1.6" fill="none"/>`;
    else eyes = `<circle cx="${x - 5}" cy="${y - 27}" r="1.9" fill="#2b2b2b"/><circle cx="${x + 5}" cy="${y - 27}" r="1.9" fill="#2b2b2b"/>`;
    let mouth = `<path d="M${x - 4} ${y - 20} q4 3 8 0" stroke="#2b2b2b" stroke-width="1.4" fill="none"/>`;
    if (mood === 'grumpy') mouth = `<path d="M${x - 4} ${y - 18} q4 -3 8 0" stroke="#2b2b2b" stroke-width="1.4" fill="none"/>`;
    if (mood === 'happy') mouth = `<path d="M${x - 5} ${y - 21} q5 5 10 0" stroke="#2b2b2b" stroke-width="1.6" fill="#fff"/>`;
    const sweat = mood === 'sweat' ? `<path class="sweat" d="M${x + 14} ${y - 38} q4 6 0 9 q-4 -3 0 -9z" fill="#4fc3f7"/>` : '';
    const puff = mood === 'grumpy' ? `<g class="puff"><circle cx="${x + 16}" cy="${y - 44}" r="5" fill="#b0bec5"/><circle cx="${x + 23}" cy="${y - 48}" r="4" fill="#cfd8dc"/></g>` : '';
    return `<g class="char ${mood || ''}">` +
      `<ellipse cx="${x}" cy="${y + 26}" rx="18" ry="4" fill="rgba(0,0,0,.15)"/>` +
      `<rect x="${x - 16}" y="${y - 12}" width="32" height="38" rx="11" fill="${d.body}"/>` +
      `<rect x="${x - 16}" y="${y - 12}" width="32" height="8" rx="4" fill="rgba(255,255,255,.18)"/>` +
      /* A white coat (pharmacists, prescribers): two panels over the shirt, open at the front. */
      (d.coat ? `<path d="M${x - 16} ${y - 1} q0 -11 11 -11 l3 0 l-2 36 l-12 0 z" fill="${d.coat === true ? '#fbfdfd' : d.coat}"/><path d="M${x + 16} ${y - 1} q0 -11 -11 -11 l-3 0 l2 36 l12 0 z" fill="${d.coat === true ? '#fbfdfd' : d.coat}"/><path d="M${x - 5} ${y - 12} l5 9 l5 -9" fill="none" stroke="#cfd8dc" stroke-width="1.5"/>` : '') +
      (d.badge ? `<rect x="${x + 5}" y="${y + 2}" width="8" height="5" rx="1" fill="${d.badge}"/>` : '') +
      (opts.hand ? `<g class="hand"><path d="M${x + 12} ${y - 6} L${x + 22} ${y - 44}" stroke="${d.body}" stroke-width="8" stroke-linecap="round"/><circle cx="${x + 22}" cy="${y - 47}" r="5" fill="${d.skin}"/></g>` : '') +
      `<circle cx="${x}" cy="${y - 24}" r="14" fill="${d.skin}"/>` +
      (d.hair ? `<path d="M${x - 14} ${y - 25} a14 14 0 0 1 28 0 q-6 -6 -14 -5 q-8 -1 -14 5z" fill="${d.hair}"/>` : '') +
      eyes + mouth + (prop ? prop.draw(x, y - 12) : '') + sweat + puff + '</g>';
  };
})();
