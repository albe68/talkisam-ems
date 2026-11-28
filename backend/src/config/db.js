const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

async function connectWithDnsFallback(uri) {
  try {
    return await mongoose.connect(uri);
  } catch (err) {
    const isSrvLookupFailure =
      String(uri).startsWith('mongodb+srv://') &&
      err.syscall === 'querySrv' &&
      (err.code === 'ECONNREFUSED' || err.code === 'ETIMEOUT');

    if (!isSrvLookupFailure) {
      throw err;
    }

    // Node's c-ares resolver can fail SRV lookups on some Windows/ISP DNS setups; retry with public DNS
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    return mongoose.connect(uri);
  }
}

async function connectDB(uri = env.DB_URL) {
  mongoose.set('strictQuery', true);
  const conn = await connectWithDnsFallback(uri);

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
