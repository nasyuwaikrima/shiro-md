// Outdoor & Alam — dipisah dari utility.js (modularisasi Wave 14).
import {
  cuacaEkstremPanduan,
  cuacaMini,
  etikaKunjungan,
  faseBulan,
  formatTangkapanList,
  formatWaypointList,
  gpsKonvert,
  jarakHaversine,
  kalenderBulan,
  luarNegeriChecklist,
  memancingPanduan,
  menyelamPanduan,
  navigasiPanduan,
  tangkapanCatat,
  tangkapanHapus,
  tangkapanList,
  tangkapanRekap,
  trailPanduan,
  waypointHapus,
  waypointJarak,
  waypointList,
  waypointTambah,
} from '../../lib/outdoor.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= OUTDOOR & ALAM =================
    case 'fasebulan': {
      try {
        const tgl = (text || '').trim() || new Date().toISOString().slice(0, 10);
        const r = faseBulan(tgl);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .fasebulan [YYYY-MM-DD]`);
      }
    }

    case 'kalenderbulan': {
      try {
        const tahun = parseAngka(args[0] || '') ?? new Date().getFullYear();
        const bulan = parseAngka(args[1] || '') ?? new Date().getMonth() + 1;
        const r = /** @type {Record<string, any>} */ (kalenderBulan(tahun, bulan));
        return reply(r.teks || `📅 *Fase Bulan*\n${r.fase.map((f) => `◉ ${f.fase}: ${f.tanggal}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kalenderbulan <tahun> <bulan>`);
      }
    }

    case 'menyelam': {
      try {
        return reply(menyelamPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .menyelam [snorkeling|freedive|scuba]`);
      }
    }

    case 'memancing': {
      try {
        const [target, ikan] = (text || '').split('|').map((s) => s.trim());
        return reply(memancingPanduan((target || 'kolam').toLowerCase(), ikan || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .memancing [kolam|laut|sungai|rawa] | [ikan]`);
      }
    }

    case 'tangkapan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log tangkapan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const [ikan, jumlah, berat, lokasi, umpan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (tangkapanCatat(id, {
            ikan: ikan || '',
            jumlah: parseAngka(jumlah || '') ?? 1,
            beratKg: berat ? parseAngka(berat) ?? undefined : undefined,
            lokasi,
            umpan,
          }));
          return reply(`🐟 ${r.teks || `${r.ikan} ×${r.jumlah} tercatat.`}`);
        }
        if (sub === 'list') return reply(formatTangkapanList(tangkapanList(id, parseAngka(args[1] || '') ?? 30), parseAngka(args[1] || '') ?? 30));
        if (sub === 'hapus') {
          tangkapanHapus(id, args[1] || '');
          return reply('🗑️ Entri tangkapan dihapus.');
        }
        return reply(tangkapanRekap(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tangkapan catat <ikan> | <jumlah> | [berat kg] | [lokasi] | [umpan] | list [hari] | rekap | hapus <id>`);
      }
    }

    case 'navigasi': {
      try {
        return reply(navigasiPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .navigasi [kompas|peta|azimuth|matahari]`);
      }
    }

    case 'gps': {
      try {
        const r = /** @type {Record<string, any>} */ (gpsKonvert((text || '').trim(), /^[-\d.]+\s*,/.test((text || '').trim()) ? 'desimal' : 'dms'));
        return reply(`📍 *${r.dms}*\n◉ Desimal: ${r.desimal}\n◉ Derajat ${r.derajat}°, menit ${r.menit}', detik ${r.detik}" ${r.arah}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .gps <6°12'34.8"S atau -6.2096>`);
      }
    }

    case 'jarak': {
      try {
        const [a, b] = (text || '').split('|').map((s) => s.trim());
        const [lat1, lon1] = a.split(',').map((s) => parseAngka(s.trim()) ?? 0);
        const [lat2, lon2] = b.split(',').map((s) => parseAngka(s.trim()) ?? 0);
        const km = jarakHaversine(lat1, lon1, lat2, lon2);
        return reply(`📏 Jarak: *${km} km*`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jarak <lat,lon> | <lat,lon>`);
      }
    }

    case 'waypoint': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Waypoint khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'simpan') {
          const [nama, lat, lon, ...ket] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (waypointTambah(id, { nama: nama || '', lat: parseAngka(lat || '') ?? 0, lon: parseAngka(lon || '') ?? 0, keterangan: ket.join('|') || undefined }));
          return reply(`📍 ${r.teks || `${r.nama} tersimpan (${r.lat}, ${r.lon}).`}`);
        }
        if (sub === 'jarak') {
          const r = waypointJarak(id, args[1] || '', args[2] || '');
          return reply(r.teks);
        }
        if (sub === 'hapus') {
          waypointHapus(id, args[1] || '');
          return reply('🗑️ Waypoint dihapus.');
        }
        return reply(formatWaypointList(waypointList(id)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .waypoint simpan <nama> | <lat> | <lon> | [ket] | list | jarak <idA> <idB> | hapus <id>`);
      }
    }

    case 'cuacaekstrem': {
      try {
        return reply(cuacaEkstremPanduan((text || '').trim().toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cuacaekstrem <banjir|angin_kencang|hujan_lebat|gelombang_laut|cuaca_panas>`);
      }
    }

    case 'luarnegeri':
      return reply(luarNegeriChecklist({ hari: parseAngka(args[0] || '') ?? 7, negara: args[1] || undefined }).teks);

    case 'etikaibadah': {
      try {
        return reply(etikaKunjungan((text || '').trim().toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .etikaibadah <masjid|gereja|pura|vihara|klenteng|kampung_adat>`);
      }
    }

    case 'trail':
      return reply(trailPanduan((text || '').trim().toLowerCase() || undefined).teks);

    case 'cuacamini': {
      try {
        const [suhu, kelembapan] = args.map((s) => parseAngka(s) ?? 0);
        const r = /** @type {Record<string, any>} */ (cuacaMini({ suhu, kelembapan }));
        return reply(`🌡️ ${suhu}°C / RH ${kelembapan}%\n◉ Indeks panas: ${r.heatIndexC}°C (${r.kategori})`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cuacamini <suhu C> <kelembapan %>`);
      }
    }

    default:
      return false;
  }
}
