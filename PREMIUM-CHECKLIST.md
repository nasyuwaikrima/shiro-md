# Checklist Fitur Premium

Katalog ide ada di [PREMIUM-FEATURES.md](PREMIUM-FEATURES.md). File ini mencatat
fitur yang sudah dibangun, gate yang dipakai, dan bukti test-nya. Setiap PR
fitur premium wajib memperbarui checklist ini.

Gate:
- Pengguna: `premiumFeatures` (subscription aktif) atau `premium.json` legacy.
- Grup: `groupPremium` (Group Pro) atau tier premium di `groups.json`.

## Sudah jalan

- [x] **Kalkulator premium (`.hitung`)** — #25 di katalog
  - Subcommand: `zakat`, `cicilan`, `bmi`, `diskon`
  - Lokasi: `src/lib/premium-calc.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner; ekspresi matematika biasa tetap gratis
  - Test: `test/unit/premium-calc.test.js` (9 test)
- [x] **FAQ auto-reply (`.faq`)** — #64 di katalog
  - Command: `on`, `off`, `add`, `del`, `list`, `clear`
  - Lokasi: `src/lib/groups.js`, `src/commands/group.js`, hook di `src/handler.js`
  - Gate: admin grup + grup premium (`isPremiumGroup`)
  - Data: `faq { enabled, items }` di `groups.json`, ikut backup/restore
  - Test: `test/unit/faq.test.js` (6 test)

## Antrean berikutnya

Urutan dari sortir S di katalog, pilih yang lokal dan tidak butuh API key:

- [ ] Katalog produk & pemesanan via bot (#66)
- [ ] Absensi event via kode (#62)
- [ ] Pengumuman terjadwal (#65)
- [ ] Statistik chat grup lanjutan (#60)
- [ ] Word cloud & laporan mingguan grup (#61)
- [ ] Formulir pendaftaran via chat / wizard (#63)
- [ ] Zona waktu & waktu dunia (`.zona`, #68)
- [ ] Kalender Hijriah/Jawa/weton + libur nasional (#26)

## Status verifikasi

- `npm test`: 482/482 lulus (31 Des 2026)
- `npm run typecheck`: 0 error
- PR terkait: #135 (fix test deterministik), #136 (test `.poll`),
  #137 (kalkulator premium), #138 (FAQ auto-reply)
