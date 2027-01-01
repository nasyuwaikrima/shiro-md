// Generator CV PDF lokal (pdf-lib, tanpa jaringan): template ATS-friendly
// satu halaman — nama, posisi, kontak, ringkasan, pengalaman, pendidikan,
// keterampilan. Dipakai command .cv.

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export const CV_MAX_FIELD = 400;
export const CV_MAX_PENGALAMAN = 8;

function bersih(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Parse teks CV: `nama | posisi | kontak | ringkasan | pengalaman1;pengalaman2 | pendidikan | skill1,skill2`
 * @param {string} text
 */
export function parseCv(text) {
  const parts = String(text ?? '').split('|').map((p) => p.trim());
  if (parts.length < 6) {
    throw new Error(
      'Butuh 6 bagian: nama | posisi | kontak | ringkasan | pengalaman (pisah ;) | pendidikan | skill (pisah ,)',
    );
  }
  const [nama, posisi, kontak, ringkasan, pengalamanRaw, pendidikan, skillRaw] = parts;
  if (!bersih(nama)) throw new Error('Nama wajib diisi.');
  if (!bersih(posisi)) throw new Error('Posisi wajib diisi.');
  const pengalaman = bersih(pengalamanRaw)
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, CV_MAX_PENGALAMAN);
  if (!pengalaman.length) throw new Error('Minimal 1 pengalaman kerja (pisahkan dengan ;).');
  const skill = bersih(skillRaw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
  return {
    nama: bersih(nama).slice(0, 60),
    posisi: bersih(posisi).slice(0, 60),
    kontak: bersih(kontak).slice(0, CV_MAX_FIELD),
    ringkasan: bersih(ringkasan).slice(0, CV_MAX_FIELD),
    pengalaman: pengalaman.map((p) => p.slice(0, CV_MAX_FIELD)),
    pendidikan: bersih(pendidikan).slice(0, CV_MAX_FIELD),
    skill: skill.length ? skill : ['(isi keterampilan)'],
  };
}

/** Bungkus teks ke baris sesuai lebar font. */
function wrapLines(text, font, size, maxWidth) {
  const kata = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const k of kata) {
    const next = cur ? `${cur} ${k}` : k;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = k;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Render CV jadi PDF satu halaman (A4).
 * @param {{ nama: string, posisi: string, kontak: string, ringkasan: string, pengalaman: string[], pendidikan: string, skill: string[] }} data
 */
export async function renderCvPdf(data) {
  const doc = await PDFDocument.create();
  doc.setTitle(`CV ${data.nama}`);
  doc.setAuthor(data.nama);
  const page = doc.addPage([595, 842]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.06, 0.09, 0.16);
  const abu = rgb(0.35, 0.4, 0.5);
  const margin = 48;
  const width = page.getWidth() - margin * 2;
  let y = page.getHeight() - margin;

  const pastikanRuang = (butuh) => {
    if (y - butuh < margin) throw new Error('Isi terlalu panjang untuk satu halaman CV.');
  };

  page.drawText(data.nama.toUpperCase(), { x: margin, y: y - 22, size: 24, font: bold, color: ink });
  y -= 32;
  page.drawText(data.posisi, { x: margin, y: y - 14, size: 12, font, color: abu });
  y -= 26;
  page.drawLine({
    start: { x: margin, y },
    end: { x: margin + width, y },
    thickness: 2,
    color: rgb(0.96, 0.62, 0.04),
  });
  y -= 8;

  const seksi = (judul) => {
    y -= 26;
    page.drawText(judul.toUpperCase(), { x: margin, y: y - 12, size: 11, font: bold, color: ink });
    y -= 18;
  };

  const paragraf = (teks, size = 10) => {
    const lines = wrapLines(teks, font, size, width);
    for (const line of lines) {
      pastikanRuang(16);
      page.drawText(line, { x: margin, y: y - 12, size, font, color: ink });
      y -= 16;
    }
  };

  paragraf(`Kontak: ${data.kontak}`, 10);
  seksi('Ringkasan');
  paragraf(data.ringkasan || '-');
  seksi('Pengalaman Kerja');
  for (const p of data.pengalaman) {
    pastikanRuang(20);
    page.drawText('•', { x: margin, y: y - 12, size: 10, font, color: ink });
    const lines = wrapLines(p, font, 10, width - 14);
    for (const line of lines) {
      pastikanRuang(16);
      page.drawText(line, { x: margin + 14, y: y - 12, size: 10, font, color: ink });
      y -= 16;
    }
  }
  seksi('Pendidikan');
  paragraf(data.pendidikan || '-');
  seksi('Keterampilan');
  paragraf(data.skill.join(', '));

  const saved = await doc.save();
  return { buffer: Buffer.from(saved), nama: data.nama };
}
