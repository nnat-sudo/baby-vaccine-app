#!/usr/bin/env node
/**
 * VacciTrack Auto-Deploy Script
 * ─────────────────────────────
 * Guides you through creating all free accounts and deploys everything automatically.
 * Run: node scripts/deploy.js
 */

const { execSync, spawn } = require('child_process');
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const https = require('https');

// ── Colors ────────────────────────────────────────────────────────────────────
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m',
  blue: '\x1b[34m', magenta: '\x1b[35m', cyan: '\x1b[36m', white: '\x1b[37m',
  bgGreen: '\x1b[42m', bgBlue: '\x1b[44m',
};
const log   = (msg)       => console.log(`${c.white}${msg}${c.reset}`);
const ok    = (msg)       => console.log(`${c.green}✅ ${msg}${c.reset}`);
const warn  = (msg)       => console.log(`${c.yellow}⚠️  ${msg}${c.reset}`);
const error = (msg)       => console.log(`${c.red}❌ ${msg}${c.reset}`);
const info  = (msg)       => console.log(`${c.cyan}ℹ️  ${msg}${c.reset}`);
const step  = (n, msg)    => console.log(`\n${c.bgBlue}${c.bold} STEP ${n} ${c.reset} ${c.bold}${msg}${c.reset}`);
const title = (msg)       => console.log(`\n${c.magenta}${c.bold}${'─'.repeat(60)}${c.reset}\n${c.magenta}${c.bold}  ${msg}${c.reset}\n${c.magenta}${c.bold}${'─'.repeat(60)}${c.reset}`);
const link  = (url)       => console.log(`  ${c.cyan}${c.bold}👉 ${url}${c.reset}`);

// ── Input helpers ─────────────────────────────────────────────────────────────
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(`${c.yellow}  ? ${q}${c.reset} `, res));
const askSecret = (q) => new Promise((res) => {
  process.stdout.write(`${c.yellow}  ? ${q}${c.reset} `);
  let val = '';
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', function handler(ch) {
    if (ch === '\r' || ch === '\n') {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener('data', handler);
      process.stdout.write('\n');
      res(val);
    } else if (ch === '\u0003') {
      process.exit();
    } else if (ch === '\u007f') {
      val = val.slice(0, -1);
    } else {
      val += ch;
      process.stdout.write('*');
    }
  });
});
const confirm = async (q) => {
  const a = await ask(`${q} (y/n)`);
  return a.trim().toLowerCase() === 'y';
};
const pause = (msg = 'Press ENTER when done...') =>
  new Promise((res) => rl.question(`\n  ${c.green}${msg}${c.reset} `, res));

// ── Exec helpers ──────────────────────────────────────────────────────────────
function run(cmd, opts = {}) {
  try {
    return execSync(cmd, { stdio: opts.silent ? 'pipe' : 'inherit', encoding: 'utf8', ...opts });
  } catch (e) {
    if (!opts.ignoreError) throw e;
    return null;
  }
}
function runSilent(cmd) {
  return run(cmd, { silent: true, ignoreError: true });
}
function commandExists(cmd) {
  return !!runSilent(`which ${cmd}`);
}

// ── State file (so we can resume if interrupted) ──────────────────────────────
const STATE_FILE = path.join(__dirname, '.deploy-state.json');
function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
}
function saveState(s) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}

