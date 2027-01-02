# Shiro MD

WhatsApp bot base berbasis [Baileys 7](https://baileys.wiki) (WhiskeySockets) —
ESM penuh, session SQLite, plugin system hot-reload, dan command bawaan
(group, downloader, tools, owner).

> 📐 **Arsitektur & akses** — data lengkap, matriks peran, alur sistem, dan
> rencana ke depan: [`ARCHITECTURE.md`](ARCHITECTURE.md).

> **v2.0.0 — Restorasi.** Proyek yang terbengkalai ini dihidupkan kembali:
> migrasi dari fork Baileys 6.x lawas (`socketon`) ke Baileys **7.3.1** resmi,
> konversi CommonJS → ESM, bersih-bersih dependensi, dan penataan ulang
> struktur proyek. Rincian lengkap di pull request migrasi.

## Fitur

- 🔗 **Pairing code** — login tanpa scan QR (kode 8 karakter)
- 💾 **Session SQLite** — `node:sqlite` bawaan Node, atomik & cross-process
- ♻️ **Auto-reconnect** — ditangani Baileys (`defaultReconnectPolicy`), bukan loop manual
- 🧩 **Plugin ESM hot-reload** — tambah/hapus plugin lewat WhatsApp tanpa restart
- 🎠 **Menu carousel** — `.menu`, `.menu <kategori>`, `.allmenu`, dan hasil `.ytsearch` dikirim sebagai carousel interaktif Baileys (kartu bergambar + tombol)
- 👥 **Welcome/goodbye, antilink, downloader, limit user, saldo/level**
- 💰 **Ekonomi** — checkin streak, referral (link shiro-cloud), game tebak, leaderboard, transfer saldo, exp/level
- 🚫 **Ban user** — permanen atau berbasis waktu (`30m/2h/7d`), auto bebas
- 💎 **Grup free/premium** — antilink, welcome custom, sewa premium grup
- 🏢 **Multi-grup** — organization → workspace → groups, config terpusat (antilink, welcome/goodbye), peran owner org & admin workspace
- 🛠️ **Tools harian** — kalkulator aman, hash, base64, password generator, QR, shortlink, cuaca, Wikipedia, translate, DNS lookup, info npm, pengingat, sticker/to-image
- 🤖 **AI Shiro** — tag bot di grup (`@shiro <pertanyaan>`) + `.ai` (NVIDIA)
- ⏳ **Pacing pesan** — react → sticker → typing → jeda acak → hasil → ✅
- 🌏 **Sadar LID** — permission owner/admin tetap benar di era JID `@lid`
- 📚 **Katalog premium 700 fitur** — 18 kategori (`DAFTAR-COMMAND.md`), menu dinamis `.daftar [kategori]`, kuota API harian berbobot, backup db `.backupdb` (owner), panel statistik `.panelowner` (owner)
- 🧪 **2.141 test** — semua command ter-guard registry, `data/` bebas sentuhan test

## Env opsional API (default off)

```bash
SHIRO_API_CACHE=1   # cache TTL untuk command ber-API (hemat kuota provider)
SHIRO_RATE_LIMIT=1  # jeda per chat per fitur API
```

Kuota API harian (60 poin/user, bobot per fitur) selalu aktif tanpa env —
lihat `.panelowner` untuk monitoring.

## Requirements

- **Node.js ≥ 22.13** (diperlukan `node:sqlite` untuk session & ESM penuh)
- ffmpeg **opsional** (hanya jika butuh convert media lanjutan)

## Instalasi

```bash
git clone https://github.com/nasyuwaikrima/shiro-md.git
cd shiro-md
npm install
npm start        # produksi
npm run dev      # development (auto-restart saat file berubah)
```

Saat pertama kali jalan, bot meminta nomor WhatsApp lalu menampilkan
**pairing code**:

1. Buka WhatsApp di HP → **Perangkat tertaut** → **Tautkan perangkat**
2. Pilih **"Tautkan dengan nomor telepon instead"**
3. Masukkan kode 8 karakter yang muncul di terminal

Session tersimpan di `session/shiro.db` — tidak perlu pair ulang setelah restart.
Untuk logout permanen: hapus folder `session/` lalu jalankan ulang.

## Konfigurasi

Semua konfigurasi ada di [`src/config.js`](src/config.js):

| Key            | Fungsi                                      |
| -------------- | ------------------------------------------- |
| `owner`        | Nomor owner (format `628xxxx`, tanpa `+`)   |
| `prefa`        | Prefix command (`''` = tanpa prefix)        |
| `thumbnail`    | Gambar default menu                         |
| `mess`         | Pesan error standar                         |
| `pairingCode`  | Kode pairing 8 karakter                      |
| `logLevel`     | Level log Baileys (`silent`/`info`/`debug`) |

Owner tambahan dikelola lewat command `.addowner` / `.delowner`
(tersimpan di `data/owner.json`). Mode runtime (`self`/`public`, `autoread`,
`welcome`/`goodbye`) diubah lewat command owner — reset saat restart.
Data user/ban/grup ada di `data/*.json` (LID-aware, atomic write).
Key AI via env `NVIDIA_API_KEY` (fallback `src/config.js`);
lokasi data di-override `SHIRO_DATA_DIR` (dipakai test).

Owner Center (M16/M17) via env `OWNER_CENTER_TOKEN` (wajib, min 8
karakter — tanpa token fitur mati/fail-closed), opsional
`OWNER_CENTER_HOST` (default `127.0.0.1` — loopback only),
`OWNER_CENTER_PORT` (default `8787`), dan `OWNER_CENTER_PROXY=1`.
Buka `http://host:port/?token=...`; API `/api/*` pakai header
`Authorization: Bearer <token>`. Semua data hanya GET; satu-satunya
jalur tulis adalah `POST /api/command` (command proxy, M17) — opt-in
via `OWNER_CENTER_PROXY=1`, rate-limited 30/menit, satu konkurensi,
tiap eksekusi ter-audit ke incident log (`type: center`). Trust model:
pemegang token = setara owner bot.

```bash
npm test         # node --test — fondasi ekonomi/ban/grup/game/registry
```

## Struktur proyek

```
shiro-md/
├── src/
│   ├── index.js              # entry point: wiring event socket
│   ├── config.js             # konfigurasi statis (owner, AI key, dll)
│   ├── state.js              # state runtime (self, autoread, welcome, goodbye)
│   ├── paths.js              # path proyek (ROOT, DATA_DIR, dll)
│   ├── handler.js            # bangun context pesan + dispatch + gating
│   ├── core/
│   │   ├── socket.js         # buat socket, auth SQLite, pairing, lifecycle
│   │   ├── socket-extras.js  # method bantu socket (sendText, getFile, dll)
│   │   ├── serializer.js     # smsg: pesan mentah → objek m (reply/quoted)
│   │   ├── store.js          # store pesan in-memory + cache metadata group
│   │   └── plugin-loader.js  # loader plugin ESM (dynamic import)
│   ├── lib/
│   │   ├── users.js          # DB user: saldo, exp/level, limit, checkin, referral
│   │   ├── bans.js           # ban user permanen + berbasis waktu
│   │   ├── groups.js         # tier grup free/premium, antilink, welcome custom
│   │   ├── organization.js   # struktur org→ws→grup, config berjenjang, peran
│   │   ├── incidents.js      # jejak audit aksi keamanan (cap FIFO 500)
│   │   ├── games.js          # engine tebak per-chat
│   │   ├── ai.js             # AI Shiro (NVIDIA) + riwayat per-chat
│   │   ├── feedback.js       # pacing pesan (react/sticker/typing/jeda)
│   │   ├── alert.js          # alert interaktif (premium/limit/error)
│   │   ├── carousel.js       # kirim carousel interaktif + banner kartu menu
│   │   ├── menu.js           # renderer .menu / kategori / .allmenu (carousel)
│   │   ├── calc.js           # parser kalkulator aman (tanpa eval)
│   │   ├── reminders.js      # pengingat in-memory per chat
│   │   ├── style.js          # contextInfo + dekorasi teks (box/bar/hms)
│   │   └── registry.js       # enumerasi command + marker limit/premium
│   ├── commands/             # command bawaan (dipisah per kategori)
│   │   ├── index.js          # dispatcher + eval owner (=>, >, $)
│   │   ├── main.js           # menu, ping, runtime, owner, saldo, cekidch
│   │   ├── group.js          # promote/demote, kick, tagall, linkgc, dll
│   │   ├── owner.js          # welcome, setppbot, self/public, case manager
│   │   ├── organization.js   # .org — kelola organisasi/workspace/grup
│   │   ├── tools.js          # remini, tourl, konverter CJS↔ESM
│   │   ├── utility.js        # kalk, hash, b64, qr, cuaca, wiki, dns, sticker, dll
│   │   ├── download.js       # play, ytsearch (carousel), ytmp4, downloader aio
│   │   └── custom.js         # case runtime (.addcase menyisip ke sini)
│   ├── lib/
│   │   ├── users.js          # database user (limit, saldo, level)
│   │   ├── alert.js          # pesan notifikasi (premium, limit, dll)
│   │   ├── uploader.js       # Catbox/Telegraph/Uguu/Flonime
│   │   ├── savetube.js       # downloader YouTube
│   │   ├── participants.js   # welcome/goodbye event group
│   │   └── case-manager.js   # .addcase/.delcase runtime
│   ├── plugins/              # plugin komunitas (ESM, hot-reload)
│   └── utils/
│       └── message.js        # utilitas waktu/format/HTTP
├── data/
│   ├── owner.json            # owner tambahan
│   ├── premium.json          # user premium
│   ├── users.json            # database user (gitignored, auto-create)
│   ├── organizations.json    # struktur komunitas (gitignored, auto-create)
│   └── incidents.json        # jejak audit keamanan (gitignored, cap 500)
├── session/                  # session SQLite (gitignored)
├── CONTRIBUTING.md           # aturan git & alur kerja
└── package.json
```

## Command bawaan

| Kategori | Command |
| -------- | ------- |
| Utama    | `.menu` `.allmenu` `.ping` `.runtime` `.totalfitur` `.owner` `.saldo` `.cekidch` |
| Ekonomi  | `.checkin` `.ref` `.tebak` `.top` `.tf` |
| Group    | `.promote` `.demote` `.kick` `.open` `.close` `.tagall` `.hidetag` `.linkgc` `.resetlinkgc` `.groupinfo` `.adminlist` `.quietset` `.senyap` |
| Owner    | `.welcome` `.goodbye` `.setppbot` `.delppbot` `.autoread` `.self` `.public` `.addowner` `.listowner` `.delowner` `.addcase` `.delcase` `.listcase` `.getcase` `.org` `.incidents` `.security` |
| Tools    | `.remini` `.tourl` `.case2plugin` `.cjs2esm` `.esm2cjs` `.kalk` `.hash` `.b64` `.b64d` `.password` `.qr` `.short` `.cuaca` `.wiki` `.tr` `.ip` `.npm` `.remind` `.sticker` `.toimg` |
| Download | `.play` `.ytmp3` `.ytmp4` `.ytsearch` `.spotifyplay` `.pin` `.download` `.aio` (+ ±50 situs via aio) |
| Plugin   | `.addplugin` `.delplugin` `.getplugin` `.listplugin` `.backup` |

Eval owner (butuh mode owner): `=> kode` (eval async), `> kode` (eval),
`$ perintah` (shell).

## Komunitas multi-grup (`.org`)

Struktur **Organization → Workspace → Groups** untuk mengelola banyak grup
dengan branding & keamanan terpusat. Data: `data/organizations.json`
(gitignored, auto-create).

### Peran

| Peran | Siapa | Bisa |
| --- | --- | --- |
| Owner bot | `config.owner` / `.addowner` | semua command, semua organisasi |
| Owner organisasi | pembuat org / `.org owner` | kelola org-nya: workspace, grup, config |
| Admin workspace | ditunjuk saat `.org ws <org> <nama>` | grup & config di workspace-nya saja |
| Member | — | `.org buat` (maks 3 organisasi/nomor, jadi owner org-nya) |

Akses **fail-closed** — peran yang tidak dikenali selalu ditolak.

### Command

| Command | Fungsi |
| --- | --- |
| `.org daftar` / `.org dashboard` | daftar / pohon org + badge fitur aktif |
| `.org buat <nama>` | buat organisasi baru |
| `.org ws <org> <nama>` | tambah workspace |
| `.org grup <ws>` | daftarkan grup saat ini (jalankan dari dalam grup) |
| `.org pindah <ws>` | pindahkan grup ke workspace lain (config ikut) |
| `.org lepas` | lepaskan grup dari organisasi |
| `.org info` / `.org config` | struktur + peranmu / config efektif grup |
| `.org owner <org> <nomor>` | transfer kepemilikan (owner bot) |

### Config berjenjang

Config dibaca berjenjang, **yang paling spesifik menang**:

```
grup (.org set)  >  workspace (.org setws)  >  organisasi (.org setorg)
                        di atas basis groups.json (.antilink, .welcomeset, ...)
```

| Key | Efek |
| --- | --- |
| `antilink` | `on`/`off` — link invite dari non-admin dihapus otomatis |
| `antilinkKick` | angka — pelanggar ke-N di-kick otomatis (mis. `.org setorg antilinkKick 3`); jejak di `.incidents` |
| `customWelcome` | template welcome — placeholder `{user}` `{grup}` `{total}` |
| `customGoodbye` | template goodbye — `{total}` = sisa member |
| `quietStart` / `quietEnd` | jam tenang (WIB 0-23, boleh lewat tengah malam) — welcome/goodbye/peringatan disenyapkan; antilink tetap menghapus. Set via `.org setorg quietStart 22` + `.org setorg quietEnd 6`, atau per grup premium: `.quietset 22-6` |

Contoh: `.org setorg antilink on` → semua grup dalam organisasi terlindungi,
tanpa peduli tier premium grup (keputusan ada di pemilik org). Mengosongkan
value (`.org set antilink`) menghapus key → kembali ke tingkat atas / basis.

Welcome/goodbye per grup premium (di luar organisasi) tetap lewat
`.welcomeset` / `.goodbyeset` — reset dengan `hapus`.

### Yang perlu diingat

- **Bot harus admin** di grup — tanpa itu antilink tidak menyala (bot tidak
  punya wewenang menghapus pesan orang lain).
- **Owner bot & admin grup kebal antilink** — by design, mereka berhak
  membagikan link. Tes dengan akun member biasa.
- Peringatan antilink tidak mengutip pesan (jejak link hilang total);
  pelanggar ditag via mention.

## Membuat plugin

Plugin = file ESM di `src/plugins/`, default export function + property
`.command`. Bisa ditulis langsung lewat WhatsApp (`.addplugin`, reply kode)
atau manual:

```js
// src/plugins/ucapan.js
async function handler(m, { text, reply, sock, isOwn }) {
  if (!text) return reply('Contoh: .ucapan halo')
  await reply(`Kamu bilang: ${text}`)
}

handler.command = ['ucapan']   // array, atau RegExp: /^ucapan$/i
handler.owner = false          // opsional: true = hanya owner
handler.premium = false        // opsional: true = hanya premium
handler.group = false          // opsional: true = hanya group

export default handler
```

Context plugin: `{ sock, conn, m, text, q, args, command, cmd, prefix,
usedPrefix, isCmd, isOwn, isOwner, isPremium, isGroup, isPrivate,
isBotAdmins, isAdmins, quoted, mime, groupMetadata, participants, user,
mess, reply, alert, fetchJson, sleep, formatSize, botNumber, pushname }`.

## Catatan migrasi Baileys 7

- **ESM only** — Baileys 7 tidak mendukung CommonJS; seluruh proyek `"type": "module"`.
- **Session** — `useSqliteAuthState` (pengganti `useMultiFileAuthState` yang deprecated).
- **Store** — `makeInMemoryStore` dihapus; ganti store in-memory + opsi
  `getMessage` sesuai [dokumentasi data-store](https://baileys.wiki/concepts/data-store).
- **Reconnect** — `autoConnect: false` + kebijakan reconnect bawaan Baileys;
  loop `connectToWhatsApp()` manual tidak diperlukan lagi.
- **LID** — JID pengirim di group bisa berupa `@lid`; check owner/admin
  membandingkan semua format ID (`id`, `lid`, `phoneNumber`).
- **Interactive** — menu pakai `interactive`/`list` (API modern yang rendering
  di semua platform); `externalAdReply` dan `single_select` lawas sudah tidak
  didukung.

## Alur kerja git

Lihat [`CONTRIBUTING.md`](CONTRIBUTING.md). Ringkasnya:

| Kondisi | Aksi |
| --- | --- |
| Perubahan trivial & aman | commit langsung ke `main` |
| Fitur / fix / refactor | branch → PR → **squash merge** |
| Migrasi besar / restore | branch → PR → merge commit → tag rilis |

Semua commit memakai [Conventional Commits](https://www.conventionalcommits.org/):
`feat(commands): add .ytmp3 downloader`.

## Credit

Dibuat & dipelihara oleh **[nasyuwaikrima](https://github.com/nasyuwaikrima)**.
Dibangun di atas [Baileys](https://baileys.wiki) (WhiskeySockets) — MIT licensed.

## Lisensi

[MIT](LICENSE) — lihat `package.json`.
