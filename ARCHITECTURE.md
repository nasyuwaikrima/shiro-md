# ARCHITECTURE — Shiro MD

Dokumen acuan arsitektur: apa saja datanya, bagaimana sistem bekerja,
siapa berhak mengakses apa, dan ke mana proyek ini menuju. Diupdate setiap
lapisan baru masuk — kalau kode dan dokumen ini bertentangan, kode yang
benar dan dokumen wajib disegerakan.

**Stack**: Node.js ≥ 22.13 (ESM penuh) • Baileys 7.3.1 (WhiskeySockets) •
JSON via `JsonStore` (atomic write + `.bak` recovery + schema versioning) •
SQLite hanya untuk session • tanpa build step • typecheck TypeScript
(`checkJs`, tanpa transpile).

---

## 1. Alur pesan — dari WhatsApp sampai balasan

```
WhatsApp ──ws──▶ socket.js (Baileys 7, auth SQLite)
                    │ messages.upsert
                    ▼
              index.js ── storeMessage → dedupe (in-memory)
                    │                    └─ duplikat redelivery dibuang
                    ▼
              message-queue.js ── antrean per-chat FIFO (urut per chat,
                    │               concurrency 5 global, timeout 120s/task,
                    ▼               flood → task terlama dibuang)
              handler.js
                 ├─ filter protokol (echo, pesan >10 menit, status@broadcast)
                 ├─ identitas pengirim: LID → PN (lidMapping) → cek ban
                 ├─ bangun ctx (user, group, peran, config berjenjang)
                 ├─ gate keamanan: antilink (+ eskalasi kick, incident log)
                 ├─ plugin hot-reload (fingerprint, rollback transaksional)
                 └─ dispatcher command (src/commands/*, case registry)
                    ▼
              pacing: ⏳ react → sticker → typing → jeda acak → hasil → ✅
```

Aktor di setiap tahap: **bot** (satu proses, single-writer semua data),
**pengirim** (user yang dikenali per PN/LID), **owner** (via command
manajemen). Tidak ada komponen eksternal yang menulis data — Owner Center
web (rencana) wajib read-only atau lewat command proxy.

## 2. Data & penyimpanan

Semua state di `data/` (JSON via JsonStore) — atomic write, `.bak`
recovery otomatis saat korup, schema versioning di sidecar `.meta.json`.
Tidak ada database eksternal.

| File | Isi | Ditulis oleh | Akses siapa | Git |
| --- | --- | --- | --- | --- |
| `users.json` | profil per-user: exp, level, saldo, limit, refCode, checkin streak, gameWins, `mentionOff` | `lib/users.js` | handler, command ekonomi, tagall/hidetag (preferensi senyap) | ❌ ignored |
| `groups.json` | per grup: tier free/premium, antilink, customWelcome/Goodbye, quietStart/End | `lib/groups.js` | handler, participants, `.quietset` | ✅ tracked (hanya ID grup, tanpa nomor pribadi) |
| `organizations.json` | org → workspace → grup, `config` berjenjang (antilink, customWelcome/Goodbye, quietStart/End, antilinkKick, key bebas), peran (owner/admin) | `lib/organization.js` | handler, `.org`, participants | ❌ ignored (nomor owner/admin) |
| `incidents.json` | jejak audit keamanan: antilink, ban/unban, kick otomatis, join/verifikasi/policy (cap FIFO 500, field `result`) | `lib/incidents.js` | `.incidents`, `.security`, eskalasi antilink | ❌ ignored (nomor terlibat) |
| `entry.json` | entry security: member per chat (verified, joinedAt, flags, leftAt), joinLog retensi 7 hari, pending join request | `lib/entry-security.js` | participants, handler, command entry security | ❌ ignored (nomor member) |
| `policies.json` | riwayat versi policy per scope (cap 20) — policy itu sendiri tetap di config grup/org | `lib/policy.js` | `.policy history/rollback` | ❌ ignored |
| `analytics.json` | agregat harian grup: pesan, command, join/leave, insiden per tipe, histogram jam WIB (retensi 90 hari) — tanpa isi pesan/identitas member | `lib/analytics-store.js` | `.analytics`, `.analytics trend` | ❌ ignored |
| `coins.json` | SHIRO Coin per user: balance + ledger tx (cap 50) | `lib/coins.js` | `.coin`, `.convert`, `.coinadd` | ❌ ignored (data finansial) |
| `subscriptions.json` | langganan: subject, plan, status, startsAt/expiresAt, cancelAtPeriodEnd | `lib/subscription.js` | entitlement resolver, command M4 | ❌ ignored (data finansial) |
| `bans.json` | ban user: reason, by, until (permanen/berwaktu) | `lib/bans.js` | handler (gate), `.banlist` | ❌ ignored (nomor) |
| `owner.json` | daftar owner tambahan | `lib/roster.js` | handler (isOwner) | ❌ ignored |
| `premium.json` | user premium | `lib/roster.js` | handler (premium gate) | ❌ ignored |
| `idempotency.json` | key operasi → TTL (anti-replay) | `lib/idempotency.js` | internal | ❌ ignored |
| `session/shiro.db` | kredensial WhatsApp (SQLite + WAL) | Baileys auth state | socket | ❌ ignored |
| `logs/shiro.log` | JSONL observability (logger) | logger | `.logs`, `.diag`, sampler | ❌ ignored |
| `backups/` | snapshot pra-migrasi + backup berkala `data/` | backup-manager | recovery manual | ❌ ignored |

