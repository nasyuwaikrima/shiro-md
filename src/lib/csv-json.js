// Konversi CSV → JSON/tabel lokal (tanpa jaringan): parser CSV dengan
// dukungan kutip dan koma di dalam kutip, batas baris/kolom. Dipakai
// command .csv.

export const CSV_MAX_ROWS = 50;
export const CSV_MAX_COLS = 20;
export const CSV_MAX_CHARS = 10_000;

/**
 * Parse satu baris CSV (dukungan kutip "a,b").
 * @param {string} line
 */
export function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuote = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuote = true;
    } else if (ch === ',' || ch === ';') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Parse CSV teks jadi array objek + matriks.
 * @param {string} text
 */
export function csvToJson(text) {
  const raw = String(text ?? '').trim();
  if (!raw) {
    return { ok: false, error: 'CSV kosong. Tempel data CSV setelah .csv' };
  }
  if (raw.length > CSV_MAX_CHARS) {
    return { ok: false, error: `Maksimal ${CSV_MAX_CHARS} karakter.` };
  }
  const lines = raw.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) {
    return { ok: false, error: 'Butuh minimal header + 1 baris data.' };
  }
  const headers = parseCsvLine(lines[0]);
  if (headers.length < 1 || headers.some((h) => !h)) {
    return { ok: false, error: 'Baris pertama (header) tidak boleh kosong.' };
  }
  if (headers.length > CSV_MAX_COLS) {
    return { ok: false, error: `Maksimal ${CSV_MAX_COLS} kolom.` };
  }
  const dataLines = lines.slice(1, CSV_MAX_ROWS + 1);
  if (!dataLines.length) {
    return { ok: false, error: 'Tidak ada baris data.' };
  }
  const rows = dataLines.map((line) => {
    const cells = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = cells[i] ?? '';
    });
    return obj;
  });
  const tabel = dataLines.map((line) => parseCsvLine(line).slice(0, headers.length));
  return { ok: true, headers, rows, tabel, terpotong: lines.length - 1 > dataLines.length };
}

/** Format hasil untuk balasan chat. */
export function formatCsvResult(parsed) {
  if (!parsed || !parsed.ok) return '';
  const head = `| ${parsed.headers.join(' | ')} |`;
  const sep = `| ${parsed.headers.map(() => '---').join(' | ')} |`;
  const body = parsed.tabel
    .map((cells) => `| ${cells.join(' | ')} |`)
    .join('\n');
  return (
    `📊 *CSV → JSON* (${parsed.rows.length} baris)\n\n` +
    '```\n' +
    `${head}\n${sep}\n${body}\n` +
    '```\n\n' +
    '```json\n' +
    `${JSON.stringify(parsed.rows.slice(0, 5), null, 1).slice(0, 1200)}\n` +
    '```' +
    (parsed.terpotong ? '\n\n_Sebagian baris dipotong (maks 50)._' : '')
  );
}
