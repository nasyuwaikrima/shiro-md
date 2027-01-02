// Keuangan Pribadi — dipisah dari utility.js (modularisasi fase 3).
import { asuransiJiwa, budgetCek, budgeting, danaDarurat, dendaPajak, formatAsuransiJiwa, formatBudgetCek, formatBudgeting, formatDanaDarurat, formatDendaPajak, formatKreditKartu, formatNikah, formatPensiun, formatRenovasi, formatRumahBiaya, kreditKartu, nikahHitung, pensiunHitung, renovasiHitung, rumahBiaya } from '../../lib/dana.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
// ================= KEUANGAN PRIBADI =================
    case 'renovasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Estimasi renovasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const luas = parseAngka(args[0]) ?? 0;
      const tingkat = (args[1] || '').toLowerCase();
      const item = args.slice(2).join(' ').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
        const [nama, biaya] = s.split(':').map((x) => x.trim());
        return { nama, biaya: parseAngka(biaya) ?? 0 };
      });
      try {
        return reply(formatRenovasi(renovasiHitung({ luasM2: luas, tingkat, item: item.length ? item : undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'budget': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Rencana anggaran khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'cek') {
          return reply(formatBudgetCek(budgetCek({ penghasilan: parseAngka(args[1]) ?? 0, kebutuhanNyata: parseAngka(args[2]) ?? 0 })));
        }
        return reply(formatBudgeting(budgeting({
          penghasilan: parseAngka(args[0]) ?? 0,
          kebutuhanPersen: args[1] ? parseAngka(args[1]) : undefined,
          tabunganPersen: args[2] ? parseAngka(args[2]) : undefined,
          hiburanPersen: args[3] ? parseAngka(args[3]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'danadarurat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Dana darurat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatDanaDarurat(danaDarurat({
          pengeluaranBulanan: parseAngka(args[0]) ?? 0,
          statusKerja: args[1] || 'karyawan',
          sudahTerkumpul: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'asuransijiwa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Asuransi jiwa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatAsuransiJiwa(asuransiJiwa({
          penghasilanTahunan: parseAngka(args[0]) ?? 0,
          tanggungan: args[1] ? parseAngka(args[1]) : undefined,
          utang: args[2] ? parseAngka(args[2]) : undefined,
          dana: args[3] ? parseAngka(args[3]) : undefined,
          umur: args[4] ? parseAngka(args[4]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dendapajak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Denda pajak kendaraan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatDendaPajak(dendaPajak({ pokokPajak: parseAngka(args[0]) ?? 0, hariTelat: parseAngka(args[1]) ?? 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kreditkartu': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Bunga kartu kredit khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatKreditKartu(kreditKartu({
          tagihan: parseAngka(args[0]) ?? 0,
          bungaPersen: args[1] ? parseAngka(args[1]) : undefined,
          hariTelat: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'nikah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Estimasi biaya pernikahan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatNikah(nikahHitung({
          paket: args[0] || 'standar',
          undangan: args[1] ? parseAngka(args[1]) : undefined,
          mahar: args[2] ? parseAngka(args[2]) : undefined,
          konsep: args[3] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pensiun': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi pensiun khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPensiun(pensiunHitung({
          umurSekarang: parseAngka(args[0]) ?? 0,
          umurPensiun: parseAngka(args[1]) ?? 0,
          pengeluaranBulanan: parseAngka(args[2]) ?? 0,
          inflasiPersen: args[3] ? parseAngka(args[3]) : undefined,
          returnPersen: args[4] ? parseAngka(args[4]) : undefined,
          sudahTerkumpul: args[5] ? parseAngka(args[5]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rumahbiaya': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Biaya jual/beli rumah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatRumahBiaya(rumahBiaya({
          harga: parseAngka(args[0]) ?? 0,
          jualBeli: args[1] || 'beli',
          tahunPunya: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

        default:
      return false;
  }
}
