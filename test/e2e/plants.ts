// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Cognitio s.r.l.

import * as fs from 'fs';
import * as path from 'path';

// The plants: each one edit to the scratch copy of the extension under test, or
// to a scenario's copy of its folder, and never to the repository.
//
// 🔴 A PLANT SHOWS THAT A CHECK CAN REFUSE, AND A CHECK THAT CANNOT REFUSE PROVES
// NOTHING BY PASSING. A plant that turns a check red shows the check reads the
// thing it names. A check that fails on the product as it stands has refused
// already, and what it has not shown is that it can pass; for such a check the
// catalogue holds, where one exists, a one-edit correction of the behaviour it
// names, which must turn it green — and the product as it stands is then the plant
// that turns it red again.
//
// An edit is refused unless the text it replaces occurs exactly once in its
// file, so a plant can neither land on a line nobody meant nor apply silently to
// a file that has moved on. `run.js plants` checks every plant against the
// compiled extension without launching anything, and `run.js suite --plant
// <name>` runs the plant's scenario with the edit made and reports what moved.

// Plant is one edit and what it must do.
export interface Plant {
  name: string;
  scenario: string;
  // checks are the checks the edit is made for. The plant run ends once each of
  // them has reported.
  checks: readonly string[];
  // moves is what the edit must do to those checks: turn them red, or, for a
  // correction of a check that fails on the product as it stands, turn them
  // green.
  moves: 'red' | 'green';
  // target is the copy the edit is made in: the extension under test, or the
  // folder the scenario opens.
  target: 'extension' | 'folder';
  // file is relative to that copy's root.
  file: string;
  find: string;
  replace: string;
  // says is what the edit does, in words.
  says: string;
}

const DAEMON = 'out/src/daemon.js';
const EXTENSION = 'out/src/extension.js';
const NOTIFICATIONS = 'out/src/notifications.js';
// The compiled lines in a list panel's view handing a row that says why there is
// nothing to list to the one mapping of such a row.
const MESSAGE_ROW_MAPPED = "        if (node.kind === 'message') {\n            return (0, panel_action_item_1.panelMessageItem)(node);";
const SEARCH_RUN = 'out/src/catalog-search-run.js';
const OPERATIONS = 'out/src/operations.js';
const RENDER = 'out/src/operations-render.js';
const PANEL_SCRIPT = 'media/operations.js';
const REGISTRATION_OUTCOME = 'out/src/registration-outcome.js';
const INDEX_REQUEST = 'out/src/registry-index-request.js';
// The compiled line deciding whether an index build's line for a failed registry
// names it as not reached, read off the answer's field.
const HOST_LINE_READS_REACH = '        return host.unreachable === true';

// The compiled lines deciding whether a registration is followed by the question
// for a trust policy to pin by hand, naming the offline refusal that is, and
// composing the registration request.
const REGISTRY_CONFIGURE = 'out/src/registry-configure.js';
const ASKS_FOR_TRUST = '    return result.trust.notAdvertised === true && !result.trust.pinned && !result.trust.baseline;';
const OFFLINE_REFUSAL_CODE = "exports.OFFLINE_REGISTRATION_WITHOUT_TRUST_POLICY = 'offline-registration-without-trust-policy';";
const REGISTRATION_REQUEST = '    const request = { host: checked, ...(0, config_write_scope_1.configWriteOverrides)(destination) };';
// The compiled lines ending a registration that carries what the reader supplied
// by hand, where a refusal becomes the ending the reader is shown.
const BY_HAND_REFUSAL = '(registrationDetail(answer, request), inEffect) };\n    }\n    catch (err) {\n        return (0, operation_outcome_1.outcomeOf)(err);';

const CONTEXT_ROW_LABEL = {
  file: 'out/src/selector-levels.js',
  find: "    project: l10n.t('Project folder'),",
  replace: "    project: l10n.t('Project directory'),",
  says: 'the first context row is labelled "Project directory"',
} as const;

// The compiled line deciding whether a run of the compiler as a command that it
// refused wrote any words, made to read every such run as silent, so its ending
// names the exit status alone — the edit two scenarios' refusals are each read
// against.
const EXIT_STATUS_ALONE = {
  file: 'out/src/cli-run.js',
  find: "    const silent = said.trim() === '';",
  replace: '    const silent = true;',
  says: 'an operation run as a command that the compiler refuses ends by naming the exit status alone, dropping the words the compiler wrote to its error stream',
} as const;

const REFRESH_GRAPH = '        refreshGraphView();\n';

// The panel script's line keeping a menu inside the panel's width, and its
// listener closing a menu when the panel's window loses the focus — the latter
// taken out by a plant in each scenario that presses outside the panel.
const MENU_CLAMP = '    const left = Math.max(0, Math.min(from, document.documentElement.clientWidth - width));';
// The panel script's lines choosing the side of its control a menu opens on and
// capping the menu's height at the room on that side, and the compiled line
// drawing a menu of choices' name at its head.
const MENU_SIDE = '    const upward = above > below;';
const MENU_CAP = "    menu.style.maxHeight = Math.max(0, (upward ? above : below) - frame) + 'px';";
const MENU_SIDE_TO_CAP = [
  MENU_SIDE,
  "    // The style's cap holds what the menu's padding and borders enclose, so they",
  '    // are taken off the room before it becomes the cap.',
  '    const style = getComputedStyle(menu);',
  '    const frame = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)',
  '      + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);',
  MENU_CAP,
].join('\n');
const MENU_HEAD = '    const title = `<div class="op-menu-title" aria-hidden="true">${(0, html_1.escapeHtml)(menu.label)}</div>`;';
const OUTSIDE_PRESS_IGNORED = {
  file: PANEL_SCRIPT,
  find: "  window.addEventListener('blur', () => {\n    closeMenu(true);\n    tellFocus(false);\n  });",
  replace: "  window.addEventListener('blur', () => {\n    tellFocus(false);\n  });",
  says: 'the panel\'s window losing the focus leaves an open menu open, so a press outside the panel does not close it',
} as const;

// The workspace catalog panel's view and its row model, what a press of its
// Refresh waits for, and the language-server item's model.
const CATALOG_VIEW = 'out/src/workspace-catalog-view.js';
const CATALOG_RUN = 'out/src/workspace-catalog-run.js';
const DOCUMENT_VALIDATIONS = 'out/src/document-validations.js';
const DAEMON_STATUS = 'out/src/daemon-status.js';

// The scenario reading each request answered in the selected Release's terms,
// the one composition those requests go through, and the cursor features'
// translators to the requests they send.
const SELECTED_RELEASE = 'releases-with-own-catalogs-selected-release';
const RELEASE_TERMS = 'out/src/release-terms.js';
const TRANSLATOR = 'out/src/translator.js';

// A refusal filed as a Problems entry carrying none of the identifiers its data
// names — the edit the two scenarios reading a refused build's entry are each read
// against.
const REFUSAL_ENTRY_WITHOUT_ITS_CODES = {
  file: 'out/src/error-surfaces.js',
  find: '        ...(0, error_text_1.refusalCondition)(err),\n',
  replace: '',
  says: 'a refusal filed as a Problems entry carries none of the identifiers its data names, so the entry shows no short code',
} as const;

// The scenario recording the workspace's default Release, the compiled line of the
// command doing it, and the line of the ending a refused write is shown with.
const DEFAULT_RELEASE = 'three-releases-default-release';
const DEFAULT_RELEASE_COMMAND = '        await (0, release_actions_1.createActiveReleaseMarker)(selectedRelease(), requestSetActiveRelease);';
const MARKER_NOT_WRITTEN = "            message: l10n.t('Aggrega: could not write {0}/{1}: {2}', workspace_1.AGGREGA_DIR, workspace_1.ACTIVE_RELEASE_MARKER_BASENAME, (0, error_text_1.describeError)(err)),";

// The module deciding whether an action opens the workspace's configuration file,
// and its compiled line deciding it from the language server's answer.
const CONFIGURATION_OPENING = 'out/src/configuration-leading-out.js';
const OPENING_DECIDED = '    return named === undefined ? OPENS : { open: false, message: configurationNotOpened(named) };';

// The compiled lines composing a build request from the Release selected.
const BUILD_DIALS = 'out/src/build-dials.js';
const BUILD_RELEASE_PARAM = '    const params = {\n        release,\n        [exports.AUTO_PULL_DIAL]: on.includes(exports.AUTO_PULL_DIAL),';

// The compiled line binding a list panel's head row to its command, and the same
// line binding nothing to the row of one operation — as a row that cannot run
// binds nothing, but here with no reason drawn beside it.
const PANEL_ACTIONS_JS = 'out/src/panel-actions.js';
const HEAD_ROW_PRESS = '        press: reason === null ? { command: (0, operation_groups_1.commandIdFor)(action), title: action.label } : null,';
const headRowBoundToNothing = (id: string): { file: string; find: string; replace: string } => ({
  file: PANEL_ACTIONS_JS,
  find: HEAD_ROW_PRESS,
  replace: HEAD_ROW_PRESS.replace('reason === null ?', `reason === null && action.id !== '${id}' ?`),
});

// The topology graph panel: its drawing, its style and the layout model it draws
// from, the projection of what is attached and of what may attach, the side that
// serves its requests and reports a failed drawing, and the edit an attach
// composes.
const GRAPH_SCRIPT = 'media/graph.js';
const GRAPH_MODEL = 'media/graph-model.js';
const GRAPH_STYLE = 'media/graph.css';
const GRAPH_FAILURE = 'out/src/graph-failure.js';
// The compiled line composing what a failed drawing is called, on the channel and
// in a panel with nothing drawn, and the line telling the panel.
const GRAPH_FAILURE_LINE = '    const line = graphFailureLine(release, message);';
const GRAPH_FAILURE_TOLD = '    sinks.notifyPanel({ message, line });';
// The module rendering a thrown value as a reader's line, and its line for a
// language-server refusal.
const ERROR_TEXT = 'out/src/error-text.js';
const REFUSAL_LINE = '        return err.message || exports.REFUSAL_WITHOUT_WORDS;';
// The drawing's line fitting a frame to the room above the legend, made to fit
// it to the whole drawing area again — so whatever the frame puts in the panel's
// lower left is drawn under the legend.
const FIT_OVER_THE_LEGEND = {
  file: GRAPH_SCRIPT,
  find: '        frameToFit(unframedLayout, aboveTheLegend(box));',
  replace: '        frameToFit(unframedLayout, box);',
  says: 'a drawing\'s frame is fitted to the whole drawing area again, legend and all, so what falls in the panel\'s lower left is drawn under the legend',
} as const;
const ATTACHMENTS_MODEL = 'media/attachments-model.js';
const CANDIDATES_MODEL = 'media/candidates-model.js';
const GRAPH_VIEW = 'out/src/graph-view.js';
const ATTACH_CANDIDATES = 'out/src/attach-candidates.js';
const ATTACHMENT_EDIT = 'out/src/attachment-edit.js';

// The configuration panel: the side that asks the compiler and hosts the
// document, the composition of the document, the join against the compiler's
// report, and the walk of the schema; the compiled lines bringing a panel already
// open to the front before it is read again, and those closing whichever panel a
// press could not read.
const CONFIG_VIEW = 'out/src/config-view.js';
const CONFIG_RENDER = 'out/src/config-render.js';
const CONFIG_MODEL = 'out/src/config-model.js';
const CONFIG_SCHEMA = 'out/src/config-schema.js';
const OPEN_PANEL_REVEALED = '            open.reveal(vscode.ViewColumn.Active);\n        }';
const UNREAD_PANEL_CLOSED = '            target.dispose();\n            if (panel === target) {\n                panel = null;\n            }';

// The compiled line that inserts an attach's entry into the document.
const ENTRY_INSERT = '        edit.insert(uri, new vscode.Position(at.line, at.character), text);';

// The compiled line writing no container key the document lacks, and the line
// that saves the document after the edit — both reused by the scenarios that
// attach, each of which holds its own plant.
const NO_CONTAINER_KEYS = { file: ATTACHMENT_EDIT, find: 'const missing = insertion.missingContainerKeys ?? [];', replace: 'const missing = [];', says: 'an attach writes no container key the document lacks, so an entry for a component with no features key lands directly under the component\'s own block' } as const;
const SAVED_AFTER_EDIT = {
  file: GRAPH_VIEW,
  find: '        await vscode.window.showTextDocument(doc, { preview: false });',
  replace: '        await doc.save();\n        await vscode.window.showTextDocument(doc, { preview: false });',
  says: 'an attach saves the document it edited, so the entry reaches the file on disk',
} as const;

