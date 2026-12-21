#!/usr/bin/env node
/*
 * Timestamp: 2026-12-19
 * Version: 2.9.2
 * CLI validator for script trees (npm run check:trees)
 * Author and Credits: https://www.alawise.es/1-s
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = 'src/story/trees';
const files = (await readdir(dir)).filter(f => f.endsWith('.tree.json'));

let ok = true;

for (const file of files) {
  const raw = await readFile(join(dir, file), 'utf8');
  if (raw.includes('sol_int')) {
    console.error(`FAIL ${file}: contains forbidden sol_int`);
    ok = false;
    continue;
  }
  let tree;
  try {
    tree = JSON.parse(raw);
  } catch (e) {
    console.error(`FAIL ${file}: invalid JSON`);
    ok = false;
    continue;
  }
  const required = ['tr_id', 'jrn_act', 'rev_arb', 'nod_ini', 'nodos'];
  for (const k of required) {
    if (!(k in tree)) {
      console.error(`FAIL ${file}: missing ${k}`);
      ok = false;
    }
  }
  const ids = new Set(tree.nodos?.map(n => n.id) || []);
  if (!ids.has(tree.nod_ini)) {
    console.error(`FAIL ${file}: nod_ini not found`);
    ok = false;
  }
  for (const nod of tree.nodos || []) {
    if (!nod.txt_base) {
      console.error(`FAIL ${file}: node ${nod.id} missing txt_base`);
      ok = false;
    }
    for (const ram of nod.ram_tab || []) {
      if (!ids.has(ram.nod_dst)) {
        console.error(`FAIL ${file}: broken nod_dst ${ram.nod_dst}`);
        ok = false;
      }
    }
  }
  console.log(`OK ${file}`);
}

if (!ok) process.exit(1);
console.log('All trees valid.');
