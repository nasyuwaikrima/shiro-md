// Tani & ternak — dipisah dari utility.js (modularisasi Wave 14).
import {
  bibitPanduan,
  pupukKalk,
  tanamLuasKalk,
  hidroponikPanduan,
  irigasiKalk,
  ayamKampungPanduan,
  produksiCatat,
  produksiRekap,
  produksiHapus,
  bobotTaksiran,
  ternakHargaKalk,
  ikanBudidaya,
  pakanIkanPanduan,
  pocPanduan,
  mendakiPanduan,
  jalurPendakian,
  kemahChecklist,
  pengamatanCatat,
  pengamatanList,
  pengamatanRekap,
  pengamatanHapus,
} from '../../lib/tani.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    case 'bibit': {
      try {
        return reply(bibitPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pupuk': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator pupuk khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [komoditas, luas, fase] = (text || '').split('|').map((s) => s.trim());
        return reply(pupukKalk({ komoditas: komoditas || '', luasM2: parseAngka(luas || '') ?? 0, fase: fase || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pupuk <komoditas> | <luas m²> | [vegetatif|generatif]`);
      }
    }

    case 'tanamluas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator tanam khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [panjang, lebar, jarak] = (text || '').split('|').map((s) => s.trim());
        return reply(tanamLuasKalk({ panjangM: parseAngka(panjang || '') ?? 0, lebarM: parseAngka(lebar || '') ?? 0, jarakTanam: jarak || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tanamluas <panjang m> | <lebar m> | [jarak 50x50]`);
      }
    }

    case 'hidroponik': {
      try {
        return reply(hidroponikPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'irigasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator irigasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [luas, komoditas, et0] = (text || '').split('|').map((s) => s.trim());
        return reply(irigasiKalk({ luasHa: parseAngka(luas || '') ?? 0, komoditas: komoditas || undefined, et0: et0 ? parseAngka(et0) ?? undefined : undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .irigasi <luas ha> | [komoditas] | [et0 mm/hari]`);
      }
    }

    case 'ayamkampung': {
      try {
        return reply(ayamKampungPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ayamkampung [telur|pedaging|bibit]`);
      }
    }

    case 'produksi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log produksi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (/^\d/.test(sub)) {
          const [telur, susu] = sub.split('|');
          const r = /** @type {Record<string, any>} */ (produksiCatat(id, { telur: parseAngka(telur || '') ?? 0, literSusu: susu ? parseAngka(susu) ?? 0 : 0 }));
          return reply(r.diperbarui ? `🔄 Produksi ${r.tanggal} diperbarui: ${r.telur} telur${r.literSusu ? `, ${r.literSusu} L susu` : ''}.` : `📈 Produksi ${r.tanggal}: ${r.telur} telur${r.literSusu ? `, ${r.literSusu} L susu` : ''} tercatat.`);
        }
        if (sub === 'hapus') {
          produksiHapus(id, args[1] || '');
          return reply('🗑️ Catatan produksi dihapus.');
        }
        const hariRekap = parseAngka(args[1] || '');
        return reply(produksiRekap(id, Number.isFinite(hariRekap) ? hariRekap : 7).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .produksi <telur> [susu L] | rekap [hari] | hapus <YYYY-MM-DD>`);
      }
    }

    case 'ternakharga': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator ternak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [jenis, berat, skema, harga] = (text || '').split('|').map((s) => s.trim());
        const r = ternakHargaKalk({
          jenis: jenis || 'sapi',
          beratKg: parseAngka(berat || '') ?? 0,
          skema: (skema || 'per_kg').toLowerCase(),
          hargaPerKg: harga ? parseAngka(harga) ?? undefined : undefined,
          hargaEkor: harga ? parseAngka(harga) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ternakharga <sapi|kambing|ayam> | <berat kg> | [per_kg|per_ekor] | [harga]\nTaksiran bobot: .bobottaksir <lingkar dada cm> | <panjang badan cm>`);
      }
    }

    case 'bobottaksir': {
      try {
        const [ld, pb, jenis] = (text || '').split('|').map((s) => s.trim());
        return reply(bobotTaksiran({ lingkarDadaCm: parseAngka(ld || '') ?? 0, panjangBadanCm: parseAngka(pb || '') ?? 0, jenis: jenis || 'sapi' }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .bobottaksir <lingkar dada cm> | <panjang badan cm> | [sapi|kambing]`);
      }
    }

    case 'ikanbudidaya': {
      try {
        return reply(ikanBudidaya((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pakanikan': {
      try {
        return reply(pakanIkanPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'poc': {
      try {
        return reply(pocPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'mendaki': {
      try {
        return reply(mendakiPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jalur': {
      try {
        const [gunung, jalur] = (text || '').split('|').map((s) => s.trim());
        return reply(jalurPendakian(gunung || '', jalur || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jalur <gunung> | [jalur]`);
      }
    }

    case 'kemah':
      return reply(kemahChecklist({ hari: parseAngka(args[0] || '') ?? 2, orang: parseAngka(args[1] || '') ?? 4 }).teks);

    case 'pengamatan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log pengamatan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const [jenis, nama, lokasi, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (pengamatanCatat(id, { jenis, nama, lokasi, catatan: catatan.join('|') || undefined }));
          return reply(`🔭 ${r.nama} (${r.jenis}) tercatat di ${r.lokasi} — ${r.tanggal}.`);
        }
        if (sub === 'list') {
          const daftar = pengamatanList(id, sub === 'list' ? undefined : undefined);
          if (!daftar.length) return reply('Log kosong. Catat: .pengamatan catat <burung|tanaman> | <nama> | [lokasi]');
          return reply(`🔭 *Log (${daftar.length})*\n${daftar.map((r) => `◉ #${r.id} ${r.nama} — ${r.jenis} · ${r.lokasi} · ${r.tanggal}`).join('\n')}`);
        }
        if (sub === 'hapus') {
          pengamatanHapus(id, args[1] || '');
          return reply('🗑️ Catatan pengamatan dihapus.');
        }
        return reply(pengamatanRekap(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pengamatan catat <burung|tanaman> | <nama> | [lokasi] | list | rekap | hapus <id>`);
      }
    }

    // ================= HIBURAN (API) =================
    default:
      return false;
  }
}