// ─────────────────────────────────────────────────────────────────────────────
async function main() {
  title('🍼 VacciTrack Auto-Deploy');
  log('\nThis script will:');
  log('  1. Check prerequisites (Git, Node.js, npm)');
  log('  2. Guide you to create free accounts (Firebase, Supabase, Render, GitHub)');
  log('  3. Collect your credentials');
  log('  4. Set up the database automatically');
  log('  5. Push code to GitHub');
  log('  6. Deploy to Render via API');
  log('\n  Total time: ~15 minutes');
  log(`  Cost: ${c.green}${c.bold}$0/month${c.reset}\n`);

  const go = await confirm('Ready to start?');
  if (!go) { log('Cancelled.'); process.exit(0); }

  const state = loadState();

  // ── STEP 1: Prerequisites ────────────────────────────────────────────────
  step(1, 'Check Prerequisites');

  const checks = [
    { cmd: 'node', flag: '--version', name: 'Node.js', install: 'https://nodejs.org' },
    { cmd: 'npm',  flag: '--version', name: 'npm',     install: 'https://nodejs.org' },
    { cmd: 'git',  flag: '--version', name: 'Git',     install: 'https://git-scm.com' },
  ];

  let allGood = true;
  for (const c_ of checks) {
    const v = runSilent(`${c_.cmd} ${c_.flag}`)?.trim();
    if (v) { ok(`${c_.name} found: ${v}`); }
    else   { error(`${c_.name} not found. Install from ${c_.install}`); allGood = false; }
  }

  if (!allGood) {
    error('Please install missing tools and re-run this script.');
    process.exit(1);
  }

  // ── STEP 2: Firebase ─────────────────────────────────────────────────────
  step(2, 'Firebase — Free Auth & Push Notifications');

  if (!state.firebaseServiceAccount) {
    log('\nFirebase handles login (Google, LINE) and push notifications.');
    log('It\'s completely free for our usage.\n');

    if (!await confirm('Do you already have a Firebase project for VacciTrack?')) {
      log('\nLet\'s create one:\n');
      log('  1. Open this link:');
      link('https://console.firebase.google.com');
      log('  2. Click "Add project"');
      log('  3. Name it: vaccitrack');
      log('  4. Disable Google Analytics (not needed)');
      log('  5. Click "Create project"');
      log('  6. Left menu → Build → Authentication → Get started');
      log('  7. Sign-in method tab → Enable "Google" → Save');
      await pause('Done creating Firebase project? Press ENTER...');
    }

    log('\nNow get the Service Account key:\n');
    log('  1. Click the ⚙️ gear icon → Project Settings');
    log('  2. Click "Service accounts" tab');
    log('  3. Click "Generate new private key"');
    log('  4. Click "Generate key" → a JSON file downloads');
    await pause('Downloaded the JSON file? Press ENTER...');

    log('\nPaste the path to your downloaded JSON file:');
    log('  (e.g. /Users/you/Downloads/vaccitrack-firebase-adminsdk-xxx.json)\n');
    let jsonPath = '';
    while (!jsonPath) {
      jsonPath = (await ask('Path to firebase JSON file:')).trim().replace(/^['"]|['"]$/g, '');
      if (!fs.existsSync(jsonPath)) {
        warn(`File not found: ${jsonPath}`);
        jsonPath = '';
      }
    }
    try {
      const raw = fs.readFileSync(jsonPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed.type || parsed.type !== 'service_account') {
        error('This doesn\'t look like a Firebase service account JSON.');
        process.exit(1);
      }
      state.firebaseServiceAccount = JSON.stringify(parsed);
      saveState(state);
      ok('Firebase service account loaded!');
    } catch (e) {
      error('Could not read/parse the JSON file: ' + e.message);
      process.exit(1);
    }
  } else {
    ok('Firebase service account already saved (resuming)');
  }

  // Extract project info
  const fbJson = JSON.parse(state.firebaseServiceAccount);
  state.firebaseProjectId = fbJson.project_id;
  saveState(state);
  info(`Firebase project: ${state.firebaseProjectId}`);

  // ── STEP 3: Supabase ─────────────────────────────────────────────────────
  step(3, 'Supabase — Free PostgreSQL Database');

  if (!state.databaseUrl) {
    log('\nSupabase gives you a free PostgreSQL database (500 MB).\n');

    if (!await confirm('Do you already have a Supabase account?')) {
      log('\nSign up for free:\n');
      link('https://supabase.com');
      log('  → Click "Start your project" → Sign up with GitHub (easiest)');
      await pause('Signed up? Press ENTER...');
    }

    log('\nCreate a new Supabase project:\n');
    log('  1. Click "New project"');
    log('  2. Name: vaccitrack');
    log('  3. Database Password: choose a strong password (SAVE IT!)');
    log('  4. Region: Southeast Asia (Singapore)');
    log('  5. Click "Create new project" — wait ~2 min for setup');
    await pause('Project created? Press ENTER...');

    log('\nGet your database connection string:\n');
    log('  1. Left sidebar → ⚙️ Project Settings');
    log('  2. Click "Database" in the menu');
    log('  3. Scroll to "Connection string"');
    log('  4. Select the "URI" tab');
    log('  5. Copy the string (it starts with postgresql://postgres:...)');
    log('  6. Replace [YOUR-PASSWORD] with your actual password\n');

    let dbUrl = '';
    while (!dbUrl.startsWith('postgresql://') && !dbUrl.startsWith('postgres://')) {
      dbUrl = (await ask('Paste your Supabase connection string:')).trim();
      if (!dbUrl.startsWith('postgresql://') && !dbUrl.startsWith('postgres://')) {
        warn('Should start with postgresql:// — try again');
      }
    }
    state.databaseUrl = dbUrl;
    saveState(state);
    ok('Database URL saved!');
  } else {
    ok('Database URL already saved (resuming)');
  }

  // ── STEP 3b: Run Migration ────────────────────────────────────────────────
  if (!state.migrationDone) {
    log('\nRunning database migration on Supabase...');
    try {
      // Write temp .env
      const envContent = `DATABASE_URL=${state.databaseUrl}\nNODE_ENV=production\n`;
      fs.writeFileSync(path.join(__dirname, '..', '.env'), envContent);

      // Install deps if needed
      if (!fs.existsSync(path.join(__dirname, '..', 'node_modules'))) {
        log('Installing npm packages...');
        run('npm install', { cwd: path.join(__dirname, '..') });
      }

      run('node scripts/migrate.js', { cwd: path.join(__dirname, '..') });
      state.migrationDone = true;
      saveState(state);
      ok('Database tables created!');
    } catch (e) {
      error('Migration failed: ' + e.message);
      warn('Check your DATABASE_URL and try again.');
      process.exit(1);
    }
  } else {
    ok('Database migration already done (resuming)');
  }

  // ── STEP 4: GitHub ───────────────────────────────────────────────────────
  step(4, 'GitHub — Host Your Code');

  if (!state.githubRepo) {
    log('\nRender deploys directly from GitHub. We need to push your code there.\n');

    if (!await confirm('Do you already have a GitHub account?')) {
      log('\nSign up for free:\n');
      link('https://github.com/signup');
      await pause('Signed up? Press ENTER...');
    }

    // Check git config
    const gitUser = runSilent('git config --global user.email')?.trim();
    if (!gitUser) {
      log('\nSet up your git identity:');
      const gitEmail = await ask('Your GitHub email:');
      const gitName  = await ask('Your name:');
      run(`git config --global user.email "${gitEmail}"`);
      run(`git config --global user.name "${gitName}"`);
    }

    log('\nCreate a new GitHub repository:\n');
    link('https://github.com/new');
    log('  1. Repository name: vaccitrack-backend');
    log('  2. Set to Public or Private (either works)');
    log('  3. Do NOT initialize with README');
    log('  4. Click "Create repository"');
    log('  5. Copy the repo URL (e.g. https://github.com/YOUR_USER/vaccitrack-backend.git)');
    await pause('Repository created? Press ENTER...');

    let repoUrl = '';
    while (!repoUrl.includes('github.com')) {
      repoUrl = (await ask('Paste your GitHub repo URL:')).trim();
      if (!repoUrl.includes('github.com')) warn('Should be a github.com URL — try again');
    }
    state.githubRepo = repoUrl;
    saveState(state);

    // Init and push
    const projectDir = path.join(__dirname, '..');
    log('\nPushing code to GitHub...');
    try {
      const isGitRepo = fs.existsSync(path.join(projectDir, '.git'));
      if (!isGitRepo) run('git init', { cwd: projectDir });

      // Write .env.example with actual values (not secrets)
      run('git add -A', { cwd: projectDir });
      run('git commit -m "VacciTrack backend initial commit" --allow-empty', { cwd: projectDir });
      run(`git remote remove origin`, { cwd: projectDir, ignoreError: true });
      run(`git remote add origin ${repoUrl}`, { cwd: projectDir });
      run('git branch -M main', { cwd: projectDir });
      run('git push -u origin main --force', { cwd: projectDir });
      ok('Code pushed to GitHub!');
    } catch (e) {
      error('Git push failed: ' + e.message);
      warn('You may need to authenticate GitHub. Try: gh auth login (install GitHub CLI)');
      warn('Or set up a Personal Access Token at: https://github.com/settings/tokens');
      process.exit(1);
    }
  } else {
    ok('GitHub repo already set up (resuming)');
    // Re-push any new changes
    try {
      const projectDir = path.join(__dirname, '..');
      run('git add -A', { cwd: projectDir });
      run('git commit -m "Update" --allow-empty', { cwd: projectDir });
      run('git push origin main --force', { cwd: projectDir });
    } catch {}
  }

  // ── STEP 5: Render ───────────────────────────────────────────────────────
  step(5, 'Render — Free Node.js Hosting');

  if (!state.renderApiKey) {
    log('\nRender hosts your Node.js API for free.\n');

    if (!await confirm('Do you already have a Render account?')) {
      log('\nSign up for free:\n');
      link('https://render.com');
      log('  → Click "Get Started for Free" → Sign up with GitHub');
      await pause('Signed up? Press ENTER...');
    }

    log('\nGet your Render API key:\n');
    log('  1. Click your avatar (top right) → Account Settings');
    log('  2. Scroll to "API Keys"');
    log('  3. Click "Create API Key"');
    log('  4. Name: vaccitrack-deploy');
    log('  5. Copy the key\n');

    const renderKey = await askSecret('Paste your Render API key:');
    if (!renderKey || renderKey.length < 10) {
      error('Invalid API key');
      process.exit(1);
    }
    state.renderApiKey = renderKey;
    saveState(state);
    ok('Render API key saved!');
  } else {
    ok('Render API key already saved (resuming)');
  }

  // ── STEP 5b: Deploy via Render API ────────────────────────────────────────
  if (!state.renderServiceUrl) {
    log('\nDeploying to Render via API...');

    // Extract GitHub username and repo name
    const repoMatch = state.githubRepo.match(/github\.com[:/](.+?)(?:\.git)?$/);
    if (!repoMatch) { error('Could not parse GitHub repo URL'); process.exit(1); }
    const repoFullName = repoMatch[1]; // e.g. username/vaccitrack-backend

    const envVars = [
      { key: 'NODE_ENV',                  value: 'production' },
      { key: 'PORT',                       value: '3000' },
      { key: 'DATABASE_URL',               value: state.databaseUrl },
      { key: 'FIREBASE_SERVICE_ACCOUNT',   value: state.firebaseServiceAccount },
      { key: 'ALLOWED_ORIGINS',            value: '*' },
    ];

    // LINE optional
    if (state.lineChannelSecret) {
      envVars.push({ key: 'LINE_CHANNEL_SECRET', value: state.lineChannelSecret });
      envVars.push({ key: 'LINE_CHANNEL_ID',     value: state.lineChannelId });
    }

    const servicePayload = JSON.stringify({
      type: 'web_service',
      name: 'vaccitrack-api',
      ownerId: null, // will be set to authenticated user
      repo: `https://github.com/${repoFullName}`,
      autoDeploy: 'yes',
      branch: 'main',
      serviceDetails: {
        runtime: 'node',
        buildCommand: 'npm install',
        startCommand: 'node src/app.js',
        envSpecificDetails: { buildCommand: 'npm install', startCommand: 'node src/app.js' },
        pullRequestPreviewsEnabled: 'no',
        plan: 'free',
        region: 'singapore',
        healthCheckPath: '/health',
      },
      envVars,
    });

    try {
      const renderRes = await apiPost(
        'https://api.render.com/v1/services',
        state.renderApiKey,
        servicePayload
      );

      if (renderRes.error || renderRes.id === undefined) {
        // Try to get service URL from existing services
        warn('Could not create via API (may already exist). Checking existing services...');
        const services = await apiGet('https://api.render.com/v1/services?limit=20', state.renderApiKey);
        const existing = (services || []).find(s => s.service?.name === 'vaccitrack-api');
        if (existing) {
          state.renderServiceUrl = `https://${existing.service.serviceDetails?.url || 'vaccitrack-api.onrender.com'}`;
          state.renderServiceId  = existing.service.id;
          saveState(state);
          ok(`Found existing service: ${state.renderServiceUrl}`);
        } else {
          warn('Could not auto-create Render service via API.');
          warn('Please create manually (takes 2 minutes):');
          await manualRenderSetup(state);
        }
      } else {
        const svc = renderRes.service || renderRes;
        state.renderServiceId  = svc.id;
        state.renderServiceUrl = `https://${svc.serviceDetails?.url || svc.name + '.onrender.com'}`;
        saveState(state);
        ok(`Render service created! ID: ${svc.id}`);
      }
    } catch (e) {
      warn('Render API call failed: ' + e.message);
      await manualRenderSetup(state);
    }
  } else {
    ok('Render service already deployed (resuming)');
  }

  // ── STEP 6: Wait for deploy & verify ─────────────────────────────────────
  step(6, 'Waiting for Deployment...');

  log('\nRender is building and deploying your app...');
  log('This takes about 3-5 minutes.\n');

  let deployed = false;
  let attempts = 0;
  const maxAttempts = 24; // 4 minutes

  process.stdout.write('  Checking');
  while (!deployed && attempts < maxAttempts) {
    await sleep(10000);
    process.stdout.write('.');
    attempts++;
    try {
      const health = await httpGet(`${state.renderServiceUrl}/health`);
      if (health && health.status === 'ok') {
        deployed = true;
      }
    } catch {}
  }
  console.log('');

  if (deployed) {
    ok('Service is live and healthy!');
  } else {
    warn('Service not responding yet (may still be building).');
    warn('Check build logs at: https://dashboard.render.com');
  }

  // ── LINE Setup (optional) ─────────────────────────────────────────────────
  if (!state.lineSkipped && !state.lineChannelSecret) {
    step('6b', 'LINE Login Setup (Optional)');
    log('\nLINE Login allows Thai users to sign in with their LINE account.\n');
    if (await confirm('Do you want to set up LINE Login?')) {
      log('\n  1. Go to LINE Developers Console:');
      link('https://developers.line.biz/console');
      log('  2. Create a Provider → Create Channel → LINE Login');
      log('  3. Note your Channel ID and Channel Secret');
      await pause('Ready? Press ENTER...');
      state.lineChannelId     = (await ask('LINE Channel ID:')).trim();
      state.lineChannelSecret = (await askSecret('LINE Channel Secret:')).trim();
      saveState(state);

      if (state.renderServiceId) {
        log('\nUpdating Render environment variables with LINE credentials...');
        try {
          await apiPut(
            `https://api.render.com/v1/services/${state.renderServiceId}/env-vars`,
            state.renderApiKey,
            JSON.stringify([
              { key: 'LINE_CHANNEL_ID',     value: state.lineChannelId },
              { key: 'LINE_CHANNEL_SECRET', value: state.lineChannelSecret },
            ])
          );
          ok('LINE credentials added to Render!');
        } catch {
          warn('Could not auto-update. Add manually in Render dashboard.');
        }
      }
    } else {
      state.lineSkipped = true;
      saveState(state);
    }
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  title('🎉 Deployment Complete!');

  log(`\n  ${c.bold}API URL:${c.reset}     ${c.cyan}${state.renderServiceUrl}${c.reset}`);
  log(`  ${c.bold}Health:${c.reset}      ${c.cyan}${state.renderServiceUrl}/health${c.reset}`);
  log(`  ${c.bold}Database:${c.reset}    Supabase (${state.databaseUrl.match(/@([^/]+)/)?.[1] || 'connected'})`);
  log(`  ${c.bold}Firebase:${c.reset}    ${state.firebaseProjectId}`);
  log(`  ${c.bold}Cost:${c.reset}        ${c.green}${c.bold}$0/month${c.reset}\n`);

  log(`${c.bold}Next Steps:${c.reset}`);
  log(`  1. Update Android app URL:`);
  log(`     ${c.yellow}API_BASE_URL = "${state.renderServiceUrl}/api/"${c.reset}`);
  log(`  2. Add google-services.json to android/app/`);
  log(`  3. Auto-deploy on every git push:`);
  log(`     ${c.yellow}git push origin main${c.reset} → Render rebuilds automatically ✅\n`);

  // Save final config
  const configOut = {
    api_base_url: `${state.renderServiceUrl}/api/`,
    health_url: `${state.renderServiceUrl}/health`,
    firebase_project: state.firebaseProjectId,
    render_service_id: state.renderServiceId,
    deployed_at: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(__dirname, 'deploy-output.json'),
    JSON.stringify(configOut, null, 2)
  );
  ok('Config saved to scripts/deploy-output.json');

  // Cleanup state file (contains secrets — remove it)
  fs.unlinkSync(STATE_FILE);
  info('Cleaned up temporary state file.');

  rl.close();
}

// ── Manual Render fallback ────────────────────────────────────────────────────
async function manualRenderSetup(state) {
  log('\nCreate service manually (2 min):\n');
  link('https://dashboard.render.com/new/web-service');
  log('  1. Connect your GitHub repo: ' + state.githubRepo);
  log('  2. Name: vaccitrack-api');
  log('  3. Region: Singapore');
  log('  4. Build Command: npm install');
  log('  5. Start Command: node src/app.js');
  log('  6. Plan: Free');
  log('  7. Environment Variables — add these:\n');
  log(`     DATABASE_URL              = (your Supabase URL)`);
  log(`     FIREBASE_SERVICE_ACCOUNT  = (your Firebase JSON, one line)`);
  log(`     NODE_ENV                  = production`);
  log(`     PORT                      = 3000`);
  log(`     ALLOWED_ORIGINS           = *`);
  log('\n  8. Click "Create Web Service"');
  await pause('Done? Press ENTER...');

  const url = await ask('Paste your Render service URL (e.g. https://vaccitrack-api.onrender.com):');
  state.renderServiceUrl = url.trim().replace(/\/$/, '');
  saveState(state);
}

// ── HTTP helpers ──────────────────────────────────────────────────────────────
function apiPost(url, token, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      hostname: u.hostname, path: u.pathname + u.search, method: 'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    };
    const req = https.request(opts, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(data); } });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function apiGet(url, token) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      hostname: u.hostname, path: u.pathname + u.search, method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` },
    };
    const req = https.request(opts, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(data); } });
    });
    req.on('error', reject);
    req.end();
  });
}

function apiPut(url, token, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      hostname: u.hostname, path: u.pathname + u.search, method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    };
    const req = https.request(opts, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(data); } });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    https.get({ hostname: u.hostname, path: u.pathname }, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(null); } });
    }).on('error', reject);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Run ───────────────────────────────────────────────────────────────────────
main().catch((e) => {
  error('Unexpected error: ' + e.message);
  console.error(e);
  rl.close();
  process.exit(1);
});