**Aturan akses data**: satu modul = satu pemilik file (users.js → users.json,
dst). Modul lain tidak pernah menulis file milik modul lain — hanya lewat
API publiknya. Kredensial & nomor pribadi selalu gitignored; ID grup
(groups.json) boleh di-track karena bukan data pribadi.

## 3. Peran & matriks akses

Hierarki (fail-closed — peran tidak dikenali selalu ditolak):

```
Owner bot  ▸  Owner organisasi  ▸  Admin workspace  ▸  Member
                 (per-org data)       (per-ws data)
Premium user & Admin grup = lapisan horizontal (fitur/grup, bukan hierarki)
Banned user = dikeluarkan dari semua kecuali .owner
```

### Matriks akses

| Aksi | Owner bot | Owner org | Admin ws | Admin grup | Premium | Member |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `.menu` `.ping` `.saldo` `.fitur` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `.checkin` `.tebak` `.tf` `.ref` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `.senyap` (opt-out tag) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `.coin` / `.convert` (coin → saldo) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `.coinadd` (grant coin) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `.org buat` | ✅ | ✅ (cap 3) | ✅ (cap 3) | ✅ (cap 3) | ✅ (cap 3) | ✅ (cap 3) |
| `.org daftar` / `.dashboard` | semua org | org-nya | org-nya | ❌ | ❌ | ❌ |
| `.org info` / `.config` | ✅ | org-nya | ws-nya | ❌ | ❌ | ❌ |
| `.org ws` (tambah workspace) | ✅ | org-nya | ❌ | ❌ | ❌ | ❌ |
| `.org grup` (daftarkan grup) | ✅ | org-nya | ws-nya saja | ❌ | ❌ | ❌ |
| `.org pindah` (antar workspace) | ✅ | org-nya | ❌ | ❌ | ❌ | ❌ |
| `.org lepas` | ✅ | org-nya | ws-nya saja | ❌ | ❌ | ❌ |
| `.org set` (config grup) | ✅ | org-nya | ws-nya saja | ❌ | ❌ | ❌ |
| `.org setws` / `.setorg` | ✅ | org-nya | ❌ | ❌ | ❌ | ❌ |
| `.org owner` (transfer) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `.antilink` `.welcomeset` `.goodbyeset` `.quietset` | ✅ | — | — | ✅ (grup premium) | — | ❌ |
| `.tagall` `.hidetag` `.promote` `.kick` `.closegc` | ✅ | — | — | ✅ (bot harus admin) | — | ❌ |
| Fitur Ⓟ (download berat) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `.ban` `.unban` `.banlist` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `.setgroupprem` `.cekpremgroup` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `.addowner` `.self` `.autoread` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `.addcase` `.addplugin` `.delplugin` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `.health` `.diag` `.logs` `.incidents` `.security` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Eval `=>` `>` `$` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

**Titik penegakan** (defense in depth, tiga lapis):

1. **Handler** (`handler.js`) — gate ban (kecuali `.owner`), gate premium
   Ⓟ, potong limit, mode `self`, LID→PN sebelum semua cek peran.
2. **Command** (`src/commands/*`) — cek `isOwner`/`isAdmins`/`isBotAdmins`
   + gate premium grup per fitur.
3. **Lib** (`lib/organization.js`) — `roleInOrganization` fail-closed:
   peran tak dikenali ditolak meski command lolos.

