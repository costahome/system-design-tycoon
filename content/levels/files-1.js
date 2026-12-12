/* Level 2: file sharing (Hello Interview's "Design Dropbox"). New ideas, one step
   up from Snip: the control plane and the data plane (the service signs, the bytes
   go straight between the app and Blob Storage), big files uploaded in parts that
   can resume, CDN downloads, a share table (a many-to-many line item), and sync
   pushed to devices. The rolled file size decides whether chunking is needed. */
SDT.define('level', 'files-1', {
  name: 'Stash', domain: 'stash.app',
  subtitle: 'file sharing',
  problem: { name: 'Design a file-sharing service like Dropbox', text: 'Upload from any device, download anywhere, share with people, keep devices in sync. Big files, signed links, chunked uploads.', hi: 'https://www.hellointerview.com/learn/system-design/problem-breakdowns/dropbox', level: 'Medium' },
  order: 2,
  briefing: [
    { text: '{designer}! Good to have you. Snip went well, so here is our next bet.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'People drop a file in, from any device.', mood: 'happy', fx: 'cards' },
    { text: 'They open it anywhere, and share it with anyone.', mood: 'idle', fx: 'store' },
    { text: 'Some of these files are huge. Videos. Whole projects.', mood: 'sweat', fx: 'spike', emph: ['huge'] },
    { text: 'We launch in {days} days.', mood: 'sweat', fx: 'clock', emph: ['{days} days'] },
    { text: 'You have {cash} and {team} engineers. Never lose a file.', mood: 'idle', fx: 'money', emph: ['{cash}', 'Never lose a file'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'box', text: 'Files are stored once and read many times' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'People pay for storage, so every upload that works is revenue' }
  ],
  seed: 'We are launching a file-sharing service. People upload files from any device, download them anywhere, and share them with other people. We launch in {days} days; some files are very large.',
  cash: 140000,
  team: {
    start: 3, max: 8, salary: 400, hireFee: 3000, rampDays: 0.6, onCall: 1, perFeature: 0.3,
    mgrSalary: 600, mgrMax: 1, mgrRamp: 2, phaseDays: 4, lateRamp: 0.5,
    selfOrg: 5, span: 8, drag: 0.02, dragManaged: 0.01, overDrag: 0.06,
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 26,
  points: 9,
  pointCost: 2000,
  entityDays: 0.5,
  questionDays: 0.5,
  season: 180,
  dailyRevenue: 4200,     // storage plans: revenue flows only while uploads work
  latePenalty: 15000,
  creditLine: 60000,
  loanFee: 0.15,
  overPointCost: 2,
  stars: [270000, 400000, 495000],
  stakeholders: ['customer', 'marketing', 'ops'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'person', many: 'people', One: 'Person', Many: 'People', peak: 'a viral file', Peak: 'Viral file' },
  examples: { nouns: 'a user, a file, a share', relate: 'a user <i>has many</i> files, and a file is <i>shared with many</i> users.' },
  revenueFeature: 'upload',
  revenueWhy: 'Uploads do not work: nobody pays to store nothing',
  discovery: ['share'],
  speedFeature: 'download',

  features: [
    { id: 'upload', title: 'Upload a file', fr: 'upload a file from any device', icon: 'box', by: 'customer', days: 5, kind: 'core', read: false, lat: 220, says: 'Drag a file in from my laptop or my phone. That is the product.', build: { svc: 'svc-file', store: ['sql', 'nosql'], bytes: 'blob' }, implies: { shape: 'Writes of any size, from a few KB to many GB. Each upload is one metadata row and one blob.', data: 'The file\'s name, size, owner and status in a metadata store; the bytes in Blob Storage.', store: 'Metadata in a database; bytes in object storage. The service hands the app a signed link, and the app uploads straight to storage.', components: ['svc-file', 'blob', 'nosql'], concepts: ['idempotency'] } },
    { id: 'download', title: 'Download a file', fr: 'download a file on any device', icon: 'eye', by: 'customer', days: 3, kind: 'core', read: true, lat: 260, says: 'Open my file anywhere. Fast.', build: { svc: 'svc-file', store: ['sql', 'nosql'], bytes: 'blob' }, implies: { shape: 'Read-heavy: a file is written once and downloaded many times; a shared file can spike.', data: 'Look up the metadata, then fetch the bytes.', store: 'A signed, short-lived download link to storage; a CDN in front for popular files.', components: ['edge', 'blob', 'svc-file'], concepts: ['cdn'] } },
    { id: 'share', title: 'Share files', fr: 'share a file with other people and see files shared with them', icon: 'users', by: 'customer', days: 4, kind: 'core', read: false, lat: 180, says: 'Send my folder to my team, and see what they sent me.', build: { svc: 'svc-file', store: ['sql', 'nosql'] }, implies: { shape: 'Few writes, frequent "shared with me" reads.', data: 'Who can see which file: a row per person per file.', store: 'A share table keyed by user, so "shared with me" is one lookup instead of a scan of every file.', components: ['svc-file', 'nosql'], concepts: ['key-value'] } },
    { id: 'sync', title: 'Sync across devices', fr: 'have their files stay in sync across devices', icon: 'refresh', by: 'customer', days: 6, kind: 'nice', boost: 0.02, read: true, lat: 200, says: 'Change it on my laptop, see it on my phone.', build: { svc: 'svc-file', store: ['sql', 'nosql'], push: 'push' }, implies: { shape: 'Every device asks "what changed since I last looked?"; many devices, few changes.', data: 'When each file last changed, per owner.', store: 'A changes endpoint with a cursor, plus a push connection so devices hear about changes without polling hard.', components: ['svc-file', 'push'], concepts: ['websockets', 'cursor-pagination'] } },
    { id: 'folders', title: 'Shared team folders', fr: 'keep files in folders shared with a team', icon: 'grid', by: 'marketing', days: 3, kind: 'nice', boost: 0.03, read: false, lat: 180, says: 'Teams want one folder everybody sees.', build: { svc: 'svc-file', store: ['sql', 'nosql'] }, implies: { shape: 'A folder groups files; sharing a folder shares everything in it.', data: 'A folder, its files, and who it is shared with.', store: 'Folders as rows that files belong to; share the folder once.', components: ['svc-file'], concepts: [] } },
    { id: 'edit', title: 'Edit documents in the app', fr: 'edit documents right in the app', icon: 'chat', by: 'marketing', days: 14, kind: 'trap', boost: 0.01, says: 'Like Google Docs, but ours!', build: null, implies: { shape: 'Real-time collaborative editing: a different product.', data: 'Operations, cursors, conflict resolution.', store: 'A whole editor and a collaboration engine. Out of scope for file storage.', components: [], concepts: [] } },
    { id: 'preview', title: 'Preview without downloading', fr: 'preview any file without downloading it', icon: 'search', by: 'marketing', days: 8, kind: 'trap', boost: 0.01, says: 'Show a preview of every PDF, video and spreadsheet.', build: null, implies: { shape: 'Converters for every file type.', data: 'Rendered previews per type.', store: 'A rendering pipeline per format. Useful later; not core.', components: [], concepts: [] } },
    { id: 'versions', title: 'Version history', fr: 'restore any earlier version of a file', icon: 'clock', by: 'ops', days: 7, kind: 'trap', boost: 0.01, says: 'People will want last Tuesday\'s copy back.', build: null, implies: { shape: 'Every change kept forever.', data: 'A version row and a blob per change.', store: 'Doubles storage and the data model. A common follow-up, not launch scope.', components: [], concepts: [] } },
    { id: 'virus', title: 'Virus scanning', fr: 'have every file scanned for viruses', icon: 'bug', by: 'ops', days: 6, kind: 'trap', boost: 0.01, says: 'What if someone shares malware?', build: null, implies: { shape: 'A scan on every upload.', data: 'Scan results per file.', store: 'A scanning pipeline and a vendor. Important later; out of scope at launch.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'apps', who: 'customer', phase: 'scope', q: 'Will people use desktop and phone apps, or only the website?', world: 'apps' },
    { id: 'teams', who: 'marketing', phase: 'scope', q: 'Do teams need shared folders at launch?', world: 'teams' },
    { id: 'thumbs', who: 'marketing', phase: 'scope', q: 'Should thumbnails be round or square?', world: 'thumbs' },
    { id: 'size', who: 'customer', phase: 'invest', q: 'How big can one file get?', world: 'size' },
    { id: 'viral', who: 'marketing', phase: 'invest', q: 'How popular can one shared file get?', world: 'spike' },
    { id: 'stale', who: 'customer', phase: 'invest', q: 'If I change a file on my laptop, how soon must my phone see it?', world: 'fresh' },
    { id: 'bar', who: 'marketing', phase: 'invest', q: 'Should the upload progress bar be blue or green?', world: 'bar' },
    { id: 'dau', who: 'marketing', phase: 'invest', q: 'How many daily active users should we plan for, and how many uploads each?', world: 'dau' },
    { id: 'rw', who: 'customer', phase: 'invest', q: 'How often is a file opened compared with uploaded?', world: 'rw' }
  ],
  world: {
    apps: { label: 'Apps', options: [
      { id: 'apps', weight: 3, a: 'Both. A desktop app watches a folder, and the phone app shows the same files.', effect: { needed: ['sync'] }, gain: 'Sync is a must at launch: ship it.',
        features: { sync: { kind: 'core', boost: 0.1, missing: 0.2, missingWhy: 'No sync: files changed on one device never showed up on the others' } } },
      { id: 'web', weight: 2, a: 'Just the website for launch. The apps come next quarter.', effect: { notNeeded: ['sync'] }, gain: 'Sync can wait: no apps at launch.' }
    ] },
    teams: { label: 'Team folders', options: [
      { id: 'later', weight: 3, a: 'Not yet. People share files one at a time for now.', effect: { notNeeded: ['folders'] }, gain: 'Team folders can wait.' },
      { id: 'now', weight: 2, a: 'Yes. Our first customers are design teams, and they live in shared folders.', effect: { needed: ['folders'] }, gain: 'Team folders are a must at launch.',
        features: { folders: { kind: 'core', boost: 0.06, missing: 0.12, missingWhy: 'No team folders: the design teams went elsewhere' } } }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 120000 }, note: 'The seed round came in short' },
      { id: 'rush', weight: 1, level: { days: 22 }, note: 'A launch partner moved the date up' }
    ] },
    size: { label: 'File size', options: [
      { id: 'huge', weight: 3, a: 'Video teams send 20 GB projects. Say up to 50 GB.', effect: { hints: ['upload|durab'] }, gain: 'Files up to 50 GB: one request will not do. Upload in parts that can resume.' },
      { id: 'small', weight: 2, note: 'Small files this season', a: 'Documents and photos. Nothing over 100 MB for now.', effect: {}, gain: 'Files stay under 100 MB: one signed upload is enough, no parts needed.' }
    ] },
    spike: { label: 'Viral files', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'A creator shares a video link and it gets about 10 times normal downloads for a day.', effect: { reveal: 'viral', hints: ['download|scale'] }, gain: 'Popular files bring about 10x downloads.' },
      { id: 'small', weight: 2, level: { dropX: 3 }, note: 'Smaller spikes this season', a: 'Mostly teams sharing with each other. Maybe 3 times normal on a busy day.', effect: { reveal: 'viral', hints: ['download|scale'] }, gain: 'Spikes are only 3x: no need to pay for 10x.',
        nfr: { 'download|scale': { want: [1, 2], why: 'Spikes are about 3x this season; 3x is enough.' } } }
    ] },
    fresh: { label: 'Freshness', options: [
      { id: 'seconds', weight: 1, a: 'Within a few seconds is fine. It just has to get there.', effect: { hints: ['sync|consist'] }, gain: 'Sync can be eventually consistent.' },
      { id: 'minute', weight: 1, a: 'A minute is fine. Nobody edits the same file on two devices at once.', effect: { hints: ['sync|consist'] }, gain: 'Sync can be eventually consistent.' }
    ] },
    bar: { label: 'Progress bar', options: [
      { id: 'blue', a: 'Blue. Why, is green slower?', effect: {} },
      { id: 'green', a: 'Green, like money. Can we talk about uptime now?', effect: {} }
    ] },
    thumbs: { label: 'Thumbnails', options: [
      { id: 'round', a: 'Round. Or square. Does it change the database?', effect: {} },
      { id: 'square', a: 'Square this week. Can we talk about files?', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 10e6, per: 2, a: 'About 10 million daily active users, each uploading a couple of files a day.', effect: { hints: ['upload|durab', 'download|scale'] }, gain: 'About 10M DAU, 20M uploads a day.' },
      { id: 'mid', weight: 2, n: 1e6, per: 2, a: 'About a million daily active users at launch, a couple of uploads each.', effect: { hints: ['upload|durab', 'download|scale'] }, gain: 'About 1M DAU, 2M uploads a day.' }
    ] },
    rw: { label: 'Reads to writes', options: [
      { id: 'heavy', weight: 3, ratio: 5, a: 'A file is opened about five times for every upload, more when it is shared widely.', effect: { hints: ['download|latency'] }, gain: 'Reads outnumber uploads about 5 to 1: downloads are the path to make fast.' },
      { id: 'even', weight: 2, ratio: 2, a: 'About twice. Most files are backups that are rarely opened.', effect: { hints: ['download|latency'] }, gain: 'Reads about 2 to 1: mostly backups.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives): do the math only where it decides something. */
  estimates: [
    { id: 'bytes', ask: 'New bytes stored per day', unit: 'bytes/day', uses: ['dau', 'size'],
      given: W => [`${SDT.num(W.dau.n)} daily active users, ${W.dau.per} uploads each a day`, W.world.size === 'huge' ? 'An average file is about 50 MB (video teams send far bigger ones)' : 'An average file is about 2 MB'],
      value: W => W.dau.n * W.dau.per * (W.world.size === 'huge' ? 50e6 : 2e6),
      how: ['Users times uploads times average size.', 'Count the zeros: 10 million is 10^7, 50 MB is 5 x 10^7 bytes.', 'Then name the unit: 10^12 bytes is a TB, 10^15 a PB.'],
      decision: { q: n => `At about ${SDT.bytes(n)} a day, where do the file bytes go? A database server holds a few terabytes; object storage holds petabytes.`,
        options: [{ id: 'blob', text: 'Blob Storage for the bytes, a database for the metadata' }, { id: 'db', text: 'Keep the bytes in the database with the metadata' }],
        right: n => n > 5e10 ? 'blob' : 'blob',
        why: { blob: 'Object storage is built for this volume and serves bytes straight to the app through signed links.', db: 'At this volume the database fills within days, and every byte passes through it.' } } },
    { id: 'uploads', ask: 'Upload requests per second at the peak', unit: 'requests/s', uses: ['dau', 'spike'],
      given: W => [`${SDT.num(W.dau.n * W.dau.per)} uploads a day`, `Busy days reach about ${W.L.dropX}x normal`],
      value: W => W.dau.n * W.dau.per / 86400 * W.L.dropX,
      how: ['A day is about 100,000 seconds.', 'So 20 million a day is about 200 a second.', 'Times the peak.'],
      decision: { q: n => `At about ${SDT.num(n)} upload requests a second, how many File service instances do you plan? The service only signs a link per request (the bytes skip it), so one instance signs thousands a second.`,
        options: [{ id: 'few', text: 'Two or three instances behind the gateway' }, { id: 'fleet', text: 'A fleet of dozens of instances' }],
        right: n => n < 6000 ? 'few' : 'fleet',
        why: { few: 'A few instances sign this many links and survive one failing.', fleet: 'Dozens of instances to sign a few thousand small requests is over-provisioned: it pays for idle servers.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it starts answering for 99 out of 100 requests.', deliver: 'Signed links straight to storage, a CDN at the edge, fewer hops.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at a peak.', deliver: 'Bytes that skip the service, and a CDN for popular files.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works. 99.9% still allows about 43 minutes down a month.', deliver: 'A gateway, monitoring, a store that keeps serving.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every reader sees the latest write right away.', deliver: 'Strong: one store decides. Eventual: caches, replicas and pushes that arrive a moment later are fine.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether a file you accepted can ever be lost or corrupted.', deliver: 'Replicated storage, and checks that every part arrived whole.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'Sign-in on every call, short-lived signed links, a gateway in front.' }
  ],
  risks: [
    { id: 'lost', icon: 'db', who: 'investor0', ask: 'If we lose one customer\'s file, we are finished. What do you promise?', text: 'Never lose a file.', asked: 'size', cells: ['upload|durab'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If downloads go down, nobody can open anything. Uptime?', text: 'Down downloads lock everyone out.', cells: ['download|avail'] },
    { id: 'viral', icon: 'bolt', who: 'investor1', ask: 'A creator shares a video. What can downloads take?', text: 'Shared files spike.', asked: 'viral', unknown: 'How big? Nobody has said yet.', cells: ['download|scale'] },
    { id: 'speed', icon: 'clock', who: 'investor0', ask: 'How long until a download starts?', text: 'Downloads should start fast.', cells: ['download|latency'] },
    { id: 'privacy', icon: 'lock', who: 'ceo', ask: 'Private files leaking would end us. Who can open what?', text: 'Private files must stay private.', cells: ['share|security'] },
    { id: 'fresh', icon: 'refresh', who: 'investor0', ask: 'Must every device see a change the instant it happens?', text: 'Devices see changes.', asked: 'stale', cells: ['sync|consist'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'upload|durab', want: [1], why: 'Losing an accepted file is the one unforgivable failure.' },
    { cell: 'download|avail', want: [2, 3], why: 'Highly available, choosing availability over consistency: a download that is down locks people out of their own files.' },
    { cell: 'download|scale', want: [2], why: 'A shared video brings about 10x downloads.' },
    { cell: 'download|latency', want: [1, 2], why: 'Downloads should start quickly; the bytes then stream from storage or the CDN.' },
    { cell: 'share|security', want: [1, 2], why: 'Only the people a file is shared with may open it.' },
    { cell: 'sync|consist', bad: [2], why: 'Eventual consistency is fine for sync: a change can arrive a few seconds later. Strong consistency across devices costs a lot and buys little.' }
  ],

  entities: [
    { id: 'user', name: 'User', hint: 'Who owns files', fields: ['email', 'name', 'passwordHash'], why: 'The person who owns files and receives shares.' },
    { id: 'file', name: 'File', hint: 'A file\'s metadata: name, size, owner, status', fields: ['name', 'size', 'mimeType', 'blobKey', 'status', 'createdAt', 'updatedAt', 'parts', 'fingerprint', 'content'], why: 'One row per file: what it is called, who owns it, where its bytes live. The bytes themselves live in Blob Storage.' },
    { id: 'share', name: 'Share', line: true, hint: 'A file shared with one person', fields: ['recipientEmail', 'role', 'createdAt'], why: 'A line between a User and a File: who may open which file. Keyed by user, it answers "shared with me" in one lookup.' },
    { id: 'folder', name: 'Folder', optional: true, hint: 'A group of files', fields: ['name', 'createdAt'], why: 'Groups files so a team can share them at once. Needed only when team folders are in scope.' },
    { id: 'version', name: 'FileVersion', extra: true, hint: 'An older copy', fields: ['createdAt'], why: 'Version history is out of scope at launch. Extra work.' },
    { id: 'device', name: 'Device', extra: true, hint: 'A laptop or phone', fields: ['name', 'lastSeen'], why: 'Sync needs each device\'s cursor, but the device can keep that itself. No table needed at launch.' },
    { id: 'chunk', name: 'Chunk', decoy: true, hint: 'One part of a big upload', why: 'Parts are tracked on the File (a list of the parts that arrived), and the bytes live in storage. Use the Upload parts tool on the File.' },
    { id: 'bytes', name: 'FileBytes', decoy: true, hint: 'The file\'s content', why: 'The bytes live in Blob Storage, not in a table. The File row keeps where they are (blob_key).' },
    { id: 'link', name: 'SignedLink', decoy: true, hint: 'A link that expires', why: 'Signed links are made on the fly by the service and expire in minutes. Nothing to store.' },
    { id: 'disk', name: 'Disk', decoy: true, hint: 'Where bytes live', why: 'Storage is a building in the high-level design, not an entity.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'People upload a file from any device and download it anywhere. They share files with other people, and see the files shared with them.' },
    { who: 'customer', src: 'cards', fid: 'sync', text: 'My laptop and my phone should always show the same files.' },
    { who: 'marketing', src: 'cards', fid: 'folders', text: 'Teams want a folder everybody on the team can see.' },
    { who: 'eng1', src: 'tech', text: 'Big files go up in chunks. Each chunk lands in storage, and the bytes never sit in the database.' },
    { who: 'ops', src: 'tech', text: 'Downloads get a signed link that expires in a few minutes.' },
    { who: 'marketing', src: 'idea', text: 'What about a version history, and a list of every device?' }
  ],
  nouns: [
    { word: 'file', ent: 'file', src: 'brief' }, { word: 'people', ent: 'user', src: 'brief' }, { word: 'device', ent: 'device', src: 'brief' },
    { word: 'files shared with them', ent: 'share', src: 'brief' },
    { word: 'folder', ent: 'folder', src: 'cards' }, { word: 'laptop', ent: 'device', src: 'cards' },
    { word: 'chunks', ent: 'chunk', src: 'tech' }, { word: 'storage', ent: 'disk', src: 'tech' }, { word: 'bytes', ent: 'bytes', src: 'tech' }, { word: 'database', ent: 'disk', src: 'tech' }, { word: 'signed link', ent: 'link', src: 'tech' },
    { word: 'version history', ent: 'version', src: 'idea' }
  ],
  tables: { user: 'users', file: 'files', share: 'shares', folder: 'folders', version: 'file_versions', device: 'devices' },
  lines: [
    { pair: ['user', 'file'], ent: 'share', lives: 'who it was shared with, and whether they may edit' }
  ],
  fieldTraps: {
    content: { why: 'Whole files inside database rows make every row huge: backups crawl, queries slow, and a 2 GB row breaks the store. Keep bytes in Blob Storage and a pointer in the row.', penalty: { rep: 0.05, cost: 12000, label: 'File bytes in database rows: the store slowed to a crawl and big files failed' } }
  },
  calls: {
    file: [
      { id: 'status', tool: 'state', q: 'Does a file have a status (uploading, ready)?', yes: { f: 'status' }, ifYes: 'Adds status to files: a file is "uploading" until storage confirms every byte, then "ready". Downloads and shares only see ready files.', ifNo: 'A file exists as soon as its row does, even if its bytes never arrived.' },
      { id: 'parts', tool: 'parts', q: 'Track which parts of an upload have arrived?', yes: { f: 'parts' }, ifYes: 'Adds parts to files: the list of parts (5-10 MB each) storage has confirmed. A dropped upload resumes from the first missing part.', ifNo: 'An upload is one request: it succeeds whole or starts over.' },
      { id: 'hash', tool: 'hash', q: 'Keep a content fingerprint (SHA-256) for each file?', yes: { f: 'fingerprint' }, ifYes: 'Adds fingerprint to files: spot an upload that already exists, and check that what arrived matches what was sent. The file id stays a separate UUID.', ifNo: 'Files are known only by id; a damaged or duplicate upload looks like any other.' },
      { id: 'content', tool: 'bytes', q: 'Keep the file\'s bytes in the row itself?', yes: { f: 'content' }, trap: true, ifYes: 'Adds content to files: the whole file, inside the database.', ifNo: 'The row points at the bytes in storage (blob_key).' }
    ]
  },
  modelRef: {
    user: { fields: ['email', 'name'] },
    file: { fields: ['name', 'size', 'mimeType', 'blobKey', 'status', 'createdAt', 'updatedAt', 'parts', 'fingerprint'], links: ['user', 'folder'] },
    folder: { fields: ['name', 'createdAt'], links: ['user'] },
    share: { fields: ['recipientEmail', 'role', 'createdAt'], links: ['user', 'file'] }
  },
  stories: [
    { id: 'put', who: 'customer', title: 'Ava drops a 40 MB slide deck in from her laptop.', fids: ['upload'], win: 'Ava: Up in seconds, and it shows as ready.', lose: 'Ava: It says uploaded, but where is it?', payoff: 'Every upload landed, and knew where its bytes were.',
      needs: [{ e: 'file', f: 'size' }, { e: 'file', f: 'name' }, { e: 'file', f: 'blobKey' }, { e: 'file', link: 'user' }], fix: 'A File row with its name, its owner and the key of its bytes in storage.', breaks: 'upload' },
    { id: 'get', who: 'customer', title: 'Ava opens the deck on her phone at the airport.', fids: ['download'], win: 'Ava: Opened straight away.', lose: 'Ava: My phone cannot find the file.', payoff: 'Every file opened wherever its owner was.',
      needs: [{ e: 'file', f: 'blobKey' }, { e: 'file', f: 'status' }], fix: 'A File with the key of its bytes, and a status, so half-uploaded files are never handed out.', breaks: 'download' },
    { id: 'resume', who: 'customer', title: 'Kai uploads a 20 GB video. The hotel Wi-Fi drops at 80%.', fids: ['upload'], win: 'Kai: It picked up right where it stopped.', lose: 'Kai: Back to 0%. Again.', payoff: 'Big uploads survived bad networks.',
      needs: [{ e: 'file', f: 'parts' }, { e: 'file', f: 'status' }], fix: 'Track the parts that arrived on the File (Upload parts), so the app resumes from the first missing one.' },
    { id: 'verify', who: 'ops', title: 'One part of an upload arrives damaged.', fids: ['upload'], win: 'Ops: The checksum caught it; the app sent that part again.', lose: 'Ops: A customer opened a corrupted file. It looked fine to us.', payoff: 'No damaged file was ever marked ready.',
      needs: [{ e: 'file', f: 'fingerprint' }], fix: 'A content fingerprint on the File, checked against what storage received.' },
    { id: 'shareit', who: 'customer', title: 'Ava shares the deck with three colleagues.', fids: ['share'], win: 'Sam: It is in my "Shared with me". Opened it.', lose: 'Sam: She says she shared it. I see nothing.', payoff: 'Every share reached the right people.',
      needs: [{ e: 'share', f: 'recipientEmail' }, { e: 'share', link: 'user' }, { e: 'share', link: 'file' }], fix: 'A Share line between the User and the File: one row per person per file.', breaks: 'share' },
    { id: 'withme', who: 'customer', title: 'Sam opens "Shared with me" and has 2,000 shared files.', fids: ['share'], win: 'Sam: The list loads instantly.', lose: 'Sam: It spins forever.', payoff: '"Shared with me" stayed fast at any size.',
      needs: [{ e: 'share', link: 'user' }], fix: 'Shares belong to the person they were shared with, so "shared with me" is one lookup by user, not a scan of every file.', breaks: 'share' },
    { id: 'changes', who: 'customer', title: 'Ava renames a file on her laptop; her phone is open.', fids: ['sync'], win: 'Ava: The phone shows the new name a moment later.', lose: 'Ava: My phone still shows the old one.', payoff: 'Devices stayed in step.',
      needs: [{ e: 'file', f: 'updatedAt' }, { e: 'file', link: 'user' }], fix: 'Each File records when it last changed, so a device can ask for everything changed since its last look.', breaks: 'sync' },
    { id: 'team', who: 'marketing', title: 'A design team shares one folder with five people.', fids: ['folders'], win: 'Max: Everybody sees every file in it.', lose: 'Max: I had to share forty files one by one.', payoff: 'Teams shared whole folders at once.',
      needs: [{ e: 'file', link: 'folder' }], fix: 'Files belong to a Folder, and the folder is shared once.', breaks: 'folders' }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1000, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    upload: ['file'], download: ['file'], share: ['user', 'file', 'share'], sync: ['user', 'file'], folders: ['file', 'folder']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'FileService', names: { user: 'User', file: 'File', share: 'Share', folder: 'Folder' } }
    },
    epUpkeep: 0.05,
    resources: { user: 'users', file: 'files', share: 'shares', folder: 'folders' },
    parents: { me: '/me', file: '/files/{id}', user: '/users/{userId}', folder: '/folders/{id}' },
    traps: {
      userId: { penalty: { rep: 0.04, label: 'People uploaded files into other people\'s accounts' }, why: 'Identity comes from the sign-in token, never the request.' },
      content: { penalty: { rep: 0.04, cost: 6000, label: 'Whole files sent in API bodies: big uploads timed out at the gateway' }, why: 'The bytes go to storage with a signed link, not through the API.' }
    },
    ops: [
      { id: 'createFile', peak: 0.2, bytes: true, touch: { w: ['file'] }, fid: 'upload', need: 'People start an upload', read: false, own: true, match: [{ res: 'file', byId: false }], body: ['name', 'size'], codes: [201], call: 'POST /files → signed upload link' },
      { id: 'uploadParts', when: { size: 'huge' }, optional: true, optionalWhy: 'Uploads still work, but a dropped one starts over.', peak: 0.2, touch: { u: ['file'] }, fid: 'upload', need: 'The app records each part that reached storage', read: false, own: true, match: [{ res: 'file', byId: true }], body: ['parts'], call: 'PATCH /files/{id}/chunks' },
      { id: 'getFile', peak: 1, bytes: true, touch: { r: ['file'] }, fid: 'download', need: 'People open a file', read: true, own: true, match: [{ res: 'file', byId: true }], codes: [302], codeWhy: { 302: 'so the server streams the bytes itself instead of sending the app to a short-lived signed link' }, codePenalty: { 302: { rep: 0.01, label: 'Downloads streamed through the service and crawled' } }, call: 'GET /files/{id} → 302 to a signed link' },
      { id: 'shareFile', peak: 0.05, touch: { w: ['share'] }, fid: 'share', need: 'People share a file with someone', read: false, own: true, match: [{ res: 'share', parent: 'file' }], body: ['recipientEmail'], call: 'POST /files/{id}/shares' },
      { id: 'sharedWithMe', peak: 0.3, touch: { r: ['share', 'file'] }, fid: 'share', need: 'People see files shared with them', read: true, list: true, own: true, match: [{ res: 'share', byId: false, parent: 'me' }], call: 'GET /me/shares?cursor=…' },
      { id: 'changes', peak: 0.5, touch: { r: ['file'] }, fid: 'sync', need: 'Devices ask what changed since they last looked', read: true, list: true, own: true, match: [{ res: 'file', byId: false, parent: 'me' }], call: 'GET /me/files?since=…' },
      { id: 'folderFiles', peak: 0.1, touch: { r: ['file', 'folder'] }, fid: 'folders', need: 'A team opens its folder', read: true, list: true, own: true, match: [{ res: 'file', parent: 'folder' }], call: 'GET /folders/{id}/files' }
    ],
    reference: [
      { fid: 'upload', verb: 'POST', res: 'file', auth: true, body: ['name', 'size'], codes: [201, 400, 401] },
      { fid: 'upload', verb: 'PATCH', res: 'file', byId: true, auth: true, body: ['parts'], codes: [200, 401, 404] },
      { fid: 'download', verb: 'GET', res: 'file', byId: true, auth: true, codes: [302, 401, 404] },
      { fid: 'share', verb: 'POST', parent: 'file', res: 'share', auth: true, body: ['recipientEmail'], codes: [201, 400, 401, 404] },
      { fid: 'share', verb: 'GET', parent: 'me', res: 'share', auth: true, page: 'cursor', codes: [200, 401] },
      { fid: 'sync', verb: 'GET', parent: 'me', res: 'file', auth: true, page: 'cursor', codes: [200, 401] },
      { fid: 'folders', verb: 'GET', parent: 'folder', res: 'file', auth: true, page: 'cursor', codes: [200, 401, 404] }
    ],
    bad: [
      { fid: 'upload', verb: 'POST', res: 'file', body: ['name', 'size', 'userId'], codes: [200] },
      { fid: 'upload', verb: 'PATCH', res: 'file', byId: true, body: ['parts'], codes: [200] },
      { fid: 'download', verb: 'GET', res: 'file', byId: true, codes: [200] },
      { fid: 'share', verb: 'POST', parent: 'file', res: 'share', body: ['recipientEmail'], codes: [200] },
      { fid: 'share', verb: 'GET', parent: 'user', res: 'share', codes: [200] },
      { fid: 'sync', verb: 'GET', parent: 'user', res: 'file', codes: [200] },
      { fid: 'folders', verb: 'GET', parent: 'folder', res: 'file', codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Ava', goal: 'sends a deck to her team', steps: ['upload', 'share'], win: 'Uploaded and shared in a minute.', lose: 'I uploaded it, but nobody can see it.', meh: 'It worked. The upload took ages, though.' },
    { who: 'customer', name: 'Sam', goal: 'opens what was shared with him', steps: ['share', 'download'], win: 'Found it, opened it.', lose: 'I cannot find what they sent me.', meh: 'Got it. It was slow to start.' },
    { who: 'customer', name: 'Kai', goal: 'works on two devices', steps: ['upload', 'sync'], win: 'Saved on my laptop, there on my phone.', lose: 'My phone never shows my new files.', meh: 'It shows up eventually.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [{ id: 'internet', kind: 'internet', c: 0, r: 1 }],
  shop: ['edge', 'gateway', 'svc-file', 'sql', 'nosql', 'blob', 'cache', 'push', 'queue', 'worker', 'monitor'],
  layoutAdds: {},
  designRisks: [],
  quickSpike: { x: 3, hits: ['download'], title: 'A shared file does well: 3x normal downloads' },
  incidents: [
    SDT.events.spike({ id: 'viral', tests: 'scale', hits: ['download'], affects: ['edge', 'blob', 'svc-file'], rep: 0.12, hotfix: { label: 'Put the CDN in front of storage for downloads', cost: 9000, lag: 2, kind: 'infra', early: 'One road from Front Door to Blob Storage in the high-level design' }, title: 'A creator\'s video link goes viral', icon: 'bolt', atRisk: 30, paths: [{ fid: 'download', label: 'downloads', hint: '(signed links straight to storage, and a CDN in front of it, take the load off the service)' }], fix: 'Popular files come from the CDN near each viewer; storage and the service barely notice.' }),
    { id: 'bigupload', when: { size: 'huge' }, tests: 'durab', hits: ['upload'], affects: ['blob', 'svc-file'], rep: 0.1, hotfix: { label: 'Chunked, resumable uploads: API v2 and an app update', cost: 18000, lag: 6, kind: 'contract', early: 'The Upload parts tool on the File and a PATCH /files/{id}/chunks endpoint', why: 'Shipped apps upload in one piece; resuming needs a new endpoint and an app release.' }, title: 'A 20 GB upload drops at 80% on hotel Wi-Fi', icon: 'box', atRisk: 15, test: ctx => {
        const parts = ctx.storyOk('resume'), api = ctx.api.served && ctx.api.served.uploadParts != null;
        const why = !parts && !api ? 'uploads are one request with no record of which parts arrived, so every drop starts over at 0%' : !parts ? 'the File does not track which parts arrived, so the app cannot tell where to resume' : 'there is no endpoint to record each part, so the server never learns what arrived';
        return { ok: parts && api, partial: parts !== api, why, fix: 'Parts are tracked on the File; the app resumes from the first missing part.' };
      } },
    { id: 'bodylimit', kind: 'works', when: { size: 'huge' }, tests: 'durab', hits: ['upload'], affects: ['gateway', 'svc-file'], rep: 0.14, hotfix: { label: 'Signed upload links straight to storage', cost: 12000, lag: 4, kind: 'infra', early: 'One road from Customers to Blob Storage, with the service signing' }, title: 'A 2 GB video hits the 10 MB request limit', icon: 'fire', atRisk: 25, test: ctx => {
        const m = ctx.ev.metrics.upload;
        if (!m || !m.working) return { ok: true, why: '', fix: '' };
        return { ok: !!m.direct, why: 'the bytes go through the gateway and the service, and big requests are cut off at the size limit', fix: 'The service signs; the app uploads straight to storage, so no size limit applies.' };
      } },
    { id: 'leak', tests: 'security', hits: ['download', 'share'], affects: ['gateway', 'svc-file', 'blob'], rep: 0.08, hotfix: { label: 'Short-lived signed links and a sign-in check on downloads', cost: 7000, lag: 2, kind: 'infra', early: 'Sign-in on GET /files/{id} and signed links to storage' }, title: 'A private download link is pasted on a forum', icon: 'lock', atRisk: 12, test: ctx => {
        const m = ctx.ev.metrics.download, auth = ctx.api.has('getFile', 'auth'), signed = !!(m && m.direct);
        const why = !auth && !signed ? 'downloads need no sign-in and the file address never expires' : !auth ? 'downloading needs no sign-in, so anyone with the address gets the file' : 'the bytes come from a fixed address that never expires';
        return { ok: auth && signed, partial: auth !== signed, why, fix: 'Only signed-in people with access get a link, and the link expires in minutes.' };
      } },
    SDT.events.stories({ id: 'corrupt', kind: 'works', tests: 'durab', hits: ['upload'], affects: ['blob', 'svc-file'], rep: 0.06, hotfix: { label: 'Fingerprints checked against storage', cost: 6000, lag: 3, kind: 'data', early: 'The Content hash tool on the File' }, title: 'One part of an upload arrives damaged', icon: 'bug', atRisk: 10, stories: [{ story: 'verify', why: 'nothing checks what arrived against what was sent, so a damaged file is marked ready' }], partial: false, fix: 'The fingerprint does not match, so the app sends that part again.' }),
    { id: 'syncstorm', fids: ['sync'], tests: 'scale', hits: ['sync'], affects: ['gateway', 'svc-file', 'push'], rep: 0.06, hotfix: { label: 'Push changes to devices; poll slowly as a safety net', cost: 8000, lag: 3, kind: 'infra', early: 'Web PubSub on the board, with a road from the file service' }, title: '10,000 devices ask "anything new?" every second', icon: 'refresh', atRisk: 10, test: ctx => {
        const m = ctx.ev.metrics.sync;
        if (!m || !m.working) return { ok: true, why: '', fix: '' };
        return { ok: !!m.push, partial: !m.push, why: 'every device polls the changes endpoint over and over, so the service spends its day answering "no"', fix: 'Devices keep one connection open and hear about changes the moment they happen; a slow poll catches anything missed.' };
      } },
    SDT.events.availability({ id: 'storeblip', tests: 'avail', hits: ['download'], affects: ['nosql', 'sql', 'svc-file'], rep: 0.05, hotfix: { label: 'A gateway and monitoring', cost: 6000, lag: 2, kind: 'infra', early: 'A gateway and Azure Monitor in Build' }, title: 'The metadata database restarts at lunchtime', icon: 'db', atRisk: 10, fid: 'download', ok: 99.9, partialAt: 99.7, why: 'nobody noticed for ten minutes, and every download waited on the metadata store', fix: 'Monitoring paged ops in two minutes, and the gateway retried while the store came back.' })
  ],
  layouts: {
    full: { items: [['e', 'edge', 1, 1], ['g', 'gateway', 2, 1], ['fs', 'svc-file', 3, 1], ['db', 'nosql', 4, 1], ['bl', 'blob', 3, 3], ['ps', 'push', 2, 3], ['m', 'monitor', 1, 4]],
      roads: [['internet', 'e'], ['e', 'g'], ['g', 'fs'], ['fs', 'db'], ['fs', 'bl'], ['e', 'bl'], ['internet', 'bl'], ['fs', 'ps'], ['internet', 'ps']] },
    proxy: { items: [['g', 'gateway', 2, 1], ['fs', 'svc-file', 3, 1], ['db', 'nosql', 4, 1], ['bl', 'blob', 3, 3]], roads: [['internet', 'g'], ['g', 'fs'], ['fs', 'db'], ['fs', 'bl']] },
    exposed: { items: [['fs', 'svc-file', 3, 1], ['db', 'sql', 4, 1], ['bl', 'blob', 3, 3]], roads: [['internet', 'fs'], ['fs', 'db'], ['fs', 'bl']] }
  },
  idealCells: { 'upload|durab': 1, 'download|avail': 2, 'download|scale': 2, 'download|latency': 1, 'share|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['upload', 'download', 'share', 'sync'], asked: ['size', 'apps', 'viral'], layout: 'full', expect: { stars: [3, 3], working: ['upload', 'download', 'share', 'sync'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['upload', 'download', 'share', 'sync'], asked: ['size', 'apps', 'viral'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, bytes through the service (no signed links)', team: 4, scope: ['upload', 'download', 'share', 'sync'], asked: ['size'], layout: 'full', drop: [], addRoads: [], build: { items: [['e', 'edge', 1, 1], ['g', 'gateway', 2, 1], ['fs', 'svc-file', 3, 1], ['db', 'nosql', 4, 1], ['bl', 'blob', 3, 3], ['ps', 'push', 2, 3], ['m', 'monitor', 1, 4]], roads: [['internet', 'e'], ['e', 'g'], ['g', 'fs'], ['fs', 'db'], ['fs', 'bl'], ['fs', 'ps'], ['internet', 'ps']] }, expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (bytes in the database, every API shortcut, exposed service)', asked: [], scope: ['upload', 'download', 'share', 'sync', 'edit'], layout: 'exposed', api: 'bad', model: { file: { add: ['content'] } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only (no sync)', team: 4, scope: ['upload', 'download', 'share'], layout: 'full', expect: { stars: [1, 3] } },
    { id: 'badmodel', name: 'No upload parts or fingerprint', team: 4, scope: ['upload', 'download', 'share', 'sync'], layout: 'full', model: { file: { drop: ['parts', 'fingerprint'] } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['upload', 'download', 'share', 'sync'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'proxy', name: 'Bytes through the service, no CDN or push', team: 4, scope: ['upload', 'download', 'share', 'sync'], layout: 'proxy', expect: { stars: [0, 2] } },
    { id: 'nopush', name: 'Reference without push (devices poll)', team: 4, scope: ['upload', 'download', 'share', 'sync'], layout: 'full', drop: ['ps'], expect: { stars: [2, 3] } },
    { id: 'exposed', name: 'Service open to the internet', team: 4, scope: ['upload', 'download', 'share'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'trap', name: 'Plus in-app editing', team: 4, scope: ['upload', 'download', 'share', 'sync', 'edit'], layout: 'full', expect: { stars: [0, 2] } },
    { id: 'small', name: 'Reference design, starting team of 3', scope: ['upload', 'download', 'share', 'sync'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'teams', name: 'Team folders world: reference plus folders', team: 4, scope: ['upload', 'download', 'share', 'sync', 'folders'], asked: ['size', 'apps', 'viral', 'teams'], layout: 'full', world: { teams: 'now' }, expect: { stars: [3, 3] } },
    { id: 'smallfiles', name: 'Small files world: no parts endpoint needed', team: 4, scope: ['upload', 'download', 'share', 'sync'], asked: ['size', 'apps', 'viral'], layout: 'full', world: { size: 'small' }, expect: { stars: [3, 3] } },
    { id: 'web', name: 'Website-only world: no sync', team: 4, scope: ['upload', 'download', 'share'], asked: ['size', 'apps', 'viral'], layout: 'full', drop: ['ps'], world: { apps: 'web' }, expect: { stars: [3, 3] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: upload a file from any device, download it anywhere, share it with people and see what is shared with you, and keep devices in sync. Out of scope, said out loud: editing, previews, version history, virus scanning, storage quotas.',
    invest: 'Highly available, choosing availability over consistency (a change may reach other devices a few seconds late); files up to 50 GB; never lose or corrupt a file; low latency for upload, download and sync.',
    model: 'Core entities: File (the bytes, in storage), FileMetadata (name, size, owner, status, upload parts, fingerprint; one File row here) and User, plus a Share line between users and files, keyed by user.',
    api: 'POST /files with name and size returns a signed upload link; PATCH /files/{id}/chunks records the parts that arrived; GET /files/{id} answers 302 to a short-lived signed download link; POST /files/{id}/shares; GET /files/changes?since=… for sync. Identity from the token, never a userId in the body.',
    build: 'A file service on the control plane (metadata, sharing, signed links) and Blob Storage on the data plane: apps upload and download straight to storage. Deep dives: big files in 5-10 MB parts that resume and are checked against storage, a CDN in front of storage for downloads, short-lived signed links, push (WebSocket) for sync with polling as a safety net.',
    launch: 'Each event is a deep dive: a dropped 20 GB upload, the gateway size limit, a viral file, a leaked link, a damaged part and a storm of sync polls.'
  },
  briefs: {
    model: { who: 'eng1', text: 'What does a file need to remember? Not its bytes: those live in storage.' },
    build: { who: 'eng3', text: 'The service signs; the bytes go straight to storage. Place, then road it up.' }
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else goes in the bin.', 'People came for their files. Every card costs days.'],
    invest: ['We cannot afford everything. Where does it hurt most if it breaks?'],
    model: ['What does a file need to remember?'],
    api: ['Apps only see the API. Keep the bytes out of it.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Doors open in 3, 2, 1...']
  }
});
