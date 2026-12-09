/* Monetization layer. The game only ever calls these hooks:
     SDT.monetize.slot(el, placementId)      render an ad or promo slot (banner)
     SDT.monetize.interstitial(placementId)  a full-screen break; resolves when closed
     SDT.monetize.rewarded(placementId)      resolves true if the player earned a reward
     SDT.monetize.has(entitlementId)         owns a product (level pack, cosmetic)
     SDT.monetize.offers()                   products to show in a store
   A provider implements the same methods. 'none' does nothing, so the game plays
   the same with monetization off. 'demo' shows labelled placeholders for testing. */
(function () {
  SDT.define('placement', 'report-banner', { kind: 'banner', label: 'Report card banner' });
  SDT.define('placement', 'level-complete', { kind: 'interstitial', label: 'After a level' });
  SDT.define('placement', 'hint', { kind: 'rewarded', label: 'Reward: a coach hint' });

  SDT.define('product', 'pack-ticketing', { name: 'Level pack: Ticketing', kind: 'levels', price: null });
  SDT.define('product', 'theme-night', { name: 'Night theme', kind: 'cosmetic', price: null });

  SDT.define('monetizer', 'none', {
    name: 'Off',
    slot() {}, interstitial() { return Promise.resolve(); }, rewarded() { return Promise.resolve(false); },
    supportsRewarded: false, has() { return false; }, offers() { return []; }
  });

  SDT.define('monetizer', 'demo', {
    name: 'Placeholders (testing)',
    slot(el, id) {
      const p = SDT.get('placement', id) || { label: id };
      el.innerHTML = `<div class="ad-demo">Ad placement: ${SDT.esc(p.label)}</div>`;
    },
    interstitial(id) {
      return new Promise(res => {
        const p = SDT.get('placement', id) || { label: id };
        const d = document.createElement('div');
        d.className = 'modal-back';
        d.innerHTML = `<div class="modal"><div class="ad-demo big">Interstitial placement: ${SDT.esc(p.label)}</div><button class="btn primary" type="button">Close</button></div>`;
        d.querySelector('button').onclick = () => { d.remove(); res(); };
        document.body.appendChild(d);
      });
    },
    supportsRewarded: true,
    rewarded() { return Promise.resolve(true); },
    has() { return true; },
    offers() { return SDT.all('product'); }
  });

  const active = () => SDT.get('monetizer', SDT.config.monetization) || SDT.get('monetizer', 'none');
  SDT.monetize = {
    slot(el, id) { if (!el) return; el.innerHTML = ''; try { active().slot(el, id); } catch (e) { /* never block play */ } },
    interstitial(id) { try { return active().interstitial(id); } catch (e) { return Promise.resolve(); } },
    rewarded(id) { try { return active().rewarded(id); } catch (e) { return Promise.resolve(false); } },
    supportsRewarded() { return !!active().supportsRewarded; },
    has(id) { try { return active().has(id); } catch (e) { return false; } },
    offers() { try { return active().offers(); } catch (e) { return []; } }
  };
})();