**Kebal khusus (by design)**: owner bot & admin grup tidak pernah kena
antilink; owner bot tidak bisa di-ban; ban kedaluwursa otomatis bebas
(lazy + sweep).

## 4. Config berjenjang

Satu aturan untuk semua config komunitas — **paling spesifik menang**:

```
grup (.org set)  >  workspace (.org setws)  >  organisasi (.org setorg)
                        di atas basis groups.json (.antilink, .welcomeset, ...)
```

- Dibaca lewat `getGroupConfig(groupId)` — grup di luar organisasi murni
  `groups.json` (fitur lama tak tersentuh).
- Mengosongkan value di satu tingkat = hapus key → turun ke tingkat atas.
- Objek nested (`mediaControl`, `punishment`, `entrySecurity`) di-merge
  per key (`mergeConfigLayers`) — overlay parsial tidak menghapus key
  sibling dari lapisan bawah.
- **Policy Management (M9)**: template/preview/apply multi-grup,
  import/export JSON, versioning + rollback (`lib/policy.js`,
  `data/policies.json`). Apply ke grup dalam organisasi menulis overlay
  grup (menang atas org/workspace); apply ke org/workspace menulis config
  tingkat itu. Tidak ada store policy terpisah.
- **Titik eksekusi**: `antilink` (handler), `customWelcome`/`customGoodbye`
  (participants), `quietStart`/`quietEnd` (participants + handler),
  `antilinkKick` (handler eskalasi). Key bebas lain tersimpan & tampil di
  `.org config` — dieksekusi saat fiturnya dibuat.

## 5. Sistem keamanan

- **Antilink** — semua harus TRUE: di grup, pengirim bukan admin/owner,
  bot admin, (grup premium ATAU terdaftar org), flag ON, teks match
  `chat.whatsapp.com/<code>`. Aksi: hapus pesan → incident log → peringatan
  **tanpa quote** (jejak link hilang) dengan mention PN pelanggar —
  kecuali jam tenang (senyap total).
- **Eskalasi** — `antilinkKick: N`: pelanggaran ke-N (hitung incident log
  per chat+target) → kick otomatis. Kick superadmin gagal dengan aman dan
  tetap tercatat.
- **Jam tenang** — `quietStart`/`quietEnd` (WIB, wrap tengah malam):
  welcome/goodbye/kartu event + peringatan disenyapkan; penghapusan
  tetap jalan.
- **Ban** — permanen/berwaktu, kedaluwursa lazy-expire, owner bot kebal,
  jalur lapor `.owner` tetap terbuka.
- **Entry security (M8)** — join approval (API `groupJoinApprovalMode`,
  `groupRequestParticipantsList/Update`), verifikasi member, anti-raid
  (threshold/window, aksi `alert|kick`), join cooldown, new member
  restriction, flag suspicious join. Fail-closed: hanya aktif untuk grup
  premium/organisasi; aksi kick butuh bot admin dan kegagalan API dicatat
  sebagai insiden `result: failed`.
- **Incident log** — cap FIFO 500, tie-break `seq`, `.incidents` kronologis,
  `.security` ringkasan 24 jam.

## 6. Ekonomi & limit

Limit harian **20** (reset 00:00 WIB) — hanya command fitur yang memotong
(menu/ekonomi/owner gratis). Bonus checkin/referral bersifat harian.
Exp per command → naik level → reward saldo. `.senyap` dan toggle
preferensi gratis.

## 7. Plugin runtime

Plugin = ESM di `src/plugins/`, hot-reload berbasis fingerprint
(mtime+size) — file tak berubah tidak di-import ulang. Reload
transaksional: versi baru gagal → versi lama tetap (rollback). Eksekusi
timeout + isolasi error per plugin. Kompatibilitas: default export
function + `.command`; properti `owner/premium/group/private` = gate
otomatis.

## 8. Observability

`.health` (koneksi/queue/plugin/memori), `.diag` (detail), `.logs` (tail
JSONL), `.incidents` (audit kronologis), `.security` (ringkasan 24 jam +
ban aktif), metrics counter in-memory, sampler eksternal read-only
(`scripts/metrics-sampler.js`), soak harness sintetis
(`scripts/soak-harness.js`).

