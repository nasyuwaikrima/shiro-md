// Case manager: baca/tambah/hapus blok `case "nama":` di file command secara runtime.
// Dipakai command owner .getcase/.addcase/.delcase/.listcase.
//
// Case baru SELALU disisipkan ke src/commands/custom.js (file khusus case runtime),
// bukan mengedit file command utama — jauh lebih aman.
//
// Format kasus yang disisipkan mengikuti gaya lawas:
//   case "namacase": {
//     ...kode...
//     break;
//   }

import fs from 'node:fs';
import path from 'node:path';
import { COMMANDS_DIR } from '../paths.js';

const CUSTOM_FILE = path.join(COMMANDS_DIR, 'custom.js');
const DEFAULT_ANCHOR = 'default:';

function commandFiles() {
  return fs
    .readdirSync(COMMANDS_DIR)
    .filter((f) => f.endsWith('.js'))
    .map((f) => path.join(COMMANDS_DIR, f));
}

function extractBlock(source, caseLabel) {
  const regex = new RegExp(`case\\s+["'\`]${caseLabel}["'\`]\\s*:`);
  const match = source.match(regex);
  if (!match) return null;

  const start = source.indexOf(match[0]);
  let i = source.indexOf('{', start);
  if (i === -1) return null;
  i += 1;

  let depth = 1;
  while (depth && i < source.length) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') depth--;
    i++;
  }
  return source.slice(start, i);
}

export const Case = {
  /** Cari blok case di semua file command. */
  get(name) {
    for (const file of commandFiles()) {
      let block = extractBlock(fs.readFileSync(file, 'utf8'), name);
      if (block) {
        // Sembunyikan detail internal (flag handled dari case-manager).
        block = block.replace(/\n\s*handled = true;\s*/g, '\n');
        return block;
      }
    }
    throw new Error(`Case "${name}" tidak ditemukan`);
  },

  /** Tambah case baru ke custom.js, sebelum anchor `default:`. */
  add(code) {
    if (!code.includes('case')) throw new Error("harus ada 'case'.");
    if (!code.includes('{') || !code.includes('}')) {
      throw new Error('blok case harus punya { }');
    }
    if (!code.includes('break')) throw new Error("case harus ada 'break'.");

    const nameMatch = code.match(/case\s+["'`](.*?)["'`]\s*:/);
    if (!nameMatch) throw new Error('format case tidak valid: case "nama": { ... }');
    const name = nameMatch[1];

    // Tolak kalau nama sudah ada di file mana pun.
    for (const file of commandFiles()) {
      const source = fs.readFileSync(file, 'utf8');
      if (extractBlock(source, name)) {
        throw new Error(`Case "${name}" sudah ada!`);
      }
    }

    // Buang label `case "nama":` dari kode user — label dibuat ulang di bawah
    // supaya hanya ada satu label dan format tetap seragam.
    const labelRegex = new RegExp(`^case\\s+["'\`]${name}["'\`]\\s*:`);
    const block = code.trim().replace(labelRegex, '').trim();

    let custom = fs.readFileSync(CUSTOM_FILE, 'utf8');
    const anchorIndex = custom.lastIndexOf(DEFAULT_ANCHOR);
    if (anchorIndex === -1) throw new Error('anchor "default:" tidak ditemukan di custom.js');

    // Sisipkan case sebelum `default:` dengan flag handled=true agar
    // dispatcher tahu case ini yang menangani command.
    const inserted = `case "${name}":\n    handled = true;\n    ${block}\n\n    `;
    custom = custom.slice(0, anchorIndex) + inserted + custom.slice(anchorIndex);
    fs.writeFileSync(CUSTOM_FILE, custom);
  },

  /** Hapus case dari file mana pun tempat ia berada. */
  delete(name) {
    for (const file of commandFiles()) {
      const source = fs.readFileSync(file, 'utf8');
      const regex = new RegExp(`case\\s+["'\`]${name}["'\`]\\s*:\\s*`);
      const match = source.match(regex);
      if (!match) continue;

      const start = source.indexOf(match[0]);
      let i = source.indexOf('{', start);
      if (i === -1) throw new Error(`blok case "${name}" tidak valid (tanpa { })`);
      i += 1;

      let depth = 1;
      while (depth && i < source.length) {
        if (source[i] === '{') depth++;
        else if (source[i] === '}') depth--;
        i++;
      }

      // Blok yang diekstrak dimulai dari label case, jadi baris
      // `handled = true;` hasil sisipan case-manager ikut terhapus.
      let out = source.slice(0, start) + source.slice(i);
      // Rapikan blank line sisa sisipan.
      out = out.replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n');
      fs.writeFileSync(file, out);
      return;
    }
    throw new Error(`Case "${name}" tidak ditemukan`);
  },

  /** Daftar semua nama case di semua file command. */
  list() {
    const names = [];
    const regex = /case\s+["'`](.*?)["'`]\s*:/g;
    for (const file of commandFiles()) {
      const source = fs.readFileSync(file, 'utf8');
      let m;
      while ((m = regex.exec(source)) !== null) names.push(m[1]);
    }
    return names.length ? names.join('\n') : 'Tidak ada case!';
  },
};
