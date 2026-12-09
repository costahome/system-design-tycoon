/* Upkeep is engineer-days per week to keep it healthy after launch (managed
   Azure services: patching, tuning, alerts, dead letters). Self-hosted versions
   would be several times higher; a skin can override it.
   Component kinds: the game pieces for the build board. Stats live here; display
   names come from the active stack skin, so Azure, AWS or open source can share
   these pieces. A skin may override stats with skin.stats[kind]. */
(function () {
  const C = (id, d) => SDT.define('component', id, d);
  C('internet', { generic: 'Client', cat: 'external', fixed: true });
  C('payment',  { generic: 'Payment provider', cat: 'external', fixed: true });
  C('edge',     { generic: 'CDN + WAF', cat: 'edge', cost: 6000, days: 1, monthly: 1500, upkeep: 0.25, blurb: 'Caches pages and images near users; blocks bad traffic' });
  C('gateway',  { generic: 'API gateway', cat: 'gateway', cost: 8000, days: 1, monthly: 2000, upkeep: 0.25, blurb: 'Auth, rate limits and routing in front of services' });
  C('svc-catalog', { generic: 'Catalog service', cat: 'service', cost: 6000, days: 2, monthly: 1000, upkeep: 0.5, blurb: 'Products, search and reviews' });
  C('svc-cart',    { generic: 'Cart service', cat: 'service', cost: 6000, days: 2, monthly: 1000, upkeep: 0.5, blurb: 'Carts and wishlists' });
  C('svc-link',    { generic: 'Link service', cat: 'service', cost: 5000, days: 2, monthly: 800, upkeep: 0.4, blurb: 'Makes short links and sends visitors on' });
  C('svc-order',   { generic: 'Order service', cat: 'service', cost: 8000, days: 2, monthly: 1200, upkeep: 0.5, blurb: 'Checkout, inventory and orders' });
  C('sql',      { generic: 'Relational DB', cat: 'data', cost: 8000, days: 1, monthly: 1500, upkeep: 0.75, blurb: 'Transactions and strong consistency' });
  C('nosql',    { generic: 'Document DB', cat: 'data', cost: 8000, days: 1, monthly: 2000, upkeep: 0.5, blurb: 'Fast key lookups at any scale; consistency is tunable' });
  C('searchidx',{ generic: 'Search index', cat: 'data', cost: 7000, days: 1, monthly: 1500, upkeep: 0.5, blurb: 'Full-text product search' });
  C('cache',    { generic: 'Cache', cat: 'cache', cost: 5000, days: 0.5, monthly: 800, upkeep: 0.25, blurb: 'Hot reads in memory; data may be slightly stale' });
  C('queue',    { generic: 'Queue', cat: 'queue', cost: 4000, days: 0.5, monthly: 400, upkeep: 0.25, blurb: 'Buffers work so a slow step does not block users' });
  C('topic',    { generic: 'Pub/sub topic', cat: 'queue', cost: 4000, days: 0.5, monthly: 400, upkeep: 0.25, blurb: 'One message, a copy for every subscriber' });
  C('svc',      { generic: 'Microservice', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'Runs the endpoints of the requirements whose paths pass through it. Rename it for what it does.' });
  C('worker',   { generic: 'Background worker', cat: 'service', cost: 3000, days: 1, monthly: 300, upkeep: 0.25, blurb: 'Runs jobs off the request path: emails, reports, cleanups' });
  C('svc-file',    { generic: 'File service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'File metadata, sharing and signed links; never the bytes themselves' });
  C('blob',     { generic: 'Blob storage', cat: 'blob', cost: 4000, days: 0.5, monthly: 1200, upkeep: 0.25, blurb: 'Durable storage for file bytes; apps upload and download with signed links' });
  C('push',     { generic: 'Push to devices', cat: 'realtime', cost: 4000, days: 1, monthly: 700, upkeep: 0.25, blurb: 'Keeps a connection open to each device and pushes changes as they happen' });
  /* Prescryptive pieces. External partners are fixed lots, like the payment provider. */
  C('partners', { generic: 'Price partners', cat: 'external', fixed: true, hop: 'answer with insurance, cash and coupon prices' });
  C('sms',      { generic: 'Text messages', cat: 'external', fixed: true, delivers: true, hop: 'delivers the text to the phone' });
  C('svc-rx',   { generic: 'Rx intake service', cat: 'service', cost: 6000, days: 2, monthly: 1000, upkeep: 0.5, blurb: 'Accepts prescriptions from the eRx network, matches the patient, starts pricing' });
  C('svc-card', { generic: 'Price card service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'Serves the patient\'s price card: pharmacies, prices and alternatives' });
  /* Main game, levels 3 to 7. */
  C('svc-api',    { generic: 'Forecast API service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'The product developers pay for: answers forecast requests' });
  C('svc-rules',  { generic: 'Rules service', cat: 'service', cost: 4000, days: 1.5, monthly: 600, upkeep: 0.3, blurb: 'Keeps limit rules and plans; the gateways read them' });
  C('svc-notify', { generic: 'Notification service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'Accepts notifications, checks preferences, hands each one to delivery' });
  C('svc-post',   { generic: 'Post service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'Creates posts and follows' });
  C('svc-feed',   { generic: 'Feed service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'Serves each person\'s feed, a page at a time' });
  C('svc-chat',   { generic: 'Chat service', cat: 'service', cost: 6000, days: 2, monthly: 1000, upkeep: 0.5, blurb: 'Stores messages and inboxes, and publishes each message to its recipients' });
  C('svc-place',  { generic: 'Places service', cat: 'service', cost: 5000, days: 2, monthly: 900, upkeep: 0.4, blurb: 'Search, business pages and reviews' });
  C('email',      { generic: 'Email provider', cat: 'external', fixed: true, delivers: true, hop: 'delivers the email to the inbox' });
  C('pushnet',    { generic: 'Phone push networks', cat: 'external', fixed: true, delivers: true, hop: 'wakes the phone and shows the notification' });
  C('monitor',  { generic: 'Monitoring', cat: 'ops', cost: 3000, days: 0.5, monthly: 500, upkeep: 0.25, blurb: 'Alerts you in minutes instead of hearing it from customers' });

  SDT.componentStats = function (kind) {
    const base = SDT.get('component', kind) || {};
    const skin = SDT.get('skin', SDT.config.skin) || {};
    return Object.assign({}, base, (skin.stats || {})[kind] || {});
  };
})();
