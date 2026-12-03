import { spawnSync } from 'node:child_process';
import { mkdir, realpath, symlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('..', import.meta.url));
const name = 'xiaohongshu-publish-skill';

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error('Installation command failed. Review the output above.');
}

async function linkSkill(project, folder) {
  const parent = join(project, folder, 'skills');
  const target = join(parent, name);
  await mkdir(parent, { recursive: true });
  try {
    await symlink(root, target, process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    if (error.code !== 'EEXIST' || await realpath(target).catch(() => '') !== await realpath(root)) {
      throw new Error('Cannot link skill. Check for an existing installation at ' + target);
    }
  }
  process.stdout.write('Linked ' + target + '\n');
}

try {
  const { values } = parseArgs({ options: { agent: { type: 'string' }, project: { type: 'string' } } });
  const agent = values.agent;
  if (agent && !['codex', 'claude', 'both'].includes(agent) || values.project && !agent) {
    throw new Error('Use --agent codex, claude or both. --project PATH is optional with --agent.');
  }
  if (!process.env.npm_execpath) throw new Error('Run npm run setup to use this installer.');
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Install Node.js 22 or newer.');
  run([process.env.npm_execpath, 'ci', '--ignore-scripts', '--no-audit', '--no-fund']);
  const playwright = join(root, 'node_modules', 'playwright', 'cli.js');
  run([playwright, 'install', 'chromium']);
  if (agent) {
    const project = resolve(values.project || process.env.INIT_CWD || process.cwd());
    if (agent === 'codex' || agent === 'both') await linkSkill(project, '.agents');
    if (agent === 'claude' || agent === 'both') await linkSkill(project, '.claude');
  }
  process.stdout.write('Ready to run the login or prepare command.\n');
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
