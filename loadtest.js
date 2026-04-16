const autocannon = require('autocannon');
const path = require('path');

const main = async () => {
  const instance = await autocannon({
    url: 'http://localhost:80',
    connections: 1000, // 1000 concurrent connections
    duration: 10,      // 10 seconds
    title: 'API Gateway Load Test',
    finish: (res) => {
      console.log('Load test finished.');
      console.log('Results:', res);
    }
  });

  // You can control the autocannon instance, e.g., to stop it manually
  // setTimeout(() => instance.stop(), 15000);
};

main().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
