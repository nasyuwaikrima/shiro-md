# AUDIT REPORT — Phase 00: System Audit & Baseline

> Tanggal audit: 30 Desember 2026 · Basis: commit `7609d0a` (main) ·
> Metodologi: pembacaan seluruh `src/` (7.593 LOC, 48 file) + baseline test.

## Ringkasan eksekutif

Fondasi fungsional Shiro MD 2.0.0 sehat: 71/71 test lulus, pola atomic write
konsisten, handler sadar-LID, dan tidak ada bug kritis yang menjatuhkan proses
pada jalur normal. Risiko utama bukan pada fitur, melainkan pada **ketahanan
(resilience)**: tidak ada logger terpusat, tidak ada error boundary proses,
plugin di-reimport setiap pesan, pemrosesan pesan tanpa dedupe/queue/timeout,
dan fatal connection code Kill proses tanpa cleanup. Semua temuan di bawah
dipetakan ke fase roadmap 2.x.

## Temuan per komponen

### 1. Entry point & lifecycle (`index.js`) — P1

- **F-01** Tidak ada handler `process.on('uncaughtException')` /
  `unhandledRejection`. Rejection yang tidak tertangkap di jalur async event
  (Baileys internal, timer feedback) dapat menjatuhkan proses tanpa kabar.
- **F-02** Graceful shutdown hanya `sock.destroy()` + `process.exit(0)`;
  tidak ada menunggu task yang sedang berjalan selesai, tidak ada cleanup
  sweeper/timer secara eksplisit (interval di-`unref` — benar, tapi tidak
  di-`clearInterval`).
- **F-03** `sweeper` 1 jam tidak bisa dihentikan/diinspeksi dari luar.

### 2. Socket lifecycle (`core/socket.js`) — P0

- **F-04** Empat jalur fatal (`loggedOut`, `connectionReplaced`, `forbidden`,
  `multideviceMismatch`) memanggil `process.exit(1)` langsung: sweeper,
  antrean preview, dan task pesan yang sedang berjalan terminate paksa.
- **F-05** Tidak ada state machine koneksi — status hanya dicetak. Tidak ada
  penghitungan reconnect, tidak ada pelacakan kesehatan koneksi untuk
  diagnostik (`.health` tidak bisa melaporkan reconnect count).
- **F-06** `connect()` pertama yang reject hanya di-log; proses hidup tanpa
  socket dengan harapan reconnect policy — kabul, tapi state tidak terlihat.

### 3. Serializer & handler — P2

- **F-07** `handler.js` 445 baris dengan satu try/catch raksasa; sulit
  menguji unit per-tahap (gate ban, antilink, limit) tanpa mock socket penuh.
- **F-08** Age guard 10 menit bagus, tapi **tidak ada deduplication ID**:
  redelivery WhatsApp (jarang, tapi terjadi setelah reconnect) causes
  eksekusi ganda — berbahaya untuk operasi ekonomi (`.tf` transfer dobel).
- **F-09** Error di dalam handler dikirim alert "system error" ke chat user —
  benar secara UX, tapi error-nya sendiri hanya `console.error` tanpa konteks
  (chat, user, command, stack terstruktur).

### 4. Permission & identity — P3 (sehat)

- Resolve LID → PN (`pnForLid` + `lidMapping`) sudah benar dan defense-in-depth
  (semua format ID dibandingkan). Cooldown notifikasi ban mencegah spam.
- Catatan: `readJidSet` membaca `owner.json`/`premium.json` dari disk **setiap
  pesan** (2× readFileSync per pesan) — murah tapi tidak perlu.

### 5. Plugin loader & hot-reload (`core/plugin-loader.js`) — P0

- **F-10** `loadPlugins()` dipanggil **setiap pesan masuk** (handler.js:357,
  dan lagi via `pluginCommands()` di registry untuk command tak dikenal):
  semua file plugin di-import ulang dengan cache-busting `?v=Date.now()` —
  I/O + parse berulang, dan module registry ESM tumbuh tanpa batas per pesan
  (potensi memory leak jangka panjang: tiap import cache-bust = modul baru).
- **F-11** Validasi plugin minim: hanya `typeof function` + `.command`
  array/RegExp. Tidak ada detach/cleanup, tidak ada timeout eksekusi —
  plugin infinite-loop memblokir antrean pesan (see F-13).
