# RISK REGISTER — Risiko & Prioritas

> Hasil Phase 00. Level: Tinggi = kemungkinan insiden nyata / dampak data;
> Sedang = mengganggu operasional atau diagnosis; Rendah = higiene.
> Mitigasi dipetakan ke fase roadmap; status diperbarui per rilis.

| ID | Risiko | Level | Dampak bila terjadi | Mitigasi | Fase | Status |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | Redelivery WhatsApp → command dieksekusi dua kali (transfer saldo dobel, ban dobel) | Tinggi | Kehilangan saldo user, kepercayaan runtuh | Deduplication ID pesan + idempotency key operasi ekonomi | 02 | ✅ #65 |
| R-02 | users.json korup (crash di tengah tulis jarang — rename atomik — tapi corrupt saat write tmp gagal/disk penuh) | Tinggi | Database ekonomi hilang senyap (fallback `{}`) | Deteksi korupsi + backup file rusak + recovery dari backup terakhir | 04 | ✅ #67 |
| R-03 | Plugin pihak ketiga macet/meng-loop → proses tersendat | Tinggi | Bot tidak merespons sama sekali | Timeout eksekusi plugin + error boundary per task | 02/03 | ✅ #65/#66 |
| R-04 | Unhandled rejection menjatuhkan proses tanpa restart otomatis | Tinggi | Bot down sampai someone restart manual | Process-level error guard + documented restart (systemd/pm2) | 01 | ✅ #64 |
| R-05 | Fatal connection code → `process.exit(1)` tanpa cleanup; session/preview state tertinggal | Sedang | Task in-flight hilang; preview queue pecah | Lifecycle manager: shutdown terkontrol sebelum exit | 01/05 | ✅ #64/#68 |
| R-06 | API key NVIDIA ter-commit di `config.js` (fallback hardcoded) | Sedang | Key bocor lewat repo publik; kuota/api disalahgunakan | Fallback dihapus — wajib env `NVIDIA_API_KEY` (lihat `.env.example`). **Sisa tindakan owner: rotasi key** — key lama masih ada di histori git commit, jadi harus dianggap bocor | 2.x-closeout | 🔧 kode selesai; rotasi = owner |
| R-07 | Nomor owner/premium ter-expose di repo publik (owner.json, premium.json ter-track) | Rendah | Spam/phishing ke nomor owner | `git rm --cached` — file tetap lokal, tidak lagi ter-track; `.gitignore` mencakup keduanya | 2.x-closeout | ✅ #73 |
| R-08 | Growth module registry ESM dari cache-busting import per pesan | Sedang | Memory naik perlahan dalam minggu | Plugin import cache + invalidasi terkontrol | 03 | ✅ #66 |
| R-09 | Tidak ada metrik → inside diagnosis butuh jam, bukan menit | Sedang | MTTR panjang | Metrics + `.health`/`.diagnostic`/`.logs` | 07 | ✅ #70 |
| R-10 | Regresi fitur lama saat refactor besar | Sedang | Command existing rusak diam-diam | Regression test suite + quality gate sebelum merge | 06 | ✅ #69 |
| R-11 | Backup `.backup` ada (script zip) tapi tidak mencakup `data/` — backup data tidak pernah ada | Sedang | Kehilangan data permanen | Backup manager JSON ke `backups/` + retensi | 04 | ✅ #67 |
| R-12 | Multi-proses (dua instance bot, sesi sama) → lost update JSON | Rendah | Data saling timpa | Disadari: single-instance by design; SQLite auth sudah cross-process, JSON tidak. Dokumentasikan | 04 | ✅ terdokumentasi (json-store.js header) |

## Risiko proses pengembangan

| ID | Risiko | Mitigasi |
| --- | --- | --- |
| P-01 | Perubahan menyentuh handler/socket sekaligus → regressi sulit dilacak | Satu fase = satu PR = satu area; squash merge per PR |
| P-02 | Test data asli tersentuh saat pengujian | `SHIRO_DATA_DIR` override (sudah ada) + direktori temp per file test |
| P-03 | Deploy tanpa validasi | Quality gate CONTRIBUTING §6 dijalankan sebelum setiap merge |