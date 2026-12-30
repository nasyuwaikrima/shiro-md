# TECHNICAL DEBT — Inventaris Utang Teknis

> Hasil Phase 00. Kode: merujuk temuan AUDIT_REPORT.md. Prioritas:
> P0 = bisa menyebabkan insiden produksi, P1 = mengganggu diagnosis/skalabilitas,
> P2 = higiene jangka panjang. Status diperbarui saat item lunas per fase.

| # | Utang | Temuan | Prioritas | Lunas di |
| --- | --- | --- | --- | --- |
| TD-01 | Tidak ada `uncaughtException`/`unhandledRejection` guard — satu rejection liar menjatuhkan proses | F-01 | P0 | ✅ Phase 01 (`core/lifecycle.js`) |
| TD-02 | `process.exit(1)` di 4 jalur connection fatal tanpa cleanup resource | F-04 | P0 | ✅ Phase 01 (exit via `lifecycle.shutdown`); state machine penuh di Phase 05 |
| TD-03 | ±60 `console.*` tersebar tanpa level, struktur, rotasi, retensi | F-19 | P1 | ✅ Phase 01 (`infrastructure/logger`) |
| TD-04 | Tidak ada deduplication pesan → eksekusi ganda mungkin saat redelivery (berbahaya untuk `.tf`) | F-08 | P0 | ✅ Phase 02 (dedupe TTL + idempotency `.tf`) |
| TD-05 | Pemrosesan pesan paralel bebas: tanpa queue, tanpa urutan per-chat, tanpa concurrency bound, tanpa timeout per task | F-07/F-13 | P0 | ✅ Phase 02 (MessageQueue: FIFO per chat, concurrency, timeout) |
| TD-06 | `loadPlugins()` re-import semua plugin tiap pesan (cache-busting) — I/O berulang + pertumbuhan module registry | F-10 | P0 | ✅ Phase 03 (fingerprint mtime+size, scan throttle) |
| TD-07 | Tidak ada validasi/rollback plugin: `.addplugin` menimpa tanpa cadangan versi lama | F-12 | P1 | ✅ Phase 03 (reload transaksional + `.bak` + validasi export) |
| TD-08 | Tidak ada timeout eksekusi plugin — plugin macet memblokir pemrosesan pesan lain | F-11 | P1 | ✅ Phase 03 (timeout 30s default, env override) |
| TD-09 | Tiga modul storage copy-paste pola baca/tulis yang sama | F-14 | P1 | ✅ Phase 04 (JsonStore terpusat; users/bans/groups/idempotency migrated) |
| TD-10 | JSON korup saat import → fallback `{}` tanpa mem-backup file rusak (data hilang senyap) | F-15 | P0 | ✅ Phase 04 (arsip `.corrupt-*` + recovery `.bak`) |
| TD-11 | Tidak ada backup data berkala & tanpa versi schema/migration framework | F-16 | P1 | ✅ Phase 04 (backup manager + meta sidecar + migrasi ber-snapshot) |
| TD-12 | Tidak ada state machine koneksi / reconnect count / health tracking | F-05 | P1 | ✅ Phase 05 (ConnectionMonitor + watchdog reconnect + stats) |
| TD-13 | Test flat tanpa pemisahan unit/integration/regression; nol uji concurrency, failure-injection, recovery | F-21 | P1 | ✅ Phase 06 (unit/integration/regression/stress + failure injection) |
| TD-14 | Tidak ada metrics runtime & command diagnostik (`.health`, `.plugins`, `.logs`) | F-20 | P1 | ✅ Phase 07 (metrics + `.health`/`.diagnostic`/`.plugins`/`.logs`) |
| TD-15 | `readJidSet` baca disk untuk owner/premium setiap pesan | audit §4 | P2 | ✅ Phase 04 (cache roster fingerprint mtime+size) |
| TD-16 | `store.loadMessage` linear scan O(n) sampai 5000 pesan | audit ARCHITECTURE | P2 | ✅ Closeout 2.x (index jid:id + cleanup lazy) |
| TD-17 | API key NVIDIA hardcoded fallback di config.js (ter-commit) | F-23 | P2 | 🔧 Kode selesai (fallback dihapus, wajib env); rotasi key = tindakan owner (R-06) |
| TD-18 | `LOG_LEVEL=silent` tidak membungkam logger aplikasi (`LEVELS[level] < 0` tak pernah true) | Run validasi #1 (soak harness) | P3 | ✅ Fixed — cek eksplisit `currentLevel === silent` + test subprocess |

## Yang SENGAJA dipertahankan (bukan utang)

- `handler.js` monolith 445 baris — dipecah bertahap hanya saat fase
  menyentuh logikanya (Phase 02 menyisipkan queue di depannya, bukan
  membongkar handler). Kompatibilitas command > estetika struktur.
- State runtime in-memory (self/autoread/welcome/goodbye) — memang by design
  reset saat restart (didefinisikan di README).
- Store pesan in-memory cap FIFO — sesuai dokumentasi Baileys 7 data-store.
- Eval owner (`=>`, `>`, `$`) — fitur eksplisit owner-only, di luar scope.