**Identitas SHIRO (M19)**: `lib/shiro-ids.js` — format/generasi ID
ramah (`shiro-grb-*` grup, `shiro-us-*` user; penyimpanan di store
masing-masing: `groups.json`/`users.json`). Pushname di-capture handler
ke record user (`updateIdentity`) + PN resolve — sumber nama welcome/
goodbye (participants me-resolve LID→PN untuk mention) dan kartu
organisasi (`labelOrang`). Command `.id` (grup: ID grup; DM: ID diri).
`.org` dari DM: subcommand grup menerima ref eksplisit (SHIRO ID/JID/
nama terdaftar) via `resolveGrupRef`; di grup format lama utuh.
`shiroId` identitas, bukan config — tidak ikut backup/restore.

**Nama dari Riwayat (M20)**: fallback `findRecentPushName` di
`core/store.js` — scan pushName riwayat pesan (terbaru dulu, cocok
digit) saat record user belum bernama; hasil dipersist via
`updateIdentity`. Mencakup pesan history-sync & drop-queue yang tidak
lewat handler. Nama kontak device owner tidak tersedia (tidak
disinkronkan WhatsApp) — best-effort = notify/pushname.

**Bantuan Nilai & Registry Config (M21)**: `.org set` punya registry
`CONFIG_DOC` — satu sumber bantuan & validasi: key tak dikenal ditolak
(fail-closed), key bersarang/basis-only diarahkan ke command khusus,
`-` = hapus key, punishment string di-parse jadi objek. Pesan bantuan
value command group/owner/utility memuat nilai valid + arti + contoh
saat value kosong/invalid — dokumentasi hidup di tempat pengguna
butuh, bukan di wiki.

**Anti-Spam Pola (M18)**: deteksi deterministik di `guardian.evaluate`
dengan gate policy `antispam` — (1) ring terkoordinasi: hash teks
ternormalisasi dari ≥ 3 pengirim berbeda dalam 60 dtk →
`antispam_ring`; (2) pola ekstrem satu pesan: run huruf ≥ 50 / ≥ 30
emoji → `antispam_pola` (pemisah & whitespace tidak dihitung). State
in-memory per chat, hukuman lewat pipeline warning→mute→kick yang ada.

**Owner Center read-only (M16)**: `src/center/` — server `node:http`
tanpa dependency baru. Auth Bearer token (timing-safe via sha256),
fail-closed tanpa `OWNER_CENTER_TOKEN`; default bind loopback, tanpa
CORS. Endpoint: `/api/status|groups|subscriptions|incidents|analytics`
murni koleksi read-only (`center/api.js`) dari sumber yang sudah ada;
dashboard satu halaman self-contained (`center/dashboard.js`, CSP
melarang aset eksternal). Wiring `index.js` + `onShutdown`.

**Command Proxy (M17)**: `POST /api/command` — satu-satunya jalur
tulis, opt-in via `OWNER_CENTER_PROXY=1` (tanpa itu 403). Eksekusi
lewat jalur handler ASLI (`smsg` → `handler`, pesan sintetis sender =
owner) — tidak ada logika command yang diduplikasi; balasan terkirim
ke WhatsApp DAN di-capture untuk respons web (konten transien feedback
disaring). Pengaman: auth dulu, body cap 4KB, JSON-only, rate limit
30/menit, satu konkurensi (409), audit insiden `center` (ok/failed)
selalu tercatat. Trust model: pemegang token = setara owner.

**Silent Group Experience (M15)**: kartu event grup di-`batch` per
event participants (add massal/raid = satu kartu gabungan, aturan
sekali per event — anti-spam dari bot sendiri). Jam tenang per-user
`.quietaku` (users.js `setQuietUser`/`isUserQuietHours`, WIB, boleh
lewat tengah malam) menunda reminder langganan ke sweep berikutnya —
`checkReminders(now, { isQuiet })` menerima predicate injeksi
(users.js ↔ subscription.js tak boleh saling import). Sisa: welcome
adaptif (AI).

**Admin Activity Audit (M14)**: `adminAudit()` di `lib/analytics.js` —
agregasi insiden per actor manusia (`.audit [hari]`); actor sistem
(guardian/risk_engine/`-`) dihitung terpisah. Tanpa store baru — sumber
`incidents.json`.

**Group Health Score (M13)**: `healthScore()` di `lib/analytics.js` —
skor 0–100 terbobot (proteksi 30, stabilitas member 25, beban moderasi
25, konsentrasi risiko 20) dari agregat M10 + guardian; level sehat/
perlu perhatian/kritis + saran per faktor lemah (`.grouphealth`).
Null bila belum ada data — tidak mengarang historis.

