const mongoose = require('mongoose');
const env = require('./env');

async function connectDB(uri = env.DB_URL) {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);

  if (env.NODE_ENV !== 'test') {
    console.log(
      `[DB] MongoDB connected -> host=${conn.connection.host}, db=${conn.connection.name}`
    );
    mongoose.connection.on('error', (err) => {
      console.error('[DB] MongoDB error:', err.message);
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('[DB] MongoDB disconnected');
    });
  }

  return mongoose.connection;
}

module.exports = { connectDB };
