// Umkm & Jualan — dipisah dari utility.js (modularisasi fase 3).
import { parseAngka } from '../../lib/premium-calc.js';
import { styleContext } from '../../lib/style.js';
import { bepHitung, captionPromo, csTemplate, emailPenawaran, formatBep, formatCaption, formatCs, formatEmailPenawaran, formatKontenKalender, formatLangganan, formatLanggananTotal, formatNamaUsaha, formatOmzetTarget, formatResellerProfit, formatSop, katalogPdf, kontenKalender, langgananAdd, langgananHapus, langgananList, langgananTotal, namaUsaha, omzetTarget, posterDiskon, resellerProfit, sopTemplate, waLink } from '../../lib/umkm.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
// ================= UMKM & JUALAN =================
    case 'reseller': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator reseller khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatResellerProfit(resellerProfit({
          hargaJual: p[0] || 0,
          hpp: p[1] || 0,
          ongkirMasuk: p[2] || undefined,
          ongkirKeluar: p[3] || undefined,
          feePersen: p[4] || undefined,
          jumlah: p[5] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'langganan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat langganan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const [nama, harga, tgl] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = langgananAdd(id, { nama, harga: parseAngka(harga) ?? 0, tanggalTagih: parseAngka(tgl) ?? 0 });
          return reply(`📌 *Langganan ${r.nama}* — Rp ${r.harga.toLocaleString('id-ID')} / tgl ${r.tanggalTagih}\nID: \`${r.ref}\``);
        }
        if (sub === 'hapus') {
          return reply(langgananHapus(id, args[1] || '') ? 'Langganan dihapus.' : 'Tidak ditemukan. Lihat: .langganan list');
        }
        if (sub === 'total') {
          return reply(formatLanggananTotal(langgananTotal(id)));
        }
        const list = langgananList(id);
        return reply(list.length ? formatLangganan(list) : 'Belum ada langganan.\nAdd: .langganan add <nama>|<harga>|<tgl 1-28>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'caption': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator caption khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [produk, harga, promo, gaya] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const r = captionPromo({
          produk,
          harga: harga ? parseAngka(harga) : undefined,
          promo: promo || undefined,
          gaya: gaya || undefined,
        });
        return reply(formatCaption(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'namausaha': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ide nama usaha khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [tema, jenis] = (text || '').trim().split(/\s+/);
      try {
        return reply(formatNamaUsaha(namaUsaha(tema || '', jenis || undefined)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'katalogpdf': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Katalog PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const toko = args[0] || 'Katalog Produk';
      const items = (text || '').trim().split('\n')
        .map((s) => s.trim())
        .filter((s) => s.includes('|'))
        .map((s) => {
          const [nama, harga, desk] = s.split('|').map((x) => x.trim());
          return { nama, harga: parseAngka(harga) || 0, desk: desk || undefined };
        });
      if (!items.length) {
        return reply('Format: .katalogpdf [nama toko] lalu baris <nama>|<harga>|[deskripsi]\nContoh:\n.katalogpdf Toko Ibu\nSeragam sekolah|85000|Lengkap set');
      }
      try {
        const pdf = await katalogPdf(items, { toko });
        await sock.sendMessage(
          m.chat,
          { document: Buffer.from(pdf), fileName: `katalog-${Date.now()}.pdf`, mimetype: 'application/pdf', contextInfo: styleContext() },
          { quoted: m },
        );
        return reply(`📚 Katalog ${items.length} produk terkirim.`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'posterdiskon': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Poster diskon khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, diskon, warna, toko] = (text || '').trim().split('|').map((s) => s.trim());
      if (!judul) return reply('Format: .posterdiskon <judul>|<diskon%>|[warna merah/jingga/hijau/biru/ungu/pink]|[toko]');
      try {
        const r = await posterDiskon({ judul, diskonPersen: parseAngka(diskon) ?? 0, warna: warna || undefined, toko: toko || undefined });
        await sock.sendMessage(
          m.chat,
          { image: r.buffer, mimetype: 'image/png', caption: `🏷️ *${r.judul}* — DISKON ${r.diskonPersen}%`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'cs': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template CS khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatCs(csTemplate((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'konten': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender konten khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatKontenKalender(kontenKalender({
          bulan: parseAngka(args[0]) ?? 0,
          jenisUsaha: args[1] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sop': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template SOP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatSop(sopTemplate((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'walink': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Link wa.me khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nomor, pesan] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const r = await waLink({ nomor: nomor || '', pesan: pesan || undefined });
        await sock.sendMessage(
          m.chat,
          { image: await r.qr, mimetype: 'image/png', caption: `📱 *Link WhatsApp*\n${r.url}`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'bep': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator BEP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'target') {
          const [omzet, persen] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          return reply(formatOmzetTarget(omzetTarget({ omzetBulan: parseAngka(omzet) ?? 0, targetPersen: parseAngka(persen) ?? 0 })));
        }
        const p = (text || '').trim().split('|').map((s) => parseAngka(s) ?? 0);
        return reply(formatBep(bepHitung({ biayaTetap: p[0], hargaJual: p[1], biayaVariabel: p[2] })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'emailb2b': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Email penawaran khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [pengirim, penerima, topik, poinRaw] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const r = emailPenawaran({
          pengirim,
          penerima,
          topik,
          poin: (poinRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        });
        return reply(formatEmailPenawaran(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

        default:
      return false;
  }
}
