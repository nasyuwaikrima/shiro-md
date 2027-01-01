// Pembuat tabel rundown acara lokal (tanpa jaringan): parse daftar
// "waktu judul" dipisah |, hitung durasi antar rentang jam. Dipakai
// command .rundown.

export const RUNDOWN_MAX_ITEMS = 20;
export const RUNDOWN_MAX_JUDUL = 60;

function normJam(bagian) {
  return String(bagian ?? '')
    .trim()
    .replace('.', ':')
    .replace(/[^0-9:]/g, '');
}

function jamKeMenit(jam) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(jam);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

/**
 * Parse teks rundown: "10:00-10:15 Buka | 10:15 Sambutan | ...".
 * @param {string} text
 */
export function parseRundown(text) {
  const raw = String(text ?? '');
  const potongan = raw
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  if (!potongan.length) {
    return { ok: false, error: 'Rundown kosong. Pisahkan tiap sesi dengan tanda |.' };
  }
  if (potongan.length > RUNDOWN_MAX_ITEMS) {
    return { ok: false, error: `Maksimal ${RUNDOWN_MAX_ITEMS} sesi rundown.` };
  }
  const items = [];
  for (const potong of potongan) {
    const m = /^((?:\d{1,2}[.:]\d{2})(?:\s*-\s*(?:\d{1,2}[.:]\d{2}))?)\s+(.+)$/.exec(potong);
    if (!m) {
      return {
        ok: false,
        error: `Format sesi tidak dikenal: "${potong.slice(0, 40)}". Gunakan "10:00-10:15 Nama acara".`,
      };
    }
    const waktuRaw = m[1].replace(/\s*-\s*/, '-');
    const judul = m[2].trim().replace(/\s+/g, ' ');
    if (judul.length > RUNDOWN_MAX_JUDUL) {
      return { ok: false, error: `Judul acara maksimal ${RUNDOWN_MAX_JUDUL} karakter.` };
    }
    const [mulaiRaw, selesaiRaw] = waktuRaw.split('-');
    const mulai = jamKeMenit(normJam(mulaiRaw));
    const selesai = selesaiRaw ? jamKeMenit(normJam(selesaiRaw)) : null;
    if (mulai === null || (selesaiRaw && selesai === null)) {
      return { ok: false, error: `Jam tidak valid: "${waktuRaw}". Gunakan format 10:00 atau 10:00-11:00.` };
    }
    items.push({
      waktu: `${normJam(mulaiRaw)}${selesaiRaw ? `-${normJam(selesaiRaw)}` : ''}`,
      judul,
      menit: selesai !== null && selesai > mulai ? selesai - mulai : null,
    });
  }
  const denganDurasi = items.filter((i) => i.menit !== null);
  const totalMenit = denganDurasi.length
    ? denganDurasi.reduce((sum, i) => sum + (i.menit || 0), 0)
    : null;
  return { ok: true, items, totalMenit, sesi: items.length };
}

/** Format rundown untuk balasan chat. */
export function formatRundown(parsed, { judul = 'Rundown Acara' } = {}) {
  if (!parsed || !parsed.ok) return '';
  const rows = parsed.items
    .map(
      (i) =>
        `◉ ${i.waktu.padEnd(11, ' ')} — ${i.judul}${i.menit !== null ? ` (${i.menit} mnt)` : ''}`,
    )
    .join('\n');
  const total = parsed.totalMenit !== null
    ? `\n\n⏱️ Total durasi terjadwal: ${parsed.totalMenit} menit (${parsed.sesi} sesi)`
    : `\n\n${parsed.sesi} sesi — sebagian tanpa jam selesai, total durasi tidak dihitung.`;
  return `🗓️ *${judul}*\n\n${rows}${total}`;
}
