/**
 * Runs the backend against a local in-memory MongoDB (no Atlas account needed).
 * Start: npx tsx src/devWithMemoryMongo.ts
 * Keeps running until Ctrl+C.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import { spawn, ChildProcess } from 'child_process';

const children: ChildProcess[] = [];

function run(name: string, cmd: string, args: string[], extraEnv: Record<string, string>): Promise<number | null> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: process.cwd(),
      env: { ...process.env, ...extraEnv },
      shell: true,
      stdio: 'inherit',
      windowsHide: true,
    });
    children.push(child);
    child.on('exit', (code) => resolve(code));
    child.on('error', () => resolve(1));
  });
}

async function main() {
  console.log('Starting in-memory MongoDB...');
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  console.log(`In-memory MongoDB ready: ${uri}`);

  const env = { MONGODB_URI: uri, PORT: process.env.PORT || '5000' };

  console.log('\nSeeding database...');
  const seedCode = await run('seed', 'npx', ['tsx', 'src/seed.ts'], env);
  if (seedCode !== 0) {
    console.error('Seed failed, aborting.');
    await mongod.stop();
    process.exit(1);
  }

  console.log('\nStarting backend server on port ' + env.PORT + '...');
  const serverCode = await run('server', 'npx', ['tsx', 'src/server.ts'], env);

  await mongod.stop();
  process.exit(serverCode ?? 0);
}

const shutdown = async () => {
  for (const c of children) {
    try { c.kill(); } catch {}
  }
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
