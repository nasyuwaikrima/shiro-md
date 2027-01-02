// Fitur API gelombang final + rute/mesin + .daftar — dipisah dari
// utility.js (modularisasi Wave 14).
import {
  animeCari,
  animeJadwal,
  filmCari,
  boxOffice,
  jadwalTvScrape,
  jadwalTv,
  eventJadwal,
} from '../../lib/hiburan.js';
import {
  gempaTerkini,
  gempaGlobal,
  peringatanCuaca,
  statusVulkanik,
  banjirKota,
  hotspot,
  pemadamanCari,
  cuacaDetail,
  udaraCek,
} from '../../lib/bencana.js';
import {
  beritaTerbaru,
  beritaTech,
  beritaEsports,
  beritaDaerah,
  pengumumanGov,
  beritaHiburan,
  cekFakta,
  waybackCari,
} from '../../lib/berita.js';
import {
  sholatJadwal,
  imsakiyah,
  quranCari,
  haditsAcak,
  kamusEn,
  lirikCari,
  radioCari,
  radioGenre,
  musicBrainzCari,
  resepCari,
} from '../../lib/mediaapi.js';
import {
  kursCari,
  kursKonvert,
  kriptoCari,
  kriptoWatchlist,
  sahamCari,
  sahamWatchlist,
  biRate,
  fearGreed,
  indeksGlobal,
  hargaPangan,
  hargaBangunan,
  hargaBekas,
  linkProduk,
} from '../../lib/market.js';
import {
  faskesTerdekat,
  spbuTerdekat,
  restAreaTerdekat,
  wisataTerdekat,
  kulinerTerdekat as kulinerDekatCari,
  penginapanTerdekat,
  atmTerdekat,
  masjidTerdekat,
  terminalTerdekat,
  toiletTerdekat,
} from '../../lib/temuan.js';
import {
  ttsUrl,
  terjemahTeks,
  kbbiCari,
  goldenHour,
  pasangSurut,
} from '../../lib/utilapi.js';
import {
  ipWhois,
  domainCek,
  sslExpirySaran,
  githubStats,
  githubRelease,
  usernameCek,
  screenshotCek,
  previewMeta,
  wallpaperCari,
  stikerCari,
  gambarAi,
  aiChat,
} from '../../lib/netinfo.js';
import {
  resiCek,
  keretaJadwal,
  lowonganCari,
  beasiswaInfo,
  imeiInfo,
  tarifTol,
  krlJadwal,
  transjakartaJadwal,
  kapalJadwal,
  busJadwal,
} from '../../lib/layanan.js';
import { menuTampil } from '../../lib/menu-katalog.js';
import { denganCache, apiLaju } from '../../lib/apicache.js';
import { apiPakai, BOBOT_API } from '../../lib/apiquota.js';
import { parseAngka } from '../../lib/premium-calc.js';
import { ruteCek, ocrPerintah, whisperPerintah } from '../../lib/mesin.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  const cekApiKuota = (namaCommand) => {
    const q = apiPakai(m.sender || ctx.sender, BOBOT_API[namaCommand] ?? 1);
    if (!q.ok) return q.pesan;
    return null;
  };
  switch (command) {
    case 'anime': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari anime khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!apiLaju(m.chat, 'anime')) return reply('⏳ Tunggu ±5 detik sebelum cari anime lagi.');
      const tolak = cekApiKuota('anime');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:anime:${(text || '').trim().toLowerCase()}`, 600_000, () => animeCari((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .anime <judul> · .animewed [senin-minggu]`);
      }
    }

    case 'animewed': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal anime khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await denganCache(`api:animewed:${(text || '').trim().toLowerCase()}`, 600_000, () => animeJadwal((text || '').trim().toLowerCase() || undefined));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'film': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari film khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tolak = cekApiKuota('film');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:film:${(text || '').trim().toLowerCase()}`, 600_000, () => filmCari((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .film <judul> (cakupan film animasi — sumber MAL)`);
      }
    }

    case 'topfilm': {
      try {
        const r = await denganCache('api:topfilm', 3_600_000, () => boxOffice());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jadtv': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      try {
        if (/^https?:\/\//.test(isi)) return reply((/** @type {Record<string, any>} */ (await jadwalTv(isi))).teks || 'Tidak ada jadwal terbaca.');
        const r = /** @type {Record<string, any>} */ (jadwalTvScrape(isi));
        if (!r.ok) return reply(`❌ ${r.pesan || 'Struktur halaman tidak dikenali.'}`);
        const baris = r.tabel.map((t) => t.baris.map((b) => `◉ ${b.join(' — ')}`).join('\n')).join('\n\n');
        return reply(`📺 *Jadwal TV*\n${baris}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jadtv <html tabel jadwal> atau <url>`);
      }
    }

    case 'eventjadwal': {
      try {
        const r = await eventJadwal((text || '').trim().toLowerCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .eventjadwal [kota]`);
      }
    }

    // ================= BENCANA & CUACA (API PUBLIK) =================
    case 'gempa': {
      if (!apiLaju(m.chat, 'gempa')) return reply('⏳ Tunggu ±5 detik sebelum cek gempa lagi.');
      try {
        const r = await denganCache('api:gempa', 60_000, () => gempaTerkini());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'gempaglobal': {
      if (!apiLaju(m.chat, 'gempaglobal')) return reply('⏳ Tunggu ±5 detik sebelum cek lagi.');
      try {
        const r = await denganCache('api:gempaglobal', 300_000, () => gempaGlobal());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'peringatan': {
      try {
        const r = await denganCache('api:peringatan', 300_000, () => peringatanCuaca());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'vulkanik': {
      try {
        const r = await statusVulkanik((text || '').trim().toLowerCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .vulkanik [merapi|semeru|...]`);
      }
    }

    case 'banjir': {
      try {
        const r = await denganCache(`api:banjir:${(text || 'jbd').trim().toLowerCase()}`, 120_000, () => banjirKota((text || '').trim().toLowerCase() || 'jbd'));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .banjir [jbd|bdg|sby|srk|mks|tgr]`);
      }
    }

    case 'hotspot': {
      try {
        const r = await hotspot();
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pemadaman': {
      try {
        const r = await pemadamanCari((text || '').trim().toLowerCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'cuacadetail': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cuaca detail 7 hari khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!apiLaju(m.chat, 'cuacadetail')) return reply('⏳ Tunggu ±5 detik sebelum cek cuaca lagi.');
      const tolak = cekApiKuota('cuacadetail');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:cuaca:${(text || '').trim().toLowerCase()}`, 900_000, () => cuacaDetail((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cuacadetail <nama kota>`);
      }
    }

    case 'udara': {
      try {
        const r = await denganCache(`api:udara:${(text || '').trim().toLowerCase()}`, 900_000, () => udaraCek((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .udara <nama kota>`);
      }
    }

    // ================= BERITA (RSS) =================
    case 'berita': {
      const tolak = cekApiKuota('berita');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:berita:${(text || 'antara').trim().toLowerCase()}`, 600_000, () => beritaTerbaru((text || '').trim().toLowerCase() || undefined));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .berita [antara|kompas|detik|cnn|tempo]`);
      }
    }

    case 'beritatech': {
      try {
        return reply((await denganCache('api:beritatech', 600_000, () => beritaTech())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'esports': {
      try {
        return reply((await denganCache('api:esports', 600_000, () => beritaEsports())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'beritadaerah': {
      try {
        return reply((await denganCache(`api:beritadaerah:${(text || 'jogja').trim().toLowerCase()}`, 600_000, () => beritaDaerah((text || '').trim().toLowerCase() || 'jogja'))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .beritadaerah [jogja|surabaya|medan|makassar|semarang|bandung]`);
      }
    }

    case 'pengumuman': {
      try {
        return reply((await denganCache('api:pengumuman', 600_000, () => pengumumanGov())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hiburanberita': {
      try {
        return reply((await denganCache('api:hiburan', 600_000, () => beritaHiburan())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'cekfakta': {
      try {
        const r = await cekFakta((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cekfakta <kata kunci isu>`);
      }
    }

    case 'wayback': {
      try {
        const r = await waybackCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wayback <url>`);
      }
    }

    // ================= ISLAM & MUSIK (API PUBLIK) =================
    case 'sholat': {
      try {
        const [kota, tanggal] = (text || '').split('|').map((s) => s.trim());
        const r = await denganCache(`api:sholat:${(kota || '').toLowerCase()}:${tanggal || 'hari-ini'}`, 10_800_000, () => sholatJadwal(kota || '', tanggal || null));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sholat <nama kota> | [YYYY-MM-DD]`);
      }
    }

    case 'imsakiyah': {
      try {
        const [kota, tanggal] = (text || '').split('|').map((s) => s.trim());
        const r = await denganCache(`api:imsakiyah:${(kota || '').toLowerCase()}`, 10_800_000, () => imsakiyah(kota || '', tanggal || null));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .imsakiyah <nama kota> | [YYYY-MM-DD]`);
      }
    }

    case 'quran': {
      try {
        const [surat, ayat] = (text || '').split('|').map((s) => s.trim());
        const r = await denganCache(`api:quran:${(surat || '').toLowerCase()}:${ayat || ''}`, 86_400_000, () => quranCari(surat || '', ayat ? parseAngka(ayat) ?? null : null));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .quran <nomor/nama surat> | [nomor ayat]`);
      }
    }

    case 'hadits': {
      try {
        const r = await haditsAcak((text || '').trim().toLowerCase() || null);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hadits [bukhari|muslim|abudawud|tirmidzi|nasai|ibumajah]`);
      }
    }

    case 'kamusen': {
      try {
        const r = await kamusEn((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kamusen <kata inggris>`);
      }
    }

    case 'lirik': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari lirik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [judul, artis] = (text || '').split('|').map((s) => s.trim());
        const r = await lirikCari(judul || '', artis || null);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .lirik <judul> | [artis]`);
      }
    }

    case 'radio': {
      try {
        const r = await radioCari((text || '').trim() || null);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .radio [kata kunci] · genre: .radiogenre <tag>`);
      }
    }

    case 'radiogenre': {
      try {
        const r = await radioGenre((text || '').trim().toLowerCase());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .radiogenre <tag, mis. dangdut|jazz|rock>`);
      }
    }

    case 'mbsearch': {
      try {
        const r = await musicBrainzCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .mbsearch <nama artis>`);
      }
    }

    case 'resepapi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari resep khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await resepCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resepapi <bahan utama, mis. ayam>`);
      }
    }

    // ================= PASAR & HARGA (API) =================
    case 'kurs': {
      try {
        const [kode] = (text || '').trim().split(/\s+/);
        return reply((await denganCache('api:kurs', 10_800_000, () => kursCari(kode || undefined))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kurs [kode mata uang, mis. IDR] · konversi: .kurskonvert 100 USD IDR`);
      }
    }

    case 'kurskonvert': {
      try {
        const [nilai, dari, ke] = (text || '').trim().split(/\s+/);
        return reply((await denganCache(`api:kurskonv:${(dari || 'USD').toUpperCase()}:${(ke || 'IDR').toUpperCase()}`, 10_800_000, () => kursKonvert(parseAngka(nilai || '') ?? 0, (dari || 'USD').toUpperCase(), (ke || 'IDR').toUpperCase()))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kurskonvert <nilai> <dari> <ke>`);
      }
    }

    case 'kripto': {
      const tolak = cekApiKuota('kripto');
      if (tolak) return reply(tolak);
      try {
        if (!apiLaju(m.chat, 'kripto')) return reply('⏳ Tunggu ±5 detik sebelum cek kripto lagi.');
        return reply((await denganCache(`api:kripto:${(text || '').trim()}`, 120_000, () => kriptoCari((text || '').trim() || undefined))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kripto [bitcoin|ethereum|...] · watchlist: .kriptowatch <koin>`);
      }
    }

    case 'kriptowatch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Watchlist kripto khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await kriptoWatchlist(m.chat, (text || '').trim() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kriptowatch [bitcoin] — tanpa argumen = tampilkan watchlist`);
      }
    }

    case 'saham': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek saham khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tolak = cekApiKuota('saham');
      if (tolak) return reply(tolak);
      try {
        if (!apiLaju(m.chat, 'saham')) return reply('⏳ Tunggu ±5 detik sebelum cek saham lagi.');
        return reply((await denganCache(`api:saham:${(text || '').trim().toUpperCase()}`, 120_000, () => sahamCari((text || '').trim().toUpperCase() || undefined))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .saham <simbol, mis. BBCA.JK> · watchlist: .sahamwatch`);
      }
    }

    case 'sahamwatch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Watchlist saham khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await sahamWatchlist(m.chat, (text || '').trim().toUpperCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sahamwatch [BBCA.JK]`);
      }
    }

    case 'birate':
      return reply((await denganCache('api:birate', 21_600_000, () => biRate())).teks);

    case 'feargreed':
      return reply((await denganCache('api:feargreed', 1_800_000, () => fearGreed())).teks);

    case 'indeks':
      return reply((await denganCache('api:indeks', 300_000, () => indeksGlobal())).teks);

    case 'hargapangan': {
      try {
        return reply(hargaPangan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargapangan [beras|cabai|...]`);
      }
    }

    case 'hargabangunan': {
      try {
        return reply(hargaBangunan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargabangunan [semen|besi|...]`);
      }
    }

    case 'hargabekas': {
      try {
        return reply(hargaBekas((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargabekas [beat|nmax|avanza|...]`);
      }
    }

    case 'linkproduk': {
      try {
        const [marketplace, keyword] = (text || '').split('|').map((s) => s.trim());
        return reply(linkProduk((marketplace || 'shopee').toLowerCase(), keyword || '').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .linkproduk <shopee|tokopedia|lazada|blibli> | <kata kunci>`);
      }
    }

    // ================= TEMUAN TERDEKAT (OVERPASS) =================
    case 'faskes':
    case 'spbu':
    case 'restarea':
    case 'wisatadekat':
    case 'kulinerdekat':
    case 'penginapan':
    case 'atm':
    case 'masjid':
    case 'terminal':
    case 'toilet': {
      const koordinat = (text || '').match(/(-?\d+[.,]?\d*)\s*,\s*(-?\d+[.,]?\d*)/);
      const lat = koordinat ? parseFloat(koordinat[1].replace(',', '.')) : null;
      const lon = koordinat ? parseFloat(koordinat[2].replace(',', '.')) : null;
      if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return reply('Format: .<command> <lat>,<lon> — atau kirim lokasi WhatsApp lalu reply dengan command.\nContoh: .spbu -6.2,106.8');
      }
      try {
        const peta = {
          faskes: faskesTerdekat,
          spbu: spbuTerdekat,
          restarea: restAreaTerdekat,
          wisatadekat: wisataTerdekat,
          kulinerdekat: kulinerDekatCari,
          penginapan: penginapanTerdekat,
          atm: atmTerdekat,
          masjid: masjidTerdekat,
          terminal: terminalTerdekat,
          toilet: toiletTerdekat,
        };
        const r = await peta[command](lat, lon);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= UTILITAS API =================
    case 'tsstext': {
      const teks = (text || '').trim();
      try {
        const [isi, bahasa] = teks.split('|').map((s) => s.trim());
        const r = ttsUrl(isi || '', { bahasa: bahasa || 'id' });
        return reply(`${r.teks}\n\n${r.url}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tsstext <teks> | [bahasa: id|en|ja|ar|su|jv]`);
      }
    }

    case 'terjemah': {
      try {
        const [teks, target] = (text || '').split('|').map((s) => s.trim());
        const r = await terjemahTeks(teks || '', target || 'id');
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .terjemah <teks> | [kode bahasa target, mis. id|en|ja]`);
      }
    }

    case 'kbbi': {
      try {
        const r = await denganCache(`api:kbbi:${(text || '').trim().toLowerCase()}`, 86_400_000, () => kbbiCari((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kbbi <kata baku>`);
      }
    }

    case 'goldenhour': {
      try {
        const [lat, lon, tanggal] = (text || '').split(/[\s,]+/).filter(Boolean);
        const r = await goldenHour(parseAngka(lat || '') ?? 0, parseAngka(lon || '') ?? 0, tanggal || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .goldenhour <lat> <lon> [YYYY-MM-DD]`);
      }
    }

    case 'pasangsurut': {
      try {
        const [lat, lon] = (text || '').split(/[\s,]+/).filter(Boolean);
        const r = await pasangSurut(parseAngka(lat || '') ?? 0, parseAngka(lon || '') ?? 0);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pasangsurut <lat> <lon>`);
      }
    }

    // ================= NET INFO (API) =================
    case 'ipwhois': {
      try {
        const r = await ipWhois((text || '').trim() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ipwhois [alamat IP]`);
      }
    }

    case 'domaincek': {
      try {
        const r = await domainCek((text || '').trim());
        return reply(`${r.teks}\n\n${sslExpirySaran((text || '').trim())}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .domaincek <domain, mis. contoh.id>`);
      }
    }

    case 'githubstats': {
      try {
        const r = await denganCache(`api:ghstats:${(text || '').trim().toLowerCase()}`, 600_000, () => githubStats((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .githubstats <pemilik/repo>`);
      }
    }

    case 'githubrelease': {
      try {
        const r = await denganCache(`api:ghrel:${(text || '').trim().toLowerCase()}`, 3_600_000, () => githubRelease((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .githubrelease <pemilik/repo>`);
      }
    }

    case 'usernamecek': {
      try {
        const r = await usernameCek((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .usernamecek <nama pengguna tanpa @>`);
      }
    }

    case 'screenshot': {
      const url = (text || '').trim();
      try {
        const r = screenshotCek(url);
        return reply(`${r.teks}\n\n${r.preview}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .screenshot <url>`);
      }
    }

    case 'preview': {
      try {
        const r = await previewMeta((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .preview <url>`);
      }
    }

    case 'wallpaperweb': {
      try {
        const r = await wallpaperCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wallpaperweb <kata kunci>`);
      }
    }

    case 'stikerweb': {
      try {
        return reply(stikerCari((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .stikerweb <kata kunci>`);
      }
    }

    case 'gambarai': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator gambar AI khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tolak = cekApiKuota('gambarai');
      if (tolak) return reply(tolak);
      try {
        const r = gambarAi((text || '').trim());
        await sock.sendMessage(m.chat, { image: { url: r.url }, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .gambarai <deskripsi gambar 3-500 char>`);
      }
      return true;
    }

    case 'aichat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Chat AI khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!apiLaju(m.chat, 'aichat', 10_000)) return reply('⏳ Chat AI dipakai berturut-turut — tunggu ±10 detik.');
      const tolak = cekApiKuota('aichat');
      if (tolak) return reply(tolak);
      try {
        const r = await aiChat((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .aichat <pertanyaan>`);
      }
    }

    // ================= LAYANAN PUBLIK (BANK + API KUSTOM) =================
    case 'resi': {
      try {
        const [kurir, nomor] = (text || '').split('|').map((s) => s.trim());
        const r = await resiCek((kurir || '').toLowerCase(), nomor || '');
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resi <jne|jnt|sicepat|anteraja|pos|spx> | <nomor resi>`);
      }
    }

    case 'kereta': {
      try {
        return reply((await keretaJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kereta [kota asal, mis. jakarta]`);
      }
    }

    case 'lowongan': {
      try {
        return reply((await lowonganCari((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .lowongan [bidang, mis. programmer]`);
      }
    }

    case 'beasiswa': {
      try {
        return reply((await beasiswaInfo((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .beasiswa [lpdp|erasmus|...]`);
      }
    }

    case 'imei': {
      try {
        return reply((await imeiInfo((text || '').trim())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .imei <15 digit IMEI>`);
      }
    }

    case 'tariftol': {
      try {
        return reply((await tarifTol((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tariftol [rute, mis. cipularang]`);
      }
    }

    case 'krl': {
      try {
        return reply((await krlJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .krl [lin, mis. bogor|bekasi]`);
      }
    }

    case 'transjakarta': {
      try {
        return reply((await transjakartaJadwal((text || '').trim() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .transjakarta [nomor koridor 1-13]`);
      }
    }

    case 'kapal': {
      try {
        return reply((await kapalJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kapal [pelabuhan, mis. merak]`);
      }
    }

    case 'bus': {
      try {
        return reply((await busJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .bus [kota/rute, mis. bandung]`);
      }
    }

    // ================= DAFTAR COMMAND =================
    case 'daftar': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Daftar command khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = menuTampil((text || '').trim().toLowerCase() || undefined);
      return reply(r.teks);
    }

    // ================= RUTE & MESIN EKSTERNAL =================
    case 'rute': {
      try {
        const [asal, tujuan, kecepatan] = (text || '').split('|').map((s) => s.trim());
        const pAsal = (asal || '').match(/(-?\d+[.,]?\d*)\s*,\s*(-?\d+[.,]?\d*)/);
        const pTujuan = (tujuan || '').match(/(-?\d+[.,]?\d*)\s*,\s*(-?\d+[.,]?\d*)/);
        if (!pAsal || !pTujuan) return reply('Format: .rute <lat,lon asal> | <lat,lon tujuan> | [kecepatan km/jam]');
        const r = await ruteCek({
          asalLat: parseFloat(pAsal[1].replace(',', '.')),
          asalLon: parseFloat(pAsal[2].replace(',', '.')),
          tujuanLat: parseFloat(pTujuan[1].replace(',', '.')),
          tujuanLon: parseFloat(pTujuan[2].replace(',', '.')),
          namaAsal: asal, namaTujuan: tujuan,
          kecepatan: kecepatan ? parseAngka(kecepatan) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .rute <lat,lon asal> | <lat,lon tujuan>`);
      }
    }

    case 'ocr': {
      const path = (text || '').trim();
      try {
        return reply(ocrPerintah(path).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ocr <path gambar di server> [bahasa ind+eng]`);
      }
    }

    case 'whisper': {
      const path = (text || '').trim();
      try {
        return reply(whisperPerintah(path).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .whisper <path audio di server> [model tiny|base|small|medium|large]`);
      }
    }

    default:
      return false;
  }
}
