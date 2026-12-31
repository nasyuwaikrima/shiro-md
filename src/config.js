// Konfigurasi utama bot.
// Edit file ini untuk mengubah owner, prefix, pesan error, dll.
// Untuk perubahan runtime (self/public, autoread, welcome/goodbye) gunakan
// command owner — nilainya ada di src/state.js dan tidak disimpan di sini.

/** Nomor owner (format internasional tanpa +, mis. 628xxxx). */
export const owner = ['6282224406499'];

/** Nama owner, dipakai di menu dan vcard. */
export const namaown = 'nasyuwaikrima';

/** Nama bot yang tampil di menu. */
export const botName = 'Shiro MD';

/** Channel (newsletter) yang otomatis di-follow saat bot connect. */
export const autoFollowChannels = ['120363276206770314@newsletter']; // Shiro - MD

/** Channel info utama (dipakai di template pesan).
 *  HARUS salah satu channel di autoFollowChannels — label "diteruskan dari
 *  channel" yang menunjuk channel asing/tidak dikenal bikin klien WhatsApp
 *  buang pesan senyap (silent drop). */
export const idch = '120363276206770314@newsletter'; // Shiro - MD

/** Link invite channel — dipakai di teks alert (matched-text kartu OG). */
export const channelInvite =
  'https://whatsapp.com/channel/0029VaeNhn28V0tllW8HWs2R';

/** Prefix command. String kosong '' artinya tanpa prefix. */
export const prefa = ['', '!', '.', ',', '/', '🐤', '🗿'];

/** Thumbnail default untuk pesan interaktif (banner menu + alert error).
 *  Jangan pakai path lama /f/818303.png — sudah 404 (29 Des). */
export const thumbnail = 'https://shirocloud.nasyuwaikrima.cv/f/shiro/menu';

/** Banner fitur speed test (.speed) — kotak form di gambar diisi nilai asli
 *  saat kirim (lihat speedBanner di lib/style.js). */
export const speedThumb =
  'https://shirocloud.nasyuwaikrima.cv/f/shiro/shirospeed';

/** Banner balasan "command tidak ditemukan" — form Command & Kemiripan
 *  Command diisi saat kirim (lihat similarityBanner di lib/style.js). */
export const similarityThumb =
  'https://shirocloud.nasyuwaikrima.cv/f/shiro/similaritycommand';

/** Avatar fallback kalau user tidak punya foto profil. */
export const thumb = 'https://files.catbox.moe/3l75pp';

/** Website — tampil di baris "Website" pada Info Bot di .menu.
 *  Kosongkan untuk menyembunyikan barisnya. */
export const website = 'https://shirocloud.nasyuwaikrima.cv';

/** Pairing code 8 karakter saat login pertama kali. */
export const pairingCode = 'SHIROOMD';

/** Level log Baileys: 'silent' | 'fatal' | 'error' | 'warn' | 'info' | 'debug'. */
export const logLevel = process.env.LOG_LEVEL || 'silent';

/**
 * Message processing engine (Phase 02). Concurrency & limit bisa dioverride
 * env supaya tuning produksi tanpa edit kode.
 */
export const messageQueue = {
  /** Task handler yang jalan serentak (chat berbeda boleh paralel). */
  concurrency: Number(process.env.SHIRO_QUEUE_CONCURRENCY) || 5,
  /** Batas antrean per chat — lewat = pesan terlama dibuang (anti-flood). */
  perChatLimit: Number(process.env.SHIRO_QUEUE_PER_CHAT) || 20,
  /** Timeout eksekusi satu pesan; slot kembali walau run() masih hidup. */
  taskTimeoutMs: Number(process.env.SHIRO_QUEUE_TIMEOUT_MS) || 120_000,
  /** TTL dedupe pesan masuk (jendela redelivery WhatsApp). */
  dedupTtlMs: 5 * 60_000,
};

/**
 * AI Shiro — NVIDIA integrate API (fitur mention @bot & .ai).
 *
 * WAJIB via env NVIDIA_API_KEY (atau --env-file=.env). Fallback hardcoded
 * dulu pernah ada dan ter-commit di repo (R-06/TD-17) — tanpa env, fitur AI
 * degrade dengan pesan error ramah (guard di lib/ai.js), bot tetap hidup.
 */
export const nvidiaApiKey = process.env.NVIDIA_API_KEY || '';
/** Model: cepat + kuat Bahasa Indonesia, pas untuk persona Shiro. */
export const nvidiaModel = 'z-ai/glm-5.3-flash';

/**
 * Owner Center read-only (M16) — dashboard web monitoring.
 * TOKEN kosong = fitur MATI (fail-closed) — tidak ada default token.
 * Host default loopback: dashboard tidak pernah terekspos jaringan
 * kecuali OWNER_CENTER_HOST diset eksplisit oleh operator.
 */
export const ownerCenterToken = process.env.OWNER_CENTER_TOKEN || '';
export const ownerCenterHost = process.env.OWNER_CENTER_HOST || '127.0.0.1';
export const ownerCenterPort = Number(process.env.OWNER_CENTER_PORT || 8787);
/** Command proxy (M17) — jalur tulis POST /api/command. Opt-in ketat:
 *  hanya '1'/'true' yang mengaktifkan; selain itu endpoint menolak 403. */
export const ownerCenterProxy = (process.env.OWNER_CENTER_PROXY || '').toLowerCase();

/** Pesan error standar. */
export const mess = {
  owner: 'Maaf hanya untuk owner bot',
  prem: 'Maaf hanya untuk pengguna premium',
  admin: 'Maaf hanya untuk admin group',
  botadmin: 'Maaf bot harus dijadikan admin',
  group: 'Maaf hanya dapat digunakan di dalam group',
  private: 'Silahkan gunakan fitur di private chat',
};
