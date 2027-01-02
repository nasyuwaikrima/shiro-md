// Keuangan Syariah — dipisah dari utility.js (modularisasi Wave 14).
import {
  biayaSekolah,
  formatInvestRekap,
  formatSedekahProgres,
  formatZakatRekap,
  investSyariahHapus,
  investSyariahRekap,
  investSyariahTambah,
  mudharabahSim,
  murabahahKalk,
  nafkahKalk,
  pendidikanTabung,
  qurbanKalk,
  ribaChecklist,
  sedekahCatat,
  sedekahHapus,
  sedekahProgres,
  sedekahTarget,
  wasiatCek,
  zakatCatat,
  zakatHapus,
  zakatRekap,
  zakatTani,
  zakatTernak,
} from '../../lib/syariah.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= KEUANGAN SYARIAH =================
    case 'murabahah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator murabahah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = murabahahKalk({
          harga: parseAngka(args[0] || '') ?? 0,
          uangMuka: parseAngka(args[1] || '') ?? 0,
          marginPersen: parseAngka(args[2] || '') ?? 0,
          tenor: parseAngka(args[3] || '') ?? 12,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .murabahah <harga> <uang muka> <margin%> <tenor bulan>`);
      }
    }

    case 'mudharabah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi mudharabah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = mudharabahSim({
          modal: parseAngka(args[0] || '') ?? 0,
          nisbahInvestorPersen: parseAngka(args[1] || '') ?? 0,
          laba: parseAngka(args[2] || '') ?? 0,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .mudharabah <modal> <nisbah investor %> <laba>`);
      }
    }

    case 'zakattani': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator zakat tani khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = zakatTani({
          jenis: (args[0] || 'padi').toLowerCase(),
          hasilPanenKg: parseAngka(args[1] || '') ?? 0,
          irigasi: (args[2] || 'hujan').toLowerCase(),
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .zakattani <padi|jagung|lainnya> <hasil kg> <hujan|biaya>`);
      }
    }

    case 'zakatternak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator zakat ternak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = zakatTernak({ jenis: (args[0] || 'kambing').toLowerCase(), jumlah: parseAngka(args[1] || '') ?? 0 });
        return reply(r.teks || (r.wajib ? `Wajib zakat: ${r.jumlahZakat} ${r.jenisZakat}.` : `${r.ket}`));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .zakatternak <kambing|sapi|unta> <jumlah>`);
      }
    }

    case 'zakatku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat zakat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const catatan = args.slice(3).join(' ');
          const r = zakatCatat(id, {
            jenis: (args[1] || 'zakat').toLowerCase(),
            jumlahRupiah: parseAngka(args[2] || '') ?? 0,
            catatan: catatan || undefined,
          });
          return reply(`🕌 ${r.jenis} Rp ${Number(r.jumlahRupiah).toLocaleString('id-ID')} tercatat.`);
        }
        if (sub === 'hapus') {
          zakatHapus(id, args[1] || '');
          return reply('🗑️ Entri zakat dihapus.');
        }
        return reply(formatZakatRekap(zakatRekap(id, args[1] ? parseAngka(args[1]) : undefined)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .zakatku catat <zakat|sedekah|fidyah|fitrah> <nominal> | rekap [tahun] | hapus <id>`);
      }
    }

    case 'wasiat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator wasiat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = wasiatCek({
          harta: parseAngka(args[0] || '') ?? 0,
          wasiatRupiah: parseAngka(args[1] || '') ?? 0,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wasiat <total harta> <nominal wasiat>`);
      }
    }

    case 'qurban': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator qurban khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const ambil = (kunci, def) => {
          const i = args.indexOf(kunci);
          return i >= 0 && args[i + 1] ? parseAngka(args[i + 1]) ?? def : def;
        };
        const r = qurbanKalk({
          jumlahKambing: ambil('kambing', 0),
          jumlahSapi: ambil('sapi', 0),
          hargaKambing: ambil('hargakambing', undefined),
          hargaSapi: ambil('hargasapi', undefined),
          patunganOrangSapi: ambil('patungan', undefined),
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .qurban [kambing N] [sapi N] [hargakambing N] [hargasapi N] [patungan N]`);
      }
    }

    case 'sedekahku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat sedekah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'progres').toLowerCase();
      try {
        if (sub === 'target') {
          sedekahTarget(id, parseAngka(args[1] || '') ?? 0);
          return reply(`🎯 Target sedekah bulan ini: Rp ${Number(parseAngka(args[1] || '') ?? 0).toLocaleString('id-ID')}`);
        }
        if (sub === 'catat') {
          const r = sedekahCatat(id, parseAngka(args[1] || '') ?? 0, args[2] || 'rutin');
          return reply(`🤲 Sedekah Rp ${Number(r.rupiah).toLocaleString('id-ID')} tercatat.`);
        }
        if (sub === 'hapus') {
          sedekahHapus(id, args[1] || '');
          return reply('🗑️ Entri sedekah dihapus.');
        }
        return reply(formatSedekahProgres(sedekahProgres(id)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sedekahku target <nominal> | catat <nominal> [rutin|jariyah|darurat] | hapus <id>`);
      }
    }

    case 'investsyariah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat investasi syariah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'rekap') return reply(formatInvestRekap(investSyariahRekap(id)));
        if (sub === 'hapus') {
          investSyariahHapus(id, args[1] || '');
          return reply('🗑️ Entri investasi dihapus.');
        }
        if (/^(sbn|emas|reksadana|sahamsyariah)$/.test(sub)) {
          investSyariahTambah(id, { instrumen: sub, nominal: parseAngka(args[1] || '') ?? 0 });
          return reply(`📈 ${sub} Rp ${Number(parseAngka(args[1] || '') ?? 0).toLocaleString('id-ID')} tercatat.`);
        }
        return reply('Format: .investsyariah <sbn|emas|reksadana|sahamsyariah> <nominal> | rekap | hapus <id>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ribacek': {
      return reply(ribaChecklist());
    }

    case 'tabungankuliah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator tabungan pendidikan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = pendidikanTabung({
          usiaAnak: parseAngka(args[0] || '') ?? 0,
          biayaTahunanSekarang: parseAngka(args[1] || '') ?? 0,
          usiaKuliah: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tabungankuliah <usia anak> <biaya kuliah/tahun> [usia kuliah]`);
      }
    }

    case 'nafkah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator nafkah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const penghasilan = parseAngka(args[0] || '') ?? 0;
        const komponen = args.slice(1).map((a) => {
          const [nama, persen] = a.split('=');
          return { nama, persen: parseAngka(persen || '') ?? 0 };
        });
        const r = nafkahKalk({ penghasilan, komponen });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nafkah <penghasilan> <makan=40> <tabungan=20> ...`);
      }
    }

    case 'biayasekolah': {
      try {
        const r = biayaSekolah({
          jenjang: (args[0] || 'sd').toLowerCase(),
          jenis: (args[1] || 'negeri').toLowerCase(),
          kota: (args[2] || 'provinsi').toLowerCase(),
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biayasekolah <tk|sd|smp|sma|sma-swasta> [negeri|swasta] [provinsi|ibu_kota]`);
      }
    }

    default:
      return false;
  }
}
