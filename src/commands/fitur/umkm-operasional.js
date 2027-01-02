// Umkm Operasional — dipisah dari utility.js (modularisasi fase 3).
import { parseAngka } from '../../lib/premium-calc.js';
import { bazarChecklist, bundlingHitung, deskripsiProduk, formatBazarChecklist, formatBundling, formatDeskripsiProduk, formatKomplain, formatKontrak, formatOngkirVolumetrik, formatPromoRamadan, formatSuratJalan, komplainTemplate, kontrakFreelance, ongkirVolumetrik, promoRamadan, returCatat, returHapus, returRekap, suratJalan } from '../../lib/umkm3.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
// ================= UMKM OPERASIONAL =================
    case 'deskripsi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator deskripsi produk khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, fiturRaw, kategori, gaya] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatDeskripsiProduk(deskripsiProduk({
          nama: nama || '',
          fitur: (fiturRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
          kategori: kategori || undefined,
          gaya: gaya || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ongkir': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ongkir volumetrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatOngkirVolumetrik(ongkirVolumetrik({
          panjangCm: p[0] || 0,
          lebarCm: p[1] || 0,
          tinggiCm: p[2] || 0,
          beratKg: p[3] || 0,
          tarifPerKg: p[4] || undefined,
          minKg: p[5] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'komplain': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template komplain khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatKomplain(komplainTemplate((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kontrak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kontrak freelance khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const f = (text || '').trim().split('|').map((s) => s.trim());
      // Field ke-6 bisa berupa dp% atau langsung tenggat (YYYY-MM-DD).
      const tanggalIdx = f.findIndex((s, i) => i >= 5 && /^\d{4}-\d{2}-\d{2}$/.test(s));
      const tenggat = tanggalIdx >= 0 ? f[tanggalIdx] : f[5];
      const dp = tanggalIdx > 5 ? f[5] : undefined;
      const hak = tanggalIdx >= 0 ? f[tanggalIdx + 1] : f[7];
      try {
        return reply(formatKontrak(kontrakFreelance({
          pekerja: f[0],
          pemberi: f[1],
          jenisPekerjaan: f[2],
          nilai: parseAngka(f[3]) ?? 0,
          termin: f[4] || undefined,
          dpPersen: dp ? parseAngka(dp) : undefined,
          tenggat: tenggat || '',
          hakCipta: hak || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'suratjalan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat jalan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [penerima, itemsRaw, pengirim, kendaraan] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatSuratJalan(suratJalan({
          penerima: penerima || '',
          items: (itemsRaw || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
            const [nama, qty] = s.split(':').map((x) => x.trim());
            return { nama, qty: parseAngka(qty) ?? 1 };
          }),
          pengirim: pengirim || undefined,
          kendaraan: kendaraan || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bazar': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist bazar khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatBazarChecklist(bazarChecklist({
          hariSisa: parseAngka(args[0]) ?? 0,
          jenis: args[1] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ramadan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender promo Ramadan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPromoRamadan(promoRamadan({ jenisUsaha: (text || '').trim() || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bundling': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator bundling khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [itemsRaw, diskon, ongkir, gratis] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatBundling(bundlingHitung({
          items: (itemsRaw || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
            const [nama, harga] = s.split(':').map((x) => x.trim());
            return { nama, harga: parseAngka(harga) ?? 0 };
          }),
          diskonPersen: diskon ? parseAngka(diskon) : undefined,
          ongkir: ongkir ? parseAngka(ongkir) : undefined,
          gratisOngkir: gratis ? /gratis|ya|true/i.test(gratis) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'retur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat retur khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'catat') {
          const [produk, jumlah, alasan, tindakan] = args.slice(1).join(' ').split(':').map((s) => s.trim());
          const r = returCatat(m.chat, {
            produk,
            jumlah: parseAngka(jumlah) ?? 1,
            alasan: alasan || 'lain',
            tindakan: tindakan || 'ganti',
          });
          return reply(`↩️ Retur \`${r.ref}\` — *${r.produk}* × ${r.jumlah} (${r.alasan} → ${r.tindakan})`);
        }
        if (sub === 'hapus') {
          return reply(returHapus(m.chat, args[1] || '') ? 'Retur dihapus.' : 'Tidak ditemukan.');
        }
        const r = returRekap(m.chat);
        if (!r.jumlahCatatan) return reply('Belum ada retur.\nCatat: .retur catat <produk>:<jumlah>:<alasan>:<tindakan>');
        return reply(
          `↩️ *Rekap retur*\n◉ Catatan: ${r.jumlahCatatan} · unit: ${r.totalUnit}\n` +
            `◉ Per alasan: ${Object.entries(r.perAlasan).map(([k, v]) => `${k} ${v}`).join(', ')}\n` +
            `◉ Per tindakan: ${Object.entries(r.perTindakan).map(([k, v]) => `${k} ${v}`).join(', ')}${r.produkTerbanyak ? `\n◉ Terbanyak: ${r.produkTerbanyak}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

        default:
      return false;
  }
}
