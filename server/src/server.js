const env = require('./config/env');
const { connectDB, isTransactionSupported } = require('./config/db');
const app = require('./app');

async function startServer() {
  try {
    await connectDB();
    console.info(
      `[ReliefBridge] MongoDB connected (transactions=${isTransactionSupported() ? 'replica-set' : 'atomic-fallback'})`
    );
    app.listen(env.port, () => {
      console.info(`[ReliefBridge] Server listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[ReliefBridge] Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