**Guardian Recovery (M12)**: `lib/recovery.js` — saat bot dicabut admin
atau dikeluarkan dari grup aktif, owner dikabari via DM (proteksi grup
itu mati); dipromosikan lagi → kabar pulih. `.leavegc` menandai keluar
sengaja sekali pakai (TTL 60 dtk) agar event `remove` menyusul tidak
alarm. Insiden `bot_demoted`/`bot_removed`/`bot_promoted`, cooldown 10
menit per (grup, jenis), DM fail-soft per tujuan. State in-memory saja.

**Smart Moderation (M11)**: `lib/smart-moderation.js` — analisis risiko
0–100 (pelanggaran + sinyal teks + riwayat warning + AI advisory opsional
`aiRisk`), policy engine `decideAction` menaikkan hukuman berdasarkan
ambang skor (`smartModeration` di config grup), tidak pernah menurunkan.
AI hanya advisory: opt-in per grup (`.smartmod ai on`), hanya teks
bersinyal heuristik yang dikirim, cache + timeout, gagal = nol sinyal.
Pesan tanpa pelanggaran tapi risiko ≥ ambang → insiden `risk_flag`
(flag audit, bukan hukuman). Konfigurasi `.smartmod on|off`, `escalate`,
`threshold <mute> <kick>`, `test <teks>`; ikut backup/restore & template
policy.

**Analytics lanjutan (M10)**: `lib/analytics-store.js` menyimpan agregat
harian per grup aktif (angka saja — tanpa isi pesan/nomor/ID member),
retensi 90 hari, tanpa backfill. `.analytics` merangkum window 1–90 hari
+ pembanding periode sebelumnya (null bila belum tercakup), `.analytics
trend` menampilkan deret harian sejak pencatatan pertama. Insiden
informasional (join/verify/policy/config) dipisahkan dari insiden
moderasi. Sumber: handler (pesan/command), participants (join/leave),
`recordIncident` (angka + tipe).

## 9. Rencana pengembangan — enam fase

Prinsip pegangan: *SHIRO semakin pintar mengelola komunitas, bukan semakin
berisik ketika digunakan.* Pendekatan: **production-first** — stabilitas &
keamanan dahulu, fitur & monetisasi menyusul di fondasi yang sama.

| Fase | Fokus | Status | Sisa pekerjaan |
| --- | --- | --- | --- |
| 01 Guardian Security | keamanan proaktif & pemulihan otomatis | 100% | — (anti-spam pola selesai di M18) |
| 02 Silent Group Experience | pengalaman grup tidak mengganggu | 85% | welcome adaptif (ranah AI — ditahan keputusan owner) |
| 03 Multi-Group Management | penguatan fondasi | 100% | statistik per grup (M10), template config antargrup (M9), audit aktivitas admin (M14), role granular (Phase 5) |
| 04 Owner Control Center | pengembangan besar | 70% | dashboard read-only (M16) + command proxy opt-in (M17); sisa: monitoring real-time (push) |
| 05 Subscription Engine | monetisasi | 30% | fondasi SHIRO Coin jalan; lanjut M1–M7 (§11) |
| 06 Intelligence & Automation | ekspansi | 0% | AI moderator, workflow engine, rekomendasi keamanan |

**Urutan pengerjaan yang dipegang**: Guardian → Silent → Production
Hardening → Subscription Engine → Owner Center → AI & Automation.

**Backlog fitur bernilai** (tidak semua sekarang):

| Fitur | Fungsi | Catatan |
| --- | --- | --- |
| Group Health Monitor | pantau kesehatan tiap grup | butuh stats per grup |
| Smart Anti-Spam | deteksi pola spam | fase 06 |
| Security Recovery | pulihkan proteksi terganggu | fase 01 sisa |
| Auto Moderation | bantu admin tangani pelanggaran | setelah incident log matang |
| Workflow Engine | otomatisasi trigger→action | fase 06 |
| Subscription Manager | kelola masa aktif pelanggan | §11 |
| Audit Trail | catat aktivitas administrator | incident log = fondasinya |
| Plugin Marketplace | ekosistem plugin | **jangan dulu** — butuh fondasi permission, versi, isolasi |

## 10. Target arsitektur jangka panjang

Konseptual — bukan klaim bahwa semua komponen sudah tersedia:

