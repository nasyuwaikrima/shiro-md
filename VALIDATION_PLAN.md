# Production Validation Plan — SHIRO MD

> Disusun setelah closeout roadmap 2.x (v2.4.0 + PR #72/#73 security).
> Status: **DRAFT — menunggu review owner.**
>
> **Aturan keras:** SHIRO MD tidak boleh disebut *production-ready* sebelum
> plan ini dieksekusi dan hasilnya dicatat di `VALIDATION_REPORT.md` dengan
> evidence. Test hijau (180/180) membuktikan kode berperilaku benar saat
> diuji — bukan jaminan perilaku saat berjalan lama di produksi.

---

## 0. Gerbang tahap sebelumnya — Security Hardening 1

Dua tindakan owner harus selesai sebelum Production Validation dimulai
(bukan tugas kode; keduanya mem-block status "selesai" tahap security 1):

- [ ] **Rotasi NVIDIA API key.** Key lama (`nvapi-s67J…`, masih ada di
      histori git) harus dianggap bocor sampai dicabut dan diganti.
      Fallback hardcoded sudah dihapus di source (PR #72) — itu tidak
      membersihkan histori.
- [ ] **Validasi backup sesi.** Pastikan sesi utama (`session/`) dapat
      dipakai dan mekanisme pemulihan teruji BEFORE `session.bak-*`
      dihapus. Saat ini `session.bak-20261230-045446/` (izin 700/600,
      untracked) masih ada — jangan dihapus sebelum validasi.

---

## 1. Tujuan & ruang lingkup

Membuktikan perilaku bot **saat berjalan lama** (jam–hari): soak runtime,
pertumbuhan memori, pemulihan koneksi, ketahanan plugin, pemulihan storage,
dan restore backup.

- **In scope:** observasi runtime, pengukuran memori, skenario kegagalan
  terkontrol di lingkungan nyata, prosedur restore.
- **Out of scope:** fitur baru, refactoring, perubahan arsitektur. Temuan
  plan ini dicatat sebagai utang/risiko baru — dikerjakan terpisah setelah
  disetujui.

## 2. Matriks validasi

| ID  | Area                 | Prioritas | Sudah diuji otomatis                          | Yang harus dibuktikan operasional                                              |
| --- | -------------------- | --------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| V-01 | Runtime soak test   | P0        | `test/stress/queue-flood`, `failure-injection` | Bot stabil 72 jam trafik nyata; 0 fatal; shutdown terkelola di akhir            |
| V-02 | Memory monitoring    | P0        | —                                             | Tidak ada pertumbuhan RSS/heap abnormal selama soak; R-08 (module leak) tutup  |
| V-03 | Connection recovery  | P0        | unit `connection` (state machine, watchdog)    | Reconnect tidak menghasilkan socket ganda; tidak ada 440 storm                  |
| V-04 | Plugin stress        | P1        | `failure-injection`, `plugin-rollback`         | Plugin bermasalah nyata di-runtime: timeout 30s, chat lain tetap dilayani       |
| V-05 | Storage recovery     | P1        | `corrupt-store-recovery`                       | File korup saat hidup → recover + arsip `.corrupt-*` + data utuh                |
| V-06 | Backup restoration   | P1        | unit `backup-manager`                          | Snapshot `backups/` benar-benar bisa di-restore; prosedur terdokumentasi        |

Kolom "sudah diuji otomatis" = bukti kode benar di level unit/stress.
Kolom operasional = bukti perilaku sistem hidup — inilah yang belum ada.

## 3. Rincian per item

### V-01 — Runtime soak (P0)

- **Metode:** jalankan `node --env-file=.env src/index.js` di host target
  (systemd/pm2 dengan restart-on-crash OFF supaya crash terlihat), trafik
  WhatsApp nyata, durasi **72 jam** (minimum dapat diterima: 24 jam).
- **Observasi:** `.health` / `.diagnostic` (owner) + `logs/shiro.log` (JSONL).
- **Kriteria lulus:**
  - 0 baris `level:error` berulangkori (>3 error jenis sama/jam = gagal);
  - 0 restart tak terduga (counter proses monotonic);
  - `messages.received` vs `messages.processed` konsisten (selisih hanya
    antrean yang masih hidup saat sampling);
  - SIGTERM di akhir → lifecycle cleanup bersih (pola boot check).

### V-02 — Memory monitoring (P0)

- **Metode:** sampel `process.memoryUsage()` (rss + heapUsed) tiap jam
  selama soak V-01; setelah 6 jam pertama, picu GC manual bila memungkinkan
  (`--expose-gc` / `global.gc()` via console owner) sebelum sampel.
- **Kriteria lulus (ambang awal — owner boleh menyetel):**
  - RSS tidak naik monoton >20% dari baseline setelah jam ke-6;
  - heapUsed pasca-GC stabil antar sampel (tidak ada lantai yang naik);
  - jumlah modul/instance tidak tumbuh per pesan (menutup R-08: plugin
    import cache + roster cache harus terbukti, bukan cuma diklaim).

### V-03 — Connection recovery (P0)

- **Skenario terkontrol:**
  1. putus jaringan 30 detik saat online → harus online lagi sendiri;
  2. putus 10 menit → watchdog 90 detik menyala → status `degraded` +
     reconnect manual sekali (bukan loop);
  3. putus-redelivery berat (redelivery WhatsApp id sama) → dedupe menahan,
     `messages.dedupe_skipped` naik, tidak ada eksekusi ganda.
- **Kriteria lulus:**
  - hanya ada SATU socket hidup setiap saat (tidak ada socket ganda —
     cek log `connection.update` + tidak ada 440 beruntun);
  - transisi state machine tercatat di `.diagnostic` dan wajar
     (online→reconnecting→online, bukan fatal);
  - setelah recovery, pesan baru diproses normal (bukti: `.health` naik).

### V-04 — Plugin stress (P1)

- **Metode:** pasang plugin " nakal" nyata (satu macet/sleep, satu melempar
  error, satu command duplikat) via `.addplugin` saat bot hidup.
- **Kriteria lulus:**
  - eksekasi plugin macet dihentikan timeout 30 detik (`SHIRO_PLUGIN_TIMEOUT_MS`);
  - `.plugins`/`.health` menunjukkan plugin itu `failed`, sisanya aktif;
  - chat/command lain tetap dilayani tanpa jeda berarti;
  - `.loadplugin` versi baik me-rollback atau mengganti dengan benar
    (regression `plugin-rollback` sudah mengunci di level unit).

### V-05 — Storage recovery (P1)

- **Metode:** saat bot hidup, korupsikan `data/users.json` (tambah byte
  sampah di tengah file), lalu kirim command yang menyentuh saldo.
- **Kriteria lulus:**
  - JsonStore_deteksi korup → arsip `data/users.corrupt-*` + fallback `.bak`;
  - bot tidak crash; saldo user terakhir sebelum korup tersedia dari backup;
  - file baru ditulis valid + `.meta.json` schema utuh.

### V-06 — Backup restoration (P1)

- **Metode:** tunggu snapshot otomatis (interval 6 jam, `SHIRO_BACKUP_INTERVAL_MS`)
  atau picu manual; restore snapshot ke direktori temp; bandingkan isi
  dengan `data/` aktif (diff JSON).
- **Kriteria lulus:**
  - snapshot lengkap (users/bans/groups/idempotency) dan bisa dibaca;
  - restore prosedurnya dituliskan di dokumen ini (runbook §4) dan terbukti
    dijalankan setidaknya sekali;
  - retensi `SHIRO_BACKUP_KEEP=12` terbukti membuang snapshot tertua.

## 4. Runbook eksekusi (ringkas)

1. **Deploy:** `node --env-file=.env src/index.js` (atau systemd unit;
   pastikan `NVIDIA_API_KEY` terisi — tanpa itu fitur AI degrade, sisanya jalan).
2. **Observasi harian:** `.health` (ringkas), `.diagnostic` (detail + error
   terakhir), `.logs` (tail 500 baris). Log penuh: `logs/shiro.log` (JSONL,
   rotasi 5 MB × 5).
3. **Sampling:** catat (ts, rss, heapUsed, queue stats, reconnect count,
   plugin failed) tiap jam → CSV/Markdown di `VALIDATION_REPORT.md`.
4. **Restore backup (V-06):**
   `cp -r backups/<snapshot>/ data-restored/` → verifikasi JSON valid →
   bandingkan `diff <(jq -S . data/users.json) <(jq -S . data-restored/users.json)`.
5. **Selesai soak:** SIGTERM → pastikan log menunjukkan cleanup LIFO tuntas.

## 5. Abort criteria (soak dihentikan lebih awal)

- OOM / proses mati tanpa lifecycle cleanup;
- data korup yang TIDAK bisa di-recover (V-05 gagal di lapangan);
- reconnect loop (>5 percobaan/jam) atau 440 storm;
- kecurigaan kebocoran key/secret di log atau backup.

Hasil abort = temuan valid; dicatat apa adanya di laporan.

## 6. Pelaporan & definisi selesai

- Hasil ditulis di **`VALIDATION_REPORT.md`** (template Appendix A) — satu
  baris per item: PASS/FAIL/BLOCKED + evidence (snippet log, angka sampel).
- **Security hardening tahap 1 selesai** ketika: §0 kedua checkbox owner ✅.
- **Production-ready boleh diklaim** ketika: V-01…V-06 semuanya PASS dengan
  evidence, dan tidak ada abort criteria yang masih aktif.
- Temuan baru masuk `TECHNICAL_DEBT.md` / `RISK_REGISTER.md` dengan nomor
  baru (TD-18+, R-13+) — tidak diam-diam diperbaiki di luar plan.

## Deliverable (dibangun di PR `chore/validation-tools`)

1. **Synthetic soak harness** (`scripts/soak-harness.js`): feed pipeline
   dedupe→queue→handler-stub dengan trafik sintetis (N pesan/jam, durasi
   panjang) untuk soak tanpa bergantung WhatsApp — melengkapi V-01/02/04.
2. **External sampler** (`scripts/metrics-sampler.js`): sampel RSS/threads
   dari `/proc/<pid>` + hitungan error log ke CSV agar V-02 tidak manual.
   Pakai `--match "node src/index.js"` (resolve PID via pgrep tiap sampel)
   — JANGAN andalkan `$!`: `cd X && cmd &` mem-background subshell, bukan
   proses target (temuan run validasi #1, lihat VALIDATION_REPORT.md).
Keduanya tooling pengujian, bukan fitur produk.

---

## Appendix A — Template `VALIDATION_REPORT.md`

```markdown
# Production Validation Report — SHIRO MD

- Run mulai: <tanggal/jam> — host: <…> — versi: v2.4.0+<sha>
- Durasi aktual: <…> — trafik: <perkiraan pesan/hari>

| ID  | Status  | Evidence                                   | Catatan                     |
| --- | ------- | ------------------------------------------ | --------------------------- |
| V-01 | PASS/FAIL/BLOCKED | <log snippet / angka>            |                             |
| V-02 | …       | <tabel sampel RSS/heap>                    |                             |
| V-03 | …       | <transisi state + jumlah socket>           |                             |
| V-04 | …       | <output .plugins + log timeout>            |                             |
| V-05 | …       | <nama file .corrupt-* + hasil diff saldo>  |                             |
| V-06 | …       | <diff restore + daftar snapshot retensi>   |                             |

## Temuan baru (TD-18+, R-13+)
- …

## Kesimpulan
- Security hardening tahap 1: selesai / belum (alasan)
- Production-ready: BOLEH / BELUM diklaim (alasan)
```