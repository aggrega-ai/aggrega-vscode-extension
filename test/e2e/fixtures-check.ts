// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Cognitio s.r.l.

import * as fs from 'fs';
import * as path from 'path';

import { markRunnerEnvironment } from './editor';
import { checkInputs } from './inputs';
import { parseArgs, Refused, Usage } from './run';
import { precheckFixtures } from './suite';

// The fixture precheck: builds every scenario's fixtures with the compiler under
// test and holds what the compiler says about them to what the scenarios'
// checks need, launching no editor, so a fixture the compiler has moved away from
// is found in minutes and not after the suite's whole length.
//
//   node out/test/e2e/fixtures-check.js --scratch <dir> --compiler <file> --compiler-commit <sha>
//        --catalog <dir> --registry-server <file> [--importer-catalog <dir>] [--extension <dir>] [--only <scenarios>]
//
// The options are the runner's own, with the same meanings and environment
// variables, the editor build excepted: none is needed. It names each scenario it
// refuses, what differs and the checks the suite would have reported not run or
// failed for it. It reads no check's expectation of what the editor draws; those
// stay for the suite.
//
// Exit status: 0 when no scenario is refused, 1 when one is, 2 when the run was
// refused before it built anything.

async function main(): Promise<number> {
  const opts = parseArgs(['fixtures', ...process.argv.slice(2)]);
  if (!opts.scratch) { throw new Refused(['refused: no scratch directory was given (--scratch or AGGREGA_E2E_SCRATCH); the check writes nowhere else']); }
  const runDir = path.join(path.resolve(opts.scratch), 'fixtures-check');
  fs.mkdirSync(runDir, { recursive: true });
  const runnerTmp = path.join(runDir, 'runner-tmp');
  fs.mkdirSync(runnerTmp, { recursive: true });
  process.env.TMPDIR = runnerTmp;
  markRunnerEnvironment();
  const checked = checkInputs({ ...opts.inputs, scratch: runDir }, { catalog: 'required', registryServer: true, editor: false });
  if ('refusals' in checked) {
    throw new Refused(checked.refusals.map((r) => `refused: ${r.input} (${r.option}): ${r.reason}; ${r.remedy}`));
  }
  const started = Date.now();
  const refusals = await precheckFixtures({ inputs: checked.inputs, runDir, only: opts.only });
  const seconds = Math.round((Date.now() - started) / 1000);
  if (refusals.length === 0) {
    process.stdout.write(`editor fixtures: every scenario's fixtures are built and meet what its checks need (${seconds} s)\n`);
    return 0;
  }
  const lines = [`editor fixtures: REFUSED — ${refusals.length} finding(s); the editor suite would not pass over this compiler (${seconds} s)`];
  for (const r of refusals) {
    lines.push(`  scenario ${r.scenario}: ${r.reason}`, `      its checks: ${r.checks.join(', ')}`);
  }
  process.stderr.write(`${lines.join('\n')}\n`);
  return 1;
}

main().then((rc) => process.exit(rc), (err: unknown) => {
  if (err instanceof Refused) { process.stderr.write(`${err.lines.join('\n')}\n`); process.exit(2); }
  if (err instanceof Usage) { process.stderr.write(`${err.message}\nsee the header of test/e2e/fixtures-check.ts for the options\n`); process.exit(2); }
  process.stderr.write(`${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
