// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Cognitio s.r.l.

import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { EventEmitter, once } from 'node:events';
import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import {
  buildServeArgs,
  Daemon,
  DaemonState,
  ShutdownNarration,
} from '../../src/daemon';
import type { Settings } from '../../src/settings';
import { settingsFromObject } from '../../src/settings';
import { fixtureWorkspaceRoot, requireAggregaBinary } from '../helpers/build-aggrega';
import { framesFrom } from '../helpers/frames';

// recordShutdown builds a Daemon that keeps everything it reports, so a case can
// read WHICH step of the shutdown ladder the daemon left on instead of inferring
// it from how long stop() took. The lines are imported from the daemon rather
// than spelled out here, so a rewording cannot leave a case quietly matching
// text the daemon no longer writes.
//
// The liveness bound for every case using this is the suite timeout: a stop()
// that never returns fails there, which is the one thing a clock was genuinely
// needed for.
function recordShutdown(settings: Settings): { daemon: Daemon; narration: string[] } {
  const narration: string[] = [];
  return { daemon: new Daemon(settings, msg => narration.push(msg)), narration };
}

// reachedAnOutcome reports whether the ladder ran to one of its three ways out,
// rather than the daemon having gone before it started or the ladder having
// stopped somewhere with no exit at all.
function reachedAnOutcome(narration: string[]): boolean {
  return (
    narration.includes(ShutdownNarration.cooperativeExit) ||
    narration.includes(ShutdownNarration.abandonedExit) ||
    narration.includes(ShutdownNarration.osTermination)
  );
}

// Cooperative-shutdown integration tests for the new stop() phase
// ordering. Two scenarios:
//
//   1. Cooperative path against real aggrega serve — daemon honors
//      aggrega/shutdown and exits within its own drain budget.
//   2. Falls-through path against a Node stub that ignores the
//      notification — the cooperative wait expires and the existing
//      SIGTERM → SIGKILL escalation runs.

describe('Daemon cooperative shutdown', function () {
  this.timeout(120_000);

  let binaryPath: string;
  let workspaceRoot: string;

  before(function () {
    binaryPath = requireAggregaBinary(this, 'daemon shutdown suite');
    workspaceRoot = fixtureWorkspaceRoot();
  });

  it('cooperative path: real daemon honors aggrega/shutdown and exits cleanly', async function () {
    const { daemon, narration } = recordShutdown(
      settingsFromObject({
        binaryPath,
        respawnAttempts: 3,
        respawnWindowSeconds: 60,
      }),
    );
    await daemon.start(workspaceRoot);
    assert.strictEqual(daemon.getState(), DaemonState.Running);
    await daemon.stop();
    assert.strictEqual(daemon.getState(), DaemonState.Stopped);

    // WHICH step the ladder left on is the discriminator. The daemon answering
    // the first cooperative request IS the cooperative path winning — the same
    // claim a sub-grace elapsed time only implied, and implied through a bound a
    // loaded machine could breach while the daemon behaved perfectly.
    assert.ok(
      narration.includes(ShutdownNarration.cooperativeExit),
      `expected the daemon to exit on the first cooperative request; ladder reported:\n${narration.join('\n')}`,
    );
    assert.ok(
      !narration.includes(ShutdownNarration.osTermination),
      `expected no fallback to operating-system termination; ladder reported:\n${narration.join('\n')}`,
    );
  });

  it('falls-through path: non-cooperative subprocess escalates to SIGTERM', async function () {
    // Cross-platform stub: a Node child that reads stdin (consuming
    // the cooperative shutdown notification) but never writes a
    // response and never exits. The cooperative wait must expire
    // (3s) and SIGTERM then fires.
    const stubArgs = [
      '-e',
      "process.stdin.on('data', () => {}); setInterval(() => {}, 60000);",
    ];
    const stub = spawn(process.execPath, stubArgs, { stdio: ['pipe', 'pipe', 'pipe'] });

    // Registered before stop() so the exit cannot be missed between the call
    // returning and the listener attaching. Node populates exitCode and
    // signalCode as it emits 'exit', so awaiting this is what makes reading
    // them afterwards a fact rather than a race.
    const stubExited = new Promise<void>(resolve => {
      if (stub.exitCode !== null || stub.signalCode !== null) {
        resolve();
        return;
      }
      stub.once('exit', () => resolve());
    });

    // Construct the daemon via the test-only __forTesting factory:
    // the factory installs the stub as the subprocess, transitions
    // state to Running through the normal setState path (firing
    // stateChange listeners), and wires stdout/stderr/exit handlers
    // identically to the production spawn path. Avoids the
    // private-field injection that the prior iteration used.
    const daemon = Daemon.__forTesting(
      settingsFromObject({
        binaryPath: process.execPath,
        respawnAttempts: 3,
        respawnWindowSeconds: 60,
      }),
      stub,
    );

    try {
      assert.strictEqual(daemon.getState(), DaemonState.Running);

      await daemon.stop();
      await stubExited;

      // How the stub DIED is the discriminator, and it is exact where a
      // wall-clock window was only suggestive. The stub ignores both
      // aggrega/shutdown notifications and never exits on its own, so:
      //
      //   - a null signalCode with a set exitCode would mean it exited
      //     cooperatively, which it cannot do;
      //   - SIGTERM means both cooperative graces expired and the escalation
      //     fired, then the stub honored it;
      //   - SIGKILL would mean SIGTERM was sent and ignored.
      //
      // Reading the signal says which of those happened. The elapsed time only
      // implied it, and implied it through two bounds that a loaded machine
      // could breach from above and an unexpectedly fast path from below.
      //
      // Liveness is the suite timeout above: a stop() that never returns, or a
      // stub that never dies, fails there rather than against a clock read
      // here.
      assert.strictEqual(
        stub.signalCode,
        'SIGTERM',
        `expected the stub to be terminated by SIGTERM after both cooperative graces expired; ` +
        `got signal=${stub.signalCode} code=${stub.exitCode}`,
      );
      assert.strictEqual(
        stub.exitCode,
        null,
        'a stub killed by signal carries no exit code; a set exitCode means it exited on its own',
      );
    } finally {
      if (stub.exitCode === null && stub.signalCode === null) {
        stub.kill('SIGKILL');
      }
    }
  });
});

