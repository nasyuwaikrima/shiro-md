# BASELINE — Kondisi Awal Sistem (Phase 00)

> Snapshot terukur per 30 Desember 2026, commit `7609d0a` (main).
> Dipakai sebagai pembanding setelah Phase 01–07 selesai.

## Identitas

| Item | Nilai |
| --- | --- |
| Versi | 2.0.0 |
| Node runtime | v24.22.3 (engine: ≥ 22.13.0) |
| Modul | ESM penuh (`"type": "module"`) |
| Engine WhatsApp | @whiskeysockets/baileys ^7.3.1 |
| Auth | `useSqliteAuthState` → `session/shiro.db` |
| Storage aplikasi | JSON (`data/*.json`), atomic write |

## Ukuran kode

| Item | Nilai |
| --- | --- |
| File src | 48 |
| LOC src | 7.593 |
| File test | 13 |
| LOC test | 1.293 |
| Dependensi runtime | 12 |
| Dependensi dev | 0 |

## Test baseline

```
npm test → 71 pass / 0 fail / 0 skip  (±13.5s, node --test)
```

Cakupan test existing: economy, bans+groups, games, registry+ai, feedback,
commands, card, features, join, leave, menu-carousel, participants.

## Kondisi resilience (kondisi awal)

| Kapabilitas | Ada? | Catatan |
| --- | --- | --- |
| Logger terpusat | ❌ | ±60 `console.*` tersebar |
| Error classification | ❌ | try/catch ad-hoc |
| Process error guard | ❌ | tanpa uncaughtException/unhandledRejection |
| Graceful shutdown | ⚠️ | destroy socket + exit; tanpa drain task |
| Dedupe pesan | ❌ | hanya age guard 10 menit |
| Queue / concurrency bound | ❌ | paralel bebas per event |
| Timeout per task | ❌ | — |
| Idempotency operasi ekonomi | ❌ | `.tf` rawan dobel eksekusi |
| Plugin import cache | ❌ | re-import semua plugin per pesan |
| Plugin rollback | ❌ | `.addplugin` timpa tanpa cadangan |
| Corrupt-data recovery | ❌ | parse gagal → `{}` senyap |
| Backup data | ❌ | `.backup` = zip script saja |
| Schema versioning | ❌ | — |
| Connection state machine | ❌ | status hanya di-log |
| Metrics runtime | ❌ | — |
| Command diagnostik | ⚠️ | `.runtime` generik saja |

## Beban runtime & known issue

- `loadPlugins()` per pesan: 8 file plugin di-import ulang setiap pesan masuk
  (I/O + parse + pertumbuhan module registry).
- `readJidSet()` 2× readFileSync per pesan (owner.json, premium.json).
- `saveDB()` users.js: tulis seluruh file per mutasi — wajar untuk skala
  sekarang (ratusan user), dicatat untuk masa depan.

## Garis dasar untuk perbandingan pasca-2.x

Diukur ulang di Phase 07 (release notes v2.4.0): jumlah test, LOC, waktu
`npm test`, hasil stress queue, dan hasil recovery test.