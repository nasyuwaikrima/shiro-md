// Media Desain — dipisah dari utility.js (modularisasi Wave 14).
import {
  avatarPixelBuat,
  backdropBuat,
  brosurBuat,
  chartBuat,
  enhanceBuat,
  gifTeksPerintah,
  idCardBuat,
  idCardQrBuat,
  infografisBuat,
  kartuNamaBuat,
  labelKemasanBuat,
  logoTeksBuat,
  mockupHp,
  mockupKaos,
  posterMotivasiBuat,
  slideBuat,
  spandukBuat,
  storyBuat,
  thumbnailMarketplaceBuat,
  vCardQrBuat,
  wallpaperPolaBuat,
} from '../../lib/media3.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */

/** Ambil buffer media dari pesan yang di-reply (pola utility.js). */
async function downloadMedia(sock, quoted) {
  if (typeof quoted?.download === 'function') return quoted.download();
  return sock.downloadMediaMessage(quoted, 'buffer', {});
}

export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= MEDIA DESAIN =================
    case 'infografis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Infografis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, poinRaw] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await infografisBuat({ judul: judul || '', poin: (poinRaw || '').split(';').map((s) => s.trim()).filter(Boolean) });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .infografis <judul> | <poin1;poin2;poin3>`);
      }
      return true;
    }

    case 'chart': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Chart dari CSV khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [csv, jenis, judul] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await chartBuat(csv || '', { jenis: (jenis || 'bar').toLowerCase(), judul: judul || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .chart <label,nilai per baris> | [bar|line] | [judul]\nContoh: .chart Jan,120\nFeb,150 | line | Penjualan`);
      }
      return true;
    }

    case 'spanduk': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Spanduk khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [teks, subTeks, ukuran, warna] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await spandukBuat({ teks: teks || '', subTeks, ukuran: (ukuran || '3x1').toLowerCase(), warna });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .spanduk <teks> | [subteks] | [3x1|4x1|5x1] | [warna hex]`);
      }
      return true;
    }

    case 'backdrop': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .backdrop [teks nama]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Backdrop meeting khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await backdropBuat(media, { teks: (text || '').trim() || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'slide': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Slide presentasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, isi, nomor, tema] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await slideBuat({
          judul: judul || '',
          isi: (isi || '').split(';').map((s) => s.trim()).filter(Boolean),
          nomor: nomor ? parseAngka(nomor) ?? undefined : undefined,
          tema: (tema || 'terang').toLowerCase(),
        });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .slide <judul> | <isi1;isi2> | [nomor] | [terang|gelap]`);
      }
      return true;
    }

    case 'labelkemasan': {
      if (!/image/.test(mime)) return reply('Reply foto produk dengan caption .labelkemasan <nama> | [komposisi] | [berat]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Label kemasan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, komposisi, berat] = (text || '').split('|').map((s) => s.trim());
      if (!nama) return reply('Format: .labelkemasan <nama produk> | [komposisi] | [berat]');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await labelKemasanBuat(media, { namaProduk: nama, komposisi, berat });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'mockuphp': {
      if (!/image/.test(mime)) return reply('Reply foto/screenshot dengan caption .mockuphp');
      if (!isPremium) {
        await alert.premiumAlert(
          'Mockup HP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await mockupHp(media);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'mockupkaos': {
      if (!/image/.test(mime)) return reply('Reply foto desain dengan caption .mockupkaos [warna hex]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Mockup kaos khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await mockupKaos(media, { warna: (text || '').trim() || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'kartunama': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kartu nama khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, jabatan, perusahaan, telepon, email] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await kartuNamaBuat({ nama: nama || '', jabatan, perusahaan, telepon: telepon || '', email });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kartunama <nama> | [jabatan] | [perusahaan] | <telepon> | [email]\nQR vCard: .vcardqr <nama> | <telepon>`);
      }
      return true;
    }

    case 'vcardqr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'QR vCard khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, telepon, email, perusahaan] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await vCardQrBuat({ nama: nama || '', telepon: telepon || '', email, perusahaan });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .vcardqr <nama> | <telepon> | [email] | [perusahaan]`);
      }
      return true;
    }

    case 'avatarpixel': {
      try {
        const r = await avatarPixelBuat({ seed: (text || '').trim() || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .avatarpixel [seed]`);
      }
      return true;
    }

    case 'wallpaperpola': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Wallpaper 4K khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [pola, warna, warnaDasar] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await wallpaperPolaBuat({ pola: (pola || 'polkadot').toLowerCase(), warna, warnaDasar });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wallpaperpola [polkadot|garis|segitiga] | [warna] | [warna dasar]`);
      }
      return true;
    }

    case 'brosur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Brosur lipat tiga khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, p1, p2, p3, warna] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await brosurBuat({ judul: judul || '', panel1: p1 || '', panel2: p2 || '', panel3: p3 || '', warna });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .brosur <judul> | <Judul1 | isi1> | <Judul2 | isi2> | <Judul3 | isi3> | [warna]`);
      }
      return true;
    }

    case 'storyig': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .storyig [teks atas] | [teks bawah]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Template story khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [teksAtas, teksBawah] = (text || '').split('|').map((s) => s.trim());
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await storyBuat(media, { teksAtas, teksBawah });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'thumbmarket': {
      if (!/image/.test(mime)) return reply('Reply foto produk dengan caption .thumbmarket <judul> | <harga> | [badge]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Thumbnail marketplace khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, harga, badge] = (text || '').split('|').map((s) => s.trim());
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await thumbnailMarketplaceBuat(media, {
          judul: judul || '',
          hargaRupiah: parseAngka(harga || '') ?? 0,
          badge,
        });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .thumbmarket <judul> | <harga> | [badge]`);
      }
      return true;
    }

    case 'enhance': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .enhance');
      if (!isPremium) {
        await alert.premiumAlert(
          'Auto-enhance khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await enhanceBuat(media);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'gifteks': {
      const teks = (text || '').trim();
      try {
        return reply(gifTeksPerintah(teks).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .gifteks <teks 1-80> — perintah ffmpeg siap jalan`);
      }
    }

    case 'logoteks': {
      const [teks, gaya, warna] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await logoTeksBuat(teks || '', { gaya: (gaya || 'minimal').toLowerCase(), warna });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .logoteks <teks> | [minimal|tebal|miring] | [warna hex]`);
      }
      return true;
    }

    case 'postermotiv': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .postermotiv <kutipan> | [penulis]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Poster motivasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [kutipan, penulis] = (text || '').split('|').map((s) => s.trim());
      if (!kutipan) return reply('Format: .postermotiv <kutipan> | [penulis]');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await posterMotivasiBuat(media, { kutipan, penulis });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'idcard': {
      if (!isPremium) {
        await alert.premiumAlert(
          'ID card acara khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, acara, jabatan, kode] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = kode
          ? await idCardQrBuat({ nama: nama || '', acara: acara || '', jabatan, kode })
          : await idCardBuat({ nama: nama || '', acara: acara || '', jabatan, kode });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .idcard <nama> | <acara> | [jabatan] | [kode → QR]`);
      }
      return true;
    }

    default:
      return false;
  }
}
