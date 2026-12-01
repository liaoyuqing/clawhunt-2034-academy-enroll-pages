// 一条命令跑完全部检查并把原始输出落盘到 docs/checks/。
// 用法: node tools/run-checks.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECKS = join(ROOT, 'docs', 'checks');
mkdirSync(CHECKS, { recursive: true });

const STEPS = [
  { name: 'typecheck', log: 'typecheck.log', command: process.execPath, args: ['node_modules/typescript/bin/tsc', '--noEmit'] },
  { name: 'unit-tests', log: 'unit-tests.log', command: process.execPath, args: ['--import', './tools/ts-hook.mjs', '--test', '--test-reporter=./tools/test-reporter.mjs', 'tests/'] },
  { name: 'state-render', log: 'state-render.log', command: process.execPath, args: ['--import', './tools/ts-hook.mjs', 'tools/build-state-html.mjs'] },
  { name: 'screenshots', log: 'screenshots.log', command: 'python', args: ['tools/render-states.py'] },
  { name: 'layout', log: 'layout.log', command: 'python', args: ['tools/layout-check.py'] },
];

const summary = [
  '# 检查汇总（由 tools/run-checks.mjs 真实执行后生成）',
  '# 字段：步骤 | 命令 | 退出码 | 日志文件',
];

let failed = 0;
for (const step of STEPS) {
  const started = Date.now();
  const result = spawnSync(step.command, step.args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    timeout: 600000,
  });
  const elapsed = Date.now() - started;
  const exitCode = result.status === null ? 'null' : result.status;
  const commandLabel = [step.command === process.execPath ? 'node' : step.command, ...step.args].join(' ');
  const header = [
    `# command: ${commandLabel}`,
    '# cwd: <repo root>',
    `# exit: ${exitCode}`,
    `# elapsed_ms: ${elapsed}`,
    '# ---- stdout ----',
  ].join('\n');
  const body = (result.stdout || '') + '\n# ---- stderr ----\n' + (result.stderr || '');
  writeFileSync(join(CHECKS, step.log), header + '\n' + body + '\n', 'utf8');
  summary.push(`${step.name} | ${commandLabel} | ${exitCode} | docs/checks/${step.log}`);
  console.log(`${step.name}: exit=${exitCode} elapsed=${elapsed}ms log=docs/checks/${step.log}`);
  if (exitCode !== 0) failed += 1;
}

summary.push('');
summary.push(`# 步骤总数: ${STEPS.length}`);
summary.push(`# 失败步骤: ${failed}`);
writeFileSync(join(CHECKS, 'summary.log'), summary.join('\n') + '\n', 'utf8');
console.log(`steps=${STEPS.length} failed=${failed}`);
if (failed > 0) process.exitCode = 1;
