// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Cognitio s.r.l.

// framesFrom decodes the bytes one side of the language-server connection wrote
// back into the messages the other side reads. Decoding rather than searching
// the raw bytes is deliberate: a substring match over a concatenated buffer
// reports a hit for a method name that appears anywhere, including inside a
// parameter, so it can report a notification that was never sent. A message still
// arriving is left out until the rest of it is there.
export function framesFrom(written: Buffer[]): Array<Record<string, unknown>> {
  const all = Buffer.concat(written);
  const messages: Array<Record<string, unknown>> = [];
  let offset = 0;
  while (offset < all.byteLength) {
    const headerEnd = all.indexOf('\r\n\r\n', offset);
    if (headerEnd < 0) { break; }
    const header = all.subarray(offset, headerEnd).toString('ascii');
    const match = /Content-Length: (\d+)/i.exec(header);
    if (!match) { break; }
    const length = parseInt(match[1], 10);
    const bodyStart = headerEnd + 4;
    if (bodyStart + length > all.byteLength) { break; }
    messages.push(JSON.parse(all.subarray(bodyStart, bodyStart + length).toString('utf8')));
    offset = bodyStart + length;
  }
  return messages;
}
