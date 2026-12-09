/* Stack skins: names (and optional stat tweaks) for each component kind.
   Add AWS or another stack by defining another skin with the same keys. */
(function () {
  SDT.define('skin', 'azure', {
    name: 'Azure',
    names: {
      internet: { name: 'Client' },
      payment: { name: 'Payment provider', short: 'Payments' },
      edge: { name: 'Front Door + WAF', short: 'Front Door' },
      gateway: { name: 'API Management', short: 'APIM' },
      svc: { name: 'Microservice (App Service)', short: 'Microservice' },
      'svc-catalog': { name: 'Catalog service (App Service)', short: 'Catalog svc' },
      'svc-cart': { name: 'Cart service (App Service)', short: 'Cart svc' },
      'svc-order': { name: 'Order service (App Service)', short: 'Order svc' },
      'svc-link': { name: 'Link service (App Service)', short: 'Link svc' },
      sql: { name: 'Azure SQL', short: 'Azure SQL' },
      nosql: { name: 'Cosmos DB', short: 'Cosmos DB' },
      searchidx: { name: 'Azure AI Search', short: 'AI Search' },
      cache: { name: 'Azure Cache for Redis', short: 'Redis' },
      queue: { name: 'Service Bus queue', short: 'Service Bus' },
      topic: { name: 'Service Bus topic', short: 'SB topic' },
      worker: { name: 'Azure Functions', short: 'Functions' },
      monitor: { name: 'Azure Monitor', short: 'Monitor' },
      'svc-file': { name: 'File service (App Service)', short: 'File svc' },
      blob: { name: 'Azure Blob Storage', short: 'Blob Storage' },
      push: { name: 'Azure Web PubSub', short: 'Web PubSub' },
      partners: { name: 'Price partners (benefit check, manufacturer programs)', short: 'Price partners' },
      sms: { name: 'Azure Communication Services (SMS)', short: 'ACS texts' },
      'svc-rx': { name: 'Rx intake service (App Service)', short: 'Rx intake' },
      'svc-card': { name: 'Price card service (App Service)', short: 'Price cards' },
      'svc-api': { name: 'Forecast API (App Service)', short: 'Forecast API' },
      'svc-rules': { name: 'Rules service (App Service)', short: 'Rules svc' },
      'svc-notify': { name: 'Notification service (App Service)', short: 'Notify svc' },
      'svc-post': { name: 'Post service (App Service)', short: 'Post svc' },
      'svc-feed': { name: 'Feed service (App Service)', short: 'Feed svc' },
      'svc-chat': { name: 'Chat service (App Service)', short: 'Chat svc' },
      'svc-place': { name: 'Places service (App Service)', short: 'Places svc' },
      email: { name: 'Azure Communication Services Email', short: 'ACS email' },
      pushnet: { name: 'Apple and Google push (APNs, FCM)', short: 'APNs / FCM' }
    },
    stats: {}
  });
  /* Example for later (names only, stats to be checked against current AWS docs):
  SDT.define('skin', 'aws', { name: 'AWS', names: { edge: { name: 'CloudFront + WAF' }, gateway: { name: 'API Gateway' },
    sql: { name: 'Aurora' }, nosql: { name: 'DynamoDB' }, searchidx: { name: 'OpenSearch' }, cache: { name: 'ElastiCache' },
    queue: { name: 'SQS' }, monitor: { name: 'CloudWatch' } }, stats: {} }); */
})();
