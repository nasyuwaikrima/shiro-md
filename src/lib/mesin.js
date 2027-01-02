// Rute & jarak (#10, offline haversine + OSRM opsional) dan generator
// perintah mesin eksternal: OCR Tesseract (#23) dan transkripsi Whisper
// (#49). ffmpeg/tesseract/whisper tidak ada di sandbox — perintah dibangun
// di sini, dieksekusi pemilik bot di server masing-masing.
// Dipakai command .rute, .jarakosrm, .ocr, .whisper.

// ============================================================
// #10 RUTE, JARAK, ESTIMASI WAKTU TEMPUH
// ============================================================
const R = 6371;

/** Jarak haversine dua titik (km). @param {number} lat1 @param {number} lon1 @param {number} lat2 @param {number} lon2 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)) * 100) / 100;
}

/** @param {{ asal: string, tujuan: string, jarakKm: number, kecepatan?: number }} d */
export function ruteEstimasiTeks(d) {
  const kecepatan = Math.min(120, Math.max(20, Number(d.kecepatan) || 60));
  const jam = Math.ceil((d.jarakKm / kecepatan) * 100) / 100;
  const istirahat = Math.floor(jam / 2);
  const totalJam = Math.round((jam + istirahat * 0.25) * 100) / 100;
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/{asal};{tujuan}?overview=false`;
  return {
    jarakKm: d.jarakKm, jam, totalJam,
    teks: `🛣️ *Estimasi Rute (jarak udara)*\n◉ ${d.asal} → ${d.tujuan}\n◉ Jarak: *${d.jarakKm} km*\n◉ Tempo: ±${jam} jam @ ${kecepatan} km/jam${istirahat ? ` (+${istirahat}× istirahat 15 menit → ±${totalJam} jam)` : ''}\n\n_Jarak udara (haversine), bukan km jalan raya. Rute presisi via OSRM: panggil ${osrmUrl.replace('{asal}', 'lat,lon-asal').replace('{tujuan}', 'lat,lon-tujuan')}_`,
  };
}

/** @param {{ asalLat: number, asalLon: number, tujuanLat: number, tujuanLon: number, namaAsal?: string, namaTujuan?: string, kecepatan?: number, fetchImpl? }} d */
export async function ruteCek(d) {
  const fetchImpl = d.fetchImpl ?? globalThis.fetch;
  const url = `https://router.project-osrm.org/route/v1/driving/${d.asalLon},${d.asalLat};${d.tujuanLon},${d.tujuanLat}?overview=false`;
  let jarak = haversineKm(d.asalLat, d.asalLon, d.tujuanLat, d.tujuanLon);
  let sumber = 'jarak udara (haversine)';
  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
    if (res && res.status === 200) {
      const data = await res.json();
      const rute = data?.routes?.[0];
      if (rute?.distance) {
        jarak = Math.round((rute.distance / 1000) * 100) / 100;
        sumber = 'rute jalan raya (OSRM)';
      }
    }
  } catch {
    // fallback jarak udara — jangan gagalkan fitur bila OSRM mati
  }
  return ruteEstimasiTeks({
    asal: d.namaAsal || `${d.asalLat},${d.asalLon}`,
    tujuan: d.namaTujuan || `${d.tujuanLat},${d.tujuanLon}`,
    jarakKm: jarak,
    kecepatan: d.kecepatan,
  });
}

// ============================================================
// #23 OCR — GENERATOR PERINTAH TESSERACT
// ============================================================
const OCR_BAHASA = ['ind', 'eng', 'ind+eng', 'ara', 'jpn'];

/** @param {string} pathGambar @param {{ bahasa?: string, keluaran?: string, tesseractPath?: string }} [o] */
export function ocrPerintah(pathGambar, o = {}) {
  const path = String(pathGambar ?? '').trim();
  if (!path || path.includes('"') || path.includes('\n')) throw new Error('Path gambar wajib diisi tanpa tanda kutip.');
  const bahasa = kunciStr(o.bahasa).toLowerCase() || 'ind+eng';
  if (!OCR_BAHASA.includes(bahasa)) throw new Error(`Bahasa OCR "${o.bahasa}" tidak dikenal. Pilihan: ${OCR_BAHASA.join(', ')}`);
  const bin = kunciStr(o.tesseractPath) || 'tesseract';
  const keluaran = kunciStr(o.keluaran) || 'hasil-ocr';
  const perintah = `${bin} "${path}" "${keluaran}" -l ${bahasa} --psm 3 2>/dev/null && cat "${keluaran}.txt"`;
  return {
    perintah,
    teks: `🔍 *OCR — Tesseract*\n\`\`\`\n${perintah}\n\`\`\`\n` +
      `_Butuh \`tesseract\` terpasang di server: apt install tesseract-ocr tesseract-ocr-ind. Bahasa: ${OCR_BAHASA.join(', ')}._`,
  };
}

// ============================================================
// #49 TRANSKRIPSI — GENERATOR PERINTAH WHISPER
// ============================================================
const WHISPER_MODEL = ['tiny', 'base', 'small', 'medium', 'large'];

/** @param {string} pathAudio @param {{ model?: string, bahasa?: string, whisperPath?: string, keluaran?: string }} [o] */
export function whisperPerintah(pathAudio, o = {}) {
  const path = String(pathAudio ?? '').trim();
  if (!path || path.includes('"') || path.includes('\n')) throw new Error('Path audio wajib diisi tanpa tanda kutip.');
  const model = kunciStr(o.model).toLowerCase() || 'base';
  if (!WHISPER_MODEL.includes(model)) throw new Error(`Model "${o.model}" tidak dikenal. Pilihan: ${WHISPER_MODEL.join(', ')}`);
  const bin = kunciStr(o.whisperPath) || 'whisper';
  const keluaran = kunciStr(o.keluaran) || 'hasil-transkrip';
  const bahasa = kunciStr(o.bahasa).toLowerCase() || 'id';
  const perintah = `${bin} "${path}" --model ${model} --language ${bahasa} --output_format txt --output_dir . && cat "${keluaran}.txt"`;
  return {
    perintah,
    teks: `🎙️ *Transkripsi — Whisper*\n\`\`\`\n${perintah}\n\`\`\`\n` +
      `_Butuh \`whisper\` terpasang (pip install openai-whisper) + ffmpeg. Model: ${WHISPER_MODEL.join(', ')} — besar = akurat tapi lambat._`,
  };
}

function kunciStr(x) { return String(x ?? '').trim(); }
