// Islam Keluarga (User) — dipisah dari utility.js (modularisasi Wave 14).
import {
  adatNikahDaerah,
  aqiqahPanduan,
  doaMusafir,
  formatTebakSurat,
  hafalHapus,
  hafalMurajaah,
  hafalSet,
  hafalStatus,
  jamakQasharPanduan,
  manasikDzikir,
  pernikahanPanduan,
  prosesiMakna,
  sakinahPanduan,
  sambutanPanitiaBuat,
  sedekahJariyahPanduan,
  tarbiyahPanduan,
  tebaksuratBatal,
  tebaksuratJawab,
  tebaksuratMulai,
  walimahChecklist,
} from '../../lib/islam4.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= ISLAM KELUARGA (USER) =================
    case 'nikahpanduan': {
      try {
        return reply(pernikahanPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nikahpanduan [meminang|akad|pasca]`);
      }
    }

    case 'sakinah': {
      try {
        return reply(sakinahPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sakinah [pagi|makan|tidur|masuk_rumah]`);
      }
    }

    case 'tarbiyah': {
      try {
        return reply(tarbiyahPanduan((text || '').trim().toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tarbiyah <0-3|4-6|7-9|10-12|remaja>`);
      }
    }

    case 'tebaksurat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak surat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(tebaksuratBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        if (/^[abc]$|^[123]$/.test(isi)) {
          const r = /** @type {Record<string, any>} */ (tebaksuratJawab(m.chat, isi));
          if (!r) return reply('Tidak ada kuis aktif. Mulai: .tebaksurat');
          if (r.error) return reply(`❌ ${r.error}`);
          if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Kuis selesai!'}`);
          return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n\n${formatTebakSurat(r.berikutnya)}`);
        }
        return reply(formatTebakSurat(tebaksuratMulai(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'aqiqah': {
      try {
        return reply(aqiqahPanduan((text || '').trim().toLowerCase() || 'putra').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .aqiqah <putra|putri>`);
      }
    }

    case 'walimah': {
      try {
        const r = /** @type {Record<string, any>} */ (walimahChecklist({
          budgetRupiah: parseAngka(args[0] || '') ?? 10000000,
          jumlahTamu: parseAngka(args[1] || '') ?? 100,
        }));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .walimah <budget Rp> <jumlah tamu>`);
      }
    }

    case 'manasikdzikir': {
      try {
        return reply(manasikDzikir((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .manasikdzikir [ihram|tawaf|sai|wukuf]`);
      }
    }

    case 'sedekahjariyah':
      return reply(sedekahJariyahPanduan().teks);

    case 'jamakqashar': {
      try {
        return reply(jamakQasharPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jamakqashar [jamak_taqdim|jamak_takhir|qashar]`);
      }
    }

    case 'doamusafir': {
      try {
        return reply(doaMusafir((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .doamusafir [sebelum|di_jalan|sampai]`);
      }
    }

    case 'adatnikah': {
      try {
        return reply(adatNikahDaerah((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'prosesi': {
      try {
        return reply(prosesiMakna((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sambutan': {
      const [acara, tempat, poin] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(sambutanPanitiaBuat({
          acara: acara || '',
          tempat: tempat || undefined,
          poinTerimaKasih: (poin || '').split(';').map((s) => s.trim()).filter(Boolean),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sambutan <acara> | [tempat] | poin1;poin2`);
      }
    }

    case 'hafalan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tracker hafalan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'set') {
          const [juz, surat, ayat] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const [ayatMulai, ayatSelesai] = (ayat || '').split('-').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (hafalSet(id, {
            juz: parseAngka(juz || '') ?? 30,
            surat: surat || '',
            ayatMulai: parseAngka(ayatMulai || '') ?? 1,
            ayatSelesai: parseAngka(ayatSelesai || '') ?? undefined,
          }));
          return reply(`📖 Target hafalan *${r.surat}* tersimpan. ID: \`${r.id ?? r.targetId ?? ''}\`\nMurajaah: .hafalan murajaah <id>`);
        }
        if (sub === 'murajaah') {
          const r = /** @type {Record<string, any>} */ (hafalMurajaah(id, args[1] || ''));
          return reply(r.teks || `🔁 Murajaah tercatat. Streak: ${r.streak ?? 1}`);
        }
        if (sub === 'hapus') {
          hafalHapus(id, args[1] || '');
          return reply('🗑️ Target hafalan dihapus.');
        }
        return reply(hafalStatus(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hafalan set <juz> | <surat> | <ayat mulai-akhir> | murajaah <id> | status | hapus <id>`);
      }
    }

    default:
      return false;
  }
}
