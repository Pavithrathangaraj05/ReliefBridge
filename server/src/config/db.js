const mongoose = require('mongoose');
const env = require('./env');

let transactionsSupported = false;

async function detectReplicaSetSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    transactionsSupported = false;
  }
  return transactionsSupported;
}

async function connectDB(uri = env.mongodbUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  await mongoose.connect(uri, {
    autoIndex: true,
  });
  await detectReplicaSetSupport();
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  transactionsSupported = false;
}

function isTransactionSupported() {
  return transactionsSupported;
}

/**
 * Runs an operation inside a MongoDB transaction when connected to a replica set or mongos.
 * Falls back to direct execution (relying on atomic conditional updates) on standalone MongoDB.
 */
async function runInTransaction(work) {
  if (!transactionsSupported) {
    return work(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  detectReplicaSetSupport,
  isTransactionSupported,
  runInTransaction,
};