export const PLANTS: readonly Plant[] = [
  // ---- the gateway folder ----
  {
    name: 'stamp-names-another-build', scenario: 'gateway', checks: ['welcome-page.names-the-extension-build'], moves: 'red', target: 'extension',
    file: 'out/build-version.json', find: '"version": "', replace: '"version": "another-build-',
    says: 'the copy\'s build stamp names another build',
  },
  {
    name: 'server-started-by-file-name', scenario: 'gateway', checks: ['language-server.runs-the-binary-under-test'], moves: 'red', target: 'extension',
    file: DAEMON,
    find: 'proc = (0, child_process_1.spawn)(launching, buildServeArgs(this.settings), {',
    replace: "proc = (0, child_process_1.spawn)(require('path').basename(launching), buildServeArgs(this.settings), {",
    says: 'the language server is started by the binary\'s file name alone, so what runs is whatever that name finds on the path rather than the configured file',
  },
  { name: 'context-row-renamed', scenario: 'gateway', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  // The setting's description is a Markdown one, and the check reads what it
  // calls declared from the same scratch copy the editor loads, so a second
  // description planted beside it would move both sides of the comparison. The
  // plant declares it plain instead: the editor then draws its code's backticks.
  {
    name: 'setting-drawn-with-another-description', scenario: 'gateway', checks: ['settings.build-on-inspect-label-is-derived-from-its-key'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '          "markdownDescription": "%configuration.aggrega.server.buildOnInspect.markdownDescription%"',
    replace: '          "description": "%configuration.aggrega.server.buildOnInspect.markdownDescription%"',
    says: 'the setting\'s description is declared as a plain description, which the settings editor draws with its backticks rather than as Markdown',
  },
  {
    name: 'setting-on-by-default', scenario: 'gateway', checks: ['settings.build-on-inspect-toggle-is-kept-in-the-user-settings'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '          "default": false,\n          "markdownDescription": "%configuration.aggrega.server.buildOnInspect.markdownDescription%"',
    replace: '          "default": true,\n          "markdownDescription": "%configuration.aggrega.server.buildOnInspect.markdownDescription%"',
    says: 'the build-on-inspect setting is declared on by default',
  },
  {
    name: 'setting-description-without-its-qualifier', scenario: 'gateway', checks: ['settings.build-on-inspect-says-what-it-adds-in-the-command-lines-words'], moves: 'red', target: 'extension',
    file: 'package.nls.json',
    find: ' raises while rendering also appear as editor problems. It adds none of the checks a build halts on. Inspecting',
    replace: ' raises while rendering also appear as editor problems. Inspecting',
    says: 'the setting\'s description leaves out the command line\'s qualifier, that it adds none of the checks a build halts on',
  },
  {
    name: 'toggle-titled-in-other-terms', scenario: 'gateway', checks: ['settings.build-on-inspect-says-what-it-adds-in-the-command-lines-words'], moves: 'red', target: 'extension',
    file: 'package.nls.json',
    find: '"command.aggrega.server.toggleBuildOnInspect.title": "Aggrega: Toggle the artifact-rendering stage while inspecting"',
    replace: '"command.aggrega.server.toggleBuildOnInspect.title": "Aggrega: Toggle the build\'s analysis while inspecting"',
    says: 'the toggle command is titled in terms other than the setting\'s description, as the build\'s analysis',
  },
  {
    name: 'inspection-flag-always', scenario: 'gateway', checks: ['language-server.inspection-flag-follows-the-setting'], moves: 'red', target: 'extension',
    file: DAEMON, find: '    if (settings.buildOnInspect) {', replace: '    if (true) {',
    says: 'the inspection flag is passed to the language server whatever the setting says',
  },
  {
    name: 'new-server-keeps-the-old-findings', scenario: 'gateway', checks: ['problems.authoring-complaint-and-render-advisory-under-two-sources'], moves: 'red', target: 'extension',
    file: 'out/src/server-turnover.js',
    find: '        moved: (next) => {\n            if (!beginsANewServer(next)) {\n                return;\n            }\n            for (const holder of deps.holders()) {\n                holder.clear();\n            }\n        },\n        answerable: () => { deps.revalidate(); },',
    replace: '        moved: () => undefined,\n        answerable: () => undefined,',
    says: 'a new language server forgets nothing the stopped one filed and has nothing validated again, so a finding the restarted server no longer computes stays in the Problems panel',
  },
  {
    name: 'graph-not-redrawn-on-disk-change', scenario: 'gateway', checks: ['problems.render-advisory-clears-on-save-and-not-on-an-unsaved-edit'], moves: 'red', target: 'extension',
    file: EXTENSION, find: REFRESH_GRAPH, replace: '',
    says: 'an open graph is not redrawn when a document changes on disk',
  },
  {
    name: 'graph-shown-on-every-disk-change', scenario: 'gateway', checks: ['problems.render-advisory-does-not-return-without-the-graph'], moves: 'red', target: 'extension',
    file: EXTENSION, find: REFRESH_GRAPH, replace: `${REFRESH_GRAPH}        void vscode.commands.executeCommand('aggrega.graph.show');\n`,
    says: 'the graph is shown, and so the Release compiled, whenever a document changes on disk, whether or not a graph panel is open',
  },
  {
    name: 'lockfile-not-watched', scenario: 'gateway', checks: ['problems.lockfile-drift-clears-after-pull'], moves: 'red', target: 'extension',
    file: 'out/src/disk-change.js',
    find: 'exports.WATCHED_EXTENSIONS = [exports.DOCUMENT_EXTENSION, exports.LOCKFILE_EXTENSION];',
    replace: 'exports.WATCHED_EXTENSIONS = [exports.DOCUMENT_EXTENSION];',
    says: 'the on-disk watcher no longer reports a lockfile, so a pull writing the selected Release\'s lockfile neither redraws an open graph nor asks for one',
  },
  {
    name: 'named-lockfile-ignored', scenario: 'gateway', checks: ['problems.lockfile-drift-clears-after-pull'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '        lockfile: () => lockfile,', replace: '        lockfile: () => null,',
    says: 'the selection answers no lockfile for the selected Release although the language server named one, so a pull writing that lockfile is followed by nothing',
  },
  {
    name: 'undeclared-key-reaches-the-server', scenario: 'gateway', checks: ['language-server.undeclared-setting-key-is-inert'], moves: 'red', target: 'extension',
    file: DAEMON, find: "    const args = ['serve'];",
    replace: "    const args = ['serve', ...(require('vscode').workspace.getConfiguration('aggrega.server').get('renderDiagnostics') ? ['--render-diagnostics'] : [])];",
    says: 'the undeclared key, when set, adds --render-diagnostics to the language server\'s command line',
  },
  // ---- the storefront folder ----
  { name: 'context-row-renamed-storefront', scenario: 'storefront', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'no-respawn', scenario: 'storefront', checks: ['language-server.restarts-after-a-kill'], moves: 'red', target: 'extension',
    file: DAEMON, find: '        if (!this.respawnTracker.shouldRespawn()) {', replace: '        if (true) {',
    says: 'the language server is not started again after an unexpected exit',
  },
  {
    name: 'ranges-one-line-down', scenario: 'storefront', checks: ['problems.authoring-mistake-lands-on-its-line-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: 'out/src/diagnostics-shape.js',
    find: '        startLine: line,\n        startChar: character,\n        endLine: hasEnd ? zeroBasedFromOneBased(d.end_line) : line,',
    replace: '        startLine: line + 1,\n        startChar: character,\n        endLine: hasEnd ? zeroBasedFromOneBased(d.end_line) + 1 : line + 1,',
    says: 'every finding\'s range is moved one line down',
  },
  {
    name: 'published-finding-filed-only-on-a-held-document', scenario: 'storefront', checks: ['problems.render-refusal-lands-on-its-recipe-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        const uri = vscode.Uri.file(params.file);\n        // An empty finding list reaches the wire as null',
    replace: '        const uri = vscode.Uri.file(params.file);\n        if (!vscode.workspace.textDocuments.some((d) => d.uri.fsPath === uri.fsPath)) {\n            return;\n        }\n        // An empty finding list reaches the wire as null',
    says: 'a finding the language server publishes is filed only on a document the editor holds, so one about a document it has not opened never reaches the Problems panel',
  },
  {
    name: 'message-cut-at-its-note', scenario: 'storefront', checks: ['problems.cascade-names-the-entity-that-broke'], moves: 'red', target: 'extension',
    file: 'out/src/diagnostics-shape.js', find: '        message: d.message,', replace: "        message: d.message.split('; note:')[0],",
    says: 'a finding\'s message is cut at its note, which drops the part naming the file that broke',
  },
  {
    name: 'closed-document-keeps-its-findings', scenario: 'storefront', checks: ['problems.findings-leave-with-the-document-the-editor-closes'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '            (0, document_close_1.clearClosedDocument)(diagnosticCollections, doc.uri);\n', replace: '',
    says: 'a YAML document the editor closes keeps its findings in the Problems panel',
  },
  {
    name: 'closed-document-takes-the-builds-findings', scenario: 'storefront', checks: ['problems.findings-leave-with-the-document-the-editor-closes'], moves: 'red', target: 'extension',
    file: 'out/src/document-close.js', find: '    return source === diagnostics_shape_1.DIAGNOSTIC_SOURCE_BUILD;', replace: '    return false;',
    says: 'a YAML document the editor closes keeps no layer\'s findings, a build\'s among them, so a build\'s refusal on it leaves the Problems panel while the build still raises it',
  },
  {
    name: 'operation-refusal-filed-with-the-documents-own', scenario: 'storefront', checks: ['problems.refused-build-stays-on-the-release-through-its-close-until-a-build-resolves'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        const refusals = vscode.languages.createDiagnosticCollection(operation_refusals_1.OPERATION_REFUSALS_COLLECTION);',
    replace: '        const refusals = diagnosticCollections.for(diagnostics_shape_1.DIAGNOSTIC_SOURCE_FALLBACK);',
    says: 'the refusal of a build, a preview or a graph is kept in the document-validation layer\'s collection, so the document\'s own validation and its close take it away while the build still refuses',
  },
  {
    name: 'resolving-build-leaves-the-refusal', scenario: 'storefront', checks: ['problems.refused-build-stays-on-the-release-through-its-close-until-a-build-resolves'], moves: 'red', target: 'extension',
    file: 'out/src/operation-refusals.js',
    find: "    if ('answered' in settled) {\n        return [];\n    }",
    replace: "    if ('answered' in settled) {\n        return undefined;\n    }",
    says: 'a build, a preview or a graph that completes replaces nothing, so a refusal an earlier answer filed stays after a build resolves',
  },
  {
    name: 'facet-row-dropped', scenario: 'storefront', checks: ['catalog-search.palette-shows-its-facets'], moves: 'red', target: 'extension',
    file: SEARCH_RUN,
    find: "        {\n            action: 'pluginType',\n            label: 'Plugin type',\n            description: pluginType || exports.ANY_VALUE_LABEL,\n            detail: l10n.t('Keep plugins attached at this socket'),\n        },\n",
    replace: '',
    says: 'the search palette\'s Plugin type row is dropped',
  },
  {
    name: 'missing-registry-read-as-no-matches', scenario: 'storefront', checks: ['catalog-search.no-registry-answer-says-so'], moves: 'red', target: 'extension',
    file: SEARCH_RUN, find: '    if (doc.registriesConfigured === false) {', replace: '    if (false) {',
    says: 'a search with no registry configured is answered as a search that matched nothing',
  },
  {
    name: 'filter-not-kept', scenario: 'storefront', checks: ['catalog-search.filter-is-kept-until-reset'], moves: 'red', target: 'extension',
    file: 'out/src/catalog-views.js',
    find: '        void searchPublished(deps, kept).then(undefined, (err) => {',
    replace: '        void searchPublished(deps, { filter: (0, catalog_search_run_1.emptyFilter)() }).then(undefined, (err) => {',
    says: 'every search opens on an empty filter, whatever the last one was run with',
  },
  {
    name: 'headings-without-count', scenario: 'storefront', checks: ['catalog-view.lists-the-workspace-entities-by-kind'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-catalog-view.js', find: 'new vscode.TreeItem(`${node.label} (${node.rows.length})`,', replace: 'new vscode.TreeItem(node.label,',
    says: 'the Catalog view\'s kind headings are drawn without their count',
  },
  {
    name: 'refresh-redraws-nothing', scenario: 'storefront', checks: ['catalog-view.new-entity-appears-after-refresh'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-catalog-view.js', find: '    refresh() {\n        this.changed.fire();\n    }', replace: '    refresh() {\n    }',
    says: 'refreshing the Catalog view redraws nothing, so it keeps the rows it first read',
  },
  {
    name: 'deleted-file-not-followed', scenario: 'storefront', checks: ['catalog-view.deleted-entity-row-leaves-at-once'], moves: 'red', target: 'extension',
    file: 'out/src/disk-change.js', find: '            deps.refreshCatalog();\n', replace: '',
    says: 'the Catalog view no longer reads its list again once the language server has dropped a document, whether the file was deleted on disk or closed in the editor, so it keeps a row for a document that is gone until its refresh is pressed',
  },
  {
    name: 'created-file-not-followed', scenario: 'storefront', checks: ['catalog-view.created-file-appears-without-a-press'], moves: 'red', target: 'extension',
    file: 'out/src/disk-change.js', find: '    watcher.onDidCreate(reported);\n', replace: '',
    says: 'the on-disk watcher\'s report of a created file reaches nothing, so a document written into the folder from outside the editor is listed only once refresh is pressed',
  },
  {
    name: 'deleted-closed-file-not-followed', scenario: 'storefront', checks: ['catalog-view.deleted-closed-file-row-leaves-without-a-press'], moves: 'red', target: 'extension',
    file: 'out/src/disk-change.js', find: '    watcher.onDidDelete(reported);\n', replace: '',
    says: 'the on-disk watcher\'s report of a deleted file reaches nothing, so a document no editor holds keeps its row once its file is deleted from outside the editor',
  },
  { name: 'refusal-names-only-the-status', scenario: 'storefront', checks: ['catalog-view.refused-validation-ends-in-the-compilers-words'], moves: 'red', target: 'extension', ...EXIT_STATUS_ALONE },
  {
    name: 'validation-offered-whatever-the-kind', scenario: 'storefront', checks: ['catalog-view.each-row-offers-what-the-compiler-accepts-for-its-kind'], moves: 'red', target: 'extension',
    file: 'out/src/catalog-entity-operations.js',
    find: '    if (hasDocument && accepts !== null && accepts.singleEntityValidation) {',
    replace: '    if (hasDocument) {',
    says: 'a Catalog row with a document offers "Validate this entity" whatever the compiler says single-entity validation accepts for the row\'s kind',
  },
  {
    name: 'operations-dropped-from-rows-with-a-document', scenario: 'storefront', checks: ['catalog-view.each-row-offers-what-the-compiler-accepts-for-its-kind'], moves: 'red', target: 'extension',
    file: CATALOG_VIEW,
    find: '        if (context !== null) {\n            item.contextValue = context;',
    replace: '        if (context !== null && node.row.openPath === null) {\n            item.contextValue = context;',
    says: 'a Catalog row with a document carries no value for its operations to be bound to, so its context menu offers none of those the compiler accepts for its kind, while a row with no document keeps its own',
  },
  {
    name: 'list-panel-heads-reversed', scenario: 'storefront',
    checks: [
      'catalog-panel.head-reads-search-catalog-then-draft-entity-and-folds-with-the-panel',
      'registries-panel.head-leads-no-registries-configured-and-folds-with-the-panel',
      'plugins-panel.head-reads-add-plugin-then-generate-entities-and-folds-with-the-panel',
    ],
    moves: 'red', target: 'extension',
    file: PANEL_ACTIONS_JS,
    find: '    return operation_groups_1.PANEL_ACTIONS[panel].map((action) => ({',
    replace: '    return [...operation_groups_1.PANEL_ACTIONS[panel]].reverse().map((action) => ({',
    says: 'every list panel draws the operations at its head in the reverse order',
  },
  {
    name: 'head-dropped-over-a-message', scenario: 'storefront', checks: ['registries-panel.head-leads-no-registries-configured-and-folds-with-the-panel'], moves: 'red', target: 'extension',
    file: PANEL_ACTIONS_JS,
    find: '    return [...panelActionNodes(panel, root !== null), ...listed];',
    replace: "    return [...(listed.some((node) => node.kind === 'message') ? [] : panelActionNodes(panel, root !== null)), ...listed];",
    says: 'a list panel whose list reads a message, such as "No registries configured.", draws no operation above it',
  },
  {
    name: 'draft-row-bound-to-nothing', scenario: 'storefront', checks: ['catalog-panel.draft-entity-asks-for-the-kind'], moves: 'red', target: 'extension',
    ...headRowBoundToNothing('scaffold'),
    says: 'the Draft entity row at the head of the Catalog panel is drawn as able to run and binds no command, so pressing it runs nothing',
  },
  {
    name: 'add-registry-row-bound-to-nothing', scenario: 'storefront', checks: ['registries-panel.add-registry-asks-for-the-host'], moves: 'red', target: 'extension',
    ...headRowBoundToNothing('registryAdd'),
    says: 'the Add registry row at the head of the Registries panel is drawn as able to run and binds no command, so pressing it runs nothing',
  },
  {
    name: 'update-index-row-bound-to-nothing', scenario: 'storefront', checks: ['registries-panel.update-index-starts-the-update'], moves: 'red', target: 'extension',
    ...headRowBoundToNothing('registryIndex'),
    says: 'the Update index row at the head of the Registries panel is drawn as able to run and binds no command, so pressing it runs nothing',
  },
  {
    name: 'draft-left-on-the-commands-panel', scenario: 'storefront', checks: ['commands-panel.holds-none-of-the-list-panels-operations-and-keeps-its-order-and-walk'], moves: 'red', target: 'extension',
    file: 'out/src/operation-groups.js',
    find: "        heading: l10n.t('Author'),\n        operations: [\n",
    replace: "        heading: l10n.t('Author'),\n        operations: [\n            {\n                id: 'scaffold',\n                label: l10n.t('Draft entity'),\n                detail: l10n.t('Draft a starter document for an entity kind, opened in a new editor tab'),\n                icon: 'new-file',\n            },\n",
    says: 'Draft entity is drawn on the Commands panel, first in its Author group, as well as at the head of the Catalog panel',
  },
  {
    name: 'validation-says-nothing', scenario: 'storefront', checks: ['operations.validate-ends-in-a-sentence'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        outputChannel?.appendLine(report);\n        void vscode.window.showInformationMessage(report);',
    replace: '        outputChannel?.appendLine(report);',
    says: 'a validation raises no notification when it ends',
  },
  {
    name: 'lint-without-count', scenario: 'storefront', checks: ['operations.lint-ends-in-a-sentence'], moves: 'red', target: 'extension',
    file: 'out/src/lint-run.js',
    find: '    const checked = counts.checked;',
    replace: '    const checked = undefined;',
    says: 'the lint\'s closing sentence omits how many entities were checked',
  },
  {
    name: 'build-notification-miscounts', scenario: 'storefront', checks: ['operations.build-ends-in-words-and-writes-its-files'], moves: 'red', target: 'extension',
    file: OPERATIONS,
    find: "void vscode.window.showInformationMessage(l10n.t('Aggrega: built {0} — {1} file(s) written to {2}/.', release, files.length,",
    replace: "void vscode.window.showInformationMessage(l10n.t('Aggrega: built {0} — {1} file(s) written to {2}/.', release, files.length + 1,",
    says: 'the build\'s notification counts one file more than the build wrote',
  },
  {
    name: 'spawn-error-without-its-path', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-compiler-is-named'], moves: 'red', target: 'extension',
    file: DAEMON,
    find: '    handleSpawnError(err) {\n        this.rejectPending(err);\n    }',
    replace: "    handleSpawnError(err) {\n        this.rejectPending(new Error('the language server could not be started'));\n    }",
    says: 'a failure to start the binary is handed on as a sentence of the client\'s own, without the fields the runtime attached to it, so what is wrong with the path cannot be told',
  },
  {
    name: 'spawn-error-narrated-in-the-runtimes-terms', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-compiler-is-named'], moves: 'red', target: 'extension',
    file: DAEMON,
    find: '    handleSpawnError(err) {\n        this.rejectPending(err);',
    replace: '    handleSpawnError(err) {\n        this.log(`subprocess error: ${err.message}`);\n        this.rejectPending(err);',
    says: 'a failure to start the binary is written to the channel in the runtime\'s own terms as well, beside the sentence saying what is wrong',
  },
  {
    name: 'binary-path-button-opens-the-extensions-settings', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-compiler-is-named'], moves: 'red', target: 'extension',
    file: 'out/src/settings.js', find: '    return `@id:${key}`;', replace: "    return '@ext:aggrega-ai.aggrega';",
    says: 'the button that opens the setting naming the compiler opens the settings narrowed to the extension instead of to that one setting',
  },
  {
    name: 'refusal-kept-from-the-graph-panel', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-catalog-and-unreachable-registry-are-named'], moves: 'red', target: 'extension',
    file: GRAPH_FAILURE, find: GRAPH_FAILURE_TOLD, replace: "    sinks.notifyPanel({ message: 'The graph could not be drawn.', line: 'The graph could not be drawn.' });",
    says: 'a failed drawing is reported to the panel in a sentence of the extension\'s own, without the language server\'s reason, while the channel and the Problems panel still carry it',
  },
  {
    name: 'empty-panel-words-the-failure-itself', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-catalog-and-unreachable-registry-are-named'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '      : (line || `${subject}${message}`), true);', replace: '      : `${subject}${message}`, true);',
    says: 'a graph panel with nothing drawn words a failed drawing itself, as the Release and the compiler\'s words, rather than in the line the extension handed it saying the topology could not be drawn',
  },
  {
    name: 'refusal-carries-the-transport-code', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-catalog-and-unreachable-registry-are-named'], moves: 'red', target: 'extension',
    file: ERROR_TEXT, find: REFUSAL_LINE, replace: '        return `code=${err.code} ${err.message}`;',
    says: 'a language-server refusal reaches the reader with the transport\'s numeric code ahead of its words',
  },
  {
    name: 'graph-failure-line-names-the-request', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-catalog-and-unreachable-registry-are-named'], moves: 'red', target: 'extension',
    file: GRAPH_FAILURE, find: GRAPH_FAILURE_LINE, replace: '    const line = `irGraph failed for ${release}: ${message}`;',
    says: 'the line for a drawing that could not be made, on the channel and in the panel, names the request carrying it rather than the topology a reader asked for',
  },
  {
    name: 'configuration-restart-offered-and-not-made', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-catalog-and-unreachable-registry-are-named'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        if (choice === daemon_status_1.RESTART_SERVER_ACTION) {\n            void vscode.commands.executeCommand(daemon_status_1.RESTART_COMMAND);\n        }\n    },\n    restartForWrite:',
    replace: '        void choice;\n    },\n    restartForWrite:',
    says: 'pressing the restart on the warning that a configuration file changed restarts nothing, so the language server goes on answering under the configuration it started with',
  },
  {
    name: 'finding-cut-at-its-first-clause', scenario: 'storefront', checks: ['settings-that-are-wrong.missing-catalog-and-unreachable-registry-are-named'], moves: 'red', target: 'extension',
    file: 'out/src/diagnostics-shape.js', find: '        message: d.message,', replace: "        message: d.message.split('; ')[0],",
    says: 'a finding\'s message is cut at its first clause, so an entity file\'s entry for a missing catalog directory drops where the directory is listed and what to do about it',
  },
  {
    name: 'validate-sends-the-release-as-the-file', scenario: 'storefront', checks: ['settings-that-are-wrong.failing-dependencies-are-not-filed-on-a-ci-workflow'], moves: 'red', target: 'extension',
    file: EXTENSION, find: "client.request('aggrega/validate', validateParamsFor(doc), signal)",
    replace: "client.request('aggrega/validate', { ...validateParamsFor(doc), file: selectedRelease() ?? doc.uri.fsPath }, signal)",
    says: 'Validate, pressed, names the selected Release as the file of the document in front, so the language server answers that document as the Release\'s own and files a failure of the Release\'s dependencies on whatever it holds',
  },
  {
    name: 'column-grips-not-resizable', scenario: 'storefront',
    checks: ['config-panel.setting-column-follows-its-grip-and-stops-at-its-floor', 'config-panel.source-column-follows-its-grip-and-keeps-its-paths-inside'],
    moves: 'red', target: 'extension',
    file: 'media/config.css', find: '  resize: horizontal;\n', replace: '',
    says: 'the configuration panel\'s labelled headings are drawn without the resizing rule, so the editor draws no grip to drag',
  },
  {
    name: 'column-grips-held-short-of-their-room', scenario: 'storefront',
    checks: ['config-panel.setting-column-follows-its-grip-and-stops-at-its-floor', 'config-panel.source-column-follows-its-grip-and-keeps-its-paths-inside'],
    moves: 'red', target: 'extension',
    file: 'media/config.css', find: '  resize: horizontal;\n', replace: '  resize: horizontal;\n  max-width: 9rem;\n',
    says: 'the configuration panel\'s labelled headings are held to a maximum width of 9rem, so a dragged column stops widening there, short of the pointer, while the other columns still have room to give',
  },
  {
    name: 'shape-switch-not-allowed-to-run', scenario: 'storefront', checks: ['config-panel.explanation-and-shape-switch-work-beside-the-grips'], moves: 'red', target: 'extension',
    file: 'out/src/config-view.js',
    find: 'enableCommandUris: [config_render_1.PRESENTATION_TOGGLE_COMMAND],',
    replace: 'enableCommandUris: [],',
    says: 'the configuration panel is created allowing no command to run from it, so its switch to the per-setting shape runs nothing',
  },
  {
    name: 'declaring-document-branch-removed', scenario: 'storefront',
    checks: ['inspect.catalog-row-refused-for-its-document-names-it-and-opens-it', 'inspect.commands-panel-refused-for-its-document-ends-as-the-row-does'],
    moves: 'red', target: 'extension', ...declaringDocumentBranchRemoved(),
  },
  {
    name: 'commands-panel-inspects-on-its-own', scenario: 'storefront', checks: ['inspect.commands-panel-refused-for-its-document-ends-as-the-row-does'], moves: 'red', target: 'extension',
    file: OPERATIONS,
    find: '    await (0, inspection_1.inspectEntity)(deps, subject.name);',
    replace: "    try {\n        await (0, open_document_1.openDocument)(JSON.stringify(await deps.entityDefinition(subject.name), null, 2), 'json');\n    }\n    catch (err) {\n        await reportDaemonFailure(deps, err, 'The inspection');\n    }",
    says: 'the Commands panel composes an inspection of its own rather than the one the Catalog panel row runs, ending a refusal as an operation that did not complete',
  },
  {
    name: 'cache-miss-asks-first', scenario: 'storefront', checks: ['language-features.hover-after-a-change-on-disk-answers-without-asking'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '    return (0, cache_miss_1.recoverFromCacheMiss)({',
    replace: "    if ((await vscode.window.showInformationMessage('Aggrega has no cached state for ' + path.basename(doc.uri.fsPath) + '. Revalidate?', 'Revalidate')) !== 'Revalidate') {\n        return null;\n    }\n    return (0, cache_miss_1.recoverFromCacheMiss)({",
    says: 'a language request the language server answers "file not validated" first raises a notification asking "Revalidate?", and the document is validated and the request sent again only once it is pressed',
  },
  // ---- the workspace above the folder ----
  {
    name: 'options-withdrawn-while-build-cannot-run', scenario: 'workspace-above',
    checks: ['build-options.control-is-drawn-disabled-while-build-cannot-run', 'build-options.choosing-a-release-moves-nothing-under-the-pointer'], moves: 'red', target: 'extension',
    file: RENDER,
    find: "    const dials = dialsFor(op.id);\n    if (dials === null) {\n        return '';\n    }",
    replace: "    if ((body.unavailable[op.id] ?? null) !== null) {\n        return '';\n    }\n    const dials = dialsFor(op.id);\n    if (dials === null) {\n        return '';\n    }",
    says: 'the Build options control is withdrawn while Build cannot run and drawn once it can, so the flow re-wraps as a Release is selected',
  },
  {
    name: 'build-sends-no-output-parent', scenario: 'workspace-above', checks: ['build.writes-beneath-the-opened-folder-and-says-where'], moves: 'red', target: 'extension',
    file: 'out/src/workspace.js',
    find: '    return relativeIfInside(workspaceRoot, projectFolder);\n}\n// compareWorkspaceWithFolder',
    replace: '    return null;\n}\n// compareWorkspaceWithFolder',
    says: 'a build is sent without the folder it is to write beneath, so it writes where a build at the workspace root writes',
  },
  {
    name: 'options-control-named-adjustments', scenario: 'workspace-above', checks: ['build-options.control-is-named-build-options', 'build-options.name-carries-no-count'], moves: 'red', target: 'extension',
    file: RENDER,
    find: "            return l10n.t('Build options');",
    replace: "            return l10n.t('Build adjustments');",
    says: 'the control beside Build is named "Build adjustments", with nothing ticked and with an option ticked alike',
  },
  {
    name: 'options-menu-named-adjustments', scenario: 'workspace-above', checks: ['build-options.menu-opens-below-the-chevron-aligned-right'], moves: 'red', target: 'extension',
    file: 'out/src/operation-menus.js',
    find: "const BUILD_DIALS_MENU_LABEL = l10n.t('Options for the next build');",
    replace: "const BUILD_DIALS_MENU_LABEL = l10n.t('Adjustments for the next build');",
    says: 'the menu beside Build is named "Adjustments for the next build"',
  },
  {
    name: 'options-menu-opens-on-the-side-with-less-room', scenario: 'workspace-above', checks: ['build-options.menu-opens-below-the-chevron-aligned-right'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: MENU_SIDE, replace: '    const upward = !(above > below);',
    says: 'a menu opens on the side of its control where the view has less room, so the menu beside Build opens above its chevron',
  },
  {
    name: 'row-press-closes-the-menu', scenario: 'workspace-above', checks: ['build-options.row-ticks-without-building-and-keeps-the-menu-open'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT,
    find: "      if (menu) { vscode.postMessage({ type: 'dials', set: dialsSetIn(menu) }); }\n      return;",
    replace: "      if (menu) { vscode.postMessage({ type: 'dials', set: dialsSetIn(menu) }); }\n      closeMenu();\n      return;",
    says: 'pressing a row of the Build options menu closes the menu',
  },
  {
    name: 'build-options-left-open-when-the-panel-loses-focus', scenario: 'workspace-above', checks: ['build-options.menu-closes-on-each-gesture'], moves: 'red', target: 'extension',
    ...OUTSIDE_PRESS_IGNORED,
  },
  {
    name: 'caret-out-of-the-walk', scenario: 'workspace-above', checks: ['build-options.keyboard-reaches-the-chevron-after-build'], moves: 'red', target: 'extension',
    file: RENDER,
    find: 'data-dials="${(0, html_1.escapeHtml)(op.id)}" data-focus-key="${(0, html_1.escapeHtml)(control)}"',
    replace: 'data-dials="${(0, html_1.escapeHtml)(op.id)}"',
    says: 'the chevron beside Build is taken out of the arrow-key walk',
  },
  {
    name: 'auto-pull-on-at-every-start', scenario: 'workspace-above', checks: ['build-options.tick-is-not-kept-across-a-reload'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '    dialsOn = [];', replace: "    dialsOn = ['autoPull'];",
    says: 'every window starts with Auto pull ticked, as a tick kept across a reload would leave it',
  },
  {
    name: 'requested-refusal-held-back', scenario: 'workspace-above', checks: ['build.missing-lockfile-refusal-offers-the-remedy'], moves: 'red', target: 'extension',
    file: 'out/src/error-surfaces.js', find: "    if (ctx.whoAsked === 'reader') {", replace: '    if (false) {',
    says: 'a build the reader pressed that is refused for a missing lockfile is answered as a redraw nobody asked for: an informational notice, held back on the second press',
  },
  {
    name: 'refusal-raised-twice', scenario: 'workspace-above', checks: ['build.missing-lockfile-refusal-offers-the-remedy'], moves: 'red', target: 'extension',
    file: OPERATIONS,
    find: "await (0, cli_operation_1.reportOutcome)(deps, l10n.t('The build'), outcome, true, { notified: routed === 'notified' });",
    replace: "await (0, cli_operation_1.reportOutcome)(deps, l10n.t('The build'), outcome, true, { notified: false });",
    says: 'a build refused for a missing lockfile raises its own failure notification beside the notice, two notifications for one fault',
  },
  {
    name: 'notice-pull-typed-into-a-terminal', scenario: 'workspace-above', checks: ['lockfile-notice.pull-runs-the-panels-pull-and-opens-no-terminal'], moves: 'red', target: 'extension',
    file: 'out/src/error-surfaces.js',
    find: '            ctx.pull(release);',
    replace: "            require('vscode').window.createTerminal({ name: 'Aggrega Lockfile' }).sendText('aggrega pull --release \"' + release + '\"', true);",
    says: 'the missing-lockfile notice\'s Pull opens a terminal and types the pull there, so what runs is whatever `aggrega` that terminal finds, with no progress and no ending of the Commands panel\'s Pull',
  },
  {
    name: 'unasked-notice-never-held-back', scenario: 'workspace-above', checks: ['lockfile-notice.saves-with-the-graph-open-raise-it-at-most-once'], moves: 'red', target: 'extension',
    file: 'out/src/error-surfaces.js', find: '    if (!shouldShowNotice(ctx, types_1.ERR_LOCKFILE_ABSENT)) {', replace: '    if (false) {',
    says: 'a refusal for a missing lockfile that nobody asked for — an open graph redrawn after a save — raises its notice every time, however recently it was shown',
  },
  {
    name: 'resolution-not-listed', scenario: 'workspace-above', checks: ['build.auto-pull-fills-the-lockfile-then-builds'], moves: 'red', target: 'extension',
    file: 'out/src/build-report.js',
    find: '        ...dependencyResolutionLines(report.dependencyResolution),\n',
    replace: '',
    says: 'a build that resolved its dependencies first lists nothing about the resolution, going straight from its opening line to its advisories and files',
  },
  {
    name: 'resolution-source-not-named', scenario: 'workspace-above', checks: ['build.auto-pull-fills-the-lockfile-then-builds'], moves: 'red', target: 'extension',
    file: 'out/src/build-report.js',
    find: "    return `  ${ref.source ? l10n.t('{0}, source: {1}', pinned, ref.source) : pinned}`;",
    replace: '    return `  ${pinned}`;',
    says: 'each reference a build\'s resolution pinned is listed without where the resolution took it from, although the answer names it',
  },
  {
    name: 'pull-complete-counts-reordered', scenario: 'workspace-above', checks: ['build.auto-pull-fills-the-lockfile-then-builds'], moves: 'red', target: 'extension',
    file: 'out/src/build-report.js',
    find: '        + `source_artifacts=${report.sourceArtifacts}, external_inputs=${report.externalInputs}${trusted})`);',
    replace: '        + `external_inputs=${report.externalInputs}, source_artifacts=${report.sourceArtifacts}${trusted})`);',
    says: 'the line closing a build\'s resolution gives its external inputs before its source artifacts, unlike the command line\'s own line for the same pull',
  },
  {
    name: 'auto-pull-sent-off', scenario: 'workspace-above', checks: ['build.auto-pull-fills-the-lockfile-then-builds'], moves: 'red', target: 'extension',
    file: 'out/src/build-dials.js',
    find: '        [exports.AUTO_PULL_DIAL]: on.includes(exports.AUTO_PULL_DIAL),',
    replace: '        [exports.AUTO_PULL_DIAL]: false,',
    says: 'a build is sent with Auto pull off whatever the box beside it shows',
  },
  {
    name: 'preview-carries-auto-pull', scenario: 'workspace-above', checks: ['preview.never-carries-auto-pull'], moves: 'red', target: 'extension',
    file: 'out/src/build-dials.js',
    find: 'function buildPreviewParams(release, outputParent) {\n    const params = { release };',
    replace: 'function buildPreviewParams(release, outputParent) {\n    const params = { release, [exports.AUTO_PULL_DIAL]: true };',
    says: 'the preview is sent with Auto pull on',
  },
  {
    name: 'command-line-not-written', scenario: 'workspace-above', checks: ['output-channel.command-run-operations-write-a-dollar-line'], moves: 'red', target: 'extension',
    file: 'out/src/cli-operation.js',
    find: '    out.appendLine(`\\n$ ${bin} ${args.join(\' \')}   (cwd: ${root})`);',
    replace: '',
    says: 'an operation run as a command no longer writes its command line to the channel',
  },
  {
    name: 'build-writes-a-command-line', scenario: 'workspace-above', checks: ['output-channel.server-operations-write-no-dollar-line'], moves: 'red', target: 'extension',
    file: OPERATIONS,
    find: "    out.appendLine(`\\n${l10n.t('Build of {0}.', release)}`);",
    replace: "    out.appendLine(`\\n$ aggrega build --release ${release}\\n${l10n.t('Build of {0}.', release)}`);",
    says: 'a build writes a command line to the channel before its report, as an operation run as a command does',
  },
  // ---- the language server killed from outside ----
  {
    name: 'restart-ending-in-its-handshake-taken-as-deliberate', scenario: 'storefront-killed-server', checks: ['language-server.restarts-after-dying-during-its-handshake'], moves: 'red', target: 'extension',
    file: DAEMON,
    find: '        this.spawnAndInitialize().then(undefined, (err) => {\n            if (generation !== this.generation) {',
    replace: '        this.spawnAndInitialize().then(undefined, (err) => {\n            if (true) {',
    says: 'a server started again that ends before it answers is taken for one stopped on purpose, so nothing starts another, nothing is raised and the channel says nothing more',
  },
  {
    name: 'respawn-bound-one-short', scenario: 'storefront-killed-server', checks: ['language-server.stopped-responding-after-the-respawn-bound'], moves: 'red', target: 'extension',
    file: DAEMON, find: '        return this.attempts.length < this.attemptLimit;', replace: '        return this.attempts.length + 1 < this.attemptLimit;',
    says: 'a respawn is allowed only while one more would still be under the bound, so a bound of N allows N − 1 restarts, as counting the end being handled against the bound does',
  },
  {
    name: 'restart-names-no-version', scenario: 'storefront-killed-server', checks: ['language-server.restart-notification-names-the-running-version'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: "serverInPlaceMessage)('restarted', daemon?.getServerInitMetadata()?.version)",
    replace: "serverInPlaceMessage)('restarted', undefined)",
    says: 'the notification a restart ends in is handed no version, so it says the version was not reported whatever the running server reported',
  },
  {
    name: 'start-names-no-version', scenario: 'storefront-killed-server', checks: ['language-server.start-notification-names-the-running-version'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: "serverInPlaceMessage)('started', daemon?.getServerInitMetadata()?.version)",
    replace: "serverInPlaceMessage)('started', undefined)",
    says: 'the notification a start ends in is handed no version, so it says the version was not reported whatever the server started reported',
  },
  {
    name: 'server-line-misses-a-stop', scenario: 'storefront-killed-server', checks: ['welcome-page.server-line-follows-a-restart-and-a-stop'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js',
    find: "        panel.webview.postMessage({ type: 'server', html: (0, welcome_render_1.serverHtml)(deps.readServerStanding()) });",
    replace: "        const standing = deps.readServerStanding();\n        if (standing.reading !== 'notRunning') {\n            panel.webview.postMessage({ type: 'server', html: (0, welcome_render_1.serverHtml)(standing) });\n        }",
    says: 'the welcome page\'s last line follows every move of the language server but one that reads not running, so a stopped server goes on reading as it read before it stopped',
  },
  {
    name: 'server-line-version-dropped', scenario: 'storefront-killed-server', checks: ['welcome-page.server-line-names-the-version-when-started-again'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        version: daemon?.getServerInitMetadata()?.version ?? null,',
    replace: '        version: null,',
    says: 'the welcome page is handed no version for the running language server, so its last line says the version was not reported whatever the server reported',
  },
  {
    name: 'failed-start-read-as-not-running', scenario: 'storefront-killed-server', checks: ['welcome-page.server-line-says-a-start-failed'], moves: 'red', target: 'extension',
    file: 'out/src/daemon-status.js',
    find: "    return standing === 'notRunning' && lastStartFailed ? 'failedToStart' : standing;",
    replace: '    return standing;',
    says: 'a language server whose last start failed is read as one that is not running, so the welcome page\'s last line never says a start failed',
  },
  {
    name: 'error-at-activation', scenario: 'storefront-killed-server', checks: ['language-server.starts-without-an-error-notification'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: "    outputChannel = vscode.window.createOutputChannel('Aggrega');\n    context.subscriptions.push(outputChannel);",
    replace: "    outputChannel = vscode.window.createOutputChannel('Aggrega');\n    context.subscriptions.push(outputChannel);\n    void vscode.window.showErrorMessage('Aggrega: an error raised at activation, where none is due.');",
    says: 'an error notification is raised as the extension activates',
  },
  // ---- the storefront folder with registries ----
  {
    name: 'copies-the-name', scenario: 'storefront-with-registries', checks: ['catalog-search.lists-matches-and-copies-a-reference'], moves: 'red', target: 'extension',
    file: 'out/src/catalog-views.js', find: '    await vscode.env.clipboard.writeText(pick.uri);', replace: '    await vscode.env.clipboard.writeText(pick.label);',
    says: 'choosing a match copies its name instead of its reference',
  },
  {
    name: 'rows-mark-the-withdrawn', scenario: 'storefront-with-registries', checks: ['catalog-search.rows-carry-no-withdrawal-marking'], moves: 'red', target: 'extension',
    file: SEARCH_RUN,
    find: "        description: [record.kind, record.version].filter(Boolean).join(' '),",
    replace: "        description: [record.kind, record.version, ...(record.retracted ?? []).map((v) => `retracted ${v}`)].filter(Boolean).join(' '),",
    says: 'a match row names the versions withdrawn beside the one it offers',
  },
  {
    name: 'no-freshness-lines', scenario: 'storefront-with-registries', checks: ['catalog-search.index-freshness-is-named-in-the-channel'], moves: 'red', target: 'extension',
    file: SEARCH_RUN, find: '    for (const line of freshnessReport(doc)) {', replace: '    for (const line of []) {',
    says: 'a search writes nothing to the channel about the indexes it read',
  },
  {
    name: 'build-advice-left-off-its-line', scenario: 'storefront-with-registries', checks: ['catalog-search.index-freshness-is-named-in-the-channel'], moves: 'red', target: 'extension',
    file: SEARCH_RUN,
    find: "    for (const host of doc.missingIndexHosts ?? []) {\n        lines.push(l10n.t('{0}.', notSearched([host])));\n    }",
    replace: '    for (const host of doc.missingIndexHosts ?? []) {\n        lines.push(`registry ${host}: no local index has been built.`);\n    }\n    if ((doc.missingIndexHosts ?? []).length > 0) {\n        lines.push(\'Refresh with “Update index” in the Registries panel.\');\n    }',
    says: 'a registry with no index is named on a line of its own and the advice to refresh follows every per-registry line, so it reads as advice about the healthy registry\'s index',
  },
  {
    name: 'no-matches-read-as-no-registries', scenario: 'storefront-with-registries', checks: ['catalog-search.nothing-matched-names-the-filter'], moves: 'red', target: 'extension',
    file: SEARCH_RUN,
    find: '            message: noMatchesMessage(doc, filter),',
    replace: '            message: exports.NO_REGISTRIES_MESSAGE,',
    says: 'a search that matched nothing is answered as a search with no registry configured',
  },
  {
    name: 'empty-answer-names-no-registry-left-unsearched', scenario: 'storefront-with-registries', checks: ['catalog-search.nothing-matched-names-the-filter'], moves: 'red', target: 'extension',
    file: SEARCH_RUN, find: '    if (missing.length === 0) {', replace: '    if (true) {',
    says: 'a search that matched nothing says only that, naming no configured registry it could not search',
  },
  {
    name: 'index-build-never-settles', scenario: 'storefront-with-registries', checks: ['registries-panel.update-index-ends-with-a-registry-whose-listing-repeats'], moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js',
    find: '(title, (signal) => (0, registry_index_request_1.runIndexBuild)(deps, registry, signal));',
    replace: '(title, (signal) => new Promise(() => { void (0, registry_index_request_1.runIndexBuild)(deps, registry, signal); }));',
    says: 'Update index sends the build and runs it behind a progress notification whose work never settles, so the notification stays up after the answer',
  },
  {
    name: 'unindexed-registries-read-as-complete', scenario: 'storefront-with-registries', checks: ['registries-panel.update-index-names-the-registry-whose-listing-repeats-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: INDEX_REQUEST, find: '    if (failed.length > 0) {', replace: '    if (false) {',
    says: 'an index build whose answer names registries it could not index ends as one that completed',
  },
  {
    name: 'every-registry-named-unindexed', scenario: 'storefront-with-registries', checks: ['registries-panel.update-index-reports-the-registry-beside-it-indexed'], moves: 'red', target: 'extension',
    file: INDEX_REQUEST,
    find: '    const failed = hosts.filter((host) => host.error);',
    replace: '    const failed = hosts;',
    says: 'an index build\'s ending names every registry it walked as missed, the ones it indexed included',
  },
  {
    name: 'unreached-registry-named-in-the-compilers-words-alone', scenario: 'storefront-with-registries', checks: ['registries-panel.update-index-names-a-registry-it-could-not-reach'], moves: 'red', target: 'extension',
    file: INDEX_REQUEST, find: HOST_LINE_READS_REACH, replace: '        return false',
    says: 'an index build\'s line for a registry the answer marks not reached names it by the compiler\'s words alone, as any other failure',
  },
  {
    name: 'failed-registry-read-as-not-reached', scenario: 'storefront-with-registries', checks: ['registries-panel.update-index-names-a-registry-it-could-not-reach'], moves: 'red', target: 'extension',
    file: INDEX_REQUEST, find: HOST_LINE_READS_REACH, replace: '        return true',
    says: 'an index build\'s line for every registry that failed names it as not reached, the one that answered and failed otherwise included',
  },
  {
    name: 'trust-reason-dropped', scenario: 'storefront-with-registries', checks: ['registration.says-an-entry-carries-no-trust-where-none-is-advertised'], moves: 'red', target: 'extension',
    file: REGISTRATION_OUTCOME, find: "        : trust.reason ? ` ${trust.reason}` : '';", replace: "        : '';",
    says: 'a registration\'s trust clause drops the answer\'s own account of why no advertised policy was taken',
  },
  {
    name: 'unreached-registration-read-as-not-advertising', scenario: 'storefront-with-registries', checks: ['registration.names-a-registry-it-could-not-reach'], moves: 'red', target: 'extension',
    file: REGISTRATION_OUTCOME, find: '    if (trust.unreachable === true) {', replace: '    if (false) {',
    says: 'a registration whose answer marks the registry not reached says it advertises no trust policy, an answer the registry never gave',
  },
  {
    name: 'baseline-unread', scenario: 'storefront-with-registries', checks: ['registration.says-the-hub-took-its-built-in-baseline-offline'], moves: 'red', target: 'extension',
    file: REGISTRATION_OUTCOME, find: '    if (trust.baseline) {', replace: '    if (false) {',
    says: 'an answer carrying the built-in trust baseline is read as one naming no trust outcome',
  },
  {
    name: 'refusal-short-code-cut', scenario: 'storefront-with-registries', checks: ['registration.refusal-carries-the-servers-words'], moves: 'red', target: 'extension',
    file: ERROR_TEXT,
    find: REFUSAL_LINE,
    replace: "        return err.message.replace(/^E\\d{4}: /, '') || exports.REFUSAL_WITHOUT_WORDS;",
    says: 'a language-server refusal reaches the reader with the short code it opens with cut off',
  },
  {
    name: 'trust-question-not-asked', scenario: 'storefront-with-registries', checks: ['registration.asks-for-a-trust-policy-where-the-registry-advertises-none'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: ASKS_FOR_TRUST, replace: '    return result.trust.notAdvertised === true && result.trust.pinned;',
    says: 'an answer saying the registry advertises no trust policy is read as one leaving nothing to ask',
  },
  {
    name: 'declined-registration-requires-signatures', scenario: 'storefront-with-registries', checks: ['registration.declined-writes-what-the-command-line-writes'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: REGISTRATION_REQUEST, replace: REGISTRATION_REQUEST.replace('(destination) };', '(destination), requireSignatures: true };'),
    says: 'every registration the extension composes states a signature requirement the reader never asked for',
  },
  {
    name: 'identity-checked-before-sending', scenario: 'storefront-with-registries', checks: ['registration.refuses-a-malformed-identity-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: '        request.identities = [...byHand.identities];',
    replace: '        request.identities = byHand.identities.filter((i) => /^[^=]+=[^=]+$/.test(i));',
    says: 'an identity the extension judges malformed is dropped before the request goes out, so the compiler never refuses it',
  },
  {
    name: 'supplied-key-left-out', scenario: 'storefront-with-registries', checks: ['registration.writes-the-identities-and-key-supplied'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: '        request.keyPath = byHand.keyPath;\n', replace: '',
    says: 'the registration composed from the reader\'s answers leaves out the key file they chose',
  },
  {
    name: 'baseline-followed-by-a-question', scenario: 'storefront-with-registries', checks: ['registration.asks-nothing-after-the-hubs-built-in-baseline'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: ASKS_FOR_TRUST, replace: '    return !result.trust.pinned;',
    says: 'every answer that pinned no advertised policy is followed by the question, the hub on its built-in baseline included',
  },
  {
    name: 'offline-refusal-code-misread', scenario: 'storefront-with-registries', checks: ['registration.asks-for-a-trust-policy-after-the-offline-refusal'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: OFFLINE_REFUSAL_CODE, replace: OFFLINE_REFUSAL_CODE.replace("'offline-registration-without-trust-policy'", "'malformed-trust-policy'"),
    says: 'the offline refusal is recognised by a code it does not carry, so it is followed by no question',
  },
  {
    name: 'refused-key-file-content-shown', scenario: 'storefront-with-registries', checks: ['registration.refuses-a-key-file-that-is-not-a-public-key-without-showing-its-content'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: BY_HAND_REFUSAL,
    replace: BY_HAND_REFUSAL.replace('    catch (err) {\n', "    catch (err) {\n        if (request.keyPath !== undefined && err && typeof err.message === 'string') { err.message = err.message.replace('<redacted>', JSON.stringify(require('fs').readFileSync(request.keyPath, 'utf8'))); }\n"),
    says: 'the refusal of a registration carrying a key file is shown with that file\'s content in place of the value the compiler withheld',
  },
  // ---- the Releases with catalog directories of their own ----
  {
    name: 'lint-read-as-one-catalog', scenario: 'releases-with-own-catalogs', checks: ['lint.reports-each-release-pass-with-the-directories-it-read'], moves: 'red', target: 'extension',
    file: 'out/src/lint-run.js',
    find: '    return Array.isArray(answer.passes) && answer.passes.length > 0 ? answer.passes : null;',
    replace: '    return null;',
    says: 'every whole-catalog answer is read as one catalog: its per-Release passes are set aside, so the channel names no pass and the ending states one total',
  },
  {
    name: 'release-reading-two-variants', scenario: 'releases-with-own-catalogs', checks: ['lint.reads-no-variant-beside-another'], moves: 'red', target: 'folder',
    file: '.aggrega-config.yaml', find: '        - catalog-helm-synth\n', replace: '        - catalog-helm-synth\n        - catalog-compose\n',
    says: 'the folder\'s configuration gives release-helm-synth.yaml catalog-compose beside its own directory, so its pass reads two variants\' core/datastore/mariadb at once',
  },
  {
    name: 'lint-finding-line-in-brackets', scenario: 'releases-with-own-catalogs', checks: ['lint.writes-each-finding-as-the-command-line-prints-it'], moves: 'red', target: 'extension',
    file: 'out/src/lint-run.js',
    find: '    return `${commandLineSeverity(d.severity)}:${named} ${d.message}${originClause(d)}`;',
    replace: '    return d.code ? `[${d.severity}] ${d.code}: ${d.message}` : `[${d.severity}] ${d.message}`;',
    says: 'each finding line on the channel opens with the language server\'s tier word in brackets and carries no short code, so it is not the row the command line prints for the finding',
  },
  {
    name: 'build-sent-for-the-compose-release', scenario: 'releases-with-own-catalogs', checks: ['build.each-release-matches-the-command-line-from-its-own-catalog'], moves: 'red', target: 'extension',
    file: BUILD_DIALS, find: BUILD_RELEASE_PARAM, replace: BUILD_RELEASE_PARAM.replace('release,', "release: 'release-compose.yaml',"),
    says: 'every build is sent for release-compose.yaml whichever Release is selected, so each writes what that Release reads from its own catalog directory',
  },
  {
    name: 'build-sent-for-the-synthesised-release', scenario: 'releases-with-own-catalogs', checks: ['build.managed-chart-release-matches-the-command-line-from-its-own-catalog'], moves: 'red', target: 'extension',
    file: BUILD_DIALS, find: BUILD_RELEASE_PARAM, replace: BUILD_RELEASE_PARAM.replace('release,', "release: 'release-helm-synth.yaml',"),
    says: 'every build is sent for release-helm-synth.yaml whichever Release is selected, so the managed-chart Release writes the self-contained Kubernetes Release\'s files',
  },
  {
    name: 'workspace-list-removed', scenario: 'releases-with-own-catalogs', checks: ['build.unmapped-release-matches-the-command-line-from-the-workspace-list'], moves: 'red', target: 'folder',
    file: '.aggrega-config.yaml', find: 'workspace:\n  catalog_dirs:\n    - catalog-compose\n  releases:\n', replace: 'workspace:\n  releases:\n',
    says: 'the folder\'s configuration lists no catalog directory for the whole workspace, so a Release its map does not name has none of its own to read',
  },
  {
    name: 'graph-keeps-the-release-it-shows', scenario: 'releases-with-own-catalogs', checks: ['graph.shown-after-the-selection-moves-draws-the-selected-release'], moves: 'red', target: 'extension',
    file: 'out/src/graph-view.js', find: '        const release = deps.selectedRelease();', replace: '        const release = shownRelease ?? deps.selectedRelease();',
    says: 'showing the graph again draws the Release the open panel already shows, whichever Release is selected',
  },
  // ---- the requests answered in the selected Release's terms ----
  {
    name: 'composition-names-a-release-where-none-is-selected', scenario: SELECTED_RELEASE, checks: ['no-release.each-surface-answers-in-the-workspaces-own-terms'], moves: 'red', target: 'extension',
    file: RELEASE_TERMS, find: '    if (!selectedRelease) {\n        return { ...params };\n    }', replace: "    if (!selectedRelease) {\n        return { ...params, release: 'release-compose.yaml' };\n    }",
    says: 'every request answered in a Release\'s terms names release-compose.yaml where no Release is selected',
  },
  {
    name: 'catalog-index-asked-with-no-release', scenario: SELECTED_RELEASE, checks: ['catalog-panel.lists-what-the-selected-release-reads-and-follows-the-selection'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '(0, release_terms_1.catalogIndexParams)(selectedRelease())', replace: '(0, release_terms_1.catalogIndexParams)(null)',
    says: 'the Catalog panel\'s list, and every chooser offering the workspace\'s entities, is asked for with no Release whichever is selected',
  },
  {
    name: 'catalog-panel-not-read-again-on-a-move', scenario: SELECTED_RELEASE, checks: ['catalog-panel.lists-what-the-selected-release-reads-and-follows-the-selection'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    releaseSelection?.onMove(() => {\n        workspaceCatalogView?.refresh();\n', replace: '    releaseSelection?.onMove(() => {\n',
    says: 'the Catalog panel is not read again when the selected Release moves, so it goes on listing what it listed before the move',
  },
  { name: 'definition-composed-with-no-release', scenario: SELECTED_RELEASE, checks: ['go-to-definition.opens-the-selected-releases-variant'], moves: 'red', target: 'extension', ...cursorRequestComposedWithNoRelease('lspDefinitionToResolve', 'go-to-definition') },
  { name: 'hover-composed-with-no-release', scenario: SELECTED_RELEASE, checks: ['hover.renders-the-selected-releases-variant'], moves: 'red', target: 'extension', ...cursorRequestComposedWithNoRelease('lspHoverToHover', 'the hover') },
  {
    name: 'completion-asked-in-an-earlier-text', scenario: 'exported-connection', checks: ['exported.accepting-the-offer-writes-the-target-once'], moves: 'red', target: 'extension',
    file: DOCUMENT_VALIDATIONS, find: 'return await holds(doc, key, deps.version(doc)) ? await track(questions, key, question()) : undefined;', replace: 'return await question();',
    says: 'a completion is asked at once, neither sending what was typed inside the pause nor waiting for it, so the range an accepted offer replaces is counted in the text before it',
  },
  {
    name: 'completion-composed-with-no-release', scenario: SELECTED_RELEASE, checks: ['completion.offers-what-the-selected-releases-catalog-declares'], moves: 'red', target: 'extension',
    file: TRANSLATOR, find: '    return (0, release_terms_1.inReleaseTerms)(params, selectedRelease);', replace: '    return (0, release_terms_1.inReleaseTerms)(params, null);',
    says: 'completion is asked with no Release whichever is selected',
  },
  {
    name: 'inspection-asked-with-no-release', scenario: SELECTED_RELEASE, checks: ['inspect.resolves-in-the-selected-releases-terms'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '(0, release_terms_1.entityDefinitionParams)(name, selectedRelease())', replace: '(0, release_terms_1.entityDefinitionParams)(name, null)',
    says: 'an inspection by name, from the Commands panel and from a Catalog row alike, is asked with no Release whichever is selected',
  },
  {
    name: 'row-check-composed-with-no-release', scenario: SELECTED_RELEASE, checks: ['catalog-row.check-runs-in-the-selected-releases-terms'], moves: 'red', target: 'extension',
    file: 'out/src/catalog-entity-operations.js', find: ", ...(0, release_terms_1.releaseFlag)(selectedRelease)];", replace: '];',
    says: 'the Catalog row\'s correctness check runs with no --release whichever Release is selected',
  },
  {
    name: 'may-attach-asked-with-no-release', scenario: SELECTED_RELEASE, checks: ['may-attach.lists-the-selected-releases-features'], moves: 'red', target: 'extension',
    file: ATTACHMENT_EDIT, find: '    return { graphNode: nodeId, release };', replace: '    return { graphNode: nodeId };',
    says: 'what may attach to a drawn node is asked with no Release',
  },
  // The graph panel saying it listens before its listener is in place. The
  // extension sends a panel nothing until it says so, and a message reaching the
  // panel's document before its listener is lost; the listener is put in place 8 s
  // late so the drawing sent when the panel says so certainly arrives first, as it
  // does on a busy machine when the panel says so too early.
  {
    name: 'graph-panel-says-it-listens-before-it-does', scenario: SELECTED_RELEASE, checks: ['may-attach.lists-the-selected-releases-features'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: "  window.addEventListener('message', (event) => {", replace: "  const listenLater = (h) => setTimeout(() => window.addEventListener('message', h), 8000);\n  listenLater((event) => {",
    says: 'the graph panel says it listens before its listener is in place, so the drawing sent when it says so reaches nobody',
  },
  // What the Catalog panel and the list of what may attach say about a link
  // leading out of the workspace: nothing while the folder holds none, read by the
  // checks that read both surfaces before one is placed, and the link named once
  // one is. The first plant is made for the checks among those that pass on the
  // product as it stands; the Catalog panel's reading in each selected Release's
  // terms is the same reading the first of them takes.
  {
    name: 'index-names-a-link-it-does-not', scenario: SELECTED_RELEASE,
    checks: ['no-release.each-surface-answers-in-the-workspaces-own-terms', 'may-attach.lists-the-selected-releases-features'],
    moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: '        unreadLinkedFiles: doc.unreadLinkedFiles ?? [],', replace: "        unreadLinkedFiles: [...(doc.unreadLinkedFiles ?? []), 'planted-link.yaml'],",
    says: 'every entity index answer is read as naming a link to a file it does not name, so the Catalog panel draws its row and the list of what may attach its line where no link leads out',
  },
  {
    name: 'catalog-links-row-never-drawn', scenario: SELECTED_RELEASE, checks: ['catalog-panel.names-the-link-leading-out-of-the-workspace'], moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: '    return links === null ? entities : [...entities, links];', replace: '    return entities;',
    says: 'the Catalog panel never draws its row naming the links leading out of the workspace that the language server did not read',
  },
  {
    name: 'may-attach-links-line-never-posted', scenario: SELECTED_RELEASE, checks: ['may-attach.names-the-link-leading-out-of-the-workspace'], moves: 'red', target: 'extension',
    file: ATTACH_CANDIDATES, find: "        const linksNote = 'line' in read ? read.line : null;", replace: '        const linksNote = null;',
    says: 'the list of what may attach is never posted the line naming the links leading out of the workspace that the language server did not read',
  },
  // A path of the folder replaced by a link leading out of the workspace, and the
  // refusal it earns, where the editor shows it.
  {
    name: 'refused-build-filed-nowhere', scenario: SELECTED_RELEASE, checks: ['build.refused-for-an-output-directory-leading-out-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: 'out/src/operation-refusals.js', find: '    return document ? [{ document, entry }] : [];', replace: '    return [];',
    says: 'a refused build, preview or graph files nothing in the Problems panel, whatever its refusal names',
  },
  { name: 'refused-pull-names-only-the-status', scenario: SELECTED_RELEASE, checks: ['pull.refused-for-a-lockfile-leading-out-in-the-compilers-words'], moves: 'red', target: 'extension', ...EXIT_STATUS_ALONE },
  {
    name: 'refused-list-read-rendered-as-a-string', scenario: SELECTED_RELEASE, checks: ['catalog-panel.refused-list-shows-the-language-servers-words'], moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: '        const message = (0, error_text_1.describeError)(err);', replace: '        const message = err instanceof Error ? err.message : String(err);',
    says: 'the Catalog panel renders a refused read of its list as the thrown value made a string, which reads "[object Object]" for a refusal the language server answered',
  },
  {
    name: 'finding-cut-at-its-first-sentence', scenario: SELECTED_RELEASE, checks: ['validation.finding-for-a-catalog-file-leading-out-is-the-language-servers-own'], moves: 'red', target: 'extension',
    file: 'out/src/diagnostics-shape.js', find: '        message: d.message,', replace: "        message: d.message.split('. ')[0],",
    says: 'a finding\'s message is cut at its first sentence, dropping what was not read and how to reach what is kept outside',
  },
  {
    name: 'graph-failure-line-without-the-reason', scenario: SELECTED_RELEASE, checks: ['graph.refused-for-a-catalog-file-leading-out-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: GRAPH_FAILURE, find: "    return l10n.t('The topology of {0} could not be drawn: {1}', release, message);", replace: "    return l10n.t('The topology of {0} could not be drawn.', release);",
    says: 'the line for a drawing that could not be made, on the channel and in a panel with nothing drawn, leaves out the compiler\'s words for why',
  },
  // The condition a refusal names, carried onto the Problems entry it is filed as.
  { name: 'refusal-entry-without-its-short-code', scenario: SELECTED_RELEASE, checks: ['build.refused-for-an-output-directory-leading-out-in-the-compilers-words'], moves: 'red', target: 'extension', ...REFUSAL_ENTRY_WITHOUT_ITS_CODES },
  { name: 'refusal-entry-without-its-short-code-storefront', scenario: 'storefront', checks: ['problems.refused-build-stays-on-the-release-through-its-close-until-a-build-resolves'], moves: 'red', target: 'extension', ...REFUSAL_ENTRY_WITHOUT_ITS_CODES },
  // ---- the workspace's default Release, recorded by the language server ----
  {
    name: 'default-release-written-by-the-extension', scenario: DEFAULT_RELEASE,
    checks: ['default-release.refused-where-its-directory-leads-out', 'default-release.refused-where-the-marker-leads-out', 'default-release.refused-where-the-marker-leads-nowhere-outside'],
    moves: 'red', target: 'extension',
    file: EXTENSION, find: DEFAULT_RELEASE_COMMAND,
    replace: `        require('fs').mkdirSync(require('path').join(workspaceRootForCommands, '.aggrega'), { recursive: true });\n        require('fs').writeFileSync(require('path').join(workspaceRootForCommands, '.aggrega', 'active-release'), selectedRelease() + '\\n');\n${DEFAULT_RELEASE_COMMAND}`,
    says: 'the command writes .aggrega/active-release itself, through whatever link stands at its place, before it asks the language server to',
  },
  {
    name: 'default-release-refusal-in-the-extensions-words', scenario: DEFAULT_RELEASE,
    checks: ['default-release.refused-where-its-directory-leads-out', 'default-release.refused-where-the-marker-leads-out', 'default-release.refused-where-the-marker-leads-nowhere-outside'],
    moves: 'red', target: 'extension',
    file: 'out/src/active-release-marker.js', find: MARKER_NOT_WRITTEN, replace: MARKER_NOT_WRITTEN.replace('(0, error_text_1.describeError)(err)', "'the language server refused it'"),
    says: 'a refused write of the marker ends in words of the extension\'s own in place of the compiler\'s',
  },
  {
    name: 'default-release-asked-of-the-reader', scenario: DEFAULT_RELEASE, checks: ['default-release.recorded-inside-and-started-on-once-the-remembered-choice-is-gone'], moves: 'red', target: 'extension',
    file: EXTENSION, find: "    return await daemon.request('aggrega/setActiveRelease', params);", replace: "    return await daemon.request('aggrega/activeRelease', params);",
    says: 'the command is sent to the language server as the request reading the default rather than the one recording it, so nothing is recorded',
  },
  // ---- the configuration file, as the actions that open it find it ----
  {
    name: 'configuration-leading-out-opened', scenario: 'configuration-file-leading-out',
    checks: ['configuration-file.release-configuration-command-leaves-one-leading-out-unopened', 'configuration-file.create-workspace-controls-leave-one-leading-out-unopened'],
    moves: 'red', target: 'extension',
    file: CONFIGURATION_OPENING, find: OPENING_DECIDED, replace: '    return OPENS;',
    says: 'a configuration file the language server names as leading out of the workspace is opened like any other',
  },
  {
    name: 'configuration-withheld-with-no-server', scenario: 'configuration-file-invalid', checks: ['configuration-file.release-configuration-command-opens-an-invalid-one'], moves: 'red', target: 'extension',
    file: CONFIGURATION_OPENING, find: '    catch {\n        return OPENS;\n    }', replace: "    catch {\n        return { open: false, message: configurationNotOpened('.aggrega-config.yaml') };\n    }",
    says: 'a configuration file is left unopened wherever no language server answers to judge it, so one the compiler refuses, which keeps the server from starting, cannot be opened to repair',
  },
  {
    name: 'configuration-withheld-whatever-the-answer', scenario: 'configuration-file-linked-inside', checks: ['configuration-file.release-configuration-command-opens-one-linked-inside'], moves: 'red', target: 'extension',
    file: CONFIGURATION_OPENING, find: OPENING_DECIDED, replace: '    return { open: false, message: configurationNotOpened(spelled) };',
    says: 'a configuration file found already there is left unopened whether or not the language server names it as leading out',
  },
  // ---- the storefront folder with the topology graph open ----
  { name: 'context-row-renamed-graph-panel', scenario: 'storefront-graph-panel', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'sensitive-setting-drawn-with-another-description', scenario: 'storefront-graph-panel', checks: ['settings.show-sensitive-values-label-is-derived-from-its-key'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '        "aggrega.graph.showSensitiveValues": {\n          "type": "boolean",',
    replace: '        "aggrega.graph.showSensitiveValues": {\n          "markdownDescription": "A description other than the one the manifest declares.",\n          "type": "boolean",',
    says: 'the setting is given a markdown description, which the settings editor draws in place of the declared one',
  },
  {
    name: 'withheld-drawn-blank', scenario: 'storefront-graph-panel', checks: ['attachments-panel.declared-sensitive-value-is-withheld-by-default'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: "          ? el('dd', 'withheld', attachments.withheldNote(f.withheld))", replace: "          ? el('dd', 'withheld', '')",
    says: 'a withheld value is drawn as a blank where the sentence saying why should be',
  },
  {
    name: 'whole-attachment-withheld', scenario: 'storefront-graph-panel',
    checks: ['attachments-panel.withholds-exactly-what-the-command-line-withholds', 'attachments-panel.undeclared-value-reads-as-authored'], moves: 'red', target: 'extension',
    file: ATTACHMENTS_MODEL,
    find: '    if (!recognisedLeafList(entry.sensitive_payload_leaves)) { return true; }\n    return false;',
    replace: '    if (!recognisedLeafList(entry.sensitive_payload_leaves)) { return true; }\n    return true;',
    says: 'every leaf of an attachment is withheld, the ones no declaration covers included, as a panel that hides the whole attachment would',
  },
  {
    name: 'graph-posted-without-the-setting', scenario: 'storefront-graph-panel', checks: ['attachments-panel.setting-on-shows-the-value-as-authored'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW,
    find: "        toPanel.post({ type: 'render', release, graph, asked: !opts.quiet, showsSensitiveValues });",
    replace: "        toPanel.post({ type: 'render', release, graph, asked: !opts.quiet });",
    says: 'the graph is posted to the panel without saying whether the setting was on, so the panel withholds by the declarations a value the sending side sent because the setting is on',
  },
  {
    name: 'graph-asked-for-without-the-reveal', scenario: 'storefront-graph-panel', checks: ['attachments-panel.setting-on-shows-the-value-as-authored'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW,
    find: '        const request = (0, graph_payload_1.irGraphRequest)(release, showsSensitiveValues);',
    replace: '        const request = (0, graph_payload_1.irGraphRequest)(release, false);',
    says: 'the graph is asked for without the request for sensitive values whatever the setting says, so the language server withholds them and the panel, told the setting is on, has no value to draw',
  },
  {
    name: 'panel-drops-the-setting-it-was-posted', scenario: 'storefront-graph-panel', checks: ['attachments-panel.setting-on-shows-the-value-as-authored'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '      renderGraph(msg.graph, !!msg.asked, msg.showsSensitiveValues)', replace: '      renderGraph(msg.graph, !!msg.asked)',
    says: 'the panel draws a graph without the statement it was posted with about the setting, so it projects every graph as though the setting were off',
  },
  {
    name: 'drawing-built-as-though-the-setting-were-on', scenario: 'storefront-graph-panel',
    checks: ['attachments-panel.setting-off-again-withholds-the-value', 'attachments-panel.setting-that-is-not-a-boolean-withholds-the-value'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: '        const showsSensitiveValues = deps.showsSensitiveValues();', replace: '        const showsSensitiveValues = true;',
    says: 'every drawing is built as though the setting were on whatever it says, so the request asks the language server for the values, the sending side sends them untouched and the panel is told the setting is on',
  },
  {
    name: 'any-truthy-setting-read-as-on', scenario: 'storefront-graph-panel', checks: ['attachments-panel.setting-that-is-not-a-boolean-withholds-the-value'], moves: 'red', target: 'extension',
    file: 'out/src/settings.js', find: '    return configured === true;', replace: '    return !!configured;',
    says: 'the one reading of the setting takes any value but false, zero or an empty string as on, so a hand-edited "yes" or 1 sends the graph unredacted and tells the panel the setting is on',
  },
  {
    name: 'waiting-drawn-blank', scenario: 'storefront-graph-panel', checks: ['may-attach.section-is-headed-captioned-and-waits-in-words'], moves: 'red', target: 'extension',
    file: CANDIDATES_MODEL, find: "  const PENDING_NOTE = 'Looking for Features that may attach…';", replace: "  const PENDING_NOTE = '';",
    says: 'the list of what may attach draws nothing while its answer is in flight',
  },
  {
    name: 'catalog-origin-unsaid', scenario: 'storefront-graph-panel', checks: ['may-attach.rows-name-each-feature-its-kind-and-where-it-was-read'], moves: 'red', target: 'extension',
    file: CANDIDATES_MODEL, find: "      facts.push({ key: 'from', value: 'the configured catalog' });\n", replace: '',
    says: 'a row for a Feature read from the configured catalog says nothing of where it came from',
  },
  {
    name: 'rows-reversed', scenario: 'storefront-graph-panel', checks: ['may-attach.rows-name-each-feature-its-kind-and-where-it-was-read'], moves: 'red', target: 'extension',
    file: CANDIDATES_MODEL, find: '    const rows = list.map(candidateRow);', replace: '    const rows = list.map(candidateRow).reverse();',
    says: 'the rows are drawn in the reverse of the order the answer names them in',
  },
  {
    name: 'stale-answer-drawn', scenario: 'storefront-graph-panel', checks: ['may-attach.list-follows-the-node-selected-last'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    return requestId === candidatesRequestId && candidatesBodyEl !== null;', replace: '    return candidatesBodyEl !== null;',
    says: 'every answer about what may attach is drawn as it arrives, not only the one for the latest press, so an answer about a node pressed earlier that arrives last is the one left drawn',
  },
  {
    name: 'list-asked-about-the-gateway', scenario: 'storefront-graph-panel', checks: ['may-attach.list-follows-the-node-selected-last'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: '                    void (0, attach_candidates_1.postAttachCandidates)(toPanel, deps, nodeId, shownRelease, requestId);', replace: "                    void (0, attach_candidates_1.postAttachCandidates)(toPanel, deps, 'gateway', shownRelease, requestId);",
    says: 'the list of what may attach is asked about the gateway whatever node was pressed',
  },
  {
    name: 'connect-button-drawn', scenario: 'storefront-graph-panel', checks: ['graph-panel.offers-no-way-to-draw-a-connection'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    panelBodyEl.appendChild(drawCandidatesSection());', replace: "    panelBodyEl.appendChild(drawCandidatesSection());\n    panelBodyEl.appendChild(el('button', 'candidate-attach', 'Connect to…'));",
    says: 'the attachments panel draws a "Connect to…" button below the list of what may attach',
  },
  {
    name: 'no-container-key-written', scenario: 'storefront-graph-panel', checks: ['attach.press-inside-a-subsystem-writes-the-entry-unsaved'], moves: 'red', target: 'extension', ...NO_CONTAINER_KEYS,
  },
  {
    name: 'entry-applied-in-two-edits', scenario: 'storefront-graph-panel', checks: ['attach.one-undo-removes-the-whole-entry'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: ENTRY_INSERT,
    replace: "        { const cut = text.lastIndexOf('\\n'); const tail = new vscode.WorkspaceEdit(); tail.insert(uri, new vscode.Position(at.line, at.character), text.slice(cut)); await vscode.workspace.applyEdit(tail); }\n        edit.insert(uri, new vscode.Position(at.line, at.character), text.slice(0, text.lastIndexOf('\\n')));",
    says: 'an attach applies its entry as two edits, its last line first and the rest before it, so one undo takes out only part of the entry',
  },
  {
    name: 'entry-placed-by-the-line-on-disk', scenario: 'storefront-graph-panel', checks: ['attach.lands-where-the-unsaved-buffer-puts-it'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: ENTRY_INSERT,
    replace: "        edit.insert(uri, new vscode.Position(at.line - (doc.lineCount - require('fs').readFileSync(uri.fsPath, 'utf8').split('\\n').length), at.character), text);",
    says: 'an attach places its entry by the line the reported place has in the file on disk, so lines typed above it and not saved put the entry that many lines too early',
  },
  {
    name: 'entry-indented-a-step-further', scenario: 'storefront-graph-panel', checks: ['attach.two-subsystems-deep-lands-beside-the-existing-attachment'], moves: 'red', target: 'extension',
    file: ATTACHMENT_EDIT, find: "        parts.push(' '.repeat(insertion.entryIndent));", replace: "        parts.push(' '.repeat(insertion.entryIndent + insertion.indentStep));",
    says: 'an attach indents its entry one step further than the answer says, which nests it inside the attachment before it',
  },
  {
    name: 'entry-written-into-the-releases-aggregate', scenario: 'storefront-graph-panel', checks: ['attach.module-component-lands-in-the-modules-document'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: '        const uri = vscode.Uri.file((0, workspace_1.fromWorkspaceRelative)(root, insertion.file));', replace: "        const uri = vscode.Uri.file((0, workspace_1.fromWorkspaceRelative)(root, 'aggregate.yaml'));",
    says: 'an attach edits the Aggregate the Release names whatever document the compiler named for the node',
  },
  {
    name: 'graph-failure-written-as-a-string', scenario: 'storefront-graph-panel',
    checks: ['graph.failed-render-names-its-reason-in-the-panel-and-the-channel', 'graph.failed-render-with-the-server-stopped-names-the-extensions-reason'], moves: 'red', target: 'extension',
    file: GRAPH_FAILURE, find: GRAPH_FAILURE_LINE, replace: '    const line = graphFailureLine(release, String(err));',
    says: 'a failed drawing is written to the channel as the thrown value rendered as a string, which reads "[object Object]" for a refusal the language server answered',
  },
  {
    name: 'declined-attach-reworded', scenario: 'storefront-graph-panel', checks: ['attach.refusal-carries-the-compilers-words'], moves: 'red', target: 'extension',
    file: ATTACHMENT_EDIT, find: 'return attachRefusal((0, error_surfaces_1.describeError)(err));', replace: "return attachRefusal('the request was declined.');",
    says: 'an attach the compiler declines is reported in a sentence of the extension\'s own, dropping the compiler\'s words',
  },
  {
    name: 'refusal-for-an-undrawn-node-dropped', scenario: 'storefront-graph-panel', checks: ['attach.request-for-a-node-the-panel-did-not-draw-is-refused-in-its-words'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    if (subject !== shownSubject() && (attached || drawsSubject(subject))) { return; }', replace: '    if (subject !== shownSubject()) { return; }',
    says: 'the panel drops every line about an attach whose node is not the one it is showing, the refusal for a node its drawing does not carry included',
  },
  {
    name: 'refused-list-sends-nothing', scenario: 'storefront-graph-panel', checks: ['may-attach.refusal-says-the-list-is-not-coming-and-why'], moves: 'red', target: 'extension',
    file: ATTACH_CANDIDATES, find: "        toPanel.post({ type: 'attachCandidatesError', nodeId, requestId, message });\n", replace: '',
    says: 'a refused list of what may attach sends the panel nothing, so it goes on reading as waiting',
  },
  {
    name: 'saved-after-the-edit', scenario: 'storefront-graph-panel',
    checks: ['attach.press-inside-a-subsystem-writes-the-entry-unsaved', 'attach.nothing-is-saved-and-the-folder-is-as-it-started'], moves: 'red', target: 'extension', ...SAVED_AFTER_EDIT,
  },
  // ---- the folder whose one Feature applies to nothing it deploys ----
  { name: 'context-row-renamed-probes', scenario: 'probes-nothing-may-attach', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'synthesized-mark-read-as-absent', scenario: 'probes-nothing-may-attach', checks: ['graph.undeclared-groupings-titled-by-kind-in-words'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL,
    find: '    return synthesized === true || !path ? null : path;',
    replace: '    return !path ? null : path;',
    says: 'the drawing reads past the compiler\'s mark on a grouping it synthesized, so the grouping is titled with the name the compiler gave it as though an author had declared it',
  },
  {
    name: 'empty-answer-worded-as-finalised-labels', scenario: 'probes-nothing-may-attach', checks: ['may-attach.nothing-matching-reads-as-an-empty-state'], moves: 'red', target: 'extension',
    file: CANDIDATES_MODEL,
    find: "      return 'No Feature\\'s declared applicability matches the labels on this node.';",
    replace: "      return 'No Feature\\'s declared applicability matches this node\\'s finalised labels.';",
    says: 'an empty answer computed over a node of the drawn graph reads that nothing matches "this node\'s finalised labels", naming the set the caption calls the labels on this node in words of its own',
  },
  // ---- the gateway folder, a component at the top level ----
  { name: 'context-row-renamed-top-level-attach', scenario: 'gateway-top-level-attach', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'no-container-key-written-top-level', scenario: 'gateway-top-level-attach', checks: ['attach.top-level-component-lands-under-its-components-block'], moves: 'red', target: 'extension', ...NO_CONTAINER_KEYS,
  },
  {
    name: 'saved-after-the-edit-top-level', scenario: 'gateway-top-level-attach', checks: ['attach.nothing-is-saved-and-the-folder-is-as-it-started'], moves: 'red', target: 'extension', ...SAVED_AFTER_EDIT,
  },
  // ---- the storefront folder's drawing, its legend, and when it is drawn again ----
  { name: 'context-row-renamed-graph-drawing', scenario: 'storefront-graph-drawing', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'frame-pushed-right', scenario: 'storefront-graph-drawing', checks: ['graph.first-opening-frames-the-whole-topology'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    view.x = (box.width - w * view.scale) / 2;', replace: '    view.x = box.width - (w * view.scale) / 4;',
    says: 'a drawing is framed pushed to the right of the panel, most of it past the edge',
  },
  {
    name: 'container-title-across-its-middle', scenario: 'storefront-graph-drawing', checks: ['graph.no-two-labels-overlap'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: "    title.setAttribute('y', box.y + 16);", replace: "    title.setAttribute('y', box.y + box.height / 2);",
    says: 'each container\'s title is written across the middle of its box, over what the box holds',
  },
  {
    name: 'card-sized-to-its-id', scenario: 'storefront-graph-drawing', checks: ['graph.component-names-drawn-whole-inside-their-cards'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: '    return Math.max(MIN_NODE_W, Math.ceil(Math.max(idWidth, subWidth)) + NODE_PAD_X);', replace: '    return Math.max(MIN_NODE_W, Math.ceil(idWidth) + NODE_PAD_X);',
    says: 'a card is sized against its id alone, so a component name longer than the card runs past its border',
  },
  {
    name: 'boundary-set-aside', scenario: 'storefront-graph-drawing', checks: ['graph.release-boundaries-drawn-holding-what-they-place'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL,
    find: '      const boundary = groupingIn(boundaries, declaredPath(n.boundary_path, n.synthesized_boundary));',
    replace: '      const boundary = groupingIn(boundaries, null);',
    says: 'the drawing sets aside the boundary the compiler sends for each node, so every node lands in one box',
  },
  {
    name: 'subsystems-laid-flat', scenario: 'storefront-graph-drawing', checks: ['graph.subsystems-drawn-nested-as-declared'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: "  const SUBSYSTEM_SEPARATOR = '.';", replace: "  const SUBSYSTEM_SEPARATOR = '/';",
    says: 'a subsystem\'s path is taken apart at the slash a boundary\'s path is joined with, which no subsystem\'s path holds, so every subsystem is read as declared at the top of its Aggregate and one declared inside another is laid out beside it, by its whole path, rather than inside it',
  },
  {
    name: 'boxes-placed-unresolved', scenario: 'storefront-graph-drawing',
    checks: ['graph.imported-module-component-drawn-in-its-boundary', 'graph.edge-between-boundaries-runs-from-one-card-to-the-other'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: '        const x = offX + (child.x || 0);', replace: '        const x = child.x || 0;',
    says: 'each box is placed by its position inside its container, unresolved against where the container itself sits',
  },
  {
    name: 'edge-offset-twice', scenario: 'storefront-graph-drawing', checks: ['graph.edge-inside-a-subsystem-stays-inside-it'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: '        .map((p) => ({ x: p.x + o.x, y: p.y + o.y })));', replace: '        .map((p) => ({ x: p.x + 2 * o.x, y: p.y + 2 * o.y })));',
    says: 'an edge\'s geometry is offset twice by the origin of the container it is stated against, so an edge inside a subsystem is drawn out of it',
  },
  {
    name: 'container-box-drawn-a-width-left', scenario: 'storefront-graph-drawing', checks: ['graph.no-edge-crosses-a-container-it-has-no-end-in'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT,
    find: "    rect.setAttribute('x', box.x);\n    rect.setAttribute('y', box.y);\n    rect.setAttribute('width', box.width);\n    rect.setAttribute('height', box.height);\n    rect.setAttribute('rx', '6');",
    replace: "    rect.setAttribute('x', box.x - box.width);\n    rect.setAttribute('y', box.y);\n    rect.setAttribute('width', box.width);\n    rect.setAttribute('height', box.height);\n    rect.setAttribute('rx', '6');",
    says: 'each container\'s box is drawn one width to the left of where it is laid out, so edges run through boxes they have no end in',
  },
  {
    name: 'edge-mark-at-the-start', scenario: 'storefront-graph-drawing', checks: ['graph.each-edge-marked-at-the-end-it-points-to'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '        if (at === paths.length - 1) { drawDirectionMark(group, path, `${cls} edge-mark`, hover); }', replace: '        if (at === paths.length - 1) { drawDirectionMark(group, path.slice().reverse(), `${cls} edge-mark`, hover); }',
    says: 'each edge\'s mark is drawn at the start of its line, on the component that uses the other, rather than at the end on its target',
  },
  {
    name: 'undeclared-box-drawn-as-its-kind', scenario: 'storefront-graph-drawing', checks: ['graph.box-for-nodes-in-no-subsystem-drawn-apart-and-named-in-the-legend'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: "    rect.setAttribute('class', box.node._declared === false ? `${kindClass} container-undeclared` : kindClass);", replace: "    rect.setAttribute('class', kindClass);",
    says: 'the box holding the nodes in no declared grouping is drawn with its kind\'s class alone, exactly like a grouping a document declares',
  },
  {
    name: 'legend-types-named-by-colour', scenario: 'storefront-graph-drawing', checks: ['legend.names-each-type-colour-drawn'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: "    for (const [type, colour] of types) { rows.push({ swatch: 'type', text: type, colour }); }", replace: "    for (const [type, colour] of types) { rows.push({ swatch: 'type', text: colour, colour }); }",
    says: 'each type row of the legend is named by its colour rather than by the type label\'s value it stands for',
  },
  {
    name: 'legend-at-the-upper-right', scenario: 'storefront-graph-drawing', checks: ['legend.lower-left-names-the-groupings-and-the-type-bar-and-bounds-the-colours'], moves: 'red', target: 'extension',
    file: GRAPH_STYLE, find: '  inset-inline-start: 8px;\n  bottom: 8px;', replace: '  inset-inline-end: 8px;\n  top: 8px;',
    says: 'the legend is drawn at the upper right of the panel',
  },
  {
    name: 'legend-note-cut-short', scenario: 'storefront-graph-drawing', checks: ['legend.lower-left-names-the-groupings-and-the-type-bar-and-bounds-the-colours'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: "    + 'met. They group nodes within this graph only: the same colour in another '\n    + 'graph is not the same type.';", replace: "    + 'met.';",
    says: 'the legend\'s note drops the sentence bounding a type colour to the graph it is drawn in',
  },
  {
    name: 'boundary-row-worded-by-position', scenario: 'storefront-graph-drawing', checks: ['legend.grouping-rows-name-the-declaring-document-and-are-drawn-whole'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: "    { swatch: 'boundary', text: 'Boundary — a grouping the Release declares.' },", replace: "    { swatch: 'boundary', text: 'Boundary — the outer grouping.' },",
    says: 'the legend\'s boundary row says where the box sits rather than which document declares it',
  },
  {
    name: 'legend-cut-off', scenario: 'storefront-graph-drawing', checks: ['legend.grouping-rows-name-the-declaring-document-and-are-drawn-whole'], moves: 'red', target: 'extension',
    file: GRAPH_STYLE, find: '  max-width: min(320px, 40vw);', replace: '  max-width: 90px;\n  overflow: hidden;\n  white-space: nowrap;',
    says: 'the legend is held to a width its rows run past, and what runs past is cut off',
  },
  {
    name: 'graph-redrawn-on-typing', scenario: 'storefront-graph-drawing', checks: ['graph.typing-moves-the-problems-panel-and-not-the-drawing'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    context.subscriptions.push(vscode.workspace.onDidChangeTextDocument((e) => documentValidations.changed(e.document)));',
    replace: '    context.subscriptions.push(vscode.workspace.onDidChangeTextDocument((e) => { documentValidations.changed(e.document); refreshGraphView(); }));',
    says: 'an open graph is drawn again on every change of a document\'s text, saved or not',
  },
  {
    name: 'graph-not-redrawn-on-disk-change-graph-drawing', scenario: 'storefront-graph-drawing',
    checks: ['graph.typing-moves-the-problems-panel-and-not-the-drawing', 'graph.save-redraws-the-drawing-with-no-press', 'graph.write-from-outside-the-editor-redraws-the-drawing'], moves: 'red', target: 'extension',
    file: EXTENSION, find: REFRESH_GRAPH, replace: '',
    says: 'an open graph is not drawn again when a document changes on disk',
  },
  {
    name: 'every-drawing-framed-afresh', scenario: 'storefront-graph-drawing',
    checks: ['graph.redraw-after-a-save-keeps-the-view-and-the-selection', 'graph.redraw-of-an-addition-keeps-the-view-and-draws-it-once', 'graph.redraw-behind-another-tab-keeps-the-view'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    if (asked) { framed = false; }', replace: '    framed = false;',
    says: 'every drawing is framed afresh, asked for or not, so a redraw nobody pressed for moves the reader\'s view',
  },
  {
    name: 'selection-dropped-on-redraw', scenario: 'storefront-graph-drawing', checks: ['graph.redraw-after-a-save-keeps-the-view-and-the-selection'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    if (wasSelected !== null && nodeGroups.has(wasSelected)) {', replace: '    if (false) {',
    says: 'a redraw drops the selection, even of a node the new drawing still holds',
  },
  {
    name: 'press-keeps-the-frame', scenario: 'storefront-graph-drawing', checks: ['graph.press-frames-the-whole-topology-afresh'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    if (asked) { framed = false; }', replace: '    if (false) { framed = false; }',
    says: 'a drawing once framed is never framed afresh, so a press on Graph leaves the reader where they were',
  },
  {
    name: 'failed-redraw-not-dimmed', scenario: 'storefront-graph-drawing', checks: ['graph.failed-redraw-after-a-save-dims-the-drawing-and-says-so'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: "    canvas.classList.toggle('out-of-date', stale);", replace: "    canvas.classList.toggle('out-of-date', false);",
    says: 'a drawing the compiler could not rebuild is left undimmed under the notice',
  },
  {
    name: 'panel-sent-the-thrown-value', scenario: 'storefront-graph-drawing', checks: ['graph.failed-redraw-after-a-save-dims-the-drawing-and-says-so'], moves: 'red', target: 'extension',
    file: GRAPH_FAILURE, find: GRAPH_FAILURE_TOLD, replace: '    sinks.notifyPanel({ message: String(err), line });',
    says: 'a failed drawing is reported to the panel as the thrown value rendered as a string, which reads "[object Object]" for a refusal the language server answered',
  },
  {
    name: 'press-puts-up-no-notice', scenario: 'storefront-graph-drawing', checks: ['graph.press-on-the-same-fault-ends-in-the-same-presentation'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '      setStatus(`Laying out ${msg.release}…`, false);', replace: '      void 0;',
    says: 'nothing is put up at the panel\'s top while a drawing the reader pressed for is laid out',
  },
  {
    name: 'pressed-failure-sent-without-its-release', scenario: 'storefront-graph-drawing', checks: ['graph.press-on-the-same-fault-ends-in-the-same-presentation'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: "                toPanel.post({ type: 'error', release, message: failure.message, line: failure.line });", replace: "                toPanel.post({ type: 'error', release: opts.quiet ? release : '', message: failure.message, line: failure.line });",
    says: 'a failure the reader pressed for reaches the panel without the Release it is about, so its notice reads otherwise than a save\'s for the same fault',
  },
  {
    name: 'dimming-left-on', scenario: 'storefront-graph-drawing', checks: ['graph.good-redraw-lifts-the-dimming'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: "    canvas.classList.remove('out-of-date');", replace: '    void 0;',
    says: 'a drawing rebuilt after a failure keeps the dimming the failure put on it',
  },
  {
    name: 'canvas-read-as-drawn', scenario: 'storefront-graph-drawing', checks: ['graph.failure-with-nothing-drawn-claims-no-drawing-out-of-date'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    return canvas.firstChild !== null;', replace: '    return true;',
    says: 'the canvas is read as holding a drawing whether or not it does, so a panel that drew nothing says its drawing is out of date',
  },
  {
    name: 'off-screen-frame-of-its-own-choosing', scenario: 'storefront-graph-drawing', checks: ['graph.first-drawing-behind-another-tab-framed-on-return'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '      const box = readableBox();', replace: '      const box = readableBox() || { width: 300, height: 150 };',
    says: 'a drawing that arrives while the panel is off screen is framed against a size of the panel\'s own choosing',
  },
  {
    name: 'first-fit-under-the-legend', scenario: 'storefront-graph-drawing',
    checks: ['graph.first-opening-frames-the-whole-topology', 'graph.first-fit-places-the-drawing-above-the-legend'], moves: 'red', target: 'extension',
    ...FIT_OVER_THE_LEGEND,
  },
  // ---- the storefront folder at rest, with aggrega.server.buildOnInspect on ----
  { name: 'context-row-renamed-graph-idle', scenario: 'storefront-graph-idle', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'graph-redrawn-on-every-push', scenario: 'storefront-graph-idle', checks: ['graph.open-panel-compiles-once-then-rests'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '        (0, diagnostics_1.publishDiagnostics)(diagnosticCollections, uri, params.diagnostics ?? []);',
    replace: '        (0, diagnostics_1.publishDiagnostics)(diagnosticCollections, uri, params.diagnostics ?? []);\n        refreshGraphView();',
    says: 'an open graph is drawn again on every set of findings the compiler pushes, so the panel\'s own request asks for the next one',
  },
  {
    name: 'graph-not-redrawn-on-disk-change-graph-idle', scenario: 'storefront-graph-idle',
    checks: ['graph.open-panel-compiles-once-then-rests', 'problems.misspelled-socket-leaves-once-it-is-put-right'], moves: 'red', target: 'extension',
    file: EXTENSION, find: REFRESH_GRAPH, replace: '',
    says: 'an open graph is not drawn again when a document changes on disk',
  },
  // ---- the folder of a few dozen nodes ----
  { name: 'context-row-renamed-fleet', scenario: 'fleet-graph-first-fit', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'first-fit-held-to-a-smallest-zoom', scenario: 'fleet-graph-first-fit', checks: ['graph.large-topology-arrives-whole-in-its-first-drawing'], moves: 'red', target: 'extension',
    file: GRAPH_SCRIPT, find: '    const scale = Math.min(box.width / (w + 40), box.height / (h + 40), 1.5);', replace: '    const scale = Math.max(1.25, Math.min(box.width / (w + 40), box.height / (h + 40), 1.5));',
    says: 'a fit is held to a smallest zoom, so a topology too large for the panel at that zoom runs past its edges',
  },
  {
    name: 'groupings-left-stacked', scenario: 'fleet-graph-first-fit', checks: ['graph.large-topology-first-fit-uses-the-panel-width'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: "    'elk.layered.layering.strategy': 'COFFMAN_GRAHAM',\n", replace: '',
    says: 'sibling groupings are left in the default layering, which stacks the tall ones in one column, so the first fit is set by that column\'s height and most of the panel\'s width is left empty',
  },
  {
    name: 'first-fit-under-the-legend-fleet', scenario: 'fleet-graph-first-fit',
    checks: ['graph.large-topology-arrives-whole-in-its-first-drawing', 'graph.large-topology-first-fit-places-the-drawing-above-the-legend'], moves: 'red', target: 'extension',
    ...FIT_OVER_THE_LEGEND,
  },
  // ---- the storefront folder with boundaries declared inside boundaries ----
  { name: 'context-row-renamed-graph-nested-boundaries', scenario: 'storefront-graph-nested-boundaries', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'boundaries-laid-flat', scenario: 'storefront-graph-nested-boundaries', checks: ['graph.release-boundaries-drawn-nested-as-declared'], moves: 'red', target: 'extension',
    file: GRAPH_MODEL, find: "  const BOUNDARY_SEPARATOR = '/';", replace: "  const BOUNDARY_SEPARATOR = '.';",
    says: 'a boundary\'s path is taken apart at the dot a subsystem\'s path is joined with, which no boundary\'s path holds, so every boundary is read as declared at the top of its Release and one declared inside another is laid out beside it, by its whole path, rather than inside it',
  },
  // ---- the gateway folder as the editor comes up and the server comes and goes ----
  { name: 'context-row-renamed-readiness', scenario: 'gateway-readiness', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'catalog-not-asked-when-answerable', scenario: 'gateway-readiness', checks: ['readiness.cold-open-fills-every-panel-with-no-press'], moves: 'red', target: 'extension',
    file: CATALOG_VIEW, find: '    deps.onReady(() => catalog.refresh());', replace: '    void 0;',
    says: 'the Catalog panel does not ask again when the compiler becomes answerable, so it keeps the row it drew before an answer',
  },
  {
    name: 'catalog-origin-note-left-empty', scenario: 'gateway-readiness', checks: ['catalog-view.catalog-resolved-entity-is-marked-and-opens-nothing'], moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: "    const originLabel = entity.origin === exports.ENTITY_ORIGIN_CATALOG ? exports.CATALOG_ORIGIN_LABEL : '';", replace: "    const originLabel = '';",
    says: 'an entity resolved from a configured catalog directory carries no note saying where it came from',
  },
  {
    name: 'catalog-refresh-bound-to-nothing', scenario: 'gateway-readiness', checks: ['list-panels.refresh-asks-again-and-leaves-the-content-as-it-was'], moves: 'red', target: 'extension',
    file: CATALOG_VIEW, find: "vscode.commands.registerCommand('aggrega.workspaceCatalog.refresh', () => (0, document_validations_1.readAfterValidations)(deps.validationsAnswered, () => catalog.refresh()))", replace: "vscode.commands.registerCommand('aggrega.workspaceCatalog.refresh', () => undefined)",
    says: 'the Catalog panel\'s Refresh runs nothing',
  },
  {
    name: 'catalog-refresh-reads-before-validations-answered', scenario: 'gateway-readiness', checks: ['list-panels.refresh-asks-again-and-leaves-the-content-as-it-was'], moves: 'red', target: 'extension',
    file: DOCUMENT_VALIDATIONS, find: '    await answered();\n    read();', replace: '    read();',
    says: 'the Catalog panel\'s Refresh asks for the list at once, neither sending a validation still waiting out a pause in typing nor waiting for one in flight, so a press just after an undo is answered for the text before it',
  },
  {
    name: 'click-offers-start-whatever-the-standing', scenario: 'gateway-readiness', checks: ['status-bar.lifecycle-item-reads-running-beside-the-release-and-offers-a-restart'], moves: 'red', target: 'extension',
    file: DAEMON_STATUS, find: "    return standing === 'notRunning' ? 'start' : 'restart';", replace: "    return 'start';",
    says: 'the language-server item offers a start whatever the server\'s standing, a running server included',
  },
  {
    name: 'open-graph-not-redrawn-when-the-server-returns', scenario: 'gateway-readiness', checks: ['readiness.restart-refills-every-panel-and-redraws-the-open-graph'], moves: 'red', target: 'extension',
    file: GRAPH_VIEW, find: '    deps.onReady(refresh);', replace: '    void 0;',
    says: 'an open topology graph is not drawn again when the language server becomes answerable again',
  },
  // ---- the gateway folder, the cache operations ----
  { name: 'context-row-renamed-cache', scenario: 'gateway-cache', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'cache-list-placeholder-reworded', scenario: 'gateway-cache', checks: ['cache.palette-asks-which-operation-as-a-list'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "{ placeHolder: l10n.t('Aggrega: choose a cache operation') }", replace: "{ placeHolder: l10n.t('Aggrega: pick one') }",
    says: 'the list of cache operations the palette opens is headed with other words',
  },
  {
    name: 'report-counts-one-entry-more', scenario: 'gateway-cache', checks: ['cache.status-reports-the-compilers-figures-on-the-channel-alone'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "return result.totalCount === 1\n                ? l10n.t('listed 1 entry holding {0}.', result.totalSizeText)\n                : l10n.t('listed {0} entries holding {1}.', result.totalCount, result.totalSizeText);", replace: "return result.totalCount + 1 === 1\n                ? l10n.t('listed 1 entry holding {0}.', result.totalSizeText)\n                : l10n.t('listed {0} entries holding {1}.', result.totalCount + 1, result.totalSizeText);",
    says: 'the cache report\'s closing line counts one entry more than the answer',
  },
  {
    name: 'entry-size-printed-in-bytes', scenario: 'gateway-cache', checks: ['cache.sizes-are-written-in-the-units-a-cap-is-read-in'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: 'out.appendLine(`    ${element.label}  ${element.sizeText}${note}`);', replace: 'out.appendLine(`    ${element.label}  ${element.size} bytes${note}`);',
    says: 'each entry of the cache report prints its size as its byte count',
  },
  {
    name: 'dismissed-prompt-taken-as-blank', scenario: 'gateway-cache', checks: ['cache.dismissed-cap-prompt-runs-nothing'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '        if (answer === undefined) {\n            return;\n        }\n        maxSize = answer;', replace: "        maxSize = answer ?? '';",
    says: 'dismissing the size cap prompt is taken as a blank answer, so the trim goes on to its confirmation',
  },
  {
    name: 'refusal-cut-to-its-first-clause', scenario: 'gateway-cache', checks: ['cache.unreadable-cap-comes-back-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: ERROR_TEXT, find: REFUSAL_LINE, replace: "        return err.message.split(':')[0] || exports.REFUSAL_WITHOUT_WORDS;",
    says: 'a language-server refusal reaches the reader cut at its first colon, dropping the part saying what a size cap looks like',
  },
  {
    name: 'total-size-printed-in-words', scenario: 'gateway-cache', checks: ['cache.a-size-the-report-shows-is-accepted-as-the-cap'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "? l10n.t('listed 1 entry holding {0}.', result.totalSizeText)\n                : l10n.t('listed {0} entries holding {1}.', result.totalCount, result.totalSizeText);", replace: "? l10n.t('listed 1 entry holding {0}.', result.totalSizeText.replace('iB', 'ibibytes'))\n                : l10n.t('listed {0} entries holding {1}.', result.totalCount, result.totalSizeText.replace('iB', 'ibibytes'));",
    says: 'the report\'s total size is printed with its unit spelled out, a figure the trim does not read',
  },
  {
    name: 'within-cap-reported-bare', scenario: 'gateway-cache', checks: ['cache.trim-to-a-cap-trims-or-says-it-was-within'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "return l10n.t('removed nothing: the cache held {0}, already within the {1} cap.', result.totalBeforeText, result.capBytesText);", replace: "return l10n.t('removed nothing.');",
    says: 'a trim already within its cap ends without saying what the cache held or what the cap was',
  },
  {
    name: 'trim-counts-one-entry-more-left-in-place', scenario: 'gateway-cache', checks: ['cache.trim-that-removes-with-nothing-held-open-says-nothing-of-it'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '${heldOpenSentence(operation, evictedHeld.length)}', replace: '${heldOpenSentence(operation, evictedHeld.length + 1)}',
    says: 'a trim that removed entries ends saying one entry more was left in place, because another process has it open, than its answer names — one, where it names none',
  },
  {
    name: 'kept-line-left-out', scenario: 'gateway-cache', checks: ['cache.prune-ends-in-what-it-removed-and-kept'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "            out.appendLine(`  ${l10n.t('kept, still referenced: {0}', entryCount(result.retainedCount))}`);", replace: '',
    says: 'the prune writes nothing about the entries it kept as still referenced',
  },
  {
    name: 'prune-counts-one-entry-more-left-in-place', scenario: 'gateway-cache', checks: ['cache.prune-with-nothing-held-open-says-nothing-of-it'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '${heldOpenSentence(operation, prunedHeld.length)}', replace: '${heldOpenSentence(operation, prunedHeld.length + 1)}',
    says: 'the prune ends saying one entry more was left in place, because another process has it open, than its answer names — one, where it names none',
  },
  {
    name: 'declined-taken-as-consent', scenario: 'gateway-cache', checks: ['cache.declined-clear-sends-nothing-and-says-so'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '        if (consented !== confirmation.confirmLabel) {', replace: '        if (false) {',
    says: 'a declined cache confirmation is taken as consent, so the operation runs',
  },
  {
    name: 'wipe-counts-one-cache-more', scenario: 'gateway-cache', checks: ['cache.clear-completes-and-says-what-it-emptied'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "const emptied = cleared.length === 1\n                ? l10n.t('emptied 1 cache and reclaimed {0}. They repopulate on the next build.', result.reclaimedBytesText)\n                : l10n.t('emptied {0} caches and reclaimed {1}. They repopulate on the next build.', cleared.length, result.reclaimedBytesText);", replace: "const emptied = cleared.length + 1 === 1\n                ? l10n.t('emptied 1 cache and reclaimed {0}. They repopulate on the next build.', result.reclaimedBytesText)\n                : l10n.t('emptied {0} caches and reclaimed {1}. They repopulate on the next build.', cleared.length + 1, result.reclaimedBytesText);",
    says: 'the wipe\'s notification counts one cache more than it emptied',
  },
  {
    name: 'wipe-counts-one-file-more-left-in-place', scenario: 'gateway-cache', checks: ['cache.clear-with-nothing-held-open-says-nothing-of-it'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '${heldOpenSentence(operation, heldFiles)}', replace: '${heldOpenSentence(operation, heldFiles + 1)}',
    says: 'the wipe ends saying one file more was left in place, because another process has it open, than its answer names — one, where it names none',
  },
  {
    name: 'trim-confirmation-names-both-scopes', scenario: 'gateway-cache', checks: ['cache.each-removal-confirms-first-naming-the-caches-it-reaches'], moves: 'red', target: 'extension',
    file: 'out/src/operation-groups.js',
    find: `scope: l10n.t("This reaches the {0}, which every project on this machine shares. Nothing under this workspace's own cache directory is touched. What is removed is rebuilt on the next build that needs it.", compiledModuleCache()),`,
    replace: `scope: l10n.t("This reaches this workspace's own entity, source-artifact and external-input caches, and the {0}, which every project on this machine shares. What is removed is rebuilt on the next build that needs it.", compiledModuleCache()),`,
    says: 'the trim\'s confirmation names this workspace\'s caches as well as the shared one, as the other two removals do',
  },
  {
    name: 'cache-behind-a-cancellable-progress', scenario: 'gateway-cache', checks: ['cache.operations-write-no-dollar-line-and-draw-no-progress-or-cancel'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '        const detail = await performCacheOperation(deps, operation, maxSize);',
    replace: "        const detail = await (0, progress_1.withCancellableProgress)('Aggrega: running a cache operation', async () => { await new Promise((r) => setTimeout(r, 1500)); return performCacheOperation(deps, operation, maxSize); });",
    says: 'every cache operation runs behind a progress notification carrying a Cancel button',
  },
  {
    name: 'workspace-line-names-the-parent', scenario: 'gateway-cache', checks: ['cache.operations-reach-only-this-scenarios-caches'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "        out.appendLine(`  ${l10n.t('Workspace: {0}', scope.workspaceRoot)}`);", replace: "        out.appendLine(`  ${l10n.t('Workspace: {0}', require('path').dirname(scope.workspaceRoot))}`);",
    says: 'each cache answer\'s "Workspace:" line names the folder above the workspace root',
  },
  {
    name: 'refused-wipe-in-words-of-its-own', scenario: 'gateway-cache', checks: ['cache.clear-refused-for-a-cache-directory-leading-out-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: OPERATIONS,
    find: '        await (0, cli_operation_1.reportOutcome)(deps, cacheWhat(operation), (0, operation_outcome_1.outcomeOf)(err), true);',
    replace: "        await (0, cli_operation_1.reportOutcome)(deps, cacheWhat(operation), operation === 'clear' ? { kind: 'failed', message: 'the caches could not be emptied.' } : (0, operation_outcome_1.outcomeOf)(err), true);",
    says: 'a wipe the language server refuses ends in a sentence of the extension\'s own in place of the language server\'s words',
  },
  // ---- the folder that is a workspace root and holds nothing else ----
  {
    name: 'empty-index-read-as-a-stopped-server', scenario: 'empty-workspace', checks: ['catalog-view.empty-workspace-reads-no-entities'], moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: "        return [{ kind: 'message', label: exports.EMPTY_LABEL }];", replace: "        return [{ kind: 'message', label: exports.SERVER_STOPPED_LABEL }];",
    says: 'an empty entity index is drawn as a language server that is not running',
  },
  {
    name: 'empty-registry-list-read-as-failed', scenario: 'empty-workspace', checks: ['list-panels.empty-answers-read-as-answers'], moves: 'red', target: 'extension',
    file: 'out/src/registries-run.js', find: "        return [{ kind: 'message', label: exports.EMPTY_LABEL }];", replace: "        return [{ kind: 'message', label: exports.FAILURE_LABEL }];",
    says: 'an empty registry list is drawn as a listing that failed',
  },
  {
    name: 'stopped-server-read-as-empty', scenario: 'empty-workspace', checks: ['list-panels.stopped-server-reads-apart-from-an-empty-answer'], moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: '        return [serverStoppedNode()];', replace: "        return [{ kind: 'message', label: exports.EMPTY_LABEL }];",
    says: 'a language server that is not running is drawn as an empty workspace',
  },
  {
    name: 'stopped-server-asked-for-its-registries', scenario: 'empty-workspace', checks: ['list-panels.stopped-server-reads-apart-from-an-empty-answer'], moves: 'red', target: 'extension',
    file: 'out/src/registries-run.js',
    find: '    if (!deps.isLanguageServerRunning()) {\n        return [(0, workspace_catalog_run_1.serverStoppedNode)()];\n    }',
    replace: '    if (false) {\n        return [];\n    }',
    says: 'the Registries panel asks a language server that is not running for its listing, and draws the failure row the refusal ends in',
  },
  {
    name: 'stopped-row-offers-no-start', scenario: 'empty-workspace', checks: ['list-panels.stopped-server-reads-apart-from-an-empty-answer'], moves: 'red', target: 'extension',
    file: CATALOG_RUN, find: '        press: (0, daemon_status_1.startServerPress)(),', replace: '        press: undefined,',
    says: 'the row a list panel draws for a language server that is not running runs nothing when pressed',
  },
  {
    name: 'listing-not-started-read-as-failed', scenario: 'empty-workspace', checks: ['list-panels.stopped-server-reads-apart-from-an-empty-answer'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-run.js', find: '        if ((0, start_failure_1.isStartFailure)(err)) {', replace: '        if (false) {',
    says: 'a plugin listing whose command could not be started is drawn as a listing that failed, pointing at the channel',
  },
  {
    name: 'not-running-drawn-without-alarm', scenario: 'empty-workspace', checks: ['status-bar.lifecycle-item-reads-not-running-in-red-and-says-why'], moves: 'red', target: 'extension',
    file: DAEMON_STATUS, find: '    notRunning: true,\n};', replace: '    notRunning: false,\n};',
    says: 'the not-running reading is drawn without the error colour',
  },
  {
    name: 'plugins-listed-only-while-running', scenario: 'empty-workspace', checks: ['plugins-panel.answers-with-the-language-server-stopped'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '    (0, plugins_view_1.activatePluginsView)(context, {\n        getWorkspaceRoot: () => workspaceRootForCommands,',
    replace: '    (0, plugins_view_1.activatePluginsView)(context, {\n        getWorkspaceRoot: () => (isLanguageServerRunning() ? workspaceRootForCommands : null),',
    says: 'the Plugins panel is handed a workspace only while the language server is running, so its listing is asked for only then',
  },
  {
    name: 'alarm-never-cleared', scenario: 'empty-workspace', checks: ['status-bar.lifecycle-item-starts-the-server-and-drops-the-red'], moves: 'red', target: 'extension',
    file: DAEMON_STATUS,
    find: '        item.backgroundColor = exports.DAEMON_STANDING_IS_ALARMING[standing]\n            ? deps.alarmBackground()\n            : undefined;',
    replace: '        item.backgroundColor = exports.DAEMON_STANDING_IS_ALARMING[standing]\n            ? deps.alarmBackground()\n            : item.backgroundColor;',
    says: 'the error colour is set on the way into the not-running reading and never cleared',
  },
  // ---- a folder no workspace marker reaches ----
  {
    name: 'restart-hidden-while-nothing-answers', scenario: 'no-workspace-first-day', checks: ['palette.restart-command-is-there-with-no-workspace'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '      "commandPalette": [\n        {\n          "command": "aggrega.getStarted.open",',
    replace: '      "commandPalette": [\n        {\n          "command": "aggrega.server.restart",\n          "when": "aggrega.compilerAnswerable"\n        },\n        {\n          "command": "aggrega.getStarted.open",',
    says: 'the restart command is kept out of the palette while nothing is answerable',
  },
  {
    name: 'restart-silent-with-nothing-anchored', scenario: 'no-workspace-first-day', checks: ['language-server.restart-with-no-workspace-says-there-is-none'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '    if (currentAnchored.length === 0) {\n        void vscode.window.showInformationMessage(workspace_1.NO_ANCHORED_WORKSPACE_MESSAGE);\n    }',
    replace: '    if (currentAnchored.length === 0) {\n    }',
    says: 'the restart command returns without a word where nothing is anchored',
  },
  {
    name: 'status-bar-menu-listed-with-no-server', scenario: 'no-workspace-first-day', checks: ['palette.status-bar-menu-is-left-out-with-no-server'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '        "title": "%command.aggrega.statusBar.openMenu.title%",\n        "enablement": "aggrega.compilerAnswerable"',
    replace: '        "title": "%command.aggrega.statusBar.openMenu.title%"',
    says: 'the status bar menu command carries no enablement condition, so the palette lists it whether or not a language server answers',
  },
  {
    name: 'status-bar-menu-gated-on-a-condition-nothing-publishes', scenario: 'no-workspace-first-day', checks: ['palette.status-bar-menu-is-listed-once-a-server-answers'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '        "title": "%command.aggrega.statusBar.openMenu.title%",\n        "enablement": "aggrega.compilerAnswerable"',
    replace: '        "title": "%command.aggrega.statusBar.openMenu.title%",\n        "enablement": "aggrega.compilerAnswered"',
    says: 'the status bar menu command is gated on an editor condition the extension never publishes, so it stays unavailable once a language server answers',
  },
  {
    name: 'toggle-unavailable-while-nothing-answers', scenario: 'no-workspace-first-day', checks: ['palette.build-analysis-toggle-works-with-no-server'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '        "command": "aggrega.server.toggleBuildOnInspect",\n        "title": "%command.aggrega.server.toggleBuildOnInspect.title%"',
    replace: '        "command": "aggrega.server.toggleBuildOnInspect",\n        "title": "%command.aggrega.server.toggleBuildOnInspect.title%",\n        "enablement": "aggrega.compilerAnswerable"',
    says: 'the build-on-inspect toggle is made unavailable while nothing is answerable',
  },
  {
    name: 'item-says-no-root-as-if-anchored', scenario: 'no-workspace-first-day', checks: ['status-bar.lifecycle-item-says-there-is-nothing-to-attach-to'], moves: 'red', target: 'extension',
    file: DAEMON_STATUS,
    find: "                : l10n.t('No folder in this window is one Aggrega recognises as a workspace, so there is nothing for the language server to attach to. Click to look again.');",
    replace: "                : l10n.t('The Aggrega language server is not running, so the operations that ask it a question are unavailable. Click to start it.');",
    says: 'the item\'s hover in a window no workspace marker reaches reads as it does in an anchored one',
  },
  {
    name: 'authoring-release-writes-where-nothing-is-anchored', scenario: 'no-workspace-first-day', checks: ['workspace-config.authoring-release-with-no-workspace-says-so-and-writes-nothing'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        if (!workspaceRootForCommands) {\n            void vscode.window.showInformationMessage(workspace_1.NO_ANCHORED_WORKSPACE_MESSAGE);\n            return;\n        }\n        await (0, release_actions_1.openAuthoringReleaseConfig)(workspaceRootForCommands, configurationWatch.ownWrite, serverListing);',
    replace: '        if (!workspaceRootForCommands) {\n            await (0, release_actions_1.openAuthoringReleaseConfig)(vscode.workspace.workspaceFolders[0].uri.fsPath, configurationWatch.ownWrite, serverListing);\n            return;\n        }\n        await (0, release_actions_1.openAuthoringReleaseConfig)(workspaceRootForCommands, configurationWatch.ownWrite, serverListing);',
    says: 'with nothing anchored, the Release configuration command writes a configuration into the folder opened',
  },
  {
    name: 'anchor-file-without-a-workspace-key', scenario: 'no-workspace-first-day',
    checks: ['welcome-page.create-workspace-configuration-anchors-the-folder', 'welcome-page.created-configuration-still-anchors-after-a-reopen'], moves: 'red', target: 'extension',
    file: 'out/src/workspace.js', find: '    `workspace: {}\\n`;', replace: '    `settings: {}\\n`;',
    says: 'the configuration the welcome page\'s control writes carries no workspace key, so it anchors nothing',
  },
  {
    name: 'existing-configuration-overwritten', scenario: 'no-workspace-first-day', checks: ['welcome-page.create-workspace-configuration-again-opens-it-unchanged'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: "await fs.writeFile(target, workspace_1.WORKSPACE_ANCHOR_CONFIG, { flag: 'wx' });", replace: "await fs.writeFile(target, workspace_1.WORKSPACE_ANCHOR_CONFIG, { flag: 'w' });",
    says: 'the control overwrites a configuration that is already there',
  },
  // ---- an empty folder beneath a workspace root ----
  {
    name: 'authoring-release-opens-the-folders-own', scenario: 'workspace-above-authoring-release', checks: ['workspace-config.authoring-release-opens-the-roots-configuration'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        await (0, release_actions_1.openAuthoringReleaseConfig)(workspaceRootForCommands, configurationWatch.ownWrite, serverListing);',
    replace: '        await (0, release_actions_1.openAuthoringReleaseConfig)(vscode.workspace.workspaceFolders[0].uri.fsPath, configurationWatch.ownWrite, serverListing);',
    says: 'the Release configuration command opens the configuration of the folder opened rather than the workspace root\'s',
  },
  // ---- the gateway folder, a draft and a publication ----
  { name: 'context-row-renamed-endings', scenario: 'gateway-endings', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'draft-saved-into-the-folder', scenario: 'gateway-endings', checks: ['draft-entity.ends-with-the-draft-open-unsaved-and-nothing-written'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "        await (0, open_document_1.openDocument)(result.skeleton, 'yaml');",
    replace: "        require('fs').writeFileSync(require('path').join(deps.getWorkspaceRoot(), 'drafted.yaml'), result.skeleton);\n        await (0, open_document_1.openDocument)(result.skeleton, 'yaml');",
    says: 'a draft is written into the folder before it is shown',
  },
  {
    name: 'reach-left-out-of-a-publication', scenario: 'gateway-endings', checks: ['publication.ends-naming-what-others-now-resolve'], moves: 'red', target: 'extension',
    file: 'out/src/publication-request.js',
    find: "    return { kind: 'ok', detail: `${published} ${reachPhrase(result.reach)}` };",
    replace: "    return { kind: 'ok', detail: published };",
    says: 'a publication ends without the sentence saying who now resolves it',
  },
  {
    name: 'already-published-read-as-a-publication', scenario: 'gateway-endings', checks: ['publication.identical-bytes-again-publish-nothing'], moves: 'red', target: 'extension',
    file: 'out/src/publication-request.js', find: '    if (result.alreadyPublished) {\n        // A re-publication', replace: '    if (false) {\n        // A re-publication',
    says: 'an answer that found the same bytes already published is read as a publication',
  },
  // ---- a documentation example with two Releases, watched and stopped ----
  { name: 'context-row-renamed-watch-and-stop', scenario: 'mysql-watch-and-stop', checks: ['commands-panel.context-rows-name-the-folder-and-no-release'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'selection-raises-a-notification', scenario: 'mysql-watch-and-stop', checks: ['release-selection.choosing-a-release-updates-the-indicator-and-raises-no-notification'], moves: 'red', target: 'extension',
    file: EXTENSION, find: "        outputChannel?.appendLine(l10n.t('selected Release: {0}', chosen));",
    replace: "        outputChannel?.appendLine(l10n.t('selected Release: {0}', chosen));\n        void vscode.window.showInformationMessage(`Aggrega: now working on ${chosen}.`);",
    says: 'choosing a Release raises a notification naming it',
  },
  {
    name: 'stop-not-sent-to-the-server', scenario: 'mysql-watch-and-stop', checks: ['operations.build-can-be-watched-and-stopped'], moves: 'red', target: 'extension',
    file: DAEMON, find: '            this.writeCancelRequest(id);', replace: '',
    says: 'a stopped request is abandoned on this side without the language server being told, so the build goes on',
  },
  {
    name: 'pull-not-ended-on-a-stop', scenario: 'mysql-watch-and-stop', checks: ['operations.pull-can-be-watched-and-stopped'], moves: 'red', target: 'extension',
    file: 'out/src/cli-run.js',
    find: "            if (child.exitCode === null && child.signalCode === null) {\n                child.kill('SIGTERM');",
    replace: "            if (false) {\n                child.kill('SIGTERM');",
    says: 'a stopped command is reported stopped without the process being ended, so it runs on',
  },
  {
    name: 'stop-ends-in-no-notification', scenario: 'mysql-watch-and-stop', checks: ['operations.pull-can-be-watched-and-stopped'], moves: 'red', target: 'extension',
    file: 'out/src/cli-operation.js',
    find: "    if (outcome.kind === 'cancelled' || announce) {\n        void vscode.window.showInformationMessage(line);",
    replace: "    if (outcome.kind !== 'cancelled' && announce) {\n        void vscode.window.showInformationMessage(line);",
    says: 'an operation the reader stopped ends in its line on the channel and raises no notification',
  },
  // ---- which folder, which Aggrega workspace, which Release: one folder, two Releases ----
  {
    name: 'sole-folder-left-unchosen', scenario: 'two-releases-context-rows', checks: ['context-rows.sole-candidates-taken-without-a-chooser'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: '    if (folders.length === 1) {\n        return folders[0];', replace: '    if (folders.length === 1) {\n        return null;',
    says: 'a window\'s sole open folder is not taken as the Project folder, so the row waits on a choice with nothing to choose between',
  },
  { name: 'context-row-renamed-two-releases', scenario: 'two-releases-context-rows', checks: ['context-rows.three-rows-on-lines-of-their-own'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'release-hover-drops-the-servers-reason', scenario: 'two-releases-context-rows', checks: ['release-row.hover-gives-the-servers-reason-for-naming-no-default'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: "            const because = state.reason ? ` ${state.reason}` : '';", replace: "            const because = '';",
    says: 'the Release row\'s hover with none selected leaves out the language server\'s reason for naming no default',
  },
  {
    name: 'create-gap-left-out', scenario: 'two-releases-context-rows', checks: ['context-rows.create-controls-beside-the-workspace-and-release-rows'], moves: 'red', target: 'extension',
    file: RENDER, find: `        ? '<span class="selector-create-gap" aria-hidden="true"></span>'`, replace: "        ? ''",
    says: 'a row without a create control draws no empty space in that control\'s column',
  },
  {
    name: 'row-labels-each-their-own-width', scenario: 'two-releases-context-rows', checks: ['context-rows.values-start-in-line'], moves: 'red', target: 'extension',
    file: 'media/operations.css',
    find: '.selector {\n  display: grid;\n  grid-column: inset-start / trail-end;\n  grid-template-columns: subgrid;',
    replace: '.selector {\n  display: grid;\n  grid-column: inset-start / trail-end;\n  grid-template-columns: [inset-start] 0.6rem [inset-end icon-start] auto [icon-end label-start] max-content [label-end value-start] minmax(0, 1fr) [value-end mark-start] auto [mark-end trail-start] 0.6rem [trail-end];',
    says: 'each row\'s choosing control lays out columns of its own, so each label is as wide as its own words and each value starts after it',
  },
  {
    name: 'row-labels-held-to-a-fixed-width', scenario: 'two-releases-context-rows', checks: ['context-rows.values-start-in-line'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: '    [icon-end label-start] minmax(0, max-content)\n', replace: '    [icon-end label-start] 5rem\n',
    says: 'the three rows\' labels are held to one fixed width narrower than the widest of them, so that one is cut short where the panel has room for it',
  },
  {
    name: 'workspace-chooser-titled-as-the-release-chooser', scenario: 'two-releases-context-rows', checks: ['context-rows.each-row-opens-its-own-chooser'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: "exports.CHOOSE_ANCHOR_PLACEHOLDER = l10n.t('Aggrega: choose which Aggrega workspace the editor works in');",
    replace: "exports.CHOOSE_ANCHOR_PLACEHOLDER = l10n.t('Aggrega: choose the Release to work on');",
    says: 'the Aggrega workspace row\'s chooser carries the Release chooser\'s placeholder, so one placeholder serves two rows',
  },
  {
    name: 'release-create-settles-no-kind', scenario: 'two-releases-context-rows', checks: ['release-row.create-control-asks-only-for-the-name'], moves: 'red', target: 'extension',
    ...draftingWithNoKindSettled(),
  },
  {
    name: 'choice-of-the-workspace-in-use-restarts', scenario: 'two-releases-context-rows', checks: ['context-rows.choosing-where-you-are-restarts-nothing'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '        const outcome = await ensureDaemonAt(extensionContext, choice.offer.anchored);',
    replace: '        await vscode.commands.executeCommand(daemon_status_1.RESTART_COMMAND);\n        const outcome = await ensureDaemonAt(extensionContext, choice.offer.anchored);',
    says: 'a choice on the Aggrega workspace row restarts the language server, the workspace already in use included',
  },
  {
    name: 'release-hover-ends-lowercase', scenario: 'two-releases-context-rows', checks: ['context-rows.hovers-promise-a-choice'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: "l10n.t('Click to choose a different Release.')", replace: "l10n.t('Click to choose a different release.')",
    says: 'the Release row\'s hover closes with a lowercase "release."',
  },
  {
    name: 'sole-folder-hover-invites-a-choice', scenario: 'two-releases-context-rows', checks: ['context-rows.hovers-promise-a-choice'], moves: 'red', target: 'extension',
    file: 'out/src/selector-rows.js',
    find: '    const invitation = candidates === 1 ? project_folder_1.SOLE_PROJECT_FOLDER_INVITATION : project_folder_1.CHOOSE_PROJECT_FOLDER_INVITATION;',
    replace: '    const invitation = project_folder_1.CHOOSE_PROJECT_FOLDER_INVITATION;',
    says: 'the Project folder row\'s hover closes by inviting a choice between folders even where it has just said there are no others to choose between',
  },
  {
    name: 'workspace-label-drawn-long', scenario: 'two-releases-context-rows', checks: ['context-rows.workspace-label-drawn-short-giving-the-values-room'], moves: 'red', target: 'extension',
    file: 'out/src/selector-levels.js', find: "    workspace: l10n.t('Agg. worksp.'),", replace: "    workspace: l10n.t('Aggrega workspace'),",
    says: 'the Aggrega workspace row draws the level\'s whole name as its label, so the label column takes the room the values would have had',
  },
  {
    name: 'chosen-release-not-remembered', scenario: 'two-releases-context-rows', checks: ['release-selection.survives-a-window-reload', 'release-selection.survives-closing-and-reopening-the-window'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '            deps.store.write(chosen.release);', replace: '            void 0;',
    says: 'a Release chosen is not remembered for the window, so a reload and a reopen each come back on the workspace\'s default',
  },
  {
    name: 'dropped-release-not-said', scenario: 'two-releases-context-rows', checks: ['release-selection.one-no-longer-offered-falls-back-and-says-so'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js',
    find: '            deps.reportInfo(l10n.t("Aggrega: {0} is no longer offered in this workspace, so the previous selection was dropped. Falling back to this workspace\'s default.", remembered));',
    replace: '            void 0;',
    says: 'a remembered Release that is no longer offered is dropped without a word',
  },
  {
    name: 'unanswered-server-read-as-none-selected', scenario: 'two-releases-context-rows', checks: ['release-row.reads-unavailable-with-the-server-stopped'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: "            const value = l10n.t('unavailable');", replace: "            const value = l10n.t('none selected');",
    says: 'the Release row reads "none selected" where no language server answers which Release is selected',
  },
  {
    name: 'workspace-hover-promises-a-switch', scenario: 'two-releases-context-rows', checks: ['context-rows.no-surface-refuses-a-sole-candidate-or-promises-a-switch'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: "exports.CHOOSE_ANCHOR_INVITATION = l10n.t('Click to choose which Aggrega workspace the editor works in.');",
    replace: "exports.CHOOSE_ANCHOR_INVITATION = l10n.t('Click to switch the anchored folder.');",
    says: 'the Aggrega workspace row\'s hover closes by promising a switch',
  },
  // ---- two Aggrega workspaces reached in one window ----
  {
    name: 'two-workspaces-attach-to-the-first', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.editor-add-leaves-the-choice-to-the-reader'], moves: 'red', target: 'extension',
    ...severalReachedAttachToTheFirst(),
  },
  {
    name: 'pending-notice-button-opens-nothing', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.choosing-from-the-notice-starts-the-server-there'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    if (choice === action) {\n        void vscode.commands.executeCommand(anchor_picker_1.SWITCH_ANCHOR_COMMAND);',
    replace: '    if (false) {\n        void vscode.commands.executeCommand(anchor_picker_1.SWITCH_ANCHOR_COMMAND);',
    says: 'the notice offering the choice of workspace opens nothing when its button is pressed',
  },
  {
    name: 'every-add-read-as-costing-a-restart', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.workspace-chooser-in-a-two-folder-window'], moves: 'red', target: 'extension',
    ...everyAddReadAsMakingANewWorkspace(),
  },
  {
    name: 'status-item-names-the-first-workspace', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.switching-moves-the-rows-and-the-status-bar'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: '(0, workspace_1.workspaceRootOf)(active), anchored.map', replace: '(0, workspace_1.workspaceRootOf)(anchored[0]), anchored.map',
    says: 'the status bar\'s workspace item names the first workspace reached, whichever is in use',
  },
  {
    name: 'chosen-workspace-not-remembered', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.workspace-chosen-survives-a-reload'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: '    await state.update(exports.STATE_KEY, anchorPath ?? undefined);', replace: '    void 0;',
    says: 'the Aggrega workspace chosen is not remembered for the window',
  },
  {
    name: 'project-folder-scopes-nothing', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.project-folder-choice-scopes-the-workspaces-on-offer'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    return inForce === null ? [...folders] : [inForce];', replace: '    return [...folders];',
    says: 'the Project folder chosen scopes nothing, so every open folder answers for the workspaces on offer',
  },
  {
    name: 'chosen-project-folder-not-remembered', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.project-folder-choice-survives-a-reload'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: '    await state.update(exports.PROJECT_FOLDER_STATE_KEY, folderPath ?? undefined);', replace: '    void 0;',
    says: 'the Project folder chosen is not remembered for the window',
  },
  {
    name: 'sole-folder-line-at-every-count', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.project-hover-with-two-folders-names-no-sole-candidate'], moves: 'red', target: 'extension',
    file: 'out/src/selector-rows.js', find: '    const sole = candidates === 1 ?', replace: '    const sole = candidates >= 1 ?',
    says: 'the Project folder row\'s hover says only one Project folder is available whatever the count',
  },
  {
    name: 'welcome-page-left-behind-kept-open', scenario: 'two-workspaces-context-rows', checks: ['two-workspaces.switching-moves-the-welcome-page'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '        closePagesLeftBehind(leftBehind, deps.output);\n', replace: '',
    says: 'the welcome page drawn before the extensions restarted is left open beside the one drawn in its place',
  },
  // ---- the Project folder row's opens and adds ----
  {
    name: 'add-entry-labelled-otherwise', scenario: 'project-folder-adds', checks: ['project-folder.chooser-offers-two-ways-to-reach-another'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: "exports.ADD_FOLDER_ENTRY_LABEL = l10n.t('Add folder to this window…');", replace: "exports.ADD_FOLDER_ENTRY_LABEL = l10n.t('Add folder…');",
    says: 'the Project folder chooser\'s add entry is labelled "Add folder…", which says nothing of which folders it is added beside',
  },
  {
    name: 'widen-detail-names-no-cost', scenario: 'project-folder-adds', checks: ['workspace-row.last-entry-names-what-the-add-costs-here'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: '    return (0, window_kind_1.withAddingCost)(WIDEN_ANCHOR_OFFER_DETAIL, windowKind);', replace: '    return WIDEN_ANCHOR_OFFER_DETAIL;',
    says: 'the Aggrega workspace row\'s last entry is composed without what the add it ends in costs',
  },
  {
    name: 'open-dialog-button-reads-add', scenario: 'project-folder-adds', checks: ['project-folder.open-dialog-names-its-act-lists-folders-and-cancels-quietly'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: "    openLabel: l10n.t('Open'),", replace: "    openLabel: l10n.t('Add'),",
    says: 'the open entry\'s dialog names the other act on its button',
  },
  {
    name: 'add-dialog-titled-as-the-open-dialog', scenario: 'project-folder-adds', checks: ['project-folder.add-dialog-names-its-act-and-cancels-quietly'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: "    title: l10n.t('Aggrega: select a folder to add to this window'),", replace: "    title: l10n.t('Aggrega: select a folder to open in this window'),",
    says: 'the add entry\'s dialog is titled as the open entry\'s',
  },
  {
    name: 'folder-already-open-handed-to-the-editor', scenario: 'project-folder-adds', checks: ['project-folder.adding-a-folder-already-open-says-so'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: '    if (open.some((f) => f.uri.fsPath === folderPath)) {', replace: '    if (false) {',
    says: 'a folder already open is handed to the editor to add like any other, which refuses it as a decline',
  },
  {
    name: 'add-answer-kept-by-the-window-left', scenario: 'project-folder-adds', checks: ['project-folder.add-from-one-folder-comes-back-working-from-it'], moves: 'red', target: 'extension',
    file: 'out/src/project-folder.js', find: '    if ((0, window_kind_1.addingMakesNewWorkspace)(adding.windowKind)) {\n', replace: '    if (false) {\n',
    says: 'the answer an add gives is written into the window being left rather than carried into the workspace it makes',
  },
  {
    name: 'add-in-place-read-as-a-new-workspace', scenario: 'project-folder-adds', checks: ['project-folder.add-in-place-costs-nothing-and-says-where'], moves: 'red', target: 'extension',
    ...everyAddReadAsMakingANewWorkspace(),
  },
  {
    name: 'open-entry-adds-instead', scenario: 'project-folder-adds', checks: ['project-folder.open-replaces-and-leaves-nothing-behind'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '                openFolder: (folder) => (0, window_folders_1.openFolderInWindow)(folder),',
    replace: '                openFolder: async (folder) => { (0, window_folders_1.appendFolderToWindow)(folder); },',
    says: 'the open entry adds the folder picked beside the ones the window has rather than opening it in their place',
  },
  {
    name: 'no-folder-answered-with-a-chooser', scenario: 'project-folder-adds', checks: ['workspace-row.no-folder-open-answers-with-the-ways-out'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '        if ((vscode.workspace.workspaceFolders ?? []).length === 0) {', replace: '        if (false) {',
    says: 'the Aggrega workspace row answers a window with no folder by opening a chooser',
  },
  {
    name: 'no-folder-read-as-none-chosen', scenario: 'project-folder-adds', checks: ['project-folder.row-in-a-window-with-no-folder'], moves: 'red', target: 'extension',
    file: 'out/src/selector-rows.js', find: '    if (candidates === 0) {\n        // The chooser this row opens carries opening a folder', replace: '    if (candidates === -1) {\n        // The chooser this row opens carries opening a folder',
    says: 'a window with no folder open is read as one with folders open and none chosen',
  },
  {
    name: 'widened-workspace-not-carried', scenario: 'project-folder-adds', checks: ['workspace-row.last-entry-carries-the-workspace-chosen'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: "{ level: 'workspace', path: choice.anchorPath });", replace: "{ level: 'workspace', path: '' });",
    says: 'the workspace picked through the last entry is not carried into the window the add makes',
  },
  // ---- where the markers sit, relative to the folder opened ----
  {
    name: 'nothing-reachable-read-as-none-chosen', scenario: 'workspace-discovery-layouts', checks: ['workspace-row.nothing-reachable-reads-none-available-and-the-ways-out'], moves: 'red', target: 'extension',
    ...nothingReachableReadAsNoneChosen(),
  },
  {
    name: 'release-row-asks-with-no-workspace', scenario: 'workspace-discovery-layouts', checks: ['release-row.no-workspace-in-use-answers-with-the-ways-out'], moves: 'red', target: 'extension',
    file: EXTENSION, find: 'SELECT_RELEASE_COMMAND, async () => {\n        if (!workspaceRootForCommands) {', replace: 'SELECT_RELEASE_COMMAND, async () => {\n        if (false) {',
    says: 'the Release row asks the selection for a chooser whether or not a workspace is in use',
  },
  {
    name: 'widen-label-says-another-always', scenario: 'workspace-discovery-layouts', checks: ['workspace-row.nothing-reachable-offers-only-the-first-folder-entry'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: '    return anchoredCount === 0', replace: '    return anchoredCount === -1',
    says: 'the Aggrega workspace row\'s last entry says "another" with no workspace reached',
  },
  {
    name: 'workspace-create-drafts-a-release', scenario: 'workspace-discovery-layouts', checks: ['workspace-row.create-control-makes-the-folder-the-root'], moves: 'red', target: 'extension',
    file: 'out/src/selector-rows.js', find: '            command: get_started_steps_1.CREATE_WORKSPACE_COMMAND,', replace: '            command: get_started_steps_1.DRAFT_RELEASE_COMMAND,',
    says: 'the Aggrega workspace row\'s create control runs the Release row\'s drafting rather than writing a workspace configuration',
  },
  {
    name: 'look-inside-never-completes', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.a-marker-below-the-folder-is-offered-beside-it'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    if (generation !== folderEvaluation) {', replace: '    if (true) {',
    says: 'the look through what the folder holds never completes the workspaces on offer',
  },
  {
    name: 'workspace-in-use-compared-by-folder-alone', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.choosing-the-workspace-below-moves-there'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: '\n        && active.anchorPath === target.anchorPath;', replace: ';',
    says: 'the guard against attaching again compares the opened folders alone, so a second workspace reached from the same folder reads as the one already in use',
  },
  {
    name: 'several-below-attach-to-the-first', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.two-below-wait-for-a-choice'], moves: 'red', target: 'extension',
    ...severalReachedAttachToTheFirst(),
  },
  {
    name: 'remembered-choice-judged-on-the-walk-alone', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.a-choice-below-survives-a-reload-unsaid', 'workspace-discovery.one-below-survives-a-reload-unsaid'], moves: 'red', target: 'extension',
    file: 'out/src/workspace.js', find: '        if (relativeIfInside(folder.uri.fsPath, root) !== null && await findAggregaWorkspaceAnchor(root) === anchorPath) {', replace: '        if (false) {',
    says: 'a remembered workspace is judged on the walk up from the folder alone, so one chosen below the folder is dropped on every start, and said to be',
  },
  {
    name: 'remembered-choice-never-dropped', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.a-remembered-workspace-whose-marker-is-gone-is-dropped-and-said'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    if (savedAnchor !== null && remembered === null) {', replace: '    if (false) {',
    says: 'a remembered choice is never dropped, so one whose marker is gone stays remembered and nothing is said',
  },
  {
    name: 'one-reached-asks-to-choose', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.one-below-is-taken-without-a-press'], moves: 'red', target: 'extension',
    file: 'out/src/anchor-picker.js', find: "        return { kind: 'single', target: anchored[0] };", replace: "        return { kind: 'multiPrompt', anchored: [...anchored] };",
    says: 'a window reaching one Aggrega workspace asks the reader to choose it',
  },
  {
    name: 'yml-release-marks-no-root', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.root-marker-spellings-read-as-roots'], moves: 'red', target: 'extension',
    file: 'out/src/workspace.js', find: "const YAML_SUFFIXES = ['.yaml', '.yml'];", replace: "const YAML_SUFFIXES = ['.yaml'];",
    says: 'a Release spelled with .yml marks no root in the editor, though the compiler anchors on it',
  },
  {
    name: 'inside-read-as-outside', scenario: 'workspace-discovery-layouts', checks: ['workspace-discovery.one-below-carries-no-outside-mark-and-one-above-does'], moves: 'red', target: 'extension',
    file: 'out/src/workspace.js', find: "    return { differs: beneath !== '', outside: beneath === null };", replace: "    return { differs: beneath !== '', outside: beneath !== '' };",
    says: 'a workspace is read as outside the folder wherever it is not the folder, one beneath it included, so its row carries the mark and the sentence saying it is from outside the folder',
  },
  // ---- a documentation example beneath the workspace root ----
  {
    name: 'workspace-row-drawn-unmarked-beneath', scenario: 'release-beneath-a-workspace-root', checks: ['beneath-a-workspace.rows-name-the-folder-and-the-root-above-it'], moves: 'red', target: 'extension',
    ...workspaceRowDrawnUnmarked(),
  },
  {
    name: 'release-row-reads-the-file-alone', scenario: 'release-beneath-a-workspace-root', checks: ['context-rows.release-row-names-the-path-relative-to-the-root'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '                value: state.release,', replace: '                value: path.basename(state.absolute),',
    says: 'the Release row reads the file name alone, as the status bar\'s indicator does',
  },
  {
    name: 'release-named-by-its-file-alone', scenario: 'release-beneath-a-workspace-root', checks: ['beneath-a-workspace.every-offered-release-is-accepted'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '            const release = (0, workspace_1.releaseParamFor)(root, listed);', replace: '            const release = path.basename(listed);',
    says: 'each Release offered is sent by its file name alone rather than by its path relative to the root',
  },
  {
    name: 'last-release-left-out-unsaid', scenario: 'release-beneath-a-workspace-root', checks: ['beneath-a-workspace.release-chooser-offers-every-release-file'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '        const candidates = answer.releases ?? [];', replace: '        const candidates = (answer.releases ?? []).slice(0, -1);',
    says: 'the last Release the language server lists is left out of the chooser without a word',
  },
  {
    name: 'link-line-drawn-for-no-link', scenario: 'release-beneath-a-workspace-root', checks: ['beneath-a-workspace.release-chooser-names-no-link-where-none-leads-out'], moves: 'red', target: 'extension',
    file: 'out/src/links-leading-out.js', find: '    if (names.length === 0) {', replace: '    if (names.length < 0) {',
    says: 'the sentence about links leading out is composed even where the language server names none, so the chooser draws its line',
  },
  {
    name: 'link-line-never-drawn', scenario: 'release-beneath-a-workspace-root', checks: ['beneath-a-workspace.release-chooser-names-the-link-leading-out-of-the-root'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '            reportUnreadLinks(gathered.links);', replace: '',
    says: 'the chooser never draws its line naming the links the language server did not read',
  },
  {
    name: 'file-link-left-unnamed', scenario: 'release-beneath-a-workspace-root', checks: ['beneath-a-workspace.release-chooser-names-the-file-link-leading-out-of-the-root'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '            unreadLinkedFiles: answer.unreadLinkedFiles ?? [],', replace: '            unreadLinkedFiles: [],',
    says: 'the chooser reads no link to a file from the language server\'s answer, so its line names the links to directories alone',
  },
  // ---- the interruption for a workspace above the folder opened ----
  {
    name: 'dialog-labels-the-workspace-bare', scenario: 'workspace-above-interruption', checks: ['workspace-above.dialog-says-only-the-two-paths'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-above.js', find: "        workspace: l10n.t('{0}: {1}', selector_levels_1.SELECTOR_ROW_LABELS.workspace, anchoredRoot),", replace: "        workspace: l10n.t('{0}: {1}', 'Workspace', anchoredRoot),",
    says: 'the dialog labels the workspace\'s line "Workspace:"',
  },
  {
    name: 'workspace-row-drawn-unmarked', scenario: 'workspace-above-interruption', checks: ['workspace-above.continue-here-closes-the-dialog-and-leaves-the-mark'], moves: 'red', target: 'extension',
    ...workspaceRowDrawnUnmarked(),
  },
  {
    name: 'continue-here-silences-the-folder', scenario: 'workspace-above-interruption', checks: ['workspace-above.dialog-returns-in-a-new-window-until-silenced'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-above.js', find: "    if (choice === 'silence') {", replace: "    if (choice === 'silence' || choice === 'continue') {",
    says: '"Continue here" is kept for the folder as "Don\'t show again for this folder" is, so no later window raises the dialog',
  },
  {
    // Escape reaches the action the dialog declares as its close affordance, so it
    // is that declaration, and not the answer read when nothing was pressed, that
    // decides what a dismissal does.
    name: 'escape-read-as-silence', scenario: 'workspace-above-interruption', checks: ['workspace-above.escape-on-the-dialog-is-continue-here'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-above.js',
    find: "            { title: l10n.t('Continue here'), isCloseAffordance: true, choice: 'continue' },\n            { title: l10n.t('Don\\'t show again for this folder'), choice: 'silence' },",
    replace: "            { title: l10n.t('Continue here'), choice: 'continue' },\n            { title: l10n.t('Don\\'t show again for this folder'), isCloseAffordance: true, choice: 'silence' },",
    says: 'the dialog dismissed with Escape answers as "Don\'t show again for this folder", its close affordance declared there rather than on "Continue here"',
  },
  {
    name: 'one-silence-for-every-folder', scenario: 'workspace-above-interruption', checks: ['workspace-above.silencing-one-folder-leaves-another-warning'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-above.js', find: '    if (readFoldersSilenced(silenced).includes(folder)) {', replace: '    if (readFoldersSilenced(silenced).length > 0) {',
    says: 'silencing one folder silences every folder the window works from',
  },
  {
    name: 'open-control-offered-always', scenario: 'workspace-above-interruption', checks: ['workspace-above.open-control-opens-the-workspace-when-pressed'], moves: 'red', target: 'extension',
    file: 'out/src/selector-rows.js', find: '        offer: differs\n            ? {', replace: '        offer: anchoredRoot !== null\n            ? {',
    says: 'the open control is offered whether or not the workspace is the folder opened',
  },
  {
    name: 'dialog-open-action-opens-nothing', scenario: 'workspace-above-interruption', checks: ['workspace-above.dialog-open-action-opens-the-workspace-when-pressed'], moves: 'red', target: 'extension',
    file: 'out/src/workspace-above.js', find: "    if (choice === 'open') {", replace: '    if (false) {',
    says: 'the dialog\'s opening action opens nothing',
  },
  {
    name: 'interruption-raised-as-a-notification', scenario: 'workspace-above-interruption', checks: ['workspace-above.dialog-drawn-in-the-editors-own-drawing'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '{ modal: true, detail: notice.detail }', replace: '{ modal: false, detail: notice.detail }',
    says: 'the interruption is raised as a notification rather than a dialog',
  },
  // ---- the welcome page, in an empty folder ----
  {
    name: 'welcome-page-off-by-default', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.opens-by-itself-on-a-fresh-profile'], moves: 'red', target: 'extension',
    file: 'package.json', find: '"default": true,', replace: '"default": false,',
    says: 'the preference that opens the page on startup is declared off by default',
  },
  {
    name: 'welcome-page-tab-titled-welcome', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.is-a-tab-of-its-own'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: "exports.WELCOME_PANEL_TITLE = l10n.t('Welcome to Aggrega');", replace: "exports.WELCOME_PANEL_TITLE = l10n.t('Welcome');",
    says: 'the page\'s tab is titled "Welcome", which names nobody\'s page',
  },
  {
    name: 'empty-folder-read-as-a-workspace-unchosen', scenario: 'welcome-page-empty-folder', checks: ['empty-folder.rows-read-no-workspace-and-no-server-runs'], moves: 'red', target: 'extension',
    ...nothingReachableReadAsNoneChosen(),
  },
  {
    name: 'compiler-step-offers-one-way-through', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.every-step-offers-its-ways-through'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: '            { label: LOCATE_COMPILER_LABEL, command: exports.LOCATE_COMPILER_COMMAND },\n', replace: '',
    says: 'the compiler step offers one way through, the way to point at a compiler of the reader\'s own left out',
  },
  {
    name: 'foot-words-unbound', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.foot-checkbox-reports-the-preference'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: '<label class="dismiss-label" for="${PANEL_SETTING_CONTROL_ID}">', replace: '<label class="dismiss-label">',
    says: 'the words at the foot are drawn beside the checkbox without being bound to it as its label',
  },
  {
    name: 'nothing-available-read-as-nothing-chosen', scenario: 'welcome-page-empty-folder',
    checks: ['welcome-page.values-say-in-words-that-nothing-is-chosen', 'welcome-page.release-step-reads-none-available-with-no-release'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: '    return candidates === 0 ? exports.VALUE_NONE_AVAILABLE : exports.VALUE_NONE_SELECTED;', replace: '    return candidates === 0 ? exports.VALUE_NONE_SELECTED : exports.VALUE_NONE_AVAILABLE;',
    says: 'a level holding nothing is said to have nothing chosen, and one where nothing is chosen to hold nothing',
  },
  {
    name: 'absent-version-drawn-as-a-value', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.compiler-version-reads-not-reported-with-no-server'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: "    const valueClass = known ? 'version-value' : 'version-value version-value-absent';", replace: "    const valueClass = 'version-value';",
    says: 'a version that was not reported is drawn in the same face as one that was',
  },
  {
    name: 'workspace-step-respells-its-row', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.workspace-step-names-the-rows-it-points-at'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: "row at the top of the Commands panel always names the folder that was actually anchored, so when it differs from what you opened you can see why.', selector_levels_1.SELECTOR_ROW_LABELS.workspace, selector_levels_1.SELECTOR_ROW_DRAWN_LABELS.workspace)", replace: "row at the top of the Commands panel always names the folder that was actually anchored, so when it differs from what you opened you can see why.', 'Aggrega workspace', 'Workspace')",
    says: 'the workspace step names the row that says which folder was anchored in a spelling of its own, while the panel draws the row by its label',
  },
  {
    name: 'global-file-said-to-keep-credentials-out', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.workspace-step-says-nothing-of-credentials'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: 'It loads automatically when it is there, and nothing breaks when it is not.\'),', replace: 'It loads automatically when it is there, and nothing breaks when it is not. It is there so credentials need not be committed.\'),',
    says: 'the workspace step says the global file is there so credentials need not be committed',
  },
  {
    name: 'page-links-back-to-the-editors-welcome', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.offers-no-way-back'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: '  <main class="welcome">', replace: '  <main class="welcome"><a class="welcome-back" href="#">Back to the editor\'s welcome page</a>',
    says: 'the page opens with a link back to the editor\'s own welcome page',
  },
  {
    name: 'walkthrough-contributed', scenario: 'welcome-page-empty-folder', checks: ['editor-welcome.carries-no-aggrega-entry'], moves: 'red', target: 'extension',
    file: 'package.json', find: '  "contributes": {\n    "viewsContainers": {',
    replace: '  "contributes": {\n    "walkthroughs": [\n      {\n        "id": "aggrega",\n        "title": "Aggrega",\n        "description": "Getting started with Aggrega",\n        "steps": [\n          { "id": "open", "title": "Open the welcome page", "description": "Open the welcome page.", "media": { "image": "media/aggrega.svg", "altText": "Aggrega" } }\n        ]\n      }\n    ],\n    "viewsContainers": {',
    says: 'the extension contributes a walkthrough to the editor\'s own welcome page',
  },
  {
    name: 'nothing-recognised-offered-as-an-empty-chooser', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.use-a-folder-with-none-recognised-says-so'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js',
    find: "    if (candidates.length === 0) {\n        void vscode.window.showInformationMessage(l10n.t('Aggrega: no folder in this workspace carries anything",
    replace: "    if (false) {\n        void vscode.window.showInformationMessage(l10n.t('Aggrega: no folder in this workspace carries anything",
    says: 'a search that recognised nothing is offered as an empty chooser rather than answered in words',
  },
  {
    name: 'created-configuration-carries-a-list', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.create-writes-the-file-the-step-describes'], moves: 'red', target: 'extension',
    file: 'out/src/workspace.js', find: '    `workspace: {}\\n`;', replace: '    `workspace:\\n  catalog_dirs: []\\n`;',
    says: 'the configuration the control writes carries a list beneath its workspace key rather than the empty block the step names',
  },
  {
    name: 'page-draft-settles-no-kind', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.draft-a-release-asks-only-for-the-name'], moves: 'red', target: 'extension',
    ...draftingWithNoKindSettled(),
  },
  {
    name: 'seeding-registers-another-host', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.seed-a-named-registry-writes-the-global-file'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    const outcome = await (0, config_seeding_1.runSeeding)(deps, host);', replace: "    const outcome = await (0, config_seeding_1.runSeeding)(deps, host === null ? null : 'localhost:1');",
    says: 'seeding a registry the reader names registers another host than the one named',
  },
  {
    name: 'refusal-words-dropped', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.seeding-the-hub-over-a-file-is-refused-in-the-compilers-words'], moves: 'red', target: 'extension',
    file: 'out/src/operation-outcome.js', find: "            return l10n.t('{0} did not complete: {1}', what, outcome.message);", replace: "            return l10n.t('{0} did not complete.', what);",
    says: 'a refusal ends in its subject alone, none of the compiler\'s words carried',
  },
  {
    name: 'destinations-offered-project-first', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.add-a-registry-merges-into-the-file'], moves: 'red', target: 'extension',
    file: 'out/src/config-write-scope.js',
    find: "    { value: 'global', label: destinationLabel('global') },\n    { value: 'workspace', label: destinationLabel('workspace') },",
    replace: "    { value: 'workspace', label: destinationLabel('workspace') },\n    { value: 'global', label: destinationLabel('global') },",
    says: 'the choice of file offers the project\'s own file first, so taking the first writes there',
  },
  {
    name: 'page-unread-when-the-server-returns-after-an-add', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.registry-step-follows-an-add-with-no-press'], moves: 'red', target: 'extension',
    ...pageUnreadWhenTheServerReturns(),
  },
  {
    name: 'destination-dismissed-read-as-global', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.add-a-registry-backed-out-writes-nothing'], moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js',
    find: '        const destination = await askWriteDestination(registry_configure_1.REGISTRATION_DESTINATION_PROMPT);\n        if (!destination) {\n            return;\n        }',
    replace: "        const destination = (await askWriteDestination(registry_configure_1.REGISTRATION_DESTINATION_PROMPT)) ?? 'global';",
    says: 'an Escape at the choice of file is read as the global file, so the registration goes ahead',
  },
  {
    name: 'compiler-reading-names-the-manifest-version', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.foot-names-both-versions-on-one-line'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    return { extension: extensionVersion, compiler: reading.version };', replace: '    return { extension: extensionVersion, compiler: ext ? ext.packageJSON.version : null };',
    says: 'the compiler reading at the foot is the extension\'s manifest number',
  },
  {
    name: 'chosen-compiler-written-elsewhere', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.point-at-a-compiler-writes-the-setting'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    await writeBinaryPath(chosen.fsPath);', replace: '    await writeBinaryPath(`${chosen.fsPath}-elsewhere`);',
    says: 'the compiler chosen in the file dialog is written to the setting as another path',
  },
  {
    name: 'compiler-read-from-the-setting', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.compiler-version-follows-a-binary-change'], moves: 'red', target: 'extension',
    file: EXTENSION, find: '    const running = daemon?.getLaunchedBinaryPath() ?? null;', replace: '    const running = (0, settings_vscode_1.getSettings)().binaryPath;',
    says: 'the compiler reading asks the binary the setting names rather than the one the language server was started from',
  },
  {
    name: 'stop-command-left-out-of-the-palette', scenario: 'welcome-page-empty-folder', checks: ['palette.stop-opening-says-how-to-bring-it-back'], moves: 'red', target: 'extension',
    file: 'package.json', find: '      "commandPalette": [\n', replace: '      "commandPalette": [\n        {\n          "command": "aggrega.getStarted.dismiss",\n          "when": "false"\n        },\n',
    says: 'the command that stops the page opening on startup is left out of the command palette',
  },
  {
    name: 'page-opens-whatever-the-preference', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.stays-closed-on-a-reopen-when-off'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '        if (pagesLeftBehind().length === 0 && !opensWithEditor()) {\n            return;\n        }\n        const read = await reread();', replace: '        if (false) {\n            return;\n        }\n        const read = await reread();',
    says: 'the page opens on startup whatever the preference says',
  },
  {
    name: 'get-started-leaves-the-preference-off', scenario: 'welcome-page-empty-folder', checks: ['palette.get-started-brings-the-page-back-ticked'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    await setShown(true);\n    try {', replace: '    try {',
    says: 'the palette\'s way back opens the page and leaves the preference off',
  },
  {
    name: 'dismissal-says-nothing', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.foot-checkbox-untick-says-how-to-bring-it-back'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    void vscode.window.showInformationMessage((0, get_started_steps_1.dismissedConfirmation)(showTitle));', replace: '    void showTitle;',
    says: 'turning the page off on startup raises no notification naming the way back',
  },
  {
    name: 'foot-tick-runs-the-way-back', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.foot-checkbox-toggles-from-the-keyboard'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: '    exports.DISMISS_COMMAND,\n    exports.OPEN_ON_STARTUP_COMMAND,\n];', replace: '    exports.DISMISS_COMMAND,\n    exports.WELCOME_SHOW_COMMAND,\n];',
    says: 'ticking the box at the foot runs the palette\'s way back, which brings the page it is pressed on forward and takes the keyboard focus off the box',
  },
  {
    name: 'foot-deaf-to-the-preference', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.foot-checkbox-follows-the-settings-screen'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '        if (!event.affectsConfiguration(get_started_steps_1.WELCOME_SHOW_SETTING)) {', replace: '        if (true) {',
    says: 'the foot is not drawn again when the preference moves',
  },
  {
    name: 'foot-runs-the-command-for-the-other-state', scenario: 'welcome-page-empty-folder', checks: ['settings.screen-follows-the-foot-checkbox'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: 'panelSettingCommand)(opensWithEditor))', replace: 'panelSettingCommand)(!opensWithEditor))',
    says: 'the checkbox at the foot runs the command for the state it is not in, so unticking it leaves the preference on',
  },
  {
    name: 'house-turns-the-preference-on', scenario: 'welcome-page-empty-folder', checks: ['commands-panel.house-opens-the-page-and-leaves-the-preference'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: 'vscode.commands.registerCommand(get_started_steps_1.WELCOME_OPEN_COMMAND, () => void openPanel())', replace: 'vscode.commands.registerCommand(get_started_steps_1.WELCOME_OPEN_COMMAND, () => bringBack(openPanel))',
    says: 'the house turns the preference back on as it opens the page',
  },
  {
    name: 'house-reveals-nothing', scenario: 'welcome-page-empty-folder', checks: ['commands-panel.house-brings-the-open-page-to-the-front'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '        if (reveal) {\n            open.reveal(vscode.ViewColumn.Active);\n        }', replace: '        if (false) {\n            open.reveal(vscode.ViewColumn.Active);\n        }',
    says: 'an open page asked for again is refreshed and left behind the tab in front',
  },
  {
    name: 'house-command-listed-in-the-palette', scenario: 'welcome-page-empty-folder', checks: ['palette.house-command-is-not-listed'], moves: 'red', target: 'extension',
    file: 'package.json', find: '          "command": "aggrega.getStarted.open",\n          "when": "false"', replace: '          "command": "aggrega.getStarted.open",\n          "when": "true"',
    says: 'the house\'s command is listed in the command palette',
  },
  {
    name: 'folder-chosen-beneath-kept-as-already-open', scenario: 'welcome-page-empty-folder', checks: ['welcome-page.use-a-folder-takes-one-recognised-beneath'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    if (opened.has(choice.directory)) {', replace: '    if (true) {',
    says: 'a folder chosen beneath the one open is treated as one the window already has open, so it is remembered and never added',
  },
  // ---- the welcome page, in a workspace configured beforehand ----
  {
    name: 'registry-met-only-by-two', scenario: 'welcome-page-configured-workspace', checks: ['welcome-page.configured-workspace-arrives-with-every-step-met'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: '            return (facts.registries ?? []).length > 0;', replace: '            return (facts.registries ?? []).length > 1;',
    says: 'the registry step is met only where two registries are named',
  },
  {
    name: 'compiler-step-met-whatever-answers', scenario: 'welcome-page-configured-workspace', checks: ['welcome-page.compiler-step-goes-back-to-do-when-the-compiler-stops'], moves: 'red', target: 'extension',
    file: 'out/src/get-started-steps.js', find: '            return facts.compilerAnswering || facts.compilerRuns;', replace: '            return true;',
    says: 'the compiler step is met whether or not the compiler answers',
  },
  {
    name: 'panel-arranged-with-nothing-folded', scenario: 'welcome-page-configured-workspace', checks: ['welcome-page.arrives-with-only-the-workspace-folded-when-the-compiler-will-not-start'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: '    return get_started_steps_1.STEP_IDS.filter((id) => readings[id].met);', replace: '    return [];',
    says: 'a page is arranged with nothing folded, whatever is met when it is created',
  },
  {
    name: 'way-back-names-nothing-on-the-path', scenario: 'welcome-page-configured-workspace', checks: ['welcome-page.compiler-step-comes-back-with-the-compiler-on-path'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    await writeBinaryPath(settings_1.DEFAULT_SETTINGS.binaryPath);', replace: "    await writeBinaryPath('aggrega-not-on-this-path');",
    says: 'the compiler step\'s way back writes a name nothing on the PATH carries',
  },
  {
    name: 'page-unread-when-the-server-returns-after-a-removal', scenario: 'welcome-page-configured-workspace', checks: ['welcome-page.registry-step-follows-a-removal-with-no-press'], moves: 'red', target: 'extension',
    ...pageUnreadWhenTheServerReturns(),
  },
  {
    name: 'add-registers-another-host', scenario: 'welcome-page-configured-workspace', checks: ['welcome-page.registry-step-comes-back-with-an-added-registry'], moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js', find: '        const first = await (0, registry_configure_1.runRegistryAdd)(deps, host, destination);', replace: "        const first = await (0, registry_configure_1.runRegistryAdd)(deps, 'localhost:9', destination);",
    says: 'the add registers another host than the one given',
  },
  // ---- the welcome page, in a workspace where some steps are met ----
  {
    name: 'arrangement-inverted', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.arrives-folded-on-what-is-met'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: '    return get_started_steps_1.STEP_IDS.filter((id) => readings[id].met);', replace: '    return get_started_steps_1.STEP_IDS.filter((id) => !readings[id].met);',
    says: 'a page is arranged the wrong way round, the steps still to do folded and the met ones open',
  },
  {
    name: 'unmet-standing-outstanding', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.standings-read-met-and-to-do'], moves: 'red', target: 'extension',
    file: 'out/src/welcome-render.js', find: "exports.UNMET_LABEL = l10n.t('To do');", replace: "exports.UNMET_LABEL = l10n.t('Outstanding');",
    says: 'a step still to do stands as "Outstanding"',
  },
  {
    name: 'description-names-a-lapse-outstanding', scenario: 'welcome-page-mixed-workspace', checks: ['settings.get-started-show-label-and-description'], moves: 'red', target: 'extension',
    file: 'package.nls.json', find: 'marking it to do again if it later lapses', replace: 'marking it outstanding again if it later lapses',
    says: 'the setting\'s description names a step that lapses outstanding',
  },
  {
    name: 'folded-step-puts-its-ways-through-away', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.folded-step-keeps-its-ways-through-drawn-and-outlined'], moves: 'red', target: 'extension',
    file: 'media/welcome.css', find: '.step-actions {\n  display: flex;', replace: '.step-prose[hidden] ~ .step-actions { display: none; }\n.step-actions {\n  display: flex;',
    says: 'a folded step puts its ways through away with its explanation',
  },
  {
    name: 'search-finds-no-recognised-folder', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.folded-step-control-works'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '    const candidates = await anchoredDirectories();\n    if (candidates.length === 0) {', replace: '    const candidates = [];\n    if (candidates.length === 0) {',
    says: 'the search for folders Aggrega recognises finds none',
  },
  {
    name: 'open-step-draws-its-value-twice', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.each-step-names-what-it-stands-at'], moves: 'red', target: 'extension',
    file: 'media/welcome.css', find: '.step-prose:not([hidden]) + .step-value-folded {\n  display: none;\n}', replace: '.step-prose:not([hidden]) + .step-value-folded {\n}',
    says: 'an open step draws its value at both places, under the title as well as above its ways through',
  },
  {
    name: 'value-set-as-the-text-around-it', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.value-outranks-the-guidance'], moves: 'red', target: 'extension',
    file: 'media/welcome.css', find: '  font-family: var(--vscode-editor-font-family, monospace);\n  font-size: 1.15rem;\n  font-weight: 600;', replace: '  font-family: var(--vscode-editor-font-family, monospace);\n  font-size: inherit;\n  font-weight: inherit;',
    says: 'the value is set at the size and weight of the text around it',
  },
  {
    name: 'arrangement-decided-again-on-every-refresh', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.step-satisfied-while-open-stays-open'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js',
    find: "        panel?.webview.postMessage({ type: 'steps', html: (0, welcome_render_1.stepsHtml)(read, collapsed) });",
    replace: "        panel?.webview.postMessage({ type: 'steps', html: (0, welcome_render_1.stepsHtml)(read, (0, welcome_render_1.initiallyCollapsedStepIds)(read)) });",
    says: 'the arrangement is decided again from what is met each time the page is drawn again',
  },
  {
    name: 'caret-press-not-recorded', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.caret-pressed-survives-a-refresh'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '                collapsed = (0, get_started_steps_1.readCollapsedSteps)(named.collapsed);', replace: '                (0, get_started_steps_1.readCollapsedSteps)(named.collapsed);',
    says: 'a caret the reader pressed is not recorded, so the page is drawn again in the shape it opened in',
  },
  {
    name: 'reopened-page-keeps-the-old-arrangement', scenario: 'welcome-page-mixed-workspace', checks: ['welcome-page.reopened-page-arranges-afresh'], moves: 'red', target: 'extension',
    file: 'out/src/get-started.js', find: '        collapsed = (0, welcome_render_1.initiallyCollapsedStepIds)(read.steps);', replace: '        collapsed = collapsed.length > 0 ? collapsed : (0, welcome_render_1.initiallyCollapsedStepIds)(read.steps);',
    says: 'a page opened again keeps the arrangement the page before it was left in',
  },

  // ---- the gateway folder: the Commands panel and the panels beside it ----
  { name: 'context-row-renamed-commands-panel', scenario: 'gateway-commands-panel', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'catalog-search-on-the-catalog-title-bar', scenario: 'gateway-commands-panel', checks: ['side-bar.panels-in-order-each-list-title-bar-holding-draft-and-its-refresh'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '          "command": "aggrega.workspaceCatalog.refresh",\n          "when": "view == aggrega.workspaceCatalog",\n          "group": "navigation"\n        }\n      ],',
    replace: '          "command": "aggrega.workspaceCatalog.refresh",\n          "when": "view == aggrega.workspaceCatalog",\n          "group": "navigation"\n        },\n        {\n          "command": "aggrega.catalog.searchPublished",\n          "when": "view == aggrega.workspaceCatalog",\n          "group": "navigation"\n        }\n      ],',
    says: 'the published-catalog search is put on the Catalog panel\'s title bar beside its refresh',
  },
  {
    name: 'cog-off-the-commands-title-bar', scenario: 'gateway-commands-panel', checks: ['commands-panel.title-bar-draws-draft-the-cog-and-the-house-at-rest'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '        {\n          "command": "aggrega.settings.open",\n          "when": "view == aggrega.operations",\n          "group": "navigation"\n        },\n',
    replace: '',
    says: 'the cog is taken off the Commands panel\'s title bar',
  },
  {
    name: 'settings-opened-unnarrowed', scenario: 'gateway-commands-panel', checks: ['commands-panel.cog-opens-the-editors-settings-narrowed-to-this-extension'], moves: 'red', target: 'extension',
    file: 'out/src/settings.js', find: '    return `@ext:${extensionId}`;', replace: "    return '';",
    says: 'the cog opens the editor\'s settings with an empty filter, so they are not narrowed to this extension',
  },
  {
    name: 'other-shape-by-default', scenario: 'gateway-commands-panel', checks: ['commands-panel.default-shape-is-one-flow-with-no-group-titles'], moves: 'red', target: 'extension',
    file: 'package.json', find: '          "default": "buttons",\n          "description": "%configuration.aggrega.operations.layout.description%"', replace: '          "default": "sections",\n          "description": "%configuration.aggrega.operations.layout.description%"',
    says: 'the shape setting is declared with the section shape as its default',
  },
  {
    name: 'show-config-labelled-as-asking', scenario: 'gateway-commands-panel', checks: ['commands-panel.groups-in-order-labels-named-and-explained-on-the-hover'], moves: 'red', target: 'extension',
    file: 'out/src/operation-groups.js',
    find: "                label: l10n.t('Show config'),\n                detail: l10n.t('Every setting the schema declares, with the value in force and where it came from'),",
    replace: "                label: l10n.t('Show config…'),\n                detail: l10n.t('Open the configuration panel'),",
    says: 'Show config\'s label carries a trailing ellipsis and its hover an explanation other than the one declared for it',
  },
  {
    name: 'show-config-runs-the-seeding', scenario: 'gateway-commands-panel', checks: ['commands-panel.offers-no-seeding-entry-the-welcome-page-carries'], moves: 'red', target: 'extension',
    file: 'out/src/operation-groups.js', find: "                command: 'aggrega.config.open',", replace: "                command: 'aggrega.getStarted.createWorkspace',",
    says: 'the Configuration group\'s Show config runs the seeding of a workspace configuration the welcome page offers',
  },
  {
    name: 'import-icon-names-no-glyph', scenario: 'gateway-commands-panel', checks: ['commands-panel.icons-drawn-from-the-font-the-extension-ships'], moves: 'red', target: 'extension',
    file: 'out/src/operation-groups.js', find: "                icon: 'insert',", replace: "                icon: 'arrow-into',",
    says: 'Import names an icon the shipped icon font\'s stylesheet carries no rule for, so its button draws no picture',
  },
  {
    name: 'row-labels-forbidden-to-give-way', scenario: 'gateway-commands-panel', checks: ['commands-panel.flow-wraps-at-every-width-cutting-nothing-short'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: '    [icon-end label-start] minmax(0, max-content)\n', replace: '    [icon-end label-start] max-content\n',
    says: 'the rows\' label column never narrows below the widest label, so in a panel narrower than that the rows reach past its edge',
  },
  {
    name: 'mark-after-each-group-in-the-flow', scenario: 'gateway-commands-panel', checks: ['commands-panel.nothing-drawn-between-groups-at-any-width'], moves: 'red', target: 'extension',
    file: RENDER,
    find: '            pieces.push(operationEntryHtml(op, group.id, body, rovingKey));\n        }\n    }',
    replace: '            pieces.push(operationEntryHtml(op, group.id, body, rovingKey));\n        }\n        pieces.push(\'<span class="group-mark" aria-hidden="true">·</span>\');\n    }',
    says: 'the flow draws a mark after each group\'s last button',
  },
  {
    name: 'commands-view-declared-with-no-size', scenario: 'gateway-commands-panel', checks: ['commands-panel.height-at-the-default-width'], moves: 'red', target: 'extension',
    file: 'package.json', find: '          "type": "webview",\n          "initialSize": 50\n', replace: '          "type": "webview"\n',
    says: 'the Commands view is declared with no initial size, so it opens with the share of the side bar each panel beside it gets',
  },
  {
    name: 'every-operation-a-tab-stop', scenario: 'gateway-commands-panel', checks: ['commands-panel.tab-reaches-each-row-control-then-the-operations-once'], moves: 'red', target: 'extension',
    file: RENDER, find: "    const tabindex = focused ? '0' : '-1';", replace: "    const tabindex = '0';",
    says: 'every operation\'s button is a tab stop of its own',
  },
  {
    name: 'pull-without-its-release', scenario: 'gateway-commands-panel', checks: ['commands-panel.every-entry-runs-or-asks-and-none-fails-on-its-arguments'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "(0, operation_groups_1.releaseScopedArgs)(verb, release), l10n.t('resolved the dependencies", replace: "[verb], l10n.t('resolved the dependencies",
    says: 'Pull runs the command line with the Release left out of its arguments',
  },
  {
    name: 'escape-runs-a-cache-listing', scenario: 'gateway-commands-panel', checks: ['commands-panel.asking-entries-ask-for-their-subject-and-backing-out-runs-nothing'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: "    if (event.key === 'Escape') { closeMenu(); return true; }",
    replace: "    if (event.key === 'Escape') { closeMenu(); vscode.postMessage({ type: 'run', command: 'aggrega.op.cache', option: 'status' }); return true; }",
    says: 'Escape on an open menu closes it and runs the cache listing as well',
  },
  {
    name: 'inspect-menu-runs-the-compiler', scenario: 'gateway-commands-panel', checks: ['commands-panel.reading-entries-start-no-compiler-process'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '    inspect: (deps, remember) => subjectChoices(deps, operation_groups_1.inspectableSubjects, remember),',
    replace: "    inspect: (deps, remember) => { require('child_process').spawn(vscode.workspace.getConfiguration('aggrega.server').get('binaryPath'), ['validate', '--offline'], { cwd: vscode.workspace.workspaceFolders[0].uri.fsPath, stdio: 'ignore' }); return subjectChoices(deps, operation_groups_1.inspectableSubjects, remember); },",
    says: 'the Inspect menu, as it reads its choices, also runs the compiler as a command over the workspace\'s catalog',
  },
  {
    name: 'sections-drawn-without-their-first-operation', scenario: 'gateway-commands-panel', checks: ['commands-panel.sections-shape-keeps-the-groups-and-restarts-nothing'], moves: 'red', target: 'extension',
    file: RENDER, find: '    const controls = group.operations\n        .map(', replace: '    const controls = group.operations.slice(1)\n        .map(',
    says: 'each section is drawn without its group\'s first operation',
  },
  {
    name: 'sections-value-undescribed', scenario: 'gateway-commands-panel', checks: ['settings.layout-values-carry-their-descriptions'], moves: 'red', target: 'extension',
    file: 'package.json', find: '            "%configuration.aggrega.operations.layout.enumDescriptions.1%"', replace: '            ""',
    says: 'the section shape\'s value is declared with an empty description',
  },
  {
    name: 'no-rule-above-publish', scenario: 'gateway-commands-panel', checks: ['commands-panel.sections-carry-group-titles-and-a-rule-above-publish'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: '.groups-sections .group-separated {\n  border-top: 1px solid', replace: '.groups-sections .group-separated {\n  border-top: 0px solid',
    says: 'the rule above the publish section is drawn no width',
  },
  {
    name: 'caret-name-undrawn-in-sections', scenario: 'gateway-commands-panel', checks: ['commands-panel.caret-row-reads-build-options-in-the-section-shape'], moves: 'red', target: 'extension',
    file: RENDER, find: "    const named = layout === 'sections'\n", replace: '    const named = false\n',
    says: 'the control beside Build draws no name in the section shape, its chevron alone on its row',
  },
  {
    name: 'chevron-left-as-drawn', scenario: 'gateway-commands-panel', checks: ['commands-panel.section-chevrons-turn-as-they-open'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: "        chevron.classList.toggle('codicon-chevron-down', open);\n        chevron.classList.toggle('codicon-chevron-right', !open);\n", replace: '',
    says: 'a section\'s chevron is left as it was drawn when the section opens or closes',
  },
  {
    name: 'arrows-walk-into-closed-sections', scenario: 'gateway-commands-panel', checks: ['commands-panel.keyboard-in-sections-opens-and-closes-with-the-arrows'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: "    ).filter((control) => !control.closest('[hidden]'));", replace: '    );',
    says: 'the arrow keys count the controls inside a closed section among the ones they move between',
  },
  {
    name: 'tab-stop-left-in-a-closed-section', scenario: 'gateway-commands-panel', checks: ['commands-panel.closing-a-section-hands-its-tab-stop-to-its-heading'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT,
    find: '    if (stranded && focusInside) {\n      moveRoving(container, head);\n    } else if (stranded) {\n      placeStop(container, head);\n    }\n',
    replace: '',
    says: 'a section closing on the tab stop leaves the stop on the control inside it',
  },
  {
    name: 'rows-put-away-with-a-section', scenario: 'gateway-commands-panel', checks: ['commands-panel.context-rows-stay-with-every-section-closed'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: '      body.hidden = !open;\n    }', replace: "      body.hidden = !open;\n      const rows = document.querySelector('.selectors');\n      if (rows) { rows.style.display = open ? '' : 'none'; }\n    }",
    says: 'the three rows are put away whenever a section closes',
  },
  {
    name: 'high-contrast-button-unbordered', scenario: 'gateway-commands-panel', checks: ['commands-panel.follows-the-theme-and-borders-every-control-in-high-contrast'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: 'body.vscode-high-contrast .op,\n', replace: '',
    says: 'an operation\'s button is given no border of its own in the dark high-contrast theme',
  },
  {
    name: 'shape-a-workspace-may-set', scenario: 'gateway-commands-panel', checks: ['settings.preference-is-the-users-and-a-workspace-value-is-ignored'], moves: 'red', target: 'extension',
    file: 'package.json', find: '          "description": "%configuration.aggrega.operations.layout.description%",\n          "scope": "machine"',
    replace: '          "description": "%configuration.aggrega.operations.layout.description%",\n          "scope": "window"',
    says: 'the shape setting is declared with a scope a workspace may set',
  },
  {
    name: 'binary-path-says-machine-wide', scenario: 'gateway-commands-panel', checks: ['settings.binary-path-description-names-the-two-files'], moves: 'red', target: 'extension',
    file: 'package.nls.json', find: '`~/.config/aggrega/config.yaml`, the global file on your machine,', replace: '`~/.config/aggrega/config.yaml`, the machine-wide file,',
    says: 'the binary path\'s description calls the file on the machine the machine-wide file',
  },
  {
    name: 'binary-path-description-declared-plain', scenario: 'gateway-commands-panel', checks: ['settings.binary-path-description-draws-its-code-as-code'], moves: 'red', target: 'extension',
    file: 'package.json', find: '          "markdownDescription": "%configuration.aggrega.server.binaryPath.markdownDescription%"', replace: '          "description": "%configuration.aggrega.server.binaryPath.markdownDescription%"',
    says: 'the binary path\'s description is declared as a plain description, which the settings screen draws with its backticks and no code',
  },
  {
    name: 'restart-grace-names-the-setting-by-its-id', scenario: 'gateway-commands-panel', checks: ['settings.restart-grace-names-the-binary-path-as-the-settings-screen-does'], moves: 'red', target: 'extension',
    file: 'package.nls.json', find: 'after a change to `#aggrega.server.binaryPath#`. The status bar', replace: 'after a binaryPath change. The status bar',
    says: 'the restart grace\'s description names the binary path by its id rather than by the editor\'s link to it',
  },
  {
    name: 'validate-answers-in-other-words', scenario: 'gateway-commands-panel', checks: ['commands-panel.server-only-operations-stay-enabled-with-the-server-stopped'], moves: 'red', target: 'extension',
    file: EXTENSION,
    find: '        (0, notifications_1.warnNotRunning)(lastStartFailure(), (0, daemon_status_1.daemonStanding)(client?.getState() ?? null), showOutputChannel);',
    replace: "        void vscode.window.showWarningMessage('Aggrega: nothing to validate against.');",
    says: 'Validate answers in other words, and with nothing to press, when the language server is not running',
  },
  {
    name: 'not-running-warning-without-its-buttons', scenario: 'gateway-commands-panel', checks: ['commands-panel.server-only-operations-stay-enabled-with-the-server-stopped'], moves: 'red', target: 'extension',
    file: NOTIFICATIONS,
    find: '    void vscode.window.showWarningMessage(warning.message, ...warning.actions).then((choice) => {',
    replace: '    void vscode.window.showWarningMessage(warning.message).then((choice) => {',
    says: 'the warning an operation answers with while the language server is not running carries no button',
  },
  {
    name: 'not-running-warning-start-runs-nothing', scenario: 'gateway-commands-panel', checks: ['commands-panel.server-only-operations-stay-enabled-with-the-server-stopped'], moves: 'red', target: 'extension',
    file: NOTIFICATIONS, find: '            void vscode.commands.executeCommand(daemon_status_1.RESTART_COMMAND);', replace: '            void 0;',
    says: 'the warning\'s Start button, pressed, starts nothing',
  },
  {
    name: 'unrunnable-file-read-as-any-failure', scenario: 'gateway-commands-panel', checks: ['commands-panel.server-only-operations-stay-enabled-with-the-server-stopped'], moves: 'red', target: 'extension',
    file: 'out/src/start-failure.js', find: "        case 'EACCES':\n            return 'notExecutable';", replace: "        case 'EACCES-unread':\n            return 'notExecutable';",
    says: 'a file at the binary path that cannot be run is reported as any other failure to start, in the runtime\'s own terms',
  },

  // ---- a documentation example naming no default Release ----
  {
    name: 'unavailable-operation-left-out', scenario: 'mysql-commands-panel-no-release', checks: ['commands-panel.release-operations-greyed-in-place-with-their-reason'], moves: 'red', target: 'extension',
    file: RENDER, find: '            pieces.push(operationEntryHtml(op, group.id, body, rovingKey));',
    replace: '            if ((body.unavailable[op.id] ?? null) === null) { pieces.push(operationEntryHtml(op, group.id, body, rovingKey)); }',
    says: 'an operation that cannot run is left out of the flow rather than greyed in it',
  },
  {
    name: 'arrows-count-greyed-controls', scenario: 'mysql-commands-panel-no-release', checks: ['commands-panel.arrows-skip-greyed-controls'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: "      container.querySelectorAll('[data-focus-key]:not([disabled])'),", replace: "      container.querySelectorAll('[data-focus-key]'),",
    says: 'the arrow keys count a greyed control among the ones they move between',
  },
  {
    name: 'release-choice-restarts-the-server', scenario: 'mysql-commands-panel-no-release', checks: ['commands-panel.choosing-a-release-enables-them-without-a-restart'], moves: 'red', target: 'extension',
    file: 'out/src/release-selection.js', find: '        lockfile = entry.lockfile;\n        announce();\n    };',
    replace: "        lockfile = entry.lockfile;\n        announce();\n        void require('vscode').commands.executeCommand('aggrega.server.restart');\n    };",
    says: 'choosing a Release restarts the language server',
  },
  {
    name: 'focus-never-handed-back', scenario: 'mysql-commands-panel-no-release', checks: ['commands-panel.focus-comes-back-to-its-button-after-choosing-a-release'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: "                void this.view.webview.postMessage({ type: 'focus-back' });", replace: '                void 0;',
    says: 'the panel is never told that a chooser it held the keyboard under has closed',
  },
  {
    name: 'focus-handed-back-wherever-the-reader-was', scenario: 'mysql-commands-panel-no-release', checks: ['commands-panel.release-chosen-from-elsewhere-leaves-the-focus-where-it-was'], moves: 'red', target: 'extension',
    file: OPERATIONS, find: '        const held = this.view !== null && this.holdsFocus;', replace: '        const held = this.view !== null;',
    says: 'the panel is told to take the focus back after the chooser closes wherever the reader was when it opened',
  },

  // ---- the gateway folder: the menus a Commands panel button opens ----
  {
    name: 'menus-at-the-left-margin', scenario: 'gateway-docked-menus', checks: ['commands-panel.menu-hangs-from-its-buttons-left-edge-where-there-is-room'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: '    const from = (holdsDials(menu) !== rtl) ? at.right - width : at.left;', replace: '    const from = 0;',
    says: 'every menu is placed at the panel\'s left margin whatever its button',
  },
  {
    name: 'menu-left-past-the-edge', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: MENU_CLAMP, replace: '    const left = from;',
    says: 'a menu is left where its button\'s left edge puts it, past the panel\'s right edge where it is wider than the room',
  },
  {
    name: 'menu-kept-inside-the-window-width', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: MENU_CLAMP, replace: MENU_CLAMP.replace('document.documentElement.clientWidth', 'window.innerWidth'),
    says: 'a menu is kept inside the panel\'s window, whose width counts the scroll bar in, so its end can run under the bar',
  },
  {
    name: 'menu-capped-at-the-window-width', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: '  max-width: calc(100% - 0.4rem);', replace: '  max-width: calc(100vw - 0.4rem);',
    says: 'a menu\'s widest is a share of the window\'s width, which counts the scroll bar in, so a wide menu runs under the bar',
  },
  {
    name: 'menu-opens-on-the-side-with-less-room', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: MENU_SIDE, replace: '    const upward = !(above > below);',
    says: 'a menu opens on the side of its button where the view has less room',
  },
  {
    name: 'menu-beneath-its-button-capped-at-60-percent', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: MENU_SIDE_TO_CAP, replace: "    const upward = false;\n    menu.style.maxHeight = '60vh';",
    says: 'every menu opens beneath its button whatever the room above it, as tall as 60 percent of the view, so its bottom edge can run past the view',
  },
  {
    name: 'menu-capped-at-half-the-room', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: MENU_CAP, replace: "    menu.style.maxHeight = Math.max(0, (upward ? above : below) / 2 - frame) + 'px';",
    says: 'a menu is no taller than half the room beside its button, so fewer of its choices stand whole beneath its name',
  },
  {
    name: 'menu-head-undrawn', scenario: 'gateway-docked-menus', checks: ['commands-panel.menus-open-against-their-button-docked-a-few-hundred-pixels-wide'], moves: 'red', target: 'extension',
    file: RENDER, find: MENU_HEAD, replace: "    const title = '';",
    says: 'a menu of choices draws no name at its head',
  },
  {
    name: 'closing-menu-leaves-its-button-held', scenario: 'gateway-docked-menus', checks: ['commands-panel.held-button-marked-alone-and-cleared-by-every-close'], moves: 'red', target: 'extension',
    file: PANEL_SCRIPT, find: "    if (control) {\n      control.setAttribute('aria-expanded', 'false');\n      if (!keepFocusWhereItIs) { control.focus(); }\n    }", replace: '    if (control) {\n      if (!keepFocusWhereItIs) { control.focus(); }\n    }',
    says: 'a menu closing leaves its button drawn held',
  },
  {
    name: 'outside-press-leaves-the-menu-open', scenario: 'gateway-docked-menus', checks: ['commands-panel.held-button-marked-alone-and-cleared-by-every-close'], moves: 'red', target: 'extension',
    ...OUTSIDE_PRESS_IGNORED,
  },
  {
    name: 'held-border-wider', scenario: 'gateway-docked-menus', checks: ['commands-panel.opening-a-menu-moves-nothing'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: '.op[aria-expanded="true"],\n.op-caret[aria-expanded="true"] {\n  border-color: var(--vscode-focusBorder);',
    replace: '.op[aria-expanded="true"],\n.op-caret[aria-expanded="true"] {\n  border: 3px solid var(--vscode-focusBorder);',
    says: 'the held button\'s border is drawn wider than the one every button keeps',
  },
  {
    name: 'section-held-row-on-no-ground', scenario: 'gateway-docked-menus', checks: ['commands-panel.held-row-marked-in-the-section-shape'], moves: 'red', target: 'extension',
    file: 'media/operations.css', find: '.groups-sections .op-caret[aria-expanded="true"] {\n  background: var(--vscode-list-hoverBackground);', replace: '.groups-sections .op-caret[aria-expanded="true"] {\n  background: none;',
    says: 'the held row is drawn on no ground of its own in the section shape',
  },

  // ---- the gateway folder: the configuration table as narrow as a docked panel ----
  {
    name: 'setting-column-scrolls-away', scenario: 'gateway-docked-configuration', checks: ['config-panel.setting-column-stays-at-the-left-edge-scrolling-fully-right'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '  position: sticky;\n  inset-inline-start: 0;', replace: '  position: relative;\n  inset-inline-start: 0;',
    says: 'the Setting column scrolls away with the rest of its row',
  },
  {
    name: 'setting-column-paints-no-ground', scenario: 'gateway-docked-configuration', checks: ['config-panel.setting-column-is-solid-over-the-row-passing-under-it'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '  min-width: var(--config-key-measure);\n  background: var(--vscode-editor-background);\n}', replace: '  min-width: var(--config-key-measure);\n}',
    says: 'the Setting column\'s cells paint no ground of their own',
  },
  {
    name: 'corner-beneath-the-headings', scenario: 'gateway-docked-configuration', checks: ['config-panel.header-and-corner-hold-scrolling-right-and-down'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '.config-table thead th:first-child {\n  z-index: 3;', replace: '.config-table thead th:first-child {\n  z-index: 1;',
    says: 'the corner is drawn beneath the headings beside it',
  },
  {
    name: 'setting-path-breaks-anywhere', scenario: 'gateway-docked-configuration', checks: ['config-panel.setting-column-reads-at-its-measure'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '.config-path {\n  overflow-wrap: normal;\n  word-break: keep-all;', replace: '.config-path {\n  overflow-wrap: normal;\n  word-break: break-all;',
    says: 'a setting path may break between any two characters, so it wraps at whatever character reaches the column\'s edge',
  },
  {
    name: 'setting-path-marked-nowhere-to-break', scenario: 'gateway-docked-configuration', checks: ['config-panel.setting-column-reads-at-its-measure'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: "const PATH_BREAKS = '_.';", replace: "const PATH_BREAKS = '';",
    says: 'a setting path is marked nowhere to break, so the Setting column widens to the longest path rather than holding its measure',
  },
  {
    name: 'caption-as-wide-as-the-table', scenario: 'gateway-docked-configuration', checks: ['config-panel.setting-column-reads-at-its-measure'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '  max-width: min(100%, calc(100vw - 4rem));\n', replace: '',
    says: 'the table\'s caption wraps at the table\'s width, running past the edge of a docked panel',
  },
  {
    name: 'description-at-a-fixed-measure', scenario: 'gateway-docked-configuration', checks: ['config-panel.description-fully-visible-beside-the-setting-column'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '  width: min(24rem, calc(100vw - var(--config-key-measure) - 2rem));', replace: '  width: 24rem;',
    says: 'a setting\'s description is held to a fixed measure wider than a docked panel',
  },
  {
    name: 'table-squeezed-to-its-width', scenario: 'gateway-docked-configuration', checks: ['config-panel.table-scrolls-sideways-docked-and-fits-an-editor-pane'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '.config-table {\n  width: 100%;\n  border-collapse: collapse;', replace: '.config-table {\n  width: 100%;\n  table-layout: fixed;\n  border-collapse: collapse;',
    says: 'the table is laid out to the width it is given, squeezing its columns',
  },

  // ---- the gateway folder: the operations of the Registries, Catalog and Plugins panels ----
  { name: 'context-row-renamed-list-panel-operations', scenario: 'gateway-list-panel-operations', checks: ['commands-panel.context-rows-name-the-opened-folder'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'add-asks-no-file', scenario: 'gateway-list-panel-operations', checks: ['registries-panel.add-registry-asks-the-host-then-the-file-and-registers-once-both-are-answered'], moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js', find: '        const destination = await askWriteDestination(registry_configure_1.REGISTRATION_DESTINATION_PROMPT);', replace: "        const destination = 'global';",
    says: 'Add registry asks no file once given the host, and writes to the global one',
  },
  {
    name: 'registry-index-update-off-the-row', scenario: 'gateway-list-panel-operations', checks: ['registries-panel.registry-row-offers-only-its-own-operations-and-updates-its-index-from-the-row'], moves: 'red', target: 'extension',
    file: 'package.json', find: '"when": "viewItem == aggrega.registry",\n          "group": "inline"', replace: '"when": "viewItem == aggrega.registry",\n          "group": "registry@0"',
    says: 'the index update for one registry is bound to no row\'s inline slot, so a registry\'s row draws nothing at its end',
  },
  {
    name: 'registry-row-offers-another-operation', scenario: 'gateway-list-panel-operations', checks: ['registries-panel.registry-row-offers-only-its-own-operations-and-updates-its-index-from-the-row'], moves: 'red', target: 'extension',
    file: 'package.json',
    find: '"command": "aggrega.registries.remove",\n          "when": "viewItem == aggrega.registry",\n          "group": "registry@3"\n        },',
    replace: '"command": "aggrega.registries.remove",\n          "when": "viewItem == aggrega.registry",\n          "group": "registry@3"\n        },\n        {\n          "command": "aggrega.registries.refresh",\n          "when": "viewItem == aggrega.registry",\n          "group": "registry@4"\n        },',
    says: 'a registry\'s row offers an operation beside its own, the re-reading of the whole list',
  },
  {
    name: 'credential-removal-asks-a-file', scenario: 'gateway-list-panel-operations', checks: ['registries-panel.credential-removal-asks-no-file-and-consents-naming-the-shared-store'], moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js',
    find: "    vscode.commands.registerCommand('aggrega.registries.logout', (node) => runOnRow(node, async (host) => {\n        const remove = l10n.t('Remove');",
    replace: "    vscode.commands.registerCommand('aggrega.registries.logout', (node) => runOnRow(node, async (host) => {\n        if (!(await askWriteDestination(registry_configure_1.REMOVAL_DESTINATION_PROMPT))) {\n            return;\n        }\n        const remove = l10n.t('Remove');",
    says: 'the credential removal asks first which configuration file to remove it from',
  },
  {
    name: 'publication-goes-ahead-whatever-the-answer', scenario: 'gateway-list-panel-operations', checks: ['catalog-view.publication-confirms-naming-the-entity-and-a-decline-publishes-nothing'], moves: 'red', target: 'extension',
    file: CATALOG_VIEW, find: '        if (consented !== publish) {\n            return;\n        }', replace: '',
    says: 'a row\'s publication goes ahead whatever the answer to its consent',
  },
  {
    name: 'row-inspects-another-entity', scenario: 'gateway-list-panel-operations', checks: ['catalog-view.declared-entity-row-inspects-from-the-row'], moves: 'red', target: 'extension',
    file: CATALOG_VIEW, find: '(node) => onName(node, (name) => (0, inspection_1.inspectEntity)(deps, name))', replace: "(node) => onName(node, () => (0, inspection_1.inspectEntity)(deps, 'scratch/unused'))",
    says: 'a row\'s inspection asks for the folder\'s scratch Component whichever row was pressed',
  },
  {
    name: 'kind-heading-offers-an-inspection', scenario: 'gateway-list-panel-operations', checks: ['catalog-view.no-entity-operation-on-the-head-or-a-kind-heading'], moves: 'red', target: 'extension',
    file: CATALOG_VIEW, find: '            item.iconPath = new vscode.ThemeIcon(KIND_GROUP_ICON);\n            return item;',
    replace: "            item.iconPath = new vscode.ThemeIcon(KIND_GROUP_ICON);\n            item.contextValue = 'aggrega.catalogEntity:inspect';\n            return item;",
    says: 'a kind heading carries the value an entity row offering an inspection carries',
  },
  {
    name: 'name-dismissed-still-searches', scenario: 'gateway-list-panel-operations', checks: ['plugins-panel.add-plugin-asks-type-then-its-one-answer-then-the-name-and-backing-out-attaches-nothing'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-view.js', find: '    if (!query) {\n        return null;\n    }\n    return { type, query, capability, role };', replace: "    return { type, query: query ?? '', capability, role };",
    says: 'an Escape at the name a plugin is searched for is read as an empty name, so the search runs',
  },
  {
    name: 'governance-roles-one-short', scenario: 'gateway-list-panel-operations', checks: ['plugins-panel.governance-roles-are-the-ones-the-compiler-declares'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-run.js', find: "exports.GOVERNANCE_ROLES = [\n    'annotation-transform',\n", replace: 'exports.GOVERNANCE_ROLES = [\n',
    says: 'the governance roles offered leave out annotation-transform',
  },
  {
    name: 'generation-goes-ahead-whatever-the-answer', scenario: 'gateway-list-panel-operations', checks: ['plugins-panel.generation-asks-scope-overlay-and-directory-and-writes-only-once-confirmed'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-view.js', find: '        if (consented !== write) {\n            return;\n        }', replace: '',
    says: 'generating Plugin entities goes ahead whatever the answer to its consent',
  },
  {
    name: 'generation-leaves-the-plugins-unread', scenario: 'gateway-list-panel-operations', checks: ['plugins-panel.generation-reads-the-plugins-again'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-view.js', find: '        // assumed unchanged.\n        plugins.refresh();', replace: '        // assumed unchanged.',
    says: 'a generation leaves the Plugins panel\'s listing unread',
  },
  {
    name: 'removal-consent-says-every-project', scenario: 'gateway-list-panel-operations', checks: ['registries-panel.removal-asks-which-file-before-consent-and-names-what-each-reaches'], moves: 'red', target: 'extension',
    file: REGISTRY_CONFIGURE, find: "    const removed = destination === 'global'", replace: '    const removed = true',
    says: 'the registry removal\'s consent says every project resolving through the entry is affected, whichever file was chosen',
  },
  {
    name: 'registry-head-rows-carry-a-registry-value', scenario: 'gateway-list-panel-operations', checks: ['registries-panel.no-row-operation-on-the-head-or-the-empty-answer'], moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js', find: "            return (0, panel_action_item_1.panelActionItem)(node.row);\n        }\n        if (node.kind === 'message') {",
    replace: "            return Object.assign((0, panel_action_item_1.panelActionItem)(node.row), { contextValue: registries_run_1.REGISTRY_ROW_CONTEXT });\n        }\n        if (node.kind === 'message') {",
    says: 'the rows at the head of the Registries panel carry the value a registry\'s row carries',
  },
  {
    name: 'registry-message-rows-carry-a-registry-value', scenario: 'gateway-list-panel-operations',
    checks: ['registries-panel.no-row-operation-on-the-head-or-the-empty-answer', 'list-panels.no-row-operation-on-the-rows-a-stopped-server-draws', 'list-panels.no-row-operation-on-the-rows-saying-no-workspace'],
    moves: 'red', target: 'extension',
    file: 'out/src/registries-view.js', find: MESSAGE_ROW_MAPPED,
    replace: "        if (node.kind === 'message') {\n            const item = (0, panel_action_item_1.panelMessageItem)(node);\n            item.contextValue = registries_run_1.REGISTRY_ROW_CONTEXT;\n            return item;",
    says: 'a row saying why the Registries panel lists no registry carries the value a registry\'s row carries',
  },

  // ---- a documentation example: an Aggregate its catalog cannot resolve, inspected from its row ----
  {
    name: 'declaring-document-branch-removed-by-name', scenario: 'mysql-inspection-by-name', checks: ['inspect.declared-entity-the-catalog-cannot-resolve-says-why-and-what-to-change'],
    moves: 'red', target: 'extension', ...declaringDocumentBranchRemoved(),
  },
  {
    name: 'refusal-given-a-note-of-its-own', scenario: 'mysql-inspection-by-name', checks: ['inspect.declared-entity-the-catalog-cannot-resolve-says-why-and-what-to-change', 'inspect.no-note-where-the-workspace-lists-no-catalog-directory'], moves: 'red', target: 'extension',
    file: 'out/src/inspection-request.js',
    find: "        const line = l10n.t('{0} cannot be inspected because of the document that declares it: {1}', name, err.message);",
    replace: "        const line = `${l10n.t('{0} cannot be inspected because of the document that declares it: {1}', name, err.message)}; note: its catalog directories are listed elsewhere`;",
    says: 'a refusal naming the declaring document is shown with a note of the extension\'s own after the compiler\'s sentence',
  },

  // ---- a folder holding two plugin entries: the removal, and the command palette ----
  { name: 'context-row-renamed-configured-plugins', scenario: 'configured-plugins-removal', checks: ['commands-panel.context-rows-name-the-folder-holding-no-release'], moves: 'red', target: 'extension', ...CONTEXT_ROW_LABEL },
  {
    name: 'embedded-guest-offers-removal', scenario: 'configured-plugins-removal', checks: ['plugins-panel.removal-offered-only-on-a-configured-entry-the-compiler-describes'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-run.js', find: "    return node.group === 'configured' && node.row.type !== '' && node.row.reference !== ''", replace: "    return node.row.type !== '' && node.row.reference !== ''",
    says: 'a guest built into the compiler carries the value a configured entry carries, so it offers the removal',
  },
  {
    name: 'undescribed-entry-drawn-as-a-plugin', scenario: 'configured-plugins-removal', checks: ['plugins-panel.configured-rows-read-as-the-compilers-listing'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-run.js', find: '        icon: entry.error || noteworthy ? WARNING_ICON : ENTRY_ICON,', replace: '        icon: ENTRY_ICON,',
    says: 'an entry nothing could describe is drawn with the icon of one it could',
  },
  {
    name: 'socket-removal-said-to-write-the-global-file', scenario: 'configured-plugins-removal', checks: ['plugins-panel.removal-consents-naming-the-project-file-and-removes-only-once-given'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-run.js', find: '    return type === exports.PLUGIN_TYPE_CLI', replace: '    return type !== exports.PLUGIN_TYPE_CLI',
    says: 'the removal of a plugin of any type but cli is said to write the global configuration',
  },
  {
    name: 'plugin-removal-in-the-palette', scenario: 'configured-plugins-removal', checks: ['palette.offers-the-panel-operations-and-none-of-the-row-operations'], moves: 'red', target: 'extension',
    file: 'package.json', find: '"command": "aggrega.plugins.remove",\n          "when": "false"', replace: '"command": "aggrega.plugins.remove",\n          "when": "true"',
    says: 'the plugin removal is offered in the command palette',
  },
  {
    name: 'failed-listing-row-offers-removal', scenario: 'configured-plugins-removal', checks: ['plugins-panel.no-removal-on-the-row-a-failed-listing-draws'], moves: 'red', target: 'extension',
    file: 'out/src/plugins-view.js', find: MESSAGE_ROW_MAPPED,
    replace: "        if (node.kind === 'message') {\n            const item = (0, panel_action_item_1.panelMessageItem)(node);\n            item.contextValue = plugins_run_1.PLUGIN_CONFIG_ENTRY_ROW_CONTEXT;\n            return item;",
    says: 'the row a failed plugin listing draws carries the value a configured entry carries',
  },

  // ---- the gateway folder: the configuration panel as a reader meets it ----
  {
    name: 'configuration-panel-under-another-title', scenario: 'gateway-configuration-report', checks: ['config-panel.opens-as-a-table-in-its-own-tab'], moves: 'red', target: 'extension',
    file: CONFIG_VIEW, find: "vscode.window.createWebviewPanel('aggrega.config', l10n.t('Aggrega configuration'),", replace: "vscode.window.createWebviewPanel('aggrega.config', l10n.t('Aggrega settings'),",
    says: 'the configuration panel is created under the title "Aggrega settings"',
  },
  {
    name: 'schema-walk-stops-short', scenario: 'gateway-configuration-report', checks: ['config-panel.every-setting-the-schema-declares-is-a-row-or-named-on-its-lists'], moves: 'red', target: 'extension',
    file: CONFIG_SCHEMA, find: '    for (const [name, declared] of Object.entries(node.properties ?? {})) {', replace: '    for (const [name, declared] of Object.entries(node.properties ?? {}).slice(0, -1)) {',
    says: 'the walk of the configuration schema leaves out the last declaration at every level',
  },
  {
    name: 'coverage-sentence-drawn-with-nothing-to-name', scenario: 'gateway-configuration-report', checks: ['config-panel.coverage-sentence-names-what-the-report-leaves-unattributed'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: '    if (unattributed.length === 0) {\n        return null;\n    }\n', replace: '',
    says: 'the coverage sentence is drawn whether or not the report leaves a setting unattributed, naming nothing where it leaves none',
  },
  {
    name: 'entry-fields-in-a-group-left-out', scenario: 'gateway-configuration-report', checks: ['config-panel.each-group-opens-with-a-heading-row-and-entry-fields-are-named'], moves: 'red', target: 'extension',
    file: CONFIG_SCHEMA, find: '    return [...walked.controls, ...walked.sections.flatMap(flatten)];', replace: '    return [...walked.controls];',
    says: 'the fields an entry of a list declares inside a group of its own are left out of the fields its row names',
  },
  {
    name: 'group-heading-rows-left-out', scenario: 'gateway-configuration-report', checks: ['config-panel.each-group-opens-with-a-heading-row-and-entry-fields-are-named'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER,
    find: '`<tbody>`\n            + `<tr class="config-group-row">`\n            + `<th scope="rowgroup" class="config-cell-path">${pathHtml(section.path)}</th>`\n            + `<td class="config-group-name" colspan="${TABLE_COLUMNS.length}">${(0, html_1.escapeHtml)(section.label)}</td>`\n            + `</tr>${',
    replace: '`<tbody>${',
    says: 'no heading row is drawn over a group, so its settings run on from the group before',
  },
  {
    name: 'first-heading-reads-config-keyword', scenario: 'gateway-configuration-report', checks: ['config-panel.columns-read-in-order-under-visible-headings'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: "const TABLE_COLUMNS = [l10n.t('Setting'),", replace: "const TABLE_COLUMNS = [l10n.t('config keyword'),",
    says: 'the table\'s first heading reads "config keyword"',
  },
  {
    name: 'last-heading-drawn-silent', scenario: 'gateway-configuration-report', checks: ['config-panel.columns-read-in-order-under-visible-headings'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: "const LAST_COLUMN = l10n.t('Description');", replace: "const LAST_COLUMN = '';",
    says: 'the heading over the column of circles draws no words',
  },
  {
    name: 'built-in-default-read-as-set', scenario: 'gateway-configuration-report', checks: ['config-panel.one-value-column-marked-where-not-the-declared-default'], moves: 'red', target: 'extension',
    file: CONFIG_MODEL, find: "    if (kind === 'file' || kind === 'environment') {\n        return kind;", replace: "    if (true) {\n        return 'file';",
    says: 'every value the report gives is marked as though a file set it, the built-in defaults among them',
  },
  {
    name: 'none-drawn-as-nothing', scenario: 'gateway-configuration-report', checks: ['config-panel.none-where-no-value-is-in-force'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: "const NONE = l10n.t('none');", replace: "const NONE = '';",
    says: 'a setting with no value in force draws nothing in its value cell',
  },
  {
    name: 'value-breaks-anywhere', scenario: 'gateway-configuration-report', checks: ['config-panel.no-value-breaks-inside-a-word'], moves: 'red', target: 'extension',
    file: 'media/config.css', find: '.config-cell-takes {\n  overflow-wrap: normal;\n  word-break: keep-all;', replace: '.config-cell-takes {\n  overflow-wrap: normal;\n  word-break: break-all;',
    says: 'a value, a source or a field name may break between any two characters, so it wraps in the middle of a word',
  },
  {
    name: 'circle-hover-names-its-control', scenario: 'gateway-configuration-report', checks: ['config-panel.each-description-is-the-schemas-own-sentence'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: '<summary aria-label="${named}" title="${described}">', replace: '<summary aria-label="${named}" title="${named}">',
    says: 'each circle\'s hover reads the words naming its control instead of the setting\'s description',
  },
  {
    name: 'shape-switch-after-the-settings', scenario: 'gateway-configuration-report', checks: ['config-panel.shape-switch-sits-below-the-summary-and-draws-each-setting-in-full'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: '        presentationSwitchHtml(presentation),\n        ...settings,', replace: '        ...settings,\n        presentationSwitchHtml(presentation),',
    says: 'the shape switch is drawn after the settings rather than below the summary box',
  },
  {
    name: 'reach-note-labelled-machine-wide', scenario: 'gateway-configuration-report', checks: ['config-panel.reach-note-on-the-machine-wide-settings-alone'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: "l10n.t('{0}: {1}', GLOBAL, row.scope.evidence)", replace: "l10n.t('{0}: {1}', 'Machine-wide', row.scope.evidence)",
    says: 'the reach note opens with the label "Machine-wide:"',
  },
  {
    name: 'descriptions-drawn-with-their-backticks', scenario: 'gateway-configuration-report', checks: ['config-panel.descriptions-draw-their-code-as-code'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER,
    find: "    return codeSpans(sentence).map((s) => (s.code ? `<code>${(0, html_1.escapeHtml)(s.text)}</code>` : (0, html_1.escapeHtml)(s.text))).join('');",
    replace: '    return (0, html_1.escapeHtml)(sentence);',
    says: 'a schema sentence is drawn with its backticks as written, its code drawn as plain text',
  },
  {
    name: 'global-marker-left-off-the-table', scenario: 'gateway-configuration-report', checks: ['config-panel.global-marker-on-the-machine-wide-rows-and-its-rule-at-the-head'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: "    if (row.scope.reach !== 'machine') {", replace: '    if (true) {',
    says: 'no row of the table carries the Global marker, the machine-wide ones included',
  },
  {
    name: 'every-word-of-a-label-capitalised', scenario: 'gateway-configuration-report', checks: ['config-panel.names-derived-from-the-keys-read-apart'], moves: 'red', target: 'extension',
    file: CONFIG_SCHEMA, find: '    words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);', replace: '    words.forEach((w, i) => { words[i] = w.charAt(0).toUpperCase() + w.slice(1); });',
    says: 'every word of a setting\'s derived name is capitalised',
  },
  {
    name: 'acronym-spelled-as-the-key-writes-it', scenario: 'gateway-configuration-report', checks: ['config-panel.names-derived-from-the-keys-read-apart'], moves: 'red', target: 'extension',
    file: CONFIG_SCHEMA, find: "    ['yaml', 'YAML'],", replace: "    ['yaml', 'yaml'],",
    says: 'yaml is spelled in a name as the key writes it, so build.yaml_indent reads "Yaml indent"',
  },
  {
    name: 'names-left-to-read-alike', scenario: 'gateway-configuration-report', checks: ['config-panel.names-derived-from-the-keys-read-apart'], moves: 'red', target: 'extension',
    file: CONFIG_MODEL, find: '    (0, config_schema_1.distinctNames)(all.map((row) => row.control.path)).forEach((name, i) => { all[i].name = name; });', replace: '    all.forEach((row) => { row.name = row.control.label; });',
    says: 'each row is named from its own key alone, so two settings whose keys end alike read the same',
  },
  {
    name: 'companion-drawn-as-a-row-of-its-own', scenario: 'gateway-configuration-report', checks: ['config-panel.companion-set-in-the-folders-file-reads-on-its-lists-row'], moves: 'red', target: 'extension',
    file: CONFIG_MODEL, find: '        if (!key.endsWith(COMPANION_SUFFIX)) {', replace: '        if (true) {',
    says: 'no companion is folded into its list\'s row, so each is drawn as a row of its own the report says nothing about',
  },
  {
    name: 'shape-forgotten-on-close', scenario: 'gateway-configuration-report', checks: ['config-panel.reopens-in-the-shape-it-was-left-in'], moves: 'red', target: 'extension',
    file: CONFIG_VIEW, find: '        created.onDidDispose(() => {\n            panel = null;', replace: '        created.onDidDispose(() => {\n            void context.globalState.update(config_render_1.PRESENTATION_MEMENTO_KEY, undefined);\n            panel = null;',
    says: 'closing the configuration panel forgets the shape it was left in',
  },
  {
    name: 'toggle-drawn-beside-the-switch', scenario: 'gateway-configuration-report', checks: ['config-panel.reports-and-offers-nothing-to-edit'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: '        + `${(0, html_1.escapeHtml)(label)}</a></p>`;', replace: '        + `${(0, html_1.escapeHtml)(label)}</a><input type="checkbox" aria-label="Edit the settings"></p>`;',
    says: 'a checkbox is drawn beside the shape switch, as though a setting could be turned from the page',
  },
  {
    name: 'open-panel-brought-forward-unread', scenario: 'gateway-configuration-report', checks: ['config-panel.pressed-again-reveals-the-open-panel-and-reads-again'], moves: 'red', target: 'extension',
    file: CONFIG_VIEW, find: OPEN_PANEL_REVEALED, replace: '            open.reveal(vscode.ViewColumn.Active);\n            return;\n        }',
    says: 'a panel already open is brought to the front without being read again',
  },
  {
    name: 'file-named-by-its-base-name', scenario: 'gateway-configuration-report', checks: ['config-panel.setting-in-the-folders-file-reads-in-every-column-of-both-shapes'], moves: 'red', target: 'extension',
    file: CONFIG_MODEL,
    find: "        case 'file':\n            return provenance.path;\n        case 'environment':\n            return l10n.t('environment: {0}', provenance.variable);",
    replace: "        case 'file':\n            return require('path').basename(provenance.path);\n        case 'environment':\n            return l10n.t('environment: {0}', provenance.variable);",
    says: 'the table\'s Source cell names a file by its base name alone',
  },
  {
    name: 'failed-first-drawing-left-standing', scenario: 'gateway-configuration-report', checks: ['config-panel.with-the-server-stopped-leaves-no-panel-and-says-why'], moves: 'red', target: 'extension',
    file: CONFIG_VIEW, find: UNREAD_PANEL_CLOSED, replace: UNREAD_PANEL_CLOSED.replace('            target.dispose();\n', ''),
    says: 'a panel whose drawing failed is left standing rather than closed',
  },
  {
    name: 'open-panel-left-standing-when-it-cannot-be-read-again', scenario: 'gateway-configuration-report',
    checks: ['config-panel.open-panel-with-the-server-stopped-is-told-why-from-the-commands-panel', 'config-panel.open-panel-with-the-server-stopped-is-told-why-from-the-palette'],
    moves: 'red', target: 'extension',
    file: CONFIG_VIEW, find: UNREAD_PANEL_CLOSED,
    replace: `            if (open === null) {\n${UNREAD_PANEL_CLOSED.replace(/^/gm, '    ')}\n            }`,
    says: 'a panel already open that cannot be read again is left standing on its earlier reading beside the notification, while one a press opened is closed',
  },
  {
    name: 'start-action-dropped', scenario: 'gateway-configuration-report',
    checks: [
      'config-panel.with-the-server-stopped-leaves-no-panel-and-says-why',
      'config-panel.open-panel-with-the-server-stopped-is-told-why-from-the-commands-panel',
      'config-panel.open-panel-with-the-server-stopped-is-told-why-from-the-palette',
    ],
    moves: 'red', target: 'extension',
    file: CONFIG_RENDER,
    find: '                action: { label: daemon_status_1.DAEMON_ACTION_LABEL[(0, daemon_status_1.daemonStandingAction)(standing)], command: daemon_status_1.RESTART_COMMAND },',
    replace: '                action: null,',
    says: 'the notification saying the language server is not running offers nothing',
  },
  {
    name: 'start-action-runs-nothing', scenario: 'gateway-configuration-report', checks: ['config-panel.start-on-the-notification-starts-the-language-server'], moves: 'red', target: 'extension',
    file: CONFIG_VIEW, find: '                void vscode.commands.executeCommand(action.command);', replace: '                void action.command;',
    says: 'the notification\'s start is drawn and pressing it runs nothing',
  },
  {
    name: 'environment-variable-read-as-a-file', scenario: 'gateway-configuration-from-the-environment', checks: ['config-panel.setting-from-the-environment-names-the-variable-in-both-shapes'], moves: 'red', target: 'extension',
    file: CONFIG_MODEL, find: "exports.ENV_SOURCE_PREFIX = 'env:';", replace: "exports.ENV_SOURCE_PREFIX = 'environment-variable:';",
    says: 'the compiler\'s spelling of a value taken from an environment variable is not recognised, so the variable is drawn as a file',
  },
  {
    name: 'file-list-drawn-whatever-contributed', scenario: 'nothing-configured-configuration-report', checks: ['config-panel.nothing-configured-reads-every-setting-at-its-default'], moves: 'red', target: 'extension',
    file: CONFIG_RENDER, find: '    const layers = model.layers.length > 0\n', replace: '    const layers = true\n',
    says: 'the summary box draws its list of files whether or not a file contributed, so it draws an empty one',
  },
  {
    name: 'owed-answer-sent-under-another-key', scenario: 'dify-import-answers',
    checks: ['import.owed-values-answered-in-the-editor-are-kept-in-the-answers-file', 'import.the-import-sent-with-the-answers-owes-nothing'],
    moves: 'red', target: 'extension',
    file: 'out/src/import-request.js', find: '            answered.push({ file: value.file, key: value.key, answer });',
    replace: "            answered.push({ file: value.file, key: [...value.key, 'planted'], answer });",
    says: 'each answer typed for an owed value is sent naming its value by one key more than the owed list named it by, so the compiler applies none of them and the import sent again still owes them all',
  },
];

// The edits two scenarios' plants make alike, each named once. They are function
// declarations so the catalogue above can spread them though they are written
// after it.
type SharedEdit = Pick<Plant, 'file' | 'find' | 'replace' | 'says'>;

function severalReachedAttachToTheFirst(): SharedEdit {
  return {
    file: 'out/src/anchor-picker.js', find: "    return { kind: 'multiPrompt', anchored: [...anchored] };", replace: "    return { kind: 'single', target: anchored[0] };",
    says: 'a window reaching several Aggrega workspaces and remembering none attaches to the first without asking',
  };
}

function everyAddReadAsMakingANewWorkspace(): SharedEdit {
  return {
    file: 'out/src/window-kind.js', find: '    return !windowKind.onWorkspaceFile;', replace: '    return true;',
    says: 'every window is read as one an add turns into a new workspace, a window already on a workspace included, so its add names a cost it does not have',
  };
}

function workspaceRowDrawnUnmarked(): SharedEdit {
  return {
    file: 'out/src/selector-rows.js', find: '        warning: outside ? workspace_above_1.WORKSPACE_ABOVE_HEADLINE : null,', replace: '        warning: null,',
    says: 'the Aggrega workspace row is drawn without its mark where the workspace sits outside the folder opened',
  };
}

function nothingReachableReadAsNoneChosen(): SharedEdit {
  return {
    file: 'out/src/selector-rows.js', find: '    if (anchoredRoot === null) {\n        if (candidates === 0) {', replace: '    if (anchoredRoot === null) {\n        if (candidates === -1) {',
    says: 'a project reaching no Aggrega workspace is read as one holding several with none chosen',
  };
}

function draftingWithNoKindSettled(): SharedEdit {
  return {
    file: 'out/src/get-started.js', find: "    await vscode.commands.executeCommand('aggrega.op.scaffold', undefined, selector_levels_1.SELECTOR_ROW_LABELS.release);",
    replace: "    await vscode.commands.executeCommand('aggrega.op.scaffold', undefined, undefined);",
    says: 'the drafting of a Release, from the Release row\'s create control and from the welcome page alike, opens with no kind settled, so it asks for a kind before the name',
  };
}

function declaringDocumentBranchRemoved(): SharedEdit {
  return {
    file: 'out/src/inspection-request.js',
    find: '    if ((0, error_surfaces_1.isJsonRpcError)(err) && err.code === types_1.ERR_ENTITY_NOT_RESOLVABLE && err.data?.file) {',
    replace: '    if (false) {',
    says: 'an inspection refused because of the document declaring the entity ends as any failed operation does, "The inspection did not complete: …" with its "Show output" button',
  };
}

function pageUnreadWhenTheServerReturns(): SharedEdit {
  return {
    file: 'out/src/get-started.js', find: '    deps.onReady(refresh);', replace: '    deps.onReady(() => undefined);',
    says: 'the welcome page is not read again when the language server comes back up, so a change made elsewhere reaches it only when something on the page asks',
  };
}

// cursorRequestComposedWithNoRelease is one cursor feature's translator handing
// the composition no Release, whichever is selected. Its header is part of the
// replaced text because the four position translators compose alike, so the line
// alone occurs once in each.
function cursorRequestComposedWithNoRelease(translator: string, what: string): SharedEdit {
  const find = `function ${translator}(uri, lspPosition, documentContent, serverEncoding, selectedRelease) {\n    return (0, release_terms_1.inReleaseTerms)({ uri, position: convertPosition(documentContent, lspPosition, 'utf-16', serverEncoding) }, selectedRelease);`;
  return {
    file: TRANSLATOR, find, replace: find.replace(/, selectedRelease\);$/, ', null);'),
    says: `${what} is asked with no Release whichever is selected`,
  };
}

// PlantRefused is a plant that cannot be applied as written.
export class PlantRefused extends Error {}

// plantNamed returns the plant of that name, or refuses naming every plant.
export function plantNamed(name: string): Plant {
  const p = PLANTS.find((x) => x.name === name);
  if (!p) { throw new PlantRefused(`no plant is named ${JSON.stringify(name)}; \`run.js plants\` lists them`); }
  return p;
}

function occurrences(text: string, needle: string): number {
  let n = 0;
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) { n++; }
  return n;
}

// checkPlant reports whether a plant's replaced text occurs exactly once in its
// file under `root`, and how often it does.
export function checkPlant(plant: Plant, root: string): { file: string; found: number } {
  const file = path.join(root, plant.file);
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return { file, found: -1 };
  }
  return { file, found: occurrences(text, plant.find) };
}

// applyPlant makes the plant's one edit in the copy under `root`, refusing unless
// the replaced text occurs exactly once, and reads the file back.
export function applyPlant(plant: Plant, root: string): string {
  const { file, found } = checkPlant(plant, root);
  if (found !== 1) {
    throw new PlantRefused(found === -1
      ? `the plant ${plant.name} edits ${file}, which is not there`
      : `the plant ${plant.name} replaces text that occurs ${found} times in ${file}, not once`);
  }
  const text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, text.replace(plant.find, () => plant.replace));
  const after = fs.readFileSync(file, 'utf8');
  if (occurrences(after, plant.find) !== (plant.replace.includes(plant.find) ? 1 : 0) || (plant.replace !== '' && !after.includes(plant.replace))) {
    throw new PlantRefused(`the plant ${plant.name} did not read back from ${file} as written`);
  }
  return `${plant.name}: ${plant.says}; one edit made in ${file} (${text.length} → ${after.length} bytes)`;
}
