// Trip & Rumah Hijau — dipisah dari utility.js (modularisasi Wave 14).
import {
  anakChecklist,
  bandaraPanduan,
  berkendaraHujan,
  daurUlangInfo,
  evakuasiPanduan,
  formatHijauStatus,
  galonKalk,
  hijauCekin,
  hijauHapus,
  hijauMulai,
  hijauStatus,
  komposPanduan,
  listrikBanding,
  listrikHemat,
  lpgKalk,
  visaPanduan,
  waktuTempuh,
  jurnalTambah as tripJurnalTambah,
  jurnalList as tripJurnalList,
  jurnalRekap as tripJurnalRekap,
  jurnalHapus as tripJurnalHapus,
  formatJurnalList as formatTripJurnalList,
  formatJurnalRekap as formatTripJurnalRekap,
} from '../../lib/trip2.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= TRIP & RUMAH HIJAU =================
    case 'galon': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator galon khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = galonKalk({
        jumlahOrang: parseAngka(args[0] || '') ?? 0,
        hari: parseAngka(args[1] || '') ?? 7,
      });
      return reply(r.teks);
    }

    case 'lpg': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator LPG khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = lpgKalk({ jumlahOrang: parseAngka(args[0] || '') ?? 4 });
      return reply(r.teks);
    }

    case 'travel': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jurnal perjalanan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [kota, rating, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = tripJurnalTambah(id, {
            kota: kota || '',
            rating: parseAngka(rating || '') ?? 3,
            catatan: catatan.join('|') || undefined,
          });
          return reply(`✍️ Jurnal *${r.kota}* (${r.rating}/5) tersimpan.`);
        }
        if (sub === 'rekap') return reply(formatTripJurnalRekap(tripJurnalRekap(id)));
        if (sub === 'hapus') {
          const r = tripJurnalHapus(id, args[1] || '');
          return reply(`🗑️ Entri #${r.dihapus.id} dihapus. Sisa ${r.sisa} catatan.`);
        }
        const daftar = tripJurnalList(id);
        if (!daftar.length) return reply('Jurnal masih kosong. Tambah: .travel tambah <kota> | <rating 1-5>');
        return reply(formatTripJurnalList(daftar));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jurnal tambah <kota> | <rating> | [catatan]`);
      }
    }

    case 'tempuh': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Estimasi waktu tempuh khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = waktuTempuh({
          km: parseAngka(args[0] || '') ?? 0,
          kecepatan: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
          berangkat: args[2] || undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tempuh <km> [kecepatan] [jam berangkat]`);
      }
    }

    case 'visa': {
      try {
        return reply(visaPanduan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bandara': {
      try {
        return reply(bandaraPanduan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hujan': {
      const jenis = (args[0] || 'motor').toLowerCase();
      try {
        return reply(berkendaraHujan(jenis).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'evakuasi': {
      try {
        return reply(evakuasiPanduan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'listrikhemat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator listrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = listrikHemat({
          perangkat: args[0] || 'perangkat',
          watt: parseAngka(args[1] || '') ?? 0,
          jamPerHari: parseAngka(args[2] || '') ?? 1,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .listrikhemat <perangkat> <watt> <jam/hari>`);
      }
    }

    case 'listrikbanding': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Banding listrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const daftar = (text || '').split(',').map((s) => {
          const [perangkat, watt, jam] = s.trim().split(/[:|]/);
          return { perangkat, watt: parseAngka(watt || '') ?? 0, jamPerHari: parseAngka(jam || '') ?? 1 };
        });
        const r = listrikBanding(daftar);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .listrikbanding AC:900:8, kulkas:100:24`);
      }
    }

    case 'kompos': {
      try {
        return reply(komposPanduan((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'daurulang': {
      try {
        return reply(daurUlangInfo((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hijau': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tantangan aksi hijau khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'mulai') {
          const r = /** @type {Record<string, any>} */ (hijauMulai(id, args.slice(1).join(' ')));
          return reply(`🌱 *${r.label}* dimulai — target ${r.targetHari} hari.\n${r.deskripsi || ''}\n\nCekin tiap hari: .hijau cekin`);
        }
        if (sub === 'cekin') return reply(hijauCekin(id).teks);
        if (sub === 'hapus') {
          hijauHapus(id);
          return reply('🗑️ Tantangan dihapus. Mulai lagi: .hijau mulai <nama>');
        }
        return reply(formatHijauStatus(hijauStatus(id)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hijau mulai <plastik|transport|listrik|kompos|tumbler>`);
      }
    }

    case 'anakchecklist': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist perjalanan anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = anakChecklist({
          usiaAnak: parseAngka(args[0] || '') ?? 5,
          hari: parseAngka(args[1] || '') ?? 3,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .anakchecklist <usia anak> <jumlah hari>`);
      }
    }

    default:
      return false;
  }
}
