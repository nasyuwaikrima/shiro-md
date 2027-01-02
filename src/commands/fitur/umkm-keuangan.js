// Umkm Keuangan — dipisah dari utility.js (modularisasi fase 3).
import { parseAngka } from '../../lib/premium-calc.js';
import { bungaEfektif, crmAdd, crmCari, crmInfo, crmOrder, crmTop, formatBungaEfektif, formatCrmCari, formatCrmInfo, formatCrmTop, formatKartuKredit, formatKomisi, formatKomisiSimulasi, formatLoyalTop, formatLoyalitas, formatPajakSaham, formatPolis, formatPolisTotal, kartuAdd, kartuHapus, kartuList, kartuUpdate, komisiHitung, komisiSimulasi, loyalAdd, loyalBeli, loyalTop, loyalTukar, pajakSaham, polisAdd, polisKlaim, polisKlaimStatus, polisList, polisTotal } from '../../lib/umkm2.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
// ================= UMKM KEUANGAN =================
    case 'sahamtax': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pajak jual saham khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPajakSaham(pajakSaham({
          hargaBeli: parseAngka(args[0]) ?? 0,
          hargaJual: parseAngka(args[1]) ?? 0,
          lot: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'polis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat polis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = polisAdd(id, {
            jenis: args[1] || '',
            premi: parseAngka(args[2]) ?? 0,
            tagihHari: parseAngka(args[3]) ?? 0,
            perusahaan: args[4] || undefined,
          });
          return reply(`📋 *Polis ${r.jenis}* — Rp ${r.premi.toLocaleString('id-ID')}/bln, tagih tgl ${r.tagihHari}\nID: \`${r.ref}\``);
        }
        if (sub === 'klaim') {
          const r = polisKlaim(id, args[1] || '', {
            jumlah: parseAngka(args[2]) ?? 0,
            kronologi: args.slice(3).join(' '),
          });
          return reply(`🧾 Klaim \`${r.ref}\` diajukan: Rp ${r.jumlah.toLocaleString('id-ID')} — status *${r.status}*`);
        }
        if (sub === 'status') {
          const r = polisKlaimStatus(id, args[1] || '', (args[2] || '').toLowerCase());
          return reply(`🧾 Klaim \`${r.ref}\` → *${r.status}*`);
        }
        if (sub === 'total') return reply(formatPolisTotal(polisTotal(id)));
        const list = polisList(id);
        return reply(list.length ? formatPolis(list) : 'Belum ada polis.\nAdd: .polis add <jiwa|kesehatan|kendaraan|properti> <premi> <tgl tagih 1-28>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pinjol': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek bunga pinjol khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const p = (sub === 'flat' ? args.slice(1) : args).map((s) => parseAngka(s) ?? 0);
      try {
        const h = sub === 'flat'
          ? bungaEfektif({ flat: p[0] || 0, pokok: p[1] || undefined })
          : bungaEfektif({ bungaHarian: p[0] || 0, pokok: p[1] || undefined, tenorHari: p[2] || undefined });
        return reply(formatBungaEfektif(h));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kartuku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat kartu kredit khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = kartuAdd(id, {
            nama: args[1] || '',
            tagihHari: parseAngka(args[2]) ?? 0,
            limit: args[3] ? parseAngka(args[3]) : undefined,
            totalTagihan: args[4] ? parseAngka(args[4]) : undefined,
          });
          return reply(`💳 *Kartu ${r.nama}* — tagih tgl ${r.tagihHari}\nID: \`${r.ref}\``);
        }
        if (sub === 'update') {
          const r = kartuUpdate(id, args[1] || '', parseAngka(args[2]) ?? 0);
          return reply(`💳 *${r.nama}* tagihan kini Rp ${(r.totalTagihan ?? 0).toLocaleString('id-ID')}`);
        }
        if (sub === 'hapus') {
          return reply(kartuHapus(id, args[1] || '') ? 'Kartu dihapus.' : 'Tidak ditemukan. Lihat: .kartuku list');
        }
        const list = kartuList(id);
        return reply(list.length ? formatKartuKredit(list) : 'Belum ada kartu.\nAdd: .kartuku add <nama> <tgl tagih 1-28>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'crm': {
      if (!isPremium) {
        await alert.premiumAlert(
          'CRM mini khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = crmAdd(id, { nama: args[1] || '', hp: args[2] || undefined, catatan: args.slice(3).join(' ') || undefined });
          return reply(`🤝 *Pelanggan ${r.nama}* terdaftar.`);
        }
        if (sub === 'order') {
          const r = crmOrder(id, args[1] || '', { item: args[2] || '', nilai: parseAngka(args[3]) ?? 0 });
          return reply(`🛍️ Order \`${r.id}\` untuk *${r.nama}* — Rp ${r.nilai.toLocaleString('id-ID')}`);
        }
        if (sub === 'top') return reply(formatCrmTop(crmTop(id, parseAngka(args[1]) ?? 5)));
        if (sub === 'cari') return reply(formatCrmCari(crmCari(id, args[1] || '')));
        return reply(formatCrmInfo(crmInfo(id, args[1] || '')));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'loyal': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Program loyalitas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'beli') {
          const r = loyalBeli(m.chat, (args[1] || '').replace(/[^0-9]/g, ''), parseAngka(args[2]) ?? 0);
          return reply(`⭐ ${r.nomor}: +${r.poinDidapat} poin → saldo ${r.poin} (${r.tier})`);
        }
        if (sub === 'tukar') {
          const r = loyalTukar(m.chat, (args[1] || '').replace(/[^0-9]/g, ''), parseAngka(args[2]) ?? 0);
          return reply(`🎁 ${r.nomor}: -${r.poinDipakai} poin → saldo ${r.poin} (${r.tier})`);
        }
        if (sub === 'top') return reply(formatLoyalTop(loyalTop(m.chat, parseAngka(args[1]) ?? 5)));
        const r = loyalAdd(m.chat, (args[0] || '').replace(/[^0-9]/g, ''));
        return reply(formatLoyalitas(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'komisi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator komisi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'sim') {
          const p = args.slice(1).map((s) => parseAngka(s) ?? 0);
          return reply(formatKomisiSimulasi(komisiSimulasi({ omzetA: p[0] || 0, omzetB: p[1] || 0, komisiPersen: p[2] || 0 })));
        }
        const omzet = parseAngka(args[0]) ?? 0;
        const persen = parseAngka(args[1]) ?? 0;
        const tierRaw = args.slice(2).join(' ');
        const tierBonus = tierRaw
          ? tierRaw.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
              const [min, bonus] = s.split(':').map((x) => x.trim());
              return { min: parseAngka(min) ?? 0, bonus: parseAngka(bonus) ?? 0 };
            })
          : undefined;
        return reply(formatKomisi(komisiHitung({ omzet, komisiPersen: persen, tierBonus })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

        default:
      return false;
  }
}
