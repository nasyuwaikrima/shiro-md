// Media Kreatif — dipisah dari utility.js (modularisasi Wave 14).
import {
  audioPotongPerintah,
  audioTempoPerintah,
  bioMedsosBuat,
  carouselRencana,
  checksumBuat,
  chordInfo,
  coverEbookBuat,
  cropVertikal,
  formatChord,
  framePerintah,
  hapusBgSolid,
  hashtagBuat,
  kalenderFotoBuat,
  kartuGifPerintah,
  katalogStikerBuat,
  komikPanel,
  metronomBuat,
  pasporBuat,
  polaroidBuat,
  siluetBuat,
  slideshowPerintah,
  ucapanHariBesar,
  watermarkBuat,
} from '../../lib/media2.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */

/** Ambil buffer media dari pesan yang di-reply (pola utility.js). */
async function downloadMedia(sock, quoted) {
  if (typeof quoted?.download === 'function') return quoted.download();
  return sock.downloadMediaMessage(quoted, 'buffer', {});
}

export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= MEDIA KREATIF =================
    case 'paspor': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .paspor <2x3|3x4|4x6>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Foto paspor khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await pasporBuat(media, (text || '').trim().toLowerCase() || '3x4');
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'hapusbg': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .hapusbg');
      if (!isPremium) {
        await alert.premiumAlert(
          'Hapus background khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await hapusBgSolid(media, { warna: (text || '').trim() });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'cropvert': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .cropvert [tengah|atas]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Crop 9:16 khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await cropVertikal(media, (text || '').trim().toLowerCase() || 'tengah');
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'watermark': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .watermark <teks>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Watermark khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const teks = (text || '').trim();
      if (!teks) return reply('Format: .watermark <teks>');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await watermarkBuat(media, teks);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'polaroid': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .polaroid [caption]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Polaroid khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await polaroidBuat(media, { caption: (text || '').trim() });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'komik': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .komik <judul>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Komik panel khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await komikPanel([media], { judul: (text || '').trim() });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'coverebook': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .coverebook <judul>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Cover e-book khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const judul = (text || '').trim();
      if (!judul) return reply('Format: .coverebook <judul>');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await coverEbookBuat(media, { judul });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'siluet': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .siluet');
      if (!isPremium) {
        await alert.premiumAlert(
          'Siluet khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await siluetBuat(media);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'kalenderfoto': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .kalenderfoto <bulan 1-12> <tahun> | <tanggal=acara;...>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender foto khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [bulan, tahun, acara] = (text || '').split('|').map((s) => s.trim());
      try {
        const media = await downloadMedia(sock, quoted);
        const daftarAcara = (acara || '').split(';').map((s) => {
          const [tanggal, nama] = s.split('=').map((x) => x.trim());
          return { tanggal: parseAngka(tanggal || '') ?? 0, nama: nama || 'acara' };
        }).filter((a) => a.tanggal >= 1 && a.tanggal <= 31);
        const r = await kalenderFotoBuat(media, {
          bulan: parseAngka(bulan || '') ?? 1,
          tahun: parseAngka(tahun || '') ?? new Date().getFullYear(),
          acara: daftarAcara,
        });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kalenderfoto <bulan> <tahun> | <tanggal=acara;...>`);
      }
      return true;
    }

    case 'katalogstiker': {
      if (!/image/.test(mime)) return reply('Reply stiker/gambar dengan caption .katalogstiker [judul]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Katalog stiker khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await katalogStikerBuat([media], { judul: (text || '').trim() || 'Stiker Saya' });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'slideshow': {
      const paths = (text || '').split(/\s+/).filter((s) => s.startsWith('/') || s.includes('.'));
      try {
        return reply(slideshowPerintah(paths).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .slideshow /path/foto1.jpg /path/foto2.jpg [minimum 2 foto]`);
      }
    }

    case 'framevid': {
      try {
        return reply(framePerintah((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .framevid <path video> [setiap N detik]`);
      }
    }

    case 'audiopotong': {
      try {
        const pathArg = args[0] || '';
        const r = audioPotongPerintah(pathArg, {
          mulaiDetik: args[1] ? parseAngka(args[1]) ?? 0 : 0,
          durasiDetik: args[2] ? parseAngka(args[2]) ?? 60 : 60,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .audiopotong <path audio> [mulai detik] [durasi]`);
      }
    }

    case 'audiotempo': {
      try {
        const pathArg = args[0] || '';
        const r = audioTempoPerintah(pathArg, { tempo: parseAngka(args[1] || '') ?? 1.25 });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .audiotempo <path audio> [tempo 0.5-2.0]`);
      }
    }

    case 'kartugif': {
      try {
        const paths = (text || '').split(/\s+/).filter(Boolean);
        return reply(kartuGifPerintah(paths).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kartugif /path/frame1.png /path/frame2.png`);
      }
    }

    case 'metronom': {
      const bpm = parseAngka(args[0] || '') ?? 100;
      try {
        const r = metronomBuat(bpm, { ketukan: parseAngka(args[1] || '') ?? 4 });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .metronom <bpm 20-300> [ketukan 4]`);
      }
    }

    case 'chord': {
      try {
        return reply(formatChord(chordInfo((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .chord <C|Am|G7|...>`);
      }
    }

    case 'hashtag': {
      try {
        const r = hashtagBuat((text || '').trim(), { platform: 'instagram' });
        return reply(`${r.teks}\n\nBio: .biomedsos <nama> | <minat>`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hashtag <topik>`);
      }
    }

    case 'biomedsos': {
      const [nama, minat] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(bioMedsosBuat({ nama: nama || '', minat: minat || '' }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biomedsos <nama> | <minat>`);
      }
    }

    case 'carousel': {
      const [topik, jumlah] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(carouselRencana({ topik: topik || '', jumlahSlide: jumlah ? parseAngka(jumlah) ?? undefined : undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .carousel <topik> | [jumlah slide 3-10]`);
      }
    }

    case 'ucapanbesar': {
      const [acara, nama, dari] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(ucapanHariBesar(acara || '', { nama: nama || '', dari: dari || '' }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ucapanbesar <idul fitri|natal|kemerdekaan|...> | [untuk] | [dari]`);
      }
    }

    case 'checksum': {
      const isi = (text || '').trim();
      try {
        const r = checksumBuat(Buffer.from(isi, 'utf8'));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .checksum <teks> — hitung SHA-256`);
      }
    }

    default:
      return false;
  }
}
