/* Level 3: a rate limiter (Hello Interview's "Design a Rate Limiter"). A forecast
   API that developers pay for. The limiter lives at the gateway (API Management),
   not in each server and not as its own service: every gateway copy must see the
   same counts, so token buckets live in a shared Redis, updated in one atomic
   step. Over-limit calls get 429 with the remaining quota and reset time. */
SDT.define('level', 'limits-1', {
  name: 'Throttle', domain: 'api.skycast.dev',
  subtitle: 'a rate limiter for a public API',
  problem: { name: 'Design a rate limiter', text: 'Hold every API client to its limit, across many gateways, adding almost no latency.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/distributed-rate-limiter', level: 'Medium' },
  order: 3,
  briefing: [
    { text: '{designer}! Welcome to Skycast. Developers pay for our forecast API.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'Every app with a weather icon calls us. Thousands of them!', mood: 'happy', fx: 'store' },
    { text: 'Last week one customer\'s script got stuck in a loop and took us down for everyone.', mood: 'sweat', fx: 'spike', emph: ['took us down for everyone'] },
    { text: 'So: every API key gets a limit. Go over it and we politely say "slow down".', mood: 'idle', fx: 'cards', emph: ['slow down'] },
    { text: 'The check runs on every single call, so it must add almost nothing.', mood: 'idle', fx: 'clock', emph: ['almost nothing'] },
    { text: 'We relaunch in {days} days with {cash} and {team} engineers.', mood: 'sweat', fx: 'money', emph: ['{days} days', '{cash}'] }
  ],
  facts: [
    { icon: 'clock', text: 'Relaunch by day {days}' },
    { icon: 'bolt', text: 'Every call is checked against its key\'s limit' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Developers pay per call, so working forecasts are revenue' }
  ],
  seed: 'We sell a forecast API to developers and need a rate limiter in front of it. Every API key gets a limit; calls over it are rejected with a clear answer. The check runs on every call. We relaunch in {days} days; one runaway script already took the API down for everyone.',
  cash: 130000,
  team: {
    start: 3, max: 8, salary: 400, hireFee: 3000, rampDays: 0.6, onCall: 1, perFeature: 0.3,
    mgrSalary: 600, mgrMax: 1, mgrRamp: 2, phaseDays: 4, lateRamp: 0.5,
    selfOrg: 5, span: 8, drag: 0.02, dragManaged: 0.01, overDrag: 0.06,
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 24,
  points: 11,
  pointCost: 2000,
  entityDays: 0.5,
  questionDays: 0.5,
  season: 180,
  dailyRevenue: 3800,
  latePenalty: 15000,
  creditLine: 60000,
  loanFee: 0.15,
  overPointCost: 2,
  stars: [250000, 360000, 415000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'developer', many: 'developers', One: 'Developer', Many: 'Developers', peak: 'a runaway script', Peak: 'Runaway script' },
  examples: { nouns: 'a client, a rule, a plan', relate: 'a plan <i>has many</i> rules, and a client <i>belongs to</i> one plan.' },
  sample: { name: 'Acme Weather', apiKey: 'sk_live_3f…9a', limit: 100, windowSeconds: 60, endpoint: '/forecasts', location: 'Lisbon', summary: 'Sunny', temperature: 24, monthlyPrice: 49 },
  revenueFeature: 'serve',
  revenueWhy: 'The forecast API did not answer: developers had nothing to pay for',
  discovery: ['serve'],
  speedFeature: 'serve',
  meEntity: 'client',   // the signed-in caller is an API client: /me is the caller's key
  /* Without working limits, runaway scripts and confused clients cost the paying customers. */
  brokenPenalties: [{ fid: 'limit', keep: 0.6, label: 'No working limits: runaway scripts kept taking the API down' }, { fid: 'reject', keep: 0.75, label: 'Clients could not tell "slow down" from "broken" and hammered the API' }],

  features: [
    { id: 'serve', title: 'Get a forecast', fr: 'get a forecast with their API key', icon: 'globe', by: 'customer', days: 3, kind: 'core', read: true, lat: 280, says: 'I send my key and a location, I get the forecast. That is what I pay for.', build: { svc: 'svc-api', store: ['nosql', 'sql'] }, implies: { shape: 'Read-heavy: the same forecasts are asked for again and again.', data: 'Forecasts by place and time; the caller\'s API key.', store: 'Forecasts change every few minutes, so a cache in front answers most calls.', components: ['gateway', 'svc-api', 'cache', 'nosql'], concepts: ['cache-aside', 'key-value'] } },
    { id: 'limit', title: 'Limit each API key', fr: 'be held to a request limit per API key, such as 100 a minute', icon: 'shield', by: 'ops', days: 4, kind: 'core', read: false, cacheWrites: true, lat: 120, says: 'One key, one limit. A runaway script must never take everyone down again.', build: { svc: 'gateway', store: ['cache'], svcText: 'finds the key\'s rule and asks Redis for a token before letting the call through', cacheText: 'refills the key\'s bucket and takes one token, in one atomic step; none left means 429' }, implies: { shape: 'A check on every single call, so it must add only a few milliseconds.', data: 'For each key: how many tokens are left and when the bucket last refilled.', store: 'The limit lives at the gateway. Every gateway copy must see the same counts, so the buckets live in a shared Redis, read and updated in one atomic step.', components: ['gateway', 'cache'], concepts: ['rate-limiting', 'token-bucket', 'hot-key'] } },
    { id: 'reject', title: 'Know when to slow down', fr: 'get a 429 with how many requests are left and when the limit resets', icon: 'clock', by: 'customer', days: 2, kind: 'core', read: false, cacheWrites: true, lat: 120, says: 'If I am over, tell me how long to wait. Do not just break.', build: { svc: 'gateway', store: ['cache'], svcText: 'finds the bucket empty and answers 429 with what is left and when it resets', cacheText: 'the key\'s bucket has no tokens left' }, implies: { shape: 'Only the calls over the limit; fail fast, never queue them.', data: 'The limit, what is left, and when it resets.', store: 'The gateway answers 429 with X-RateLimit-Remaining, X-RateLimit-Reset and Retry-After, so good clients back off.', components: ['gateway'], concepts: ['rate-limiting'] } },
    { id: 'rules', title: 'Change limits without a deploy', fr: 'change a limit and have every gateway use it within a minute', icon: 'refresh', by: 'ops', days: 3, kind: 'ok', boost: 0.08, read: false, lat: 160, says: 'During an incident I want to halve the free limit now, not next sprint.', build: { svc: 'svc-rules', store: ['sql', 'nosql'] }, implies: { shape: 'Rare writes; every gateway reads the rules.', data: 'Rules: a limit, a window and what they apply to.', store: 'Rules live in a database behind a small service; gateways poll it (about 30 seconds to spread) or are pushed changes.', components: ['svc-rules', 'sql'], concepts: [] } },
    { id: 'plans', title: 'Higher limits on paid plans', fr: 'get higher limits on a paid plan', icon: 'star', by: 'marketing', days: 3, kind: 'ok', boost: 0.12, read: false, lat: 160, says: 'Paying customers should get more. That is the whole upsell.', build: { svc: 'svc-rules', store: ['sql', 'nosql'] }, implies: { shape: 'A key moves to a plan; its rules follow.', data: 'Plans with their own rules; each client on one plan.', store: 'The same rules store, keyed by plan.', components: ['svc-rules'], concepts: [] } },
    { id: 'usage', title: 'See my usage', fr: 'see how many requests they have left', icon: 'users', by: 'customer', days: 2, kind: 'nice', boost: 0.03, read: true, lat: 180, says: 'Show me how close I am to the limit before I hit it.', build: { svc: 'svc-rules', store: ['cache', 'sql', 'nosql'] }, implies: { shape: 'Occasional reads by the developer.', data: 'The rule that applies and what is left in the bucket.', store: 'Read the bucket from Redis and the rule from the rules store.', components: ['svc-rules', 'cache'], concepts: [] } },
    { id: 'billing', title: 'Bill by usage', fr: 'be billed for every call they make', icon: 'pay', by: 'marketing', days: 10, kind: 'trap', boost: 0.01, says: 'While we count calls, let us send the invoices too!', build: null, implies: { shape: 'Metering, invoices, taxes, payments.', data: 'Usage records kept for months, prices, invoices.', store: 'A billing system is its own product. A rate limiter counts for a minute and forgets.', components: [], concepts: [] } },
    { id: 'botai', title: 'AI bot detection', fr: 'have bots detected by a model', icon: 'spark', by: 'marketing', days: 9, kind: 'trap', boost: 0.01, says: 'Use AI to spot the bad bots!', build: null, implies: { shape: 'A model scoring traffic patterns.', data: 'Training data, features, labels.', store: 'A research project. Limits per key and a WAF stop the floods that matter now.', components: [], concepts: [] } },
    { id: 'exact', title: 'Exact limits across every region', fr: 'be held to exactly one global limit, in every region at once', icon: 'globe', by: 'ops', days: 8, kind: 'trap', boost: 0.01, says: 'A limit is a limit. Not one call over, anywhere in the world.', build: null, implies: { shape: 'Every check waits on a round trip to one global counter.', data: 'One counter per key, worldwide.', store: 'Tens of milliseconds per call to be exact. Hello Interview accepts eventual consistency here: a few calls over is fine.', components: [], concepts: [] } },
    { id: 'history', title: 'A year of request logs', fr: 'look up every request they made in the last year', icon: 'db', by: 'marketing', days: 7, kind: 'trap', boost: 0.01, says: 'Developers love analytics. Keep every request!', build: null, implies: { shape: 'Billions of rows a day, kept for a year.', data: 'Every request.', store: 'Analytics and long-term storage are out of scope for a rate limiter.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'plans', who: 'marketing', phase: 'scope', q: 'Do paid plans need higher limits at launch?', world: 'plans' },
    { id: 'who', who: 'ops', phase: 'scope', q: 'Do we limit by API key only, or also by IP address?', world: 'who' },
    { id: 'page', who: 'marketing', phase: 'scope', q: 'Should the "slow down" message be friendly or firm?', world: 'tone' },
    { id: 'dash', who: 'marketing', phase: 'invest', q: 'Should the developer dashboard have a dark mode?', world: 'dash' },
    { id: 'loop', who: 'ops', phase: 'invest', q: 'How bad was the runaway script?', world: 'spike' },
    { id: 'failmode', who: 'ceo', phase: 'invest', q: 'If the limiter itself breaks, do we let calls through or block them?', world: 'fail' },
    { id: 'exactq', who: 'customer', phase: 'invest', q: 'Is it a problem if a client gets a few calls over its limit now and then?', world: 'exactness' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many calls a day should we plan for, and from how many API keys?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'Is the traffic steady, or does it come in bursts?', world: 'rw' }
  ],
  world: {
    plans: { label: 'Paid plans', options: [
      { id: 'later', weight: 3, a: 'Nice to have. Everyone can start on the same limit; a few customers are asking for more.', effect: {}, gain: 'Paid plans are optional at relaunch.' },
      { id: 'now', weight: 2, a: 'Yes. Our biggest customers already pay for more, and they will leave if they lose it.', effect: { needed: ['plans'] }, gain: 'Paid plans are a must at launch: ship them.',
        features: { plans: { kind: 'core', boost: 0.1, missing: 0.2, missingWhy: 'Paying customers got the free limit and left' } } }
    ] },
    who: { label: 'Who is limited', options: [
      { id: 'keys', weight: 3, a: 'Every call carries an API key. Limit by key.', effect: {}, gain: 'Limit by API key.' },
      { id: 'both', weight: 2, a: 'Keys, and a looser limit per IP address for calls without a key. Offices share one IP, so keep that one generous.', effect: {}, gain: 'Limit by key, with a generous per-IP limit as a backstop.' }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 110000 }, note: 'The insurance payout for the outage came in short' },
      { id: 'rush', weight: 1, level: { days: 20 }, note: 'A big customer threatened to leave' }
    ] },
    spike: { label: 'Runaway scripts', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'About 10 times our normal traffic, from one key, for an hour.', effect: { reveal: 'loop', hints: ['limit|scale', 'serve|scale'] }, gain: 'Runaway scripts bring about 10x: the limit checks must carry that.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'Smaller floods this season', a: 'About 3 times normal. It was the retries that hurt.', effect: { reveal: 'loop', hints: ['limit|scale', 'serve|scale'] }, gain: 'Floods are about 3x.',
        nfr: { 'limit|scale': { want: [1, 2], why: 'Floods are about 3x this season; 3x is enough.' }, 'serve|scale': { want: [1, 2], why: 'Floods are about 3x this season.' } } }
    ] },
    fail: { label: 'Failure mode', options: [
      { id: 'closed', weight: 3, a: 'Block them. If the limiter breaks during a flood, letting everything through is what takes us down.', effect: { hints: ['limit|avail'] }, gain: 'Fail closed: so the limiter itself must stay up.' },
      { id: 'open', weight: 2, a: 'Let them through for a minute. Customers hate errors more than we hate a short overload.', effect: { hints: ['limit|avail'] }, gain: 'Fail open for short blips, so the limiter must recover fast.' }
    ] },
    exactness: { label: 'Exactness', options: [
      { id: 'few', weight: 1, a: 'A few calls over now and then is fine. What matters is that nobody goes 10x over.', effect: { hints: ['limit|consist'] }, gain: 'Eventual consistency between gateways is fine.' },
      { id: 'fine', weight: 1, a: 'Nobody will notice 101 instead of 100. Fast matters more.', effect: { hints: ['limit|consist'] }, gain: 'Eventual consistency between gateways is fine.' }
    ] },
    dash: { label: 'Dashboard', options: [
      { id: 'yes', a: 'Of course, developers love dark mode. Does it change the limiter?', effect: {} },
      { id: 'later', a: 'Next quarter. Can we talk about the limits now?', effect: {} }
    ] },
    tone: { label: 'Tone', options: [
      { id: 'friendly', a: 'Friendly, with a cloud emoji. Does that change the design?', effect: {} },
      { id: 'firm', a: 'Firm but kind. Can we talk about Redis now?', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 2e9, keys: 100000, a: 'About 2 billion calls a day from around 100,000 API keys.', effect: { hints: ['limit|scale', 'limit|latency'] }, gain: 'About 2B calls a day from 100k keys.' },
      { id: 'mid', weight: 2, n: 3e8, keys: 20000, a: 'About 300 million calls a day from around 20,000 API keys.', effect: { hints: ['limit|scale', 'limit|latency'] }, gain: 'About 300M calls a day from 20k keys.' }
    ] },
    rw: { label: 'Burstiness', options: [
      { id: 'bursty', weight: 3, a: 'Bursty. Apps refresh on the hour, and everyone does it at once.', effect: { hints: ['limit|scale'] }, gain: 'Bursty traffic: a token bucket allows short bursts and holds the average.' },
      { id: 'steady', weight: 2, a: 'Mostly steady, apart from the runaway scripts.', effect: { hints: ['limit|scale'] }, gain: 'Mostly steady traffic.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives). */
  estimates: [
    { id: 'checks', ask: 'Limit checks per second at the peak', unit: 'checks/s', uses: ['dau', 'spike'],
      given: W => [`${SDT.num(W.dau.n)} calls a day, each one checked`, `Runaway scripts reach about ${W.L.dropX}x normal`],
      value: W => W.dau.n / 86400 * W.L.dropX,
      slips: (W, t) => [W.dau.n / 86400, t * 1000, W.dau.n * W.L.dropX / 3600],
      how: ['A day is about 100,000 seconds.', 'So 2 billion a day is about 20,000 a second.', 'Times the peak.'],
      decision: { q: n => `At about ${SDT.num(n)} checks a second, how many Redis nodes hold the buckets? One node handles roughly 50,000 to 100,000 checks a second.`,
        options: [{ id: 'one', text: 'One Redis node, with a replica for failover' }, { id: 'shard', text: 'Shard the buckets across Redis nodes by API key' }],
        right: n => n < 80000 ? 'one' : 'shard',
        why: { one: 'One node with a replica keeps up and fails over.', shard: 'Sharding by key spreads the checks so no node is overwhelmed; at this rate one node would fall over.' } } },
    { id: 'memory', ask: 'Memory for every API key\'s bucket', unit: 'bytes', uses: ['dau'],
      given: W => [`About ${SDT.num(W.dau.keys)} API keys`, 'Each bucket: a token count and a timestamp, about 100 bytes with the key'],
      value: W => W.dau.keys * 100,
      how: ['Keys times bytes each.', '100,000 times 100 bytes is 10 MB.', 'A Redis node has tens of gigabytes.'],
      decision: { q: n => `At about ${SDT.bytes(n)}, does memory decide how many Redis nodes you need?`,
        options: [{ id: 'no', text: 'No: it all fits on one node; throughput decides' }, { id: 'yes', text: 'Yes: split the buckets to fit them in memory' }],
        right: n => n < 20e9 ? 'no' : 'yes',
        why: { no: 'The buckets are tiny; if you shard, it is for checks per second, not memory.', yes: 'Splitting a few megabytes for memory adds routing for nothing.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'Checks against Redis next to the gateway; a cache in front of forecasts.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at a peak.', deliver: 'More gateway copies sharing one Redis; Redis sized (or sharded) for the checks.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works. If the limiter is down, every call is affected.', deliver: 'Redis with a replica across zones, monitoring, and a decided failure mode.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every gateway sees exactly the same count at every instant.', deliver: 'Strong: one store decides every check, with a round trip each time. Eventual: a few calls over is possible.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether saved data can ever be lost.', deliver: 'A replicated managed store for rules and plans.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'API keys checked at API Management; a WAF at the edge for floods without keys.' }
  ],
  risks: [
    { id: 'cost', icon: 'clock', who: 'investor0', ask: 'The check runs on every call. What does it add?', text: 'Every call pays for the check.', cells: ['limit|latency'] },
    { id: 'loop', icon: 'bolt', who: 'investor1', ask: 'A runaway script floods us. What can the limiter take?', text: 'Runaway scripts flood us.', asked: 'loop', unknown: 'How big? Nobody has said yet.', cells: ['limit|scale', 'serve|scale'] },
    { id: 'down', icon: 'shield', who: 'investor1', ask: 'If the limiter is down, is the API down too?', text: 'The limiter sits in front of everything.', asked: 'failmode', cells: ['limit|avail'] },
    { id: 'exact', icon: 'check', who: 'investor0', ask: 'Must every gateway agree on the count, exactly, every time?', text: 'Many gateways, one limit.', asked: 'exactq', cells: ['limit|consist'] },
    { id: 'fast', icon: 'clock', who: 'investor0', ask: 'And the forecasts themselves: how fast?', text: 'Apps wait on forecasts.', cells: ['serve|latency'] },
    { id: 'keys', icon: 'lock', who: 'ceo', ask: 'Who gets to call us at all?', text: 'Only keys may call.', cells: ['serve|security'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'limit|latency', want: [3], why: 'The check runs on every call: it should add a few milliseconds, so the path stays under 100 ms.' },
    { cell: 'limit|scale', want: [2], why: 'A runaway script brings about 10x: the limiter must carry the flood it exists to stop.' },
    { cell: 'limit|avail', want: [2], why: 'The limiter sits in front of every call: when it is down, so is the API (or the floodgates open).' },
    { cell: 'serve|latency', want: [2], why: 'Forecasts should answer in under 200 ms; a cache gets there.' },
    { cell: 'serve|scale', want: [2], why: 'Allowed traffic still grows at the hour mark.' },
    { cell: 'serve|security', want: [1], why: 'Only callers with a key get forecasts.' },
    { cell: 'limit|consist', bad: [2], why: 'Strong consistency would put a round trip to one counter on every call. A few calls over now and then is fine (Hello Interview accepts eventual consistency here).' }
  ],

  entities: [
    { id: 'client', name: 'Client', hint: 'Who is calling: one API key', fields: ['apiKey', 'name', 'createdAt'], why: 'The caller being limited, identified by its API key.' },
    { id: 'rule', name: 'Rule', hint: 'How many calls, in what window', fields: ['limit', 'windowSeconds', 'endpoint', 'createdAt'], why: 'A limit policy: so many calls per window, for some clients and endpoints.' },
    { id: 'plan', name: 'Plan', hint: 'Free or paid, with its own rules', fields: ['name', 'monthlyPrice'], why: 'Which rules a paying client gets.' },
    { id: 'forecast', name: 'Forecast', hint: 'What the API answers with', fields: ['location', 'validAt', 'summary', 'temperature'], why: 'The product: forecasts by place and time.' },
    { id: 'bucket', name: 'Bucket', extra: true, hint: 'Tokens left for one key', fields: ['tokens', 'lastRefill'], why: 'The token bucket is real, but it lives in Redis as two numbers per key, not as a table in the database.' },
    { id: 'request', name: 'Request', decoy: true, hint: 'One call', why: 'Requests are checked and counted, not stored: a year of them is the analytics trap.' },
    { id: 'redis', name: 'Redis', decoy: true, hint: 'Where counts live', why: 'Redis is where the buckets live, not something you store.' },
    { id: 'gateway', name: 'Gateway', decoy: true, hint: 'Where the check runs', why: 'The gateway is a building in the design, not data.' },
    { id: 'quota', name: 'Quota', decoy: true, hint: 'How much is allowed', why: 'A quota is the limit on a Rule (limit and window), not a table of its own.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'Developers pay for our forecast API. Each developer gets an API key, and every call counts against the limit in its rule. Over the limit, the API answers "slow down".' },
    { who: 'marketing', src: 'cards', fid: 'plans', text: 'A paid plan should come with higher limits.' },
    { who: 'ops', src: 'cards', fid: 'rules', text: 'I need to change a rule without a deploy.' },
    { who: 'customer', src: 'cards', fid: 'usage', text: 'Show me how much of my quota is left.' },
    { who: 'eng1', src: 'tech', text: 'Every gateway must see the same counts, so each key gets a bucket of tokens in Redis.' },
    { who: 'marketing', src: 'idea', text: 'Could we keep every request for a year?' }
  ],
  nouns: [
    { word: 'developer', ent: 'client', src: 'brief' }, { word: 'API key', ent: 'client', src: 'brief' }, { word: 'forecast', ent: 'forecast', src: 'brief' },
    { word: 'call', ent: 'request', src: 'brief' }, { word: 'rule', ent: 'rule', src: 'brief' }, { word: 'limit', ent: 'rule', src: 'brief' },
    { word: 'plan', ent: 'plan', src: 'cards' }, { word: 'quota', ent: 'quota', src: 'cards' },
    { word: 'gateway', ent: 'gateway', src: 'tech' }, { word: 'bucket', ent: 'bucket', src: 'tech' }, { word: 'Redis', ent: 'redis', src: 'tech' },
    { word: 'request', ent: 'request', src: 'idea' }
  ],
  tables: { client: 'clients', rule: 'rules', plan: 'plans', forecast: 'forecasts', bucket: 'buckets' },
  lines: [],
  fieldTraps: {
    requestCount: { why: 'A request count on the client\'s row turns every call into a database write: the database becomes the bottleneck the limiter was meant to protect.', penalty: { rep: 0.04, label: 'Every call wrote to the database, and the database fell over first' } }
  },
  calls: {
    client: [
      { id: 'unique', tool: 'unique', q: 'Must every API key be unique?', yes: { flag: 'unique' }, ifYes: 'Adds a unique index on api_key: two clients can never share one, so one client\'s calls never count against another.', ifNo: 'Keys are stored as made; nothing stops two clients sharing one.' },
      { id: 'atomic', tool: 'contended', q: 'Can many calls from one key race for its last few tokens?', yes: { flag: 'contended' }, ifYes: 'Marked contended: reading the bucket, refilling and taking a token happen in one atomic step (a Redis Lua script), so two gateways can never both take the last token.', ifNo: 'Each gateway reads the count, then writes it back: two at once can both pass.' },
      { id: 'count', tool: 'copy', q: 'Keep a running request count on the client row?', yes: { f: 'requestCount' }, trap: true, ifYes: 'Adds request_count to clients, updated on every call.', ifNo: 'Counts live in the buckets in Redis.' }
    ]
  },
  modelRef: {
    client: { fields: ['apiKey', 'name'], links: ['plan'], flags: { unique: true, contended: true } },
    rule: { fields: ['limit', 'windowSeconds', 'endpoint'], links: ['plan'] },
    plan: { fields: ['name'] },
    forecast: { fields: ['location', 'validAt', 'summary'] }
  },
  stories: [
    { id: 'call', who: 'customer', title: 'Ana\'s app asks for the forecast in Lisbon.', fids: ['serve'], win: 'Ana: Sunny, 24 degrees, in a blink.', lose: 'Ana: The API does not know who I am, or where Lisbon is.', payoff: 'Every paying app got its forecast.',
      needs: [{ e: 'client', f: 'apiKey' }, { e: 'forecast', f: 'location' }], fix: 'A Client with an API key, and Forecasts by location.', breaks: 'serve' },
    { id: 'over', who: 'ops', title: 'A script makes call number 101; its limit is 100 a minute.', fids: ['limit', 'reject'], win: 'Rio: Call 101 got a polite 429. Everyone else never noticed.', lose: 'Rio: Nothing knew what "100 a minute" meant.', payoff: 'Every key stayed inside its limit.',
      needs: [{ e: 'rule', f: 'limit' }, { e: 'rule', f: 'windowSeconds' }], fix: 'A Rule with a limit and a window.', breaks: 'limit' },
    { id: 'same', who: 'customer', title: 'Two developers sign up in the same second.', fids: ['serve', 'limit'], win: 'Ana: My calls count against my key, not his.', lose: 'Ana: I got throttled for HIS script?', payoff: 'No two clients ever shared a key.',
      needs: [{ e: 'client', flag: 'unique' }], fix: 'A unique index on the API key.',
      fail: { rep: 0.05, cost: 4000, label: 'Two clients shared a key and throttled each other' } },
    { id: 'race', who: 'ops', title: 'Two gateways get the same key\'s 100th call at the same instant.', fids: ['limit'], win: 'Rio: One got the last token. The other got 429.', lose: 'Rio: Both passed. Busy keys run 20% over their limit.', payoff: 'Busy keys stayed at their limit, not over it.',
      needs: [{ e: 'client', flag: 'contended' }], fix: 'Check, refill and take a token in one atomic step (a Lua script in Redis).',
      fail: { rep: 0.03, cost: 3000, label: 'Busy keys ran well over their limits' } },
    { id: 'upgrade', who: 'marketing', title: 'Acme moves to the paid plan.', fids: ['plans'], win: 'Max: Acme got 10x the limit the moment they paid.', lose: 'Max: Acme paid, and still got the free limit.', payoff: 'Paid plans meant higher limits, right away.',
      needs: [{ e: 'plan', f: 'name' }, { e: 'client', link: 'plan' }, { e: 'rule', link: 'plan' }], fix: 'A Client belongs to a Plan, and a Plan has its Rules.', breaks: 'plans' },
    { id: 'halve', who: 'ops', title: 'During an incident, Rio halves the free limit.', fids: ['rules'], win: 'Rio: Every gateway used the new limit within a minute.', lose: 'Rio: There was nothing to change without a deploy.', payoff: 'Limits changed in a minute, without a deploy.',
      needs: [{ e: 'rule', f: 'windowSeconds' }, { e: 'rule', f: 'limit' }], fix: 'Rules kept as data, read by every gateway.', breaks: 'rules' },
    { id: 'left', who: 'customer', title: 'Ana checks how many calls she has left this minute.', fids: ['usage'], win: 'Ana: 37 left, resets in 22 seconds.', lose: 'Ana: No idea how close I am.', payoff: 'Developers saw their limits before hitting them.',
      needs: [{ e: 'client', f: 'apiKey' }, { no: ['client', 'requestCount'] }], fix: 'Read the bucket for the key from Redis; never keep a count on the client row.', breaks: 'usage' }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    serve: ['client', 'forecast'], limit: ['client', 'rule'], reject: ['client', 'rule'],
    rules: ['rule'], plans: ['client', 'plan', 'rule'], usage: ['client']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'ForecastService', names: { client: 'Client', rule: 'Rule', plan: 'Plan', forecast: 'Forecast' } }
    },
    epUpkeep: 0.05,
    resources: { client: 'clients', rule: 'rules', plan: 'plans', forecast: 'forecasts' },
    parents: { me: '/me', plan: '/plans/{id}' },
    traps: {
      clientId: { penalty: { rep: 0.04, label: 'Callers spent other developers\' limits' }, why: 'Who is calling comes from the API key, never from the request.' },
      limit: { penalty: { rep: 0.05, label: 'Callers raised their own limits' }, why: 'Limits come from the rules, never from the caller.' }
    },
    ops: [
      { id: 'getForecast', from: 'A developer\'s app', peak: 1, touch: { r: ['forecast'] }, fid: 'serve', need: 'Apps get a forecast', read: true, match: [{ res: 'forecast', byId: false }], call: 'GET /forecasts?lat=…&lon=…' },
      { id: 'counted', from: 'A developer\'s app', peak: 1, touch: { r: ['forecast'] }, fid: 'limit', need: 'Every call counts against its key\'s limit', read: true, match: [{ res: 'forecast', byId: false }], call: 'GET /forecasts (counted at the gateway)' },
      { id: 'overLimit', from: 'A developer\'s app', peak: 0, touch: { r: ['forecast'] }, fid: 'reject', need: 'A key over its limit calls again', read: true, match: [{ res: 'forecast', byId: false }], oneOf: { codes: [429], why: 'it answers something other than 429, so clients cannot tell "slow down" from "broken" and retry at once.' }, codes: [429], codeWhy: { 429: 'so clients know to back off instead of retrying at once' }, codePenalty: { 429: { rep: 0.05, label: 'Throttled clients retried instantly and made floods worse' } }, call: 'GET /forecasts → 429 Too Many Requests' },
      { id: 'setRule', peak: 0.01, touch: { w: ['rule'] }, fid: 'rules', need: 'Ops changes a limit', read: false, own: true, match: [{ res: 'rule', byId: true }], body: ['limit', 'windowSeconds'], call: 'PUT /rules/{id}' },
      { id: 'upgrade', peak: 0.01, touch: { w: ['plan'] }, fid: 'plans', need: 'Developers move to a paid plan', read: false, own: true, match: [{ res: 'plan', byId: false, parent: 'me' }], body: ['name'], call: 'PUT /me/plan' },
      { id: 'myUsage', peak: 0.05, touch: { r: ['plan'] }, fid: 'usage', need: 'Developers see their limits and what is left', read: true, own: true, match: [{ res: 'plan', byId: false, parent: 'me' }], call: 'GET /me/plan' }
    ],
    reference: [
      { fid: 'serve', verb: 'GET', res: 'forecast', auth: true, rate: true, codes: [200, 401, 429] },
      { fid: 'rules', verb: 'PUT', res: 'rule', byId: true, auth: true, body: ['limit', 'windowSeconds'], codes: [200, 400, 401, 404] },
      { fid: 'plans', verb: 'PUT', parent: 'me', res: 'plan', auth: true, body: ['name'], codes: [200, 400, 401] },
      { fid: 'usage', verb: 'GET', parent: 'me', res: 'plan', auth: true, codes: [200, 401] }
    ],
    bad: [
      { fid: 'serve', verb: 'GET', res: 'forecast', codes: [200] },
      { fid: 'rules', verb: 'PUT', res: 'rule', byId: true, body: ['limit', 'windowSeconds'], codes: [200] },
      { fid: 'plans', verb: 'PUT', parent: 'me', res: 'plan', body: ['name', 'limit'], codes: [200] },
      { fid: 'usage', verb: 'GET', res: 'plan', codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ana', goal: 'shows the weather in her app', steps: ['serve'], win: 'Forecast in a blink, every time.', lose: 'The API did not answer.', meh: 'It works, but it is slow at the top of the hour.' },
    { who: 'ops', name: 'Rio', goal: 'survives a runaway script', steps: ['limit', 'reject'], win: 'The script got 429s; nobody else noticed.', lose: 'One script took everyone down again.', meh: 'We held, but some keys went well over.' },
    { who: 'marketing', name: 'Max', goal: 'sells a paid plan', steps: ['plans', 'serve'], win: 'Paid, upgraded, more calls, instantly.', lose: 'They paid and got nothing extra.', meh: 'It worked after a deploy.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 1 }],
  shop: ['edge', 'gateway', 'svc-api', 'svc-rules', 'sql', 'nosql', 'cache', 'monitor'],
  layoutAdds: {},
  splitReads: { read: 'serve', write: 'rules' },
  designRisks: [],
  quickSpike: { x: 3, hits: ['limit', 'serve'], title: 'An app goes viral: 3x normal calls' },
  incidents: [
    SDT.events.spike({ id: 'loop', tests: 'scale', hits: ['limit', 'serve'], affects: ['gateway', 'cache', 'svc-api'], rep: 0.12, hotfix: { label: 'More gateway copies and a bigger Redis for the buckets', cost: 9000, lag: 2, kind: 'infra', early: 'Scaling the gateway and Redis in the deep dives' }, title: 'A runaway script floods the API', icon: 'bolt', atRisk: 30, paths: [{ fid: 'limit', label: 'limit checks', hint: '(scale the gateway out and Redis up in the deep dives)' }, { fid: 'serve', label: 'forecasts', hint: '(a cache in front takes most of the load)' }], partial: 'scaleOk', fix: 'The gateway turns the flood away at Redis speed; forecasts keep answering from the cache.' }),
    SDT.events.abuse({ id: 'scrape', tests: 'security', hits: ['serve'], affects: ['gateway', 'svc-api'], rep: 0.16, hotfix: { label: 'API keys and a rate limit at the gateway', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway in Build and the rate-limit switch on the forecast endpoint' }, title: 'A scraper hammers forecasts without limits', icon: 'bug', atRisk: 25, op: 'getForecast', whys: { open: 'the forecast service is open to the internet with no gateway', noLimit: 'the forecast endpoint has no rate limit, so nothing slows a caller down', other: 'no gateway to enforce the limit' }, fix: 'The gateway holds each key to its limit.' }),
    SDT.events.stories({ id: 'race', kind: 'works', hits: ['limit'], affects: ['gateway', 'cache'], rep: 0.06, hotfix: { label: 'Make the bucket update atomic (a Lua script)', cost: 5000, lag: 2, kind: 'data', early: 'The Contended tool on the Client' }, title: 'Busy keys race past their limits', icon: 'fire', atRisk: 8, stories: [{ story: 'race', why: 'gateways read the count and write it back separately, so two at once both pass' }], partial: false, fix: 'One atomic step per check: the last token goes to exactly one call.' }),
    SDT.events.availability({ id: 'redisdown', tests: 'avail', hits: ['limit', 'serve'], affects: ['cache', 'gateway'], rep: 0.08, hotfix: { label: 'A Redis replica in another zone, and monitoring', cost: 7000, lag: 2, kind: 'infra', early: 'Redundancy on Redis in the deep dives, and Azure Monitor' }, title: 'The Redis node holding the buckets restarts', icon: 'db', atRisk: 12, fid: 'limit', ok: 99.9, partialAt: 99.7, why: 'every call waits on the limit check, so while Redis restarts the gateway must block everything or let everything through', fix: 'The replica takes over in seconds; monitoring catches it first.' }),
    SDT.events.apiCodes({ id: 'retry', kind: 'works', hits: ['reject'], affects: ['gateway'], rep: 0.1, hotfix: { label: 'Answer 429 with Retry-After and the X-RateLimit headers', cost: 4000, lag: 3, kind: 'contract', early: 'The 429 status code in the API step', why: 'Client libraries already shipped must learn the new answer.' }, title: 'Throttled clients retry instantly', icon: 'refresh', atRisk: 15, op: 'overLimit', any: [429], why: 'over-limit calls answer an error that looks like a failure, so clients retry at once and the flood doubles', fix: 'A 429 with Retry-After tells good clients exactly how long to wait.' })
  ],
  layouts: {
    full: { items: [['g', 'gateway', 2, 1, null, { inst: 1 }], ['rc', 'cache', 2, 0, null, { size: 1 }], ['api', 'svc-api', 3, 1], ['fdb', 'nosql', 4, 1], ['fc', 'cache', 4, 0], ['rs', 'svc-rules', 3, 2], ['rdb', 'sql', 4, 2], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'rc'], ['g', 'api'], ['api', 'fdb'], ['api', 'fc'], ['g', 'rs'], ['rs', 'rdb'], ['rs', 'rc']] },
    lean: { items: [['g', 'gateway', 2, 1], ['api', 'svc-api', 3, 1], ['fdb', 'sql', 4, 1]], roads: [['internet', 'g'], ['g', 'api'], ['api', 'fdb']] },
    exposed: { items: [['api', 'svc-api', 3, 1], ['fdb', 'sql', 4, 1]], roads: [['internet', 'api'], ['api', 'fdb']] }
  },
  idealCells: { 'limit|latency': 3, 'limit|scale': 2, 'limit|avail': 2, 'serve|latency': 2, 'serve|scale': 2 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['serve', 'limit', 'reject', 'rules'], asked: ['loop', 'plans'], layout: 'full', expect: { stars: [3, 3], working: ['serve', 'limit', 'reject', 'rules'], onTime: true } },
    { id: 'monolith', name: 'Reference design on one Microservice (a monolith)', svcs: 'one', team: 4, scope: ['serve', 'limit', 'reject', 'rules'], asked: ['loop', 'plans'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (no forecast cache, no monitoring)', team: 4, scope: ['serve', 'limit', 'reject', 'rules'], asked: ['loop'], layout: 'full', drop: ['fc', 'm'], expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, no atomic buckets, every API shortcut, exposed service)', asked: [], scope: ['serve', 'limit', 'reject', 'rules', 'billing'], layout: 'exposed', api: 'bad', model: { client: { flags: {}, add: ['requestCount'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only', team: 4, scope: ['serve', 'limit', 'reject'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'Buckets not atomic, keys not unique', team: 4, scope: ['serve', 'limit', 'reject', 'rules'], layout: 'full', model: { client: { flags: {} } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['serve', 'limit', 'reject', 'rules'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'lean', name: 'Lean: no shared Redis (limits cannot be enforced)', team: 4, scope: ['serve', 'limit', 'reject', 'rules'], layout: 'lean', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Service open to the internet', team: 4, scope: ['serve', 'limit', 'reject'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'plans', name: 'Reference plus paid plans', team: 4, scope: ['serve', 'limit', 'reject', 'rules', 'plans'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'trap', name: 'Plus usage billing', team: 4, scope: ['serve', 'limit', 'reject', 'rules', 'billing'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['serve', 'limit', 'reject', 'rules'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: identify each client (an API key, a user or an IP), enforce configurable rules such as 100 calls a minute, and reject the excess with 429 and headers saying what is left and when it resets. Out of scope: analytics, long-term storage of requests, billing.',
    invest: 'The check runs on every call: under about 10 ms added. Highly available, because it sits in front of everything; eventual consistency between gateways is fine (a few calls over is acceptable). Plan for floods many times normal: that is what it is for.',
    model: 'Core entities: Rules (limit, window, who and which endpoints), Clients (an API key, on a plan) and the requests checked against them, which are counted, not stored. The token bucket per client lives in Redis, not in the database.',
    api: 'The limiter is not a public API: internally it is isRequestAllowed(clientId, ruleId) returning passes, remaining and reset time. Publicly, every call either passes or gets 429 with X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset and Retry-After. Admin endpoints change rules.',
    build: 'Put the limiter at the API gateway: in-process limits see only one server\'s traffic, and a separate service adds a hop. Token buckets live in a shared Redis so every gateway sees the same counts; read, refill and take in one atomic step (a Lua script). Deep dives: shard Redis by client key past about 50k to 100k checks a second, a replica per shard for failover, fail closed or open, and rules pushed or polled to the gateways.',
    launch: 'Deep dives here: the algorithm (token bucket for bursts), atomic updates, Redis scaling and failover, and the failure mode.'
  },
  briefs: {
    model: { who: 'eng1', text: 'What does a limit need to know? Who is calling, and what their rule says.' },
    build: { who: 'eng3', text: 'The check runs on every call. Where does it live, and where do the counts live?' }
  },
  ceo: {
    scope: ['Pick what ships at relaunch. Everything else goes in the bin.', 'The limit first. Nice-to-haves later.'],
    invest: ['Where does it hurt most if the limiter breaks?'],
    model: ['What does a limit need to remember?'],
    api: ['Developers only see the API. Make "slow down" clear.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
