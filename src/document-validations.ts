// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Cognitio s.r.l.

import type { TimerLike } from './binary-restart';
import { debounceEach } from './debounce';

// When an open document's text is sent to the language server, what a press of
// the Catalog panel's Refresh waits for before it reads the list, and what a
// question counted in a document's text waits for before it is asked, decided
// without an editor.
//
// The language server learns what an unsaved buffer says from the validation the
// editor sends for it and from nothing else: a validation carries the document's
// text, and the entity index the Catalog panel lists reads the last text the
// server was sent for a document, where that text parses, ahead of the bytes on
// disk. So what the list reports for an open document follows the last of its
// validations the server has answered.
//
// 🔴 EACH DOCUMENT WAITS OUT ITS OWN PAUSE IN TYPING. A change is validated once
// the document it was made to has gone the window without another change, and a
// change to another document neither cancels that nor takes its place. With one
// window shared by every document, a change to a second document inside the
// first one's window would leave the first one's latest text unsent until it
// changed again, and the language server would go on answering for the text
// before it.
//
// 🔴 A PRESS OF THE CATALOG PANEL'S REFRESH READS THE BUFFERS AS THEY STAND AT
// THE PRESS. Every validation still waiting out a pause is sent at once, and the
// list is asked for only once every validation sent so far — those and any
// already in flight — has been answered. The server records what a validation
// carried where the index reads it before it answers, so the list read after the
// last answer names what each open document said at the press, however soon
// after a keystroke or an undo the press came. A validation sent after the press
// is not waited for: a reader typing on would otherwise hold the read back for as
// long as they typed.
//
// A refused validation settles as an answered one does, and so does one that
// sends nothing — no server running, or a document that is not YAML — so a press
// is never held by a request that will not be answered. The editor's client
// settles every request still waiting when its server stops, restarts or exits.
//
// 🔴 A QUESTION COUNTED IN A DOCUMENT'S TEXT IS ASKED ONCE THE SERVER HOLDS THE
// TEXT IT IS ABOUT, AND WAITS FOR NOTHING ELSE. A completion can replace a value,
// and the range it replaces is counted in the text the server holds: counted in
// an earlier text, accepting it leaves behind what was typed since. What the
// server needs is the text and not a verdict on it, and a validation in a
// Release's terms resolves that whole Release, which can take over a second where
// the document alone takes a few milliseconds. So where the reader typed since the
// last validation, the text is sent alone, and the validation in the Release's
// terms follows at the end of the pause as it would have.
//
// Two requests about one document can be worked on at the same time, so the text
// is sent only once nothing sent for that document is unanswered: an earlier text
// recorded after it would be the one the question met, and an earlier question
// would meet this text. Whatever was waited for, what is unanswered is looked at
// again before anything is sent, since another question about the same document
// may have sent its own text meanwhile. That adds no wait of its own, since the
// server gives its answers in the order it was asked. For the same reason a
// validation whose pause ends while the question waits is held back until the
// question is answered, or the question would wait for that one too. Other
// documents' validations are not waited for.
//
// A question about a text the reader has typed past is not asked, and its text is
// not sent: its answer would be for a text the document no longer has.
//
// A server that answers nothing would hold a validation back for good, so one is
// held back for HOLD_LIMIT_MS at the most and is then sent whatever is unanswered.
//
// Nothing here follows typing on its own. The list is read when a press asks for
// it, and the other readers of the list keep their own timing.

// HOLD_LIMIT_MS is the longest a validation is held back for a question. It is far
// longer than a validation in a Release's terms takes, so only a server that has
// stopped answering reaches it.
const HOLD_LIMIT_MS = 10_000;

// DocumentValidationsDeps is everything the validations reach outside themselves.
// Each is passed in so a test drives every sequence of changes, answers and
// presses with no editor and no server.
export interface DocumentValidationsDeps<D> {
  // key names a document, so changes to one document are told from changes to
  // another.
  key(doc: D): string;
  // validate sends one document's validation, with its text as it stands when it
  // is sent. It settles once the language server has answered or refused it, and
  // at once where nothing is sent.
  validate(doc: D): Promise<void>;
  // sendText gives the server one document's text, as it stands when it is sent,
  // checked against no Release. It settles as validate does.
  sendText(doc: D): Promise<void>;
  // version tells one text of a document from every later one.
  version(doc: D): number;
  timer: Pick<TimerLike, 'setTimeout' | 'clearTimeout'>;
  // pauseMs is how long a document must go without a change before its
  // validation is sent, read at each change.
  pauseMs(): number;
}