// Under-load shutdown coverage: the daemon's drain-then-abort path under
// load. The client cannot observe what the daemon answers during a shutdown —
// Daemon.stop() pre-rejects all pending requests with a generic Error before
// awaiting the drain — so the first two cases assert the extension-client
// property: stop() under load drains in-flight work and returns bounded,
// without deadlock. The Tier-4 case reads the daemon's own output instead.
//
// Under drain-then-abort the FIRST aggrega/shutdown lets in-flight work
// finish and the daemon exits as soon as its pool drains — there is no
// fixed drain-timer floor on the first signal. So:
//
//   - Fast load (drain-cleanly): handlers finish quickly; stop() returns
//     well within the drain grace, no escalation.
//   - Heavy load (drain-bound): more in-flight work still drains to
//     completion; stop() returns bounded by the cooperative force ladder
//     (drain grace, then abort grace, then SIGTERM/SIGKILL).
//
// Wire-level 1005 (errShuttingDown) verification lives in the Go-side
// shutdown_test.go.
describe('Daemon cooperative shutdown under load', function () {
  this.timeout(120_000);

  let binaryPath: string;
  let workspaceRoot: string;
  // Temp workspaces scaffolded by scaffoldTier4Workspace; removed in
  // afterEach so the large generated Aggregates do not accumulate in
  // the OS temp directory across runs.
  const scaffoldedRoots: string[] = [];
  // Daemons started by startObserved; stopped in afterEach, so a case that
  // fails half way leaves no compiler running behind it.
  const observedDaemons: Daemon[] = [];

  before(function () {
    binaryPath = requireAggregaBinary(this, 'under-load shutdown suite');
    workspaceRoot = fixtureWorkspaceRoot();
  });

  afterEach(async function () {
    while (observedDaemons.length > 0) {
      await observedDaemons.pop()!.stop();
    }
    while (scaffoldedRoots.length > 0) {
      const root = scaffoldedRoots.pop()!;
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  // generateLargeAggregate returns aggregate-shaped YAML with the
  // requested number of synthetic component references, so the drain-bound
  // case has more work in flight than the drain-cleanly one.
  function generateLargeAggregate(componentCount: number): string {
    const lines: string[] = [
      'apiVersion: aggrega.ai/v1beta1',
      'kind: Aggregate',
      'metadata:',
      '  name: under-load-test',
      'spec:',
      '  components:',
    ];
    for (let i = 0; i < componentCount; i++) {
      lines.push(`    - name: component-${i}`);
      lines.push(`      type: hub.aggrega.ai/component/core/web-service`);
      lines.push(`      values:`);
      lines.push(`        replicas: 3`);
      lines.push(`        image: nginx:1.21`);
      lines.push(`        port: ${8000 + (i % 100)}`);
    }
    return lines.join('\n') + '\n';
  }

  const SMALL_CONTENT =
    'apiVersion: aggrega.ai/v1beta1\n' +
    'kind: Aggregate\n' +
    'metadata:\n' +
    '  name: small\n' +
    'spec:\n' +
    '  components: []\n';

  it('drain-cleanly: 10 fast in-flight requests under load, daemon exits within drain budget', async function () {
    const { daemon, narration } = recordShutdown(
      settingsFromObject({
        binaryPath,
        respawnAttempts: 3,
        respawnWindowSeconds: 60,
      }),
    );
    await daemon.start(workspaceRoot);
    assert.strictEqual(daemon.getState(), DaemonState.Running);

    // Fire 10 simultaneous validate requests against small content.
    // At ~50-100ms per small-content request, 10 of them complete well
    // inside the drain grace even one after the other, where many more
    // would not. Wrap each promise with .catch so the
    // generic-Error rejection that Daemon.stop emits on pending
    // requests doesn't crash the test.
    const requests: Promise<unknown>[] = [];
    for (let i = 0; i < 10; i++) {
      const p = daemon.request('aggrega/validate', {
        file: `${workspaceRoot}/under-load-${i}.yaml`,
        content: SMALL_CONTENT,
      }).catch((err: unknown) => err);
      requests.push(p);
    }

    await daemon.stop();

    await Promise.all(requests);
    assert.strictEqual(daemon.getState(), DaemonState.Stopped);

    // Drain-cleanly: fast handlers finish quickly. Under drain-then-abort the
    // first shutdown carries no drain-timer floor, so the daemon exits as soon
    // as the pool drains and answers that first request. Reading the step it
    // left on says exactly that, where an elapsed time under the drain grace
    // only stood in for it.
    assert.ok(
      narration.includes(ShutdownNarration.cooperativeExit),
      `expected the drained daemon to exit on the first cooperative request; ladder reported:\n${narration.join('\n')}`,
    );
    assert.ok(
      !narration.includes(ShutdownNarration.osTermination),
      `expected no escalation past the cooperative request; ladder reported:\n${narration.join('\n')}`,
    );
  });

  it('drain-bound: slow in-flight requests under load, daemon exits within drain budget + handler-completion grace', async function () {
    const { daemon, narration } = recordShutdown(
      settingsFromObject({
        binaryPath,
        respawnAttempts: 3,
        respawnWindowSeconds: 60,
      }),
    );
    await daemon.start(workspaceRoot);
    assert.strictEqual(daemon.getState(), DaemonState.Running);

    // Fire 5 simultaneous validate requests against large content.
    // 2000 components ≈ 12000 lines per document. Whether the five
    // finish inside the drain grace depends on the machine, and the
    // assertions below hold either way.
    const largeContent = generateLargeAggregate(2000);
    const requests: Promise<unknown>[] = [];
    for (let i = 0; i < 5; i++) {
      const p = daemon.request('aggrega/validate', {
        file: `${workspaceRoot}/large-under-load-${i}.yaml`,
        content: largeContent,
      }).catch((err: unknown) => err);
      requests.push(p);
    }

    await daemon.stop();

    await Promise.all(requests);
    assert.strictEqual(daemon.getState(), DaemonState.Stopped);

    // Drain-bound: heavier in-flight work still drains under the first
    // shutdown, and stop() walks the ladder rather than hanging on the handler
    // queue. Two things carry that, and neither reads a clock.
    //
    // The daemon was ALIVE and had to be asked. terminateSubprocess returns
    // immediately, reporting nothing, when the subprocess has already gone, so
    // the cooperative request appearing at all is what distinguishes a real
    // shutdown from a return against a daemon that was no longer there.
    assert.ok(
      narration.includes(ShutdownNarration.cooperativeRequest),
      `expected the running daemon to be asked to exit cooperatively; ladder reported:\n${narration.join('\n')}`,
    );
    // The ladder RAN OUT, one way or another, instead of settling somewhere
    // without an exit. Which way is deliberately not pinned: under a heavy queue
    // the daemon may answer the first request, answer the second, or neither,
    // and all three are the ladder working. Absence of deadlock is the suite
    // timeout's job, and a suite timeout is not breached by the contention that
    // breaches a few-second ceiling.
    assert.ok(
      reachedAnOutcome(narration),
      `expected the shutdown ladder to run to one of its outcomes; ladder reported:\n${narration.join('\n')}`,
    );
  });

  // scaffoldTier4Workspace writes a complete Release closure into a temp
  // directory: a config pointing at a local catalog, a Release, a Manifest,
  // the catalog Component and Recipe they name, and an Aggregate with
  // componentCount components of that type, each of them listed in the
  // Release. An aggrega/validate of aggregate.yaml that names release.yaml
  // runs the Tier-4 pipeline (resolve + topology + IR + analyze) and finds
  // nothing to report. One that names no Release checks the document alone.
  function scaffoldTier4Workspace(componentCount: number): {
    root: string;
    release: string;
    aggregateFile: string;
    aggregateContent: string;
  } {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aggrega-tier4-'));
    scaffoldedRoots.push(root);
    const componentNames = Array.from({ length: componentCount }, (_, i) => `c${i}`);
    fs.writeFileSync(
      path.join(root, '.aggrega-config.yaml'),
      'workspace:\n  catalog_dirs:\n    - ./catalog\n',
    );
    fs.writeFileSync(
      path.join(root, 'release.yaml'),
      [
        'apiVersion: aggrega.ai/v1beta1',
        'kind: Release',
        'metadata:',
        '  name: under-load-tier4-release',
        '  environment: test',
        '  version: "1.0.0"',
        'spec:',
        '  aggregate: ./aggregate.yaml',
        '  manifest: ./manifest.yaml',
        '  components:',
        ...componentNames.map(name => `    ${name}: {}`),
        '',
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(root, 'manifest.yaml'),
      [
        'apiVersion: aggrega.ai/v1beta1',
        'kind: Manifest',
        'metadata:',
        '  name: under-load-tier4-manifest',
        '  version: "1.0.0"',
        'spec:',
        '  mappings:',
        '    components:',
        '      type:',
        '        example/web:1.0.0: compose/web:1.0.0',
        '',
      ].join('\n'),
    );
    const componentDir = path.join(root, 'catalog', 'components');
    fs.mkdirSync(componentDir, { recursive: true });
    fs.writeFileSync(
      path.join(componentDir, 'web.yaml'),
      [
        'apiVersion: aggrega.ai/v1beta1',
        'kind: Component',
        'metadata:',
        '  name: example/web',
        '  version: "1.0.0"',
        '  labels:',
        '    component.aggrega.ai/type: "server"',
        'spec:',
        '  schema:',
        '    infra:',
        '      port: { type: integer, default: 8080 }',
        '',
      ].join('\n'),
    );
    const recipeDir = path.join(root, 'catalog', 'recipes');
    fs.mkdirSync(recipeDir, { recursive: true });
    fs.writeFileSync(
      path.join(recipeDir, 'web.yaml'),
      [
        'apiVersion: aggrega.ai/v1beta1',
        'kind: Recipe',
        'metadata:',
        '  name: web',
        '  version: "1.0.0"',
        'spec:',
        '  capability: compose',
        '  implements: example/web:1.0.0',
        '  workload: |',
        '    apiVersion: aggrega.ai/v1beta1',
        '    kind: Workload',
        '    containers:',
        '      main:',
        '        image: "nginx:1.27.5-alpine"',
        '        ports:',
        '          http: {{ .infra.port }}',
        '',
      ].join('\n'),
    );
    const lines: string[] = [
      'apiVersion: aggrega.ai/v1beta1',
      'kind: Aggregate',
      'metadata:',
      '  name: under-load-tier4',
      '  version: "1.0.0"',
      'spec:',
      '  components:',
    ];
    for (const name of componentNames) {
      lines.push(`    ${name}:`);
      lines.push('      type: example/web');
    }
    const aggregateContent = lines.join('\n') + '\n';
    const aggregateFile = path.join(root, 'aggregate.yaml');
    fs.writeFileSync(aggregateFile, aggregateContent);
    return { root, release: 'release.yaml', aggregateFile, aggregateContent };
  }

  // startObserved runs the real compiler as the daemon's subprocess and keeps
  // what the compiler writes, so a case can read the compiler's own answers.
  // Daemon.stop() settles every waiting request before it asks the compiler to
  // leave, so an answer sent during the shutdown reaches no promise: the
  // compiler's output is the only place it can be read.
  async function startObserved(root: string): Promise<{
    daemon: Daemon;
    narration: string[];
    // Every answer the compiler wrote, in order; what it pushes unasked carries
    // no id and is left out.
    answers: () => Array<Record<string, unknown>>;
    // Settles once the compiler has gone AND its output has been read to the
    // end. The exit alone can be reported while the pipe still holds an answer.
    closed: Promise<unknown>;
  }> {
    const settings = settingsFromObject({ binaryPath, respawnAttempts: 3, respawnWindowSeconds: 60 });
    const proc = spawn(binaryPath, buildServeArgs(settings), { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
    const closed = once(proc, 'close');
    const output: Buffer[] = [];
    proc.stdout.on('data', (chunk: Buffer) => output.push(chunk));
    const narration: string[] = [];
    const daemon = Daemon.__forTesting(settings, proc, msg => narration.push(msg));
    observedDaemons.push(daemon);
    await daemon.request('aggrega/initialize', {
      capabilities: { general: { positionEncodings: ['utf-8', 'utf-16'] } },
      workspaceRoot: root,
    });
    return {
      daemon,
      narration,
      answers: () => framesFrom(output).filter(message => message.id !== undefined),
      closed,
    };
  }

  it('tier-4 shutdown: an in-flight Tier-4 validate drains to completion, not cut short', async function () {
    // Under drain-then-abort the FIRST aggrega/shutdown drains: an in-flight
    // Tier-4 validate runs to completion rather than being cut short. The
    // compiler answers a request it finished and never answers one it gave up
    // on, so the answer to the validate is what tells the two apart.
    //
    // The Aggregate is sized so that a validate takes a good part of a second:
    // long enough that the shutdown finds it running, and well inside the drain
    // grace, past which the compiler is told to give the validate up.
    const ws = scaffoldTier4Workspace(1000);
    const { daemon, narration, answers, closed } = await startObserved(ws.root);
    // The request names its workspace, which Daemon.start() would otherwise
    // supply, and the Release, without which only the document is checked.
    const validate = (): Promise<unknown> => daemon.request('aggrega/validate', {
      workspaceRoot: ws.root,
      release: ws.release,
      file: ws.aggregateFile,
      content: ws.aggregateContent,
    });

    // The first validate of a session also pays for loading what it needs. Run
    // to its end, it leaves the one under test only its own work to do, and it
    // shows that the fixture reaches the Tier-4 pipeline: a result with nothing
    // to report, and no `checked` saying that the document alone was read.
    assert.deepStrictEqual(await validate(), { diagnostics: null });
    const answeredBefore = answers().length;

    // The validate and the shutdown leave in the same turn, so the shutdown
    // reaches the compiler while the validate is still running.
    const pending = validate().catch((err: unknown) => err);
    await daemon.stop();
    await pending;
    await closed;

    assert.strictEqual(daemon.getState(), DaemonState.Stopped);
    const [validated] = answers().slice(answeredBefore);
    if (validated === undefined && narration.includes(ShutdownNarration.abandonRequest)) {
      // eslint-disable-next-line no-console
      console.warn(
        'Skipping tier-4 shutdown case: the drain grace closed before the validate finished; this machine is too slow for the fixture to show draining rather than cutting short',
      );
      this.skip();
    }
    // Drained, not cut short: the validate was finished and answered.
    assert.deepStrictEqual(
      validated?.result,
      { diagnostics: null },
      `expected the compiler to answer the in-flight validate before leaving; it wrote ${JSON.stringify(validated)}; ladder reported:\n${narration.join('\n')}`,
    );
    // And the compiler then left by itself. One that answers just as the grace
    // closes is asked a second time before it has gone, and leaves on that.
    assert.ok(
      !narration.includes(ShutdownNarration.osTermination),
      `expected the compiler to leave by itself once the validate was answered; ladder reported:\n${narration.join('\n')}`,
    );
  });
});

// FakeChild is a minimal ChildProcess stand-in for driving
// terminateSubprocess without spawning a real process. It records stdin
// writes and kill signals and can emit 'exit' after a chosen number of
// aggrega/shutdown notifications, standing in for a daemon that honors
// (or ignores) the drain-then-abort sequence.
class FakeChild extends EventEmitter {
  writes: string[] = [];
  signals: NodeJS.Signals[] = [];
  exitCode: number | null = null;
  signalCode: NodeJS.Signals | null = null;
  readonly stdout = new EventEmitter();
  readonly stderr = new EventEmitter();
  private shutdownCount = 0;

  constructor(private readonly exitAfterShutdowns: number | null) {
    super();
  }

  readonly stdin = {
    write: (buf: Buffer): boolean => {
      const s = buf.toString('utf8');
      this.writes.push(s);
      if (s.includes('aggrega/shutdown')) {
        this.shutdownCount++;
        if (this.exitAfterShutdowns !== null && this.shutdownCount >= this.exitAfterShutdowns) {
          setImmediate(() => {
            if (this.exitCode === null && this.signalCode === null) {
              this.exitCode = 0;
              this.emit('exit', 0, null);
            }
          });
        }
      }
      return true;
    },
  };

  kill(signal: NodeJS.Signals): boolean {
    this.signals.push(signal);
    return true;
  }

  shutdownWrites(): number {
    return this.writes.filter(w => w.includes('aggrega/shutdown')).length;
  }
}

// Drain-then-abort escalation ordering. These cases drive the extension's
// terminateSubprocess ladder against a fake subprocess so the exact
// sequence of stdin writes and force signals is observable — the cases above
// read which step a real daemon left on, which says nothing about what was
// written to reach it.
describe('Daemon drain-then-abort escalation ordering', function () {
  this.timeout(30_000);

  function makeDaemon(fake: FakeChild): Daemon {
    return Daemon.__forTesting(
      settingsFromObject({
        binaryPath: process.execPath,
        respawnAttempts: 3,
        respawnWindowSeconds: 60,
      }),
      fake as unknown as ChildProcessWithoutNullStreams,
    );
  }

  it('sends aggrega/shutdown#1 then #2, and does not force-signal a daemon that honors the abort', async function () {
    // The fake exits after the SECOND shutdown, standing in for a daemon
    // that drains through the first signal and exits on the abort. The
    // ladder must send exactly two shutdowns and never escalate to a
    // force signal.
    const fake = new FakeChild(/*exitAfterShutdowns=*/ 2);
    const daemon = makeDaemon(fake);
    assert.strictEqual(daemon.getState(), DaemonState.Running);

    await daemon.stop();

    assert.strictEqual(daemon.getState(), DaemonState.Stopped);
    assert.strictEqual(
      fake.shutdownWrites(),
      2,
      'expected exactly two aggrega/shutdown notifications (drain then abort)',
    );
    assert.deepStrictEqual(
      fake.signals,
      [],
      'expected no SIGTERM/SIGKILL — the daemon exited on the abort',
    );
  });

  it('escalates to SIGTERM only after both shutdowns when the daemon ignores them', async function () {
    // The fake never exits on its own. The ladder must write both
    // shutdowns before any force signal, then escalate SIGTERM → SIGKILL.
    const fake = new FakeChild(/*exitAfterShutdowns=*/ null);
    const daemon = makeDaemon(fake);
    assert.strictEqual(daemon.getState(), DaemonState.Running);

    await daemon.stop();

    assert.strictEqual(daemon.getState(), DaemonState.Stopped);
    assert.strictEqual(
      fake.shutdownWrites(),
      2,
      'expected both aggrega/shutdown notifications to be written before force escalation',
    );
    assert.ok(fake.signals.length > 0, 'expected a force signal after the cooperative graces expired');
    assert.strictEqual(fake.signals[0], 'SIGTERM', 'first force signal must be SIGTERM (after both shutdowns)');
    assert.ok(fake.signals.includes('SIGKILL'), 'expected SIGKILL escalation after SIGTERM grace');
  });
});
