# Production Validation Report — SHIRO MD

- Run mulai: 2026-12-30 ~10:00 UTC — host: Linux (server shiro-md) — versi: v2.4.0 (`d0f78e1` + branch `chore/validation-tools`)
- Node: v24.22.3 — eksekutor: agent (sesi OpenCode), review owner menyusul
- Plan: `VALIDATION_PLAN.md` (PR #74)

> Status: **PASS / PARTIAL / BLOCKED / FAIL** — PARTIAL = bukti separuh
> jalan (sintetis/isolated ada, operasional penuh belum); BLOCKED = butuh
> host produksi + trafik/session nyata yang tidak bisa disimulasikan dari
> sini. Tidak ada klaim production-ready di laporan ini.

## Hasil

| ID  | Status | Evidence ringkas                                          | Catatan                              |
| --- | ------ | --------------------------------------------------------- | ------------------------------------ |
| V-01 | PARTIAL | Synthetic soak 240s PASS + idle soak nyata 22 menit, 0 error, shutdown 2ms (§V-01) | Soak 72 jam trafik nyata = host owner |
| V-02 | PARTIAL | RSS flat +12KB/3menit (baseline 134MB) + tren sintetis (§V-02) | Tren 72 jam masih perlu        |
| V-03 | BLOCKED | —                                                         | Butuh manuver jaringan sesi WhatsApp hidup |
| V-04 | PASS*   | Plugin stress harness: ok/hang/boom terisolasi (§V-04)    | *sintetis; alur `.addplugin` nyata menyusul |
| V-05 | PASS*   | Korupsikan `users.json` → recover dari `.bak` (§V-05)     | *isolated (dir temp), bukan bot hidup |
| V-06 | PASS*   | 5 snapshot → retensi 3 → restore identik (§V-06)          | *isolated (dir temp)                 |

## V-01 — Runtime soak

### Sintetis (harness, kode nyata dedupe+queue)

Perintah:
`node scripts/soak-harness.js --duration 240 --rate 600 --plugin-stress --csv …`

| Metrik | Nilai |
| --- | --- |
| Durasi | 240.0 s |
| Pesan dihasilkan | 2394 |
| Dedupe skip (injeksi 10%) | 239 |
| Enqueued | 2155 |
| Processed / failed / timedOut / dropped | 2028 / 83 / 44 / 0 |
| Unhandled rejection | 0 |
| RSS start → end | 51.7 → 59.2 MB |
| Heap start → end | 5.4 → 7.1 MB |

Invariant **hold**: `enqueued == processed+failed+timedOut+dropped`
(2028+83+44+0 = 2155) ✓; drain tuntas (active=0, pending=0) ✓; dedupe
menyaring tepat ~10% ✓; timeout task membebaskan slot tanpa menjatuhkan
runner ✓. Verdict harness: **PASS**. Sampel CSV 48 baris/5s
(`/tmp/opencode/soak-harness.csv` — arsip run, di luar repo).

Catatan distribusi: failed 83/2155 = 3.9% (injeksi 5%, variasi binomial
wajar); timedOut 44 ≈ 2% (injeksi 2%) ✓.

### Proses nyata (idle soak ~22 menit + sampler eksternal)

Bot `node src/index.js` dibiarkan hidup **10:01:30 → 10:23:54 UTC
(±22.4 menit)** dengan koneksi WhatsApp online. Hasil:

- **0 baris ERROR** di console log sepanjang soak (total 14 baris, semua
  startup); tidak ada reconnect — baris `440/515` di `logs/shiro.log`
  pukul 10:09:50 terverifikasi **simulasi unit test**
  (`test/unit/connection.test.js` L97/L107), bukan bot.
- **Memori (run remediasi, sampler `--match`):** 12 sampel/15s selama
  180s — RSS `133904 → 133916 KB` (**+12 KB, flat**), threads 11,
  0 error line. Baseline idle ≈ 134 MB jadi acuan tren soak 72 jam.
- **Shutdown terkelola setelah 22 menit uptime:** SIGTERM →
  `shutdown: signal SIGTERM (exit 0)` → `koneksi: online → stopped` →
  `cleanup selesai` — total **2 ms**; tidak ada proses tersisa.

**Insiden orkestrasi (run pertama, ditemukan & diperbaiki — temuan #5):**
run pertama mem-background `cd X && node src/index.js &` — bash mem-
background SELURUH AND-list, jadi `$!` adalah subshell (bukan node).
Reaper `kill -TERM` mengenai subshell (exit 143), bot justru yatim
(PPID=1) dan **selamat 15 menit berikutnya**; sampler memonitor subshell
(RSS 2 MB / 1 thread — mustahil untuk node, tapi tidak ada guard).
CSV run pertama **invalid** sebagai bukti memori bot. Remediasi:
sampler dapat `--match "<pola>"` (resolve PID via `pgrep -f` tiap
sampel) + guard sanity "RSS < 10 MB = kemungkinan bukan node". Run
kedua memakai `--match` dan membuktikan guardnya perlu (RSS subshell
2 MB vs node 134 MB).

**Caveat log bersama:** `logs/shiro.log` ditulis semua proses di host
ini (test tanpa `SHIRO_LOG_DIR` ikut menulis — 24 error line pukul
10:09–10:10 berasal dari `npm test`, stack trace membuktikan). Untuk
soak produksi, beri bot `SHIRO_LOG_DIR` dedicated supaya hitungan error
sampler bersih.

### Yang masih kurang untuk V-01 penuh

Soak 72 jam dengan trafik WhatsApp nyata di host deploy (runbook plan
§4). Dari lingkungan ini tidak bisa disimulasikan — butuh owner.

## V-02 — Memory monitoring

- **Sintetis:** RSS +7.5 MB / 240s — sebagian besar disumbang dedupe map
  (~2400 key) + plugin stress; heap +1.7 MB. Tidak ada indikasi runaway; CSV per 5s
  tersedia. Untuk tren leak jangka panjang, harness bisa di-run jam-an
  (`--duration 21600`) — murah, tinggal jadwalkan.
- **Proses nyata:** sampler `/proc/<pid>` interval 60s selama soak 15
  menit di atas (hasil di §V-01 proses nyata).
- **Kurang:** tren 72 jam (menyusul soak V-01 penuh).

## V-03 — Connection recovery

BLOCKED. Skenario plan (putus 30d / 10m → degraded watchdog 90s /
redelivery berat) butuh manipulasi jaringan pada sesi WhatsApp hidup —
berisiko menjatuhkan sesi produksi dan tidak bisa jujur dilakukan dari
sini. Yang sudah ada: unit test state machine + watchdog (Phase 05),
regression redelivery (Phase 06), dan `.diagnostic` untuk observasi
transisi saat soak nyata berlangsung. Jalankan manual di host owner
berdasarkan plan §3 V-03.

## V-04 — Plugin stress (sintetis, isolated)

Harness memasang 3 plugin di direktori temp (PluginRegistry asli,
`execTimeoutMs: 1000`):

| Plugin | Hasil |
| --- | --- |
| `ok.js` (command normal) | dijalankan, counter naik ✓ |
| `hang.js` (promise tak selesai) | di-stop timeout **1002 ms** ✓, slot/logika pesan lain tidak terpengaruh |
| `boom.js` (throw sinkron) | error tertangkap runtime, harness hidup ✓ |

`health()` setelah eksekusi: ketiganya `active` — **observasi:** health
mencerminkan kesehatan *load* (+failCount), bukan error *eksekusi*;
error eksekusi masuk log (`log.error`). Perilaku ini konsisten desain
Phase 03, dicatat sebagai observasi — bukan bug.

Kurang untuk PASS penuh: alur `.addplugin`/`.listplugin` nyata via
WhatsApp di host produksi.

## V-05 — Storage recovery (isolated)

Demo nyata JsonStore di direktori temp (`SHIRO_DATA_DIR`):

1. write v1 (saldo 1000) → write v2 (saldo 2000) → `.bak` = v1;
2. `users.json` dirusak (append `###CORRUPT###`);
3. instance baru `load()`:
   - ERROR ter-log: `data korup terdeteksi — mencoba recovery dari .bak`;
   - file korup diarsip: `users.json.corrupt-2026-12-30T10-01-30-837Z`;
   - WARN: `recovery dari .bak berhasil — mutasi sejak backup terakhir hilang`;
   - data recovered: **saldo 1000** (v1) — mutasi v2 hilang, persis
     trade-off terdokumentasi di Phase 04.

**Observasi:** setelah recovery, `users.json` aktif belum ditulis ulang
(barunya saat write berikutnya) — restart sebelum write akan recover
ulang dari `.bak`; idempoten, aman. Dicatat sebagai observasi.

## V-06 — Backup restoration (isolated)

`SHIRO_BACKUP_KEEP=3`, 5 snapshot dibuat (interval ~1.1s):

- Retensi terbukti: hanya 3 snapshot termuda yang tersisa
  (`data-…10-01-32-947Z`, `…34-049Z`, `…35-151Z`);
- Restore: snapshot terbaru disalin ke direktori terpisah →
  `users.json` = `{"v":"gen-4"}` **identik** dengan data aktif ✓;
- Prosedur restore tereksekusi ≥1 kali (plan §4.4) ✓.

Kurang untuk PASS penuh: restore di host produksi dari `backups/` nyata.

## Temuan run ini

| # | Temuan | Tindakan |
| --- | --- | --- |
| 1 | **TD-18**: `LOG_LEVEL=silent` tidak membungkam logger aplikasi (`LEVELS[level] < 0` tak pernah true) — ketahuan saat harness soak bocor ERROR ke stdout | ✅ Fixed commit `e6bb0ce` + test subprocess (`181/181` pass) |
| 2 | Bug harness sendiri: injeksi "redelivery" memakai chatId baru → key dedupe tak pernah cocok | ✅ Fixed sebelum run nyata (smoke test 12s menangkapnya — alur smoke-first bekerja) |
| 3 | Observasi: health plugin = kesehatan load, bukan eksekusi | Dicatat; tidak diubah (konsisten desain Phase 03) |
| 4 | Observasi: JsonStore recovery tidak rewrite file aktif sampai write berikutnya | Dicatat; idempoten, tidak diubah |
| 5 | Orkestrasi run #1: `cd X && cmd &` → `$!` = subshell; reaper salah sasaran, sampler memonitor proses 2MB tanpa guard | ✅ Sampler `--match` (pgrep per sampel) + guard RSS<10MB; runbook plan §4 diperbarui |

Temuan 3–4 belum masuk TD (observasi desain, bukan cacat) — jika owner
menganggap perlu, dinomori TD-19/TD-20.

## Gerbang §0 — Security hardening 1

- [ ] **Rotasi NVIDIA API key** — masih menunggu owner. Tidak ada
      `nvapi-` di logs/backups/data (grep bersih, PR #72), tapi key lama
      ada di histori git → harus dianggap bocor sampai dicabut.
- [ ] **Validasi backup sesi** — evidence parsial: `session/` terbukti
      autentikasi sukses berulang (boot check + soak run ini `koneksi:
      online`); isi `session.bak-20261230-045446/` = `sent-ids.json` +
      `shiro.db` (izin 700/600, untracked). Keputusan hapus/tidak = owner.

## Kesimpulan

- **Security hardening tahap 1: BELUM selesai** — dua gerbang owner di atas.
- **Production-ready: BELUM boleh diklaim.** V-01 (72 jam trafik nyata),
  V-02 (tren jangka panjang), V-03 (manuver koneksi) butuh host produksi.
  Yang sudah terbukti hari ini: engine pemrosesan tahan beban sintetis
  dengan invariant utuh, plugin nakal terisolasi, recovery storage &
  restore backup bekerja sesuai desain, dan satu bug logger nyata
  ditemukan + diperbaiki + dikunci test.

### Langkah berikutnya (berurutan)

1. Owner: rotasi key + validasi backup sesi (§0).
2. Owner: jalankan soak 72 jam di host deploy dengan runbook plan §4
   (sampler `scripts/metrics-sampler.js --match "node src/index.js"` —
   jangan pakai `$!`; beri bot `SHIRO_LOG_DIR` dedicated).
3. Owner: eksekusi V-03 manual sesuai plan §3 saat ada jendela maintenance.
4. Isi hasil 2–3 ke laporan ini (edit file, PR kecil `docs(validation)`).