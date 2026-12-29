// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Cognitio s.r.l.

import * as path from 'path';

import { findGraphPanel, panelTitle, showGraph } from './graph-panel';
import { shownDrawing } from './graph-drawing';
import { lineOf, open, ready, run, SuiteContext } from './suite-context';
import { evaluateWithin, until } from './workbench';

// The checks run in the exported folder, whose Aggregate connects one component
// to a component the other one exports: the editor offers that name where a
// connection's target is written, and the graph names it on the connection.

export const EXPORTED_CONNECTION_CHECKS = [
  'exported.completion-offers-the-exported-component',
  'exported.graph-names-the-exported-component-on-the-connection',
] as const;

const TARGET = 'dify.api';

interface Completions { items: { label: string | { label: string }; detail?: string }[] }

export async function exportedConnectionChecks(ctx: SuiteContext): Promise<void> {
  const c = ctx.checks;
  const aggregate = path.join(ctx.folder, 'aggregate.yaml');
  await ready(ctx);
  await c.run('exported.completion-offers-the-exported-component', {
    expected: `completion where the connection's target is written offers ${TARGET} with the description its Component gives it`,
    plant: 'in the scratch copy, out/src/extension.js made to drop the items the language server names with a dot',
  }, async () => {
    await open(ctx, aggregate);
    const line = await lineOf(ctx, aggregate, `target: ${TARGET}`);
    const position = { $position: { line: line.index, character: line.text.indexOf(TARGET) + 1 } };
    const read = async (): Promise<string[]> => {
      const answer = await run<Completions>(ctx, 'vscode.executeCompletionItemProvider', [{ $file: aggregate }, position]);
      return answer.items.map((i) => `${typeof i.label === 'string' ? i.label : i.label.label}|${i.detail ?? ''}`);
    };
    const wanted = `${TARGET}|The API an application calls.`;
    const items = await until('the exported component offered', 30000, read, (list) => list.includes(wanted)).catch(read);
    return { passed: items.includes(wanted), seen: `offered ${JSON.stringify(items.slice(0, 8))}` };
  });
  await c.run('exported.graph-names-the-exported-component-on-the-connection', {
    expected: `the graph draws the connection from app to ${TARGET}, and the panel opened on that connection is titled app → ${TARGET}`,
    plant: 'in the scratch copy, media/graph-model.js made to leave the exported name off the edge',
  }, async () => {
    const doc = (await findGraphPanel(ctx)) ?? await showGraph(ctx);
    const drawing = await shownDrawing(doc);
    const ends = drawing.edges.map((e) => `${e.from} → ${e.to}`);
    await evaluateWithin<boolean>(doc, `document.querySelector('#canvas g.edge-group').dispatchEvent(new MouseEvent('click', { bubbles: true }))`, 5000);
    const title = await until('the panel titled for the connection', 10000, () => panelTitle(doc), (t) => t !== '').catch(() => panelTitle(doc));
    const wanted = `app → ${TARGET}`;
    return { passed: ends.includes(wanted) && title === wanted, seen: `drawn ${JSON.stringify(ends)}; the panel: "${title}"` };
  });
}
