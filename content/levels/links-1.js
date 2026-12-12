/* Level 1: a link shortener (Hello Interview's "Design Bitly"). The first level:
   one service, two or three entities, a read-heavy redirect that has to be fast,
   and one real data decision (short codes must be unique). Same shape as the
   sneaker store, which is the capstone. */
SDT.define('level', 'links-1', {
  name: 'Snip', domain: 'snip.ly',
  subtitle: 'a link shortener',
  problem: { name: 'Design a URL shortener like Bitly', text: 'Create short links, redirect anyone who opens one. Read-heavy, with unique codes.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/bitly', level: 'Easy' },
  order: 1,
  briefing: [
    { text: '{designer}! Welcome aboard. You are our new lead designer.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'Big idea, small links!', mood: 'happy', fx: 'burst' },
    { text: 'People paste a long URL. We hand back a short one.', mood: 'idle', fx: 'cards' },
    { text: 'Anyone who opens it lands on the right page. Instantly.', mood: 'happy', fx: 'store' },
    { text: 'We launch in {days} days. Brands are already lined up.', mood: 'sweat', fx: 'clock', emph: ['{days} days'] },
    { text: 'And if a celebrity shares one of our links, everyone clicks at once!', mood: 'sweat', fx: 'spike', emph: ['everyone clicks at once'] },
    { text: 'You have {cash} and {team} engineers. Keep it simple. Keep it fast.', mood: 'idle', fx: 'money', emph: ['{cash}', 'simple', 'fast'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'bolt', text: 'Redirects outnumber new links about 1,000 to 1' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Brands pay per click, so every redirect is revenue' }
  ],
  seed: 'We are launching a link shortener. People turn long URLs into short links, and anyone who opens a short link lands on the original page. We launch in {days} days; a shared link can bring a sudden flood of clicks.',
  cash: 120000,
  team: {
    start: 3, max: 8, salary: 400, hireFee: 3000, rampDays: 0.6, onCall: 1, perFeature: 0.3,
    mgrSalary: 600, mgrMax: 1, mgrRamp: 2, phaseDays: 4, lateRamp: 0.5,
    selfOrg: 5, span: 8, drag: 0.02, dragManaged: 0.01, overDrag: 0.06,
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 22,
  points: 11,
  pointCost: 2000,
  entityDays: 0.5,
  questionDays: 0.5,
  season: 180,
  dailyRevenue: 3500,     // brands pay per click: revenue flows only while redirects work
  latePenalty: 15000,
  creditLine: 50000,
  loanFee: 0.15,
  overPointCost: 2,
  stars: [250000, 370000, 445000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'person', many: 'people', One: 'Person', Many: 'People', peak: 'a viral spike', Peak: 'Viral spike' },
  examples: { nouns: 'a user, a link, a click', relate: 'a user <i>has many</i> links, and a click <i>belongs to</i> one link.' },
  revenueFeature: 'redirect',
  revenueWhy: 'Short links do not redirect: no clicks, no revenue',
  discovery: ['shorten'],
  speedFeature: 'redirect',

  features: [
    { id: 'shorten', title: 'Shorten a link', fr: 'turn a long URL into a short link', icon: 'refresh', by: 'customer', days: 4, kind: 'core', read: false, lat: 160, says: 'Paste a long link, get a short one. That is the whole product.', build: { svc: 'svc-link', store: ['sql', 'nosql'] }, implies: { shape: 'Few writes: about one new link for every 100 clicks.', data: 'A link: its short code and the long URL it points to.', store: 'Either store works. Every short code must be unique, so generation and storage have to agree: a unique index, a counter, or both.', components: ['svc-link', 'nosql'], concepts: ['unique-key', 'base62', 'counter'] } },
    { id: 'redirect', title: 'Open a short link', fr: 'open a short link and land on the original page', icon: 'globe', by: 'customer', days: 3, kind: 'core', read: true, lat: 300, says: 'I tap the link, I want the page. No waiting.', build: { svc: 'svc-link', store: ['sql', 'nosql'] }, implies: { shape: 'Read-heavy: about 100 clicks per new link, and a shared link can spike 10 times or more.', data: 'Look up one short code, get one long URL.', store: 'A key-value lookup. A cache in front of the store and a CDN at the edge make it fast and absorb spikes.', components: ['edge', 'cache', 'svc-link', 'nosql'], concepts: ['cache-aside', 'cdn', 'key-value', 'http-redirects'] } },
    { id: 'custom', title: 'Custom aliases', fr: 'choose their own short alias', icon: 'star', by: 'marketing', days: 2, kind: 'ok', boost: 0.12, read: false, lat: 160, says: 'Brands want snip.link/spring-sale, not snip.link/x7Gq2.', build: { svc: 'svc-link', store: ['sql', 'nosql'] }, implies: { shape: 'Occasional writes; the alias must not be taken.', data: 'An alias is just a short code someone chose.', store: 'The same column and the same unique index as generated codes: a taken alias is a 409 Conflict.', components: ['svc-link'], concepts: ['unique-key'] } },
    { id: 'expire', title: 'Expiring links', fr: 'set a link to expire', icon: 'clock', by: 'marketing', days: 2, kind: 'ok', boost: 0.07, read: false, lat: 160, says: 'Promo links should stop working when the promo ends.', build: { svc: 'svc-link', store: ['sql', 'nosql'] }, implies: { shape: 'Set once when the link is made; checked on every redirect.', data: 'An expiry date on the link.', store: 'Store expires_at; the redirect checks it. A store with time-to-live can delete old rows on its own.', components: ['svc-link'], concepts: ['ttl'] } },
    { id: 'mylinks', title: 'My links', fr: 'see the links they made', icon: 'users', by: 'customer', days: 3, kind: 'nice', boost: 0.02, read: true, lat: 180, says: 'Show me every link I have made.', build: { svc: 'svc-link', store: ['sql', 'nosql'] }, implies: { shape: 'Read by owner, a page at a time.', data: 'Links belong to a user.', store: 'Index links by owner. Needs sign-in.', components: ['svc-link'], concepts: ['cursor-pagination'] } },
    { id: 'stats', title: 'Click stats', fr: 'see how many clicks a link got', icon: 'bolt', by: 'marketing', days: 5, kind: 'nice', boost: 0.05, read: true, lat: 220, says: 'Brands want to see every click.', build: { svc: 'svc-link', store: ['sql', 'nosql'] }, implies: { shape: 'One write per click: as busy as redirects themselves.', data: 'A click event per visit.', store: 'Record clicks off the redirect path (a queue or a log) and count them later. A counter on the link row makes every click a write to one hot row.', components: ['queue', 'worker', 'nosql'], concepts: ['append-only', 'queue', 'hot-key'] } },
    { id: 'qr', title: 'QR code designer', fr: 'design QR codes with logos and colors', icon: 'grid', by: 'marketing', days: 8, kind: 'trap', boost: 0.01, says: 'Every brand wants a pretty QR code!', build: null, implies: { shape: 'Image generation and a design tool.', data: 'Templates, logos, colors.', store: 'A whole design product. A plain QR code is a few lines of code; a designer is not.', components: [], concepts: [] } },
    { id: 'bio', title: 'Link-in-bio pages', fr: 'build a link-in-bio page', icon: 'store', by: 'marketing', days: 12, kind: 'trap', boost: 0.01, says: 'Creators want one page with all their links.', build: null, implies: { shape: 'A page builder: themes, layouts, publishing.', data: 'Pages, blocks, themes.', store: 'A second product with its own editor. Not a shortener.', components: [], concepts: [] } },
    { id: 'ai', title: 'AI link names', fr: 'get AI-suggested short names', icon: 'spark', by: 'marketing', days: 9, kind: 'trap', boost: 0.01, says: 'Let AI pick catchy names!', build: null, implies: { shape: 'A model call on every new link.', data: 'Prompts and suggestions.', store: 'Slow, costly per call, and it still has to check the name is free.', components: [], concepts: [] } },
    { id: 'ext', title: 'Browser extension', fr: 'shorten from a browser extension', icon: 'phone', by: 'ops', days: 9, kind: 'trap', boost: 0.01, says: 'One click from any page!', build: null, implies: { shape: 'Another client to build and release through browser stores.', data: 'Same API.', store: 'Client work, not system design. The API already makes it possible later.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'alias', who: 'marketing', phase: 'scope', q: 'Do brands need their own link names at launch?', world: 'alias' },
    { id: 'accounts', who: 'customer', phase: 'scope', q: 'Do people need an account to make links?', world: 'accounts' },
    { id: 'color', who: 'marketing', phase: 'scope', q: 'What color is the logo?', world: 'logo' },
    { id: 'viral', who: 'marketing', phase: 'invest', q: 'How big does a shared link get?', world: 'spike' },
    { id: 'edit', who: 'customer', phase: 'invest', q: 'If someone changes where a link points, may a few clicks still go to the old page?', world: 'fresh' },
    { id: 'forever', who: 'ops', phase: 'invest', q: 'Must every link work forever, with 100% uptime?', world: 'forever' },
    { id: 'spam', who: 'ceo', phase: 'scope', q: 'Do we need to stop spammers at launch?', world: 'abuse' },
    { id: 'guess', who: 'customer', phase: 'invest', q: 'Is it a problem if someone can guess other people\'s short links?', world: 'guess' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many daily active users should we plan for, and how many links?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'Roughly how many redirects are there for every link created?', world: 'rw' }
  ],
  world: {
    alias: { label: 'Custom aliases', options: [
      { id: 'later', weight: 3, a: 'Nice to have. Generated codes are fine for launch.', effect: {}, gain: 'Custom aliases can wait.' },
      { id: 'now', weight: 2, a: 'Yes! Our first three brands signed because of custom names.', effect: { needed: ['custom'] }, gain: 'Custom aliases are a must at launch: ship them.',
        features: { custom: { kind: 'core', boost: 0.1, missing: 0.2, missingWhy: 'No custom aliases: the launch brands walked away' } } }
    ] },
    accounts: { label: 'Accounts', options: [
      { id: 'anon', weight: 3, a: 'No. Paste and go. Accounts can come later.', effect: { notNeeded: ['mylinks'] }, gain: '"My links" is not needed at launch.' },
      { id: 'brands', weight: 2, a: 'Brands do: they manage dozens of links and need to find them again.', effect: { needed: ['mylinks'] }, gain: 'Brands need "My links" at launch: ship it.',
        features: { mylinks: { kind: 'core', boost: 0.06, missing: 0.12, missingWhy: 'Brands could not find their own links' } } }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 100000 }, note: 'The seed round came in short' },
      { id: 'rush', weight: 1, level: { days: 18 }, note: 'A launch partner moved the date up' }
    ] },
    spike: { label: 'Viral spikes', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'A celebrity share means about 10 times normal clicks for an hour.', effect: { reveal: 'viral', hints: ['redirect|scale', 'redirect|latency'] }, gain: 'You know what scale to promise: 10x.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'Smaller spikes this season', a: 'Our launch brands are local. Maybe 3 times normal at a peak.', effect: { reveal: 'viral', hints: ['redirect|scale', 'redirect|latency'] }, gain: 'Spikes are only 3x: no need to pay for 10x.',
        nfr: { 'redirect|scale': { want: [1, 2], why: 'Spikes are about 3x this season; 3x is enough, 10x is headroom.' } } }
    ] },
    fresh: { label: 'Freshness', options: [
      { id: 'minute', weight: 1, a: 'Sure, a minute is fine. What matters is that the link opens fast.', effect: { hints: ['redirect|consist'] }, gain: 'Redirects can be eventually consistent: cache them.' },
      { id: 'hour', weight: 1, a: 'Links almost never change once shared. Even an hour of the old target is fine.', effect: { hints: ['redirect|consist'] }, gain: 'Redirects can be eventually consistent: cache them.' }
    ] },
    logo: { label: 'Logo', options: [
      { id: 'scissors', a: 'Little scissors. Why, does that change the database?', effect: {} },
      { id: 'pink', a: 'Hot pink this week. Can we talk about links now?', effect: {} }
    ] },
    abuse: { label: 'Abuse', options: [
      { id: 'later', weight: 3, a: 'Not at launch. Spam filtering is a later project; brands sign up by invitation for now.', effect: {}, gain: 'Spam is out of scope for launch.',
        nfr: { 'shorten|security': { want: null, why: 'Spam is out of scope this launch; a gateway still protects the service.' } } },
      { id: 'now', weight: 2, a: 'Yes. Anyone can make links, and spammers found the last shortener within a day.', effect: {}, gain: 'Stopping spam is in scope: rate-limit link creation.' }
    ] },
    guess: { label: 'Guessable codes', options: [
      { id: 'public', weight: 3, a: 'They are public links. Guessing one only finds something already shared.', effect: {}, gain: 'Codes may be guessable: a counter works.' },
      { id: 'private', weight: 2, a: 'Some brands share unreleased pages by link. If codes come in order, someone will walk them.', effect: {}, gain: 'Codes must be hard to guess: hash them, or hide the counter.' }
    ] },
    forever: { label: 'Forever', options: [
      { id: 'no', a: '100%? Nothing is 100%. Pick where downtime hurts.', effect: {} },
      { id: 'cfo', a: 'The CFO asked what 100% costs, then left the room. Pick where downtime hurts.', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 100e6, links: 1e9, a: 'Plan for about 100 million daily active users, and around a billion links over the next few years.', effect: { hints: ['redirect|scale', 'redirect|latency'] }, gain: 'About 100M DAU and 1B links: plan the redirect path for scale.' },
      { id: 'mid', weight: 2, n: 10e6, links: 1e8, a: 'About 10 million daily active users to start, and maybe 100 million links in total.', effect: { hints: ['redirect|scale', 'redirect|latency'] }, gain: 'About 10M DAU and 100M links.' }
    ] },
    rw: { label: 'Reads to writes', options: [
      { id: 'heavy', weight: 3, ratio: 1000, a: 'About a thousand clicks for every link made. Almost all of the traffic is redirects.', effect: { hints: ['redirect|latency'] }, gain: 'Read-heavy, about 1,000 to 1: the redirect is the path to make fast.' },
      { id: 'mid', weight: 2, ratio: 100, a: 'About a hundred clicks for every link made.', effect: { hints: ['redirect|latency'] }, gain: 'Read-heavy, about 100 to 1.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives): do the math only where it decides something. */
  estimates: [
    { id: 'redirects', ask: 'Redirects per second at the peak', unit: 'redirects/s', uses: ['dau', 'spike'],
      given: W => [`${SDT.num(W.dau.n)} daily active users, each following about one short link a day`, `Viral peaks reach about ${W.L.dropX}x normal`],
      value: W => W.dau.n / 86400 * W.L.dropX,
      slips: (W, t) => [W.dau.n * W.L.dropX / 3600, W.dau.n / 86400, t * 1000],
      how: ['A day has 86,400 seconds: call it 100,000.', 'So 1 million a day is about 10 a second (12 if you are precise).', 'Average per second, then times the peak.'],
      decision: { q: n => `At about ${SDT.num(n)} redirects a second, how many cache nodes do the redirects need? One in-memory cache node serves on the order of 100,000 simple reads a second.`,
        options: [{ id: 'one', text: 'One cache node (with a replica for safety)' }, { id: 'shard', text: 'Shard the cache across many nodes' }],
        right: n => n < 100000 ? 'one' : 'shard',
        why: { one: 'One node serves this with room to spare; a replica covers a failure.', shard: 'Sharding a cache that one node can serve adds routing, rebalancing and cost for nothing.' } } },
    { id: 'linkstore', ask: 'How much space do the links take?', unit: 'bytes', uses: ['dau'],
      given: W => [`About ${SDT.num(W.dau.links)} links`, 'Each link: a short code, the long URL, an owner and dates, about 500 bytes'],
      value: W => W.dau.links * 500,
      how: ['Rows times bytes per row.', '1 billion times 500 bytes is 500 billion bytes: 500 GB.', 'KB, MB, GB, TB: each step is about 1,000x.'],
      decision: { q: n => `At about ${SDT.bytes(n)}, where do the links live? One database server holds several terabytes comfortably.`,
        options: [{ id: 'one', text: 'One database (with replicas for reads and failover)' }, { id: 'shard', text: 'Shard the links across many databases' }],
        right: n => n < 4e12 ? 'one' : 'shard',
        why: { one: 'It fits on one server; replicas handle reads and failover.', shard: 'Sharding data that fits on one server adds cross-shard work and cost for nothing.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'A cache in front of the store, a CDN at the edge, fewer hops.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at a peak.', deliver: 'CDN and cache for reads; a store that scales out.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works. 99.9% still allows about 43 minutes down a month.', deliver: 'A gateway, a cache that keeps serving, monitoring. 99.99% needs a second region.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every reader sees the latest write right away.', deliver: 'Strong: one store decides, with no cache in front. Eventual: caches and replicas are fine.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether accepted data can ever be lost.', deliver: 'A replicated managed store.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'API Management in front of the service; a WAF at the edge for spam bots.' }
  ],
  risks: [
    { id: 'speed', icon: 'clock', who: 'investor0', ask: 'Every click waits on us. How fast is a redirect?', text: 'Every click waits on a redirect.', cells: ['redirect|latency'] },
    { id: 'viral', icon: 'bolt', who: 'investor1', ask: 'A celebrity shares one link. What can redirects take?', text: 'Shared links spike.', asked: 'viral', unknown: 'How big? Nobody has said yet.', cells: ['redirect|scale'] },
    { id: 'unique', icon: 'check', who: 'investor0', ask: 'Two links must never share a code. What do you promise?', text: 'Codes must be unique.', cells: ['shorten|consist'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If redirects go down, every link we ever made breaks. Uptime?', text: 'Down redirects break every link.', asked: 'forever', cells: ['redirect|avail'] },
    { id: 'abuse', icon: 'lock', who: 'ceo', ask: 'Spammers love link shorteners. Who gets to make links?', text: 'Spammers love shorteners.', cells: ['shorten|security'] },
    { id: 'fresh', icon: 'refresh', who: 'investor0', ask: 'Must a redirect always reflect the very latest edit?', text: 'Links get edited.', asked: 'edit', cells: ['redirect|consist'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'redirect|latency', want: [3], why: 'Redirects are the product: every click waits on one, so aim for under 100 ms.' },
    { cell: 'redirect|scale', want: [2], why: 'A shared link brings about 10x clicks.' },
    { cell: 'redirect|avail', want: [3], why: 'A redirect that is down breaks every link ever shared: 99.99%, and availability over consistency.' },
    { cell: 'shorten|consist', want: [2], why: 'Two links must never get the same code.' },
    { cell: 'shorten|security', want: [1, 2], why: 'Anonymous link creation attracts spam.' },
    { cell: 'redirect|consist', bad: [2], why: 'Strong consistency on redirects rules out the cache; a minute-old target is fine.' }
  ],

  entities: [
    { id: 'user', name: 'User', hint: 'Who makes links', fields: ['email', 'name', 'passwordHash'], why: 'The person or brand who owns links.' },
    { id: 'link', name: 'Link', hint: 'A short code and the long URL it opens', fields: ['shortCode', 'longUrl', 'createdAt', 'expiresAt', 'clickCount'], why: 'The heart of the system: one row per short link. Read on every click.' },
    { id: 'click', name: 'Click', hint: 'One visit through a link', fields: ['at', 'referrer', 'country'], why: 'Evidence of each visit, only ever added. Counted later, off the redirect path.' },
    { id: 'qrcode', name: 'QrCode', extra: true, hint: 'A printable code', fields: ['imageUrl'], why: 'A QR code can be drawn from the short URL whenever it is needed. Nothing needs it stored.' },
    { id: 'domain', name: 'BrandedDomain', extra: true, hint: 'go.brand.com', fields: ['host'], why: 'No requirement asks for branded domains at launch. Extra work.' },
    { id: 'counter', name: 'CodeCounter', extra: true, hint: 'Hands out the next number', fields: ['next'], why: 'One way to make codes, often kept in Redis. It serves the design; it is not something users ask for.' },
    { id: 'longurl', name: 'LongUrl', decoy: true, hint: 'The original address', why: 'The long URL is a field on the Link (long_url), not a table of its own.' },
    { id: 'alias', name: 'Alias', decoy: true, hint: 'A chosen name', why: 'An alias is just a short code somebody chose: the same column, the same unique index.' },
    { id: 'database', name: 'Database', decoy: true, hint: 'Where data lives', why: 'A database stores entities; it is not one.' },
    { id: 'hash', name: 'Hash', decoy: true, hint: 'A way to make codes', why: 'Hashing is how you might make a code, not data you keep.' },
    { id: 'expiry', name: 'ExpiryDate', decoy: true, hint: 'When a link stops', why: 'A date is a field on the Link (expires_at), not a table of its own. Use the Expiry tool on the Link.' },
    { id: 'page', name: 'WebPage', decoy: true, hint: 'Where the link goes', why: 'The page lives on someone else\'s site. You store its address.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'People paste a long URL and we hand back a short link. When anyone opens the short link, we send them to the original page, fast.' },
    { who: 'customer', src: 'cards', fid: 'custom', text: 'Let me pick an alias, like snip.link/spring-sale.' },
    { who: 'marketing', src: 'cards', fid: 'expire', text: 'Promo links need an expiry date.' },
    { who: 'customer', src: 'cards', fid: 'mylinks', text: 'As a user, I want to see every link I made.' },
    { who: 'marketing', src: 'cards', fid: 'stats', text: 'Show me every click on my link.' },
    { who: 'eng1', src: 'tech', text: 'We could hash the URL or keep a counter. Either way, it goes in a database.' },
    { who: 'marketing', src: 'idea', text: 'What about a QR code, and a branded domain?' }
  ],
  /* What a field holds, in people's words: shown beside it in the API step. */
  fieldNotes: { link: { shortCode: 'the code in the short link: generated, or the alias a brand picks' } },
  nouns: [
    { word: 'short link', ent: 'link', src: 'brief' }, { word: 'long URL', ent: 'link', src: 'brief' }, { word: 'long URL', ent: 'longurl', src: 'brief', alt: true },
    { word: 'page', ent: 'page', src: 'brief' }, { word: 'people', ent: 'user', src: 'brief' }, { word: 'user', ent: 'user', src: 'cards' },
    { word: 'alias', ent: 'alias', src: 'cards' }, { word: 'expiry date', ent: 'expiry', src: 'cards' }, { word: 'click', ent: 'click', src: 'cards' },
    { word: 'hash', ent: 'hash', src: 'tech' }, { word: 'counter', ent: 'counter', src: 'tech' }, { word: 'database', ent: 'database', src: 'tech' },
    { word: 'QR code', ent: 'qrcode', src: 'idea' }, { word: 'branded domain', ent: 'domain', src: 'idea' }
  ],
  tables: { user: 'users', link: 'links', click: 'clicks', qrcode: 'qr_codes', domain: 'domains', counter: 'counters' },
  lines: [],
  fieldTraps: {
    clickCount: { why: 'A counter on the link row turns every redirect into a write: a viral link means thousands of writes a second to one row.', penalty: { rep: 0.03, label: 'Viral links slowed down: every click rewrote one row' } }
  },
  calls: {
    link: [
      { id: 'unique', tool: 'unique', q: 'Must every short code be unique?', yes: { flag: 'unique' }, ifYes: 'Adds a unique index on short_code: a second insert of the same code fails, so the service retries with a new one (or answers 409 for a taken alias).', ifNo: 'Codes are stored as generated; nothing stops two links from sharing one.' },
      { id: 'counter', tool: 'seq', q: 'Make short codes from one shared counter (base62)?', yes: { flag: 'counter' }, ifYes: 'Each new link takes the next number from a counter every service instance shares (for example Redis INCR) and encodes it in base62: codes never collide and stay short, but they come in order, so the next one is easy to guess.', ifNo: 'Codes come from a hash of the long URL, base62-encoded and cut to 7 or 8 characters: hard to guess, but two URLs can rarely land on the same code, so the unique index catches it and the service retries with a salt.' },
      { id: 'expires', tool: 'ttl', q: 'Can a link stop working after a date?', yes: { f: 'expiresAt' }, ifYes: 'Adds expires_at to links; the redirect checks it, and the store can delete expired rows on its own.', ifNo: 'Links work forever.' },
      { id: 'count', tool: 'copy', q: 'Keep a running click count on each link?', yes: { f: 'clickCount' }, trap: true, ifYes: 'Adds click_count to links: one number to show, updated on every redirect.', ifNo: 'Clicks are counted elsewhere, if at all.' }
    ],
    click: [{ id: 'add', tool: 'append', q: 'Are clicks only ever added, never changed?', yes: { flag: 'appendOnly' }, ifYes: 'Marked never edited: each visit adds a row; counting happens later.', ifNo: 'Click rows can be updated or deleted like any other row.' }]
  },
  modelRef: {
    user: { fields: ['email', 'name'] },
    link: { fields: ['shortCode', 'longUrl', 'createdAt', 'expiresAt'], links: ['user'], flags: { unique: true } },
    click: { fields: ['at', 'referrer'], links: ['link'], flags: { appendOnly: true } }
  },
  stories: [
    { id: 'open', who: 'customer', title: 'Ava opens snip.link/x7Gq2.', fids: ['redirect'], win: 'Ava: Tapped it, landed right on the page.', lose: 'Ava: The link goes nowhere.', payoff: 'Every short link opened the page it promised.',
      needs: [{ e: 'link', f: 'shortCode' }, { e: 'link', f: 'longUrl' }], fix: 'A Link with a short code and the long URL it opens.', breaks: 'redirect' },
    { id: 'clash', who: 'customer', title: 'Two people shorten different pages at the same instant.', fids: ['shorten', 'redirect'], win: 'Sam: My link opens my page. Not hers.', lose: 'Sam: My short link opens someone else\'s page?!', payoff: 'Millions of links, and no two ever shared a code.',
      needs: [{ e: 'link', f: 'shortCode' }, { e: 'link', f: 'longUrl' }, { e: 'link', flag: 'unique' }], fix: 'Each Link keeps its own long URL, and a unique index on the short code catches a clash so it is retried.',
      fail: { rep: 0.08, cost: 6000, label: 'Two links shared one code: visitors landed on the wrong page' } },
    { id: 'alias', who: 'marketing', title: 'Max asks for snip.link/spring-sale. So does a rival brand.', fids: ['custom'], win: 'Max: Got spring-sale. The rival got a polite "taken".', lose: 'Max: The rival overwrote MY alias!', payoff: 'Taken aliases stayed taken.',
      needs: [{ e: 'link', f: 'longUrl' }, { e: 'link', f: 'shortCode' }, { e: 'link', flag: 'unique' }], fix: 'An alias is a short code someone chose: the same column, the same unique index.', breaks: 'custom' },
    { id: 'expire', who: 'marketing', title: 'The spring sale ends on Sunday at midnight.', fids: ['expire'], win: 'Max: Monday morning, the sale link politely says it has ended.', lose: 'Max: The sale ended, but the link still sells at sale prices!', payoff: 'Promo links switched off right on time.',
      needs: [{ e: 'link', f: 'expiresAt' }], fix: 'An expiry date on the Link, checked on every redirect.', breaks: 'expire' },
    { id: 'mine', who: 'customer', title: 'A brand manager looks for last month\'s links.', fids: ['mylinks'], win: 'Sam: All 40 links, newest first.', lose: 'Sam: Which of these links are mine?', payoff: 'Brands found their own links in seconds.',
      needs: [{ e: 'link', link: 'user' }], fix: 'A Link belongs to the User who made it.', breaks: 'mylinks' },
    { id: 'clicks', who: 'marketing', title: 'A brand asks how many clicks its link got yesterday.', fids: ['stats'], win: 'Max: 18,204 clicks, and the redirects never slowed down.', lose: 'Max: The counts are off, and the link got slow when it went viral.', payoff: 'Every click counted, and redirects stayed fast.',
      needs: [{ e: 'click', link: 'link' }, { e: 'click', flag: 'appendOnly' }, { no: ['link', 'clickCount'] }], fix: 'A Click row per visit, belonging to the Link and only ever added. Count them later, off the redirect path.',
      fail: { rep: 0.03, cost: 3000, label: 'Click counts disputed by brands' } }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    shorten: ['link'], redirect: ['link'], custom: ['link'], expire: ['link'],
    mylinks: ['user', 'link'], stats: ['link', 'click']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'LinkService', names: { user: 'User', link: 'Link', click: 'Click' } }
    },
    epUpkeep: 0.05,
    resources: { user: 'users', link: 'links', click: 'clicks' },
    parents: { me: '/me', link: '/links/{id}', user: '/users/{userId}' },
    traps: {
      userId: { penalty: { rep: 0.04, label: 'People made links in other people\'s names' }, why: 'Identity comes from the sign-in token, never the request.' },
      clickCount: { penalty: { rep: 0.03, label: 'Brands faked their own click counts' }, why: 'Click counts come from the server. A count sent by the client can be faked.' }
    },
    ops: [
      { id: 'createLink', peak: 0.1, touch: { w: ['link'] }, fid: 'shorten', need: 'People shorten a long URL', read: false, match: [{ res: 'link', byId: false }], body: ['longUrl'], call: 'POST /links' },
      { id: 'redirect', peak: 1, touch: { r: ['link'] }, fid: 'redirect', need: 'Visitors open a short link', read: true, public: true, match: [{ res: 'link', byId: true }], oneOf: { codes: [302, 301, 307, 308], why: 'it answers with a page instead of a redirect (3xx), so the browser never goes on to the long URL.' }, codes: [302], codeWhy: { 302: 'so browsers cache the redirect: when a brand changes the target, old visitors keep landing on the old page, and their clicks are never seen again' }, codePenalty: { 302: { rep: 0.02, label: 'Changed links kept opening old pages' } }, call: 'GET /links/{code} → 302' },
      { id: 'customLink', peak: 0.05, touch: { w: ['link'] }, fid: 'custom', need: 'Brands choose their own alias', read: false, match: [{ res: 'link', byId: false }], body: ['longUrl', 'shortCode'], codes: [409], codeWhy: { 409: 'so a brand asking for a taken alias gets a vague error instead of "taken, try another"' }, codePenalty: { 409: { rep: 0.02, label: 'Brands got vague errors for taken aliases' } }, call: 'POST /links { shortCode }' },
      { id: 'openExpired', peak: 0, touch: { r: ['link'] }, fid: 'expire', need: 'Visitors open a link that has expired', read: true, public: true, match: [{ res: 'link', byId: true }], codes: [410], codeWhy: { 410: 'so an expired link says it is gone for good instead of "not found" or still redirecting' }, codePenalty: { 410: { rep: 0.01, label: 'Expired links answered "not found", and brands thought they were broken' } }, call: 'GET /{code} → 410 Gone' },
      { id: 'setExpiry', peak: 0.05, touch: { w: ['link'] }, fid: 'expire', need: 'Brands set when a link expires', read: false, own: true, match: [{ res: 'link', byId: true }], body: ['expiresAt'], call: 'PATCH /links/{id}' },
      { id: 'listMine', peak: 0.05, touch: { r: ['link'] }, fid: 'mylinks', need: 'People see the links they made', read: true, list: true, own: true, match: [{ res: 'link', byId: false, parent: 'me' }], call: 'GET /me/links?cursor=…' },
      { id: 'getStats', peak: 0.05, touch: { r: ['click'] }, fid: 'stats', need: 'Brands see the clicks on a link', read: true, own: true, match: [{ res: 'click', parent: 'link' }], call: 'GET /links/{id}/clicks' }
    ],
    reference: [
      { fid: 'shorten', verb: 'POST', res: 'link', rate: true, body: ['longUrl'], codes: [201, 400, 429] },
      { fid: 'redirect', verb: 'GET', res: 'link', byId: true, codes: [302, 404, 410] },
      { fid: 'custom', verb: 'POST', res: 'link', rate: true, body: ['longUrl', 'shortCode'], codes: [201, 400, 409, 429] },
      { fid: 'expire', verb: 'PATCH', res: 'link', byId: true, auth: true, body: ['expiresAt'], codes: [200, 401, 404] },
      { fid: 'mylinks', verb: 'GET', parent: 'me', res: 'link', auth: true, page: 'cursor', codes: [200, 401] },
      { fid: 'stats', verb: 'GET', parent: 'link', res: 'click', auth: true, codes: [200, 401, 404] }
    ],
    bad: [
      { fid: 'shorten', verb: 'GET', res: 'link', body: ['longUrl'], codes: [200] },
      { fid: 'redirect', verb: 'GET', res: 'link', byId: true, codes: [200] },
      { fid: 'custom', verb: 'POST', res: 'link', body: ['longUrl', 'shortCode', 'userId'], codes: [200] },
      { fid: 'expire', verb: 'PATCH', res: 'link', byId: true, body: ['expiresAt'], codes: [200] },
      { fid: 'mylinks', verb: 'GET', parent: 'user', res: 'link', codes: [200] },
      { fid: 'stats', verb: 'GET', parent: 'link', res: 'click', codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ava', goal: 'shares a link', steps: ['shorten', 'redirect'], win: 'Pasted, shared, and my friends landed right on it.', lose: 'I made a link, but it opens nothing.', meh: 'It worked. My friends said it was slow, though.' },
    { who: 'marketing', name: 'Max', goal: 'runs a spring sale link', steps: ['custom|shorten', 'redirect'], win: 'snip.link/spring-sale, live in a minute.', lose: 'I could not get the link I needed.', meh: 'Got my link. I hope nobody else can take it.' },
    { who: 'customer', name: 'Kai', goal: 'finds his old links', steps: ['mylinks'], win: 'There they all are.', lose: 'Where did my links go?', meh: 'Found them. Wait, can anyone see these?' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 1 }],
  shop: ['edge', 'gateway', 'svc-link', 'sql', 'nosql', 'cache', 'queue', 'worker', 'monitor'],
  layoutAdds: {},
  /* Design choices whose risk depends on the rolled world (or on the city): checked at launch, explained in the report. */
  splitReads: { read: 'redirect', write: 'shorten' },
  designRisks: [
    { fid: 'shorten', e: 'link', flag: 'counter', world: { guess: 'private' }, penalty: { rep: 0.06, cost: 8000, label: 'Private links were found by walking the counter: codes came in order' }, why: 'Codes from a counter come in order, and this launch had private links. A hash (or a counter run through a reversible scramble) keeps codes hard to guess.' },
    { fid: 'shorten', e: 'link', flag: 'counter', unlessKind: 'cache', penalty: { rep: 0.02, cost: 3000, label: 'Two service instances handed out the same numbers' }, why: 'A counter has to live somewhere every instance shares, such as Redis (INCR, or blocks of 1,000 per instance). Without one, instances count on their own and collide.' }
  ],
  quickSpike: { x: 3, hits: ['redirect'], title: 'A link does well on social media: 3x normal traffic' },
  incidents: [
    SDT.events.spike({ id: 'viral', tests: 'scale', hits: ['redirect'], rep: 0.12, hotfix: { label: 'Put a cache and a CDN in front of redirects', cost: 9000, lag: 2, kind: 'infra', early: 'Two buildings in the high-level design' }, title: 'A celebrity shares one of your links', icon: 'bolt', atRisk: 30, paths: [{ fid: 'redirect', label: 'redirects', hint: '(a CDN and a cache take load off; scaling it in the deep dives adds capacity)' }], extra: [{ when: 'stats', story: 'clicks', why: 'every click rewrites the link\'s own row' }], shared: { read: 'redirect', write: 'shorten', why: 'one service runs both redirects and link creation, so new links stalled while the spike lasted (a separate read service scales on its own)' }, partial: 'scaleOk', fix: 'Clicks are answered from the CDN and cache; the store barely notices.' }),
    SDT.events.stories({ id: 'clash', kind: 'works', hits: ['shorten'], rep: 0.1, hotfix: { label: 'A unique index on short codes, and a retry on clash', cost: 8000, lag: 4, kind: 'data', early: 'One tool (Unique key) on the blueprint' }, title: 'One million links, and two get the same code', icon: 'fire', atRisk: 15, stories: [{ story: 'clash', why: 'short codes have no unique index, so a clash silently points one link at another page' }], partial: false, fix: 'The unique index rejects the second insert; the service retries with a new code.' }),
    SDT.events.abuse({ id: 'spam', when: { abuse: 'now' }, tests: 'security', hits: ['shorten'], rep: 0.08, hotfix: { label: 'A gateway with a rate limit on new links', cost: 5000, lag: 2, kind: 'infra', early: 'A rate-limit chip in the API step and a gateway in Build' }, title: 'Spammers make 50,000 links an hour', icon: 'bug', atRisk: 12, op: 'createLink', whys: { open: 'the service is open to the internet with no gateway', noLimit: 'nothing limits how fast anyone can make links', other: 'no gateway to enforce the limit' }, fix: 'The gateway rate-limits link creation per caller.' }),
    SDT.events.availability({ id: 'storeblip', tests: 'avail', hits: ['redirect', 'shorten'], rep: 0.06, hotfix: { label: 'A cache that keeps serving, plus monitoring', cost: 6000, lag: 2, kind: 'infra', early: 'A cache and Azure Monitor in Build' }, title: 'The database restarts during peak hour', icon: 'db', atRisk: 10, fid: 'redirect', ok: 99.9, partialAt: 99.7, why: 'every redirect waits on the database, so every link breaks while it restarts', fix: 'Hot links keep redirecting from the cache while the store comes back.' }),
    SDT.events.apiCodes({ id: 'moved', kind: 'works', hits: ['redirect'], rep: 0.05, hotfix: { label: 'Switch redirects to 302 and wait for browsers to forget', cost: 7000, lag: 7, kind: 'contract', early: 'The 302 status code in the API step', why: 'Browsers cache a 301 for a long time, so old targets keep loading until each visitor\'s cache expires.' }, title: 'A brand changes where its link points', icon: 'refresh', atRisk: 8, op: 'redirect', any: [302, 307], why: 'redirects answer 301 (or a page), so browsers keep sending visitors to the old target', fix: 'A 302 means "for now": browsers ask again, and every click is counted.' })
  ],
  layouts: {
    full: { items: [['e', 'edge', 1, 1], ['g', 'gateway', 2, 1], ['lk', 'svc-link', 3, 1, ['redirect']], ['lw', 'svc-link', 3, 2, ['shorten', 'custom', 'expire', 'mylinks', 'stats']], ['ldb', 'nosql', 4, 1], ['ca', 'cache', 4, 0], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'e'], ['e', 'g'], ['g', 'lk'], ['g', 'lw'], ['lk', 'ldb'], ['lw', 'ldb'], ['lk', 'ca'], ['lw', 'ca']] },
    lean: { items: [['g', 'gateway', 2, 1], ['lk', 'svc-link', 3, 1], ['ldb', 'sql', 4, 1]], roads: [['internet', 'g'], ['g', 'lk'], ['lk', 'ldb']] },
    exposed: { items: [['lk', 'svc-link', 3, 1], ['ldb', 'sql', 4, 1]], roads: [['internet', 'lk'], ['lk', 'ldb']] }
  },
  idealCells: { 'redirect|latency': 3, 'redirect|scale': 2, 'redirect|avail': 3, 'shorten|consist': 2, 'shorten|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], asked: ['viral', 'alias'], layout: 'full', expect: { stars: [3, 3], working: ['shorten', 'redirect', 'custom', 'expire'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], asked: ['viral', 'alias'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (no cache, no 302)', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], asked: ['viral'], layout: 'full', drop: ['ca'], api: [{ fid: 'shorten', verb: 'POST', res: 'link', rate: true, body: ['longUrl'], codes: [201, 400, 429] }, { fid: 'redirect', verb: 'GET', res: 'link', byId: true, codes: [301, 404] }, { fid: 'custom', verb: 'POST', res: 'link', rate: true, body: ['longUrl', 'shortCode'], codes: [201, 400, 409, 429] }, { fid: 'expire', verb: 'PATCH', res: 'link', byId: true, auth: true, body: ['expiresAt'], codes: [200, 401, 404] }], expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, no unique codes, every API shortcut, exposed service)', asked: [], scope: ['shorten', 'redirect', 'custom', 'expire', 'bio'], layout: 'exposed', api: 'bad', model: { link: { flags: {}, add: ['clickCount'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core two only', team: 4, scope: ['shorten', 'redirect'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'No unique index on short codes', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], layout: 'full', model: { link: { flags: {} } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'nocache', name: 'No cache or CDN', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], layout: 'full', drop: ['ca', 'e'], addRoads: [['internet', 'g']], expect: { stars: [1, 2] } },
    { id: 'lean', name: 'Lean: one gateway, one service, one database', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire'], layout: 'lean', expect: { stars: [0, 2] } },
    { id: 'exposed', name: 'Service open to the internet', team: 4, scope: ['shorten', 'redirect'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'stats', name: 'Reference plus click stats (queue and worker)', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire', 'stats'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'trap', name: 'Plus link-in-bio pages', team: 4, scope: ['shorten', 'redirect', 'custom', 'expire', 'bio'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['shorten', 'redirect', 'custom', 'expire'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: create a short URL from a long one (optionally with a custom alias and an expiry) and redirect anyone who opens it. Say out loud what is out of scope: accounts, click analytics, spam filtering, QR designers.',
    invest: 'Reads outnumber writes about 1,000 to 1. Redirects under 100 ms and 99.99% available, choosing availability over consistency; every short code maps to exactly one URL, the one place that must be strongly consistent. Scale for a viral spike.',
    model: 'Core entities: the original URL and the short URL (one Link row), and the User. Clicks are evidence, only ever added.',
    api: 'POST /urls (or /links) with the long URL and an optional alias and expiry, returning the short URL. GET /{code} answers 302, not 301, so targets can change and every click passes through; an expired code answers 410 Gone. Identity comes from the auth token.',
    build: 'Start simple: client, a service, one database keyed by short code. Deep dives: how codes are made (a hash with a unique index and retries, or a shared counter in Redis encoded in base62, which is guessable), a cache and CDN on the redirect path, and separate read and write services so redirects scale on their own.',
    launch: 'Deep dives here: generating unique codes (counter vs hash), caching redirects, and scaling reads.'
  },
  briefs: {
    model: { who: 'eng1', text: 'What does a short link need to remember? Each real noun becomes a table.' },
    build: { who: 'eng3', text: 'Keep it small: something must answer every click, fast. Place, then road it up.' },
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'Small product, small list. Every card costs days.'],
    invest: ['We cannot afford everything. Where does it hurt most if it breaks?'],
    model: ['What does a short link need to remember?'],
    api: ['Apps and browsers only see the API. Make it simple and safe.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
