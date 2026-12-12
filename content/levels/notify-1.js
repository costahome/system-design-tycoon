/* Level 4: a notification system (Hello Interview's "Notification System").
   Apps call our API to reach their users by push, email or text, now or later,
   one at a time or as a campaign to a whole segment. The lessons: accept fast
   and queue (never drop an accepted notification), workers deliver to outside
   providers that are slow and fail, retries need idempotency so nobody gets
   it twice, and preferences (opt-outs, quiet hours) are checked before sending.
   Campaign blasts are the peak. */
SDT.define('level', 'notify-1', {
  name: 'Ping', domain: 'ping.dev',
  subtitle: 'a notification service',
  problem: { name: 'Design a notification system', text: 'Send push, email and text notifications for many apps, now or scheduled, never dropping one and never sending one twice.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/notification-system', level: 'Medium' },
  order: 4,
  briefing: [
    { text: '{designer}! Welcome to Ping. Apps pay us to reach their users.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'Push, email, text. One API call, and the message lands.', mood: 'happy', fx: 'cards' },
    { text: 'A food app sends "your order is here" through us. If we drop it, dinner goes cold.', mood: 'sweat', fx: 'store', emph: ['drop it'] },
    { text: 'And if we send it twice... they cancel us.', mood: 'sweat', fx: 'clock', emph: ['twice'] },
    { text: 'Our biggest customer blasts a million users every Friday at 5.', mood: 'sweat', fx: 'spike', emph: ['a million users'] },
    { text: 'We launch in {days} days with {cash} and {team} engineers.', mood: 'idle', fx: 'money', emph: ['{days} days', '{cash}'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'bolt', text: 'Campaigns send to a million users at once' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Apps pay per notification delivered' }
  ],
  seed: 'We run a notification service: apps call our API to reach their users by push, email or text, right away or at a set time. An accepted notification must never be lost, and must never arrive twice. We launch in {days} days; our biggest customer sends campaigns to a million users at once.',
  cash: 140000,
  team: {
    start: 3, max: 8, salary: 400, hireFee: 3000, rampDays: 0.6, onCall: 1, perFeature: 0.3,
    mgrSalary: 600, mgrMax: 1, mgrRamp: 2, phaseDays: 4, lateRamp: 0.5,
    selfOrg: 5, span: 8, drag: 0.02, dragManaged: 0.01, overDrag: 0.06,
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 23,
  points: 11,
  pointCost: 2000,
  entityDays: 0.5,
  questionDays: 0.5,
  season: 180,
  dailyRevenue: 4000,
  latePenalty: 15000,
  creditLine: 60000,
  loanFee: 0.15,
  overPointCost: 2,
  stars: [280000, 400000, 500000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'user', many: 'users', One: 'User', Many: 'Users', peak: 'a campaign blast', Peak: 'Campaign blast' },
  examples: { nouns: 'a user, a device, a notification', relate: 'a user <i>has many</i> devices, and a notification <i>belongs to</i> one user.' },
  sample: { channel: 'push', title: 'Your order is here', message: 'Your food is at the door. Enjoy!', status: 'queued', segment: 'shoppers in Austin', enabled: true, quietStart: '22:00', quietEnd: '07:00', pushToken: 'apns:9f2c…', platform: 'ios', timeZone: 'America/Chicago' },
  revenueFeature: 'send',
  revenueWhy: 'Push notifications did not go out: apps had nothing to pay for',
  discovery: ['send'],
  speedFeature: 'send',

  features: [
    { id: 'send', title: 'Send a push notification', fr: 'get a push notification on their phone when an app sends one', icon: 'phone', by: 'customer', days: 4, kind: 'core', read: false, lat: 220, says: 'Tell me the moment my order is at the door.', build: { svc: 'svc-notify', store: ['nosql', 'sql'], ext: 'pushnet', queueText: 'holds the notification, so the app gets its answer at once and nothing is lost if a provider is slow', workerText: 'checks the user\'s preferences, then sends to each of their devices' }, implies: { shape: 'Bursty writes: steady most of the day, then a campaign sends a million at once.', data: 'The notification, who it is for and their device tokens.', store: 'Accept, save, answer 202, and put a job on a queue. Workers call the push networks, retry with backoff, and dead-letter what keeps failing.', components: ['svc-notify', 'queue', 'worker', 'nosql'], concepts: ['queue', 'idempotency', 'dead-letter'] } },
    { id: 'email', title: 'Send by email', fr: 'get a notification by email', icon: 'chat', by: 'customer', days: 3, kind: 'core', read: false, lat: 220, says: 'Receipts and summaries belong in my inbox.', build: { svc: 'svc-notify', store: ['nosql', 'sql'], ext: 'email', queueText: 'holds the email job, so a slow mail provider never holds anyone up', workerText: 'renders the email and hands it to the provider' }, implies: { shape: 'Fewer than pushes; slow and best effort.', data: 'The notification and the user\'s email address.', store: 'The same queue and workers, with the email provider at the end.', components: ['queue', 'worker'], concepts: ['queue', 'dead-letter'] } },
    { id: 'prefs', title: 'Respect my preferences', fr: 'turn channels off and set quiet hours', icon: 'shield', by: 'customer', days: 3, kind: 'core', read: false, lat: 160, says: 'No texts, ever. And nothing between 10 at night and 7.', build: { svc: 'svc-notify', store: ['sql', 'nosql'] }, implies: { shape: 'Rare writes; read before every send.', data: 'For each user: channels off, and quiet hours in their time zone.', store: 'Stored with the user; the worker checks them before every send, and holds quiet-hour sends until morning.', components: ['svc-notify'], concepts: [] } },
    { id: 'schedule', title: 'Schedule for later', fr: 'schedule a notification for a set time', icon: 'clock', by: 'marketing', days: 3, kind: 'ok', boost: 0.1, read: false, lat: 180, says: 'Send the reminder at 9 tomorrow, their time.', build: { svc: 'svc-notify', store: ['nosql', 'sql'] }, implies: { shape: 'Writes now, sends later: many notifications come due at the same minute.', data: 'A send time on the notification.', store: 'Store it with its send time; a scheduler puts due ones on the queue (Service Bus can also hold a message until a set time).', components: ['queue'], concepts: ['queue'] } },
    { id: 'campaign', title: 'Send a campaign', fr: 'send one message to every user in a segment', icon: 'users', by: 'marketing', days: 4, kind: 'ok', boost: 0.12, read: false, lat: 220, says: 'One button: the spring sale goes to all 800,000 shoppers.', build: { svc: 'svc-notify', store: ['nosql', 'sql'], ext: 'pushnet', workerText: 'fans the campaign out into one notification per user, a batch at a time' }, implies: { shape: 'One call becomes a million notifications: the peak this system is built for.', data: 'A campaign and the notifications it creates.', store: 'Accept the campaign, then workers expand it in batches onto the queue, behind any urgent one-to-one notifications.', components: ['queue', 'worker'], concepts: ['fan-out', 'queue'] } },
    { id: 'status', title: 'Check delivery', fr: 'see whether a notification was delivered', icon: 'check', by: 'marketing', days: 2, kind: 'nice', boost: 0.03, read: true, lat: 160, says: 'Did it get there? I need to know.', build: { svc: 'svc-notify', store: ['nosql', 'sql'] }, implies: { shape: 'Occasional reads by the sending app.', data: 'A status on each notification: queued, sent, delivered or failed.', store: 'Workers update the status as providers report back.', components: ['svc-notify'], concepts: [] } },
    { id: 'designer', title: 'Email template designer', fr: 'design emails with a drag-and-drop editor', icon: 'grid', by: 'marketing', days: 10, kind: 'trap', boost: 0.01, says: 'Every customer wants beautiful emails!', build: null, implies: { shape: 'A design tool with blocks, previews and versions.', data: 'Templates, assets, versions.', store: 'A product of its own. Hello Interview puts templates out of scope.', components: [], concepts: [] } },
    { id: 'analytics', title: 'Open-rate dashboards', fr: 'see open and click rates for every campaign', icon: 'bolt', by: 'marketing', days: 8, kind: 'trap', boost: 0.01, says: 'Marketers live for open rates!', build: null, implies: { shape: 'Tracking pixels, click redirects, aggregation.', data: 'Every open and click.', store: 'An analytics product. Out of scope for delivering notifications.', components: [], concepts: [] } },
    { id: 'inbox', title: 'In-app inbox', fr: 'see a feed of past notifications inside each app', icon: 'store', by: 'ops', days: 9, kind: 'trap', boost: 0.01, says: 'A bell icon with everything we ever sent!', build: null, implies: { shape: 'A feed per user, read and unread, inside every client app.', data: 'Every notification forever, with read state.', store: 'A feed product. Hello Interview puts in-app feeds out of scope.', components: [], concepts: [] } },
    { id: 'aiwrite', title: 'AI-written messages', fr: 'have messages written for them by AI', icon: 'spark', by: 'marketing', days: 9, kind: 'trap', boost: 0.01, says: 'Let AI write the perfect message!', build: null, implies: { shape: 'A model call per message.', data: 'Prompts and drafts.', store: 'Slow and costly per send. Not delivery.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'later', who: 'customer', phase: 'scope', q: 'Do apps need to schedule notifications for later?', world: 'later' },
    { id: 'sound', who: 'marketing', phase: 'scope', q: 'Should our notifications have a signature sound?', world: 'sound' },
    { id: 'blast', who: 'marketing', phase: 'invest', q: 'How big is the Friday campaign, and how fast must it go out?', world: 'spike' },
    { id: 'twice', who: 'ops', phase: 'invest', q: 'Do apps ever retry a send when our answer is slow?', world: 'retry' },
    { id: 'urgent', who: 'customer', phase: 'invest', q: 'During a campaign, must one-to-one notifications still arrive quickly?', world: 'urgent' },
    { id: 'color', who: 'marketing', phase: 'invest', q: 'What color should the delivery report be?', world: 'color' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many notifications a day should we plan for, and to how many users?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'How often do apps check delivery status, compared with sending?', world: 'rw' }
  ],
  world: {
    later: { label: 'Scheduling', options: [
      { id: 'nice', weight: 3, a: 'Nice to have. Most sends are "right now".', effect: {}, gain: 'Scheduling is optional at launch.' },
      { id: 'must', weight: 2, a: 'Yes. Reminders at 9 tomorrow, in the user\'s time zone, are half our deals.', effect: { needed: ['schedule'] }, gain: 'Scheduling is a must at launch: ship it.',
        features: { schedule: { kind: 'core', boost: 0.1, missing: 0.2, missingWhy: 'No scheduling: the reminder apps went elsewhere' } } }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 120000 }, note: 'The seed round came in short' },
      { id: 'rush', weight: 1, level: { days: 20 }, note: 'The food app wants us live before its big promo' }
    ] },
    spike: { label: 'Campaign size', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'A million users in about five minutes: roughly 10 times our normal rate.', effect: { reveal: 'blast', hints: ['send|scale', 'send|latency'] }, gain: 'Campaigns bring about 10x: queue and spread them.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'Smaller campaigns this season', a: 'About 200,000 users over ten minutes. Maybe 3 times normal.', effect: { reveal: 'blast', hints: ['send|scale', 'send|latency'] }, gain: 'Campaigns are about 3x.',
        nfr: { 'send|scale': { want: [1, 2], why: 'Campaigns are about 3x this season; 3x is enough.' } } }
    ] },
    retry: { label: 'Retries', options: [
      { id: 'yes', weight: 3, a: 'All the time. If we take more than a second, their client sends it again.', effect: { hints: ['send|durab'] }, gain: 'Retries happen: an idempotency key stops duplicates.' },
      { id: 'mobile', weight: 2, a: 'Their servers retry on any timeout, and so do our own workers. Expect every message more than once.', effect: { hints: ['send|durab'] }, gain: 'Delivery is at least once: duplicates must be caught.' }
    ] },
    urgent: { label: 'Priority', options: [
      { id: 'yes', weight: 3, a: 'Yes! "Your driver is here" cannot wait behind a sale announcement.', effect: { hints: ['send|latency'] }, gain: 'Urgent notifications must not wait behind campaigns.' },
      { id: 'mostly', weight: 2, a: 'Within a few seconds, yes. Campaigns can take minutes.', effect: { hints: ['send|latency'] }, gain: 'One-to-one sends need seconds; campaigns can take minutes.' }
    ] },
    sound: { label: 'Sound', options: [
      { id: 'ding', a: 'A little "ping", obviously. Does that change the queue?', effect: {} },
      { id: 'none', a: 'The apps pick their own sounds. Can we talk about delivery?', effect: {} }
    ] },
    color: { label: 'Report color', options: [
      { id: 'green', a: 'Green for delivered. Can we get back to the design?', effect: {} },
      { id: 'blue', a: 'Blue. Our logo is blue. Does it matter?', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 10e6, users: 50e6, blast: 1e6, a: 'About 10 million notifications a day to around 50 million users. A campaign sends a million in five minutes.', effect: { hints: ['send|scale'] }, gain: '10M a day; campaigns of 1M in five minutes.' },
      { id: 'mid', weight: 2, n: 2e6, users: 10e6, blast: 200000, a: 'About 2 million a day to around 10 million users. Campaigns reach 200,000 in five minutes.', effect: { hints: ['send|scale'] }, gain: '2M a day; campaigns of 200k in five minutes.' }
    ] },
    rw: { label: 'Reads to writes', options: [
      { id: 'few', weight: 3, ratio: 0.1, a: 'Rarely: maybe one status check for every ten sends.', effect: { hints: ['send|latency'] }, gain: 'Write-heavy: sends dominate; status checks are rare.' },
      { id: 'some', weight: 2, ratio: 0.5, a: 'About one check for every two sends.', effect: { hints: ['send|latency'] }, gain: 'Mostly writes.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives). */
  estimates: [
    { id: 'blastrate', ask: 'Notifications per second during a campaign', unit: 'sends/s', uses: ['dau'],
      given: W => [`A campaign sends ${SDT.num(W.dau.blast)} notifications`, 'It should finish in about five minutes (300 seconds)'],
      value: W => W.dau.blast / 300,
      slips: (W, t) => [W.dau.blast / 86400, t * 10, t * 1000],
      how: ['Divide by the window it goes out in, not by a whole day.', '1 million in 300 seconds is about 3,300 a second.', 'Dividing by a day makes the blast look 300 times smaller than it is.'],
      decision: { q: n => `At about ${SDT.num(n)} sends a second, how many push workers do you run? One worker sends about 500 pushes a second.`,
        options: [{ id: 'few', text: 'Two or three workers' }, { id: 'more', text: 'About ten workers, scaling with the queue' }],
        right: n => n / 500 <= 3 ? 'few' : 'more',
        why: { few: 'A few workers drain it in time, with one spare.', more: 'Enough workers to drain the blast in minutes, scaled on queue length.' } } },
    { id: 'steady', ask: 'Average notifications per second over a day', unit: 'sends/s', uses: ['dau'],
      given: W => [`${SDT.num(W.dau.n)} notifications a day`],
      value: W => W.dau.n / 86400,
      how: ['A day is about 100,000 seconds.', '10 million a day is about 100 a second.', 'Then ask: is the average what you design for?'],
      decision: { q: n => `The average is about ${SDT.num(n)} a second. What do you size the queue and workers for?`,
        options: [{ id: 'peak', text: 'The campaign peak, with workers that scale on queue length' }, { id: 'avg', text: 'The average: campaigns can wait in the queue' }],
        right: () => 'peak',
        why: { peak: 'Hello Interview sizes for surges about 50 times the sustained rate; the queue absorbs the rest.', avg: 'Sized for the average, a campaign sits in the queue for hours, and urgent notifications wait behind it.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast the API answers "accepted" for 99 out of 100 calls.', deliver: 'Accept and queue: the app never waits on a provider.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more than normal it can absorb during a campaign.', deliver: 'A queue that absorbs the blast and workers that scale with it.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time apps can send.', deliver: 'A gateway, a queue between accepting and delivering, monitoring.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every reader sees the latest status at once.', deliver: 'Strong: one store decides. Eventual: replicas and caches are fine.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether an accepted notification can ever be lost.', deliver: 'Saved before answering, and a durable queue between accepting and delivering.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can send, and how much abuse it can take.', deliver: 'API keys and rate limits at API Management.' }
  ],
  risks: [
    { id: 'lost', icon: 'db', who: 'investor0', ask: 'An accepted notification vanishes. Can that happen?', text: 'Accepted means delivered.', cells: ['send|durab'] },
    { id: 'blast', icon: 'bolt', who: 'investor1', ask: 'A million at once on Friday. What can sending take?', text: 'Campaigns blast a million users.', asked: 'blast', unknown: 'How big? Nobody has said yet.', cells: ['send|scale'] },
    { id: 'fast', icon: 'clock', who: 'investor0', ask: 'Apps wait on our answer. How fast is "accepted"?', text: 'Apps wait on our API.', asked: 'urgent', cells: ['send|latency'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If the API is down, nothing gets sent. Uptime?', text: 'Down means silence.', cells: ['send|avail'] },
    { id: 'spam', icon: 'lock', who: 'ceo', ask: 'A leaked API key could spam millions. Who may send?', text: 'Keys leak.', cells: ['send|security'] },
    { id: 'exact', icon: 'check', who: 'investor0', ask: 'Must every status read be exactly up to date?', text: 'Statuses change as providers report.', cells: ['status|consist'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'send|durab', want: [2], why: 'An accepted notification must never be lost: saved, then queued, so a slow or failed provider only delays it.' },
    { cell: 'send|scale', want: [2], why: 'A campaign brings about 10x: the queue and workers must carry it.' },
    { cell: 'send|latency', want: [2], why: 'The API answers "accepted" quickly; delivery happens behind the queue.' },
    { cell: 'send|avail', want: [2], why: 'If apps cannot send, their users hear nothing.' },
    { cell: 'send|security', want: [1], why: 'Only apps with a key may send.' },
    { cell: 'status|consist', bad: [2], why: 'Delivery status arrives from providers seconds later anyway; strong consistency buys nothing here.' }
  ],

  entities: [
    { id: 'user', name: 'User', hint: 'Who receives it', fields: ['email', 'phone', 'timeZone'], why: 'The person a notification is for, with their addresses.' },
    { id: 'device', name: 'Device', hint: 'A phone that can get pushes', fields: ['pushToken', 'platform', 'lastSeen'], why: 'A push goes to a device token; one user can have several devices.' },
    { id: 'notification', name: 'Notification', hint: 'One message to one user', fields: ['channel', 'title', 'message', 'createdAt', 'idempotencyKey', 'status', 'sendAt'], why: 'The heart of the system: what to send, to whom, by which channel.' },
    { id: 'preference', name: 'Preference', hint: 'Channels off, quiet hours', fields: ['channel', 'enabled', 'quietStart', 'quietEnd'], why: 'What a user agreed to receive, and when.' },
    { id: 'campaign', name: 'Campaign', hint: 'One message to a segment', fields: ['segment', 'title', 'message', 'createdAt'], why: 'One send that becomes many notifications.' },
    { id: 'template', name: 'Template', extra: true, hint: 'A reusable design', fields: ['html'], why: 'Templates are out of scope for this launch: apps send the finished message.' },
    { id: 'inboxitem', name: 'InboxItem', extra: true, hint: 'A row in an in-app feed', fields: ['readAt'], why: 'In-app feeds are out of scope.' },
    { id: 'provider', name: 'Provider', decoy: true, hint: 'Who delivers', why: 'Providers are outside systems in the design, not data you store.' },
    { id: 'queue', name: 'Queue', decoy: true, hint: 'Where jobs wait', why: 'The queue is a building in the design, not an entity.' },
    { id: 'segment', name: 'Segment', decoy: true, hint: 'A group of users', why: 'A segment is a query over users kept on the Campaign, not a table of its own here.' },
    { id: 'job', name: 'Job', decoy: true, hint: 'Work for a worker', why: 'A job is a queue message carrying a notification id, not a table.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'Apps call our API to reach a user. We send each notification to the user\'s device as a push, or by email, and we never lose one.' },
    { who: 'customer', src: 'cards', fid: 'prefs', text: 'Let me turn off emails and set quiet hours. Those are my preferences.' },
    { who: 'marketing', src: 'cards', fid: 'campaign', text: 'Send one campaign to every user in a segment.' },
    { who: 'eng1', src: 'tech', text: 'Providers fail sometimes, so a queue holds every job until a worker delivers it through the provider.' },
    { who: 'marketing', src: 'idea', text: 'What about a template designer, and an inbox item for every message?' }
  ],
  nouns: [
    { word: 'user', ent: 'user', src: 'brief' }, { word: 'device', ent: 'device', src: 'brief' }, { word: 'notification', ent: 'notification', src: 'brief' },
    { word: 'preferences', ent: 'preference', src: 'cards' }, { word: 'quiet hours', ent: 'preference', src: 'cards' },
    { word: 'campaign', ent: 'campaign', src: 'cards' }, { word: 'segment', ent: 'segment', src: 'cards' },
    { word: 'queue', ent: 'queue', src: 'tech' }, { word: 'job', ent: 'job', src: 'tech' }, { word: 'provider', ent: 'provider', src: 'tech' },
    { word: 'template', ent: 'template', src: 'idea' }, { word: 'inbox item', ent: 'inboxitem', src: 'idea' }
  ],
  tables: { user: 'users', device: 'devices', notification: 'notifications', preference: 'preferences', campaign: 'campaigns', template: 'templates', inboxitem: 'inbox_items' },
  lines: [],
  fieldTraps: {
    deviceTokens: { why: 'Device tokens copied onto every notification go stale: when a token changes, old notifications still point at the dead one.', penalty: { rep: 0.02, label: 'Pushes went to dead device tokens' } }
  },
  calls: {
    notification: [
      { id: 'idem', tool: 'idem', q: 'Can the same send arrive twice (an app retry, a worker retry)?', yes: { f: 'idempotencyKey' }, ifYes: 'Adds idempotency_key with a unique index: a second send with the same key finds the first notification and does nothing more.', ifNo: 'Every request makes a new notification, even a retry of one already sent.' },
      { id: 'state', tool: 'state', q: 'Does a notification move through steps (queued, sent, delivered, failed)?', yes: { f: 'status' }, ifYes: 'Adds status: workers move it along as providers report back, and failed ones can be retried or dead-lettered.', ifNo: 'Nothing records what happened after it was accepted.' },
      { id: 'when', tool: 'ttl', q: 'Can a notification be sent at a set time?', yes: { f: 'sendAt' }, ifYes: 'Adds send_at: a scheduler queues each notification when it comes due.', ifNo: 'Every notification goes out right away.' },
      { id: 'tokens', tool: 'json', q: 'Copy the user\'s device tokens onto each notification?', yes: { f: 'deviceTokens' }, trap: true, ifYes: 'Adds device_tokens to notifications: no lookup at send time.', ifNo: 'Workers look up the user\'s current devices when they send.' }
    ]
  },
  modelRef: {
    user: { fields: ['email', 'timeZone'] },
    device: { fields: ['pushToken', 'platform'], links: ['user'] },
    notification: { fields: ['channel', 'title', 'message', 'idempotencyKey', 'status', 'sendAt', 'createdAt'], links: ['user', 'campaign'] },
    preference: { fields: ['channel', 'enabled', 'quietStart', 'quietEnd'], links: ['user'] },
    campaign: { fields: ['segment', 'title', 'message'] }
  },
  stories: [
    { id: 'arrive', who: 'customer', title: 'Ana\'s dinner is at the door.', fids: ['send'], win: 'Ana: Ping! Dinner, still hot.', lose: 'Ana: The push went nowhere.', payoff: 'Every push found its phone.',
      needs: [{ e: 'notification', f: 'message' }, { e: 'notification', f: 'title' }, { e: 'notification', f: 'channel' }, { e: 'notification', link: 'user' }, { e: 'device', link: 'user' }, { e: 'device', f: 'pushToken' }], fix: 'A Notification belongs to a User, and each Device (with its push token) belongs to the User too.', breaks: 'send' },
    { id: 'mail', who: 'customer', title: 'Ana\'s receipt goes out by email.', fids: ['email'], win: 'Ana: There it is, in my inbox.', lose: 'Ana: Where did my receipt go?', payoff: 'Every receipt reached its inbox.',
      needs: [{ e: 'notification', f: 'message' }, { e: 'notification', f: 'title' }, { e: 'notification', f: 'channel' }, { e: 'notification', link: 'user' }, { e: 'user', f: 'email' }], fix: 'A Notification belongs to a User with an email address.', breaks: 'email' },
    { id: 'twice', who: 'ops', title: 'The food app retries a send after a slow answer.', fids: ['send'], win: 'Rio: The retry found the first one. Ana got exactly one ping.', lose: 'Rio: Ana got "your food is here" three times.', payoff: 'Retries never became duplicates.',
      needs: [{ e: 'notification', f: 'idempotencyKey' }], fix: 'An idempotency key on the Notification: a repeat finds the first and does nothing more.',
      fail: { rep: 0.06, cost: 5000, label: 'Users got the same notification two or three times' } },
    { id: 'quiet', who: 'customer', title: 'A campaign goes out at 3 in the morning, Ana\'s time.', fids: ['prefs'], win: 'Ana: It waited until 7. Thank you.', lose: 'Ana: 3 am. Uninstalling.', payoff: 'Nobody was woken up.',
      needs: [{ e: 'preference', f: 'quietEnd' }, { e: 'preference', f: 'enabled' }, { e: 'preference', f: 'channel' }, { e: 'preference', link: 'user' }, { e: 'preference', f: 'quietStart' }], fix: 'A Preference per User, with quiet hours.', breaks: 'prefs' },
    { id: 'nine', who: 'marketing', title: 'A reminder is set for 9 tomorrow, the user\'s time.', fids: ['schedule'], win: 'Max: 9:00 sharp, in every time zone.', lose: 'Max: It went out right away.', payoff: 'Reminders arrived when they were meant to.',
      needs: [{ e: 'notification', f: 'message' }, { e: 'notification', f: 'title' }, { e: 'notification', f: 'channel' }, { e: 'notification', f: 'sendAt' }], fix: 'A send time on the Notification.', breaks: 'schedule' },
    { id: 'blast', who: 'marketing', title: 'The spring sale goes to 800,000 shoppers.', fids: ['campaign'], win: 'Max: Out in four minutes, and pickups still arrived on time.', lose: 'Max: Nothing tied the sends to the campaign.', payoff: 'Campaigns went out in minutes.',
      needs: [{ e: 'campaign', f: 'message' }, { e: 'campaign', f: 'title' }, { e: 'campaign', f: 'segment' }, { e: 'notification', link: 'campaign' }], fix: 'A Campaign with its segment, and each Notification it creates belongs to it.', breaks: 'campaign' },
    { id: 'track', who: 'marketing', title: 'The food app asks: did it get there?', fids: ['status'], win: 'Max: Delivered at 18:02.', lose: 'Max: Nobody knows what happened to it.', payoff: 'Every send had an answer.',
      needs: [{ e: 'notification', f: 'status' }, { no: ['notification', 'deviceTokens'] }], fix: 'A status on the Notification, updated as providers report back.', breaks: 'status' }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    send: ['user', 'device', 'notification'], email: ['user', 'notification'], prefs: ['user', 'preference'],
    schedule: ['notification'], campaign: ['campaign', 'notification'], status: ['notification']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'NotificationService', names: { user: 'User', notification: 'Notification', preference: 'Preference', campaign: 'Campaign', device: 'Device' } }
    },
    epUpkeep: 0.05,
    resources: { user: 'users', device: 'devices', notification: 'notifications', preference: 'preferences', campaign: 'campaigns' },
    parents: { me: '/me', user: '/users/{userId}' },
    traps: {
      status: { penalty: { rep: 0.04, label: 'Apps marked their own notifications "delivered"' }, why: 'Status comes from the providers, never from the caller.' }
    },
    ops: [
      { id: 'sendPush', from: 'An app\'s server', peak: 1, touch: { w: ['notification'] }, fid: 'send', need: 'Apps send a push to a user', read: false, match: [{ res: 'notification', byId: false }], body: ['channel', 'title', 'message'], codes: [202], codeWhy: { 202: 'so the app knows it was accepted and queued, not already delivered' }, codePenalty: { 202: { rep: 0.02, label: 'Apps treated "accepted" as "delivered" and stopped tracking failures' } }, call: 'POST /notifications → 202 Accepted' },
      { id: 'sendEmail', from: 'An app\'s server', peak: 0.3, touch: { w: ['notification'] }, fid: 'email', need: 'Apps send an email to a user', read: false, match: [{ res: 'notification', byId: false }], body: ['channel', 'title', 'message'], call: 'POST /notifications { channel: email }' },
      { id: 'setPrefs', peak: 0.02, touch: { w: ['preference'] }, fid: 'prefs', need: 'Users set their preferences', read: false, own: true, match: [{ res: 'preference', byId: false, parent: 'me' }], body: ['channel', 'enabled', 'quietStart', 'quietEnd'], call: 'PUT /me/preferences' },
      { id: 'scheduleSend', from: 'An app\'s server', peak: 0.2, touch: { w: ['notification'] }, fid: 'schedule', need: 'Apps schedule a notification', read: false, match: [{ res: 'notification', byId: false }], body: ['channel', 'title', 'message', 'sendAt'], call: 'POST /notifications { sendAt }' },
      { id: 'sendCampaign', from: 'An app\'s server', peak: 0.01, touch: { w: ['campaign'] }, fid: 'campaign', need: 'Apps send a campaign to a segment', read: false, match: [{ res: 'campaign', byId: false }], body: ['segment', 'title', 'message'], call: 'POST /campaigns → 202' },
      { id: 'getStatus', from: 'An app\'s server', peak: 0.1, touch: { r: ['notification'] }, fid: 'status', need: 'Apps check a notification\'s status', read: true, match: [{ res: 'notification', byId: true }], call: 'GET /notifications/{id}' }
    ],
    reference: [
      { fid: 'send', verb: 'POST', res: 'notification', auth: true, idem: true, rate: true, body: ['channel', 'title', 'message', 'sendAt'], codes: [202, 400, 401, 429] },
      { fid: 'prefs', verb: 'PUT', parent: 'me', res: 'preference', auth: true, body: ['channel', 'enabled', 'quietStart', 'quietEnd'], codes: [200, 400, 401] },
      { fid: 'campaign', verb: 'POST', res: 'campaign', auth: true, idem: true, rate: true, body: ['segment', 'title', 'message'], codes: [202, 400, 401, 429] },
      { fid: 'status', verb: 'GET', res: 'notification', byId: true, auth: true, codes: [200, 401, 404] }
    ],
    bad: [
      { fid: 'send', verb: 'POST', res: 'notification', body: ['channel', 'title', 'message', 'status'], codes: [200] },
      { fid: 'prefs', verb: 'PUT', parent: 'user', res: 'preference', body: ['channel', 'enabled', 'quietStart', 'quietEnd'], codes: [200] },
      { fid: 'campaign', verb: 'POST', res: 'campaign', body: ['segment', 'title', 'message'], codes: [200] },
      { fid: 'status', verb: 'GET', res: 'notification', byId: true, codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ana', goal: 'hears her dinner is here', steps: ['send'], win: 'One ping, right on time.', lose: 'Nothing arrived.', meh: 'It came, but twice.' },
    { who: 'marketing', name: 'Max', goal: 'runs the spring sale', steps: ['campaign', 'status'], win: 'Out in minutes, and I can see it landed.', lose: 'The campaign never went out.', meh: 'It went, slowly.' },
    { who: 'customer', name: 'Kai', goal: 'sleeps through the night', steps: ['prefs'], win: 'Quiet hours: nothing until 7.', lose: 'Pinged at 3 am.', meh: 'Mostly quiet.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [
    { id: 'internet', kind: 'internet', c: 0, r: 1 },
    { id: 'pushnet', kind: 'pushnet', c: 7, r: 1 },
    { id: 'email', kind: 'email', c: 7, r: 3 }
  ],
  shop: ['edge', 'gateway', 'svc-notify', 'sql', 'nosql', 'cache', 'queue', 'topic', 'worker', 'monitor'],
  layoutAdds: {},
  designRisks: [],
  quickSpike: { x: 3, hits: ['send'], title: 'A small campaign: 3x normal sends' },
  incidents: [
    SDT.events.spike({ id: 'blast', tests: 'scale', hits: ['send', 'campaign'], affects: ['svc-notify', 'queue', 'worker'], rep: 0.12, hotfix: { label: 'A queue between accepting and delivering, and workers that scale with it', cost: 10000, lag: 3, kind: 'infra', early: 'A queue and workers in the high-level design' }, title: 'Friday at 5: a million-user campaign', icon: 'bolt', atRisk: 30, paths: [{ fid: 'send', label: 'sending', hint: '(a queue absorbs the blast; workers drain it)' }], partial: 'scaleOk', fix: 'The queue takes the whole blast at once; workers drain it in minutes, urgent sends first.' }),
    { id: 'dupes', kind: 'works', tests: 'durab', hits: ['send'], affects: ['gateway', 'svc-notify', 'nosql'], rep: 0.1, hotfix: { label: 'Idempotency keys on sends, checked against a unique index', cost: 8000, lag: 3, kind: 'data', early: 'The Idempotency key tool on the Notification, and the switch on the send endpoint' }, title: 'Slow answers, so apps retry every send', icon: 'refresh', atRisk: 15,
      test: ctx => {
        const st = ctx.storyOk('twice'), api = ctx.api.has('sendPush', 'idem');
        const why = !st && !api ? 'nothing remembers which sends already arrived, so every retry became another notification' : !st ? 'the API takes the key, but the Notification has nowhere to keep it' : 'the Notification can hold a key, but the send endpoint never asks for one';
        return { ok: st && api, partial: st !== api, why, fix: 'A retry finds the first notification by its key and answers 202 again; nothing is sent twice.' };
      } },
    { id: 'slowmail', tests: 'latency', hits: ['email', 'send'], affects: ['email', 'queue', 'worker'], rep: 0.14, hotfix: { label: 'Hand sends to workers through a queue, with retries and a dead-letter queue', cost: 10000, lag: 3, kind: 'infra', early: 'A queue between the service and the workers' }, title: 'The email provider slows to a crawl', icon: 'clock', atRisk: 22,
      test: ctx => {
        const m = ctx.ev.metrics.send;
        if (!m || !m.working) return { ok: true, why: '', fix: '' };
        return { ok: !!m.queued, partial: false, why: 'the service calls the providers while the app waits, so one slow provider stalls every send', fix: 'Accepted sends wait in the queue; workers retry with backoff and dead-letter what keeps failing.' };
      } },
    SDT.events.abuse({ id: 'leak', tests: 'security', hits: ['send'], affects: ['gateway', 'svc-notify'], rep: 0.12, hotfix: { label: 'API keys and a rate limit per app at the gateway', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway in Build and the rate-limit switch on sends' }, title: 'A leaked API key starts sending spam', icon: 'bug', atRisk: 20, op: 'sendPush', whys: { open: 'the service is open to the internet with no gateway', noLimit: 'nothing limits how fast one key can send', other: 'no gateway to enforce the limit' }, fix: 'The gateway caps each key; the spam stops at the limit.' }),
    SDT.events.availability({ id: 'dbblip', tests: 'avail', hits: ['send'], affects: ['nosql', 'svc-notify'], rep: 0.06, hotfix: { label: 'A gateway, a queue and monitoring', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway, a queue and Azure Monitor in Build' }, title: 'The database fails over during the evening rush', icon: 'db', atRisk: 10, fid: 'send', ok: 99.9, partialAt: 99.7, why: 'every send waits on the database, and nothing holds the work while it fails over', fix: 'Queued sends wait out the failover; monitoring catches it first.' }),
    SDT.events.apiCodes({ id: 'accepted', kind: 'works', hits: ['send'], affects: ['gateway'], rep: 0.07, hotfix: { label: 'Answer 202 Accepted, and let apps check the status', cost: 4000, lag: 3, kind: 'contract', early: 'The 202 status code in the API step', why: 'Apps already coded against 200 must change.' }, title: 'Apps think "accepted" means "delivered"', icon: 'check', atRisk: 8, op: 'sendPush', any: [202], why: 'sends answer 200 as if delivered, so apps never learn when a provider fails', fix: '202 says "accepted and queued"; the status endpoint says what happened next.' })
  ],
  layouts: {
    full: { items: [['g', 'gateway', 2, 1], ['ns', 'svc-notify', 3, 1], ['db', 'nosql', 4, 0], ['q', 'queue', 4, 2], ['w', 'worker', 5, 2, null, { inst: 2 }], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'ns'], ['ns', 'db'], ['ns', 'q'], ['q', 'w'], ['w', 'pushnet'], ['w', 'email'], ['w', 'db']] },
    direct: { items: [['g', 'gateway', 2, 1], ['ns', 'svc-notify', 3, 1], ['db', 'nosql', 4, 0], ['w', 'worker', 5, 2], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'ns'], ['ns', 'db'], ['ns', 'w'], ['w', 'pushnet'], ['w', 'email']] },
    exposed: { items: [['ns', 'svc-notify', 3, 1], ['db', 'sql', 4, 1], ['w', 'worker', 5, 2]], roads: [['internet', 'ns'], ['ns', 'db'], ['ns', 'w'], ['w', 'pushnet'], ['w', 'email']] }
  },
  idealCells: { 'send|durab': 2, 'send|scale': 2, 'send|latency': 2, 'send|avail': 2, 'send|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['send', 'email', 'prefs', 'schedule'], asked: ['blast', 'later'], layout: 'full', expect: { stars: [3, 3], working: ['send', 'email', 'prefs', 'schedule'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['send', 'email', 'prefs', 'schedule'], asked: ['blast', 'later'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (no idempotency key on sends, 200 instead of 202)', team: 4, scope: ['send', 'email', 'prefs', 'schedule'], asked: ['blast'], layout: 'full', api: [{ fid: 'send', verb: 'POST', res: 'notification', auth: true, rate: true, body: ['channel', 'title', 'message', 'sendAt'], codes: [200, 400, 401, 429] }, { fid: 'prefs', verb: 'PUT', parent: 'me', res: 'preference', auth: true, body: ['channel', 'enabled', 'quietStart', 'quietEnd'], codes: [200, 400, 401] }], expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, no idempotency, every API shortcut, exposed service)', asked: [], scope: ['send', 'email', 'prefs', 'schedule', 'inbox'], layout: 'exposed', api: 'bad', model: { notification: { drop: ['idempotencyKey', 'status'], add: ['deviceTokens'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only', team: 4, scope: ['send', 'email', 'prefs'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'No idempotency key or status on notifications', team: 4, scope: ['send', 'email', 'prefs', 'schedule'], layout: 'full', model: { notification: { drop: ['idempotencyKey', 'status'] } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['send', 'email', 'prefs', 'schedule'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'direct', name: 'No queue: the service calls the workers directly', team: 4, scope: ['send', 'email', 'prefs', 'schedule'], layout: 'direct', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Service open to the internet', team: 4, scope: ['send', 'email', 'prefs'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'campaign', name: 'Reference plus campaigns', team: 4, scope: ['send', 'email', 'prefs', 'schedule', 'campaign'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'trap', name: 'Plus an in-app inbox', team: 4, scope: ['send', 'email', 'prefs', 'schedule', 'inbox'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['send', 'email', 'prefs', 'schedule'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: send a notification by push, email or text, now or at a set time; send a campaign to a segment; let users opt out of channels and set quiet hours. Out of scope: templates, analytics, in-app feeds, frequency capping.',
    invest: 'About 10 million a day (roughly 100 a second) but surges of thousands a second from one campaign: design for the surge. An accepted notification is never dropped; urgent ones arrive within seconds even during a blast; no duplicates despite at-least-once delivery.',
    model: 'Core entities: User (with devices and addresses), Notification (channel, content, status, send time, idempotency key), Preference (opt-outs, quiet hours) and Campaign.',
    api: 'POST /notifications with the recipient, channel and content (and an optional send time), answering 202 Accepted with an id; an Idempotency-Key makes retries safe. POST /campaigns for segments. PUT /me/preferences. GET /notifications/{id} for status.',
    build: 'Accept, save and answer 202, then queue: the queue is what makes "never lost" true while providers are slow or down. Workers check preferences, call the providers, retry with backoff and dead-letter what keeps failing. Deep dives: urgent notifications on their own queue (or priority) so campaigns never delay them, campaign fan-out in batches, idempotency keys plus the status to stop duplicates, and scheduled sends.',
    launch: 'Deep dives here: never dropping an accepted notification, fast delivery during a blast, and preventing duplicates.'
  },
  briefs: {
    model: { who: 'eng1', text: 'What does a notification need to remember, so it is never lost or sent twice?' },
    build: { who: 'eng3', text: 'Accept fast, deliver behind. Providers are slow and fail. Place, then road it up.' }
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'Deliver first. Dashboards later.'],
    invest: ['Where does it hurt most if it breaks?'],
    model: ['What does a notification need to remember?'],
    api: ['Apps only see the API. "Accepted" should mean something.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
