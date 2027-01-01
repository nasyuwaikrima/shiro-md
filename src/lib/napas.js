// Latihan pernapasan/relaksasi lokal (data tanam): panduan teks pola
// populer dengan hitungan detik per tahap. Edukasi ringan — bukan
// terapi medis. Dipakai command .napas.

export const NAPAS_POLA = {
  tenang: {
    label: 'Kotak (box breathing)',
    ronde: 4,
    langkah: [
      { aksi: 'Tarik napas lewat hidung', detik: 4 },
      { aksi: 'Tahan napas', detik: 4 },
      { aksi: 'Buang napas lewat mulut', detik: 4 },
      { aksi: 'Tahan (paru kosong)', detik: 4 },
    ],
  },
  '478': {
    label: '4-7-8 (membantu tidur)',
    ronde: 4,
    langkah: [
      { aksi: 'Buang napas penuh lewat mulut', detik: 0 },
      { aksi: 'Tarik napas lewat hidung', detik: 4 },
      { aksi: 'Tahan napas', detik: 7 },
      { aksi: 'Buang napas lewat mulut', detik: 8 },
    ],
  },
  relax: {
    label: 'Relaksasi cepat',
    ronde: 5,
    langkah: [
      { aksi: 'Tarik napas perlahan', detik: 4 },
      { aksi: 'Buang napas lebih lambat', detik: 6 },
    ],
  },
  energik: {
    label: 'Energik (coherent breathing)',
    ronde: 6,
    langkah: [
      { aksi: 'Tarik napas', detik: 5 },
      { aksi: 'Buang napas', detik: 5 },
    ],
  },
};

const POLA_ALIASES = {
  tenang: 'tenang',
  kotak: 'tenang',
  box: 'tenang',
  '478': '478',
  '4-7-8': '478',
  tidur: '478',
  relax: 'relax',
  relaksasi: 'relax',
  santai: 'relax',
  energik: 'energik',
  coherent: 'energik',
};

export function resolvePola(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return POLA_ALIASES[key] || null;
}

export function listPola() {
  return Object.entries(NAPAS_POLA).map(([key, p]) => ({
    key,
    label: p.label,
    ronde: p.ronde,
    totalDetik: p.langkah.reduce((s, l) => s + l.detik, 0) * p.ronde,
  }));
}

/** Format panduan satu sesi untuk balasan chat. */
export function formatNapas(polaKey) {
  const key = resolvePola(polaKey);
  if (!key) {
    throw new Error(
      `Pola "${polaKey}" tidak dikenal. Pilihan: ${Object.keys(NAPAS_POLA).join(', ')}`,
    );
  }
  const p = NAPAS_POLA[key];
  const langkah = p.langkah
    .map((l, i) => `${i + 1}. ${l.aksi} — ${l.detik > 0 ? `${l.detik} detik` : 'bebas'}`)
    .join('\n');
  const satuRonde = p.langkah.reduce((s, l) => s + l.detik, 0);
  return (
    `🌬️ *Latihan Napas — ${p.label}*\n\n` +
    `${langkah}\n\n` +
    `◉ Ulangi : ${p.ronde} kali (${satuRonde} detik/ronde)\n` +
    `◉ Total  : ±${satuRonde * p.ronde} detik\n\n` +
    'Duduk tegak, bahu rileks. Stop bila pusing.\n' +
    '_Edukasi ringan — bukan terapi medis._'
  );
}