// DocumentValidations is what the editor's side calls with each document event,
// what a press of the Catalog panel's Refresh waits on, and what a question
// counted in a document's text is asked through.
export interface DocumentValidations<D> {
  // send validates a document now: one opening, or each open document swept
  // after a server becomes answerable or the selection moves.
  send(doc: D): void;
  // changed takes every change to an open document's text.
  changed(doc: D): void;
  // answered sends at once every validation still waiting out a pause in typing,
  // and settles once every validation sent so far has been answered or refused.
  answered(): Promise<void>;
  // ask puts a question counted in a document's text once the server holds that
  // text as it stands at the call. It settles with the answer, or with undefined,
  // the question never asked, where the document took a later text meanwhile.
  ask<T>(doc: D, question: () => Promise<T>): Promise<T | undefined>;
}

// createDocumentValidations builds the validations of every open document.
export function createDocumentValidations<D>(deps: DocumentValidationsDeps<D>): DocumentValidations<D> {
  // unanswered holds each request that carries a document's text, and questions
  // each question asked, from when it is sent until it settles, with the key of
  // the document it is about.
  const unanswered = new Map<Promise<void>, string>();
  const questions = new Map<Promise<void>, string>();
  // sent is the version of the text last sent for each document.
  const sent = new Map<string, number>();
  // asking counts the questions waiting or unanswered about each document, and
  // heldBack is each document whose pause ended meanwhile.
  const asking = new Map<string, number>();
  const heldBack = new Map<string, { doc: D }>();

  const track = <T>(among: Map<Promise<void>, string>, key: string, request: Promise<T>): Promise<T> => {
    const settled = request.then(() => undefined, () => undefined);
    among.set(settled, key);
    void settled.then(() => { among.delete(settled); });
    return request;
  };
  const about = (among: Map<Promise<void>, string>, key: string): Array<Promise<void>> =>
    [...among].filter(([, of]) => of === key).map(([settled]) => settled);
  const send = (doc: D): void => {
    const key = deps.key(doc);
    heldBack.delete(key);
    sent.set(key, deps.version(doc));
    void track(unanswered, key, deps.validate(doc));
  };
  const pauses = debounceEach((doc: D): void => {
    const key = deps.key(doc);
    if (!asking.has(key)) {
      send(doc);
      return;
    }
    const held = { doc };
    heldBack.set(key, held);
    deps.timer.setTimeout(() => { if (heldBack.get(key) === held) { send(doc); } }, HOLD_LIMIT_MS);
  }, deps.key, deps.pauseMs, deps.timer);

  // holds settles with whether the server holds that version of the text, sending
  // the text where the server was last sent an earlier one. The document's own
  // validation is then still to come, at the end of its pause or held back, so the
  // findings in the Release's terms follow. It is false once the document has a
  // later text.
  const holds = async (doc: D, key: string, version: number): Promise<boolean> => {
    while (deps.version(doc) === version) {
      const texts = about(unanswered, key);
      // A document nothing was sent for is asked about as it is: the server refuses
      // one it does not hold, and the refusal has its own way back.
      const last = sent.get(key) ?? version;
      if (texts.length === 0 && last === version) { return true; }
      const earlier = texts.length > 0 ? texts : about(questions, key);
      if (earlier.length > 0) {
        await Promise.all(earlier);
      } else {
        sent.set(key, version);
        void track(unanswered, key, deps.sendText(doc));
      }
    }
    return false;
  };

  return {
    send,
    changed: (doc: D): void => {
      heldBack.delete(deps.key(doc));
      pauses.call(doc);
    },
    answered: (): Promise<void> => {
      pauses.flush();
      for (const { doc } of [...heldBack.values()]) { send(doc); }
      return Promise.all(unanswered.keys()).then(() => undefined);
    },
    ask: async <T>(doc: D, question: () => Promise<T>): Promise<T | undefined> => {
      const key = deps.key(doc);
      asking.set(key, (asking.get(key) ?? 0) + 1);
      try {
        return await holds(doc, key, deps.version(doc)) ? await track(questions, key, question()) : undefined;
      } finally {
        const others = (asking.get(key) ?? 1) - 1;
        if (others > 0) {
          asking.set(key, others);
        } else {
          asking.delete(key);
          const held = heldBack.get(key);
          if (held !== undefined) { send(held.doc); }
        }
      }
    },
  };
}

// readAfterValidations is a press of the Catalog panel's Refresh: the list is
// read once answered has settled, which is when every open document's text as it
// stood at the press has been answered for.
export async function readAfterValidations(answered: () => Promise<void>, read: () => void): Promise<void> {
  await answered();
  read();
}