```
SHIRO Owner Center (web, read-only)
  Monitoring • Organization • Subscription • Analytics
                    │
            Command Proxy / API   ← satu-satunya jalur tulis
                    │
SHIRO Core Engine
  Authorization • Dispatcher • Queue • Config berjenjang
        │                    │
Security Engine      Subscription Engine
  Antilink+eskalasi     Plan • Entitlement • Billing
  Incident log          (§11)
        │                    │
        └──── Automation Engine ────┘
              Lifecycle • Reminder • Workflow
                    │
            Plugin Runtime (fingerprint, rollback, timeout)
                    │
            Data Layer
              JsonStore • SQLite Session • Logs • Backups
                    │
              WhatsApp — Baileys
```

## 11. Subscription Engine — peta M1–M7

Sumber kebenaran hak akses berbayar = **subscription engine**, bukan
`premium.json`/tier `groups.json` (kompatibilitas lama dipertahankan,
dimigrasikan bertahap — M7).

### Milestone

| M | Deliverable | Status |
| --- | --- | --- |
| M1 Plan Catalog | katalog paket, benefit, durasi, kuota, validasi | ✅ `lib/subscription-plan.js` — Trial 3 hari (gratis, `.claim`, sekali per nomor), Mingguan, Bulanan, Group Pro |
| M2 Subscription Core | `lib/subscription.js`, lifecycle, entitlement resolver | ✅ fail-closed, lazy expiry, cancelAtPeriodEnd |
| M3 Quota & Enforcement | premium gate terpusat via entitlement, kuota per paket | ✅ handler Ⓟ + kuota users.js + isPremiumGroup — compatibility mode |
| M4 Customer Commands | `.plans` `.subscribe` `.myplan` `.renew` | ✅ + `lib/billing.js` (order state machine, idempotency per subject); `.invoice` menyusul di M5 |
| M5 Billing | order → verifikasi manual owner → aktivasi; **gateway di ujung** | ✅ `.subs` `.subacc` `.subrej` + notifikasi pelanggan; gateway = source `gateway` nanti |
| M6 Lifecycle Automation | reminder H-7/H-3/H-1, expiry, grace, reconciliation | ✅ `checkReminders()` di sweeper per jam + `sweepSubscriptions()` (reconciliation); lib bebas sock (return `[[jid, text]]`) |
| M7 Migration & Release | migrasi premium lama (provenance `legacy_migration`), rollout | ✅ `activateLegacy()` + `.submigrate` (idempotent; grup pakai `premiumUntil` nyata, user default 30 hari); jalur legacy TIDAK dimatikan otomatis |

**Keputusan produk — TERKUNCI** (default implementasi; owner bisa ubah):
1. Pembayaran MVP: manual (owner verifikasi) — gateway terakhir. ✅
2. Durasi bulanan: **30 hari rolling**. ✅
3. Grace period: **3 hari** (per paket, hak tetap berlaku selama grace). ✅
4. Renewal: **ditambah dari expiry lama** bila masih aktif; dari sekarang
   bila sudah expired. ✅

Fondasi yang sudah jalan: **SHIRO Coin** (§12) — unit pra-bayar yang
nanti dibeli lewat M5.

### Lifecycle status

```
PENDING (belum berhak) → ACTIVE (berhak selama periode)
  → GRACE (kebijakan paket) → EXPIRED (tidak berhak)
  → CANCELLED (cancelAtPeriodEnd = hak berlalu sampai expiry)
```

Aturan keras: satu subject tidak boleh punya dua subscription aktif untuk
produk yang sama; timestamp UTC ms; kedaluwarsa tidak bergantung restart;
perubahan status wajib audit; operasi lintas file JSON memakai state
machine + idempotency key + reconciliation (tidak ada transaksi
lintas-file).

### Kontrak antar modul

| Modul | Boleh | Tidak boleh |
| --- | --- | --- |
| Subscription | lifecycle | edit order langsung |
| Orders | kelola order | memberi entitlement |
| Payments | verifikasi pembayaran | tulis subscriptions.json |
| Entitlement | baca subscription+plan | ubah subscription |
| Quota | atur pemakaian | ubah harga paket |
| Lifecycle | proses expiry/reminder via API pemilik | tulis file modul lain |

### Keputusan produk (belum dikunci — owner yang memutuskan)

1. Pembayaran MVP: **manual (owner verifikasi)** — disepakati, gateway
   terakhir.
