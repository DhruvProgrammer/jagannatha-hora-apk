// Static string extraction from a binary (ASCII + UTF-16LE runs).
//   node research/extract-strings.mjs <file> [minLen]
// Prints one string per line; used to mine jhora.exe / jhora.hlp for the
// feature and formula inventory. Nothing is executed - bytes only.
import { readFileSync } from "node:fs";

const file = process.argv[2];
const min = Number(process.argv[3] || 4);
const buf = readFileSync(file);
const out = [];
const printable = (b) => (b >= 32 && b < 127) || b === 9;

let run = [];
for (const b of buf) {
  if (printable(b)) run.push(b);
  else {
    if (run.length >= min) out.push(Buffer.from(run).toString("latin1"));
    run = [];
  }
}
if (run.length >= min) out.push(Buffer.from(run).toString("latin1"));

let run16 = [];
for (let i = 0; i + 1 < buf.length; i += 2) {
  const lo = buf[i], hi = buf[i + 1];
  if (hi === 0 && printable(lo)) run16.push(lo);
  else {
    if (run16.length >= min) out.push("[u16] " + Buffer.from(run16).toString("latin1"));
    run16 = [];
  }
}
if (run16.length >= min) out.push("[u16] " + Buffer.from(run16).toString("latin1"));

console.log(out.join("\n"));
