/* Hello Interview: the framework this game is based on. We are not Hello
   Interview and not affiliated with them; we credit them by name and link to
   their own pages. Step guidance below is our paraphrase of their delivery
   framework, used in Interview prep (Study) and wherever a step names its HI
   term. Keep it short, and link to the source rather than restating it. */
(function () {
  const site = 'https://www.hellointerview.com';
  SDT.HI = {
    name: 'Hello Interview',
    site,
    youtube: 'https://www.youtube.com/@hello_interview',
    framework: site + '/learn/system-design/in-a-hurry/delivery',
    /* What the step is for, how long it gets in a real interview, and where to read more. */
    steps: {
      scope: { term: 'Functional requirements', time: 'about 5 minutes for all requirements', text: 'The core features, each said as "Users should be able to…". Ask clarifying questions first, keep the top 3 or so, and say out loud what is out of scope (below the line).', link: site + '/learn/system-design/in-a-hurry/delivery' },
      invest: { term: 'Non-functional requirements', time: 'shares the 5 minutes with functional', text: 'The qualities the system must have, each said as "The system should…" and quantified where you can (p99 under 200 ms, 99.9% uptime). Pick the 3 to 5 that matter for this system: read-heavy or write-heavy, consistency or availability, the peak it must survive.', link: site + '/learn/system-design/in-a-hurry/delivery' },
      model: { term: 'Core entities', time: 'about 2 minutes', text: 'A short list of the things the system stores and returns. Start with the list; fields come later, as the design needs them. (The game goes deeper here than an interview would.)', link: site + '/learn/system-design/in-a-hurry/delivery' },
      api: { term: 'API', time: 'about 5 minutes', text: 'One or more endpoints for each functional requirement. REST by default, with plural nouns for resources; take the user from the auth token, never the request body.', link: site + '/learn/system-design/core-concepts/api-design' },
      build: { term: 'High-level design and deep dives', time: 'about 10-15 minutes, then about 10 for deep dives', text: 'Build the design one endpoint at a time, walking each request from the client through your services to the data. Then go deep: revisit each non-functional requirement and fix where the design falls short (scaling, caching, failures).', link: site + '/learn/system-design/in-a-hurry/delivery' },
      launch: { term: 'Deep dives, tested live', time: 'stands in for the deep-dive questions', text: 'Each launch-day event pushes on a requirement. In an interview, this is the talk about bottlenecks, failures and scale that follows the high-level design.', link: site + '/learn/system-design/in-a-hurry/delivery' }
    },
    /* Study notes: what interviewers listen for, the usual mistakes, and the
       codex concepts that come up at each step. Our summary, not HI's text. */
    notes: {
      scope: { look: ['Clarifying questions before you commit to anything', 'The 3 or so core features, each said as "Users should be able to…"', 'What is out of scope, said out loud (below the line)'], mistakes: ['Listing every feature you can think of', 'Jumping to databases before agreeing what the system does', 'Asking questions whose answers would not change the design'], concepts: [] },
      invest: { look: ['Qualities said as "The system should…"', 'Numbers: latency targets, uptime, the size of the peak', 'The trade-off that shapes this system: consistency or availability, reads or writes'], mistakes: ['A wish list ("scalable, fast, available") with no numbers', 'Strong consistency everywhere, even where stale data is fine', 'Missing the one requirement that drives the design, like a viral peak or a hot item'], concepts: ['strong-consistency', 'eventual-consistency', 'rate-limiting'] },
      model: { look: ['A short list of the things the system stores', 'How they relate, in a sentence each', 'Fields only where the design depends on them'], mistakes: ['Minutes spent on every column', 'Missing the entity that records events (clicks, payment attempts)', 'Modelling things no requirement needs'], concepts: ['unique-key', 'append-only', 'optimistic-concurrency'] },
      api: { look: ['Every functional requirement reaches an endpoint', 'Plural nouns for resources and the right HTTP verbs', 'The user taken from the auth token, not the request body'], mistakes: ['Verbs in paths (/createLink)', 'A userId passed in the body', 'Lists with no pagination'], concepts: ['rest-vs-rpc', 'http-redirects', 'cursor-pagination', 'idempotency'] },
      build: { look: ['A simple design that meets every functional requirement first', 'Each request walked from the client to the data, out loud', 'Deep dives tied to the non-functional requirements: caching, scaling, failure'], mistakes: ['Every box drawn up front (over-engineering)', 'A component you cannot justify from a requirement', 'No time left for deep dives'], concepts: ['cache-aside', 'cdn', 'read-replica', 'queue', 'rate-limiting', 'consistent-hashing'] },
      launch: { look: ['What breaks first, and what you would change', 'What still works while one part is down'], mistakes: ['Assuming components never fail', '"Add more servers" without naming the bottleneck'], concepts: ['circuit-breaker', 'hot-key', 'idempotency'] }
    }
  };
})();
