// Investasi & Utang Cerdas — dipisah dari utility.js (modularisasi fase 3).
import { dcaSimulasi, dividenHitung, emasHitung, emasSimulasi, formatDca, formatDividen, formatEmas, formatInflasi, formatJurnal, formatKur, formatLunasin, formatNetWorth, formatRr, formatSbn, formatSizing, inflasiNilai, jurnalBersih, jurnalCatat, jurnalRekap, kurSimulasi, netWorth, passiveIncome, pelunasanUtang, positionSizing, riskReward, sbnSimulasi, sbnYield } from '../../lib/investasi.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
// ================= INVESTASI & UTANG CERDAS =================
    case 'dividen': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator dividen khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        if ((args[0] || '') === 'target') {
          const h = passiveIncome({ targetBulanan: p[1] || 0, yieldPersen: p[2] || 0 });
          return reply(
            `🎯 *Passive Income*\n◉ Target : Rp ${h.perTahun ? Math.round(h.perTahun / 12).toLocaleString('id-ID') : p[1]} / bulan\n◉ Yield  : ${p[2]}%/tahun\n◉ Modal dibutuhkan: Rp ${h.modalDibutuhkan.toLocaleString('id-ID')}\n\n_Edukasi — yield bukan jaminan._`,
          );
        }
        return reply(formatDividen(dividenHitung({ modal: p[0] || 0, yieldPersen: p[1] || 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sbn': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator SBN khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const p = (sub === 'sim' ? args.slice(1) : args).map((s) => parseAngka(s) ?? 0);
      try {
        if (sub === 'sim') {
          return reply(formatSbn(sbnSimulasi({ modal: p[0] || 0, kuponPersen: p[1] || 0, tahun: p[2] || 0 })));
        }
        return reply(formatSbn(sbnYield({ nominal: p[0] || 0, kuponPersen: p[1] || 0, tenorTahun: p[2] || 0, hargaBeli: p[3] || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dca': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi DCA khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatDca(dcaSimulasi({ setoranBulanan: p[0] || 0, bulan: p[1] || 0, hargaAwal: p[2] || 0, hargaAkhir: p[3] || 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Risk/reward khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatRr(riskReward({ entry: p[0] || 0, stop: p[1] || 0, target: p[2] || 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jurnal': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jurnal trading khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'catat') {
          const r = jurnalCatat(id, {
            aset: args[1] || '',
            arah: (args[2] || '').toLowerCase(),
            masuk: parseAngka(args[3]) ?? 0,
            keluar: parseAngka(args[4]) ?? 0,
            lot: args[5] ? parseAngka(args[5]) : undefined,
            catatan: args[6] || undefined,
          });
          return reply(`📓 *Tercatat ${r.id}* — ${r.hasil.toUpperCase()} ${r.profit >= 0 ? '+' : ''}Rp ${r.profit.toLocaleString('id-ID')}`);
        }
        if (sub === 'bersih') {
          return reply(jurnalBersih(id) ? '🗑️ Jurnal dibersihkan.' : 'Jurnal sudah kosong.');
        }
        return reply(formatJurnal(jurnalRekap(id)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sizing': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Position sizing khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        const h = p.length >= 4
          ? positionSizing({ modal: p[0], risikoPersen: p[1], entry: p[2], stop: p[3] })
          : positionSizing({ modal: p[0], entry: p[1], stop: p[2] });
        return reply(formatSizing(h));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'emas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator emas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        if (sub === 'sim') {
          const sim = emasSimulasi({ gram: p[1] || 0, hargaSekarang: p[2] || 0, targetHarga: p[3] || 0, tahun: p[4] || undefined });
          return reply(`🥇 *Simulasi Emas*\n◉ Sekarang : Rp ${sim.nilaiSekarang.toLocaleString('id-ID')}\n◉ Target   : Rp ${sim.nilaiTarget.toLocaleString('id-ID')}\n◉ Kenaikan : ${sim.kenaikanPersen}% (${sim.perTahunPersen}%/tahun)`);
        }
        const hitung = /^\d/.test(args[0] || '')
          ? emasHitung({ gramBeli: p[0], hargaGram: p[1] || 0 })
          : emasHitung({ budget: p[1] || 0, hargaGram: p[2] || 0 });
        return reply(formatEmas(hitung));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'lunasin': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Strategi pelunasan utang khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const metode = (args[0] || '').toLowerCase();
      const ekstra = parseAngka(args[1]) ?? 0;
      const fields = args.slice(2).join(' ').split(';').map((s) => s.trim()).filter(Boolean);
      const utang = [];
      for (let i = 0; i + 3 < fields.length || (i < fields.length && utang.length === 0); i += 4) {
        utang.push({
          nama: fields[i],
          sisa: parseAngka(fields[i + 1]) ?? 0,
          bungaPersen: parseAngka(fields[i + 2]) ?? 0,
          angsuranMin: parseAngka(fields[i + 3]) ?? 0,
        });
      }
      try {
        return reply(formatLunasin(pelunasanUtang({ utang, ekstraBulanan: ekstra, metode })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'inflasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator inflasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatInflasi(inflasiNilai({ nominal: p[0] || 0, tahunLalu: p[1] || 0, inflasiPersen: p[2] || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'networth': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Hitung kekayaan bersih khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      const parseItem = (bag) => {
        const f = bag.split(';').map((s) => s.trim()).filter(Boolean);
        const out = [];
        for (let i = 0; i + 1 < f.length; i += 2) {
          out.push({ nama: f[i], nilai: parseAngka(f[i + 1]) ?? 0 });
        }
        return out;
      };
      try {
        const asetBag = isi.match(/aset ([^h]+?)(?=\s*hutang|$)/i)?.[1] || '';
        const hutangBag = isi.match(/hutang (.+)$/i)?.[1] || '';
        return reply(formatNetWorth(netWorth({ aset: parseItem(asetBag), hutang: parseItem(hutangBag) })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi KUR khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        const h = p.length >= 3
          ? kurSimulasi({ pokok: p[0], bungaPersen: p[1], tenorBulan: p[2] })
          : kurSimulasi({ pokok: p[0], tenorBulan: p[1] });
        return reply(formatKur(h));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

        default:
      return false;
  }
}
