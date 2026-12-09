/* Level 1: online sneaker store. A level is pure content plus its answer key.
   New levels copy this shape; the engine and UI read it without changes. */
SDT.define('level', 'sneakers-1', {
  name: 'Kicks & Co.',
  revenueFeature: 'checkout', discovery: ['browse', 'search'], speedFeature: 'browse',
  brokenPenalties: [{ fid: 'cart', keep: 0.6, label: 'No cart: buy-it-now only' }],
  subtitle: 'an online sneaker store (capstone)',
  problem: { name: 'Design a flash sale: a limited sneaker drop', text: 'Thousands of buyers, a few hundred pairs: view the drop, reserve a size, pay before the hold expires, never oversell. Plus the store around it.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/flash-sale', level: 'Hard' },
  order: 5,
  /* The CEO's opening briefing: short beats, getting more panicked.
     {days} {cash} {team} are filled in from this level's numbers. */
  briefing: [
    { text: '{designer}! Welcome aboard. You are our new lead designer.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'Listen up, team!', mood: 'idle', fx: 'burst' },
    { text: 'We are launching an online sneaker store.', mood: 'happy', fx: 'store' },
    { text: 'Shoppers need to browse, buy, and track their orders.', mood: 'idle', fx: 'cards' },
    { text: 'We open in {days} days. Not {days1}. {days} days!', mood: 'sweat', fx: 'clock', emph: ['{days} days'] },
    { text: 'And when a limited drop hits, traffic goes through the roof!', mood: 'sweat', fx: 'spike', emph: ['limited drop', 'through the roof'] },
    { text: 'You have {cash}, {team} engineers, and one shot. Do not blow it!', mood: 'sweat', fx: 'money', emph: ['{cash}', 'one shot'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'bolt', text: 'Drops bring huge spikes' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'card', text: 'Payments go through a provider' }
  ],
  seed: 'We are launching an online sneaker store. Shoppers browse, buy and track orders. We launch in {days} days, and limited drops can bring huge traffic.',
  cash: 300000,
  team: {
    start: 5,           // people at the start; work estimates assume this team
    max: 12,
    salary: 400,        // per person per day, before and after launch
    hireFee: 3000,      // recruiting cost per hire
    rampDays: 0.6,      // extra work days each new hire adds while ramping up
    onCall: 1,          // engineer-days per week someone is on call
    perFeature: 0.3,    // upkeep per shipped feature (bugs, small fixes)
    /* Managers: they build nothing, but past selfOrg engineers the team
       needs one to stay efficient. Hires join on the day of the phase you
       hire them in (phase index x phaseDays) and ramp up longer the later
       they arrive. */
    mgrSalary: 600, mgrMax: 2, mgrRamp: 2,
    phaseDays: 6, lateRamp: 0.5,
    selfOrg: 5,         // engineers who organize themselves without a manager
    span: 8,            // engineers one manager can keep efficient
    drag: 0.02,         // coordination loss per extra engineer, unmanaged
    dragManaged: 0.01,  // ... with a manager
    overDrag: 0.06,     // extra loss per engineer past selfOrg (or past span x managers)
    /* Morale: crunch toward a missed deadline, or cash running out before
       launch, slows everyone down. Values are efficiency lost. */
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 60,
  points: 10,
  pointCost: 3000,
  entityDays: 0.5,     // design time per entity on the table
  questionDays: 0.5,
  season: 180,          // days the score counts revenue for, from day 0
  dailyRevenue: 8000,   // base sales per live day when checkout works
  latePenalty: 30000,   // investors' penalty for missing the launch date
  creditLine: 100000,   // the bank lends up to this much; past it you are bankrupt
  loanFee: 0.15,        // one-time fee on anything you borrow
  overPointCost: 2,     // investment points past the board's plan cost this many times more
  pciFine: 50000,       // taking cards without basic security: fine plus a reputation hit
  stars: [520000, 760000, 950000],  // season profit needed for 1, 2 and 3 stars
  stakeholders: ['customer', 'marketing', 'ops', 'legal'],

  features: [
    { id: 'browse', read: true, lat: 420, title: 'Browse sneakers', fr: 'browse sneakers and see sizes', icon: 'grid', by: 'customer', days: 8, kind: 'core', says: 'I want to scroll through every drop.', build: { svc: 'svc-catalog', store: ['sql', 'nosql'] }, implies: {shape: "Read-heavy: roughly 100 product views for every purchase. Spikes 10x on drop days.", data: "A product catalog with flexible attributes (sizes, colorways, drop dates).", store: "Either works. A document DB fits flexible attributes and scales reads easily; a relational DB is fine if you want joins with inventory. Stale data for a few seconds is fine here.", components: ["svc-catalog", "nosql", "cache", "edge"], concepts: ["cache-aside", "cdn", "cursor-pagination", "eventual-consistency", "partition-key"]} },
    { id: 'cart', cacheWrites: true, lat: 140, title: 'Add to cart', fr: 'add a size to their cart', icon: 'cart', by: 'customer', days: 6, kind: 'core', says: 'Let me grab a pair and keep looking.', build: { svc: 'svc-cart', store: ['sql', 'nosql', 'cache'] }, implies: {shape: "Many small writes per shopper; always looked up by shopper id.", data: "One cart per shopper: product, size, quantity. Abandoned carts are common.", store: "Key-value access by shopper id: a document DB or Redis fits. It should stay available even if it is briefly stale; prices are re-checked at checkout.", components: ["svc-cart", "nosql"], concepts: ["key-value", "ttl", "partition-key", "eventual-consistency"]} },
    { id: 'checkout', lat: 600, title: 'Checkout and pay', fr: 'check out and pay', icon: 'card', by: 'customer', days: 7, kind: 'core', says: 'Take my money, fast!', build: { svc: 'svc-order', store: ['sql', 'nosql'], ext: 'payment' }, implies: {shape: "Few writes, but every one is money. Thousands at once on a drop.", data: "Order, order items with the price paid, payment attempts, and a stock change that must agree.", store: "Relational fits best: one transaction covers the order, its items and the stock. Inventory is contended, so it needs a conditional update or a short reservation. Payment calls a partner that can be slow.", components: ["svc-order", "sql", "queue", "gateway"], concepts: ["acid", "strong-consistency", "optimistic-concurrency", "reservation", "distributed-lock", "idempotency", "queue", "outbox", "saga", "circuit-breaker"]} },
    { id: 'search', read: true, lat: 900, betterLat: 150, title: 'Search by name', fr: 'search sneakers by name', icon: 'search', by: 'customer', days: 6, kind: 'ok', boost: 0.1, says: 'I know what I want. Let me type it.', build: { svc: 'svc-catalog', store: ['sql', 'nosql'], better: 'searchidx' }, implies: {shape: "Read-heavy, typed as you go; users expect results in a blink.", data: "The same catalog, indexed by words, with typo tolerance and filters.", store: "A search index, kept in sync from the catalog store. A database LIKE query works for a demo and falls over under real traffic.", components: ["searchidx", "svc-catalog"], concepts: ["inverted-index", "cdc", "eventual-consistency"]} },
    { id: 'orders', lat: 180, title: 'Track my order', fr: 'track their orders', icon: 'box', by: 'customer', days: 5, kind: 'ok', boost: 0.04, says: 'Where are my shoes?!', build: { svc: 'svc-order', store: ['sql', 'nosql'] }, implies: {shape: "Read by shopper id; status changes come from the shipping partner.", data: "Orders and their status history.", store: "Read from the order store by shopper id. Status updates arrive as partner webhooks. At scale, a separate read model keeps history queries off the checkout database.", components: ["svc-order", "sql"], concepts: ["webhooks", "cqrs", "partition-key", "cursor-pagination"]} },
    { id: 'notify', title: 'Shipping emails', fr: 'get shipping emails', icon: 'chat', by: 'ops', days: 4, kind: 'ok', boost: 0.12, says: 'Tell shoppers the moment their box ships!', build: { svc: 'svc-order', store: ['sql', 'nosql'], pub: true }, implies: { shape: 'One event (order shipped) that several things react to: email today, analytics and loyalty tomorrow. Nobody should wait for it.', data: 'An outbox row saved in the same transaction as the change, then published.', store: 'Publish through a topic so each subscriber gets its own copy. Save the event with the order (outbox) so you never email about an order that did not save, or miss one that did.', components: ['topic', 'worker'], concepts: ['pub-sub', 'outbox', 'queue'] } },
    { id: 'wishlist', lat: 160, title: 'Wishlist', fr: 'save sneakers to a wishlist', icon: 'heart', by: 'marketing', days: 4, kind: 'nice', boost: 0.03, says: 'Hearts bring shoppers back!', build: { svc: 'svc-cart', store: ['sql', 'nosql'] }, implies: {shape: "Small writes, read by shopper id.", data: "A link between a shopper and a product.", store: "Key-value by shopper id, next to the cart.", components: ["svc-cart", "nosql"], concepts: ["key-value"]} },
    { id: 'reviews', read: true, lat: 200, title: 'Product reviews', fr: 'read and write product reviews', icon: 'star', by: 'marketing', days: 7, kind: 'nice', boost: 0.05, says: 'Five stars sell sneakers.', build: { svc: 'svc-catalog', store: ['sql', 'nosql'] }, implies: {shape: "Few writes, many reads; average rating shown on every product.", data: "Reviews linked to a shopper and a product; an aggregate rating.", store: "Store reviews in the catalog side; precompute the average instead of calculating it per page view. Moderation can run in the background.", components: ["svc-catalog", "nosql", "queue"], concepts: ["materialized-view", "queue", "cursor-pagination"]} },
    { id: 'recs', title: 'AI recommendations', fr: 'get AI recommendations', icon: 'spark', by: 'marketing', days: 12, kind: 'trap', boost: 0.06, says: 'Recommendations will make us rich!', build: null, implies: {shape: "Needs a stream of every click and purchase, plus a model.", data: "Behaviour events and a trained model.", store: "An event stream into an analytics and ML pipeline: a whole second system, which is why it is a launch trap.", components: [], concepts: ["event-streaming", "cqrs"]} },
    { id: 'social', title: 'Sneaker social feed', fr: 'post and follow a sneaker feed', icon: 'users', by: 'marketing', days: 14, kind: 'trap', boost: 0.03, says: 'We will be the TikTok of kicks!', build: null, implies: {shape: "Every post may need to reach thousands of followers.", data: "Posts, follows, and per-user feeds.", store: "Feeds force a fan-out choice and their own storage: another product entirely.", components: [], concepts: ["fan-out", "pub-sub"]} },
    { id: 'loyalty', title: 'Loyalty points', fr: 'earn and spend loyalty points', icon: 'gift', by: 'marketing', days: 9, kind: 'trap', boost: 0.04, says: 'Points! Badges! Tiers!', build: null, implies: {shape: "Points must never be awarded twice or lost.", data: "A ledger of point awards and redemptions.", store: "An append-only ledger with idempotent awards, fed by order events.", components: [], concepts: ["ledger", "idempotency", "pub-sub"]} },
    { id: 'mobile', title: 'Native mobile apps', fr: 'shop in native mobile apps', icon: 'phone', by: 'marketing', days: 16, kind: 'trap', boost: 0.05, says: 'Real brands have apps.', build: null, implies: {shape: "Two more clients to build, test and release through app stores.", data: "Same APIs, plus push notifications.", store: "Mostly client work; the API needs versioning so old app versions keep working.", components: [], concepts: ["cursor-pagination"]} },
    { id: 'chat', title: 'Live support chat', fr: 'chat live with support', icon: 'chat', by: 'ops', days: 10, kind: 'trap', boost: 0.02, says: 'Customers love a human touch.', build: null, implies: {shape: "Long-lived connections and live presence.", data: "Messages and who is online.", store: "A realtime service and a message store; plus people to answer the chats.", components: [], concepts: ["websockets"]} },
    { id: 'merchant', title: 'Merchant portal', fr: 'sell through a merchant portal', icon: 'store', by: 'ops', days: 10, kind: 'trap', boost: 0.0, says: 'Let other sellers list shoes too.', build: null, implies: {shape: "Other companies log in and manage their own listings.", data: "Sellers, their listings, payouts.", store: "Multi-tenancy: every query scoped to a seller, plus payouts. A marketplace is a different business.", components: [], concepts: ["multi-tenancy"]} },
    { id: 'cookies', title: 'Cookie consent', fr: 'accept or refuse cookies', icon: 'shield', by: 'legal', days: 2, kind: 'nice', boost: 0.0, says: 'We need consent for tracking cookies.', build: null, implies: {shape: "A banner and a record of what each visitor agreed to.", data: "Consent records.", store: "Consent is Evidence: store it immutably so you can prove it later.", components: [], concepts: ["ledger"]} }
  ],

  /* Questions live in the phase they belong to: functional ones in Scope,
     non-functional ones in Invest. Each costs questionDays. Some change the
     design; some only burn time. Nothing scolds you for skipping one: an
     unasked question just leaves the team working on an assumption. */
  questions: [
    { id: 'seller', who: 'ops', phase: 'scope', q: 'Are we the only seller?', world: 'seller' },
    { id: 'apps', who: 'marketing', phase: 'scope', q: 'Web or mobile apps first?', world: 'apps' },
    { id: 'logo', who: 'marketing', phase: 'scope', q: 'What color is the logo?', world: 'logo' },
    { id: 'lang', who: 'eng0', phase: 'scope', q: 'Which language do the engineers like?', world: 'lang' },
    { id: 'scale', who: 'marketing', phase: 'invest', q: 'How big are drop days?', world: 'drop' },
    { id: 'stale', who: 'customer', phase: 'invest', q: 'Can listings be a few seconds out of date?', world: 'consist' },
    { id: 'nines', who: 'ops', phase: 'invest', q: 'Can we have 99.99% uptime on everything?', world: 'nines' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many shoppers should we plan for, day to day and at a drop?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'How many people browse for every person who buys?', world: 'rw' }
  ],

  /* The world: facts rolled fresh for every game. Asking the matching question
     reveals them; not asking means guessing. The first option is the default
     used by test scenarios. Feature overrides apply whether or not you ask. */
  world: {
    apps: { label: 'Apps at launch', options: [
      { id: 'web', weight: 3, a: 'Mobile web first. Apps can wait.', effect: { notNeeded: ['mobile'] }, gain: 'Native apps are not needed at launch.' },
      { id: 'apps', weight: 2, a: 'Apps, definitely. Our drop buyers live in the app from the old store. No app, no drop.', effect: { needed: ['mobile'] }, gain: 'Native apps are a must for launch: ship them.',
        features: { mobile: { kind: 'core', boost: 0.15, missing: 0.2, missingWhy: 'No native apps: app-first drop buyers went elsewhere' } } }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 250000 }, note: 'The last funding round came in short' },
      { id: 'rush', weight: 1, level: { days: 48 }, note: 'The investor demo moved up' }
    ] },
    drop: { label: 'Drop size', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'About 10 times normal traffic for an hour, mostly browsing, then a rush to checkout.', effect: { reveal: 'drop', hints: ['browse|scale', 'checkout|scale', 'browse|latency'] }, gain: 'You know what scale to promise: 10x, not 3x or 30x.' },
      { id: 'soft', weight: 2, level: { dropX: 3 }, note: 'A soft first season: smaller drops', a: 'Small this season: about 3 times normal for an hour. The big collabs come next year.', effect: { reveal: 'drop', hints: ['browse|scale', 'checkout|scale', 'browse|latency'] }, gain: 'Drops are only 3x this season: no need to pay for 10x.',
        nfr: { 'browse|scale': { want: [1, 2], why: 'Drops are about 3x this season; 3x is enough, 10x is headroom.' }, 'checkout|scale': { want: [1, 2], why: 'Checkout rushes are small this season.' } } }
    ] },
    consist: { label: 'Freshness', options: [
      { id: 'listings', weight: 3, a: 'Yes. Only the stock count at checkout has to be exact.', effect: { hints: ['browse|consist', 'checkout|consist'] }, gain: 'Strong consistency only where it matters: checkout.' },
      { id: 'carts', weight: 2, a: 'Listings, yes. But carts must be exact: last season shoppers raged when items vanished at checkout.', effect: { hints: ['browse|consist', 'checkout|consist', 'cart|consist'] }, gain: 'Carts need strong consistency this time, as well as checkout.',
        nfr: { 'cart|consist': { want: [2], why: 'This season, shoppers expect carts that are exactly right.' } } }
    ] },
    logo: { label: 'Logo', options: [
      { id: 'orange', a: 'Orange. Why? Does that change the database?', effect: {} },
      { id: 'teal', a: 'Teal this week. Marketing is still arguing. Does it matter for the design?', effect: {} },
      { id: 'black', a: 'Black, like a box-fresh pair. Can we get back to the store now?', effect: {} }
    ] },
    lang: { label: 'Language', options: [
      { id: 'cs', a: 'C#, like always. The design does not care.', effect: {} },
      { id: 'cs2', a: 'C#. Someone suggested Rust once. We do not talk about it. The design does not care.', effect: {} }
    ] },
    nines: { label: 'Uptime', options: [
      { id: 'region', a: 'If you can pay for a second region. Can you?', effect: {} },
      { id: 'cfo', a: 'The CFO laughed for a full minute. Pick where it matters.', effect: {} }
    ] },
    seller: { label: 'Sellers at launch', options: [
      { id: 'solo', weight: 3, a: 'Yes. No marketplace at launch.', effect: { notNeeded: ['merchant'] }, gain: 'The merchant portal is not needed.' },
      { id: 'partners', weight: 2, a: 'No! Two partner boutiques bring a third of our stock. They need to list their own pairs.', effect: { needed: ['merchant'] }, gain: 'Partners need the merchant portal at launch: ship it.',
        features: { merchant: { kind: 'core', boost: 0.1, missing: 0.25, missingWhy: 'No merchant portal: partner stock never went on sale' } } }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 2e6, buyers: 300000, a: 'About 2 million shoppers a day. At a drop, around 300,000 people try to buy in the first ten minutes.', effect: { hints: ['checkout|scale', 'browse|scale'] }, gain: '2M DAU; 300,000 buyers in the first ten minutes of a drop.' },
      { id: 'mid', weight: 2, n: 500000, buyers: 60000, a: 'About 500,000 shoppers a day. At a drop, maybe 60,000 try to buy in the first ten minutes.', effect: { hints: ['checkout|scale', 'browse|scale'] }, gain: '500k DAU; 60,000 buyers in the first ten minutes of a drop.' }
    ] },
    rw: { label: 'Browsers to buyers', options: [
      { id: 'heavy', weight: 3, ratio: 50, a: 'About 50 people browse for every one who buys.', effect: { hints: ['browse|latency'] }, gain: 'Browsing outnumbers buying about 50 to 1: the catalog is the read path.' },
      { id: 'mid', weight: 2, ratio: 20, a: 'About 20 browsers for every buyer.', effect: { hints: ['browse|latency'] }, gain: 'Browsing outnumbers buying about 20 to 1.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives): do the math only where it decides something. */
  estimates: [
    { id: 'buys', ask: 'Buy attempts per second in the first minutes of a drop', unit: 'buys/s', uses: ['dau'],
      given: W => [`${SDT.num(W.dau.buyers)} people try to buy in the first ten minutes`, 'Ten minutes is 600 seconds'],
      value: W => W.dau.buyers / 600,
      slips: (W, t) => [W.dau.buyers / 86400, t * 10, t * 1000],
      how: ['Divide by the window the burst arrives in, not by a whole day.', '300,000 in 600 seconds is 500 a second.', 'Dividing by a day (86,400) makes a burst look 144 times smaller than it is.'],
      decision: { q: n => `At about ${SDT.num(n)} buy attempts a second on the same few pairs, how does checkout take stock? One hot database row manages roughly a few hundred locked updates a second.`,
        options: [{ id: 'direct', text: 'Each buy updates the stock row directly' }, { id: 'queue', text: 'Reserve stock first (an atomic counter or a queue), then check out' }],
        right: n => n > 200 ? 'queue' : 'direct',
        why: { direct: 'Hundreds of buyers a second on one row wait on its lock: checkouts time out, or stock oversells without it.', queue: 'Reserving first turns the rush into a line the database can keep up with.' } } },
    { id: 'catalog', ask: 'Memory for the whole catalog in a cache', unit: 'bytes', uses: [],
      given: W => ['About 50,000 products and sizes', 'Each cached product page: about 2 KB'],
      value: W => 50000 * 2000,
      how: ['Items times bytes each.', '50,000 times 2 KB is 100 MB.', 'A cache node has tens of gigabytes of memory.'],
      decision: { q: n => `At about ${SDT.bytes(n)}, how big a cache does the catalog need? One cache node has tens of gigabytes of memory.`,
        options: [{ id: 'one', text: 'One cache node holds all of it (with a replica)' }, { id: 'shard', text: 'Shard the catalog across several cache nodes' }],
        right: n => n < 20e9 ? 'one' : 'shard',
        why: { one: 'It all fits in one node many times over.', shard: 'Sharding a cache this small adds routing and cost for nothing.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'A cache in front of the store, a CDN at the edge, fewer hops.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at a peak.', deliver: 'CDN and cache for reads; a queue to absorb bursts of writes; a store that scales out.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works. 99.9% still allows about 43 minutes down a month.', deliver: 'A gateway, a queue in front of flaky partners, monitoring. 99.99% needs a second region.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every reader sees the latest write right away.', deliver: 'Strong: a relational store or strong reads, and no cache in front. Eventual: caches and replicas are fine.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether accepted data can ever be lost.', deliver: 'A replicated managed store; a queue so payments survive a partner outage.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'API Management in front of every service; a WAF at the edge for bots.' }
  ],
  risks: [
    { id: 'drop', icon: 'bolt', who: 'investor0', ask: 'Limited drops bring huge spikes. What can browsing and checkout take?', text: 'Limited drops bring huge spikes.', asked: 'scale', unknown: 'How big? Nobody has said yet.', cells: ['browse|scale', 'checkout|scale', 'browse|latency'] },
    { id: 'hot', icon: 'fire', who: 'investor1', ask: 'Hot pairs sell out in minutes. What do you promise about the last pair?', text: 'Hot pairs sell out in minutes.', cells: ['checkout|consist', 'checkout|durab'] },
    { id: 'pay', icon: 'lock', who: 'ceo', ask: 'We take payments. Who gets in, and how much abuse can we take?', text: 'We take payments, so security matters.', cells: ['checkout|security'] },
    { id: 'cart', icon: 'cart', who: 'investor0', ask: 'A cart that is down loses the sale. How often may it be down?', text: 'A cart that is down loses the sale.', cells: ['cart|avail'] },
    { id: 'search', icon: 'search', who: 'investor1', ask: 'Shoppers search before they buy. How fast, and how much traffic?', text: 'Shoppers search before they buy.', cells: ['search|latency', 'search|scale'] },
    { id: 'stale', icon: 'clock', who: 'investor1', ask: 'Do product pages have to be live to the second?', text: 'Listings change during drops.', asked: 'stale', cells: ['browse|consist'] },
    { id: 'uptime', icon: 'shield', who: 'investor0', ask: 'What about uptime across the store and order history?', text: 'Downtime costs sales and trust.', asked: 'nines', cells: ['browse|avail', 'checkout|avail', 'orders|avail'] }
  ],

  locked: { 'checkout|security': { min: 1, why: 'Payments: PCI rules apply even with a provider', soft: true } },
  nfrKey: [
    { cell: 'browse|latency', want: [1, 2], why: 'Browsing is the busiest path, so it needs a latency target.' },
    { cell: 'browse|scale', want: [2], why: 'Drops bring about 10x traffic, mostly browsing.' },
    { cell: 'checkout|scale', want: [1, 2], why: 'Everyone checks out at once after a drop.' },
    { cell: 'checkout|consist', want: [2], why: 'Inventory must be strongly consistent or you oversell.' },
    { cell: 'checkout|durab', want: [1, 2], why: 'An accepted order must never be lost.' },
    { cell: 'checkout|security', want: [1, 2], why: 'Payments are a target for bots and fraud.' },
    { cell: 'cart|avail', want: [1, 2], why: 'A cart that is down loses the sale.' },
    { cell: 'search|latency', want: [1], why: 'Typing should feel instant.' },
    { cell: 'browse|consist', bad: [2], why: 'Strong consistency on browsing is wasted money; slightly stale listings are fine until checkout.' }
  ],

  /* Entities: the blueprint table. Players pull nouns from the pitch, give
     each entity fields from a palette (traps sit next to real fields), link
     it to what it belongs to, and flag it contended or never-edited. A status
     field makes it a process. Data stories test the model; the API can only
     use what the model has. */
  entities: [
    { id: 'user', name: 'User', hint: 'Who shops', fields: ['email', 'name', 'shippingAddress', 'passwordHash', 'cardNumber', 'cartJson'], why: 'The shopper. Owns carts and orders.' },
    { id: 'product', name: 'Product', hint: 'A sneaker model', fields: ['name', 'brand', 'colorway', 'price', 'images', 'stockCount'], why: 'What the catalog shows. Mostly read, so it caches well.' },
    { id: 'sku', name: 'SKU (size)', hint: 'One product in one size', fields: ['size', 'barcode'], why: 'Sneakers sell by size. Carts, orders and stock point at a SKU, not the product.' },
    { id: 'inventory', name: 'Inventory', hint: 'Pairs left of one size', fields: ['onHand', 'reserved', 'version'], why: 'The stock count. On a drop, thousands race for it: contended.' },
    { id: 'drop', name: 'Drop', hint: 'A timed, limited release', fields: ['startsAt', 'perPersonLimit', 'status', 'quantity'], why: 'It opens on a schedule and moves through states: a process.' },
    { id: 'cart', name: 'Cart', optional: true, hint: 'A shopper\'s cart', fields: ['updatedAt'], why: 'Optional: a Cart can hold the CartItems. Tying CartItems straight to the User works too.' },
    { id: 'cartitem', name: 'CartItem', line: true, hint: 'A size in someone\'s cart', fields: ['quantity', 'addedAt', 'price'], why: 'A line between a cart (or shopper) and a SKU: the quantity lives on the line.' },
    { id: 'order', name: 'Order', hint: 'Placed, paid, shipped', fields: ['status', 'total', 'shippingAddress', 'idempotencyKey', 'createdAt', 'items', 'cardNumber'], why: 'It has a lifecycle with rules for each step: a status field makes it a process.' },
    { id: 'orderitem', name: 'OrderItem', line: true, hint: 'One line of the receipt', fields: ['quantity', 'unitPrice'], why: 'What was sold at what price, frozen. Never edited.',
      history: { q: 'Prices change after a sale, and refunds look back at what was paid. Can this line change later?', one: { label: 'It can be edited', note: 'Fixes overwrite it. Old receipts may no longer match what was charged.' }, each: { label: 'Frozen once written', note: 'A record: never edited. Corrections are new rows.' } } },
    { id: 'payment', name: 'Payment', hint: 'Charging the shopper\'s card', fields: ['amount', 'result', 'providerRef', 'attemptedAt', 'cardNumber'], why: 'Cards get declined and phones retry. Keep a row for every try, never edited, so you can prove what happened.',
      history: { q: 'A card can be declined, then retried. A flaky phone can send the same charge twice. Do you keep one row and update it, or add a row for every try?', one: { label: 'One row, updated', name: 'Payment', note: 'The last try overwrites the earlier ones. If someone is charged twice, there is no trail.' }, each: { label: 'A row per try', name: 'PaymentAttempt', note: 'Every try is kept and never edited: evidence you can show a shopper, a bank or an auditor.' } } },
    { id: 'shipment', name: 'Shipment', hint: 'Where the box is', fields: ['carrier', 'trackingNumber', 'status', 'events'], why: 'Label made, in transit, delivered: a process.' },
    { id: 'outbox', name: 'OutboxEvent', hint: 'An event saved with the change, sent later', fields: ['type', 'payload', 'sentAt', 'createdAt'], why: 'Saved in the same transaction as the order, then published. No emails for orders that never saved, and none lost.' },
    { id: 'wishitem', name: 'WishlistItem', line: true, hint: 'A heart on a sneaker', fields: ['addedAt'], why: 'Links a shopper to a product.' },
    { id: 'review', name: 'Review', hint: 'Stars and words', fields: ['stars', 'text', 'createdAt'], why: 'A shopper rates a product.' },
    { id: 'category', name: 'Category', extra: true, hint: 'Running, basketball…', fields: ['name'], why: 'Nice to have, but nothing at launch needs it. A field on Product would do.' },
    { id: 'coupon', name: 'Coupon', extra: true, hint: 'Discount codes', fields: ['code', 'percentOff'], why: 'No requirement asks for discounts. Extra work.' },
    { id: 'website', name: 'Website', decoy: true, hint: 'Where shoppers shop', why: 'The website is the UI, not data.' },
    { id: 'database', name: 'Database', decoy: true, hint: 'Where data lives', why: 'A database stores entities; it is not one.' },
    { id: 'button', name: 'BuyButton', decoy: true, hint: 'What shoppers tap', why: 'A button is UI. What it does is an API call.' },
    { id: 'size', name: 'ShoeSize', decoy: true, hint: 'US 4 to 15', why: 'A size is a field on the SKU, not an entity.' }
  ],
  /* Nouns as players hear them, and where from. */
  /* What people said, as the player reads it in Entities (Game focus). Every noun
     word above must appear in at least one line; card lines show only when that
     functional requirement is above the line. */
  heard: [
    { who: 'ceo', src: 'brief', text: 'We sell sneakers online. A shopper picks a sneaker, picks a size and places an order. Limited drops sell out in minutes, so the website shows how many pairs left of each size.' },
    { who: 'customer', src: 'cards', fid: 'cart', text: 'I want to put an item in my cart and keep looking.' },
    { who: 'customer', src: 'cards', fid: 'checkout', text: 'Hit the buy button, take my payment, done.' },
    { who: 'customer', src: 'cards', fid: 'orders', text: 'Tell me where my parcel is.' },
    { who: 'ops', src: 'cards', fid: 'notify', text: 'Send a message the moment a parcel ships.' },
    { who: 'marketing', src: 'cards', fid: 'reviews', text: 'Let shoppers leave a review on every sneaker.' },
    { who: 'eng1', src: 'tech', text: 'We will need a database, and maybe an outbox so no event gets lost.' },
    { who: 'marketing', src: 'idea', text: 'What about a category page, and a coupon for first orders?' }
  ],
  nouns: [
    { word: 'shopper', ent: 'user', src: 'brief' }, { word: 'sneaker', ent: 'product', src: 'brief' }, { word: 'size', ent: 'sku', src: 'brief' },
    { word: 'size', ent: 'size', src: 'brief', alt: true }, { word: 'pairs left', ent: 'inventory', src: 'brief' }, { word: 'drop', ent: 'drop', src: 'brief' },
    { word: 'order', ent: 'order', src: 'brief' }, { word: 'website', ent: 'website', src: 'brief' }, { word: 'database', ent: 'database', src: 'tech' }, { word: 'outbox', ent: 'outbox', src: 'tech' },
    { word: 'cart', ent: 'cart', src: 'cards' }, { word: 'payment', ent: 'payment', src: 'cards' },
    /* "Item" is what people say, but it is not a thing of its own: it is one
       line in a list (a cart, an order). It teaches the line-item move. */
    { word: 'item', src: 'cards', line: true, lists: ['cart', 'order'], of: 'sku', makes: ['cartitem', 'orderitem'] },
    { word: 'parcel', ent: 'shipment', src: 'cards' }, { word: 'buy button', ent: 'button', src: 'cards' },
    { word: 'review', ent: 'review', src: 'cards' }, { word: 'category', ent: 'category', src: 'idea' }, { word: 'coupon', ent: 'coupon', src: 'idea' }
  ],
  /* Table names as you would write them at the whiteboard: lowercase, plural. */
  tables: { outbox: 'outbox', user: 'users', product: 'products', sku: 'skus', inventory: 'inventory', drop: 'drops', cart: 'carts', cartitem: 'cart_items', order: 'orders', orderitem: 'order_items', payment: 'payments', shipment: 'shipments', wishitem: 'wishlist_items', review: 'reviews', category: 'categories', coupon: 'coupons' },
  /* Line items: what a many-to-many pair becomes. Nobody says "OrderItem" in a
     pitch; it appears when an Order has many SKUs and a SKU is in many Orders. */
  lines: [
    { pair: ['order', 'sku'], ent: 'orderitem', lives: 'the quantity, and the price paid' },
    { pair: ['user', 'sku'], ent: 'cartitem', lives: 'the quantity' },
    { pair: ['cart', 'sku'], ent: 'cartitem', lives: 'the quantity' },
    { pair: ['user', 'product'], ent: 'wishitem', lives: 'when it was hearted' }
  ],
  /* Field traps: what goes wrong if you store this. */
  fieldTraps: {
    cardNumber: { why: 'Storing card numbers puts you in PCI scope. The provider keeps them.', penalty: { cost: 50000, rep: 0.05, label: 'Stored card numbers: compliance fine' } },
    cartJson: { why: 'A whole cart in one field: every add rewrites it, and two tabs overwrite each other.', penalty: { rep: 0.03, label: 'Carts lost items when two tabs were open' } },
    stockCount: { why: 'One stock number per product cannot tell size 9 from size 10.' },
    items: { why: 'A list stuffed in one field: you cannot query it or freeze a price per line.' }
  },
  /* Design calls (Game focus): the few yes/no decisions per entity that change
     how the system behaves. Routine fields are added for you. A yes adds the
     field or flag. Each side states its impact in neutral terms; the game
     never says which is right. `trap` is for tests and review only. */
  calls: {
    user: [
      { id: 'card', q: 'Save card numbers so repeat checkout is one tap?', yes: { f: 'cardNumber' }, trap: true, ifYes: 'Adds card_number to users. Your database then holds card data, so card-security rules (PCI) apply to it.', ifNo: 'The payment provider keeps card details; returning shoppers use the provider\'s saved card or type it again.' },
      { id: 'cartjson', q: 'Keep the whole cart as one JSON field on the shopper?', yes: { f: 'cartJson' }, trap: true, ifYes: 'Adds cart_json to users. Every change rewrites the whole cart in one write; no cart table to join.', ifNo: 'Cart lines live in their own rows.' }
    ],
    product: [{ id: 'stock', q: 'Keep a stock count on Product too?', yes: { f: 'stockCount' }, trap: true, ifYes: 'Adds stock_count to products: one number per sneaker, shared by all its sizes. Showing it needs no join.', ifNo: 'Stock is kept only per size; a product\'s total means adding up its sizes.' }],
    inventory: [{ id: 'race', q: 'Will many shoppers update the same stock rows at the same moment?', yes: { flag: 'contended', f: 'version' }, ifYes: 'Marked contended, with a version column. Each stock update checks the version and retries if someone changed the row first: a little more code and an extra retry under load.', ifNo: 'Stock updates write the new count directly: simpler, with no version check.' }],
    drop: [
      { id: 'limit', q: 'Cap how many pairs one person can buy?', yes: { f: 'perPersonLimit' }, ifYes: 'Adds per_person_limit to drops; checkout counts what the shopper already bought.', ifNo: 'Anyone can buy as many pairs as are left.' },
      { id: 'stages', q: 'Does a drop move through stages (scheduled, live, sold out)?', yes: { f: 'status' }, ifYes: 'Adds a status column: the drop becomes a process, with rules for moving between states.', ifNo: 'A drop is plain data with a start time.' }
    ],
    order: [
      { id: 'items', q: 'Store the items as a list inside the order?', yes: { f: 'items' }, trap: true, ifYes: 'Adds an items list to each order row: one write per order, no order-lines table.', ifNo: 'Each line of an order is its own row.' },
      { id: 'stages', q: 'Does an order move through stages (placed, paid, shipped)?', yes: { f: 'status' }, ifYes: 'Adds a status column: the order becomes a process, with rules for moving between states (and for ones that stall).', ifNo: 'An order is written once; nothing records where it is in its life.' },
      { id: 'idem', q: 'Should repeating the same create request return the same order?', yes: { f: 'idempotencyKey' }, ifYes: 'Adds a unique idempotency_key column. The app sends a key; a key already seen returns the existing order. Apps and the API must both carry it.', ifNo: 'Every create request makes a new order.' },
      { id: 'card', q: 'Keep the card number on the order for refunds?', yes: { f: 'cardNumber' }, trap: true, ifYes: 'Adds card_number to orders. Your database then holds card data, so card-security rules (PCI) apply to it.', ifNo: 'Refunds go through the payment provider, using its own reference.' }
    ],
    orderitem: [{ id: 'price', q: 'Keep the price on each line?', yes: { f: 'unitPrice' }, ifYes: 'Adds unit_price to each line: the price at that moment, separate from the product\'s current price.', ifNo: 'A line points at the SKU; its price is read from the product when needed.' }],
    payment: [
      { id: 'card', q: 'Keep the card number with each payment?', yes: { f: 'cardNumber' }, trap: true, ifYes: 'Adds card_number to payments. Your database then holds card data, so card-security rules (PCI) apply to it.', ifNo: 'The provider holds the card; you keep only what it sends back.' },
      { id: 'ref', q: 'Keep the payment provider\'s id for each charge?', yes: { f: 'providerRef' }, ifYes: 'Adds provider_ref to payments: the provider\'s id for that charge, to look it up or refund it later.', ifNo: 'Payments are matched to the provider\'s records by amount and time.' }
    ],
    shipment: [{ id: 'stages', q: 'Does a shipment move through stages (label made, in transit, delivered)?', yes: { f: 'status' }, ifYes: 'Adds a status column: the shipment becomes a process; carrier updates move it along.', ifNo: 'A shipment is plain data: a carrier and a tracking number.' }],
    outbox: [{ id: 'add', q: 'Are events only ever added, never changed?', yes: { flag: 'appendOnly' }, ifYes: 'Marked never edited: rows are only added; the sender only stamps sent_at.', ifNo: 'Event rows can be updated or deleted like any other row.' }]
  },
  /* The model a senior engineer would draw. */
  modelRef: {
    user: { fields: ['email', 'name', 'shippingAddress'] },
    product: { fields: ['name', 'brand', 'colorway', 'price', 'images'] },
    sku: { fields: ['size'], links: ['product'] },
    inventory: { fields: ['onHand', 'reserved', 'version'], links: ['sku'], flags: { contended: true } },
    drop: { fields: ['startsAt', 'perPersonLimit', 'status'], links: ['product'] },
    cartitem: { fields: ['quantity'], links: ['user', 'sku'] },
    order: { fields: ['status', 'total', 'shippingAddress', 'idempotencyKey', 'createdAt'], links: ['user'] },
    orderitem: { fields: ['quantity', 'unitPrice'], links: ['order', 'sku'], flags: { appendOnly: true } },
    payment: { fields: ['amount', 'result', 'providerRef'], links: ['order'], flags: { appendOnly: true } },
    shipment: { fields: ['carrier', 'trackingNumber', 'status'], links: ['order'] },
    outbox: { fields: ['type', 'payload', 'sentAt'], links: ['order'], flags: { appendOnly: true } },
    wishitem: { fields: ['addedAt'], links: ['user', 'product'] },
    review: { fields: ['stars', 'text'], links: ['user', 'product'] }
  },
  /* Data stories: concrete moments the model must handle. A need is
     { e } exists, { e, f } has field, { e, link } belongs to, { e, flag },
     or { no: [e, f] } must not store that. */
  stories: [
    { id: 'sizes', win: 'Sam: Size 10, in stock. Ordered!', lose: "Sam: It says size 10 is sold out. It isn't. Is it?", payoff: 'Size 9 sold out while size 10 kept selling: stock per SKU did that.', fids: ['browse', 'cart', 'checkout'], who: 'customer', title: 'Size 9 sells out. Size 10 is still in stock.',
      needs: [{ e: 'sku', link: 'product' }, { e: 'inventory', link: 'sku' }, { no: ['product', 'stockCount'] }], fix: 'A SKU per size, and Inventory per SKU.',
      fail: { rep: 0.06, cost: 15000, label: 'Wrong sizes sold and shipped' } },
    { id: 'cart', win: 'Sam: Closed the app, came back, my size 10 was still there.', lose: 'Sam: My cart is empty again?!', payoff: 'Carts survived closed apps and second tabs.', fids: ['cart'], who: 'customer', title: 'Sam adds size 10 to his cart and closes the app.',
      needs: [{ any: [[{ e: 'cartitem', link: 'user' }], [{ e: 'cartitem', link: 'cart' }, { e: 'cart', link: 'user' }]] }, { e: 'cartitem', link: 'sku' }, { e: 'cartitem', f: 'quantity' }, { no: ['user', 'cartJson'] }], fix: 'A CartItem line between the shopper (or their Cart) and the SKU, with a quantity.', breaks: 'cart' },
    { id: 'abandoned', win: 'Mia walked away. Ten minutes later her pair went back on sale.', lose: 'Mia walked away, and her pair stayed locked forever.', payoff: 'Abandoned checkouts gave their stock back on their own.', fids: ['checkout'], who: 'customer', title: 'Mia starts checkout, then walks away.',
      needs: [{ e: 'order', f: 'status' }], fix: 'A status on Order, so an abandoned one can expire and give its stock back.' },
    { id: 'lastpair', win: 'Two fans, one pair. Exactly one of them got it.', lose: 'Two fans, one pair. Both got a confirmation email.', payoff: 'Exactly the right number of pairs sold. Not one more.', fids: ['checkout'], who: 'customer', title: 'Two fans tap Buy on the last pair at the same instant.',
      needs: [{ e: 'inventory', flag: 'contended' }, { e: 'inventory', f: 'version' }], fix: 'Mark Inventory contended and give it a version, so only one update wins.' },
    { id: 'price', win: 'Mia: My receipt still says $180. Good.', lose: 'Mia: My receipt changed to the sale price?', payoff: 'Prices dropped, and every old receipt stayed true.', fids: ['checkout', 'orders'], who: 'customer', title: 'The price drops a week after Mia\'s order.',
      needs: [{ e: 'orderitem', link: 'order' }, { e: 'orderitem', link: 'sku' }, { e: 'orderitem', f: 'unitPrice' }, { no: ['order', 'items'] }], fix: 'OrderItem rows with the unitPrice paid, frozen.',
      fail: { rep: 0.04, cost: 12000, label: 'Old receipts changed: refund disputes' } },
    { id: 'retry', win: 'Mia: Charged once. Phew.', lose: 'Mia: I was charged twice!', payoff: 'Phones retried; nobody paid twice.', fids: ['checkout'], who: 'customer', title: 'Mia\'s phone loses signal and retries the payment.',
      needs: [{ e: 'payment', link: 'order' }, { e: 'payment', flag: 'appendOnly' }, { e: 'payment', f: 'providerRef' }, { e: 'order', f: 'idempotencyKey' }], fix: 'Keep a payment row for every try (PaymentAttempt) with the provider\'s reference, and an idempotency key on the Order.',
      fail: { rep: 0.04, cost: 15000, label: 'Double charges to untangle by hand' } },
    { id: 'audit', win: 'Lee (Legal): Every cent, accounted for.', lose: 'Lee (Legal): This record was edited. When? By whom?', payoff: 'The auditors left early, smiling.', fids: ['checkout'], who: 'legal', title: 'Accounting asks exactly what Mia paid in March.',
      needs: [{ e: 'orderitem', flag: 'appendOnly' }, { e: 'payment', flag: 'appendOnly' }], fix: 'Receipt lines and payment attempts are never edited, only added.',
      fail: { cost: 8000, label: 'Audit found edited money records' } },
    { id: 'track', win: 'Kai: In transit, arriving Thursday. Nice.', lose: 'Kai: Where is my box?', payoff: 'Where-is-my-order emails nearly vanished.', fids: ['orders'], who: 'customer', title: 'Kai asks where his box is.',
      needs: [{ e: 'shipment', link: 'order' }, { e: 'shipment', f: 'trackingNumber' }, { e: 'shipment', f: 'status' }], fix: 'A Shipment per order, with a tracking number and a status.',
      fail: { rep: 0.03, cost: 6000, label: 'Where-is-my-order tickets piled up' } },
    { id: 'drop', win: 'Max (Marketing): 10:00 sharp, one pair each. Fair and square.', lose: 'Max (Marketing): The bots got in before we opened!', payoff: 'The drop opened at 10:00 sharp and every fan had a fair shot.', fids: ['browse', 'checkout'], who: 'marketing', title: 'A limited drop opens at 10:00. One pair per person.',
      needs: [{ e: 'drop', link: 'product' }, { e: 'drop', f: 'startsAt' }, { e: 'drop', f: 'perPersonLimit' }], fix: 'A Drop with a start time and a per-person limit.',
      fail: { rep: 0.06, cost: 10000, label: 'Drop opened early; bots took every pair' } },
    { id: 'pci', win: 'Lee (Legal): No card numbers anywhere. Love it.', lose: 'Lee (Legal): Card numbers? In OUR database?', payoff: 'No card numbers stored: the security audit took ten minutes.', fids: ['checkout'], who: 'legal', title: 'A security auditor reads what you store.',
      needs: [{ no: ['user', 'cardNumber'] }, { no: ['order', 'cardNumber'] }, { no: ['payment', 'cardNumber'] }], fix: 'Never store card numbers. Keep the provider\'s reference instead.' },
    { id: 'outbox', win: "Kai: The email came the second my box shipped. Just one.", lose: "Kai: Two 'it shipped!' emails... for an order that got cancelled?", payoff: 'Every shipped order sent exactly one email, even when the email service hiccuped.', fids: ['notify'], who: 'customer', title: 'The order saves, and the email service is down for a minute.',
      needs: [{ e: 'outbox', link: 'order' }, { e: 'outbox', f: 'sentAt' }, { e: 'shipment', f: 'status' }], fix: 'An OutboxEvent saved with the order, marked sent once published.',
      fail: { rep: 0.03, cost: 5000, label: 'Ghost and missing shipping emails' } },
    { id: 'wishlist', win: "Ava: Hearted. I'll be back on payday.", lose: "Ava: My heart didn't save.", payoff: 'Wishlists brought shoppers back on payday.', fids: ['wishlist'], who: 'customer', title: 'Ava hearts a sneaker to buy later.',
      needs: [{ e: 'wishitem', link: 'user' }, { e: 'wishitem', link: 'product' }], fix: 'WishlistItem belongs to the User and the Product.', breaks: 'wishlist' },
    { id: 'reviews', win: 'Kai: Four stars, posted.', lose: 'Kai: My review vanished.', payoff: 'Reviews piled up and sold pairs for you.', fids: ['reviews'], who: 'customer', title: 'Kai gives his pair four stars.',
      needs: [{ e: 'review', link: 'user' }, { e: 'review', link: 'product' }, { e: 'review', f: 'stars' }], fix: 'Review belongs to the User and the Product, with stars.', breaks: 'reviews' }
  ],
  /* Paying the team to check the model or the API before building. */
  presets: { good: 'good', bad: 'bad' },   // developer portal: designs for the steps before a jump
  validate: { cost: 1500, days: 0.25, one: { cost: 250, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 500, days: 0.1 } },
  // tuning: { pen: 1, bar: 1, cash: 1 },   // optional baseline under the developer difficulty dial
  needs: {
    browse: ['product', 'sku', 'drop'], search: ['product'], cart: ['user', 'sku', 'cartitem'],
    checkout: ['user', 'sku', 'inventory', 'drop', 'order', 'orderitem', 'payment'], orders: ['order', 'orderitem', 'shipment'],
    notify: ['order', 'shipment', 'outbox'],
    wishlist: ['user', 'product', 'wishitem'], reviews: ['user', 'product', 'review']
  },

  /* API workbench. Players build any endpoints they like. Each requirement
     needs some operations; an endpoint serves an operation if its shape fits
     (lenient: a sensible design works, the review points out conventions).
     Gaps break features or open holes that launch day finds. */
  api: {
    epDays: 0.5,          // build time per endpoint
    /* Public API style. REST: resources and verbs, cacheable at the edge.
       RPC (gRPC): typed methods generated from one contract, quicker to
       build, but every call is a POST over HTTP/2: CDNs cannot cache reads,
       and browsers need a gateway that translates (gRPC-Web). */
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'ShopService', names: { user: 'User', product: 'Product', sku: 'Sku', inventory: 'Inventory', drop: 'Drop', cartitem: 'CartItem', order: 'Order', orderitem: 'OrderItem', payment: 'Payment', shipment: 'Shipment', wishitem: 'WishlistItem', review: 'Review' } }
    },
    epUpkeep: 0.05,       // engineer-days per week per endpoint after launch
    resources: { user: 'users', product: 'products', sku: 'skus', inventory: 'inventory', drop: 'drops', cartitem: 'cart/items', order: 'orders', orderitem: 'items', payment: 'payments', shipment: 'shipment', wishitem: 'wishlist', review: 'reviews' },
    parents: { me: '/me', product: '/products/{id}', order: '/orders/{id}', user: '/users/{userId}' },
    traps: {
      price: { penalty: { cost: 25000, label: 'Carts with faked prices' }, why: 'The server sets prices. A price from the client can be faked.' },
      total: { penalty: { cost: 40000, label: 'Sneakers sold for a penny' }, why: 'Someone will send a total of $0.01. The server prices the cart.' },
      userId: { penalty: { rep: 0.04, label: 'Pranksters act as other people' }, why: 'Identity comes from the sign-in token, never the request.' }
    },
    ops: [
      { id: 'listProducts', peak: 1, touch: { r: ['product', 'drop'] }, fid: 'browse', need: 'Shoppers scroll the catalog', read: true, list: true, public: true, match: [{ res: 'product', byId: false }], call: 'GET /products?cursor=…' },
      { id: 'getProduct', peak: 1, touch: { r: ['product', 'sku', 'drop'] }, fid: 'browse', need: 'Shoppers open one sneaker and see its sizes', read: true, public: true, match: [{ res: 'product', byId: true }, { res: 'sku', parent: 'product' }], call: 'GET /products/{id}' },
      { id: 'searchProducts', peak: 1, touch: { r: ['product'] }, fid: 'search', need: 'Shoppers search by name', read: true, list: true, public: true, match: [{ res: 'product', byId: false, q: true }], call: 'GET /products?q=…&cursor=…' },
      { id: 'addToCart', peak: 0.5, touch: { w: ['cartitem'], r: ['sku'] }, fid: 'cart', need: 'Shoppers put a size in their cart', read: false, own: true, match: [{ res: 'cartitem' }], body: ['skuId'], call: 'POST /me/cart/items' },
      { id: 'viewCart', peak: 0.5, touch: { r: ['cartitem', 'sku'] }, fid: 'cart', need: 'Shoppers see their cart', read: true, own: true, match: [{ res: 'cartitem', byId: false }], call: 'GET /me/cart/items' },
      { id: 'placeOrder', peak: 1, touch: { w: ['order', 'orderitem', 'payment'], u: ['inventory'], r: ['drop'] }, fid: 'checkout', need: 'Shoppers pay and place an order', read: false, own: true, money: true, match: [{ res: 'order', byId: false }], codes: [409], call: 'POST /orders' },
      { id: 'listOrders', peak: 0.2, touch: { r: ['order'] }, fid: 'orders', need: 'Shoppers see their past orders', read: true, list: true, own: true, match: [{ res: 'order', byId: false }], call: 'GET /me/orders?cursor=…' },
      { id: 'getOrder', peak: 0.2, touch: { r: ['order', 'orderitem', 'shipment'] }, fid: 'orders', need: 'Shoppers track one order', read: true, own: true, match: [{ res: 'order', byId: true }, { res: 'shipment', parent: 'order' }], call: 'GET /orders/{id}' },
      { id: 'addWish', peak: 0.2, touch: { w: ['wishitem'] }, fid: 'wishlist', need: 'Shoppers heart a sneaker', read: false, own: true, match: [{ res: 'wishitem' }], body: ['productId'], call: 'PUT /me/wishlist/{productId}' },
      { id: 'listWish', peak: 0.2, touch: { r: ['wishitem'] }, fid: 'wishlist', need: 'Shoppers see their wishlist', read: true, own: true, match: [{ res: 'wishitem', byId: false }], call: 'GET /me/wishlist' },
      { id: 'addReview', peak: 0.1, touch: { w: ['review'] }, fid: 'reviews', need: 'Shoppers rate a sneaker', read: false, own: true, match: [{ res: 'review' }], body: ['stars'], call: 'POST /products/{id}/reviews' },
      { id: 'listReviews', peak: 0.5, touch: { r: ['review'] }, fid: 'reviews', need: 'Shoppers read reviews', read: true, list: true, public: true, match: [{ res: 'review', byId: false }], call: 'GET /products/{id}/reviews?cursor=…' }
    ],
    /* A clean API used by test scenarios and as the comparison in Review. */
    reference: [
      { fid: 'browse', verb: 'GET', res: 'product', page: 'cursor', codes: [200] },
      { fid: 'browse', verb: 'GET', res: 'product', byId: true, codes: [200, 404] },
      { fid: 'search', verb: 'GET', res: 'product', q: true, page: 'cursor', rate: true, codes: [200, 429] },
      { fid: 'cart', verb: 'POST', parent: 'me', res: 'cartitem', auth: true, body: ['skuId', 'quantity'], codes: [201, 400, 401] },
      { fid: 'cart', verb: 'GET', parent: 'me', res: 'cartitem', auth: true, codes: [200, 401] },
      { fid: 'checkout', verb: 'POST', res: 'order', auth: true, idem: true, rate: true, body: ['shippingAddress'], codes: [201, 202, 401, 409, 429] },
      { fid: 'orders', verb: 'GET', parent: 'me', res: 'order', auth: true, page: 'cursor', codes: [200, 401] },
      { fid: 'orders', verb: 'GET', res: 'order', byId: true, auth: true, codes: [200, 401, 404] },
      { fid: 'wishlist', verb: 'PUT', parent: 'me', res: 'wishitem', byId: true, auth: true, body: ['productId'], codes: [204, 401] },
      { fid: 'wishlist', verb: 'GET', parent: 'me', res: 'wishitem', auth: true, codes: [200, 401] },
      { fid: 'reviews', verb: 'POST', parent: 'product', res: 'review', auth: true, body: ['stars', 'text'], codes: [201, 400, 401] },
      { fid: 'reviews', verb: 'GET', parent: 'product', res: 'review', page: 'cursor', codes: [200] }
    ],
    /* Every shortcut, for the "bad API" scenario. */
    bad: [
      { fid: 'browse', verb: 'GET', res: 'product', codes: [200] },
      { fid: 'browse', verb: 'GET', res: 'product', byId: true, codes: [200] },
      { fid: 'search', verb: 'POST', res: 'product', q: true, codes: [200] },
      { fid: 'cart', verb: 'POST', parent: 'user', res: 'cartitem', body: ['skuId', 'quantity', 'price', 'userId'], codes: [200] },
      { fid: 'cart', verb: 'GET', parent: 'user', res: 'cartitem', codes: [200] },
      { fid: 'checkout', verb: 'POST', res: 'order', auth: true, body: ['shippingAddress', 'total'], codes: [200] },
      { fid: 'orders', verb: 'GET', parent: 'user', res: 'order', codes: [200] },
      { fid: 'orders', verb: 'GET', res: 'order', byId: true, codes: [200] }
    ]
  },

  journeys: [
    { who: 'customer', name: 'Sam', goal: 'buys a pair', steps: ['browse', 'cart', 'checkout'], win: 'Got my 10s. Took ninety seconds.', lose: 'I wanted to buy. Your app would not let me.', meh: 'Got my 10s. Hope I only paid once?' },
    { who: 'customer', name: 'Ava', goal: 'finds size 9 fast', steps: ['search|browse', 'cart', 'checkout'], win: 'Typed "dunk 9", bought it. Done.', lose: 'Found my size, then hit a wall. Bought elsewhere.', meh: 'Bought it. That felt shakier than it should.' },
    { who: 'customer', name: 'Kai', goal: 'tracks a parcel', steps: ['orders'], win: 'Out for delivery. Love that.', lose: 'Where is my parcel? The app has no idea.', meh: 'Found it. Wait, whose order was that?' }
  ],

  grid: { cols: 10, rows: 6 },
  fixed: [
    { id: 'internet', kind: 'internet', c: 0, r: 1 },
    { id: 'payment', kind: 'payment', c: 6, r: 2 }
  ],
  shop: ['edge', 'gateway', 'svc-catalog', 'svc-cart', 'svc-order', 'sql', 'nosql', 'searchidx', 'cache', 'queue', 'topic', 'worker', 'monitor'],
  /* Extra buildings the reference city adds when a feature is in scope. */
  layoutAdds: { notify: { items: [['t', 'topic', 4, 2], ['w', 'worker', 6, 3]], roads: [['ord', 't'], ['t', 'w']] } },

  quickSpike: { x: 3, hits: ['browse', 'checkout'], title: 'Launch-day buzz: 3x normal traffic' },
  incidents: [
    SDT.events.spike({ id: 'drop', affects: ['edge', 'cache', 'svc-catalog', 'queue', 'svc-order'], tests: 'scale', hits: ['browse', 'checkout'], rep: 0.15, hotfix: { label: 'Add a cache and CDN in front of the catalog', cost: 18000, lag: 3, kind: 'infra', early: 'Half a day on non-functional requirements and two buildings in the high-level design' }, title: 'Drop day: a traffic spike', icon: 'bolt', atRisk: 30, paths: [{ fid: 'browse', label: 'browsing', hint: '(a CDN and a cache take load off; scaling it in the deep dives adds capacity)' }, { fid: 'checkout', label: 'checkout', hint: '(a queue absorbs the rush; scaling it in the deep dives adds capacity)' }], fix: 'Read traffic hits the CDN and cache; writes queue up instead of timing out.' }),
    SDT.events.stories({ id: 'oversell', affects: ['svc-order', 'sql', 'nosql'], kind: 'works', tests: 'consist', hits: ['checkout'], rep: 0.12, hotfix: { label: 'Version-checked stock updates and expiring holds', cost: 22000, lag: 6, kind: 'data', early: 'A contended flag and a version field on the blueprint table' }, title: 'Hot release: 5,000 fans, 300 pairs', icon: 'fire', atRisk: 20, stories: [{ story: 'lastpair', why: 'Inventory is not marked contended with a version, so two buyers can both win the last pair' }, { story: 'abandoned', why: 'Order has no status, so abandoned checkouts never give their stock back' }], strong: { fid: 'checkout', why: 'checkout data is not strongly consistent' }, fix: 'A conditional update on contended inventory sells exactly 300 pairs.' }),
    SDT.events.abuse({ id: 'bots', affects: ['edge', 'gateway'], tests: 'security', hits: ['checkout'], rep: 0.10, hotfix: { label: 'WAF rules and a rate limit on placing orders', cost: 8000, lag: 2, kind: 'infra', early: 'A rate-limit chip in the API step, a Front Door in Build' }, title: 'Bot swarm at checkout', icon: 'bug', atRisk: 15, op: 'placeOrder', waf: true, whys: { open: 'services are open to the internet with no gateway', noLimit: 'no WAF at the edge and no rate limit on placing orders', other: 'no WAF at the edge' }, fix: 'The WAF and a rate limit on placing orders turn bots away.' }),
    { id: 'slowpay', affects: ['payment', 'queue', 'svc-order'], tests: 'latency', hits: ['checkout'], rep: 0.08, hotfix: { label: 'Move payments onto a queue', cost: 16000, lag: 5, kind: 'infra', early: 'One queue and two roads in Build' }, title: 'Payment provider slows to 8 seconds', icon: 'clock', atRisk: 15, test: ctx => {
        if (!ctx.inScope('checkout')) return { ok: true, why: '', fix: 'No checkout, no payments.' };
        return { ok: ctx.ev.queuedPayments, why: 'checkout waits on the provider while users stare at a spinner', fix: 'Payments sit on a queue; shoppers get a 202 and an email.' };
      } },
    { id: 'emaildown', tests: 'durab', fids: ['notify'], rep: 0.05, hotfix: { label: 'Publish through a topic instead of calling the worker', cost: 6000, lag: 3, kind: 'infra', early: 'A topic between the order service and the worker' }, title: 'The email service is down for 20 minutes', icon: 'chat', atRisk: 8, test: ctx => {
        const m = ctx.ev.metrics.notify;
        if (!m || !m.working) return { ok: true, why: '', fix: 'No shipping emails, nothing to break.' };
        return { ok: m.notifyVia === 'topic' || m.notifyVia === 'queue', partial: false, why: 'Order service calls the email worker directly, so shipping updates wait on it and time out', fix: 'Events wait on the topic until the worker is back; nobody waits on email.' };
      } },
    SDT.events.apiFlag({ id: 'retry', affects: ['gateway', 'svc-order'], kind: 'works', hits: ['checkout'], rep: 0.06, perDay: { cost: 900, label: 'Double charges: refunds and chargeback fees', quote: 'Mia: I was charged twice! I want my money back, and I am telling everyone.' }, hotfix: { label: 'Idempotency keys: API v2 plus a phone app update', cost: 28000, lag: 9, kind: 'contract', early: 'One chip (Idempotency-Key) in the API step', why: 'Shipped phone apps do not send the key yet. A new API version and an app release are needed, and the double charges keep coming until shoppers update.' }, title: 'Flaky mobile networks: retry storm', icon: 'refresh', atRisk: 10, op: 'placeOrder', flag: 'idem', scope: 'checkout', why: 'placing an order takes no Idempotency-Key, so retries charge twice', fix: 'Idempotency keys turn retries into no-ops.' })
  ],

  /* Board layouts and test scenarios. Testing mode loads these and checks each
     scenario's season result against its expectation. */
  layouts: {
    full: { items: [['e', 'edge', 1, 1], ['g', 'gateway', 2, 1], ['cat', 'svc-catalog', 3, 0], ['cart', 'svc-cart', 3, 1], ['ord', 'svc-order', 3, 2], ['cdb', 'nosql', 4, 0], ['ca', 'cache', 5, 0], ['si', 'searchidx', 4, 3], ['kdb', 'nosql', 4, 1], ['odb', 'sql', 5, 2], ['q', 'queue', 5, 3], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'e'], ['e', 'g'], ['g', 'cat'], ['g', 'cart'], ['g', 'ord'], ['cat', 'cdb'], ['cat', 'ca'], ['cat', 'si'], ['cart', 'kdb'], ['ord', 'odb'], ['ord', 'q'], ['q', 'payment']] },
    lean: { items: [['g', 'gateway', 2, 1], ['cat', 'svc-catalog', 3, 0], ['cart', 'svc-cart', 3, 1], ['ord', 'svc-order', 3, 2], ['cdb', 'sql', 4, 0], ['kdb', 'sql', 4, 1], ['odb', 'sql', 5, 2]],
      roads: [['internet', 'g'], ['g', 'cat'], ['g', 'cart'], ['g', 'ord'], ['cat', 'cdb'], ['cart', 'kdb'], ['ord', 'odb'], ['ord', 'payment']] },
    shared: { items: [['g', 'gateway', 2, 1], ['cat', 'svc-catalog', 3, 0], ['cart', 'svc-cart', 3, 1], ['ord', 'svc-order', 3, 2], ['db', 'sql', 4, 1]],
      roads: [['internet', 'g'], ['g', 'cat'], ['g', 'cart'], ['g', 'ord'], ['cat', 'db'], ['cart', 'db'], ['ord', 'db'], ['ord', 'payment']] },
    exposed: { items: [['cat', 'svc-catalog', 3, 0], ['cart', 'svc-cart', 3, 1], ['ord', 'svc-order', 3, 2], ['cdb', 'sql', 4, 0], ['kdb', 'sql', 4, 1], ['odb', 'sql', 5, 2]],
      roads: [['internet', 'cat'], ['internet', 'cart'], ['internet', 'ord'], ['cat', 'cdb'], ['cart', 'kdb'], ['ord', 'odb'], ['ord', 'payment']] }
  },
  idealCells: { 'browse|latency': 2, 'browse|scale': 2, 'checkout|consist': 2, 'checkout|durab': 1, 'checkout|scale': 1, 'cart|avail': 1, 'checkout|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 8 engineers + a manager', team: 8, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [3, 3], working: ['browse', 'cart', 'checkout', 'search', 'orders'], onTime: true, medals: ['flawless', 'early', 'rightsized', 'three'] } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 8, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'monolith', name: 'Reference design on one Microservice (a monolith)', svcs: 'one', team: 8, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'core', name: 'Core three only', scope: ['browse', 'cart', 'checkout'], layout: 'full', drop: ['si'], expect: { stars: [2, 3], onTime: true } },
    { id: 'nosearchidx', name: 'Search without an index', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', drop: ['si'], expect: { stars: [2, 3] } },
    { id: 'extras', name: 'Plus reviews and wishlist', scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'reviews', 'wishlist'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'trap', name: 'Plus AI recommendations', scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'recs'], layout: 'full', expect: { stars: [1, 2], onTime: false } },
    { id: 'lean', name: 'Lean: no CDN, cache or queue', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'lean', expect: { stars: [0, 1] } },
    { id: 'shared', name: 'One shared database', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'shared', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Services open to the internet', scope: ['browse', 'cart', 'checkout'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'good', name: 'Good design, a few flaws (no search index, orders with no status)', team: 8, mgr: 1, asked: ['pay'], scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', drop: ['si'], model: { order: { drop: ['status'] } }, expect: { stars: [2, 3] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, model and API mistakes, a lean design)', asked: [], scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'recs'], layout: 'lean', api: 'bad', model: { order: { drop: ['status'] }, inventory: { drop: ['version'], flags: {} } }, expect: { stars: [0, 0] } },
    { id: 'badmodel', name: 'Order with no status, Inventory not contended', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', model: { order: { drop: ['status'] }, inventory: { drop: ['version'], flags: {} } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'nocheckout', name: 'Forgot checkout', scope: ['browse', 'cart', 'search', 'orders'], layout: 'full', expect: { stars: [0, 0], ending: 'pit', medals: ['ghost'] } },
    { id: 'nocheckoutbig', name: 'Forgot checkout, kept all 8', team: 8, mgr: 1, keep: 'all', scope: ['browse', 'cart', 'search', 'orders'], layout: 'full', expect: { ending: 'bankrupt' } },
    { id: 'nosecurity', name: 'Card payments with no gateway', scope: ['browse', 'cart', 'checkout'], layout: 'exposed', expect: { medals: ['pci', 'open'] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 0], onTime: false, ending: 'bankrupt', medals: ['sink', 'bankrupt'] } },
    { id: 'small', name: 'Reference design, starting team of 5', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'understaffed', name: 'One person left after launch', team: 8, mgr: 1, keep: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'overstaffed', name: 'Everyone stays after launch', team: 8, mgr: 1, keep: 'all', scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [0, 1] } },
    { id: 'bigteam', name: 'Ten engineers, no manager', team: 10, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [1, 2], onTime: true } },
    { id: 'sharpq', name: 'Reference design, every useful question', team: 8, mgr: 1, asked: ['pay', 'seller', 'apps', 'scale', 'stale', 'dau', 'rw'], scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [3, 3], medals: ['sharp', 'three'] } },
    { id: 'chatty', name: 'Reference design, every question', team: 8, mgr: 1, asked: ['pay', 'seller', 'apps', 'logo', 'lang', 'scale', 'stale', 'nines'], scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'silent', name: 'Reference design, no questions', team: 8, mgr: 1, asked: [], scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'nomgr', name: '8 engineers, no manager', team: 8, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 2] } },
    { id: 'latemgr', name: '8 engineers, manager hired at Build', team: 8, mgr: 1, joins: [{ role: 'mgr', day: 24 }], scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'idlemgr', name: '5 engineers and a manager', team: 5, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 2] } },
    { id: 'appsneed', name: 'Apps were needed and shipped', team: 8, mgr: 1, world: { apps: 'apps' }, scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'mobile'], layout: 'full', expect: { stars: [3, 3] } },
    { id: 'appsmiss', name: 'Apps were needed but binned', team: 8, mgr: 1, world: { apps: 'apps' }, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [2, 2] } },
    { id: 'partnersmiss', name: 'Partners needed the portal, binned', team: 8, mgr: 1, world: { seller: 'partners' }, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'rushbig', name: 'Rushed deadline, apps and partners needed, 8 + manager', team: 8, mgr: 1, world: { money: 'rush', apps: 'apps', seller: 'partners' }, scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'mobile', 'merchant'], layout: 'full', expect: { stars: [2, 3], onTime: false } },
    { id: 'tightlean', name: 'Tight budget, apps and partners needed, 5 engineers', world: { money: 'tight', apps: 'apps', seller: 'partners' }, scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'mobile', 'merchant'], layout: 'full', expect: { stars: [1, 1], onTime: false } },
    { id: 'rpcapi', name: 'Reference design with an RPC API', team: 8, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders'], layout: 'full', api: 'rpc', expect: { stars: [3, 3] } },
    { id: 'rpcexposed', name: 'RPC API with no gateway', scope: ['browse', 'cart', 'checkout'], layout: 'exposed', api: 'rpc', expect: { stars: [0, 0] } },
    { id: 'notify', name: 'Reference plus shipping emails (topic, worker, outbox)', team: 8, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'notify'], layout: 'full', expect: { stars: [3, 3] } },
    { id: 'notifysync', name: 'Shipping emails called directly, no topic', team: 8, mgr: 1, scope: ['browse', 'cart', 'checkout', 'search', 'orders', 'notify'], layout: 'full', drop: ['t'], addRoads: [['ord', 'w']], expect: { stars: [2, 3] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],

  coach: {
    scope: 'The heart of it: shoppers see the drop, reserve a size for a few minutes, and pay for the pair they hold. Browse, cart and order history support the store; in a 45-minute interview you might keep only view, reserve and pay (Hello Interview\'s Flash Sale breakdown does). Say the rest out loud as out of scope.',
    invest: 'Never oversell: inventory must be strongly consistent. Everything else can favour availability. Survive the drop spike (10x and more), keep product pages fast with a cache and CDN, and treat the payment provider as slow and unreliable.',
    model: 'Core entities: Product and its SKUs (sizes), Inventory (contended, with a version), Order with a status (reserved, paid, expired) and an expiry, Payment attempts kept as evidence, and the User.',
    api: 'GET the drop and its sizes; POST /orders to reserve a size, with an Idempotency-Key and 409 when it is sold out; pay for a held order; identity from the auth token, prices from the server.',
    build: 'A cache and CDN for product pages; an order service that decrements inventory with a conditional update (or an atomic counter); holds that expire and give stock back; payments behind a queue; a gateway with rate limits and a WAF for bots. Deep dives: contention on the last pair, expiring reservations, millions arriving at once (a waiting room), and fairness.',
    launch: 'Each event is a deep dive: the last pair, abandoned holds, a bot swarm, a slow payment provider and a retry storm.'
  },
  /* Game focus: who owns each room and what they say when you walk in. */
  briefs: {
    model: { who: 'eng1', text: 'What are the nouns of this business? Each real one becomes a table.' },
    build: { who: 'eng3', text: 'Every building costs money and upkeep. Place one, then road each caller to what it calls.' },
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'Careful, every card costs days and money.'],
    invest: ['We can\'t afford everything. Where does it hurt most if it breaks?'],
    model: ['What are the nouns of this business? Only real ones go on the shelf.'],
    api: ['Customers only see the API. Make it easy and safe.'],
    build: ['Time to build the system. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
