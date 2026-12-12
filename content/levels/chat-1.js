/* Level 6: chat (Hello Interview's "WhatsApp"). One-to-one and group chats
   with messages delivered in under half a second to people online, and kept
   for people offline until their phone comes back (up to 30 days). The
   lessons: long-lived connections (WebSockets through Web PubSub), save
   before you publish, a per-recipient inbox deleted on ack, group membership
   as a line between users and chats, and media uploaded straight to blob
   storage. */
SDT.define('level', 'chat-1', {
  name: 'Chatter', domain: 'chatter.app',
  subtitle: 'a messaging app',
  problem: { name: 'Design a messaging app like WhatsApp', text: 'One-to-one and group chats, delivered instantly to people online and kept for people offline.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/whatsapp', level: 'Medium' },
  order: 6,
  briefing: [
    { text: '{designer}! Welcome to Chatter. You are our new lead designer.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'People message their friends. The message should be there before they look up.', mood: 'happy', fx: 'cards', emph: ['before they look up'] },
    { text: 'Phone off on a plane? The messages wait, and land when it lands.', mood: 'idle', fx: 'clock' },
    { text: 'A message that never arrives is a friendship that ends.', mood: 'sweat', fx: 'store', emph: ['never arrives'] },
    { text: 'And on New Year\'s Eve, everyone sends at midnight.', mood: 'sweat', fx: 'spike', emph: ['everyone sends at midnight'] },
    { text: 'We launch in {days} days with {cash} and {team} engineers.', mood: 'idle', fx: 'money', emph: ['{days} days', '{cash}'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'bolt', text: 'Midnight on New Year\'s Eve: everyone sends at once' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Businesses pay to message their customers: delivered messages are revenue' }
  ],
  seed: 'We are launching a messaging app: one-to-one and group chats, delivered instantly to people who are online and kept for people who are offline until they come back. We launch in {days} days; on New Year\'s Eve everyone sends at midnight.',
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
  stars: [320000, 450000, 540000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'person', many: 'people', One: 'Person', Many: 'People', peak: 'midnight on New Year\'s Eve', Peak: 'New Year\'s Eve' },
  examples: { nouns: 'a user, a chat, a message', relate: 'a chat <i>has many</i> messages, and users and chats meet through participants.' },
  sample: { text: 'Dinner at 8?', name: 'Family', deviceType: 'laptop', attachmentUrl: 'https://media.chatter.app/a/8f2k.jpg', clientMessageId: 'c_7f3c…e21', role: 'member', messageId: 'message_8f2k' },
  revenueFeature: 'send',
  revenueWhy: 'Messages did not send: nothing to pay for',
  discovery: ['send'],
  speedFeature: 'receive',

  features: [
    { id: 'send', title: 'Send a message', fr: 'send a message to a chat', icon: 'chat', by: 'customer', days: 3, kind: 'core', read: false, lat: 180, says: 'I type, I tap send, it goes.', build: { svc: 'svc-chat', store: ['nosql', 'sql'], push: 'push', pushText: 'publishes the saved message to each recipient\'s open connection; anyone offline finds it in their inbox' }, implies: { shape: 'Writes all day, with a huge burst at midnight on New Year\'s Eve.', data: 'A message: which chat, who sent it, the text, when the server got it.', store: 'Save the message first, then publish it to each recipient\'s connection. Saving first means a missed publish is never a lost message.', components: ['svc-chat', 'nosql', 'push'], concepts: ['websockets', 'pub-sub'] } },
    { id: 'receive', title: 'Get messages instantly', fr: 'see a new message within half a second of it being sent', icon: 'bolt', by: 'customer', days: 3, kind: 'core', read: true, lat: 160, says: 'If my friend sends it, I see it. Now, not when I refresh.', build: { svc: 'svc-chat', store: ['nosql', 'sql'], push: 'push', pushText: 'delivers the new message down the phone\'s open WebSocket; the phone acks it' }, implies: { shape: 'Pushed, not polled: each phone keeps one connection open.', data: 'Who is connected where, and which chats they are in.', store: 'A long-lived WebSocket per device, held by Web PubSub; the chat service publishes to the recipients\' connections. Polling every second would melt the servers.', components: ['push', 'svc-chat'], concepts: ['websockets', 'pub-sub'] } },
    { id: 'offline', title: 'Get messages sent while offline', fr: 'get every message sent while their phone was off, for up to 30 days', icon: 'clock', by: 'customer', days: 3, kind: 'core', read: true, lat: 250, says: 'I land after a long flight. Every message should be waiting.', build: { svc: 'svc-chat', store: ['nosql', 'sql'] }, implies: { shape: 'A burst of reads when a phone reconnects.', data: 'For each recipient, the messages not yet delivered.', store: 'An inbox entry per recipient, deleted when the phone acks it; entries expire after 30 days.', components: ['svc-chat', 'nosql'], concepts: ['ttl', 'idempotency'] } },
    { id: 'groups', title: 'Group chats', fr: 'chat in groups of up to 100 people', icon: 'users', by: 'customer', days: 3, kind: 'ok', boost: 0.12, read: false, lat: 200, says: 'The family group. Obviously.', build: { svc: 'svc-chat', store: ['nosql', 'sql'], push: 'push' }, implies: { shape: 'One message, up to 100 recipients.', data: 'Who is in which chat.', store: 'A participant row per user per chat (keyed by chat, with an index by user for "my chats"). One message becomes one inbox entry per member.', components: ['svc-chat', 'push'], concepts: ['fan-out'] } },
    { id: 'media', title: 'Send photos', fr: 'send photos and videos in a chat', icon: 'box', by: 'marketing', days: 3, kind: 'ok', boost: 0.1, read: false, lat: 220, says: 'Half our messages are photos of food.', build: { svc: 'svc-chat', store: ['nosql', 'sql'], bytes: 'blob' }, implies: { shape: 'Big bytes, sent once, read by every member.', data: 'An attachment address on the message; the bytes in object storage.', store: 'The app uploads straight to Blob Storage with a signed link and sends only the address in the message.', components: ['blob'], concepts: ['cdn'] } },
    { id: 'devices', title: 'Phone and laptop', fr: 'use the same account on their phone and laptop', icon: 'phone', by: 'customer', days: 3, kind: 'nice', boost: 0.03, read: false, lat: 200, says: 'I type on my laptop at work.', build: { svc: 'svc-chat', store: ['nosql', 'sql'], push: 'push' }, implies: { shape: 'A few devices per person, each with its own connection.', data: 'Each device (client) a user has.', store: 'The inbox becomes per device: each one acks its own copy.', components: ['push'], concepts: [] } },
    { id: 'calls', title: 'Voice and video calls', fr: 'call each other with voice and video', icon: 'phone', by: 'marketing', days: 12, kind: 'trap', boost: 0.01, says: 'Every chat app has calls!', build: null, implies: { shape: 'Real-time media: codecs, relays, jitter.', data: 'Call sessions.', store: 'A whole media system (WebRTC, relay servers). Not messaging.', components: [], concepts: [] } },
    { id: 'crypto', title: 'Our own encryption protocol', fr: 'have messages protected by our own new encryption scheme', icon: 'lock', by: 'ops', days: 10, kind: 'trap', boost: 0.01, says: 'We should invent our own encryption!', build: null, implies: { shape: 'Cryptography research.', data: 'Keys, sessions.', store: 'Never roll your own crypto. Use a proven protocol later; it does not change the delivery design.', components: [], concepts: [] } },
    { id: 'aibot', title: 'An AI assistant in every chat', fr: 'ask an AI assistant inside any chat', icon: 'spark', by: 'marketing', days: 9, kind: 'trap', boost: 0.01, says: 'Put AI in every chat!', build: null, implies: { shape: 'A model call per question.', data: 'Prompts and answers.', store: 'Slow and costly per message. Not delivery.', components: [], concepts: [] } },
    { id: 'status', title: 'Status updates', fr: 'post status updates that vanish after a day', icon: 'store', by: 'marketing', days: 8, kind: 'trap', boost: 0.01, says: 'Statuses keep people coming back!', build: null, implies: { shape: 'A feed product beside chat.', data: 'Statuses, views, expiry.', store: 'Another product. Out of scope.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'groupsq', who: 'customer', phase: 'scope', q: 'Do people need group chats at launch?', world: 'groups' },
    { id: 'photosq', who: 'marketing', phase: 'scope', q: 'Do people need to send photos at launch?', world: 'photos' },
    { id: 'emoji', who: 'marketing', phase: 'scope', q: 'Which emoji should be the default reaction?', world: 'emoji' },
    { id: 'nye', who: 'ops', phase: 'invest', q: 'How big is the midnight burst on New Year\'s Eve?', world: 'spike' },
    { id: 'order', who: 'customer', phase: 'invest', q: 'Must every member of a group see messages in exactly the same order?', world: 'order' },
    { id: 'keep', who: 'ops', phase: 'invest', q: 'How long do we keep messages for phones that are off?', world: 'keep' },
    { id: 'tick', who: 'marketing', phase: 'invest', q: 'Should "delivered" show one tick or two?', world: 'tick' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many daily active users should we plan for, and how many messages each?', world: 'dau' },
    { id: 'rw', who: 'ops', phase: 'invest', q: 'How many people does a typical message go to?', world: 'rw' }
  ],
  world: {
    groups: { label: 'Group chats', options: [
      { id: 'later', weight: 2, a: 'One-to-one first. Groups next quarter.', effect: {}, gain: 'Groups are optional at launch.' },
      { id: 'now', weight: 3, a: 'Yes. Family groups are why people switch apps.', effect: { needed: ['groups'] }, gain: 'Group chats are a must at launch: ship them.',
        features: { groups: { kind: 'core', boost: 0.12, missing: 0.25, missingWhy: 'No group chats: families stayed on their old app' } } }
    ] },
    photos: { label: 'Photos', options: [
      { id: 'later', weight: 3, a: 'Text first. Photos next.', effect: {}, gain: 'Photos are optional at launch.' },
      { id: 'now', weight: 2, a: 'Yes, people send photos all day.', effect: {}, gain: 'Photos are wanted, not required.' }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 130000 }, note: 'The seed round came in short' },
      { id: 'rush', weight: 1, level: { days: 21 }, note: 'We want to launch before the holidays' }
    ] },
    spike: { label: 'Midnight burst', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'At midnight, about 10 times our busiest normal minute.', effect: { reveal: 'nye', hints: ['send|scale'] }, gain: 'New Year\'s Eve brings about 10x.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'A quieter New Year this season', a: 'Our launch markets are small. Maybe 3 times normal.', effect: { reveal: 'nye', hints: ['send|scale'] }, gain: 'The burst is about 3x.',
        nfr: { 'send|scale': { want: [1, 2], why: 'The burst is about 3x this season; 3x is enough.' } } }
    ] },
    order: { label: 'Ordering', options: [
      { id: 'close', weight: 1, a: 'Close enough is fine: order by when the server got them.', effect: { hints: ['receive|consist'] }, gain: 'Order by server time; no global ordering needed.' },
      { id: 'mostly', weight: 1, a: 'Two messages a split second apart can swap. Nobody minds.', effect: { hints: ['receive|consist'] }, gain: 'Order by server time; no global ordering needed.' }
    ] },
    keep: { label: 'Offline delivery', options: [
      { id: 'month', weight: 3, a: '30 days. After that, a phone that comes back gets nothing older.', effect: { hints: ['offline|durab'] }, gain: 'Undelivered messages wait up to 30 days, then expire.' },
      { id: 'week', weight: 2, a: 'Two weeks is plenty for us.', effect: { hints: ['offline|durab'] }, gain: 'Undelivered messages wait up to two weeks, then expire.' }
    ] },
    tick: { label: 'Ticks', options: [
      { id: 'two', a: 'Two, everyone knows two ticks. Does it change the servers?', effect: {} },
      { id: 'one', a: 'One, it is cleaner. Can we talk about delivery now?', effect: {} }
    ] },
    emoji: { label: 'Emoji', options: [
      { id: 'heart', a: 'A heart, obviously. Does it change the servers?', effect: {} },
      { id: 'thumb', a: 'Thumbs up. Can we talk about delivery now?', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 200e6, per: 50, a: 'About 200 million daily active users, sending around 50 messages a day each.', effect: { hints: ['send|scale'] }, gain: '200M DAU, about 10B messages a day.' },
      { id: 'mid', weight: 2, n: 20e6, per: 40, a: 'About 20 million daily active users, sending around 40 messages a day each.', effect: { hints: ['send|scale'] }, gain: '20M DAU, about 800M messages a day.' }
    ] },
    rw: { label: 'Recipients', options: [
      { id: 'two', weight: 3, ratio: 1.5, a: 'Mostly one person; groups bring the average to about one and a half.', effect: { hints: ['receive|latency'] }, gain: 'About 1.5 recipients per message.' },
      { id: 'groups', weight: 2, ratio: 3, a: 'About three: groups are popular.', effect: { hints: ['receive|latency'] }, gain: 'About 3 recipients per message.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives). */
  estimates: [
    { id: 'conns', ask: 'Open connections at the busiest hour', unit: 'connections', uses: ['dau'],
      given: W => [`${SDT.num(W.dau.n)} daily active users`, 'About a third are online at the busiest hour, each with one connection'],
      value: W => W.dau.n / 3,
      slips: (W, t) => [W.dau.n / 86400, t * 1000, W.dau.n * 3],
      how: ['Not per second: connections stay open.', '200 million divided by 3 is about 67 million.', 'One server holds on the order of 100,000 connections.'],
      decision: { q: n => `About ${SDT.num(n)} connections are open at once. One server holds around 100,000. How do you hold them?`,
        options: [{ id: 'managed', text: 'A managed WebSocket service (Web PubSub) that scales out, with pub/sub between chat servers' }, { id: 'one', text: 'A couple of chat servers holding every connection' }],
        right: n => n > 200000 ? 'managed' : 'one',
        why: { managed: 'Hundreds of servers\' worth of connections: a service built to hold them, and pub/sub so any server can reach any user.', one: 'A couple of servers hold a couple of hundred thousand connections, not tens of millions.' } } },
    { id: 'msgrate', ask: 'Messages per second at midnight', unit: 'messages/s', uses: ['dau', 'spike'],
      given: W => [`${SDT.num(W.dau.n * W.dau.per)} messages a day`, `Midnight reaches about ${W.L.dropX}x normal`],
      value: W => W.dau.n * W.dau.per / 86400 * W.L.dropX,
      how: ['A day is about 100,000 seconds.', '10 billion a day is about 100,000 a second.', 'Times the peak.'],
      decision: { q: n => `At about ${SDT.num(n)} messages a second, where do messages live? One database partition takes a few thousand writes a second.`,
        options: [{ id: 'partition', text: 'A store partitioned by chat id, so writes spread across many partitions' }, { id: 'one', text: 'One relational database' }],
        right: n => n > 5000 ? 'partition' : 'one',
        why: { partition: 'Partitioned by chat, each chat\'s messages stay together and the load spreads.', one: 'One database cannot take this many writes a second.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'Push over open connections instead of polling.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at midnight.', deliver: 'A partitioned store and chat servers that scale out.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works.', deliver: 'A gateway, a store that fails over, monitoring.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every member sees exactly the same order at every instant.', deliver: 'Strong: one sequencer per chat. Eventual: order by server time.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether a sent message can ever be lost.', deliver: 'Saved to a replicated store before anyone is told.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'Sign-in and rate limits at API Management.' }
  ],
  risks: [
    { id: 'now', icon: 'clock', who: 'investor0', ask: 'A friend sends a message. How soon do I see it?', text: 'Messages should feel instant.', cells: ['receive|latency'] },
    { id: 'nye', icon: 'bolt', who: 'investor1', ask: 'Midnight on New Year\'s Eve. What can sending take?', text: 'Everyone sends at midnight.', asked: 'nye', unknown: 'How big? Nobody has said yet.', cells: ['send|scale'] },
    { id: 'lost', icon: 'db', who: 'ceo', ask: 'A message that vanishes is a friendship that ends. Durable?', text: 'Messages must not vanish.', asked: 'keep', cells: ['offline|durab'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If chat is down, nobody can talk. Uptime?', text: 'Down means silence.', cells: ['send|avail'] },
    { id: 'order', icon: 'check', who: 'investor0', ask: 'Must every member see exactly the same order, always?', text: 'Group members see messages in some order.', asked: 'order', cells: ['receive|consist'] },
    { id: 'spam', icon: 'lock', who: 'ceo', ask: 'Spammers will message everyone. Who may send?', text: 'Spammers love chat apps.', cells: ['send|security'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'receive|latency', want: [2], why: 'Online people should see a message in under half a second; pushed over an open connection, under 200 ms.' },
    { cell: 'send|scale', want: [2], why: 'Midnight brings about 10x.' },
    { cell: 'offline|durab', want: [1], why: 'A message is saved before anyone is told, and waits in the inbox until it is delivered.' },
    { cell: 'send|avail', want: [2], why: 'If people cannot send, they switch apps.' },
    { cell: 'send|security', want: [1], why: 'Only signed-in people send, with a rate limit for spammers.' },
    { cell: 'receive|consist', bad: [2], why: 'Hello Interview does not enforce strict ordering: messages are stamped with the server\'s time and sorted by it. A global sequencer would slow every send.' }
  ],

  entities: [
    { id: 'user', name: 'User', hint: 'Who chats', fields: ['name', 'phone', 'lastSeen'], why: 'The person sending and receiving.' },
    { id: 'chat', name: 'Chat', hint: 'A conversation between 2 to 100 people', fields: ['name', 'createdAt'], why: 'A conversation: one-to-one or a group.' },
    { id: 'participant', name: 'ChatParticipant', line: true, hint: 'One user in one chat', fields: ['joinedAt', 'role'], why: 'A line between a User and a Chat: who is in which chat. Keyed by chat, with an index by user for "my chats".' },
    { id: 'message', name: 'Message', hint: 'What someone sent', fields: ['text', 'sentAt', 'attachmentUrl', 'clientMessageId'], why: 'The content: which chat, who sent it, when the server got it.' },
    { id: 'inbox', name: 'Inbox', hint: 'Messages waiting for one recipient', fields: ['messageId', 'createdAt', 'expiresAt'], why: 'An entry per recipient for each message not yet delivered; deleted on ack, expired after 30 days.' },
    { id: 'client', name: 'Client', hint: 'One of a user\'s devices', fields: ['deviceType', 'lastSeen'], why: 'A device with its own connection and its own copy of the inbox.' },
    { id: 'connection', name: 'Connection', decoy: true, hint: 'An open socket', why: 'Connections live in Web PubSub and the chat servers, not in a table.' },
    { id: 'group', name: 'Group', decoy: true, hint: 'A chat with many people', why: 'A group is a Chat with more participants.' },
    { id: 'photo', name: 'Photo', decoy: true, hint: 'A picture someone sent', why: 'The bytes live in Blob Storage; the message keeps its address.' },
    { id: 'presence', name: 'Presence', decoy: true, hint: 'Online right now?', why: 'Online status is live state, not something to store row by row.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'Each user sends a message to a chat, and everyone in the chat gets it at once. If a phone is off, the message waits in their inbox until it comes back.' },
    { who: 'customer', src: 'cards', fid: 'groups', text: 'The family group has twelve people. Each one is a participant.' },
    { who: 'marketing', src: 'cards', fid: 'media', text: 'Let me send a photo with my message.' },
    { who: 'customer', src: 'cards', fid: 'devices', text: 'I use a phone and a laptop: two clients, one account.' },
    { who: 'eng1', src: 'tech', text: 'Every phone keeps a connection open, so we can push instead of polling.' },
    { who: 'marketing', src: 'idea', text: 'Could each group show who is online? Presence is fun.' }
  ],
  nouns: [
    { word: 'user', ent: 'user', src: 'brief' }, { word: 'message', ent: 'message', src: 'brief' }, { word: 'chat', ent: 'chat', src: 'brief' }, { word: 'inbox', ent: 'inbox', src: 'brief' },
    { word: 'group', ent: 'group', src: 'cards' }, { word: 'participant', ent: 'participant', src: 'cards' }, { word: 'photo', ent: 'photo', src: 'cards' }, { word: 'clients', ent: 'client', src: 'cards' },
    { word: 'connection', ent: 'connection', src: 'tech' }, { word: 'presence', ent: 'presence', src: 'idea' }
  ],
  tables: { user: 'users', chat: 'chats', participant: 'chat_participants', message: 'messages', inbox: 'inbox', client: 'clients' },
  lines: [
    { pair: ['user', 'chat'], ent: 'participant', lives: 'when they joined, and whether they are an admin' }
  ],
  fieldTraps: {
    memberIds: { why: 'A list of member ids inside the chat row must be rewritten whole on every join, and cannot answer "my chats" without scanning every chat.', penalty: { rep: 0.03, label: '"My chats" got slower as chats grew' } }
  },
  calls: {
    message: [
      { id: 'idem', tool: 'idem', q: 'Can a phone resend a message it is not sure went through?', yes: { f: 'clientMessageId' }, ifYes: 'Adds client_message_id with a unique index: a resend finds the first copy, so nobody sees it twice.', ifNo: 'Every resend becomes another message.' }
    ],
    inbox: [
      { id: 'expire', tool: 'ttl', q: 'Do undelivered messages expire after a while?', yes: { f: 'expiresAt' }, ifYes: 'Adds expires_at: entries older than 30 days delete themselves (a TTL on the store).', ifNo: 'Undelivered messages pile up forever.' }
    ],
    chat: [
      { id: 'members', tool: 'json', q: 'Keep the member list inside the chat row?', yes: { f: 'memberIds' }, trap: true, ifYes: 'Adds member_ids to chats: one read gets everyone in it.', ifNo: 'Members are ChatParticipant rows.' }
    ]
  },
  modelRef: {
    user: { fields: ['name', 'phone'] },
    chat: { fields: ['name', 'createdAt'] },
    participant: { fields: ['joinedAt'], links: ['user', 'chat'] },
    message: { fields: ['text', 'sentAt', 'clientMessageId', 'attachmentUrl'], links: ['chat', 'user'] },
    inbox: { fields: ['messageId', 'createdAt', 'expiresAt'], links: ['user'] },
    client: { fields: ['deviceType', 'lastSeen'], links: ['user'] }
  },
  stories: [
    { id: 'hi', who: 'customer', title: 'Ana texts Kai: "Dinner at 8?"', fids: ['send', 'receive'], win: 'Kai: Got it instantly. 8 it is.', lose: 'Kai: Got what? From whom?', payoff: 'Every message reached its chat.',
      needs: [{ e: 'message', f: 'text' }, { e: 'message', link: 'chat' }, { e: 'message', link: 'user' }, { e: 'message', f: 'sentAt' }], fix: 'A Message belongs to a Chat and to the User who sent it, stamped with the server\'s time.', breaks: 'send' },
    { id: 'plane', who: 'customer', title: 'Kai lands after a ten-hour flight.', fids: ['offline'], win: 'Kai: 37 messages, all waiting.', lose: 'Kai: Nothing. Did nobody write?', payoff: 'Every message waited for its phone.',
      needs: [{ e: 'inbox', link: 'user' }, { e: 'inbox', f: 'messageId' }], fix: 'An Inbox entry per recipient for each undelivered message, deleted on ack.', breaks: 'offline' },
    { id: 'resend', who: 'customer', title: 'Ana\'s phone loses signal mid-send and tries again.', fids: ['send'], win: 'Ana: One message. Not two.', lose: 'Kai: Why did Ana send "Dinner at 8?" three times?', payoff: 'Resends never became duplicates.',
      needs: [{ e: 'message', f: 'clientMessageId' }], fix: 'A client message id with a unique index: a resend finds the first copy.',
      fail: { rep: 0.04, cost: 3000, label: 'Messages showed up two and three times' } },
    { id: 'family', who: 'customer', title: 'Mom posts in the family group of twelve.', fids: ['groups'], win: 'Ana: All twelve of us got it.', lose: 'Ana: Only Mom saw it.', payoff: 'Every group message reached every member.',
      needs: [{ e: 'chat', f: 'name' }, { e: 'participant', link: 'chat' }, { e: 'participant', link: 'user' }, { no: ['chat', 'memberIds'] }], fix: 'A ChatParticipant row per member, between the User and the Chat.', breaks: 'groups' },
    { id: 'food', who: 'marketing', title: 'Ana sends a photo of her dinner.', fids: ['media'], win: 'Max: The photo loaded in a blink for everyone.', lose: 'Max: The message has no idea where its photo went.', payoff: 'Every photo found its message.',
      needs: [{ e: 'message', f: 'text' }, { e: 'message', f: 'attachmentUrl' }], fix: 'An attachment address on the Message; the bytes in Blob Storage.', breaks: 'media' },
    { id: 'laptop', who: 'customer', title: 'Kai reads on his phone, then opens his laptop.', fids: ['devices'], win: 'Kai: Everything is on both.', lose: 'Kai: The laptop shows nothing new.', payoff: 'Every device caught up.',
      needs: [{ e: 'client', f: 'deviceType' }, { e: 'client', link: 'user' }], fix: 'A Client per device, each with its own inbox position.', breaks: 'devices' },
    { id: 'old', who: 'ops', title: 'A phone comes back after six months in a drawer.', fids: ['offline'], win: 'Rio: It got the last 30 days. The rest had expired.', lose: 'Rio: Six months of undelivered messages, still in the database.', payoff: 'Undelivered messages never piled up forever.',
      needs: [{ e: 'inbox', f: 'expiresAt' }], fix: 'An expiry on Inbox entries: the store deletes them after 30 days.',
      fail: { rep: 0.02, cost: 4000, label: 'The inbox table grew without end' } }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    send: ['user', 'chat', 'message'], receive: ['chat', 'message'], offline: ['user', 'message', 'inbox'],
    groups: ['user', 'chat', 'participant'], media: ['message'], devices: ['user', 'client']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'ChatService', names: { user: 'User', chat: 'Chat', message: 'Message', inbox: 'Inbox', client: 'Client' } }
    },
    epUpkeep: 0.05,
    resources: { user: 'users', chat: 'chats', participant: 'participants', message: 'messages', inbox: 'inbox', client: 'clients' },
    parents: { me: '/me', chat: '/chats/{id}', user: '/users/{userId}' },
    traps: {
      userId: { penalty: { rep: 0.05, label: 'People sent messages as other people' }, why: 'Who is sending comes from the sign-in token, never the request.' },
      sentAt: { penalty: { rep: 0.02, label: 'Phones with wrong clocks scrambled the order of chats' }, why: 'The server stamps the time it received the message; phone clocks are often wrong.' }
    },
    ops: [
      { id: 'sendMessage', peak: 1, touch: { w: ['message', 'inbox'] }, fid: 'send', need: 'People send a message', read: false, own: true, match: [{ res: 'message', byId: false, parent: 'chat' }], body: ['text'], call: 'sendMessage (POST /chats/{id}/messages)' },
      { id: 'newMessage', peak: 1, touch: { r: ['message'] }, fid: 'receive', need: 'People get new messages as they arrive', read: true, own: true, list: true, match: [{ res: 'message', byId: false, parent: 'chat' }], call: 'newMessage, pushed over the WebSocket (GET /chats/{id}/messages to catch up)' },
      { id: 'catchUp', peak: 0.3, touch: { r: ['inbox'] }, fid: 'offline', need: 'A phone back online collects what it missed', read: true, own: true, list: true, match: [{ res: 'inbox', byId: false, parent: 'me' }], call: 'GET /me/inbox, then ack each message' },
      { id: 'createGroup', peak: 0.01, touch: { w: ['chat'] }, fid: 'groups', need: 'People start a group', read: false, own: true, match: [{ res: 'chat', byId: false }], body: ['name'], call: 'createChat (POST /chats)' },
      { id: 'attach', peak: 0.1, bytes: true, touch: { w: ['message'] }, fid: 'media', need: 'People send a photo', read: false, own: true, match: [{ res: 'message', byId: false, parent: 'chat' }], body: ['text', 'attachmentUrl'], call: 'createAttachment → signed upload link' },
      { id: 'addDevice', peak: 0.01, touch: { w: ['client'] }, fid: 'devices', need: 'People add a laptop', read: false, own: true, match: [{ res: 'client', byId: false, parent: 'me' }], body: ['deviceType'], call: 'POST /me/clients' }
    ],
    reference: [
      { fid: 'send', verb: 'POST', parent: 'chat', res: 'message', auth: true, idem: true, rate: true, body: ['text', 'attachmentUrl'], codes: [201, 400, 401, 403, 429] },
      { fid: 'receive', verb: 'GET', parent: 'chat', res: 'message', auth: true, page: 'cursor', codes: [200, 401, 403] },
      { fid: 'offline', verb: 'GET', parent: 'me', res: 'inbox', auth: true, page: 'cursor', codes: [200, 401] },
      { fid: 'groups', verb: 'POST', res: 'chat', auth: true, body: ['name'], codes: [201, 400, 401] },
      { fid: 'devices', verb: 'POST', parent: 'me', res: 'client', auth: true, body: ['deviceType'], codes: [201, 400, 401] }
    ],
    bad: [
      { fid: 'send', verb: 'POST', parent: 'chat', res: 'message', body: ['text', 'attachmentUrl', 'userId', 'sentAt'], codes: [200] },
      { fid: 'receive', verb: 'GET', parent: 'chat', res: 'message', codes: [200] },
      { fid: 'offline', verb: 'GET', parent: 'user', res: 'inbox', codes: [200] },
      { fid: 'groups', verb: 'POST', res: 'chat', body: ['name'], codes: [200] },
      { fid: 'devices', verb: 'POST', parent: 'me', res: 'client', body: ['deviceType'], codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ana', goal: 'plans dinner with Kai', steps: ['send', 'receive'], win: 'Instant, both ways.', lose: 'He never got it.', meh: 'He got it after a minute.' },
    { who: 'customer', name: 'Kai', goal: 'catches up after a flight', steps: ['offline'], win: 'Everything waiting, in order.', lose: 'Nothing arrived.', meh: 'Most of it arrived.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 1 }],
  shop: ['edge', 'gateway', 'svc-chat', 'sql', 'nosql', 'cache', 'push', 'queue', 'worker', 'blob', 'monitor'],
  layoutAdds: { media: { items: [['bl', 'blob', 2, 4]], roads: [['cs', 'bl'], ['internet', 'bl']] } },
  designRisks: [],
  quickSpike: { x: 3, hits: ['send'], title: 'A busy evening: 3x normal messages' },
  incidents: [
    SDT.events.spike({ id: 'nye', tests: 'scale', hits: ['send', 'receive'], affects: ['svc-chat', 'nosql', 'push'], rep: 0.12, hotfix: { label: 'A partitioned store and chat servers scaled out', cost: 10000, lag: 3, kind: 'infra', early: 'Cosmos DB and scaling the chat service in the deep dives' }, title: 'Midnight on New Year\'s Eve', icon: 'bolt', atRisk: 30, paths: [{ fid: 'send', label: 'sending', hint: '(a partitioned store and more chat servers carry it)' }], partial: 'scaleOk', fix: 'Messages spread across partitions; more chat servers share the sends.' }),
    { id: 'polling', tests: 'latency', hits: ['receive'], affects: ['push', 'svc-chat'], rep: 0.2, hotfix: { label: 'Open connections through Web PubSub, pushed instead of polled', cost: 10000, lag: 3, kind: 'infra', early: 'Web PubSub in the high-level design' }, title: 'Twenty million phones ask "anything new?" every second', icon: 'refresh', atRisk: 40,
      test: ctx => {
        const m = ctx.ev.metrics.receive;
        if (!m || !m.working) return { ok: true, why: '', fix: '' };
        return { ok: !!m.push, partial: false, why: 'nothing holds a connection open to each phone, so every phone polls, the servers drown in "anything new?", and messages arrive seconds late', fix: 'Each phone keeps one WebSocket open; the chat service publishes new messages to it.' };
      } },
    SDT.events.stories({ id: 'dupes', kind: 'works', hits: ['send'], affects: ['svc-chat', 'nosql'], rep: 0.06, hotfix: { label: 'A client message id with a unique index', cost: 5000, lag: 2, kind: 'data', early: 'The Idempotency key tool on the Message' }, title: 'Phones in tunnels resend everything', icon: 'refresh', atRisk: 10, stories: [{ story: 'resend', why: 'a resend from a flaky connection became a second message' }], partial: false, fix: 'The resend finds the first copy by its client id.' }),
    SDT.events.stories({ id: 'plane', kind: 'works', tests: 'durab', hits: ['offline'], affects: ['svc-chat', 'nosql'], rep: 0.1, hotfix: { label: 'An inbox per recipient, deleted on ack and expired after 30 days', cost: 8000, lag: 3, kind: 'data', early: 'An Inbox entity on the blueprint' }, title: 'A full flight lands, phones back on', icon: 'clock', atRisk: 15, stories: [{ story: 'plane', why: 'nothing kept the messages sent while phones were off' }, { story: 'old', why: 'undelivered messages never expired, and the inbox grew without end' }], fix: 'Each phone collects its inbox and acks it; old entries expire.' }),
    SDT.events.abuse({ id: 'spam', tests: 'security', hits: ['send'], affects: ['gateway', 'svc-chat'], rep: 0.1, hotfix: { label: 'Sign-in and a rate limit on sending at the gateway', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway and the rate-limit switch on sending' }, title: 'Spammers message thousands of strangers', icon: 'bug', atRisk: 16, op: 'sendMessage', whys: { open: 'the chat service is open to the internet with no gateway', noLimit: 'nothing limits how fast an account can send', other: 'no gateway to enforce the limit' }, fix: 'The gateway caps sending per account.' }),
    SDT.events.availability({ id: 'dbfail', tests: 'avail', hits: ['send'], affects: ['nosql', 'svc-chat'], rep: 0.06, hotfix: { label: 'A gateway and monitoring', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway and Azure Monitor in Build' }, title: 'A database partition fails over', icon: 'db', atRisk: 12, fid: 'send', ok: 99.9, partialAt: 99.7, why: 'sends wait on the partition while it fails over, and nobody notices for ten minutes', fix: 'Monitoring catches it at once; phones retry with their client ids.' })
  ],
  layouts: {
    full: { items: [['g', 'gateway', 2, 1, null, { inst: 2 }], ['cs', 'svc-chat', 3, 1, null, { inst: 2 }], ['db', 'nosql', 4, 1, null, { size: 2 }], ['ps', 'push', 3, 0], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'cs'], ['cs', 'db'], ['cs', 'ps'], ['internet', 'ps']] },
    polling: { items: [['g', 'gateway', 2, 1, null, { inst: 2 }], ['cs', 'svc-chat', 3, 1, null, { inst: 2 }], ['db', 'nosql', 4, 1, null, { size: 2 }], ['m', 'monitor', 1, 3]],
      roads: [['internet', 'g'], ['g', 'cs'], ['cs', 'db']] },
    exposed: { items: [['cs', 'svc-chat', 3, 1], ['db', 'sql', 4, 1], ['ps', 'push', 3, 0]], roads: [['internet', 'cs'], ['cs', 'db'], ['cs', 'ps'], ['internet', 'ps']] }
  },
  idealCells: { 'receive|latency': 2, 'send|scale': 2, 'offline|durab': 1, 'send|avail': 2, 'send|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['send', 'receive', 'offline', 'groups'], asked: ['nye', 'groupsq'], layout: 'full', expect: { stars: [3, 3], working: ['send', 'receive', 'offline', 'groups'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['send', 'receive', 'offline', 'groups'], asked: ['nye', 'groupsq'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (no monitoring, no deep dives)', team: 4, scope: ['send', 'receive', 'offline', 'groups'], asked: ['nye'], layout: 'full', build: { items: [['g', 'gateway', 2, 1], ['cs', 'svc-chat', 3, 1], ['db', 'nosql', 4, 1], ['ps', 'push', 3, 0]], roads: [['internet', 'g'], ['g', 'cs'], ['cs', 'db'], ['cs', 'ps'], ['internet', 'ps']] }, expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, duplicates, every API shortcut, exposed service)', asked: [], scope: ['send', 'receive', 'offline', 'groups', 'calls'], layout: 'exposed', api: 'bad', model: { message: { drop: ['clientMessageId'] }, chat: { add: ['memberIds'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only', team: 4, scope: ['send', 'receive', 'offline'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'No client message ids, no inbox expiry', team: 4, scope: ['send', 'receive', 'offline', 'groups'], layout: 'full', model: { message: { drop: ['clientMessageId'] }, inbox: { drop: ['expiresAt'] } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['send', 'receive', 'offline', 'groups'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'polling', name: 'No open connections: phones poll', team: 4, scope: ['send', 'receive', 'offline', 'groups'], layout: 'polling', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Service open to the internet', team: 4, scope: ['send', 'receive', 'offline'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'media', name: 'Reference plus photos', team: 4, scope: ['send', 'receive', 'offline', 'groups', 'media'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'trap', name: 'Plus voice and video calls', team: 4, scope: ['send', 'receive', 'offline', 'groups', 'calls'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['send', 'receive', 'offline', 'groups'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: group chats of up to 100, send and receive messages, offline delivery for up to 30 days, media attachments. Out of scope: calls, statuses, bots.',
    invest: 'Messages to online users in under 500 ms; guaranteed delivery; billions of users; messages kept on the servers only as long as needed; resilient to failures. Strict ordering is not required: order by the server\'s receive time.',
    model: 'Core entities: User, Chat (2 to 100 people), Message and Client (a user\'s devices), with ChatParticipant between users and chats and an Inbox entry per recipient for undelivered messages.',
    api: 'Over the WebSocket: createChat, sendMessage, createAttachment and modifyChatParticipants from the client; chatUpdate and newMessage from the server. The client acks each message so the server knows it was delivered.',
    build: 'A chat service behind a load balancer holds the connections (on Azure, Web PubSub holds them for you), stores chats, participants and messages, and writes an inbox entry per recipient, deleted on ack, with a 30-day TTL. Attachments go straight to blob storage with signed URLs. Deep dives: billions of connections (pub/sub between chat servers, partitioned by user, or by chat for big groups), multiple devices, heartbeats to detect dead connections, catching missed messages, and ordering by server time.',
    launch: 'Deep dives here: connections at scale, pub/sub between servers, offline delivery, and duplicates.'
  },
  briefs: {
    model: { who: 'eng1', text: 'Who is in which chat, and which messages still need delivering?' },
    build: { who: 'eng3', text: 'Phones keep a connection open. Save the message, then push it. Place, then road it up.' }
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'Messages first. Calls later.'],
    invest: ['Where does it hurt most if it breaks?'],
    model: ['What does a chat need to remember?'],
    api: ['Apps only see the API. Make sending safe to retry.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
