/* Level 5: a news feed (Hello Interview's "FB News Feed"). Post, follow, and a
   newest-first feed of the people you follow. The lessons: fan-out on read is
   simple but slow for people who follow many; fan-out on write precomputes each
   feed with workers off a queue; the celebrity with millions of followers breaks
   pure fan-out on write (hybrid: merge their posts at read time); viral posts
   need a cache in front; feeds page with a cursor. Availability over
   consistency: a minute-old feed is fine. */
SDT.define('level', 'feed-1', {
  name: 'Circle', domain: 'circle.social',
  subtitle: 'a social news feed',
  problem: { name: 'Design a news feed like Facebook\'s', text: 'People post and follow; each person sees the newest posts from everyone they follow, fast, at huge scale.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/fb-news-feed', level: 'Medium' },
  order: 5,
  briefing: [
    { text: '{designer}! Welcome to Circle. You are our new lead designer.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'People post. People follow. Everyone gets a feed of what their people posted.', mood: 'happy', fx: 'cards' },
    { text: 'Open the app, and the feed has to be there. Instantly.', mood: 'idle', fx: 'clock', emph: ['Instantly'] },
    { text: 'And when a pop star with ten million followers posts...', mood: 'sweat', fx: 'spike', emph: ['ten million followers'] },
    { text: '...ten million feeds want it at once.', mood: 'sweat', fx: 'spike' },
    { text: 'We launch in {days} days with {cash} and {team} engineers.', mood: 'idle', fx: 'money', emph: ['{days} days', '{cash}'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'bolt', text: 'Some accounts have millions of followers' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Ads between posts pay the bills: every feed view is revenue' }
  ],
  seed: 'We are launching a social app: people post, follow each other, and see a feed of the newest posts from everyone they follow. The feed must load fast; some accounts have millions of followers. We launch in {days} days.',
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
  stars: [300000, 430000, 520000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'person', many: 'people', One: 'Person', Many: 'People', peak: 'a celebrity post', Peak: 'Celebrity post' },
  examples: { nouns: 'a user, a post, a follow', relate: 'a user <i>has many</i> posts, and a follow <i>belongs to</i> the user who follows.' },
  sample: { text: 'Meet Biscuit, our new puppy!', mediaUrl: 'https://media.circle.social/p/8f2k.jpg', followeeId: 'user_4b1d', followerId: 'user_8f2k', name: 'Ana Silva' },
  revenueFeature: 'feed',
  revenueWhy: 'Nobody could load a feed: no feed views, no ads, no revenue',
  discovery: ['feed'],
  speedFeature: 'feed',

  features: [
    { id: 'post', title: 'Share a post', fr: 'create a post', icon: 'chat', by: 'customer', days: 3, kind: 'core', read: false, lat: 180, says: 'I write something, and my followers see it.', build: { svc: 'svc-post', store: ['nosql', 'sql'] }, implies: { shape: 'Writes: far fewer than feed reads, but each one may reach millions of feeds.', data: 'A post: who wrote it, the text, when.', store: 'Save the post, then hand it to workers (through a queue) that add it to each follower\'s precomputed feed.', components: ['svc-post', 'nosql', 'queue', 'worker'], concepts: ['fan-out', 'queue'] } },
    { id: 'follow', title: 'Follow people', fr: 'follow other people', icon: 'users', by: 'customer', days: 2, kind: 'core', read: false, lat: 160, says: 'I follow my friends, and a few famous people.', build: { svc: 'svc-post', store: ['nosql', 'sql'] }, implies: { shape: 'Occasional writes; read on every post (who follows me?) and every feed (whom do I follow?).', data: 'A follow: who follows whom. One way.', store: 'A follow table keyed by follower, with a reverse index by the person followed.', components: ['svc-post'], concepts: ['partition-key'] } },
    { id: 'feed', title: 'See my feed', fr: 'see the newest posts from everyone they follow', icon: 'store', by: 'customer', days: 4, kind: 'core', read: true, lat: 450, says: 'Open the app, see what my people posted. Now.', build: { svc: 'svc-feed', store: ['nosql', 'sql'], cacheText: 'serves your precomputed feed from memory; a miss reads it from the feed table' }, implies: { shape: 'Read-heavy: every app open reads a feed; under 500 ms.', data: 'The latest post ids for each person, newest first.', store: 'Gathering posts from everyone you follow on every read (fan-out on read) is slow for people who follow thousands. Precompute each feed on write, keep it in a store with a cache in front, and merge celebrities\' posts in at read time.', components: ['svc-feed', 'cache', 'nosql', 'worker'], concepts: ['fan-out', 'cache-aside', 'hot-key', 'materialized-view'] } },
    { id: 'page', title: 'Scroll for more', fr: 'scroll back through older posts', icon: 'refresh', by: 'customer', days: 2, kind: 'ok', boost: 0.1, read: true, lat: 300, says: 'Keep scrolling, keep reading.', build: { svc: 'svc-feed', store: ['nosql', 'sql'] }, implies: { shape: 'Read, a page at a time, while new posts keep arriving at the top.', data: 'A cursor: the time of the oldest post already seen.', store: 'Cursor pagination: offsets skip or repeat posts when new ones land mid-scroll.', components: ['svc-feed'], concepts: ['cursor-pagination'] } },
    { id: 'media', title: 'Photos in posts', fr: 'add a photo to a post', icon: 'box', by: 'marketing', days: 3, kind: 'ok', boost: 0.12, read: false, lat: 220, says: 'Nobody posts without a photo anymore.', build: { svc: 'svc-post', store: ['nosql', 'sql'], bytes: 'blob' }, implies: { shape: 'Bytes in, served many times.', data: 'A photo\'s address on the post; the bytes in object storage.', store: 'The app uploads straight to Blob Storage with a signed link; a CDN serves the photos.', components: ['blob', 'edge'], concepts: ['cdn'] } },
    { id: 'edit', title: 'Edit a post', fr: 'fix a typo in their post', icon: 'check', by: 'customer', days: 2, kind: 'nice', boost: 0.02, read: false, lat: 180, says: 'Typos happen.', build: { svc: 'svc-post', store: ['nosql', 'sql'] }, implies: { shape: 'Rare writes.', data: 'The post\'s text and when it was edited.', store: 'Update the post; caches holding it must be invalidated.', components: ['svc-post'], concepts: ['cache-aside'] } },
    { id: 'ranking', title: 'AI-ranked feed', fr: 'see a feed ranked by what they will like', icon: 'spark', by: 'marketing', days: 12, kind: 'trap', boost: 0.01, says: 'Everyone ranks feeds with AI now!', build: null, implies: { shape: 'Models, features, experiments.', data: 'Every interaction, as training data.', store: 'A machine learning system. Hello Interview keeps the feed reverse-chronological.', components: [], concepts: [] } },
    { id: 'stories', title: '24-hour stories', fr: 'post stories that vanish after a day', icon: 'clock', by: 'marketing', days: 9, kind: 'trap', boost: 0.01, says: 'Stories are where the young people are!', build: null, implies: { shape: 'A second feed with its own viewer and expiry.', data: 'Stories, views, expiry.', store: 'Another product beside the feed.', components: [], concepts: [] } },
    { id: 'ads', title: 'Ad auctions', fr: 'see ads chosen by a live auction', icon: 'pay', by: 'marketing', days: 11, kind: 'trap', boost: 0.01, says: 'Run an auction for every ad slot!', build: null, implies: { shape: 'Real-time bidding on every feed view.', data: 'Bids, budgets, targeting.', store: 'An ad platform is its own system. Launch with simple ad slots.', components: [], concepts: [] } },
    { id: 'search', title: 'Search all posts', fr: 'search every post ever written', icon: 'search', by: 'ops', days: 8, kind: 'trap', boost: 0.01, says: 'Find any post by a word!', build: null, implies: { shape: 'An index over every post.', data: 'Billions of posts, indexed by word.', store: 'Post search is a separate problem (Hello Interview has its own breakdown).', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'photos', who: 'marketing', phase: 'scope', q: 'Do posts need photos at launch?', world: 'photos' },
    { id: 'mutual', who: 'customer', phase: 'scope', q: 'Is following one way, or must both people agree?', world: 'mutual' },
    { id: 'font', who: 'marketing', phase: 'scope', q: 'Which font should posts use?', world: 'font' },
    { id: 'celeb', who: 'marketing', phase: 'invest', q: 'How big do accounts get, in followers?', world: 'spike' },
    { id: 'stale', who: 'customer', phase: 'invest', q: 'Is it all right if a post takes a minute to show up in my friends\' feeds?', world: 'fresh' },
    { id: 'forever', who: 'ops', phase: 'invest', q: 'Can the feed have 100% uptime?', world: 'forever' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many daily active users should we plan for, and how many posts a day?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'How many feed loads are there for every post?', world: 'rw' }
  ],
  world: {
    photos: { label: 'Photos', options: [
      { id: 'later', weight: 2, a: 'Text first. Photos come in the second release.', effect: {}, gain: 'Photos are optional at launch.' },
      { id: 'now', weight: 3, a: 'Yes. Nobody posts without a photo anymore.', effect: { needed: ['media'] }, gain: 'Photos are a must at launch: ship them.',
        features: { media: { kind: 'core', boost: 0.12, missing: 0.25, missingWhy: 'No photos: people posted somewhere else' } } }
    ] },
    mutual: { label: 'Following', options: [
      { id: 'oneway', weight: 3, a: 'One way, like most social apps: I follow you; you do not have to follow me back.', effect: {}, gain: 'Following is one way: a follow is one row.' },
      { id: 'oneway2', weight: 2, a: 'One way. Fans follow stars; stars do not follow back.', effect: {}, gain: 'Following is one way: a follow is one row.' }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 130000 }, note: 'The seed round came in short' },
      { id: 'rush', weight: 1, level: { days: 21 }, note: 'A rival launches next month' }
    ] },
    spike: { label: 'Celebrities', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'Ten million followers for our biggest stars. When they post, feed loads jump about 10 times.', effect: { reveal: 'celeb', hints: ['feed|scale', 'feed|latency'] }, gain: 'Celebrity posts bring about 10x feed loads.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'Smaller stars this season', a: 'Our launch creators have about a million followers. Maybe 3 times normal.', effect: { reveal: 'celeb', hints: ['feed|scale', 'feed|latency'] }, gain: 'Celebrity posts bring about 3x.',
        nfr: { 'feed|scale': { want: [1, 2], why: 'Celebrity spikes are about 3x this season; 3x is enough.' } } }
    ] },
    fresh: { label: 'Freshness', options: [
      { id: 'minute', weight: 1, a: 'A minute is fine. Nobody notices.', effect: { hints: ['feed|consist'] }, gain: 'Feeds can be eventually consistent: precompute and cache them.' },
      { id: 'seconds', weight: 1, a: 'Within a minute, sure. It just has to get there.', effect: { hints: ['feed|consist'] }, gain: 'Feeds can be eventually consistent: precompute and cache them.' }
    ] },
    forever: { label: 'Forever', options: [
      { id: 'no', a: 'Nothing is 100%. Pick where downtime hurts.', effect: {} },
      { id: 'cfo', a: 'The CFO asked what 100% costs, then left the room.', effect: {} }
    ] },
    font: { label: 'Font', options: [
      { id: 'round', a: 'Something round and friendly. Does that change the database?', effect: {} },
      { id: 'mono', a: 'Monospace, it is retro. Can we talk about feeds now?', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 500e6, users: 2e9, posts: 100e6, followers: 200, a: 'Plan for 500 million daily active users out of 2 billion accounts, posting about 100 million times a day.', effect: { hints: ['feed|scale', 'feed|latency'] }, gain: '500M DAU, 2B accounts, 100M posts a day.' },
      { id: 'mid', weight: 2, n: 50e6, users: 200e6, posts: 10e6, followers: 200, a: 'About 50 million daily active users out of 200 million accounts, about 10 million posts a day.', effect: { hints: ['feed|scale', 'feed|latency'] }, gain: '50M DAU, 200M accounts, 10M posts a day.' }
    ] },
    rw: { label: 'Reads to writes', options: [
      { id: 'heavy', weight: 3, ratio: 100, a: 'About a hundred feed loads for every post.', effect: { hints: ['feed|latency'] }, gain: 'Read-heavy, about 100 to 1: the feed is the path to make fast.' },
      { id: 'mid', weight: 2, ratio: 30, a: 'About thirty feed loads for every post.', effect: { hints: ['feed|latency'] }, gain: 'Read-heavy, about 30 to 1.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives). */
  estimates: [
    { id: 'fanout', ask: 'Feed writes per second if every post goes into every follower\'s feed', unit: 'writes/s', uses: ['dau'],
      given: W => [`${SDT.num(W.dau.posts)} posts a day`, `About ${W.dau.followers} followers per poster on average`],
      value: W => W.dau.posts * W.dau.followers / 86400,
      slips: (W, t) => [W.dau.posts / 86400, t * 1000, t / 1000],
      how: ['Posts a day times followers each: that is how many feed entries get written.', '100 million times 200 is 20 billion a day.', 'A day is about 100,000 seconds: about 200,000 a second.'],
      decision: { q: n => `At about ${SDT.num(n)} feed writes a second, who writes them?`,
        options: [{ id: 'queue', text: 'Workers off a queue, so the poster never waits' }, { id: 'inline', text: 'The post service, before it answers the poster' }],
        right: n => n > 500 ? 'queue' : 'inline',
        why: { queue: 'The poster gets an answer at once; workers spread the writes, and celebrities are merged in at read time instead.', inline: 'A post waits on every follower\'s feed: a celebrity\'s post would take hours to answer.' } } },
    { id: 'feedstore', ask: 'Space for every precomputed feed', unit: 'bytes', uses: ['dau'],
      given: W => [`${SDT.num(W.dau.users)} accounts`, 'Each feed keeps about 200 post ids at 8 bytes each: about 2 KB'],
      value: W => W.dau.users * 2000,
      how: ['Accounts times bytes each.', '2 billion times 2 KB is 4 TB.', 'A cache node holds tens of gigabytes; a database holds terabytes.'],
      decision: { q: n => `At about ${SDT.bytes(n)}, where do the precomputed feeds live?`,
        options: [{ id: 'db', text: 'A partitioned database table, with a cache for active users' }, { id: 'cache', text: 'All of it in one cache node' }],
        right: n => n > 50e9 ? 'db' : 'cache',
        why: { db: 'Terabytes belong in a partitioned table; the cache holds the feeds people are reading now.', cache: 'One cache node holds tens of gigabytes, not terabytes.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'Precomputed feeds with a cache in front.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at a peak.', deliver: 'Caches for hot posts and feeds; stores that scale out.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works.', deliver: 'A gateway, caches that keep serving, monitoring.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every reader sees the latest post at once.', deliver: 'Strong: no cache and no precomputing. Eventual: a minute late is fine.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether a post can ever be lost.', deliver: 'A replicated managed store.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'Sign-in and rate limits at API Management.' }
  ],
  risks: [
    { id: 'open', icon: 'clock', who: 'investor0', ask: 'Every app open loads a feed. How fast?', text: 'Every app open loads a feed.', cells: ['feed|latency'] },
    { id: 'celeb', icon: 'bolt', who: 'investor1', ask: 'A star with ten million followers posts. What can feeds take?', text: 'Stars post to millions.', asked: 'celeb', unknown: 'How big? Nobody has said yet.', cells: ['feed|scale'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If feeds are down, the app is a blank screen. Uptime?', text: 'No feed, no app.', asked: 'forever', cells: ['feed|avail'] },
    { id: 'fresh', icon: 'refresh', who: 'investor0', ask: 'Must every post appear in every feed the instant it is written?', text: 'Posts take a moment to spread.', asked: 'stale', cells: ['feed|consist'] },
    { id: 'lost', icon: 'db', who: 'ceo', ask: 'A post that vanishes is a user who leaves. Durable?', text: 'Posts must not vanish.', cells: ['post|durab'] },
    { id: 'bots', icon: 'lock', who: 'ceo', ask: 'Bots will post spam. Who may post?', text: 'Bots post spam.', cells: ['post|security'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'feed|latency', want: [2], why: 'Every app open waits on the feed: Hello Interview targets under 500 ms; precomputed and cached gets well under.' },
    { cell: 'feed|scale', want: [2], why: 'A celebrity post brings about 10x feed loads.' },
    { cell: 'feed|avail', want: [2], why: 'Without a feed the app is a blank screen; availability over consistency.' },
    { cell: 'post|durab', want: [1], why: 'Posts must never vanish once accepted.' },
    { cell: 'post|security', want: [1], why: 'Only signed-in people post, with a rate limit.' },
    { cell: 'feed|consist', bad: [2], why: 'Strong consistency rules out precomputed feeds and caches; a post a minute late is fine (Hello Interview accepts up to a minute).' }
  ],

  entities: [
    { id: 'user', name: 'User', hint: 'Who posts and follows', fields: ['name', 'email', 'createdAt'], why: 'The person posting, following and reading.' },
    { id: 'follow', name: 'Follow', hint: 'Who follows whom, one way', fields: ['followerId', 'followeeId', 'createdAt'], why: 'A one-way link between two users: the follower and the person followed.' },
    { id: 'post', name: 'Post', hint: 'What someone shared', fields: ['text', 'createdAt', 'mediaUrl', 'editedAt'], why: 'The content: who wrote it, the text, when.' },
    { id: 'feeditem', name: 'FeedItem', extra: true, hint: 'A precomputed entry in one person\'s feed', fields: ['postId', 'createdAt'], why: 'A precomputed feed is a design choice, kept per user in a partitioned table or a cache. Useful, but not a core entity: Hello Interview lists User, Follow and Post.' },
    { id: 'feed', name: 'Feed', decoy: true, hint: 'What a person sees', why: 'The feed is a view over posts from people you follow, not a thing people create.' },
    { id: 'friend', name: 'Friend', decoy: true, hint: 'A two-way relationship', why: 'Following here is one way: a Follow row, not a friendship.' },
    { id: 'celebrity', name: 'Celebrity', decoy: true, hint: 'A very popular user', why: 'A celebrity is a User with many followers; the design treats them differently, the data does not.' },
    { id: 'timeline', name: 'Timeline', decoy: true, hint: 'Posts in order', why: 'A timeline is a query over posts, newest first.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'Each user can post and follow other people. When you open the app, your feed shows the newest post from everyone you follow.' },
    { who: 'marketing', src: 'cards', fid: 'media', text: 'Every post needs a photo.' },
    { who: 'customer', src: 'cards', fid: 'follow', text: 'I want to follow my friends, and one celebrity.' },
    { who: 'eng1', src: 'tech', text: 'We could precompute a feed item for every follower, or build the timeline when someone reads.' },
    { who: 'marketing', src: 'idea', text: 'Could the feed rank posts by AI?' }
  ],
  nouns: [
    { word: 'user', ent: 'user', src: 'brief' }, { word: 'post', ent: 'post', src: 'brief' }, { word: 'follow', ent: 'follow', src: 'brief' }, { word: 'feed', ent: 'feed', src: 'brief' },
    { word: 'photo', ent: 'post', src: 'cards' }, { word: 'friends', ent: 'friend', src: 'cards' }, { word: 'celebrity', ent: 'celebrity', src: 'cards' },
    { word: 'feed item', ent: 'feeditem', src: 'tech' }, { word: 'timeline', ent: 'timeline', src: 'tech' }
  ],
  tables: { user: 'users', follow: 'follows', post: 'posts', feeditem: 'feed_items' },
  lines: [],
  fieldTraps: {
    followerCount: { why: 'A follower count on the user row turns every follow of a celebrity into a write to one hot row.', penalty: { rep: 0.02, label: 'Following a celebrity got slow: every follow rewrote one row' } }
  },
  calls: {
    follow: [
      { id: 'unique', tool: 'unique', q: 'Can someone follow the same person twice?', yes: { flag: 'unique' }, ifYes: 'Adds a unique index on (follower_id, followee_id): following twice changes nothing, so the follow endpoint can be idempotent.', ifNo: 'A double tap makes two rows, and the follower gets every post twice.' }
    ],
    user: [
      { id: 'count', tool: 'copy', q: 'Keep a follower count on each user?', yes: { f: 'followerCount' }, trap: true, ifYes: 'Adds follower_count to users, updated on every follow.', ifNo: 'Counts are computed or kept elsewhere.' }
    ],
    post: [
      { id: 'edited', tool: 'state', q: 'Can a post be edited after it is shared?', yes: { f: 'editedAt' }, ifYes: 'Adds edited_at: an edit updates the post, and caches holding it are invalidated.', ifNo: 'Posts never change once shared.' }
    ]
  },
  modelRef: {
    user: { fields: ['name', 'email'] },
    follow: { fields: ['followerId', 'followeeId', 'createdAt'], links: ['user'], flags: { unique: true } },
    post: { fields: ['text', 'createdAt', 'mediaUrl', 'editedAt'], links: ['user'] }
  },
  stories: [
    { id: 'share', who: 'customer', title: 'Ana posts a photo of her new puppy.', fids: ['post'], win: 'Ana: Posted. Forty likes already.', lose: 'Ana: It says posted, but whose post is it?', payoff: 'Every post kept its author.',
      needs: [{ e: 'post', link: 'user' }, { e: 'post', f: 'text' }, { e: 'post', f: 'createdAt' }], fix: 'A Post belongs to its User, with its text and time.', breaks: 'post' },
    { id: 'follows', who: 'customer', title: 'Kai follows Ana.', fids: ['follow'], win: 'Kai: Following. Her puppy is in my feed.', lose: 'Kai: Followed... nothing happened.', payoff: 'Every follow stuck.',
      needs: [{ e: 'follow', link: 'user' }, { e: 'follow', f: 'followeeId' }], fix: 'A Follow from the follower\'s User, naming the person followed.', breaks: 'follow' },
    { id: 'mine', who: 'customer', title: 'Kai opens the app.', fids: ['feed'], win: 'Kai: Ana\'s puppy, then my brother\'s lunch. Newest first.', lose: 'Kai: My feed is empty. Or random.', payoff: 'Every feed showed the right people, newest first.',
      needs: [{ e: 'follow', f: 'followeeId' }, { e: 'post', link: 'user' }, { e: 'post', f: 'createdAt' }], fix: 'Follows say whom you follow; posts say who wrote them and when.', breaks: 'feed' },
    { id: 'twice', who: 'customer', title: 'Kai taps Follow twice on a slow connection.', fids: ['follow', 'feed'], win: 'Kai: One follow. Each post once.', lose: 'Kai: Every one of her posts shows up twice.', payoff: 'Double taps never doubled a feed.',
      needs: [{ e: 'follow', flag: 'unique' }], fix: 'A unique index on (follower, followee).',
      fail: { rep: 0.03, cost: 3000, label: 'Posts showed up twice in feeds' } },
    { id: 'older', who: 'customer', title: 'Kai scrolls back to last week while new posts arrive.', fids: ['page'], win: 'Kai: No repeats, no gaps.', lose: 'Kai: I keep seeing the same posts.', payoff: 'Scrolling never repeated a post.',
      needs: [{ e: 'post', f: 'createdAt' }], fix: 'Page with a cursor: the time of the oldest post already seen.', breaks: 'page' },
    { id: 'pic', who: 'marketing', title: 'Ana adds a photo to her post.', fids: ['media'], win: 'Max: The photo loads in a blink, everywhere.', lose: 'Max: The post has no idea where its photo went.', payoff: 'Every photo found its post.',
      needs: [{ e: 'post', f: 'text' }, { e: 'post', f: 'mediaUrl' }], fix: 'A photo address on the Post; the bytes in Blob Storage.', breaks: 'media' },
    { id: 'typo', who: 'customer', title: 'Ana fixes a typo in her post.', fids: ['edit'], win: 'Ana: Fixed, and marked edited.', lose: 'Ana: The typo is still there in some feeds.', payoff: 'Edits showed up everywhere.',
      needs: [{ e: 'post', f: 'text' }, { e: 'post', f: 'editedAt' }, { no: ['user', 'followerCount'] }], fix: 'An edited time on the Post, and caches invalidated on edit.', breaks: 'edit' }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    post: ['user', 'post'], follow: ['user', 'follow'], feed: ['user', 'follow', 'post'],
    page: ['post'], media: ['post'], edit: ['post']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'FeedService', names: { user: 'User', follow: 'Follow', post: 'Post' } }
    },
    epUpkeep: 0.05,
    resources: { user: 'users', follow: 'follows', post: 'posts' },
    parents: { me: '/me', user: '/users/{userId}', post: '/posts/{id}' },
    traps: {
      userId: { penalty: { rep: 0.05, label: 'People posted as other people' }, why: 'Who is posting comes from the sign-in token, never the request.' },
      followerCount: { penalty: { rep: 0.03, label: 'Accounts inflated their own follower counts' }, why: 'Counts come from the server.' }
    },
    ops: [
      { id: 'createPost', peak: 0.1, touch: { w: ['post'] }, fid: 'post', need: 'People share a post', read: false, own: true, match: [{ res: 'post', byId: false }], body: ['text'], call: 'POST /posts' },
      { id: 'followUser', peak: 0.05, touch: { w: ['follow'] }, fid: 'follow', need: 'People follow someone', read: false, own: true, match: [{ res: 'follow', byId: false, parent: 'me' }], body: ['followeeId'], call: 'POST /me/follows' },
      { id: 'getFeed', peak: 1, touch: { r: ['post'] }, fid: 'feed', need: 'People open their feed', read: true, own: true, list: true, match: [{ res: 'post', byId: false }], call: 'GET /posts?feed=me&cursor=…' },
      { id: 'olderPosts', peak: 0.3, touch: { r: ['post'] }, fid: 'page', need: 'People scroll to older posts', read: true, own: true, list: true, match: [{ res: 'post', byId: false }], call: 'GET /posts?feed=me&cursor=…' },
      { id: 'photoPost', peak: 0.05, bytes: true, touch: { w: ['post'] }, fid: 'media', need: 'People post a photo', read: false, own: true, match: [{ res: 'post', byId: false }], body: ['text', 'mediaUrl'], call: 'POST /posts → signed upload link' },
      { id: 'editPost', peak: 0.01, touch: { w: ['post'] }, fid: 'edit', need: 'People fix a typo', read: false, own: true, match: [{ res: 'post', byId: true }], body: ['text'], call: 'PATCH /posts/{id}' }
    ],
    reference: [
      { fid: 'post', verb: 'POST', res: 'post', auth: true, rate: true, body: ['text', 'mediaUrl'], codes: [201, 400, 401, 429] },
      { fid: 'follow', verb: 'POST', parent: 'me', res: 'follow', auth: true, body: ['followeeId'], codes: [201, 400, 401] },
      { fid: 'feed', verb: 'GET', res: 'post', auth: true, page: 'cursor', codes: [200, 401] },
      { fid: 'edit', verb: 'PATCH', res: 'post', byId: true, auth: true, body: ['text'], codes: [200, 401, 403, 404] }
    ],
    bad: [
      { fid: 'post', verb: 'POST', res: 'post', body: ['text', 'mediaUrl', 'userId'], codes: [200] },
      { fid: 'follow', verb: 'POST', parent: 'user', res: 'follow', body: ['followeeId'], codes: [200] },
      { fid: 'feed', verb: 'GET', res: 'post', codes: [200] },
      { fid: 'edit', verb: 'PATCH', res: 'post', byId: true, body: ['text'], codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ana', goal: 'shares her puppy', steps: ['post', 'feed'], win: 'Posted, and my friends saw it in a minute.', lose: 'Nobody saw it.', meh: 'They saw it, eventually.' },
    { who: 'customer', name: 'Kai', goal: 'follows Ana and catches up', steps: ['follow', 'feed', 'page'], win: 'Her posts, newest first, all the way back.', lose: 'My feed is empty.', meh: 'It loads, slowly.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 1 }],
  shop: ['edge', 'gateway', 'svc-post', 'svc-feed', 'sql', 'nosql', 'cache', 'queue', 'topic', 'worker', 'blob', 'monitor'],
  layoutAdds: { media: { items: [['bl', 'blob', 2, 4]], roads: [['ps', 'bl'], ['internet', 'bl']] } },
  splitReads: { read: 'feed', write: 'post' },
  designRisks: [],
  quickSpike: { x: 3, hits: ['feed'], title: 'A creator posts: 3x normal feed loads' },
  incidents: [
    SDT.events.spike({ id: 'celeb', tests: 'scale', hits: ['feed'], affects: ['svc-feed', 'cache', 'nosql'], rep: 0.12, hotfix: { label: 'Precomputed feeds with a cache in front, and the feed service scaled out', cost: 10000, lag: 3, kind: 'infra', early: 'A cache in front of the feed service, and scaling in the deep dives' }, title: 'A pop star with ten million followers posts', icon: 'bolt', atRisk: 30, paths: [{ fid: 'feed', label: 'feeds', hint: '(a cache of precomputed feeds and hot posts takes the load)' }], partial: 'scaleOk', fix: 'Feeds load from the cache; the star\'s post is one hot item, served from memory.' }),
    { id: 'fanout', tests: 'latency', hits: ['post', 'feed'], affects: ['svc-post', 'queue', 'worker'], rep: 0.1, hotfix: { label: 'Fan out on write through a queue and workers; merge celebrities at read time', cost: 12000, lag: 4, kind: 'infra', early: 'A queue and workers behind the post service' }, title: 'A star posts, and ten million feeds must hear about it', icon: 'users', atRisk: 18,
      test: ctx => {
        const m = ctx.ev.metrics.post; if (!m || !m.working) return { ok: true, why: '', fix: '' };
        const S = ctx.state, kind = id => (S.build.items.find(i => i.id === id) || {}).kind, out = ctx.ev.out;
        const queued = (out[m.svc] || []).some(id => ['queue', 'topic'].includes(kind(id)) && (out[id] || []).some(w => kind(w) === 'worker'));
        const fm = ctx.ev.metrics.feed, cached = !!(fm && fm.cacheFront);
        const why = !queued && !cached ? 'every feed read gathers posts from everyone followed, and nothing precomputes feeds, so feeds crawled for people who follow thousands' : !queued ? 'nothing fans posts out to followers\' feeds in the background, so feeds are rebuilt on every read' : 'posts fan out to feeds, but nothing caches them, so every read still goes to the database';
        return { ok: queued && cached, partial: queued !== cached, why, fix: 'Workers off a queue write each post into followers\' precomputed feeds; celebrities are merged in at read time; the cache serves the feeds people are reading.' };
      } },
    SDT.events.stories({ id: 'dupes', kind: 'works', hits: ['follow', 'feed'], affects: ['svc-post', 'nosql'], rep: 0.05, hotfix: { label: 'A unique index on follows', cost: 5000, lag: 2, kind: 'data', early: 'The Unique key tool on the Follow' }, title: 'Double taps on Follow', icon: 'refresh', atRisk: 8, stories: [{ story: 'twice', why: 'a double tap made two follows, so posts showed up twice' }], partial: false, fix: 'The unique index turns the second tap into a no-op.' }),
    SDT.events.abuse({ id: 'spam', tests: 'security', hits: ['post'], affects: ['gateway', 'svc-post'], rep: 0.1, hotfix: { label: 'Sign-in and a rate limit on posting at the gateway', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway and the rate-limit switch on posting' }, title: 'Bots post spam by the thousand', icon: 'bug', atRisk: 16, op: 'createPost', whys: { open: 'the service is open to the internet with no gateway', noLimit: 'nothing limits how fast an account can post', other: 'no gateway to enforce the limit' }, fix: 'The gateway caps posting per account.' }),
    SDT.events.availability({ id: 'dbfail', tests: 'avail', hits: ['feed'], affects: ['nosql', 'svc-feed'], rep: 0.06, hotfix: { label: 'A cache that keeps serving feeds, and monitoring', cost: 6000, lag: 2, kind: 'infra', early: 'A cache and Azure Monitor in Build' }, title: 'The feed database fails over at lunchtime', icon: 'db', atRisk: 12, fid: 'feed', ok: 99.9, partialAt: 99.7, why: 'every feed read waits on the database while it fails over', fix: 'Recent feeds keep loading from the cache.' })
  ],
  layouts: {
    full: { items: [['g', 'gateway', 2, 1], ['fs', 'svc-feed', 3, 1, null, { inst: 1 }], ['fc', 'cache', 4, 0, null, { size: 1 }], ['fdb', 'nosql', 4, 1], ['ps', 'svc-post', 3, 3], ['pdb', 'nosql', 4, 3], ['q', 'queue', 5, 2], ['w', 'worker', 6, 2, null, { inst: 1 }], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'fs'], ['g', 'ps'], ['fs', 'fdb'], ['fs', 'fc'], ['ps', 'pdb'], ['ps', 'q'], ['q', 'w'], ['w', 'fdb'], ['w', 'fc']] },
    readtime: { items: [['g', 'gateway', 2, 1], ['fs', 'svc-feed', 3, 1], ['fdb', 'nosql', 4, 1], ['ps', 'svc-post', 3, 3], ['pdb', 'nosql', 4, 3], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'fs'], ['g', 'ps'], ['fs', 'fdb'], ['ps', 'pdb']] },
    exposed: { items: [['ps', 'svc-post', 3, 3], ['pdb', 'sql', 4, 3], ['fs', 'svc-feed', 3, 1], ['fdb', 'sql', 4, 1]], roads: [['internet', 'ps'], ['internet', 'fs'], ['ps', 'pdb'], ['fs', 'fdb']] }
  },
  idealCells: { 'feed|latency': 2, 'feed|scale': 2, 'feed|avail': 2, 'post|durab': 1, 'post|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], asked: ['celeb', 'photos'], layout: 'full', expect: { stars: [3, 3], working: ['post', 'follow', 'feed', 'page', 'media'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], asked: ['celeb', 'photos'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'monolith', name: 'Reference design on one Microservice (a monolith)', svcs: 'one', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], asked: ['celeb', 'photos'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (no feed cache)', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], asked: ['celeb'], layout: 'full', drop: ['fc'], expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, double follows, every API shortcut, exposed services)', asked: [], scope: ['post', 'follow', 'feed', 'page', 'ranking'], layout: 'exposed', api: 'bad', model: { follow: { flags: {} }, user: { add: ['followerCount'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only', team: 4, scope: ['post', 'follow', 'feed'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'Follows not unique', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], layout: 'full', model: { follow: { flags: {} } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'readtime', name: 'Fan-out on read only: no queue, no cache', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media'], layout: 'readtime', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Services open to the internet', team: 4, scope: ['post', 'follow', 'feed'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'trap', name: 'Plus an AI-ranked feed', team: 4, scope: ['post', 'follow', 'feed', 'page', 'media', 'ranking'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['post', 'follow', 'feed', 'page', 'media'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: create posts, follow people (one way), see a reverse-chronological feed of the people you follow, and page through it. Out of scope: ranking, stories, ads, post search.',
    invest: 'Highly available, favoring availability over consistency: up to a minute before a post shows up is fine. Posts and feeds in under 500 ms. Billions of users, unlimited follows and followers: the celebrity case is the hard part.',
    model: 'Core entities: User, Follow (a one-way link, keyed by follower with a reverse index by followee) and Post. A precomputed feed per user is a design choice, not a core entity.',
    api: 'POST /posts. A follow endpoint that is idempotent (following twice changes nothing). GET /feed?pageSize&cursor returning posts and a next cursor (the time of the oldest post seen). Identity from the auth token.',
    build: 'Start with fan-out on read: the feed service finds whom you follow, gets their recent posts and sorts them. Deep dives: people who follow many (precompute each feed on write into a per-user table), people with many followers (fan out through a queue to workers, and skip the precompute for celebrities, merging their posts in at read time: the hybrid), and hot posts (replicated cache instances for viral posts).',
    launch: 'Deep dives here: fan-out on write vs read, the celebrity hybrid, and hot posts.'
  },
  briefs: {
    model: { who: 'eng1', text: 'Who posts, who follows whom, and what gets posted. Keep the list short.' },
    build: { who: 'eng3', text: 'Feeds are read a hundred times for every post. Where do they come from? Place, then road it up.' }
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'A feed that works beats a feed that ranks.'],
    invest: ['Where does it hurt most if it breaks?'],
    model: ['What does a feed need to remember?'],
    api: ['Apps only see the API. Make the feed easy to page.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
