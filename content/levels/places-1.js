/* Level 7: nearby places (Hello Interview's "Yelp"). Search businesses by
   location, name and category; see a business and its reviews; leave one
   review per business. The lessons: a geospatial index (scanning every row
   to measure distance is far too slow), a search engine for text plus
   location plus category in one query, the average rating stored on the
   business and updated safely (optimistic concurrency), one review per user
   per business enforced by a unique constraint, and named areas for
   "restaurants in the Mission". Read-heavy, eventually consistent. */
SDT.define('level', 'places-1', {
  name: 'Nearby', domain: 'nearby.city',
  subtitle: 'local business search and reviews',
  problem: { name: 'Design a local business review site like Yelp', text: 'Search businesses by location, name and category; read and write reviews with star ratings.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/yelp', level: 'Medium' },
  order: 7,
  briefing: [
    { text: '{designer}! Welcome to Nearby. You are our new lead designer.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'Hungry? Open the app: the best tacos within a mile, with honest stars.', mood: 'happy', fx: 'store' },
    { text: 'Search has to feel instant. Nobody waits for tacos.', mood: 'idle', fx: 'clock', emph: ['instant'] },
    { text: 'And the stars must be fair: one review per person per place.', mood: 'sweat', fx: 'cards', emph: ['one review per person'] },
    { text: 'Saturday at 7 pm, the whole city searches at once.', mood: 'sweat', fx: 'spike', emph: ['the whole city'] },
    { text: 'We launch in {days} days with {cash} and {team} engineers.', mood: 'idle', fx: 'money', emph: ['{days} days', '{cash}'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'bolt', text: 'Saturday evening: the whole city searches at once' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Businesses pay for placement: every search is revenue' }
  ],
  seed: 'We are launching a local business guide: people search for businesses near them by name and category, read reviews, and leave a star rating. Search must be fast; each person may review a business only once. We launch in {days} days; Saturday evenings the whole city searches at once.',
  cash: 150000,
  team: {
    start: 3, max: 8, salary: 400, hireFee: 3000, rampDays: 0.6, onCall: 1, perFeature: 0.3,
    mgrSalary: 600, mgrMax: 1, mgrRamp: 2, phaseDays: 4, lateRamp: 0.5,
    selfOrg: 5, span: 8, drag: 0.02, dragManaged: 0.01, overDrag: 0.06,
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 25,
  points: 11,
  pointCost: 2000,
  entityDays: 0.5,
  questionDays: 0.5,
  season: 180,
  dailyRevenue: 4200,
  latePenalty: 15000,
  creditLine: 60000,
  loanFee: 0.15,
  overPointCost: 2,
  stars: [320000, 440000, 515000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'person', many: 'people', One: 'Person', Many: 'People', peak: 'Saturday evening', Peak: 'Saturday evening' },
  examples: { nouns: 'a business, a review, a user', relate: 'a business <i>has many</i> reviews, and a review <i>belongs to</i> the user who wrote it.' },
  sample: { name: 'Luna Tacos', category: 'tacos', latitude: 37.7599, longitude: -122.4148, hours: '11:00-23:00', avgRating: 4.6, reviewCount: 2140, rating: 5, text: 'Best tacos of my life.', boundary: 'POLYGON((…))', q: 'tacos', query: 'tacos' },
  revenueFeature: 'search',
  revenueWhy: 'Nobody could search: no searches, no placement revenue',
  discovery: ['search'],
  speedFeature: 'search',

  features: [
    { id: 'search', title: 'Find places nearby', fr: 'search for businesses near them by name and category', icon: 'search', by: 'customer', days: 4, kind: 'core', read: true, lat: 700, betterLat: 150, says: 'Tacos, near me, open now. Go.', build: { svc: 'svc-place', store: ['sql', 'nosql'], better: 'searchidx' }, implies: { shape: 'Read-heavy: most traffic is searches, under 500 ms.', data: 'Each business\'s location, name and category.', store: 'Measuring the distance to every business on every search is far too slow. A geospatial index finds what is near; a search engine (Azure AI Search geo filters) handles location, words and category in one query.', components: ['searchidx', 'svc-place', 'cache'], concepts: ['geo-index', 'inverted-index'] } },
    { id: 'view', title: 'See a business and its reviews', fr: 'see a business with its reviews', icon: 'store', by: 'customer', days: 3, kind: 'core', read: true, lat: 300, says: 'Show me the menu, the hours, and what people said.', build: { svc: 'svc-place', store: ['sql', 'nosql'] }, implies: { shape: 'Read-heavy; popular places are read again and again.', data: 'The business and its reviews, newest first, a page at a time.', store: 'A cache in front for popular businesses; reviews paged with a cursor.', components: ['svc-place', 'cache'], concepts: ['cache-aside', 'cursor-pagination'] } },
    { id: 'review', title: 'Leave a review', fr: 'leave a 1 to 5 star rating with optional text', icon: 'star', by: 'customer', days: 3, kind: 'core', read: false, lat: 180, says: 'Best tacos of my life. Five stars.', build: { svc: 'svc-place', store: ['sql', 'nosql'] }, implies: { shape: 'Far fewer writes than reads.', data: 'A review: who, which business, the stars, the text.', store: 'One review per user per business: a unique constraint on (user, business) enforces it.', components: ['svc-place', 'sql'], concepts: ['unique-key'] } },
    { id: 'rating', title: 'Sort by rating', fr: 'see each business\'s average rating in search results', icon: 'bolt', by: 'marketing', days: 3, kind: 'ok', boost: 0.12, read: true, lat: 300, says: 'Four and a half stars, right there in the list.', build: { svc: 'svc-place', store: ['sql', 'nosql'], better: 'searchidx' }, implies: { shape: 'Read with every search; written with every review.', data: 'The average rating and the number of reviews, on the business.', store: 'Averaging every review on every search is too slow. Keep the average and the count on the business and update them with each review, safely (optimistic concurrency), so two reviews at once do not lose one.', components: ['svc-place'], concepts: ['optimistic-concurrency'] } },
    { id: 'areas', title: 'Search a neighborhood', fr: 'search within a neighborhood or city by name', icon: 'globe', by: 'customer', days: 3, kind: 'ok', boost: 0.08, read: true, lat: 300, betterLat: 180, says: 'Brunch in the Mission, not "within 2 miles".', build: { svc: 'svc-place', store: ['sql', 'nosql'], better: 'searchidx' }, implies: { shape: 'Read with searches.', data: 'Named areas and their boundaries.', store: 'A table of named areas with their shapes; the search filters to the area instead of a radius.', components: ['searchidx'], concepts: ['geo-index'] } },
    { id: 'hours', title: 'Open now', fr: 'see whether a business is open right now', icon: 'clock', by: 'customer', days: 2, kind: 'nice', boost: 0.03, read: true, lat: 300, says: 'Do not send me to a closed taco truck.', build: { svc: 'svc-place', store: ['sql', 'nosql'] }, implies: { shape: 'Read with every view.', data: 'Opening hours on the business.', store: 'A field on the business; time zones matter.', components: ['svc-place'], concepts: [] } },
    { id: 'map', title: 'Interactive map view', fr: 'browse results on an interactive map', icon: 'globe', by: 'marketing', days: 9, kind: 'trap', boost: 0.01, says: 'Everyone wants a map!', build: null, implies: { shape: 'Tiles, panning, clustering.', data: 'Map tiles.', store: 'A client feature on top of the same search. Hello Interview puts the map view out of scope.', components: [], concepts: [] } },
    { id: 'recs', title: 'Personal recommendations', fr: 'get recommendations picked for them', icon: 'spark', by: 'marketing', days: 11, kind: 'trap', boost: 0.01, says: 'AI picks your dinner!', build: null, implies: { shape: 'Models and every user\'s history.', data: 'Behavior, features.', store: 'A recommendation system. Out of scope.', components: [], concepts: [] } },
    { id: 'reserve', title: 'Table reservations', fr: 'book a table', icon: 'clock', by: 'marketing', days: 10, kind: 'trap', boost: 0.01, says: 'Let them book right in the app!', build: null, implies: { shape: 'Availability, holds, no-shows.', data: 'Tables, slots, bookings.', store: 'A booking system (and a contention problem of its own).', components: [], concepts: [] } },
    { id: 'owners', title: 'Owner dashboards', fr: 'manage their business page as an owner', icon: 'users', by: 'ops', days: 8, kind: 'trap', boost: 0.01, says: 'Owners want to edit their pages.', build: null, implies: { shape: 'An admin product.', data: 'Owners, claims, edits.', store: 'Admin business management is out of scope for launch.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'ratings', who: 'marketing', phase: 'scope', q: 'Must search results show average ratings at launch?', world: 'ratings' },
    { id: 'hoods', who: 'customer', phase: 'scope', q: 'Do people search by neighborhood names, or just by distance?', world: 'hoods' },
    { id: 'logo', who: 'marketing', phase: 'scope', q: 'Should the map pin be red or orange?', world: 'pin' },
    { id: 'sat', who: 'ops', phase: 'invest', q: 'How busy does Saturday evening get?', world: 'spike' },
    { id: 'fresh', who: 'customer', phase: 'invest', q: 'Must a new review show up in search the instant it is posted?', world: 'fresh' },
    { id: 'theme', who: 'marketing', phase: 'invest', q: 'Should reviews have a dark mode?', world: 'theme' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many daily users should we plan for, and how many businesses?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'How many searches are there for every review written?', world: 'rw' }
  ],
  world: {
    ratings: { label: 'Ratings in results', options: [
      { id: 'later', weight: 2, a: 'Nice to have. The business page shows them.', effect: {}, gain: 'Ratings in results are optional at launch.' },
      { id: 'now', weight: 3, a: 'Yes. Stars in the list are why people use us.', effect: { needed: ['rating'] }, gain: 'Ratings in results are a must at launch: ship them.',
        features: { rating: { kind: 'core', boost: 0.12, missing: 0.25, missingWhy: 'No ratings in results: people went back to the old app' } } }
    ] },
    hoods: { label: 'Neighborhoods', options: [
      { id: 'radius', weight: 3, a: 'Mostly "near me". Neighborhoods are nice to have.', effect: {}, gain: 'Neighborhood search is optional.' },
      { id: 'names', weight: 2, a: 'People say "brunch in the Mission" all the time.', effect: {}, gain: 'Neighborhood search matters to people.' }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 130000 }, note: 'The seed round came in short' },
      { id: 'rush', weight: 1, level: { days: 21 }, note: 'We want to launch before summer' }
    ] },
    spike: { label: 'Saturday evening', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'Saturday at 7, about 10 times a quiet hour.', effect: { reveal: 'sat', hints: ['search|scale', 'search|latency'] }, gain: 'Saturday evening brings about 10x.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'Smaller launch cities this season', a: 'Our launch cities are small. Maybe 3 times normal.', effect: { reveal: 'sat', hints: ['search|scale', 'search|latency'] }, gain: 'Saturday brings about 3x.',
        nfr: { 'search|scale': { want: [1, 2], why: 'Saturday is about 3x this season; 3x is enough.' } } }
    ] },
    fresh: { label: 'Freshness', options: [
      { id: 'minute', weight: 1, a: 'A minute or so is fine.', effect: { hints: ['search|consist'] }, gain: 'Search can be eventually consistent.' },
      { id: 'soon', weight: 1, a: 'Soon is fine. Nobody refreshes waiting for their own review.', effect: { hints: ['search|consist'] }, gain: 'Search can be eventually consistent.' }
    ] },
    pin: { label: 'Pin color', options: [
      { id: 'red', a: 'Red, like hot sauce. Does that change the index?', effect: {} },
      { id: 'orange', a: 'Orange. Can we talk about search now?', effect: {} }
    ] },
    theme: { label: 'Dark mode', options: [
      { id: 'yes', a: 'Sure, why not. Does it change the database?', effect: {} },
      { id: 'later', a: 'Later. Can we get back to the design?', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 100e6, biz: 10e6, a: 'About 100 million daily users and 10 million businesses.', effect: { hints: ['search|scale', 'search|latency'] }, gain: '100M daily users, 10M businesses.' },
      { id: 'mid', weight: 2, n: 10e6, biz: 2e6, a: 'About 10 million daily users and 2 million businesses at launch.', effect: { hints: ['search|scale', 'search|latency'] }, gain: '10M daily users, 2M businesses.' }
    ] },
    rw: { label: 'Reads to writes', options: [
      { id: 'heavy', weight: 3, ratio: 500, a: 'Hundreds of searches for every review.', effect: { hints: ['search|latency'] }, gain: 'Read-heavy: search is the path to make fast.' },
      { id: 'mid', weight: 2, ratio: 100, a: 'About a hundred searches for every review.', effect: { hints: ['search|latency'] }, gain: 'Read-heavy: search is the path to make fast.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives). */
  estimates: [
    { id: 'qps', ask: 'Searches per second on Saturday evening', unit: 'searches/s', uses: ['dau', 'spike'],
      given: W => [`${SDT.num(W.dau.n)} daily users, about 5 searches each`, `Saturday evening reaches about ${W.L.dropX}x normal`],
      value: W => W.dau.n * 5 / 86400 * W.L.dropX,
      slips: (W, t) => [W.dau.n * 5 / 86400, t * 1000, W.dau.n * 5 * W.L.dropX / 3600],
      how: ['Users times searches each, over about 100,000 seconds.', '500 million a day is about 5,000 a second.', 'Times the peak.'],
      decision: { q: n => `At about ${SDT.num(n)} searches a second, how do you serve search? One search replica answers a few thousand queries a second.`,
        options: [{ id: 'replicas', text: 'Several search replicas, with a cache for the most common searches' }, { id: 'one', text: 'One search replica' }],
        right: n => n > 3000 ? 'replicas' : 'one',
        why: { replicas: 'Replicas share the queries; the cache answers repeats ("pizza near Union Square").', one: 'One replica answers this many with room to spare.' } } },
    { id: 'index', ask: 'Size of the business index', unit: 'bytes', uses: ['dau'],
      given: W => [`About ${SDT.num(W.dau.biz)} businesses`, 'Each: name, category, location, rating, about 1 KB'],
      value: W => W.dau.biz * 1000,
      how: ['Businesses times bytes each.', '10 million times 1 KB is 10 GB.', 'One database or index holds terabytes.'],
      decision: { q: n => `At about ${SDT.bytes(n)}, do the businesses need to be split across machines to fit?`,
        options: [{ id: 'no', text: 'No: it fits on one; add replicas for reads' }, { id: 'yes', text: 'Yes: shard the businesses by region' }],
        right: n => n < 2e12 ? 'no' : 'yes',
        why: { no: 'Ten gigabytes fits on one machine; replicas are for read traffic, not size.', yes: 'Sharding ten gigabytes adds cross-shard searches for nothing.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'A geospatial search index, and a cache for popular places.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb on Saturday evening.', deliver: 'Search replicas, a cache and a CDN.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works.', deliver: 'A gateway, a CDN, caches that keep serving, monitoring.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every search sees the latest review at once.', deliver: 'Strong: search the database directly. Eventual: the index catches up in seconds.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether a review can ever be lost.', deliver: 'A replicated managed store.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'Sign-in and rate limits for reviews at API Management; a WAF for scrapers.' }
  ],
  risks: [
    { id: 'fast', icon: 'clock', who: 'investor0', ask: 'Hungry people search. How fast?', text: 'Hungry people do not wait.', cells: ['search|latency'] },
    { id: 'sat', icon: 'bolt', who: 'investor1', ask: 'Saturday at 7, the whole city searches. What can it take?', text: 'Saturday evenings spike.', asked: 'sat', unknown: 'How big? Nobody has said yet.', cells: ['search|scale'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If search is down, the app is useless. Uptime?', text: 'No search, no app.', cells: ['search|avail'] },
    { id: 'fresh', icon: 'refresh', who: 'investor0', ask: 'Must every search reflect a review posted a second ago?', text: 'Reviews take a moment to show.', asked: 'fresh', cells: ['search|consist'] },
    { id: 'fake', icon: 'lock', who: 'ceo', ask: 'Fake reviews kill trust. Who may write one?', text: 'Fake reviews kill trust.', cells: ['review|security'] },
    { id: 'lost', icon: 'db', who: 'ceo', ask: 'A review that vanishes angers its writer. Durable?', text: 'Reviews must not vanish.', cells: ['review|durab'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'search|latency', want: [2], why: 'Hello Interview targets search under 500 ms; a geospatial index gets well under 200.' },
    { cell: 'search|scale', want: [2], why: 'Saturday evening brings about 10x.' },
    { cell: 'search|avail', want: [2], why: 'Without search the app is useless; availability over consistency.' },
    { cell: 'review|security', want: [1], why: 'Only signed-in people review, with a rate limit against review bombing.' },
    { cell: 'review|durab', want: [1], why: 'Reviews must never vanish once posted.' },
    { cell: 'search|consist', bad: [2], why: 'Eventual consistency is fine: a new review can take seconds to reach search. Strong would rule out the index and the cache.' }
  ],

  entities: [
    { id: 'business', name: 'Business', hint: 'A place you can find and review', fields: ['name', 'category', 'latitude', 'longitude', 'hours', 'avgRating', 'reviewCount'], why: 'The heart of search: where it is, what it is, how it is rated.' },
    { id: 'review', name: 'Review', hint: 'Stars and words from one person', fields: ['rating', 'text', 'createdAt'], why: 'One user\'s rating of one business.' },
    { id: 'user', name: 'User', hint: 'Who searches and reviews', fields: ['name', 'email'], why: 'The person writing reviews.' },
    { id: 'area', name: 'Area', hint: 'A named neighborhood or city', fields: ['name', 'boundary'], why: 'Named places with their shapes, so "the Mission" becomes a filter.' },
    { id: 'location', name: 'Location', decoy: true, hint: 'Where a business is', why: 'A location is latitude and longitude on the Business, not a table of its own.' },
    { id: 'category', name: 'Category', decoy: true, hint: 'Tacos, dentists...', why: 'A category is a field on the Business for this launch.' },
    { id: 'rating', name: 'Rating', decoy: true, hint: 'One to five stars', why: 'A rating is a number on the Review; the average lives on the Business.' },
    { id: 'map', name: 'Map', decoy: true, hint: 'Where results are drawn', why: 'The map is a view, and out of scope.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'People search for a business near them by name and category, read each review, and add their own rating. One review per user per business.' },
    { who: 'customer', src: 'cards', fid: 'areas', text: 'I search by area: brunch in the Mission.' },
    { who: 'eng1', src: 'tech', text: 'Each business has a location. Measuring the distance to every one on every search will not scale.' },
    { who: 'marketing', src: 'idea', text: 'Could results show up on a map?' }
  ],
  nouns: [
    { word: 'business', ent: 'business', src: 'brief' }, { word: 'review', ent: 'review', src: 'brief' }, { word: 'user', ent: 'user', src: 'brief' },
    { word: 'category', ent: 'category', src: 'brief' }, { word: 'rating', ent: 'rating', src: 'brief' },
    { word: 'area', ent: 'area', src: 'cards' }, { word: 'location', ent: 'location', src: 'tech' }, { word: 'map', ent: 'map', src: 'idea' }
  ],
  tables: { business: 'businesses', review: 'reviews', user: 'users', area: 'areas' },
  lines: [],
  fieldTraps: {
    reviewsJson: { why: 'Every review kept inside the business row makes the row grow without end, and two reviews at once overwrite each other.', penalty: { rep: 0.03, label: 'Reviews went missing when two were posted at once' } }
  },
  calls: {
    review: [
      { id: 'once', tool: 'unique', q: 'May a user review the same business more than once?', yes: { flag: 'unique' }, ifYes: 'Adds a unique constraint on (user_id, business_id): a second review answers 409 Conflict (or edits the first).', ifNo: 'Anyone can post five stars for their own restaurant fifty times.' }
    ],
    business: [
      { id: 'avg', tool: 'copy', q: 'Keep the average rating and review count on the business?', yes: { f: 'avgRating' }, ifYes: 'Adds avg_rating and review_count, updated with each review: search shows stars without averaging thousands of reviews.', ifNo: 'Every search averages every review of every result.' },
      { id: 'race', tool: 'contended', q: 'Can two reviews update the same business\'s average at once?', yes: { flag: 'contended' }, ifYes: 'Adds a version: each update applies only if the version still matches, and retries otherwise, so no review is lost from the average.', ifNo: 'Two reviews at once can both read the old average, and one is lost.' },
      { id: 'embed', tool: 'json', q: 'Keep all reviews inside the business row?', yes: { f: 'reviewsJson' }, trap: true, ifYes: 'Adds reviews_json to businesses: one read gets everything.', ifNo: 'Reviews are rows of their own.' }
    ]
  },
  modelRef: {
    business: { fields: ['name', 'category', 'latitude', 'longitude', 'hours', 'avgRating', 'reviewCount'], flags: { contended: true } },
    review: { fields: ['rating', 'text', 'createdAt'], links: ['business', 'user'], flags: { unique: true } },
    user: { fields: ['name', 'email'] },
    area: { fields: ['name', 'boundary'] }
  },
  stories: [
    { id: 'tacos', who: 'customer', title: 'Ana searches "tacos" near her.', fids: ['search'], win: 'Ana: Six taco places within a mile, in a blink.', lose: 'Ana: It has no idea where anything is.', payoff: 'Every search found what was near.',
      needs: [{ e: 'business', f: 'latitude' }, { e: 'business', f: 'longitude' }, { e: 'business', f: 'category' }], fix: 'A Business with its latitude, longitude and category.', breaks: 'search' },
    { id: 'page', who: 'customer', title: 'Ana opens Luna Tacos.', fids: ['view'], win: 'Ana: 2,140 reviews, newest first.', lose: 'Ana: No reviews attached to it.', payoff: 'Every business page showed its reviews.',
      needs: [{ e: 'review', link: 'business' }], fix: 'A Review belongs to a Business.', breaks: 'view' },
    { id: 'write', who: 'customer', title: 'Kai gives Luna Tacos five stars.', fids: ['review'], win: 'Kai: Posted. My five stars, my words.', lose: 'Kai: Whose review is this?', payoff: 'Every review kept its writer and its place.',
      needs: [{ e: 'review', f: 'text' }, { e: 'review', link: 'user' }, { e: 'review', link: 'business' }, { e: 'review', f: 'rating' }], fix: 'A Review belongs to a User and a Business, with its rating.', breaks: 'review' },
    { id: 'stuff', who: 'ops', title: 'A restaurant owner posts five stars for himself, fifty times.', fids: ['review'], win: 'Rio: The second one got a polite "you already reviewed this".', lose: 'Rio: Fifty five-star reviews from one account.', payoff: 'One person, one review, one place.',
      needs: [{ e: 'review', flag: 'unique' }], fix: 'A unique constraint on (user, business).',
      fail: { rep: 0.06, cost: 5000, label: 'Ratings were stuffed: one account, many reviews' } },
    { id: 'stars', who: 'marketing', title: 'The search list shows each place\'s stars.', fids: ['rating'], win: 'Max: 4.6 stars, right in the list, instantly.', lose: 'Max: Search averages thousands of reviews per result and crawls.', payoff: 'Stars in every result, fast.',
      needs: [{ e: 'business', f: 'avgRating' }], fix: 'The average rating kept on the Business, updated with each review.', breaks: 'rating' },
    { id: 'race', who: 'ops', title: 'Two reviews of the same place arrive in the same millisecond.', fids: ['rating', 'review'], win: 'Rio: Both counted: 2,141 and 2,142.', lose: 'Rio: One review vanished from the average.', payoff: 'No review ever fell out of an average.',
      needs: [{ e: 'business', flag: 'contended' }, { no: ['business', 'reviewsJson'] }], fix: 'Update the average only if the version still matches; retry otherwise.',
      fail: { rep: 0.02, cost: 2000, label: 'Averages drifted: reviews were lost from them' } },
    { id: 'mission', who: 'customer', title: 'Ana searches "brunch in the Mission".', fids: ['areas'], win: 'Ana: Only places inside the Mission. Perfect.', lose: 'Ana: It searched near "Mission Street" in another city.', payoff: 'Neighborhood searches stayed inside the neighborhood.',
      needs: [{ e: 'area', f: 'boundary' }], fix: 'An Area with its name and boundary.', breaks: 'areas' },
    { id: 'open', who: 'customer', title: 'Kai filters to "open now" at 11 pm.', fids: ['hours'], win: 'Kai: Three places, all open.', lose: 'Kai: Drove to a closed taco truck.', payoff: '"Open now" meant open.',
      needs: [{ e: 'business', f: 'hours' }], fix: 'Opening hours on the Business.', breaks: 'hours' }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    search: ['business'], view: ['business', 'review'], review: ['user', 'business', 'review'],
    rating: ['business'], areas: ['business', 'area'], hours: ['business']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'PlaceService', names: { business: 'Business', review: 'Review', user: 'User', area: 'Area' } }
    },
    epUpkeep: 0.05,
    resources: { business: 'businesses', review: 'reviews', user: 'users', area: 'areas' },
    parents: { me: '/me', business: '/businesses/{id}' },
    traps: {
      avgRating: { penalty: { rep: 0.05, label: 'Owners set their own average ratings' }, why: 'The average comes from the reviews, computed by the server.' },
      userId: { penalty: { rep: 0.05, label: 'People posted reviews as other people' }, why: 'Who is reviewing comes from the sign-in token.' }
    },
    ops: [
      { id: 'searchBiz', peak: 1, touch: { r: ['business'] }, fid: 'search', need: 'People search for places nearby', read: true, public: true, list: true, match: [{ res: 'business', byId: false }], call: 'GET /businesses?lat=…&lon=…&q=…&category=…&cursor=…' },
      { id: 'getBiz', peak: 0.5, touch: { r: ['business'] }, fid: 'view', need: 'People open a business', read: true, public: true, match: [{ res: 'business', byId: true }], call: 'GET /businesses/{id}' },
      { id: 'listReviews', peak: 0.4, touch: { r: ['review'] }, fid: 'view', need: 'People read its reviews', read: true, public: true, list: true, match: [{ res: 'review', byId: false, parent: 'business' }], call: 'GET /businesses/{id}/reviews?cursor=…' },
      { id: 'postReview', peak: 0.02, touch: { w: ['review'], u: ['business'] }, fid: 'review', need: 'People leave a review', read: false, own: true, match: [{ res: 'review', byId: false, parent: 'business' }], body: ['rating', 'text'], codes: [409], codeWhy: { 409: 'so a second review of the same place says "you already reviewed this" instead of a vague error' }, codePenalty: { 409: { rep: 0.02, label: 'People got vague errors when reviewing twice' } }, call: 'POST /businesses/{id}/reviews' },
      { id: 'byRating', peak: 0.6, touch: { r: ['business'] }, fid: 'rating', need: 'People see stars in the results', read: true, public: true, list: true, match: [{ res: 'business', byId: false }], call: 'GET /businesses?…&sort=rating' },
      { id: 'byArea', peak: 0.3, touch: { r: ['business', 'area'] }, fid: 'areas', need: 'People search within a neighborhood', read: true, public: true, list: true, match: [{ res: 'business', byId: false }], call: 'GET /businesses?area=the-mission&q=brunch' },
      { id: 'openNow', peak: 0.2, touch: { r: ['business'] }, fid: 'hours', need: 'People filter to places open now', read: true, public: true, list: true, match: [{ res: 'business', byId: false }], call: 'GET /businesses?…&open=now' }
    ],
    reference: [
      { fid: 'search', verb: 'GET', res: 'business', page: 'cursor', q: true, codes: [200, 400] },
      { fid: 'view', verb: 'GET', res: 'business', byId: true, codes: [200, 404] },
      { fid: 'view', verb: 'GET', parent: 'business', res: 'review', page: 'cursor', codes: [200, 404] },
      { fid: 'review', verb: 'POST', parent: 'business', res: 'review', auth: true, rate: true, body: ['rating', 'text'], codes: [201, 400, 401, 404, 409, 429] }
    ],
    bad: [
      { fid: 'search', verb: 'GET', res: 'business', codes: [200] },
      { fid: 'view', verb: 'GET', res: 'business', byId: true, auth: true, codes: [200] },
      { fid: 'view', verb: 'GET', parent: 'business', res: 'review', codes: [200] },
      { fid: 'review', verb: 'POST', parent: 'business', res: 'review', body: ['rating', 'text', 'userId', 'avgRating'], codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ana', goal: 'finds dinner', steps: ['search', 'view'], win: 'Found tacos, read the reviews, went.', lose: 'Search found nothing.', meh: 'Found them, slowly.' },
    { who: 'customer', name: 'Kai', goal: 'reviews his favorite place', steps: ['review'], win: 'Five stars, posted.', lose: 'The review never saved.', meh: 'Posted, eventually.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 1 }],
  shop: ['edge', 'gateway', 'svc-place', 'sql', 'nosql', 'cache', 'searchidx', 'queue', 'worker', 'monitor'],
  layoutAdds: {},
  designRisks: [],
  quickSpike: { x: 3, hits: ['search'], title: 'A busy Friday: 3x normal searches' },
  incidents: [
    SDT.events.spike({ id: 'saturday', tests: 'scale', hits: ['search', 'view'], affects: ['searchidx', 'svc-place', 'cache', 'edge'], rep: 0.12, hotfix: { label: 'A CDN, a cache and search replicas', cost: 10000, lag: 3, kind: 'infra', early: 'Front Door, Redis and scaling in the deep dives' }, title: 'Saturday at 7: the whole city searches', icon: 'bolt', atRisk: 30, paths: [{ fid: 'search', label: 'search', hint: '(the CDN and cache take repeats; scale the rest in the deep dives)' }, { fid: 'view', label: 'business pages', hint: '(a cache in front of popular places)' }], partial: 'scaleOk', fix: 'Repeat searches come from the edge and the cache; the index and the service scale out.' }),
    { id: 'scan', tests: 'latency', hits: ['search'], affects: ['searchidx', 'sql'], rep: 0.14, hotfix: { label: 'A geospatial search index (Azure AI Search)', cost: 12000, lag: 4, kind: 'infra', early: 'Azure AI Search in the high-level design' }, title: 'Ten million businesses, and every search measures them all', icon: 'search', atRisk: 30,
      test: ctx => {
        const m = ctx.ev.metrics.search;
        if (!m || !m.working) return { ok: true, why: '', fix: '' };
        const S = ctx.state, kind = id => (S.build.items.find(i => i.id === id) || {}).kind;
        const idx = (ctx.ev.out[m.svc] || []).some(id => kind(id) === 'searchidx');
        return { ok: idx, partial: false, why: 'nothing indexes locations, so every search measures the distance to every business, and Saturday searches take seconds', fix: 'A geospatial index finds what is near in milliseconds, with words and category in the same query.' };
      } },
    SDT.events.stories({ id: 'stuff', kind: 'works', hits: ['review'], affects: ['svc-place', 'sql'], rep: 0.08, hotfix: { label: 'A unique constraint on (user, business)', cost: 6000, lag: 2, kind: 'data', early: 'The Unique key tool on the Review' }, title: 'A restaurant owner stuffs his own ratings', icon: 'bug', atRisk: 12, stories: [{ story: 'stuff', why: 'nothing stops one account from reviewing the same place again and again' }], partial: false, fix: 'The unique constraint answers 409 to the second review.' }),
    SDT.events.stories({ id: 'drift', kind: 'works', hits: ['rating'], affects: ['svc-place', 'sql'], rep: 0.04, hotfix: { label: 'Optimistic concurrency on the business row', cost: 4000, lag: 2, kind: 'data', early: 'The Contended tool on the Business' }, title: 'A viral place gets ten reviews a second', icon: 'fire', atRisk: 6, stories: [{ story: 'race', why: 'two updates at once each wrote back an old average, losing a review' }], partial: false, fix: 'Each update checks the version and retries: every review counts.' }),
    SDT.events.abuse({ id: 'bomb', tests: 'security', hits: ['review'], affects: ['gateway', 'svc-place'], rep: 0.08, hotfix: { label: 'Sign-in and a rate limit on reviews at the gateway', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway and the rate-limit switch on reviews' }, title: 'A review bombing campaign', icon: 'bug', atRisk: 14, op: 'postReview', whys: { open: 'the service is open to the internet with no gateway', noLimit: 'nothing limits how fast an account can post reviews', other: 'no gateway to enforce the limit' }, fix: 'The gateway caps reviews per account.' }),
    SDT.events.availability({ id: 'dbfail', tests: 'avail', hits: ['search', 'view'], affects: ['sql', 'cache'], rep: 0.06, hotfix: { label: 'A CDN and cache that keep serving, and monitoring', cost: 6000, lag: 2, kind: 'infra', early: 'Front Door, a cache and Azure Monitor in Build' }, title: 'The database fails over on Friday night', icon: 'db', atRisk: 12, fid: 'view', ok: 99.9, partialAt: 99.7, why: 'every business page waits on the database while it fails over', fix: 'Popular pages keep loading from the cache and the edge.' })
  ],
  layouts: {
    full: { items: [['e', 'edge', 1, 1], ['g', 'gateway', 2, 1, null, { inst: 1 }], ['sv', 'svc-place', 3, 1, null, { inst: 1 }], ['db', 'sql', 4, 1, null, { rep: 1 }], ['ca', 'cache', 4, 0], ['si', 'searchidx', 4, 2, null, { size: 1 }], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'e'], ['e', 'g'], ['g', 'sv'], ['sv', 'db'], ['sv', 'ca'], ['sv', 'si']] },
    scan: { items: [['e', 'edge', 1, 1], ['g', 'gateway', 2, 1, null, { inst: 1 }], ['sv', 'svc-place', 3, 1, null, { inst: 1 }], ['db', 'sql', 4, 1, null, { rep: 1 }], ['ca', 'cache', 4, 0], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'e'], ['e', 'g'], ['g', 'sv'], ['sv', 'db'], ['sv', 'ca']] },
    exposed: { items: [['sv', 'svc-place', 3, 1], ['db', 'sql', 4, 1]], roads: [['internet', 'sv'], ['sv', 'db']] }
  },
  idealCells: { 'search|latency': 2, 'search|scale': 2, 'search|avail': 2, 'review|security': 1, 'review|durab': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['search', 'view', 'review', 'rating'], asked: ['sat', 'ratings'], layout: 'full', expect: { stars: [3, 3], working: ['search', 'view', 'review', 'rating'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['search', 'view', 'review', 'rating'], asked: ['sat', 'ratings'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (no CDN, no monitoring)', team: 4, scope: ['search', 'view', 'review', 'rating'], asked: ['sat'], layout: 'full', drop: ['e', 'm'], addRoads: [['internet', 'g']], expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, rating stuffing, every API shortcut, exposed service)', asked: [], scope: ['search', 'view', 'review', 'rating', 'map'], layout: 'exposed', api: 'bad', model: { review: { flags: {} }, business: { flags: {}, add: ['reviewsJson'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only', team: 4, scope: ['search', 'view', 'review'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'One review per user not enforced, averages not guarded', team: 4, scope: ['search', 'view', 'review', 'rating'], layout: 'full', model: { review: { flags: {} }, business: { flags: {} } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['search', 'view', 'review', 'rating'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'scan', name: 'No search index: every search scans the database', team: 4, scope: ['search', 'view', 'review', 'rating'], layout: 'scan', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Service open to the internet', team: 4, scope: ['search', 'view', 'review'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'areas', name: 'Reference plus neighborhoods', team: 4, scope: ['search', 'view', 'review', 'rating', 'areas'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'trap', name: 'Plus table reservations', team: 4, scope: ['search', 'view', 'review', 'rating', 'reserve'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['search', 'view', 'review', 'rating'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: search businesses by name, location and category; view a business and its reviews; leave a review with a mandatory 1 to 5 star rating and optional text. Out of scope: admin business management, the map view, personalized recommendations.',
    invest: 'Search under 500 ms; highly available, eventual consistency is fine; about 100 million daily users and 10 million businesses. Read-heavy: searches far outnumber reviews.',
    model: 'Core entities: Business (with its location, category and the average rating and review count), Review (rating and text, one per user per business) and User. Named areas (cities, neighborhoods) come in with the location-name deep dive.',
    api: 'GET /businesses with lat, long, query, category and paging; GET /businesses/{id}; GET /businesses/{id}/reviews; POST /businesses/{id}/reviews with the rating and text (409 if the user already reviewed it). Identity from the auth token.',
    build: 'A service in front of a database, with search done by an index built for location: a geospatial index (geohashes, quadtrees or a search engine\'s geo filter such as Azure AI Search). Deep dives: keep the average rating and count on the business and update them with optimistic concurrency, enforce one review per user per business with a unique constraint, handle complex queries in the search engine, and search by named areas with stored boundaries.',
    launch: 'Deep dives here: geospatial search, average ratings under concurrent reviews, one review per user, and named areas.'
  },
  briefs: {
    model: { who: 'eng1', text: 'Where is each business, and who said what about it?' },
    build: { who: 'eng3', text: 'Searches by location, all day long. What finds "near" fast? Place, then road it up.' }
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'Search first. Maps later.'],
    invest: ['Where does it hurt most if it breaks?'],
    model: ['What does a business need to remember?'],
    api: ['Apps only see the API. Make search easy to call.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
