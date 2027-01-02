// Toko Online 2 — dipisah dari utility.js (modularisasi fase 3).
import { parseAngka } from '../../lib/premium-calc.js';
import { afiliasiBuat, afiliasiLink, biayaIklanKalk, deskripsiTokoTemplate, domainIde, emailFollowup, faqTemplate, langgananKalk, livesellingSkrip, luncurChecklist, packingKalk, patuhChecklist, privasiBuat, refundKalk, roasKalk, syaratKetentuanBuat } from '../../lib/toko2.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
// ================= TOKO ONLINE 2 =================
    case 'domain': {
      try {
        return reply(domainIde((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .domain <kata kunci usaha>`);
      }
    }

    case 'roas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator ROAS khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = roasKalk({
          omzetIklan: parseAngka(args[0] || '') ?? 0,
          biayaIklan: parseAngka(args[1] || '') ?? 0,
          hppPersen: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
          targetRoaS: args[3] ? parseAngka(args[3]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .roas <omzet dari iklan> <biaya iklan> [hpp%] [target ROAS]`);
      }
    }

    case 'budgetiklan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator budget iklan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = biayaIklanKalk({
          targetOmzet: parseAngka(args[0] || '') ?? 0,
          roasTarget: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .budgetiklan <target omzet> [roas target]`);
      }
    }

    case 'biayapacking': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator packing khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = packingKalk({
          jumlahOrder: parseAngka(args[0] || '') ?? 0,
          biayaKemasanPerOrder: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
          labelPerOrder: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biayapacking <jumlah order> [kemasan/order] [label/order]`);
      }
    }

    case 'deskripsitoko': {
      const [nama, jenis, keunggulan] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(deskripsiTokoTemplate({
          namaToko: nama || '',
          jenisUsaha: jenis || undefined,
          keunggulan: (keunggulan || '').split(';').map((s) => s.trim()).filter(Boolean),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .deskripsitoko <nama toko> | <jenis usaha> | keunggulan1;keunggulan2`);
      }
    }

    case 'sk': {
      const [nama, kategori] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(syaratKetentuanBuat({ namaToko: nama || '', kategoriUsaha: kategori || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sk <nama toko> | [kategori usaha]`);
      }
    }

    case 'privasi': {
      try {
        return reply(privasiBuat({ namaToko: (text || '').trim() }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .privasi <nama toko>`);
      }
    }

    case 'luncur': {
      try {
        return reply(luncurChecklist((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .luncur [ebook|kursus|template|aplikasi]`);
      }
    }

    case 'hargalangganan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Perencana langganan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = langgananKalk({
          biayaBulanan: parseAngka(args[0] || '') ?? 0,
          targetMember: parseAngka(args[1] || '') ?? 0,
          diskonTahunanPersen: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargalangganan <biaya bulanan> <target member> [diskon tahunan %]`);
      }
    }

    case 'refund': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator refund khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = refundKalk({
          hargaBarang: parseAngka(args[0] || '') ?? 0,
          jenis: (args[1] || 'retur').toLowerCase(),
          penanggung: (args[2] || 'penjual').toLowerCase(),
          biayaKirim: args[3] ? parseAngka(args[3]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .refund <harga barang> <retur|rusak|salah_kirim|dibatalkan> [penjual|pembeli] [ongkir]`);
      }
    }

    case 'followup': {
      try {
        const r = emailFollowup({
          produk: args[0] || '',
          harga: parseAngka(args[1] || '') ?? 0,
          namaPembeli: args.slice(2).join(' ') || undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .followup <produk> <harga> [nama pembeli]`);
      }
    }

    case 'liveselling': {
      try {
        const r = livesellingSkrip({
          produk: args[0] || '',
          harga: parseAngka(args[1] || '') ?? 0,
          stok: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
          platform: args[3] || undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .liveselling <produk> <harga> [stok] [platform]`);
      }
    }

    case 'patuh':
      return reply(patuhChecklist().teks);

    case 'faqtemplate': {
      const [nama, jenis] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(faqTemplate({ namaToko: nama || '', jenisUsaha: jenis || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .faqtemplate <nama toko> | [jenis usaha]`);
      }
    }

    case 'afiliasi': {
      try {
        const r = afiliasiBuat({
          nama: args[0] || '',
          panjang: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
        });
        return reply(r.teks || `🏷️ Kode afiliasi: *${r.kode}*`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .afiliasi <nama> [panjang 4-12]`);
      }
    }

    case 'afiliasilink': {
      try {
        const r = afiliasiLink({ baseUrl: args[0] || '', kode: args[1] || '', produk: args.slice(2).join(' ') || undefined });
        return reply(r.teks || `🔗 ${r.url}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .afiliasilink <url toko> <kode> [produk]`);
      }
    }

        default:
      return false;
  }
}
