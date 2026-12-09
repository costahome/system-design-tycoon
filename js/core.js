/* System Design Tycoon core: registry, event bus, config, storage, helpers.
   Every swappable part (currency, characters, props, sounds, themes, skins,
   levels, phases, monetization providers) registers itself with SDT.define. */
window.SDT = (function () {
  const reg = {};
  const listeners = {};
  function define(kind, id, def) {
    /* Copy descriptors, not values, so a definition may use getters (e.g. a title that depends on the mode). */
    (reg[kind] = reg[kind] || {})[id] = Object.defineProperties({ id }, Object.getOwnPropertyDescriptors(def));
    return reg[kind][id];
  }
  function get(kind, id) { return (reg[kind] || {})[id]; }
  function all(kind) { return Object.values(reg[kind] || {}); }
  const bus = {
    on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    emit(evt, payload) {
      (listeners[evt] || []).forEach(fn => { try { fn(payload); } catch (e) { console.error(e); } });
    }
  };

  /* Default config. Each value names a registered module, so switching is one line. */
  const config = {
    currency: 'funding',
    skin: 'azure',
    art: 'circuit', artV: 2,
    characters: 'toy',
    soundPack: 'synth',
    monetization: 'none',
    focus: 'game',      // 'game' or 'coach'
    mode: 'quick',      // 'quick' or 'full'
    level: 'links-1',
    muted: false,
    volume: 0.8
  };

  const store = {
    load(key, fallback) {
      try { const v = localStorage.getItem('sdt:' + key); return v ? JSON.parse(v) : fallback; }
      catch (e) { return fallback; }
    },
    save(key, value) {
      try { localStorage.setItem('sdt:' + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
    remove(key) { try { localStorage.removeItem('sdt:' + key); } catch (e) { /* ignore */ } }
  };
  /* Saved configs carry every default of their time. When a default look changes, an old saved
     default moves to the new one once (artV); a look chosen after that is kept. */
  const migrateConfig = c => { if (c && c.artV !== 2) { if (!c.art || c.art === 'toy') c.art = 'circuit'; c.artV = 2; } return c; };
  Object.assign(config, migrateConfig(store.load('config', {})));
  store.save('config', config);
  /* A developer-portal session borrows the config (level, focus, mode…) and puts it back on the way out.
     If the page was closed or reloaded mid-session, put it back now, so the player's own game is untouched. */
  (() => { const r = store.load('restore', null); if (r) { Object.assign(config, r); store.save('config', config); store.remove('restore'); } })();

  function setConfig(patch) {
    Object.assign(config, patch);
    store.save('config', config);
    bus.emit('config', patch);
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  /* Money is stored in base units (dollars); the active currency decides how it reads. */
  function money(n, exact) {
    const cur = get('currency', config.currency) || get('currency', 'funding');
    return exact && cur.full ? cur.full(n) : cur.format(n);
  }
  function skinName(kind, short) {
    const skin = get('skin', config.skin) || {};
    const k = get('component', kind) || {};
    /* A level may rename a piece for its own story (Customers become Patients); the skin names the rest. */
    const L = (window.SDT && SDT.ui && SDT.ui.L && SDT.ui.L.id === config.level) ? SDT.ui.L : get('level', config.level) || {};
    const n = ((L.names || {})[kind] && ((L.names[kind][config.skin]) || L.names[kind])) || (skin.names || {})[kind];
    if (!n) return k.generic || kind;
    return short && n.short ? n.short : n.name;
  }

  /* Database names follow Hello Interview: snake_case columns, user_id keys. */
  const snake = x => String(x).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
  /* A level's own words for its people and its peak ("shoppers", "drop day"). */
  const WORDS = { one: 'shopper', many: 'shoppers', One: 'Shopper', Many: 'Shoppers', peak: 'drop day', Peak: 'Drop day' };
  /* Possessive of a level word: shoppers' apps, people's apps. */
  function poss(k) { const w = word(k); return /s$/.test(w) ? w + "'" : w + "'s"; }
  function word(k) { const L = (window.SDT && SDT.ui && SDT.ui.L) || get('level', config.level) || {}; return ((L.words || {})[k]) || WORDS[k] || k; }
  return { migrateConfig, define, get, all, bus, config, setConfig, store, esc, pick, money, skinName, snake, word, poss };
})();
/* Each functional requirement's colour for its path on the map: fixed per level by its place in the list. */
SDT.REQ_COLORS = ['#e8590c', '#1c7ed6', '#d6336c', '#7048e8', '#0b9e74', '#e09f00', '#a61e4d', '#1098ad', '#5c940d', '#495057'];
SDT.reqColor = (L, fid) => SDT.REQ_COLORS[Math.max(0, L.features.findIndex(f => f.id === fid)) % SDT.REQ_COLORS.length];
