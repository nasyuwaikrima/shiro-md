# ARCHITECTURE — Shiro MD 2.0.0 (kondisi aktual)

> Artefak Phase 00 (System Audit). Gambaran arsitektur **aktual** per commit
> `7609d0a`, bukan target. Target arsitektur 2.x ada di `ROADMAP.md` (§ Roadmap
> Engineering 2.x) dan hasil perubahannya dicatat di CHANGELOG per rilis.

## Ringkasan

Shiro MD adalah bot WhatsApp satu-proses berbasis Baileys 7 (WhiskeySockets),
ESM penuh, Node.js ≥ 22.13. Tidak ada database eksternal: autentikasi sesi
pakai SQLite (`node:sqlite`), seluruh state aplikasi pakai file JSON di `data/`
dengan atomic write (tmp + rename).

## Alur pesan (data flow)

```
WhatsApp Web protocol
   │
   ▼
core/socket.js ── makeWASocket (autoConnect:false, useSqliteAuthState,
   │              defaultReconnectPolicy) + socket-extras (sendText dll)
   ▼
sock.ev 'messages.upsert'  (index.js)
   │  1. buka bungkus ephemeralMessage
   │  2. storeMessage() → store in-memory (cap FIFO 5000)
   │  3. filter: hanya type 'notify', bukan status@broadcast
   ▼
core/serializer.js smsg() ── pesan mentah → objek `m` (reply, quoted, mtype)
   ▼
handler.js ── satu fungsi 445 baris, urutan:
   │  filter protokol (echo bot, pesan > 10 menit)
   │  resolve identitas LID → PN (pnForLid, lidMapping)
   │  gate: mode self → ban → antilink → game check → AI mention
   │  bangun ctx (permission, user DB, group metadata, reply, alert)
   │  pacing feedback (⏳ → sticker → typing → jeda)
   │  premium gate → plugin → autoread → limit → exp → dispatch
   ▼
core/plugin-loader.js ── loadPlugins() (dynamic import, cache-busting
   │                      ?v=Date.now() per pesan) → handlePlugins()
   ▼
commands/index.js dispatchCommand() ── 8 modul command berurutan,
   │  first-wins; jatuh ke defaultHandler (eval owner =>, >, $)
   ▼
lib/*.js ── users / bans / groups / games / ai / feedback / alert /
            carousel / menu / registry / style / reminders / calc
   │
   ▼
data/*.json ── atomic write (tmp + rename), in-memory db per modul
```

## Peta modul & tanggung jawab

| Modul | Tanggung jawab | LOC | Catatan audit |
| --- | --- | --- | --- |
| `index.js` | Wiring event socket, sweeper ban/grup, shutdown | 124 | `process.exit` langsung di beberapa jalur socket |
| `handler.js` | Context + gating + dispatch per pesan | 445 | Monolith; satu try/catch besar |
| `core/socket.js` | Auth SQLite, pairing code, connection.update | 207 | Fatal code → `process.exit(1)` tanpa cleanup |
| `core/serializer.js` | Pesan mentah → objek `m` | 159 | Stabil, dipakai semua jalur |
| `core/store.js` | Store pesan + cache metadata group (in-memory) | 103 | `loadMessage` linear scan O(n) |
| `core/plugin-loader.js` | Import plugin ESM + gate permission plugin | 98 | Re-import semua plugin **setiap pesan** |
| `core/preview.js` | Antrean preview desain → owner | 307 | Di luar scope audit mendalam |
| `commands/*.js` (8 file) | Command bawaan per kategori | ±2500 | First-wins dispatcher |
| `lib/users.js` | Ekonomi: saldo, exp/level, limit, checkin, ref | 337 | db in-memory + saveDB atomic |
| `lib/bans.js` | Ban permanen/berbasis waktu + cooldown notify | 131 | Pola sama dengan users.js |
| `lib/groups.js` | Tier grup free/premium, antilink, welcome | ±150 | Pola sama dengan users.js |
| `lib/registry.js` | Enumerasi command (scan source file) + marker | 249 | Cache index + invalidate manual |
| `lib/games.js` | Sesi tebak per-chat (in-memory) | — | Hilang saat restart (by design) |
| `lib/ai.js` | AI Shiro (NVIDIA) + riwayat per-chat | — | Cooldown per user |
| `lib/feedback.js` | Pacing pesan (react/sticker/typing/jeda) | 145 | Decoration-safe |
| `plugins/*.js` (8 file) | Plugin komunitas, hot-reload | ±400 | Lifecycle minim |

## Pola persistensi (berulang di 3 modul)

`users.js`, `bans.js`, `groups.js` masing-masing mengimplementasikan pola
yang sama secara terpisah:

1. Baca JSON saat import modul (`JSON.parse(readFileSync)`, fallback `{}`).
2. Mutasi objek db in-memory.
3. `save()`: `writeFileSync(tmp)` → `renameSync(tmp, file)` (atomic di POSIX).

Konsekuensi: satu-proses-safe, crash-safe (rename atomik), tapi tidak ada
serialisasi tulis antar-file, tanpa deteksi korupsi, tanpa backup, tanpa
versi schema. Lihat TECHNICAL_DEBT.md #4–#6.

## Dependensi kunci

| Paket | Versi | Peran |
| --- | --- | --- |
| `@whiskeysockets/baileys` | ^7.3.1 | Engine WhatsApp (WA Web protocol) |
| `pino` | ^10 | Logger Baileys internal (bukan logger aplikasi) |
| `axios`, `form-data` | — | HTTP downloader/API |
| `cheerio` | — | Scraping downloader |
| `sharp` | — | Resize/gambar (banner, sticker) |
| `yt-search` | — | Pencarian YouTube |
| `archiver` | ^8 | `.backup` (zip script) |
| `chalk`, `moment-timezone`, `link-preview-js`, `file-type` | — | Utilitas |

Tidak ada framework test eksternal — pakai `node --test` bawaan.

## Batasan yang diketahui desain (bukan bug)

- Store pesan in-memory: quoted/resend hanya selama proses hidup.
- State runtime (`state.js`: self/autoread/welcome/goodbye) reset saat restart.
- Sesi game tebak & cooldown AI in-memory.
- Deduplication pesan: belum ada (hanya age guard 10 menit).