- **F-12** `.addplugin` menulis file langsung tanpa backup versi sebelumnya;
  plugin rusak = versi lama hilang permanen (tidak ada rollback).
- **F-13** Error eksekusi plugin di-*swallow* (`console.error` saja) — benar
  untuk isolasi, tapi tidak tercatat sebagai status kesehatan plugin.

### 6. Persistensi JSON (`lib/users.js`, `bans.js`, `groups.js`) — P1

- **F-14** Tiga modul mengimplementasikan pola baca/mutasi/atomic-write yang
  sama secara copy-paste; perbaikan (validasi schema, corrupt recovery) harus
  dilakukan tiga kali.
- **F-15** Tidak ada deteksi korupsi: `JSON.parse` gagal saat import →
  fallback `{}` **tanpa mem-backup file rusak** — data lama hilang senyap
  (users.json = database ekonomi satu-satunya).
- **F-16** Tidak ada backup berkala & tidak ada versi schema/migration.
- **F-17** `saveDB()` users.js menulis seluruh db per mutasi — O(n) tulis per
  command; aman untuk skala saat ini, perlu dicatat kalau user tumbuh besar.
- **F-18** Nama tmp file pakai `process.pid` — collisions hanya mungkin
  multi-proses; single-process saat ini aman (catatan, bukan bug).

### 7. Session SQLite — P3 (sehat)

- `useSqliteAuthState` bawaan Baileys: atomik & cross-process. Tidak ada
  akses langsung ke db session dari aplikasi — benar (jangan sentuh).

### 8. Observability — P1

- **F-19** Tidak ada logger terpusat: ±60 pemanggilan `console.*` tersebar,
  format tidak konsisten, tidak ada level/retensi/rotasi. `bot.log` di root
  berasal dari redirect shell, bukan fitur.
- **F-20** Tidak ada metrik runtime (pesan masuk/diproses/gagal, durasi,
  reconnect) dan tidak ada command diagnostik (`.health`, `.plugins`,
  `.logs`). `.runtime` yang ada hanya informan generik.

### 9. Testing — P1

- **F-21** 71 test lulus, tapi semua di flat `test/` tanpa pemisahan
  unit/integration/regression; tidak ada uji concurrency (queue/dedupe belum
  ada), tidak ada failure-injection/recovery test, tidak ada stress test.
- **F-22** `test/helper.js` meng-set `SHIRO_DATA_DIR` per file test — pola
  bagus, dipertahankan dan diperluas.

### 10. Keamanan (di luar scope blueprint, dicatat) — P2

- **F-23** API key NVIDIA hardcoded sebagai fallback di `config.js` dan
  ter-commit di repo. Rekomendasi: hapus fallback, wajibkan env
  `NVIDIA_API_KEY` (risiko dicatat di RISK_REGISTER.md R-06).
- **F-24** `owner.json`/`premium.json` (daftar nomor) ter-track git —
  eksposur nomor owner ke publik repo. Keputusan owner; dicatat.

## Baseline performa & test

| Metrik | Nilai |
| --- | --- |
| Test | 71 pass / 0 fail (`node --test`, ±13.5s) |
| LOC src | 7.593 (48 file) |
| LOC test | 1.293 (13 file) |
| Dependensi langsung | 12 runtime + dev nihil |
| Node | v24.22.3 (engine ≥ 22.13) |
| Unhandled rejection guard | tidak ada |
| Dedupe pesan | tidak ada |
| Queue/concurrency message | tidak ada (paralel bebas per event) |

## Prioritas refactor (memetakan ke fase roadmap)

1. **Phase 01** — Logger terpusat + error boundary + lifecycle (F-01…F-04, F-19).
2. **Phase 02** — Dedupe + queue + concurrency + idempotency transfer (F-08, F-13).
3. **Phase 03** — Plugin runtime: cache import, validasi, rollback, timeout (F-10…F-13).
4. **Phase 04** — Storage layer terpusat: corrupt recovery, backup, migrasi (F-14…F-16).
5. **Phase 05** — Connection manager: state machine, exit terkelola (F-04…F-06).
6. **Phase 06** — Restrukturisasi test + coverage jalur error (F-21, F-22).
7. **Phase 07** — Metrics + `.health`/`.diagnostic`/`.plugins`/`.logs` (F-20).