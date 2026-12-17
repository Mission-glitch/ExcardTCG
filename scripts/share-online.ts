// Starts the Excard game server (serving dist/ + /ws) and opens a free public
// Cloudflare Tunnel URL so friends from anywhere can play in their browser.
import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const PORT = 8788;

function findCloudflared(): string {
  const candidates = [
    'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
    'C:\\Program Files\\cloudflared\\cloudflared.exe',
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return 'cloudflared';
}

console.log('======================================================');
console.log('  EXCARD - Online Share Launcher');
console.log('======================================================');
console.log('[1/3] Building latest game files...');

execSync('npm run build', { stdio: 'inherit' });

console.log(`[2/3] Starting game server on port ${PORT}...`);
const serverProc = spawn('cmd.exe', ['/c', 'npx', 'tsx', 'server/index.ts'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: String(PORT) },
});

console.log('[3/3] Creating public internet link (please wait 3-5 sec)...');
const cfBin = findCloudflared();
const tunnelProc = spawn(cfBin, ['tunnel', '--url', `http://127.0.0.1:${PORT}`], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

let linkFound = false;

function scanForUrl(chunk: Buffer) {
  const text = chunk.toString();
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (match && !linkFound) {
    linkFound = true;
    const url = match[0];

    // Copy link to Windows clipboard automatically
    try {
      execSync(`echo ${url}| clip`, { shell: 'cmd.exe' });
    } catch {
      /* ignore clipboard errors */
    }

    console.log('');
    console.log('======================================================');
    console.log('  READY! Send this link to your friend:');
    console.log('');
    console.log(`  >>>  ${url}  <<<`);
    console.log('');
    console.log('  (Link copied to clipboard! Press Ctrl+V to paste.)');
    console.log('  Keep this black window OPEN while playing.');
    console.log('  Close this window when you finish playing.');
    console.log('======================================================');
    console.log('');

    // Open the link in the default browser for the host too
    if (!process.env.NO_OPEN) {
      try {
        spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true });
      } catch {
        /* ignore */
      }
    }
  }
}

tunnelProc.stdout.on('data', scanForUrl);
tunnelProc.stderr.on('data', scanForUrl);

tunnelProc.on('error', (err) => {
  console.error('Could not start cloudflared:', err.message);
  console.error('Please install Cloudflare Tunnel (cloudflared) and try again.');
  shutdown();
});

function shutdown() {
  try {
    tunnelProc.kill();
  } catch {
    /* ignore */
  }
  try {
    serverProc.kill();
  } catch {
    /* ignore */
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
serverProc.on('exit', () => shutdown());
