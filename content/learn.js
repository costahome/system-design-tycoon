/* What each building is, when it fits, what to watch for, and how it differs
   from the buildings people mix it up with. Shown in the building sheet in
   High-level design (SDT.codex.component). Facts and trade-offs only: never
   say which one a level wants (principle 13). Names of other kinds are filled
   in from the active skin, so text says {edge}, {cache}… instead of products. */
(function () {
  const L = (id, d) => { const c = SDT.get('component', id); if (c) c.learn = d; };

  L('internet', {
    what: 'The people using your product. Every request starts here, from a browser or an app.',
    good: ['Roads start here: the first building customers call is your front door.'],
    watch: ['Nothing calls the customers back; roads always point from caller to callee.'],
    vs: [], concepts: []
  });
  L('payment', {
    what: 'An outside payment company. You call it to take a payment, and it calls you back (a webhook) when the money settles or fails.',
    good: ['Any requirement that takes money. You never store card numbers yourself.'],
    watch: ['It is slow and can time out: retries must not charge twice.', 'Its callbacks arrive late, twice or out of order.'],
    vs: [], concepts: ['idempotency', 'webhooks']
  });
  L('edge', {
    what: 'A global entry point. Requests land at a location near the user, which can answer straight from its cache (pages, images, cacheable redirects) and filters attacks and bots before they reach you.',
    good: ['Public reads that many people repeat: the same page, image or short link.', 'Users spread across regions: the answer comes from nearby.', 'Spikes: cached answers never reach your services.'],
    watch: ['Only helps what can be cached. Writes and personal pages pass straight through.', 'A cached copy can be out of date until it expires or is purged.', 'A permanent redirect (301) is also cached by browsers, which you cannot purge.'],
    vs: [['cache', 'Both cache. {edge} keeps whole HTTP responses near the user, before your code runs; {cache} keeps data inside your system, after your service has been called.'],
         ['gateway', '{edge} is about where the caller is (distance, attacks); {gateway} is about who the caller is (keys, quotas) and which service gets the call.']],
    concepts: ['cdn', 'rate-limiting', 'http-redirects']
  });
  L('gateway', {
    what: 'One front door for your APIs. It checks keys or tokens, enforces rate limits and quotas per caller, and routes each path to the service behind it. It runs none of your business logic.',
    good: ['Several services behind one API address.', 'APIs used by partners or apps you do not control: keys, quotas, versions.', 'Limiting abusive callers before they reach a service.'],
    watch: ['One more hop on every call (a few milliseconds).', 'Has its own throughput limit per tier, so it must scale with the traffic too.', 'Does not cache near users.'],
    vs: [['edge', '{edge} answers from near the user and blocks attacks; {gateway} decides who may call and which service answers.']],
    concepts: ['rate-limiting', 'rest-vs-rpc']
  });
  const svc = {
    what: 'Runs your code: the endpoints you designed in the API step live here. It keeps no state of its own between requests, so it scales by adding more copies.',
    good: ['Logic that belongs together and changes together.', 'Each service owning its own tables keeps teams and failures apart.'],
    watch: ['Every service is more to build, deploy and keep running (upkeep each week).', 'Splitting too early costs days; one service can host several requirements, but every requirement on it shares its capacity, so a busy read path can starve the rest at the peak.', 'If it calls a slow building on every request, it is only as fast as that building.'],
    vs: [['worker', 'A service answers people while they wait; {worker} does jobs after the response has gone back.']],
    concepts: ['circuit-breaker', 'rest-vs-rpc']
  };
  ['svc', 'svc-catalog', 'svc-cart', 'svc-order', 'svc-link', 'svc-file', 'svc-rx', 'svc-card', 'svc-api', 'svc-rules', 'svc-notify', 'svc-post', 'svc-feed', 'svc-chat', 'svc-place'].forEach(k => L(k, svc));
  L('blob', {
    what: 'Object storage for file bytes: any size, kept in several copies, cheap per gigabyte. Apps can upload and download straight to it with a signed link (a SAS) that the service hands out, so the bytes never pass through your service.',
    good: ['Files, images and videos: anything big that you store whole and read whole.', 'Uploads and downloads that skip your service: the service signs, the app talks to storage.', 'Very large files, uploaded in parts (block blobs) that can resume after a drop.'],
    watch: ['A signed link is a bearer token: anyone holding it gets in until it expires, so keep them short-lived.', 'It is not a database: keep names, owners and sharing in a metadata store beside it.', 'Do not trust the app to say a part arrived; check with storage.'],
    vs: [['nosql', '{nosql} holds small records you query; {blob} holds big bytes you fetch whole by name.'], ['edge', '{edge} can sit in front of {blob} so popular files download from near the user.']],
    concepts: ['cdn', 'idempotency']
  });
  L('push', {
    what: 'Keeps an open connection (WebSocket) to every device and pushes a message the moment something changes, instead of each device asking over and over.',
    good: ['Sync, chat, live dashboards: anything a device should hear about right away.', 'Many devices that would otherwise poll every few seconds.'],
    watch: ['Connections drop: devices still need a slower poll as a safety net.', 'It carries small notices, not the files themselves.'],
    vs: [['queue', '{queue} passes work between your own services; {push} talks to the users\' devices.']],
    concepts: ['websockets', 'pub-sub']
  });
  L('sql', {
    what: 'A relational database: tables with relationships, joins, unique and foreign keys, and transactions where several writes all happen or none do.',
    good: ['Money, stock and orders: two writes that must succeed together.', 'Data with many relationships you query in different ways.', 'Rules the database itself should enforce, such as "this code is unique".'],
    watch: ['Writes go to one primary: growing writes means a bigger machine, then sharding work.', 'Reads scale out with read replicas, which lag slightly behind.'],
    vs: [['nosql', '{sql} gives joins and transactions across tables; {nosql} gives fast lookups by key at almost any scale, with transactions only inside one partition.'],
         ['searchidx', 'A text search in {sql} scans rows and does not rank results or forgive typos; {searchidx} is built for that.']],
    concepts: ['acid', 'strong-consistency', 'unique-key', 'read-replica']
  });
  L('nosql', {
    what: 'A document and key-value database. Data is spread across partitions by a partition key you choose; reading one item by its key takes a few milliseconds at almost any scale, and data can be copied to other regions.',
    good: ['Huge numbers of lookups by key: a short code to its URL, a cart by user, a session.', 'Traffic that grows past what one database machine can take.', 'Users in several regions.'],
    watch: ['The partition key decides how it scales; a popular key becomes a hot partition.', 'Transactions only work inside one partition; there are no joins.', 'You pay per request, so chatty access patterns cost money.', 'Reads can be slightly stale, depending on the consistency level you pick.'],
    vs: [['sql', '{nosql} trades joins and cross-table transactions for scale and speed by key; {sql} keeps them.'],
         ['cache', '{nosql} is where the data lives for good; {cache} only holds copies of hot items in memory.']],
    concepts: ['key-value', 'partition-key', 'hot-key', 'eventual-consistency']
  });
  L('searchidx', {
    what: 'A search index: a list from each word to the items that contain it, so text search is fast, ranked and tolerant of typos, with filters and facets.',
    good: ['"Search by name" and other free-text search.', 'Filtering and sorting large catalogs by many fields.'],
    watch: ['It is a copy of your data, kept in sync from the database, so new items appear a little later.', 'It is not the source of truth: writes still go to the database.'],
    vs: [['sql', '{sql} finds exact matches; {searchidx} ranks results and forgives typos, but lags behind the database.']],
    concepts: ['inverted-index', 'cdc']
  });
  L('cache', {
    what: 'An in-memory key-value store. Your service checks it first and goes to the database only on a miss (cache-aside). Reads take well under a millisecond.',
    good: ['The same items read over and over: popular links, product pages, profiles.', 'Taking read load off the database during a spike.', 'Short-lived data: counters, rate-limit counts, sessions.'],
    watch: ['Copies can be stale until they expire or are cleared on write.', 'Memory is limited: old items get evicted.', 'After a restart it is empty, and every read hits the database at once.', 'Not a place to keep data you cannot lose.'],
    vs: [['edge', '{cache} sits behind your service and helps every caller, including ones {edge} cannot cache for; {edge} stops the request before it reaches you at all.'],
         ['nosql', '{cache} holds hot copies in memory; {nosql} is the durable home.']],
    concepts: ['cache-aside', 'ttl', 'hot-key']
  });
  L('queue', {
    what: 'A line of messages. A service drops work in and replies at once; a consumer takes each message, and only one consumer handles it. Failed messages are retried, then parked in a dead-letter queue.',
    good: ['Bursts of writes that would swamp the next step, such as orders during a drop.', 'Slow or flaky steps (emails, calls to a provider) taken off the request path.'],
    watch: ['The work becomes asynchronous: the user gets "accepted" and the result later.', 'Messages can arrive twice, so consumers must be safe to repeat.', 'Something has to read it, usually {worker}.'],
    vs: [['topic', '{queue} gives each message to one consumer; {topic} gives a copy to every subscriber.']],
    concepts: ['queue', 'idempotency', 'outbox']
  });
  L('topic', {
    what: 'Publish one event, and every subscriber gets its own copy: "order placed" can reach email, stock and analytics independently.',
    good: ['Several separate reactions to the same event.', 'Adding a new reaction later without touching the publisher.'],
    watch: ['Each subscriber needs its own handling and retries.', 'Copies can arrive twice or out of order.'],
    vs: [['queue', '{topic} copies a message to every subscriber; {queue} hands it to exactly one consumer.']],
    concepts: ['pub-sub', 'event-streaming']
  });
  L('worker', {
    what: 'Code that runs when something happens (a message arrives, a timer fires) instead of when a user waits. It scales with the amount of work.',
    good: ['Emails, reports, cleanups and anything read from {queue}.', 'Work that can finish a few seconds after the user has moved on.'],
    watch: ['The first run after idle can be slow to start.', 'Jobs must be safe to run twice.'],
    vs: [['svc-link', 'A service answers users while they wait; {worker} handles jobs afterwards.']],
    concepts: ['queue']
  });
  L('monitor', {
    what: 'Metrics, logs, dashboards and alerts across your buildings.',
    good: ['Hearing about a slow or failing building in minutes, not from customers.', 'Seeing which building runs hot before it falls over.'],
    watch: ['It finds problems; it does not fix them.', 'Alerts need sensible thresholds, or people learn to ignore them.'],
    vs: [], concepts: ['circuit-breaker']
  });
  L('partners', {
    what: 'The outside systems that know prices: the benefit check (what the patient\'s insurance plan pays), cash price lists and manufacturer coupon programs. You do not run them, and each has its own speed, limits and bad days.',
    good: ['Call them from a worker off the request path, in parallel, each with its own timeout.', 'Keep each partner behind its own adapter, so one slow or changed partner touches one piece.'],
    watch: ['A partner can be slow or down at any time: publish what you have and fill in the rest later.', 'Prices are estimates: store where each one came from and when.'],
    vs: [['worker', '{worker} calls the partners; nobody waits on them while it does.']],
    concepts: ['circuit-breaker', 'queue']
  });
  L('email', {
    what: 'A managed service that sends email for you: you hand it an address and a message, and it deals with mail servers, bounces and spam rules.',
    good: ['Receipts, digests and anything people may want to keep.', 'Sent from a worker, so a slow mail server never holds anyone up.'],
    watch: ['Email is slow and best effort: minutes, not seconds.', 'Providers throttle and bounce: queue the sends, retry, and stop sending to addresses that bounce.'],
    vs: [['sms', 'Texts reach a phone in seconds; email can take minutes but holds more.'], ['pushnet', 'Push reaches an installed app; email reaches anyone with an address.']],
    concepts: ['queue', 'dead-letter']
  });
  L('pushnet', {
    what: 'Apple\'s and Google\'s push networks (APNs and FCM): the only way to wake an app that is not open. You send them a device token and a short message; they deliver to the phone. On Azure, Notification Hubs can sit in front of both.',
    good: ['Alerts people should see now, even with the app closed.', 'One message per device token; a person may have several devices.'],
    watch: ['Device tokens expire or change: a send can come back "unregistered", and that token must go.', 'Each network throttles: queue the sends and retry with backoff.'],
    vs: [['push', '{push} keeps a live connection to an open app; the push networks wake a closed one.'], ['sms', 'Texts need no app at all, but cost money per message.']],
    concepts: ['queue', 'dead-letter']
  });
  L('sms', {
    what: 'A managed service that sends text messages (and email) through phone carriers. You hand it a number and a short message; it delivers, retries and reports back.',
    good: ['A short, plain notice with a link: "Your prescription prices are ready".', 'Sent from a worker, so a slow carrier never holds up intake.'],
    watch: ['A text shows on a lock screen: never put a drug name or other health details in it.', 'Carriers throttle: queue the sends and expect retries.'],
    vs: [['push', '{push} reaches an open app; texts reach any phone, app or not.']],
    concepts: ['queue']
  });
})();