/* Prescryptive 1: a doctor sends a prescription, and the patient sees every way to pay for
   it within seconds (the walkthrough "Doctor sends an Rx, patient sees every price").
   New ideas: an event-driven pipeline (intake hands the eRx to a queue; workers price it
   through outside partners and text the patient), dedupe on the eRx message id, a
   versioned price card as evidence of what the patient saw, no health data in texts, and
   coverage as the link between a patient and a plan (manufacturer coupons are not allowed
   on government plans). */
SDT.define('level', 'rx-1', {
  campaign: 'rx',
  name: 'Price Card', domain: 'api.prescryptive.test',
  subtitle: 'every way to pay for a new prescription',
  problem: { name: 'A doctor sends an Rx; the patient sees every price', text: 'Within seconds of an eRx, text the patient a secure link to a card with every nearby pharmacy: insurance, cash and coupon prices, plus cheaper alternatives.', level: 'Principal', ref: 'Prescryptive walkthrough' },
  order: 1,
  briefing: [
    { text: '{designer}! Welcome to Prescryptive. You are our new lead designer.', mood: 'happy', fx: 'burst', designer: true },
    { text: 'One in five new prescriptions is never picked up. Price shock at the counter.', mood: 'sweat', fx: 'cards', emph: ['never picked up'] },
    { text: 'So: the moment a doctor sends an Rx, the patient gets a text.', mood: 'idle', fx: 'store' },
    { text: 'One tap, and they see every pharmacy nearby with every price: insurance, cash, coupons.', mood: 'happy', fx: 'cards', emph: ['every price'] },
    { text: 'And never, ever a drug name on a lock screen.', mood: 'sweat', fx: 'clock', emph: ['never'] },
    { text: 'We launch in {days} days. Monday mornings, every clinic sends at once.', mood: 'sweat', fx: 'spike', emph: ['{days} days', 'Monday mornings'] },
    { text: 'You have {cash} and {team} engineers. Make it fast, private and right.', mood: 'idle', fx: 'money', emph: ['{cash}', 'fast', 'private', 'right'] }
  ],
  facts: [
    { icon: 'clock', text: 'Launch by day {days}' },
    { icon: 'pill', text: 'Every eRx must become exactly one price card' },
    { icon: 'lock', text: 'Health data stays out of texts (HIPAA)' },
    { icon: 'store', text: 'Budget {cash}' },
    { icon: 'users', text: 'Estimates count your {team} engineers. You set the team on launch day', staff: true },
    { icon: 'globe', text: 'Pharmacies and manufacturers pay per filled prescription' }
  ],
  seed: 'We are launching price cards. When a prescriber sends an eRx, the patient gets a text with a secure link to a card showing every nearby pharmacy with insurance, cash and coupon prices. We launch in {days} days; Monday mornings bring a rush of prescriptions.',
  cash: 200000,
  team: {
    start: 4, max: 9, salary: 450, hireFee: 3500, rampDays: 0.6, onCall: 1, perFeature: 0.3,
    mgrSalary: 650, mgrMax: 1, mgrRamp: 2, phaseDays: 4, lateRamp: 0.5,
    selfOrg: 6, span: 10, drag: 0.02, dragManaged: 0.01, overDrag: 0.06,
    morale: { crunchBase: 0.03, crunchPerDay: 0.008, crunchMax: 0.12, moneyBase: 0.04, moneyPerShare: 0.25, moneyMax: 0.1 }
  },
  days: 40,
  points: 10,
  pointCost: 2500,
  entityDays: 0.4,
  questionDays: 0.5,
  season: 180,
  dailyRevenue: 4500,     // pharmacies and manufacturers pay per fill, and fills follow cards that open
  latePenalty: 18000,
  creditLine: 120000,
  loanFee: 0.15,
  overPointCost: 2,
  stars: [300000, 420000, 500000],
  stakeholders: ['customer', 'marketing', 'ops', 'legal'],
  proofBonus: 0.3,
  apiProofBonus: 0.1,
  words: { one: 'patient', many: 'patients', One: 'Patient', Many: 'Patients', peak: 'Monday morning', Peak: 'Monday morning' },
  examples: { nouns: 'a patient, a prescription, a pharmacy', relate: 'a prescription <i>belongs to</i> one patient, and a patient <i>has many</i> prescriptions.' },
  names: {
    internet: { name: 'Patients and the eRx network', short: 'Patients + eRx' },
    worker: { name: 'Pricing workers (Durable Functions)', short: 'Pricing fns' }
  },
  peakLands: 'new prescriptions and card opens',
  revenueFeature: 'card',
  revenueWhy: 'Price cards do not open: patients abandon their prescriptions at the counter',
  discovery: ['notify'],
  speedFeature: 'card',

  features: [
    { id: 'intake', title: 'Receive the eRx', fr: 'receive a prescription from the prescriber\'s system, exactly once', icon: 'pill', by: 'ops', days: 4, kind: 'core', read: false, lat: 240, says: 'Prescriptions arrive as eRx messages all day. Every one has to land.', implies: { shape: 'A steady stream of writes from prescriber systems; a resend after a timeout must not make a second prescription.', data: 'The prescription itself (drug, strength, quantity, prescriber) as it arrived, keyed by its message id.', store: 'Accept, record once by the eRx message id, acknowledge, then do the slow work behind a queue.', components: ['svc-rx', 'queue', 'sql'], concepts: ['idempotency', 'queue', 'phi', 'audit-log'] } ,
      build: { svc: 'svc-rx', store: ['sql', 'nosql'], ext: 'partners', queueText: 'holds "Rx received", so the network gets its 202 at once and nothing is lost if pricing is slow', workerText: 'fans out to every price source in parallel, each with its own timeout', extText: 'answer with insurance, cash and coupon prices' },
      implies: { shape: 'Bursty writes: Monday mornings bring several times the usual flow. The network resends anything it is not sure we got.', data: 'A prescription: patient, drug, quantity and the network\'s message id.', store: 'Store it and hand off at once: a queue in front of the pricing workers means the network never waits on a slow partner, and a dedupe key on the message id stops resends from becoming two cards.', components: ['svc-rx', 'queue', 'worker', 'sql'], concepts: ['queue', 'idempotency', 'outbox', 'scatter-gather'] } },
    { id: 'notify', title: 'Text the patient', fr: 'get a text with a secure link within seconds', icon: 'chat', by: 'customer', days: 3, kind: 'core', read: false, lat: 220, says: 'Text me the moment my doctor sends it. Just a link, please.', implies: { shape: 'One text per new prescription, seconds after it lands; the text provider is outside our control and sometimes slow.', data: 'A short-lived secure link and who it was sent to, never drug details in the text itself.', store: 'A worker sends the text from the queue and retries without sending twice.', components: ['queue', 'worker', 'sms'], concepts: ['idempotency', 'phi', 'queue'] } ,
      build: { svc: 'svc-rx', store: ['sql', 'nosql'], ext: 'sms', queueText: 'holds the job, so a slow carrier never holds up intake', workerText: 'writes the price card, then sends a plain text with a signed link' },
      implies: { shape: 'One text per new prescription, within about 10 seconds.', data: 'A notification: who, when, which channel, and the link token. Never the drug.', store: 'Sent by a worker off the intake path. The text says only "your prices are ready" and a link; opening it needs the patient to verify.', components: ['worker', 'sms'], concepts: ['phi', 'queue'] } },
    { id: 'card', title: 'See every price', fr: 'see nearby pharmacies with insurance, cash and coupon prices', icon: 'card', by: 'customer', days: 5, kind: 'core', read: true, lat: 300, says: 'Show me every pharmacy near me, and what I would actually pay at each.', implies: { shape: 'Read-heavy: each card asks many pharmacies and price sources at once, and some answer slowly.', data: 'Pharmacies near the patient and the price at each (insurance estimate, cash, coupon).', store: 'Ask the price sources in parallel, keep what came back, and show the card with whatever arrived in time.', components: ['svc-card', 'partners', 'cache'], concepts: ['scatter-gather', 'cache-aside', 'circuit-breaker'] } ,
      build: { svc: 'svc-card', store: ['nosql', 'sql'] },
      implies: { shape: 'Read-heavy: each card opens several times, and must open in under a second.', data: 'A price card for the prescription, holding one price option per pharmacy and source, with an "as of" time.', store: 'Precompute the card when the Rx arrives and store it keyed by card id; the card service just reads it. Keep each version, so you can prove what the patient saw.', components: ['svc-card', 'nosql', 'cache'], concepts: ['materialized-view', 'cqrs', 'cache-aside', 'audit-log'] } },
    { id: 'mfr', title: 'Manufacturer coupons', fr: 'see manufacturer coupon prices they qualify for', icon: 'gift', by: 'marketing', days: 3, kind: 'ok', boost: 0.12, read: false, lat: 240, says: 'Manufacturers will pay for this! Their copay cards cut the price to $10.', implies: { shape: 'One more price source on the card, with eligibility rules attached.', data: 'Coupon programmes and who qualifies for each.', store: 'Another call in the same fan-out; eligibility checked before the price is shown.', components: ['svc-card', 'partners'], concepts: ['scatter-gather'] } ,
      build: { svc: 'svc-rx', store: ['sql', 'nosql'], ext: 'partners', workerText: 'checks each manufacturer program\'s rules against the patient\'s coverage', extText: 'return the coupon price, if the patient qualifies' },
      implies: { shape: 'One more price source per prescription; rules differ by manufacturer.', data: 'A manufacturer program with its rules, checked against the patient\'s plan.', store: 'Coupons cannot be used with Medicare or Medicaid (the Anti-Kickback Statute), so the plan type decides. Keep the rules version on the card for the audit.', components: ['worker', 'partners'], concepts: ['multi-tenancy', 'audit-log'] } },
    { id: 'alts', title: 'Cheaper alternatives', fr: 'see cheaper alternatives their prescriber could approve', icon: 'refresh', by: 'ops', days: 3, kind: 'ok', boost: 0.06, read: true, lat: 260, says: 'A generic is often a fifth of the price. Show it, safely.', implies: { shape: 'A read on top of the card: therapeutic equivalents and their prices.', data: 'Which drugs are equivalent, and the price card for each.', store: 'Show the cheaper option and let the patient ask the prescriber; nothing changes without approval.', components: ['svc-card', 'partners'], concepts: ['cache-aside'] } ,
      build: { svc: 'svc-card', store: ['nosql', 'sql'] },
      implies: { shape: 'A short list per drug, read with the card.', data: 'An alternative: which drug, how equivalent (generic or another drug in the class), and whether the prescriber must approve.', store: 'Take equivalence from a licensed drug database rather than writing clinical rules. Generics are low risk; anything else says "ask your prescriber" and is never switched automatically.', components: ['svc-card'], concepts: [] } },
    { id: 'choose', title: 'Pick a pharmacy', fr: 'choose the pharmacy that fills it', icon: 'store', by: 'customer', days: 3, kind: 'ok', boost: 0.1, read: false, lat: 220, says: 'Send it to the pharmacy on my corner. One tap.', implies: { shape: 'A single write per prescription that must reach the chosen pharmacy exactly once.', data: 'Which pharmacy fills this prescription, and when it was sent.', store: 'Record the choice, then hand it to the pharmacy through the partner network behind a queue.', components: ['svc-rx', 'queue', 'partners'], concepts: ['idempotency', 'outbox', 'audit-log'] } ,
      build: { svc: 'svc-rx', store: ['sql', 'nosql'] },
      implies: { shape: 'One choice per prescription; patients double-tap on bad signal.', data: 'The prescription records the chosen pharmacy.', store: 'Update the prescription with an idempotency key, then route it to that pharmacy.', components: ['svc-rx'], concepts: ['idempotency'] } },
    { id: 'live', title: 'Prices that fill in live', fr: 'watch late prices fill in on an open card', icon: 'bolt', by: 'customer', days: 3, kind: 'nice', boost: 0.03, read: true, lat: 300, says: 'If the insurance price is still coming, show it the moment it lands.', implies: { shape: 'Prices that arrive after the card is open are pushed to it instead of waiting for a refresh.', data: 'The same prices, as they come in.', store: 'A push connection to an open card; a reload still shows everything.', components: ['push'], concepts: ['websockets'] } ,
      build: { svc: 'svc-card', store: ['nosql', 'sql'], push: 'push' },
      implies: { shape: 'A few updates per card in its first minute.', data: 'A new version of the card each time a source answers.', store: 'Publish a partial card fast, then push new versions to the open app (Web PubSub, or server-sent events); the app can also poll by version.', components: ['push'], concepts: ['websockets', 'scatter-gather'] } },
    { id: 'claims', title: 'Run the insurance claim', fr: 'adjudicate the claim with the insurer', icon: 'clipboard', by: 'marketing', days: 12, kind: 'trap', boost: 0.01, says: 'While we are at it, adjudicate the claim too!', build: null, implies: { shape: 'A pharmacy benefit manager\'s core system, with sub-second rules and money on every call.', data: 'Claims, plans, accumulators, formularies.', store: 'A different product (a later level). The card shows an estimate; the pharmacy runs the claim.', components: [], concepts: [] } },
    { id: 'pay', title: 'Pay in the app', fr: 'pay for the prescription in the app', icon: 'pay', by: 'marketing', days: 8, kind: 'trap', boost: 0.01, says: 'Let them pay right on the card!', build: null, implies: { shape: 'Payments, refunds and pharmacy settlement.', data: 'Orders, payments, payouts.', store: 'Out of scope for the price card: patients pay at the pharmacy.', components: [], concepts: [] } },
    { id: 'autoswitch', title: 'Auto-switch to the cheapest drug', fr: 'switch automatically to the cheapest equivalent drug', icon: 'spark', by: 'marketing', days: 6, kind: 'trap', boost: 0.01, says: 'Why ask? Just switch them to the cheapest one!', build: null, implies: { shape: 'A clinical decision made without the prescriber.', data: 'Therapeutic rules and liability.', store: 'Only a prescriber (or a pharmacist, for an AB-rated generic where the law allows) may change a prescription. Suggest; never switch.', components: [], concepts: [] } },
    { id: 'ehr', title: 'Prices inside the EHR', fr: 'see the same prices inside the prescriber\'s EHR', icon: 'phone', by: 'ops', days: 10, kind: 'trap', boost: 0.01, says: 'Doctors should see prices before they hit send!', build: null, implies: { shape: 'Integrations with each EHR vendor (real-time benefit checks over FHIR).', data: 'The same card, another client.', store: 'A great phase three. Each EHR is its own integration project.', components: [], concepts: [] } },
    { id: 'refills', title: 'Refill reminders', fr: 'get reminders when a refill is due', icon: 'clock', by: 'customer', days: 5, kind: 'trap', boost: 0.01, says: 'Remind me when I am running low!', build: null, implies: { shape: 'Scheduled texts for every active prescription.', data: 'Days supply, fill history.', store: 'A scheduler and fill data we do not have yet. Not a price card.', components: [], concepts: [] } }
  ],

  questions: [
    { id: 'gov', who: 'legal', phase: 'scope', q: 'Will Medicare or Medicaid patients get price cards at launch?', world: 'gov' },
    { id: 'members', who: 'customer', phase: 'scope', q: 'Is every patient already one of our members?', world: 'members' },
    { id: 'texts', who: 'legal', phase: 'scope', q: 'Can the text say which drug it is, so patients know what it is about?', world: 'texts', useful: true },
    { id: 'color', who: 'marketing', phase: 'scope', q: 'Should the price card be purple?', world: 'color' },
    { id: 'monday', who: 'ops', phase: 'invest', q: 'How big is the Monday morning rush?', world: 'rush' },
    { id: 'resend', who: 'ops', phase: 'invest', q: 'Does the eRx network ever send the same prescription twice?', world: 'resend' },
    { id: 'partnerdown', who: 'marketing', phase: 'invest', q: 'If a price partner is slow or down, should the card wait for it?', world: 'partial' },
    { id: 'instant', who: 'ceo', phase: 'invest', q: 'Must every price be exact, to the cent, right away?', world: 'exact' },
    { id: 'dau', who: 'ops', phase: 'invest', q: 'How many prescriptions a day should we plan for, and how many patients open their card?', world: 'dau' },
    { id: 'rw', who: 'marketing', phase: 'invest', q: 'How many times does a patient open their price card?', world: 'rw' }
  ],
  world: {
    gov: { label: 'Government plans', options: [
      { id: 'yes', weight: 3, a: 'Yes. A third of our patients are on Medicare. And coupons are not allowed for them: that is the Anti-Kickback Statute.', effect: {}, gain: 'Coupons must check the plan type: never offer them on Medicare or Medicaid.' },
      { id: 'later', weight: 2, a: 'Not at launch. Our first partners are employer plans; Medicare comes next year.', effect: {}, gain: 'Launch is commercial plans only, but keep the plan type anyway.' }
    ] },
    members: { label: 'Members', options: [
      { id: 'mixed', weight: 3, a: 'No. Many are new to us: all we know is what is on the eRx. Match carefully, and when in doubt, make them verify.', effect: {}, gain: 'Patients may be new: match on the eRx details and verify before showing anything.' },
      { id: 'members', weight: 2, a: 'For launch, yes: only members of plans we administer. Everyone else comes in phase two.', effect: {}, gain: 'Launch is members only; their coverage is on file.' }
    ] },
    texts: { label: 'Texts', options: [
      { id: 'no', weight: 1, a: 'No. A text shows on a lock screen. "Your prescription prices are ready" and a link: nothing else.', effect: {}, gain: 'Texts carry a link, never a drug name.' },
      { id: 'never', weight: 1, a: 'Absolutely not. The drug name alone can reveal a diagnosis. A link, and the patient verifies before the card opens.', effect: { hints: ['notify|security'] }, gain: 'Texts carry a link, never a drug name.' }
    ] },
    color: { label: 'Card colour', options: [
      { id: 'teal', a: 'Teal. It tested well. Does that change the database?', effect: {} },
      { id: 'brand', a: 'Brand is still deciding. Can we talk about prices?', effect: {} }
    ] },
    money: { label: 'Budget and deadline', options: [
      { id: 'normal', weight: 3 },
      { id: 'tight', weight: 1, level: { cash: 175000 }, note: 'The partner launch fund came in short' },
      { id: 'rush', weight: 1, level: { days: 26 }, note: 'A health plan wants it before open enrollment' }
    ] },
    rush: { label: 'Monday rush', options: [
      { id: 'big', weight: 3, level: { dropX: 10 }, a: 'Monday at 9 every clinic sends the weekend\'s prescriptions: about 10 times a normal hour.', effect: { reveal: 'rush', hints: ['intake|scale'] }, gain: 'You know the peak: 10x on Monday mornings.' },
      { id: 'small', weight: 2, level: { dropX: 4 }, note: 'A gentler Monday this season', a: 'Our launch clinics are spread out. Maybe 4 times normal at the peak.', effect: { reveal: 'rush', hints: ['intake|scale'] }, gain: 'The peak is only about 4x: no need to pay for 10x.',
        nfr: { 'intake|scale': { want: [1, 2], why: 'The rush is about 4x this season; 3x and a queue are enough.' } } }
    ] },
    resend: { label: 'Resends', options: [
      { id: 'timeout', weight: 1, a: 'All the time. If we do not answer quickly, it sends the same message again, with the same message id.', effect: { hints: ['intake|durab'] }, gain: 'Expect resends: dedupe on the eRx message id.' },
      { id: 'retry', weight: 1, a: 'Yes, on every timeout. Same message id each time. And it never gives up on us.', effect: { hints: ['intake|durab'] }, gain: 'Expect resends: dedupe on the eRx message id.' }
    ] },
    partial: { label: 'Partial cards', options: [
      { id: 'no', weight: 1, a: 'No! Show what we have, say what is still coming, and fill in the rest. A card that never opens is worse.', effect: { hints: ['card|avail'] }, gain: 'Publish a partial card; fill in late prices as new versions.' },
      { id: 'never', weight: 1, a: 'Never. The insurance check can take seconds. Cash prices are ready in one.', effect: { hints: ['card|avail'] }, gain: 'Publish a partial card; fill in late prices as new versions.' }
    ] },
    exact: { label: 'Exact prices', options: [
      { id: 'estimate', a: 'They are estimates; the pharmacy runs the real claim. Say so, show where each price came from and when, and stay close.', effect: {} },
      { id: 'cfo', a: 'To the cent, instantly? The insurer itself cannot do that. An estimate with an "as of" time is the promise.', effect: {} }
    ] },
    dau: { label: 'Scale', options: [
      { id: 'big', weight: 3, n: 2e6, a: 'About 2 million new prescriptions a day across our pharmacy network, and nearly every patient opens the card.', effect: { hints: ['intake|scale', 'card|latency'] }, gain: 'About 2M prescriptions a day.' },
      { id: 'mid', weight: 2, n: 500000, a: 'About 500,000 prescriptions a day at launch.', effect: { hints: ['intake|scale', 'card|latency'] }, gain: 'About 500k prescriptions a day.' }
    ] },
    rw: { label: 'Card opens', options: [
      { id: 'heavy', weight: 3, ratio: 4, a: 'Three or four times: once from the text, then again at the pharmacy counter.', effect: { hints: ['card|latency'] }, gain: 'Each card is opened 3 to 4 times: reads outnumber writes.' },
      { id: 'once', weight: 2, ratio: 2, a: 'Usually twice.', effect: { hints: ['card|latency'] }, gain: 'Each card is opened about twice.' }
    ] }
  },

  /* Back of the envelope (Interview prep deep dives): do the math only where it decides something. */
  estimates: [
    { id: 'intake', ask: 'New prescriptions per second at the Monday peak', unit: 'prescriptions/s', uses: ['dau', 'rush'],
      given: W => [`${SDT.num(W.dau.n)} new prescriptions a day`, `The Monday rush reaches about ${W.L.dropX}x normal`],
      value: W => W.dau.n / 86400 * W.L.dropX,
      how: ['A day is about 100,000 seconds.', 'So 2 million a day is about 20 a second.', 'Times the peak.'],
      decision: { q: n => `At about ${SDT.num(n)} prescriptions a second, what does intake write to? One relational database takes thousands of small writes a second.`,
        options: [{ id: 'one', text: 'One database, with a queue in front to absorb the rush' }, { id: 'shard', text: 'Shard intake across many databases' }],
        right: n => n < 5000 ? 'one' : 'shard',
        why: { one: 'One database keeps up easily; the queue smooths the Monday peak.', shard: 'Sharding a few hundred writes a second adds cross-shard lookups (by prescriber, by patient) for nothing.' } } }
  ],

  qualities: [
    { id: 'latency', name: 'Latency', nfr: 'respond for {f} at {t}', icon: 'clock', tiers: ['p99 < 500 ms', 'p99 < 200 ms', 'p99 < 100 ms'], cost: [1, 2, 3], what: 'How fast it answers for 99 out of 100 requests.', deliver: 'A precomputed card read from a store, with a cache in front.' },
    { id: 'scale', name: 'Peak scale', nfr: 'absorb {t} traffic on {f}', icon: 'bolt', tiers: ['3x normal', '10x normal', '30x normal'], cost: [1, 2, 3], what: 'How much more traffic than normal it can absorb at a peak.', deliver: 'A queue in front of the workers for intake; a cache and a store that scales out for cards.' },
    { id: 'avail', name: 'Availability', nfr: 'keep {f} up {t} of the time', icon: 'shield', tiers: ['99.5%', '99.9%', '99.99%'], cost: [1, 2, 3], what: 'The share of time it works. 99.9% still allows about 43 minutes down a month.', deliver: 'A gateway, monitoring, and a queue so intake never depends on a partner being up.' },
    { id: 'consist', name: 'Consistency', nfr: 'give {f} {t} consistency', icon: 'check', tiers: ['Eventual', 'Strong'], cost: [1, 2], what: 'Whether every reader sees the latest write right away.', deliver: 'Strong: one store decides, with no cache in front. Eventual: caches and replicas are fine.' },
    { id: 'durab', name: 'Durability', nfr: 'never lose {f} data ({t})', icon: 'db', tiers: ['Replicated', 'Replicated + queued'], cost: [1, 2], what: 'Whether accepted data can ever be lost.', deliver: 'A replicated store; a queue so accepted work survives a crash mid-way.' },
    { id: 'security', name: 'Security', nfr: 'protect {f} with {t}', icon: 'lock', tiers: ['Gateway auth', 'Gateway + WAF'], cost: [1, 2], what: 'Who can get in, and how much abuse it can take.', deliver: 'API Management in front: partner keys for the eRx network, verified sessions for patients.' }
  ],
  risks: [
    { id: 'drop', icon: 'pill', who: 'investor0', ask: 'A prescription that vanishes is a patient who never gets their medicine. What do you promise?', text: 'An eRx must never be lost.', cells: ['intake|durab'] },
    { id: 'rush', icon: 'bolt', who: 'investor1', ask: 'Every clinic sends at 9 on Monday. What can intake take?', text: 'Monday mornings spike.', asked: 'monday', unknown: 'How big? Nobody has said yet.', cells: ['intake|scale'] },
    { id: 'open', icon: 'clock', who: 'investor0', ask: 'The patient taps the link at the counter. How fast does the card open?', text: 'Cards open at the counter.', cells: ['card|latency'] },
    { id: 'up', icon: 'shield', who: 'investor1', ask: 'If cards are down, the text points at nothing. Uptime?', text: 'A dead link wastes the text.', asked: 'partnerdown', cells: ['card|avail', 'intake|avail'] },
    { id: 'phi', icon: 'lock', who: 'ceo', ask: 'A price card is health data. Who gets to open one?', text: 'Cards are health data.', asked: 'texts', cells: ['card|security'] },
    { id: 'cent', icon: 'check', who: 'investor0', ask: 'Must every reader see the very latest price, instantly?', text: 'Prices change.', asked: 'instant', cells: ['card|consist'] }
  ],
  locked: {},
  nfrKey: [
    { cell: 'intake|durab', want: [2], why: 'An accepted eRx must survive anything: replicated, and on a queue until it is priced.' },
    { cell: 'intake|scale', want: [2], why: 'Monday mornings bring about 10x.' },
    { cell: 'intake|avail', want: [2], why: 'The network resends while we are down, so 99.9% is enough; the queue keeps intake up when a partner is not.' },
    { cell: 'card|latency', want: [1, 2], why: 'Under a second is the promise; a precomputed card answers in milliseconds. 100 ms buys nothing the patient notices.' },
    { cell: 'card|avail', want: [2], why: 'A text that opens nothing is worse than no text: 99.9%, and a partial card when a partner is slow.' },
    { cell: 'card|security', want: [1], why: 'Price cards are health data: verified sessions and rate limits at the gateway. A WAF is extra armour, not the promise.' },
    { cell: 'card|consist', bad: [2], why: 'Strong consistency on cards rules out the cache. A card is a versioned snapshot with an "as of" time: eventual is fine.' }
  ],

  entities: [
    { id: 'patient', name: 'Patient', hint: 'Who the prescription is for', fields: ['name', 'dateOfBirth', 'phone', 'memberId'], why: 'The person the card is for. May be new to us: all we know is what the eRx says.' },
    { id: 'prescriber', name: 'Prescriber', hint: 'Who wrote it', fields: ['npi', 'name'], why: 'The doctor (or nurse practitioner) who sent the eRx, and who must approve any switch.' },
    { id: 'pharmacy', name: 'Pharmacy', hint: 'Where it can be filled', fields: ['name', 'address', 'ncpdpId'], why: 'Each row on the card is a pharmacy; the patient picks one.' },
    { id: 'drug', name: 'Drug', hint: 'What was prescribed', fields: ['ndc', 'name', 'strength'], why: 'The product, by its national drug code (NDC). Prices and alternatives hang off it.' },
    { id: 'plan', name: 'Plan', hint: 'An insurance plan', fields: ['name', 'planType'], why: 'Commercial, Medicare or Medicaid: the plan type decides what the patient pays and whether coupons are allowed.' },
    { id: 'coverage', name: 'Coverage', line: true, hint: 'A patient on a plan, for a time', fields: ['memberId', 'effectiveFrom', 'effectiveTo'], why: 'The link between a patient and a plan: member id and the dates it is in force. Patients change plans.' },
    { id: 'program', name: 'ManufacturerProgram', hint: 'A copay coupon and its rules', fields: ['name', 'rules', 'rulesVersion'], why: 'Each manufacturer\'s coupon has its own rules. Keep them versioned, and the version on the card.' },
    { id: 'alternative', name: 'Alternative', hint: 'A cheaper equivalent', fields: ['alternativeNdc', 'equivalence', 'requiresApproval'], why: 'A generic or another drug in the class, from a licensed drug database. Never switched without the prescriber.' },
    { id: 'prescription', name: 'Prescription', hint: 'Received, priced, sent to a pharmacy', fields: ['messageId', 'status', 'quantity', 'receivedAt'], why: 'The process at the heart of it: received, priced, routed. Keyed by the eRx message id, so a resend finds the one already made.' },
    { id: 'pricecard', name: 'PriceCard', hint: 'What the patient was shown', fields: ['version', 'status', 'asOf'], why: 'Evidence: exactly what the patient saw, and when. A new version each time a price lands.',
      history: { q: 'Prices land one source at a time, and a patient may dispute what the card said. Update one card in place, or keep every version?', one: { label: 'One card, updated', note: 'Each new price overwrites the last. If a patient says "the card said $12", there is nothing to check.' }, each: { label: 'A new version each time', note: 'Every version is kept and never edited: proof of what the patient saw, and when.' } } },
    { id: 'priceoption', name: 'PriceOption', hint: 'One price at one pharmacy', fields: ['source', 'conditions', 'quotedCents', 'livePriceId'], why: 'Insurance, cash or coupon at one pharmacy, with where it came from and the conditions. A copy, frozen when quoted.' },
    { id: 'notification', name: 'Notification', hint: 'The text that was sent', fields: ['channel', 'sentAt', 'linkToken', 'drugName'], why: 'What was sent, when, and the link. Never the drug: a text can be read on a lock screen.' },
    { id: 'refill', name: 'Refill', extra: true, hint: 'The next fill', fields: ['dueAt'], why: 'Refills are out of scope for the price card. Extra work.' },
    { id: 'review', name: 'PharmacyReview', extra: true, hint: 'Stars for a pharmacy', fields: ['stars', 'text'], why: 'No requirement asks for reviews. Extra work.' },
    { id: 'claim', name: 'Claim', extra: true, hint: 'The insurer\'s decision', fields: ['amount', 'status'], why: 'The pharmacy runs the claim. The card shows an estimate, so no claim table is needed here.' },
    { id: 'insurance', name: 'Insurance', decoy: true, hint: 'What pays', why: 'Insurance is a Plan the patient is covered by, for a time: a Plan and a Coverage line, not one table.' },
    { id: 'sms', name: 'SMS', decoy: true, hint: 'A text message', why: 'SMS is the channel. What you keep is the Notification: what was sent, when.' },
    { id: 'coupon', name: 'Coupon', decoy: true, hint: 'Money off', why: 'A coupon is what a ManufacturerProgram offers. Keep the program and its rules; the coupon price is a PriceOption.' },
    { id: 'database', name: 'Database', decoy: true, hint: 'Where data lives', why: 'A database stores entities; it is not one.' },
    { id: 'phone', name: 'PhoneNumber', decoy: true, hint: 'Where texts go', why: 'A phone number is a field on the Patient.' }
  ],
  heard: [
    { who: 'ceo', src: 'brief', text: 'A doctor sends a prescription. Within seconds the patient gets a text with a link to a price card: every pharmacy nearby, each with an insurance price, a cash price and any coupon.' },
    { who: 'ops', src: 'cards', fid: 'intake', text: 'Each prescription comes in from the network as one eRx message: who it is for, the drug and how much. Sometimes the same message comes twice.' },
    { who: 'customer', src: 'cards', fid: 'card', text: 'Show me what my plan pays, and what cash costs, before I drive anywhere. My coverage changed last month, and my phone number is all they have on file.' },
    { who: 'legal', src: 'cards', fid: 'mfr', text: 'Manufacturers run coupon programs for each drug, but a patient on Medicare cannot use them. The coverage must say which plan they are on.' },
    { who: 'prescriber', src: 'cards', fid: 'alts', text: 'If a cheaper drug would work, suggest it. But I approve any switch.' },
    { who: 'eng1', src: 'tech', text: 'We will need a database, and an SMS provider for the texts.' },
    { who: 'marketing', src: 'idea', text: 'What about refill reminders, and a review for each pharmacy? And the claim itself?' }
  ],
  nouns: [
    { word: 'doctor', ent: 'prescriber', src: 'brief' }, { word: 'prescription', ent: 'prescription', src: 'brief' }, { word: 'patient', ent: 'patient', src: 'brief' },
    { word: 'text', ent: 'notification', src: 'brief' }, { word: 'price card', ent: 'pricecard', src: 'brief' }, { word: 'pharmacy', ent: 'pharmacy', src: 'brief' },
    { word: 'insurance price', ent: 'priceoption', src: 'brief' }, { word: 'insurance', ent: 'insurance', src: 'brief', alt: true }, { word: 'coupon', ent: 'coupon', src: 'brief' },
    { word: 'eRx message', ent: 'prescription', src: 'cards' }, { word: 'plan', ent: 'plan', src: 'cards' }, { word: 'phone number', ent: 'phone', src: 'cards' },
    { word: 'coupon programs', ent: 'program', src: 'cards' }, { word: 'coverage', ent: 'coverage', src: 'cards' }, { word: 'cheaper drug', ent: 'alternative', src: 'cards' }, { word: 'drug', ent: 'drug', src: 'cards', alt: true },
    { word: 'database', ent: 'database', src: 'tech' }, { word: 'SMS', ent: 'sms', src: 'tech' },
    { word: 'refill', ent: 'refill', src: 'idea' }, { word: 'review', ent: 'review', src: 'idea' }, { word: 'claim', ent: 'claim', src: 'idea' }
  ],
  tables: { patient: 'patients', prescriber: 'prescribers', pharmacy: 'pharmacies', drug: 'drugs', plan: 'plans', coverage: 'coverages', program: 'manufacturer_programs', alternative: 'alternatives', prescription: 'prescriptions', pricecard: 'price_cards', priceoption: 'price_options', notification: 'notifications', refill: 'refills', review: 'pharmacy_reviews', claim: 'claims' },
  lines: [
    { pair: ['patient', 'plan'], ent: 'coverage', lives: 'the member id, and the dates the plan is in force' }
  ],
  fieldTraps: {
    drugName: { why: 'A text shows on a lock screen. The drug name can reveal a diagnosis: health data in an SMS is a privacy breach.', penalty: { cost: 40000, rep: 0.06, label: 'Drug names in texts: a privacy breach report' } },
    livePriceId: { why: 'An option that points at today\'s price cannot say what the patient was quoted yesterday.' }
  },
  calls: {
    prescription: [
      { id: 'dedupe', tool: 'idem', q: 'If the network sends the same eRx twice, should it find the prescription already made?', yes: { f: 'messageId', flag: 'unique' }, ifYes: 'Adds message_id with a unique index: a resend finds the existing prescription, and nothing is priced or texted twice.', ifNo: 'Every message that arrives makes a new prescription.' },
      { id: 'stages', tool: 'state', q: 'Does a prescription move through stages (received, priced, sent to a pharmacy)?', yes: { f: 'status' }, ifYes: 'Adds a status column: the prescription becomes a process, and support can see where each one is.', ifNo: 'A prescription is written once; nothing records how far it got.' }
    ],
    priceoption: [
      { id: 'quoted', tool: 'snapshot', q: 'Copy each price onto the option, as it was when quoted?', yes: { f: 'quotedCents' }, ifYes: 'Adds quoted_cents: the price at that moment, kept with its source, separate from the live price lists.', ifNo: 'Options point at the live price lists; the card always shows today\'s price.' },
      { id: 'live', tool: 'extref', q: 'Point each option at the live price row instead of copying it?', yes: { f: 'livePriceId' }, trap: true, ifYes: 'Adds live_price_id: the card reads the current price from the price lists each time it opens.', ifNo: 'Options carry their own copy of the price.' }
    ],
    notification: [
      { id: 'drug', tool: 'copy', q: 'Put the drug name in the text, so patients know what it is about?', yes: { f: 'drugName' }, trap: true, ifYes: 'Adds drug_name to notifications and to the text itself.', ifNo: 'The text says only that prices are ready, with a link.' }
    ],
    alternative: [
      { id: 'approval', tool: 'approval', q: 'Must the prescriber approve before a patient switches to this alternative?', yes: { f: 'requiresApproval' }, ifYes: 'Adds requires_approval: anything but a plain generic is labelled "ask your prescriber", and nothing switches on its own.', ifNo: 'Alternatives show as straight swaps.' }
    ],
    coverage: [
      { id: 'dates', tool: 'ttl', q: 'Does coverage end on a date?', yes: { f: 'effectiveTo' }, ifYes: 'Adds effective_to: pricing uses the coverage in force today, and an ended plan is skipped.', ifNo: 'Coverage lasts until someone deletes it.' }
    ]
  },
  extraTools: ['approval'],
  modelRef: {
    patient: { fields: ['name', 'dateOfBirth', 'phone'] },
    prescriber: { fields: ['npi', 'name'] },
    pharmacy: { fields: ['name', 'address', 'ncpdpId'] },
    drug: { fields: ['ndc', 'name', 'strength'] },
    plan: { fields: ['name', 'planType'] },
    coverage: { fields: ['memberId', 'effectiveFrom', 'effectiveTo'], links: ['patient', 'plan'] },
    program: { fields: ['name', 'rules', 'rulesVersion'], links: ['drug'] },
    alternative: { fields: ['alternativeNdc', 'equivalence', 'requiresApproval'], links: ['drug'] },
    prescription: { fields: ['messageId', 'status', 'quantity', 'receivedAt'], links: ['patient', 'drug', 'pharmacy', 'prescriber'], flags: { unique: true } },
    pricecard: { fields: ['version', 'status', 'asOf'], links: ['prescription'], flags: { appendOnly: true } },
    priceoption: { fields: ['source', 'conditions', 'quotedCents'], links: ['pricecard', 'pharmacy'] },
    notification: { fields: ['channel', 'sentAt', 'linkToken'], links: ['patient', 'prescription'] }
  },
  stories: [
    { id: 'arrive', who: 'prescriber', title: 'Dr. Okafor sends Rosa\'s prescription for amoxicillin.', fids: ['intake'], win: 'Dr. Okafor: Sent. It landed, and it knows it is Rosa\'s.', lose: 'Dr. Okafor: It arrived, but whose prescription is it?', payoff: 'Every eRx landed, tied to the right patient and drug.',
      needs: [{ e: 'prescription', link: 'patient' }, { e: 'prescription', link: 'drug' }], fix: 'A Prescription that belongs to the Patient and points at the Drug.', breaks: 'intake' },
    { id: 'twice', who: 'ops', title: 'The network times out and resends the same eRx.', fids: ['intake'], win: 'June: One prescription, one card, one text. The resend just found it.', lose: 'June: Two cards and two texts. Rosa thinks she has two prescriptions!', payoff: 'Resends never made a second prescription.',
      needs: [{ e: 'prescription', f: 'messageId' }, { e: 'prescription', flag: 'unique' }], fix: 'The eRx message id on the Prescription, with a unique index, so a resend finds the one already made.',
      fail: { rep: 0.06, cost: 8000, label: 'Resent eRx became duplicate cards and texts' } },
    { id: 'lock', who: 'customer', title: 'Rosa\'s phone buzzes on the bus. The text shows on the lock screen.', fids: ['notify'], win: 'Rosa: "Your prescription prices are ready." Nobody knows what for.', lose: 'Rosa: My lock screen told the whole bus what I take!', payoff: 'Not one text gave away a drug name.',
      needs: [{ e: 'notification', link: 'patient' }, { no: ['notification', 'drugName'] }], fix: 'A Notification for the Patient that keeps the link, never the drug.' },
    { id: 'open', who: 'customer', title: 'Rosa taps the link and sees four pharmacies.', fids: ['card'], win: 'Rosa: $12 at the corner, $31 downtown. Easy choice.', lose: 'Rosa: The card is empty.', payoff: 'Every card opened with every pharmacy and price on it.',
      needs: [{ e: 'pricecard', link: 'prescription' }, { e: 'priceoption', link: 'pricecard' }, { e: 'priceoption', link: 'pharmacy' }], fix: 'A PriceCard for the Prescription, holding a PriceOption per pharmacy.', breaks: 'card' },
    { id: 'plan', who: 'customer', title: 'Rosa switched jobs: new insurance since last month.', fids: ['card'], win: 'Rosa: It used my new plan. That is what I paid.', lose: 'Rosa: It quoted my old plan, the one that ended!', payoff: 'Insurance prices always used the plan in force that day.',
      needs: [{ e: 'coverage', link: 'patient' }, { e: 'coverage', link: 'plan' }, { e: 'coverage', f: 'effectiveTo' }], fix: 'A Coverage line between the Patient and the Plan, with the date it ends.',
      fail: { rep: 0.03, cost: 4000, label: 'Cards quoted plans that had ended' } },
    { id: 'dispute', who: 'ops', title: 'At the counter: "The card said $12!" The register says $40.', fids: ['card'], win: 'June: Version 2 at 9:14 said $12 cash. We honoured it, and fixed the feed.', lose: 'June: The card says $40 now. Did it ever say $12? Nobody can tell.', payoff: 'Every price dispute was settled from the card\'s own history.',
      needs: [{ e: 'pricecard', flag: 'appendOnly' }, { e: 'priceoption', f: 'quotedCents' }, { no: ['priceoption', 'livePriceId'] }], fix: 'Keep every version of the PriceCard, and copy each price onto its PriceOption as quoted.',
      fail: { rep: 0.04, cost: 6000, label: 'Price disputes nobody could settle' } },
    { id: 'kickback', who: 'legal', title: 'A Medicare patient opens a card with a $10 coupon on it.', fids: ['mfr'], win: 'Lee: The coupon is hidden on Medicare plans, as the law requires.', lose: 'Lee: We offered a copay coupon to a Medicare patient. That is a federal problem.', payoff: 'Coupons only ever reached patients who could legally use them.',
      needs: [{ e: 'program', link: 'drug' }, { e: 'coverage', link: 'plan' }, { e: 'plan', f: 'planType' }], fix: 'Check each ManufacturerProgram against the patient\'s Coverage and its Plan type.' },
    { id: 'swap', who: 'prescriber', title: 'The card suggests a cheaper drug from another class.', fids: ['alts'], win: 'Dr. Okafor: It said "ask your doctor". Rosa asked; I approved it.', lose: 'Dr. Okafor: My patient switched drugs without asking me!', payoff: 'Every switch went through the prescriber.',
      needs: [{ e: 'alternative', link: 'drug' }, { e: 'alternative', f: 'requiresApproval' }], fix: 'An Alternative for the Drug that says when the prescriber must approve.',
      fail: { rep: 0.05, cost: 6000, label: 'Patients switched drugs without their prescriber' } },
    { id: 'pick', who: 'customer', title: 'Rosa taps the pharmacy on her corner.', fids: ['choose'], win: 'Rosa: Sent there. Ready by five.', lose: 'Rosa: Where did my choice go?', payoff: 'Every prescription went to the pharmacy the patient chose.',
      needs: [{ e: 'prescription', link: 'pharmacy' }], fix: 'The Prescription belongs to the chosen Pharmacy.', breaks: 'choose' }
  ],
  presets: { good: 'good', bad: 'bad' },
  validate: { cost: 1200, days: 0.25, one: { cost: 200, days: 0.05 }, fail: { days: 0.25, perItem: 0.05 }, audit: { cost: 400, days: 0.1 } },
  needs: {
    intake: ['prescription', 'patient', 'drug'],
    notify: ['notification', 'patient', 'prescription'],
    card: ['pricecard', 'priceoption', 'pharmacy', 'prescription', 'coverage', 'plan'],
    mfr: ['program', 'drug', 'coverage', 'plan', 'priceoption'],
    alts: ['alternative', 'drug', 'prescriber'],
    choose: ['prescription', 'pharmacy'],
    live: ['pricecard']
  },

  api: {
    epDays: 0.5,
    styles: {
      rest: { name: 'REST', epDays: 0.5 },
      rpc: { name: 'RPC (gRPC)', epDays: 0.3, service: 'PriceCardService', names: { prescription: 'Prescription', pricecard: 'PriceCard', alternative: 'Alternative' } }
    },
    epUpkeep: 0.05,
    resources: { prescription: 'prescriptions', pricecard: 'price-cards', alternative: 'alternatives', drug: 'drugs', pharmacy: 'pharmacies', priceoption: 'options', notification: 'notifications', patient: 'patients' },
    parents: { me: '/me', drug: '/drugs/{id}', prescription: '/prescriptions/{id}' },
    traps: {
      patientId: { penalty: { rep: 0.05, label: 'Prescriptions attached to the wrong patient' }, why: 'The eRx network does not know our patient ids. Matching happens on our side, from the details in the eRx.' },
      priceCents: { penalty: { rep: 0.04, label: 'Patients edited their own prices' }, why: 'Prices come from our pricing sources. A price sent by the client can be faked.' }
    },
    ops: [
      { id: 'receiveRx', from: 'The eRx network', peak: 1, touch: { w: ['prescription'], r: ['patient', 'drug'] }, fid: 'intake', need: 'The eRx network delivers a prescription', read: false, match: [{ res: 'prescription', byId: false }], codes: [202], codeWhy: { 202: 'so the network waits while pricing runs, times out, and sends it again' }, codePenalty: { 202: { rep: 0.02, label: 'The network timed out waiting and resent prescriptions' } }, call: 'POST /prescriptions → 202 Accepted' },
      { id: 'textPatient', from: 'The eRx network', peak: 1, touch: { w: ['notification'], r: ['patient', 'prescription'] }, fid: 'notify', need: 'A new prescription texts the patient a link', read: false, match: [{ res: 'prescription', byId: false }], call: 'POST /prescriptions (the same call starts the text)' },
      { id: 'getCard', peak: 1, touch: { r: ['pricecard', 'priceoption', 'pharmacy'] }, fid: 'card', need: 'Patients open their price card', read: true, own: true, match: [{ res: 'pricecard', byId: true }], call: 'GET /price-cards/{id}' },
      { id: 'coupons', peak: 0.3, touch: { r: ['priceoption', 'program'] }, fid: 'mfr', need: 'Patients see the coupon price they qualify for', read: true, own: true, match: [{ res: 'pricecard', byId: true }], call: 'GET /price-cards/{id} (coupon options included)' },
      { id: 'listAlts', peak: 0.3, touch: { r: ['alternative'] }, fid: 'alts', need: 'Patients see cheaper alternatives', read: true, match: [{ res: 'alternative', parent: 'drug' }], call: 'GET /drugs/{id}/alternatives' },
      { id: 'choosePharmacy', peak: 0.2, touch: { u: ['prescription'], r: ['pharmacy'] }, fid: 'choose', need: 'Patients choose where it is filled', read: false, own: true, match: [{ res: 'prescription', byId: true }], body: ['pharmacyId'], call: 'PATCH /prescriptions/{id} { pharmacyId }' },
      { id: 'liveCard', peak: 0.3, touch: { r: ['pricecard'] }, fid: 'live', need: 'An open card hears about new prices', read: true, own: true, match: [{ res: 'pricecard', byId: true }], call: 'GET /price-cards/{id} (and a push when a new version lands)' }
    ],
    reference: [
      { fid: 'intake', verb: 'POST', res: 'prescription', idem: true, body: ['messageId'], codes: [202, 400, 409] },
      { fid: 'card', verb: 'GET', res: 'pricecard', byId: true, auth: true, rate: true, codes: [200, 401, 404, 429] },
      { fid: 'alts', verb: 'GET', parent: 'drug', res: 'alternative', codes: [200, 404] },
      { fid: 'choose', verb: 'PATCH', res: 'prescription', byId: true, auth: true, idem: true, body: ['pharmacyId'], codes: [200, 401, 404, 409] }
    ],
    bad: [
      { fid: 'intake', verb: 'POST', res: 'prescription', body: ['messageId', 'patientId'], codes: [200] },
      { fid: 'card', verb: 'GET', res: 'pricecard', byId: true, codes: [200] },
      { fid: 'alts', verb: 'GET', parent: 'drug', res: 'alternative', codes: [200] },
      { fid: 'choose', verb: 'GET', res: 'prescription', byId: true, body: ['pharmacyId'], codes: [200] }
    ]
  },
  journeys: [
    { who: 'customer', name: 'Rosa', goal: 'fills a new prescription', steps: ['intake', 'notify', 'card', 'choose|card'], win: 'Got the text, saw $12 at the corner, sent it there.', lose: 'The text came, but the card never opened.', meh: 'It worked. I was not sure who else could see it, though.' },
    { who: 'marketing', name: 'Theo', goal: 'gets a coupon in front of patients', steps: ['intake', 'mfr|card'], win: 'Our $10 copay card showed up on every eligible card.', lose: 'No coupon anywhere.', meh: 'The coupon showed. On every plan? Hmm.' },
    { who: 'ops', name: 'June', goal: 'finds a prescription for a worried patient', steps: ['intake', 'card'], win: 'There it is: priced, card opened at 9:14.', lose: 'The network says it sent it. We have nothing.', meh: 'Found it. Twice.' }
  ],

  grid: { cols: 8, rows: 5 },
  fixed: [
    { id: 'internet', kind: 'internet', c: 0, r: 2 },
    { id: 'partners', kind: 'partners', c: 7, r: 1 },
    { id: 'sms', kind: 'sms', c: 7, r: 3 }
  ],
  shop: ['edge', 'gateway', 'svc-rx', 'svc-card', 'sql', 'nosql', 'cache', 'queue', 'topic', 'worker', 'push', 'monitor'],
  layoutAdds: { live: { items: [['ps', 'push', 2, 0]], roads: [['cd', 'ps'], ['internet', 'ps']] } },
  splitReads: { read: 'card', write: 'intake' },
  designRisks: [],
  quickSpike: { x: 3, hits: ['intake', 'card'], title: 'A busy Monday: 3x the usual prescriptions' },
  incidents: [
    SDT.events.spike({ id: 'monday', tests: 'scale', hits: ['intake', 'card'], affects: ['queue', 'worker', 'svc-rx', 'cache', 'svc-card'], rep: 0.12, hotfix: { label: 'A queue in front of the pricing workers, and a cache for cards', cost: 12000, lag: 3, kind: 'infra', early: 'A queue and a cache in the high-level design' }, title: 'Monday 9 a.m.: every clinic sends at once', icon: 'bolt', atRisk: 30, paths: [{ fid: 'intake', label: 'intake', hint: '(a queue in front of the workers absorbs the rush)' }, { fid: 'card', label: 'card opens', hint: '(a cache and a store that scales out take the load)' }], fix: 'Prescriptions pile up on the queue and drain in seconds; cards open from the cache.' }),
    { id: 'resend', kind: 'works', tests: 'durab', hits: ['intake'], affects: ['gateway', 'svc-rx', 'sql'], rep: 0.1, hotfix: { label: 'Dedupe on the eRx message id: a unique index and an idempotent intake', cost: 10000, lag: 4, kind: 'data', early: 'The Idempotency key tool on the Prescription, and the chip on POST /prescriptions' }, title: 'The network times out and resends 2,000 prescriptions', icon: 'refresh', atRisk: 15, test: ctx => {
        const st = ctx.storyOk('twice'), api = ctx.api.has('receiveRx', 'idem');
        const why = !st && !api ? 'nothing remembers which messages already arrived, so every resend became a second card and a second text' : !st ? 'the API takes the key, but the Prescription has no unique message id to check it against' : 'the Prescription keeps the message id, but intake does not treat a resend as the same request';
        return { ok: st && api, partial: st !== api, why, fix: 'A resend finds the prescription already made and answers 202 again; nothing is priced or texted twice.' };
      } },
    { id: 'slowbenefit', tests: 'latency', hits: ['intake', 'notify'], affects: ['partners', 'queue', 'worker'], rep: 0.08, hotfix: { label: 'Put the pricing on a queue, with a timeout per source', cost: 12000, lag: 4, kind: 'infra', early: 'A queue between intake and the pricing workers' }, title: 'The insurance check slows to 8 seconds', icon: 'clock', atRisk: 15, test: ctx => {
        const m = ctx.ev.metrics.intake;
        if (!m || !m.working) return { ok: true, why: '', fix: '' };
        return { ok: !!m.queued, partial: false, why: 'intake calls the partners while the eRx network waits, so messages time out, get resent, and texts go out late', fix: 'Intake answers 202 at once; the workers wait on the partner, publish a partial card, and add the insurance price as version 2.' };
      } },
    SDT.events.abuse({ id: 'guess', tests: 'security', hits: ['card'], affects: ['gateway', 'svc-card'], rep: 0.12, hotfix: { label: 'Verified sessions and a rate limit on opening cards', cost: 9000, lag: 2, kind: 'infra', early: 'Sign-in and a rate-limit chip on GET /price-cards/{id}, and a gateway in Build' }, title: 'A bot tries thousands of card links', icon: 'bug', atRisk: 14, op: 'getCard', whys: { open: 'the card service is open to the internet with no gateway', noLimit: 'nothing limits how many cards one caller can try', other: 'no gateway to enforce the limit' }, fix: 'The gateway rate-limits card opens; every card needs a verified session.' }),
    SDT.events.stories({ id: 'kickback', when: { gov: 'yes' }, fids: ['mfr'], kind: 'works', hits: ['mfr'], affects: ['worker', 'partners'], rep: 0.1, hotfix: { label: 'Check coupons against the plan type', cost: 14000, lag: 4, kind: 'data', early: 'A Coverage line to a Plan with its plan type' }, title: 'A compliance audit of coupons on Medicare plans', icon: 'shield', atRisk: 14, stories: [{ story: 'kickback', why: 'nothing ties the patient to a plan type, so coupons reached Medicare patients' }], partial: false, fix: 'Each program is checked against the patient\'s coverage: no coupons on government plans.' }),
    SDT.events.availability({ id: 'partnerdown', tests: 'avail', hits: ['card'], affects: ['partners', 'nosql', 'svc-card'], rep: 0.06, hotfix: { label: 'Monitoring, and cards served from the store when a partner is down', cost: 7000, lag: 2, kind: 'infra', early: 'Azure Monitor and a gateway in Build' }, title: 'The coupon partner is down for an hour', icon: 'db', atRisk: 10, fid: 'card', ok: 99.9, partialAt: 99.7, why: 'nobody noticed for ten minutes, and cards waited on the partner instead of showing what they had', fix: 'Cards opened from the store with the prices they had; coupons filled in when the partner came back.' })
  ],
  layouts: {
    full: { items: [['g', 'gateway', 1, 2], ['rx', 'svc-rx', 2, 3], ['rdb', 'sql', 3, 4], ['q', 'queue', 4, 3], ['w', 'worker', 5, 2], ['cd', 'svc-card', 2, 1], ['ca', 'cache', 3, 0], ['cdb', 'nosql', 4, 1], ['m', 'monitor', 1, 4]],
      roads: [['internet', 'g'], ['g', 'rx'], ['g', 'cd'], ['rx', 'rdb'], ['rx', 'q'], ['q', 'w'], ['w', 'partners'], ['w', 'sms'], ['w', 'cdb'], ['cd', 'cdb'], ['cd', 'ca']] },
    sync: { items: [['g', 'gateway', 1, 2], ['rx', 'svc-rx', 2, 3], ['rdb', 'sql', 3, 4], ['w', 'worker', 5, 2], ['cd', 'svc-card', 2, 1], ['ca', 'cache', 3, 0], ['cdb', 'nosql', 4, 1], ['m', 'monitor', 1, 4]],
      roads: [['internet', 'g'], ['g', 'rx'], ['g', 'cd'], ['rx', 'rdb'], ['rx', 'w'], ['w', 'partners'], ['w', 'sms'], ['w', 'cdb'], ['cd', 'cdb'], ['cd', 'ca']] },
    lean: { items: [['g', 'gateway', 1, 2], ['rx', 'svc-rx', 2, 3], ['rdb', 'sql', 3, 4], ['cd', 'svc-card', 2, 1]],
      roads: [['internet', 'g'], ['g', 'rx'], ['g', 'cd'], ['rx', 'rdb'], ['cd', 'rdb'], ['rx', 'partners'], ['rx', 'sms']] },
    exposed: { items: [['rx', 'svc-rx', 2, 3], ['rdb', 'sql', 3, 4], ['cd', 'svc-card', 2, 1], ['cdb', 'sql', 4, 1]],
      roads: [['internet', 'rx'], ['internet', 'cd'], ['rx', 'rdb'], ['cd', 'cdb'], ['rx', 'partners'], ['rx', 'sms']] }
  },
  idealCells: { 'intake|durab': 2, 'intake|scale': 2, 'intake|avail': 2, 'card|latency': 1, 'card|avail': 2, 'card|security': 1 },
  scenarios: [
    { id: 'ideal', name: 'Reference design, 4 engineers', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday', 'resend', 'texts'], layout: 'full', expect: { stars: [3, 3], working: ['intake', 'notify', 'card', 'mfr', 'choose'], onTime: true } },
    { id: 'toomany', name: 'Reference design with one Microservice per requirement (too many)', svcs: 'each', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday', 'resend', 'texts'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'monolith', name: 'Reference design on one Microservice (a monolith)', svcs: 'one', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday', 'resend', 'texts'], layout: 'full', expect: { stars: [1, 2] } },
    { id: 'good', name: 'Good design, a few flaws (pricing called directly, no rate limit)', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday'], layout: 'sync', api: [{ fid: 'intake', verb: 'POST', res: 'prescription', idem: true, body: ['messageId'], codes: [202, 400, 409] }, { fid: 'card', verb: 'GET', res: 'pricecard', byId: true, auth: true, codes: [200, 401, 404] }, { fid: 'choose', verb: 'PATCH', res: 'prescription', byId: true, auth: true, idem: true, body: ['pharmacyId'], codes: [200, 401, 404, 409] }], expect: { stars: [1, 2] } },
    { id: 'bad', name: 'Bad design throughout (a trap feature, drug names in texts, every API shortcut, exposed services)', asked: [], scope: ['intake', 'notify', 'card', 'mfr', 'choose', 'claims'], layout: 'exposed', api: 'bad', model: { notification: { add: ['drugName'] }, prescription: { flags: {} } }, expect: { stars: [0, 0] } },
    { id: 'core', name: 'Core three only', team: 4, scope: ['intake', 'notify', 'card'], asked: ['monday', 'resend'], layout: 'full', expect: { stars: [2, 3], onTime: true } },
    { id: 'badmodel', name: 'No dedupe key, one card overwritten in place', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday'], layout: 'full', model: { prescription: { drop: ['messageId'], flags: {} }, pricecard: { flags: {} } }, expect: { stars: [1, 2] } },
    { id: 'phi', name: 'Reference, but the text names the drug', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday'], layout: 'full', model: { notification: { add: ['drugName'] } }, expect: { stars: [1, 2] } },
    { id: 'badapi', name: 'Every API shortcut taken', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], layout: 'full', api: 'bad', expect: { stars: [0, 1] } },
    { id: 'sync', name: 'Pricing and texts called straight from intake (no queue)', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday'], layout: 'sync', expect: { stars: [1, 2] } },
    { id: 'lean', name: 'Lean: one database, partners called inline', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], layout: 'lean', expect: { stars: [0, 1] } },
    { id: 'exposed', name: 'Services open to the internet', team: 4, scope: ['intake', 'notify', 'card'], layout: 'exposed', expect: { stars: [0, 1] } },
    { id: 'alts', name: 'Reference plus alternatives', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose', 'alts'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'live', name: 'Reference plus live prices (Web PubSub)', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose', 'live'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'trap', name: 'Plus adjudicating the claim', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose', 'claims'], layout: 'full', expect: { stars: [0, 2] } },
    { id: 'small', name: 'Reference design, starting team of 4, nothing asked', scope: ['intake', 'notify', 'card', 'mfr', 'choose'], layout: 'full', expect: { stars: [2, 3] } },
    { id: 'later', name: 'Commercial plans only world: coupons with no audit', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday', 'resend'], layout: 'full', world: { gov: 'later' }, expect: { stars: [3, 3] } },
    { id: 'gentle', name: 'Gentle Monday world: reference design', team: 4, scope: ['intake', 'notify', 'card', 'mfr', 'choose'], asked: ['gov', 'monday', 'resend'], layout: 'full', world: { rush: 'small' }, expect: { stars: [3, 3] } },
    { id: 'sink', name: 'Everything above the line', scope: 'all', layout: 'full', expect: { stars: [0, 1] } },
    { id: 'empty', name: 'Fresh start (no choices)', fresh: true, expect: {} }
  ],
  coach: {
    scope: 'Core requirements: when a prescriber sends an eRx, the patient gets a text within seconds with a secure link to a price card; the card shows nearby pharmacies with insurance, cash and manufacturer-coupon prices and the best price at each; it shows clinically appropriate alternatives; the patient picks a pharmacy. Out of scope, said out loud: adjudicating the claim, payment, the prescriber\'s EHR screen, prior authorization, refills.',
    invest: 'Text within 10 s p95 and a card that opens in under 1 s (it is precomputed). Never drop an eRx: durable intake, at-least-once processing, dedupe on the SCRIPT message id. Prices are estimates with an "as of" time and source. No drug name or other PHI in texts; the link needs verification; every view is audited. No manufacturer coupons on Medicare or Medicaid. 99.9% for intake and card reads, degrading to a partial card when a price source is down.',
    model: 'Actors: Patient (maybe new to us), Prescriber, Pharmacy. Things: Drug, ManufacturerProgram (versioned rules), Alternative. Process: Prescription (received, priced, routed; unique on the eRx message id). Evidence: PriceCard (versioned snapshot), PriceOption (source, amount, conditions), Notification (no PHI). Link: Coverage between Patient and Plan, with effective dates.',
    api: 'POST /v1/erx/messages → 202, idempotent on the SCRIPT message id. POST /price-cards/{id}/verify with a one-time code and date of birth; GET /price-cards/{id} returns the card with options, alternatives, status (partial or complete), version and asOf; an SSE stream of new versions; POST /prescriptions/{id}/selection with an Idempotency-Key. Internally: RxReceived → PatientMatched → CoverageResolved → PriceCardReady → PriceCardUpdated → NotificationSent on Service Bus topics.',
    build: 'eRx intake behind APIM writes the prescription and an outbox row in one transaction, then hands off on Service Bus. Durable Functions fan out to the cash price store, the benefit check, manufacturer rules and alternatives, each with its own timeout; the card (Cosmos DB, keyed by card id) is written as version 1 the moment pharmacies and cash prices are ready, and later sources add versions. A notification worker sends a PHI-free text through Azure Communication Services. The patient app reads the card through APIM, with Redis in front.',
    launch: 'Deep dives here: making "immediately" real with partial cards and a latency budget, dedupe so a resend never becomes two cards, no PHI in texts and verification on open, coupons and government plans, and degrading when a partner is down.'
  },
  briefs: {
    model: { who: 'ops', text: 'What does a prescription need to remember, and what must we be able to prove we showed?' },
    build: { who: 'eng3', text: 'Intake takes the eRx and hands off; workers do the slow pricing. Place, then road it up.' }
  },
  ceo: {
    scope: ['Pick what ships on launch day. Everything else waits for phase two.', 'A price card, fast and private. Every card costs days.'],
    invest: ['We cannot afford everything. Where does it hurt the patient most if it breaks?'],
    model: ['What does a prescription need to remember?'],
    api: ['The eRx network and the patient app only see the API. Make it safe to retry.'],
    build: ['Time to build. Every building costs money.'],
    launch: ['Monday, 9 a.m. Here they come...']
  }
});
