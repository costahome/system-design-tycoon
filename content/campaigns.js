/* Campaigns: separate ladders of levels, each with its own look.
   A level joins one with `campaign: 'rx'` (no campaign means the main game).
   Fields: name, short, icon, tagline, order; `art` (an artTheme id) and `chars`
   (a character pack id) restyle the city, rooms and people while one of its
   levels is played; `ladder` is the planned progression, one entry per slot:
   { id } for a built level, { title, learn } for one still being made.
   Unbuilt slots show as "Coming soon" with their topic, so the progression is
   visible before every level exists. */
(function () {
  const C = (id, d) => SDT.define('campaign', id, d);
  C('main', {
    name: 'Main game', short: 'Main', order: 1, icon: 'store',
    tagline: 'One new idea per level, from a link shortener to a sneaker empire.',
    ladder: [
      { id: 'links-1' },
      { id: 'files-1' },
      { id: 'limits-1' },
      { id: 'notify-1' },
      { id: 'feed-1' },
      { id: 'chat-1' },
      { id: 'places-1' },
      { title: 'Job scheduler', learn: 'Timers at scale, leases, exactly-once runs' },
      { title: 'Web crawler', learn: 'Frontier queues, politeness, dedupe' },
      { title: 'Ad click counts', learn: 'Streams, windows, idempotent counting' },
      { title: 'Top K', learn: 'Heavy hitters, approximate counting' },
      { title: 'Code judge', learn: 'Sandboxed workers, queues of untrusted code' },
      { title: 'Video', learn: 'Transcoding pipelines, adaptive streaming, CDNs' },
      { title: 'Shared docs', learn: 'Real-time collaboration, operational transforms' },
      { title: 'Ride hailing', learn: 'Location streams, matching, contention' },
      { title: 'Tickets', learn: 'Seat holds, waiting rooms, search' },
      { title: 'Auctions', learn: 'Bids under contention, ordering, closing on time' },
      { title: 'Payments', learn: 'Ledgers, idempotency, reconciliation' },
      { id: 'sneakers-1' }
    ]
  });
  C('rx', {
    name: 'Prescryptive', short: 'Prescryptive', order: 2, icon: 'pill', art: 'rx', chars: 'rx',
    tagline: 'Pharmacy systems: prescriptions, prices, claims and partners. Privacy and compliance come with every one.',
    ladder: [
      { id: 'rx-1' },
      { title: 'Direct-to-patient ordering', learn: 'Order state machines, pharmacy routing, payments' },
      { title: 'Partner integration hub', learn: 'Adapters, retries, contract tests, back-pressure' },
      { title: 'Claims adjudication', learn: 'Sub-second rules engines, idempotent claims, audit' },
      { title: 'AI cash pricing', learn: 'Model serving, guardrails, explainable prices' }
    ]
  });
  C('helix', {
    name: 'Helix', short: 'Helix', order: 3, icon: 'gear',
    tagline: 'Test fleets at scale: liveness, distributed runs, provisioning, images and an SLA-aware autoscaler.',
    ladder: [
      { title: 'Fleet liveness monitoring', learn: 'Heartbeats, failure detection, alert storms' },
      { title: 'Distributed test execution', learn: 'Work queues, leases, sharding, flaky retries' },
      { title: 'Config-as-code provisioning', learn: 'Desired state, drift, safe rollouts' },
      { title: 'Machine image pipeline', learn: 'Build pipelines, artifact caches, promotion' },
      { title: 'SLA-aware autoscaler', learn: 'Forecasts, warm pools, cost against deadlines' }
    ]
  });

  /* The campaign a level belongs to, and the one whose look applies right now.
     SDT.noCamp switches the look off (option previews show the plain packs). */
  SDT.campaignOf = L => SDT.get('campaign', (L && L.campaign) || 'main') || SDT.get('campaign', 'main');
  SDT.campaignNow = () => SDT.noCamp ? SDT.get('campaign', 'main') : SDT.campaignOf((SDT.ui && SDT.ui.L && SDT.ui.L.id === SDT.config.level) ? SDT.ui.L : SDT.get('level', SDT.config.level));
  SDT.campaigns = () => SDT.all('campaign').slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  /* Slot of a level in its campaign's ladder (1-based), or null when the ladder does not list it. */
  SDT.slotOf = L => { const c = SDT.campaignOf(L), k = (c.ladder || []).findIndex(x => x.id === L.id); return k < 0 ? null : k + 1; };
})();
