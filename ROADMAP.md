# ROADMAP — Pondasi Pengembangan Shiro MD

> Dipetakan 29 Desember 2026. Setiap fase = satu PR (squash-merge), satu
> perubahan logis utuh.
>
> **Status: fase 1–9 SELESAI** (29 Des 2026) — pacing, validasi, ekonomi,
> reward, ban, tier grup, AI Shiro, dan test suite (30 test, `npm test`)
> semuanya ter-merge ke main. Fondasi siap untuk pengembangan lanjutan.

## Arsitektur besar (peta modul)

```
src/
├── lib/
│   ├── users.js        # DB user: saldo, exp, level, limit, checkin, referral
│   ├── bans.js         # ban user (permanen + berbasis waktu)
│   ├── groups.js       # DB grup: tier free/premium, antilink, welcome custom
│   ├── feedback.js     # pacing pesan: react ⏳ → sticker → typing → jeda → hasil
│   └── ai.js           # AI Shiro (NVIDIA integrate API, model glm-5.3-flash)
├── commands/
│   ├── economy.js      # saldo, checkin, referral, tebak (reward)
│   ├── group.js        # + groupinfo, fitur premium grup
│   └── owner.js        # + ban/unban/banlist, setgroupprem
└── data/               # users.json, bans.json, groups.json (git-ignored)
```

Prinsip yang dipatuhi semua fase:

- **Handler selalu mengirim pesan** — tidak ada jalur yang berhenti diam
  (user tidak dibiarkan nunggu tanpa kabar).
- **Dekorasi tidak boleh mematikan pesan** — reaction/sticker/typing gagal
  → lanjut, hasil tetap terkirim (pola yang sudah dibuktikan di alert.js).
- **File JSON + atomic write** — konsisten dengan users.js; tanpa DB eksternal.
- **Testable** — `SHIRO_DATA_DIR` env override untuk test; `npm test`
  (node --test) wajib hijau sebelum merge.

## Fase 1 — docs: peta fondasi (PR ini)

ROADMAP.md sebagai kontrak arah. Fase berikutnya mengikuti peta ini.

## Fase 2 — fix: validasi command yang retak

Bug kecil yang sudah teridentifikasi saat pemetaan:

- `setbotpp`: `fs.unlinkSync(media)` di `finally` crash (ENOENT) kalau
  download media gagal sebelum file dibuat — guard `media &&`.
- `kick`: target bisa bot sendiri (reply pesan bot lalu .kick) — guard.
- `play/ytplay`: `ytdl.download` tanpa try/catch — error jadi SYSTEM ERROR
  padahal cukup balas "gagal, coba lagi".
- Cek `!quoted` mati (quoted selalu truthy dari ctx) — rapikan pesan
  validasinya, buang cabang mati.

## Fase 3 — feat: pacing pesan (jeda + loading)

Masalah: bot mengirim hasil seketika setelah sticker processing — terasa
mechanis. Rangkaian yang diinginkan owner:

