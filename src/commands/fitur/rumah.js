// Rumah Tangga — dipisah dari utility.js (modularisasi Wave 14).
import {
  alatMasakResep,
  declutterTips,
  diyIde,
  furniturTips,
  jadwalBersih,
  koleksiHapus,
  koleksiList,
  koleksiRekap,
  koleksiTambah,
  listrikPanduan,
  panduanJahitDasar,
  panenSimpan,
  panganAman,
  perkakasInfo,
  resepCari,
  resepHapus,
  resepTambah,
  tanamHapus,
  tanamJatuhTempo,
  tanamSiram,
  tanamTambah,
  tataRuang,
  ukuranBaju,
} from '../../lib/rumah2.js';
import { parseAngka } from '../../lib/premium-calc.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
    // ================= RUMAH TANGGA =================
    case 'perkakas': {
      try {
        return reply(perkakasInfo((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ukuranbaju': {
      const ambil = (kunci) => {
        const m = (text || '').match(new RegExp(`${kunci}[=:\\s]+([0-9.,]+)`, 'i'));
        return m ? parseAngka(m[1]) ?? 0 : 0;
      };
      try {
        return reply(ukuranBaju({
          lingkarDada: ambil('dada'),
          lingkarPinggang: ambil('pinggang'),
          lingkarPinggul: ambil('pinggul'),
          tinggi: ambil('tinggi'),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ukuranbaju dada=90 pinggang=75 pinggul=96 [tinggi=165]`);
      }
    }

    case 'jahitdasar':
      return reply(panduanJahitDasar().teks);

    case 'diy': {
      try {
        return reply(diyIde((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'listrikaman': {
      try {
        return reply(listrikPanduan((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'furnitur': {
      try {
        return reply(furniturTips((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tararuang': {
      return reply(tataRuang({
        jenisRumah: args[0] || undefined,
        anggaran: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
      }).teks);
    }

    case 'koleksi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Koleksi hobi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, kategori, kondisi, nilai] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = koleksiTambah(id, { nama, kategori, kondisi, nilaiRupiah: parseAngka(nilai || '') ?? 0 });
          return reply(`🧺 *${r.nama}* (${r.kategori}) tersimpan. Nilai: Rp ${Number(r.nilai).toLocaleString('id-ID')}`);
        }
        if (sub === 'rekap') return reply(koleksiRekap(id).teks);
        if (sub === 'hapus') {
          const r = koleksiHapus(id, args[1] || '');
          return reply(`🗑️ *${r.dihapus.nama}* dihapus. Sisa ${r.sisa} item.`);
        }
        const daftar = koleksiList(id);
        if (!daftar.length) return reply('Koleksi kosong. Tambah: .koleksi tambah <nama> | <kategori> | [kondisi] | [nilai Rp]');
        return reply(`🧺 *Koleksi (${daftar.length})*\n${daftar.map((r) => `◉ #${r.id} ${r.nama} — ${r.kategori}${r.nilai ? ` · Rp ${Number(r.nilai).toLocaleString('id-ID')}` : ''}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .koleksi tambah <nama> | <kategori> | [kondisi] | [nilai Rp]`);
      }
    }

    case 'tanamhias': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat tanaman hias khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || 'jatah').toLowerCase();
      try {
        if (sub === 'tambah') {
          const r = tanamTambah(m.chat, {
            nama: args[1] || '',
            intervalHari: parseAngka(args[2] || '') ?? 0,
            catatan: args.slice(3).join(' '),
          });
          return reply(`🌱 *${r.nama}* terdaftar — siram tiap ${r.intervalHari} hari. Mulai sekarang.`);
        }
        if (sub === 'siram') return reply(tanamSiram(m.chat, args[1] || '').teks);
        if (sub === 'hapus') {
          const r = tanamHapus(m.chat, args[1] || '');
          return reply(`🗑️ *${r.dihapus.nama}* dihapus. Sisa ${r.sisa} tanaman.`);
        }
        return reply(tanamJatuhTempo(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tanamhias tambah <nama> <interval hari> [catatan] | siram <nama> | hapus <nama>`);
      }
    }

    case 'alatmasak': {
      try {
        return reply(alatMasakResep((args[0] || '').toLowerCase(), args.slice(1).join(' ')).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .alatmasak <airfryer|ricecooker> [bahan]`);
      }
    }

    case 'panensimpan': {
      try {
        return reply(panenSimpan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'resepsaya': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Buku resep pribadi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'cari').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, bahan, langkah] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          resepTambah(id, { nama, bahan, langkah });
          return reply(`📖 Resep *${nama}* tersimpan di buku resep.`);
        }
        if (sub === 'hapus') {
          const r = resepHapus(id, args[1] || '');
          return reply(`🗑️ Resep *${r.dihapus.nama}* dihapus. Sisa ${r.sisa}.`);
        }
        const cocok = resepCari(id, sub === 'cari' ? args.slice(1).join(' ') : args.slice(0).join(' '));
        return reply(cocok.map((r) => `📖 *${r.nama}*\n◉ Bahan: ${r.bahan}\n◉ Langkah: ${r.langkah}`).join('\n\n'));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resepsaya tambah <nama> | <bahan> | <langkah> | cari [kata] | hapus <nama>`);
      }
    }

    case 'jadwalbersih':
      return reply(jadwalBersih({
        jumlahPenghuni: parseAngka(args[0] || '') ?? undefined,
        luas: parseAngka(args[1] || '') ?? undefined,
      }).teks);

    case 'declutter': {
      try {
        return reply(declutterTips((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'panganaman': {
      try {
        return reply(panganAman((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    default:
      return false;
  }
}
