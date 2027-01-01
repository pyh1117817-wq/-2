#!/usr/bin/env node
// `npx cap ...` 대신 `node scripts/cap.mjs ...` 로 실행하면
// os.userInfo() 가 없는 컨테이너에서도 Capacitor CLI 가 동작합니다.
// (GitHub Actions·일반 PC 에서도 그대로 동작)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cli = path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
const shim = path.join(here, 'cap-userinfo-shim.cjs');

const args = process.argv.slice(2);
const nodeOptions = [process.env.NODE_OPTIONS, `--require ${shim}`].filter(Boolean).join(' ');

const result = spawnSync(process.execPath, [cli, ...args], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, NODE_OPTIONS: nodeOptions },
});
process.exit(result.status == null ? 1 : result.status);