2. Durasi bulanan: 30 hari rolling vs bulan kalender — **pending**.
3. Grace period: tidak ada / 3 hari / 7 hari — **pending**.
4. Renewal: tambah dari expiry lama vs mulai dari pembayaran — **pending**.

## 12. Monetisasi — SHIRO Coin (fondasi Subscription Engine)

**SHIRO Coin** = unit pra-bayar komunitas. Kontrak:

```
[grant: .coinadd owner / reward / nanti: gateway] → LEDGER coins.json
                                                          │
.convert (user, satu arah)                                 ▼
                                            saldo (users.json) ──▶ dipakai fitur
```

- **Ledger = sumber kebenaran** — setiap pergerakan coin tercatat
  (`type`, `amount`, `source`, `note`), cap 50 tx/user, atomic write.
- **Konversi satu arah** coin → saldo via `users.addBalance` (pemilik
  saldo tetap users.js). Kurs `COIN_TO_SALDO = 100` — satu konstanta
  kebijakan harga.
- **Payment gateway sengaja TERAKHIR**: sumber coin hari ini = grant
  manual owner (`.coinadd`, source `manual-owner`, wajib incident log).
  Nanti gateway hanya menambah `source: 'gateway'` + order/payment
  (M5) — ledger, konversi, dan command tidak berubah.
- **Fail-closed**: jumlah bukan integer positif → ditolak; coin kurang →
  ditolak tanpa efek samping.

## 13. Standar kualitas wajib & Definition of Done

Setiap fitur baru wajib lolos semua ini sebelum dianggap selesai:

1. Permission tidak bisa di-bypass (cek di tiga titik, fail-closed).
2. Tidak ada kebocoran nomor pribadi (git & log).
3. Operasi data atomic (JsonStore).
4. Ada penanganan error dan recovery.
5. Aksi keamanan/uang tercatat di incident log.
6. Tidak menyebabkan blocking pada message queue.
7. Ada unit test (+ integration test untuk lintas modul).
8. `typecheck` + seluruh `npm test` lulus.
9. ARCHITECTURE.md diperbarui.

**DoD khusus Subscription** (tambahan): tidak ada akses premium tanpa
entitlement valid; operasi pembayaran & provisioning idempotent;
scheduler aman restart & duplikasi; tidak ada regresi fitur lama.

## 14. Kontrak arsitektural yang dijaga setiap lapisan baru

1. Data baru = modul baru + `JsonStore` (atomic, `.bak`, versioned) —
   jangan pernah tulis file milik modul lain.
2. Akses selalu fail-closed; cek peran di tiga titik (handler/command/lib).
3. Config komunitas selalu berjenjang via `getGroupConfig()`.
4. Aksi keamanan & uang selalu ke incident log.
5. `typecheck` + `npm test` hijau sebelum commit; tanpa abstraksi yang
   dipakai < 3 tempat (pragmatic, skill 18).
6. Kejar kualitas sistem, bukan jumlah command.

## 10. Monetisasi — SHIRO Coin (fondasi Subscription Engine)

**SHIRO Coin** = unit pra-bayar komunitas. Kontrak:

```
[grant: .coinadd owner / reward / nanti: gateway] → LEDGER coins.json
                                                          │
.convert (user, satu arah)                                 ▼
                                            saldo (users.json) ──▶ dipakai fitur
```

- **Ledger = sumber kebenaran** — setiap pergerakan coin tercatat
  (`type`, `amount`, `source`, `note`), cap 50 tx/user, atomic write.
- **Konversi satu arah** coin → saldo via `users.addBalance` (pemilik
  saldo tetap users.js). Kurs `COIN_TO_SALDO = 100` — satu konstanta
  kebijakan harga.
- **Payment gateway sengaja TERAKHIR**: sumber coin hari ini = grant
  manual owner (`.coinadd`, source `manual-owner`, wajib incident log).
  Nanti gateway hanya menambah `source: 'gateway'` + order/payment
  (M5 roadmap Subscription) — ledger, konversi, dan command tidak berubah.
- **Fail-closed**: jumlah bukan integer positif → ditolak; coin kurang →
  ditolak tanpa efek samping.

**Alur ke Subscription Engine** (M1–M7): coin adalah unit yang nanti
dibeli lewat order/gateway; premium entitlement dibeli pakai coin atau
langsung gateway; konversi ke saldo tetap satu pintu yang sama. Tidak ada
jalur coin → premium yang melompati ledger.
