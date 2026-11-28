const env = require('./config/env');
const { connectDB } = require('./config/db');
const { seedInitialData } = require('./seeds/seedInitialData');
const app = require('./app');

async function startServer() {
  await connectDB();
  const seedResult = await seedInitialData();
  if (seedResult.seededAdmin) {
    console.log(`Seeded initial Super Admin: ${seedResult.email}`);
  }

  app.listen(env.PORT, () => {
    console.log(`EMS Backend running on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
