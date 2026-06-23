const dns = require('dns');

dns.resolveSrv(
  '_mongodb._tcp.cluster0.b890wyo.mongodb.net',
  (err, records) => {
    console.log('err:', err);
    console.log('records:', records);
  }
);

dns.lookup(
  "ac-gh6fg6i-shard-00-00.b890wyo.mongodb.net",
  (err, address) => {
    console.log(err);
    console.log(address);
  }
);