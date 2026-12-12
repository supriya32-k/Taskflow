import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';

async function bootstrap() {
  validateEnv();
  await connectDB();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`TaskFlow Backend API running on port ${env.port}`);
    console.log(`TaskFlow MCP Streamable HTTP endpoint mounted at /mcp`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start TaskFlow backend:', err);
  process.exit(1);
});