1. React ⏳ di pesan user (key asli — lihat fix #42).
2. Jeda pendek (±0.5s) → sticker processing.
3. Presence **composing** (bot terlihat mengetik).
4. Jeda acak manusiawi (±1–2.2s) → command jalan, hasil terkirim.
5. Presence **paused** → react ✅ (atau ❌ kalau error).

Modul `src/lib/feedback.js`; handler.js tinggal memanggil start/end.
Gagal reaction/presence tidak menghentikan hasil.

## Fase 4 — feat: pondasi ekonomi user (users.js v2)

- Struktur user: `exp, level, balance, limit, limitMax, limitResetAt,
  premium, joinDate, refCode, refBy, refCount, checkinStreak, checkinLast,
  gameWins`.
- **Exp & level**: command fitur memberi +exp; kurva naik level `level*250`;
  naik level = reward balance (profit user, beban owner terkendali).
- **Limit sadar-registry**: hanya command bertanda `limit` (registry
  MARKERS) yang memotong limit — `.menu/.start/.saldo` gratis; command
  tak dikenal tidak memotong. Ini memperbaiki perilaku lama "tiap pesan".
- **Premium gating aktif**: command bertanda `prem` di MARKERS → non-
  premium/premium-grup dapat premiumAlert berisi promo upgrade (pondasi
  plan; daftar premium tetap data/premium.json + LID-aware).
- Atomic write (tmp+rename) biar JSON tidak korup saat crash.

## Fase 5 — feat: reward — checkin, referral, game tebak

- `.checkin` — sekali per hari WIB; streak bertambah kalau nyambung;
  reward = 100 + 25×streak (maks 350) balance + 50 exp + bonus limit
  tiap streak genap. Miss sehari → streak reset.
- `.referral [kode]` — tiap user punya kode `SHIRO-XXXX`; klaim hanya
  user baru (join < 7 hari, belum punya refBy). Referrer +500 balance
  +5 limit, klaimer +250 +3. Link dipasang di sisi **shiro-cloud**
  (`https://shirocloud.nasyuwaikrima.cv/ref/<kode>`) — bot menampilkan
  link itu dan mencatat klaim lewat kode.
- `.tebak` — sesi per-chat (math generator + bank teka-teki ID), 60s,
  jawaban inline dideteksi listener; pemenang +150–300 balance +30 exp;
  timeout → jawaban diungkap.

## Fase 6 — feat: sistem ban (permanen + berbasis waktu)

- `data/bans.json`: `{ jid: { reason, by, at, until } }`; `until: null` =
  permanen; kedaluwarsa dicek lazy + sweep berkala.
- `.ban <nomor|reply|tag> [durasi] [alasan]` — durasi `30m/2h/7d`;
  tanpa durasi = permanen. Owner utama & bot tidak bisa dibanned.
- `.unban`, `.banlist`.
- Enforcement di handler paling awal: user banned hanya bisa `.owner`
  (jalur lapor) — sisanya ditolak dengan info sampai kapan + cooldown
  reply 5 menit biar tidak spam.

## Fase 7 — feat: grup free/premium + antilink

- `data/groups.json`: tier `free|premium` (+`premiumUntil` berbasis waktu),
  settings `antilink`, `customWelcome`.
- Gratis: semua command group existing. **Promosi akses**: grup free yang
  menyentuh fitur premium dapat premiumAlert berisi cara upgrade.
- Premium grup: `.antilink on` (hapus pesan link non-admin, butuh bot
  admin), welcome custom per grup.
- Owner: `.setgroupprem [durasi]` / `.unsetgroupprem`, `.groupinfo`.

## Fase 8 — feat: AI Shiro (mention + .ai)

- `src/lib/ai.js`: NVIDIA integrate API (`integrate.api.nvidia.com/v1`),
  model `z-ai/glm-5.3-flash` — cepat, kuat Bahasa Indonesia, cocok
  persona. API key dari config (env `NVIDIA_API_KEY` override).
- Persona Shiro: ceria, santai, bahasa Indonesia, jawab singkat, panggil
  diri "Shiro", tanpa jargon model/AI.
- Trigger: **mention bot di grup** (`@shiro apa itu ...`) + `.ai <teks>`
  di DM/grup. Riwayat per-chat (maks 20 pesan, TTL).
- Pacing sama dengan Fase 3 (typing + jeda) lalu kirim jawaban.

## Fase 9 — test: fondasi terkunci

- `SHIRO_DATA_DIR` env di paths.js → test pakai direktori temp.
- `node --test` (npm test): economy, bans+groups, games, registry+ai,
  feedback — 30 test, semua ✅.
- Bonus yang ketahuan dari test: premium grup kedaluwarsa tak pernah
  downgrade (tier short-circuit) — diperbaiki; marker default limit
  memotong `.menu` — default kategori utama/ekonomi kini gratis.

## Setelah fondasi (disimpan sebagai ide, belum dijanjikan)

Anti-toxic warn/kick, hitung aktif grup, top member, sewa bot per-grup
(premium grup otomatis dari pembayaran), daily quest, shop tukar limit,
leaderboard, remindme. Ditambahkan ke peta ini saat mulai dikerjakan.

---

# Roadmap Engineering 2.x — Stabilitas & Reliability

> Ditambahkan 30 Desember 2026 setelah Phase 00 audit (lihat AUDIT_REPORT.md).
> Fokus: kualitas internal, bukan fitur baru. Satu fase = satu PR (squash
> merge) = satu rilis minor. Artefak audit: ARCHITECTURE.md, AUDIT_REPORT.md,
> TECHNICAL_DEBT.md, RISK_REGISTER.md, BASELINE.md.

| Fase | Scope | Rilis | Prioritas | Status |
| --- | --- | --- | --- | --- |
| 00 | System audit & baseline (dokumen di repo ini) | — | P0 | ✅ #63 |
| 01 | Runtime foundation: logger terpusat, error classification, lifecycle & graceful shutdown | v2.1.0 | P0 | ✅ #64 |
| 02 | Message processing: deduplication, queue per-chat, concurrency bound, timeout, idempotency transfer | v2.2.0 | P0 | ✅ #65 |
| 03 | Plugin runtime 2.0: import cache, validasi, rollback reload, timeout eksekusi, health status | v2.2.0 | P0 | ✅ #66 |
| 04 | Storage reliability: JSON store terpusat, corrupt recovery, backup manager, schema versioning | v2.3.0 | P0 | ✅ #67 |
| 05 | Connection resilience: state machine, reconnect coordinator, shutdown terkelola | v2.3.0 | P1 | ✅ #68 |
| 06 | Quality assurance: test unit/integration/regression/stress + failure injection | v2.4.0 | P1 | ✅ #69 |
| 07 | Observability & stable release: metrics, `.health`/`.diagnostic`/`.plugins`/`.logs`, changelog | v2.4.0 | P1 | ✅ |

Aturan main selama 2.x:

- Tidak ada fitur baru yang boleh menurunkan stabilitas core.
- Setiap merge wajib lolos quality gate CONTRIBUTING §6 (parse semua file,
  boot check, `npm test`).
- Kompatibilitas command & plugin existing adalah kontrak — refactor boleh,
  breaking change tanpa alasan teknis kuat tidak.
