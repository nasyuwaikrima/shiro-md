// Command tools tambahan: kalkulator, hash, base64, password, QR, shortlink,
// cuaca, Wikipedia, translate, DNS, info npm, pengingat, sticker converter.

import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import sharp from 'sharp';
import { thumbnail } from '../config.js';
import { box, ogThumb } from '../lib/style.js';
import { evaluate } from '../lib/calc.js';
import { parseDuration, sisaWaktu } from '../lib/bans.js';
import {
  addReminder,
  listReminders,
  cancelReminder,
} from '../lib/reminders.js';

const USER_AGENT = 'ShiroMD/2.0 (+https://shirocloud.nasyuwaikrima.cv)';

async function getJson(url, timeout = 12_000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getText(url, timeout = 12_000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function weatherLabel(code) {
  if (code === 0) return 'Cerah';
  if ([1, 2, 3].includes(code)) return 'Berawan';
  if ([45, 48].includes(code)) return 'Berkabut';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Gerimis';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Hujan';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Salju';
  if ([95, 96, 99].includes(code)) return 'Badai petir';
  return 'Tidak diketahui';
}

function formatNumber(n) {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(10)));
}

function generatePassword(length = 16) {
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const symbols = '!@#$%&*?-_';
  const all = lower + upper + digits + symbols;
  const pick = (set) => set[crypto.randomInt(set.length)];
  const chars = [pick(lower), pick(upper), pick(digits), pick(symbols)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

async function translateText(text, target) {
  try {
    const data = await getJson(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(text)}`,
    );
    const out = (data?.[0] || [])
      .map((part) => part?.[0] || '')
      .join('')
      .trim();
    if (out) return { translated: out, source: data?.[2] || 'auto' };
  } catch {
    // coba fallback MyMemory di bawah
  }
  const mm = await getJson(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=auto|${encodeURIComponent(target)}`,
  );
  const out = mm?.responseData?.translatedText;
  if (!out) throw new Error('Terjemahan tidak tersedia.');
  return { translated: out, source: 'auto' };
}

async function downloadMedia(sock, quoted) {
  if (typeof quoted?.download === 'function') return quoted.download();
  return sock.downloadMediaMessage(quoted, 'buffer', {});
}

export async function handle(ctx) {
  const {
    m,
    sock,
    text,
    args,
    command,
    reply,
    alert,
    quoted,
    mime,
  } = ctx;

  switch (command) {
    // ================= KALKULATOR =================
    case 'kalk':
    case 'kalkulator':
    case 'hitung': {
      if (!text) return alert.queryAlert('Contoh: .kalk (12 + 8) * 3');
      try {
        const hasil = formatNumber(evaluate(text));
        await alert.card({
          title: '🧮 Kalkulator',
          thumbUrl: thumbnail,
          body: box('Hasil', [`◉ Soal  : ${text}`, `◉ Hasil : ${hasil}`]),
        });
      } catch (err) {
        alert.send(err.message, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= HASH =================
    case 'hash': {
      if (!text) return alert.queryAlert('Contoh: .hash halo dunia');
      const hash = (algo) => crypto.createHash(algo).update(text).digest('hex');
      await alert.card({
        title: '🔐 Hash',
        thumbUrl: thumbnail,
        body: box('Hasil Hash', [
          `◉ MD5    : ${hash('md5')}`,
          `◉ SHA1   : ${hash('sha1')}`,
          `◉ SHA256 : ${hash('sha256')}`,
        ]),
      });
      return true;
    }

    // ================= BASE64 =================
    case 'b64':
    case 'base64':
    case 'b64d':
    case 'b64decode': {
      const decode = /d$|decode/i.test(command);
      if (!text) {
        return alert.queryAlert(
          decode
            ? 'Contoh: .b64d aGFsbyBkdW5pYQ=='
            : 'Contoh: .b64 halo dunia',
        );
      }
      try {
        const result = decode
          ? Buffer.from(text.trim(), 'base64').toString('utf8')
          : Buffer.from(text, 'utf8').toString('base64');
        if (!result) {
          return alert.send('Hasil kosong / input tidak valid.', '⚠️ GAGAL', 'error');
        }
        await alert.card({
          title: decode ? '🔓 Base64 Decode' : '🔒 Base64 Encode',
          thumbUrl: thumbnail,
          body: box(decode ? 'Decode' : 'Encode', [
            `◉ Input : ${text}`,
            `◉ Hasil : ${result}`,
          ]),
        });
      } catch {
        alert.queryAlert('Input Base64 tidak valid.');
      }
      return true;
    }

    // ================= PASSWORD =================
    case 'password':
    case 'passgen': {
      const requested = parseInt(args[0], 10);
      const length = Number.isFinite(requested)
        ? Math.max(8, Math.min(64, requested))
        : 16;
      const password = generatePassword(length);
      await alert.card({
        title: '🔑 Password Generator',
        thumbUrl: thumbnail,
        buttons: [
          { type: 'cta_copy', text: '📋 Salin Password', code: password },
        ],
        body: `${box('Password Acak', [
          `◉ Panjang : ${length} karakter`,
          `◉ Password: ${password}`,
        ])}\n\nSimpan di tempat aman — password tidak disimpan bot.`,
      });
      return true;
    }

    // ================= QR CODE =================
    case 'qr':
    case 'qrcode': {
      if (!text) {
        return alert.queryAlert('Contoh: .qr https://shirocloud.nasyuwaikrima.cv');
      }
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=12&data=${encodeURIComponent(text)}`;
      const image = await ogThumb(qrUrl, 600);
      if (!image) {
        return alert.send('Gagal membuat QR code, coba lagi nanti.', '⚠️ GAGAL', 'error');
      }
      await sock.sendMessage(
        m.chat,
        { image, caption: `🔳 QR Code\n\nIsi: ${text}` },
        { quoted: m },
      );
      return true;
    }

    // ================= SHORTLINK =================
    case 'short':
    case 'shortlink': {
      const url = text.trim().split(/\s+/)[0];
      if (!/^https?:\/\/\S+$/i.test(url)) {
        return alert.queryAlert('Contoh: .short https://example.com/link-panjang');
      }
      try {
        let short = '';
        try {
          short = (
            await getText(
              `https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`,
            )
          ).trim();
        } catch {
          short = '';
        }
        if (!/^https?:\/\//i.test(short)) {
          short = (
            await getText(
              `https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`,
            )
          ).trim();
        }
        if (!/^https?:\/\//i.test(short)) throw new Error('Gagal memperpendek link');

        await alert.card({
          title: '🔗 Shortlink',
          thumbUrl: thumbnail,
          body: box('Link Pendek', [
            `◉ Asli  : ${url}`,
            `◉ Pendek: ${short}`,
          ]),
        });
      } catch (err) {
        alert.send(err.message, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= CUACA =================
    case 'cuaca':
    case 'weather': {
      if (!text) return alert.queryAlert('Contoh: .cuaca Jakarta');
      try {
        const geo = await getJson(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(text)}&count=1&language=id&format=json`,
        );
        const place = geo?.results?.[0];
        if (!place) {
          return alert.send(`Lokasi "${text}" tidak ditemukan.`, '⚠️ GAGAL', 'error');
        }

        const data = await getJson(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`,
        );
        const cur = data?.current;
        if (!cur) {
          return alert.send('Data cuaca tidak tersedia.', '⚠️ GAGAL', 'error');
        }

        const lokasi = [place.name, place.admin1, place.country]
          .filter(Boolean)
          .join(', ');
        await alert.card({
          title: '🌤️ Cuaca',
          thumbUrl: thumbnail,
          body: `${box(lokasi, [
            `◉ Cuaca     : ${weatherLabel(cur.weather_code)}`,
            `◉ Suhu      : ${cur.temperature_2m}°C`,
            `◉ Terasa    : ${cur.apparent_temperature}°C`,
            `◉ Kelembapan: ${cur.relative_humidity_2m}%`,
            `◉ Angin     : ${cur.wind_speed_10m} km/j`,
          ])}`,
        });
      } catch (err) {
        alert.send(`Gagal ambil data cuaca: ${err.message}`, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= WIKIPEDIA =================
    case 'wiki':
    case 'wikipedia': {
      if (!text) return alert.queryAlert('Contoh: .wiki Ibu Kota Indonesia');
      try {
        const search = await getJson(
          `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(text)}&srlimit=1&format=json&origin=*`,
        );
        const title = search?.query?.search?.[0]?.title;
        if (!title) {
          return alert.send(
            `Artikel "${text}" tidak ditemukan di Wikipedia.`,
            '⚠️ GAGAL',
            'error',
          );
        }
        const summary = await getJson(
          `https://id.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
        );
        const extract =
          summary.extract || search.query.search[0].snippet.replace(/<[^>]+>/g, '');
        const link = summary.content_urls?.desktop?.page;
        await alert.card({
          title: `📚 ${summary.title || title}`,
          thumbUrl: summary.thumbnail?.source || thumbnail,
          body: `${extract.slice(0, 900)}${link ? `\n\n🔗 ${link}` : ''}`,
        });
      } catch (err) {
        alert.send(`Gagal mengambil Wikipedia: ${err.message}`, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= TRANSLATE =================
    case 'tr':
    case 'translate': {
      const target = (args[0] || '').toLowerCase();
      const isi = args.slice(1).join(' ');
      if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/.test(target) || !isi) {
        return alert.queryAlert('Contoh: .tr en selamat pagi dunia');
      }
      try {
        const res = await translateText(isi, target);
        await alert.card({
          title: '🌐 Translate',
          thumbUrl: thumbnail,
          body: box('Terjemahan', [
            `◉ Dari   : ${res.source}`,
            `◉ Ke     : ${target}`,
            `◉ Hasil  : ${res.translated}`,
          ]),
        });
      } catch (err) {
        alert.send(`Gagal menerjemahkan: ${err.message}`, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= DNS / IP =================
    case 'ip':
    case 'dns': {
      if (!text) return alert.queryAlert('Contoh: .ip google.com');
      const domain = text
        .trim()
        .replace(/^https?:\/\//i, '')
        .split('/')[0]
        .toLowerCase();
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
        return alert.queryAlert('Domain tidak valid. Contoh: .ip google.com');
      }
      try {
        const [v4, v6] = await Promise.allSettled([
          dns.resolve4(domain),
          dns.resolve6(domain),
        ]);
        const ipv4 = v4.status === 'fulfilled' ? v4.value : [];
        const ipv6 = v6.status === 'fulfilled' ? v6.value : [];
        if (!ipv4.length && !ipv6.length) {
          return alert.send(
            `Domain ${domain} tidak memiliki record A/AAAA.`,
            '⚠️ GAGAL',
            'error',
          );
        }
        await alert.card({
          title: '🌐 DNS Lookup',
          thumbUrl: thumbnail,
          body: box(domain, [
            ...ipv4.map((ip) => `◉ A    : ${ip}`),
            ...ipv6.map((ip) => `◉ AAAA : ${ip}`),
          ]),
        });
      } catch (err) {
        alert.send(`Lookup gagal: ${err.message}`, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= NPM INFO =================
    case 'npm':
    case 'npminfo': {
      const pkg = text.trim();
      if (!pkg) return alert.queryAlert('Contoh: .npm axios');
      if (!/^(@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/i.test(pkg)) {
        return alert.queryAlert('Nama package tidak valid. Contoh: .npm axios');
      }
      try {
        const info = await getJson(
          `https://registry.npmjs.org/${encodeURIComponent(pkg)}/latest`,
        );
        const lines = [
          `◉ Nama    : ${info.name || pkg}`,
          `◉ Versi   : ${info.version || '-'}`,
          `◉ Lisensi : ${info.license || '-'}`,
          `◉ Deskripsi: ${(info.description || '-').slice(0, 240)}`,
        ];
        if (info.homepage) lines.push(`◉ Homepage: ${info.homepage}`);
        await alert.card({
          title: '📦 NPM Package',
          thumbUrl: thumbnail,
          body: box('Info Package', lines),
        });
      } catch (err) {
        alert.send(
          `Package "${pkg}" tidak ditemukan atau gagal diambil.`,
          '⚠️ GAGAL',
          'error',
        );
      }
      return true;
    }

    // ================= PENGINGAT =================
    case 'remind':
    case 'reminder':
    case 'pengingat': {
      const first = (args[0] || '').toLowerCase();

      if (first === 'list') {
        const list = listReminders(m.chat);
        if (!list.length) return reply('Tidak ada pengingat aktif di chat ini.');
        const lines = list.map(
          (r) => `◉ #${r.id} · ${sisaWaktu(r.dueAt)} lagi · ${r.text}`,
        );
        await alert.card({
          title: '⏰ Daftar Pengingat',
          thumbUrl: thumbnail,
          body: box('Pengingat Aktif', lines),
        });
        return true;
      }

      if (first === 'cancel') {
        const id = args[1];
        if (!id) return alert.queryAlert('Contoh: .remind cancel 1');
        const batal = cancelReminder(m.chat, id);
        return batal
          ? reply(`✅ Pengingat #${id} dibatalkan.`)
          : alert.send(
              `Pengingat #${id} tidak ditemukan.`,
              '⚠️ GAGAL',
              'error',
            );
      }

      const durationMs = parseDuration(args[0]);
      const pesan = args.slice(1).join(' ').trim();
      if (!durationMs || durationMs <= 0) {
        return alert.queryAlert(
          'Format: .remind <durasi> <pesan>\nContoh: .remind 10m minum obat\nDaftar: .remind list · Batalkan: .remind cancel <id>',
        );
      }
      if (durationMs > 30 * 86_400_000) {
        return alert.send('Durasi maksimal pengingat 30 hari.', '⚠️ GAGAL', 'error');
      }
      if (!pesan) {
        return alert.queryAlert('Pesannya mana? Contoh: .remind 10m minum obat');
      }

      const rec = addReminder({
        chatId: m.chat,
        text: pesan,
        durationMs,
        onFire: async () => {
          await alert.card({
            title: '⏰ Pengingat',
            thumbUrl: thumbnail,
            chat: m.chat,
            quoted: null,
            body: box('Waktunya!', [
              `◉ Pesan : ${pesan}`,
              `◉ User  : ${ctx.pushname || 'kamu'}`,
            ]),
          });
        },
      });

      await alert.card({
        title: '⏰ Pengingat Dipasang',
        thumbUrl: thumbnail,
        body: box('Detail', [
          `◉ ID     : #${rec.id}`,
          `◉ Waktu  : ${new Date(rec.dueAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
          `◉ Pesan  : ${pesan}`,
        ]),
      });
      return true;
    }

    // ================= STICKER IMAGE =================
    case 'sticker':
    case 'stiker':
    case 's': {
      if (!/image\//.test(mime)) {
        return alert.queryAlert(
          'Kirim/reply gambar dengan caption .sticker (video butuh ffmpeg).',
        );
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const sticker = await sharp(media, { animated: /gif/i.test(mime) })
          .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        await sock.sendMessage(m.chat, { sticker }, { quoted: m });
      } catch (err) {
        alert.send(`Gagal membuat sticker: ${err.message}`, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    // ================= STICKER → IMAGE =================
    case 'toimg':
    case 'toimage': {
      if (!/webp|sticker/.test(mime)) {
        return alert.queryAlert('Reply sticker dengan caption .toimg');
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const png = await sharp(media).png().toBuffer();
        await sock.sendMessage(
          m.chat,
          { image: png, caption: '🖼️ Sticker → Image' },
          { quoted: m },
        );
      } catch (err) {
        alert.send(`Gagal konversi sticker: ${err.message}`, '⚠️ GAGAL', 'error');
      }
      return true;
    }

    default:
      return false;
  }
}
