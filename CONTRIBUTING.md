# Contributing & Git Workflow

Panduan版本仓库保持干净、可追溯、可回滚。所有改动都遵循下面的规则。

## 1. Commit

**Satu commit = satu perubahan logis.** Jangan mencampur refactor dengan fitur baru dalam satu commit.

Format wajib (Conventional Commits):

```
<type>(<scope>): <deskripsi singkat, imperatif, huruf kecil, tanpa titik>

type: feat | fix | refactor | perf | chore | docs | test | style | build | ci
scope: pos | inventory | db | auth | ui | api | mobile | core | commands | plugins | deps
```

Contoh yang baik:

```
feat(commands): add .ytmp3 downloader command
fix(core): prevent reconnect loop on 401 logout
chore(deps): migrate baileys to 7.3.1
refactor(handler): split message serializer into core module
docs(readme): add pairing code setup steps
```

Commit yang buruk (jangan):

```
update stuff
fix bug
perbaiki lagi
WIP
```

## 2. Kapan commit langsung ke `main`, kapan pakai branch + PR

| Kondisi | Aksi |
| --- | --- |
| Perubahan trivial & aman (typo, README, comment, kecil di config) | Boleh **commit langsung ke `main`** |
| Fitur baru, bug fix penting, refactor, upgrade dependency/migrasi | Wajib **branch + Pull Request** |
| Perubahan berisiko / menyentuh banyak file / sulit di-review | Wajib **branch + PR**, minta review |
| Hotfix darurat produksi | Branch `fix/...` + PR, merge cepat setelah review |

Aturan praktis: **kalau kamu ragu, pakai branch + PR.** Lebih baik review berlebihan daripada `main` rusak.

## 3. Branch

Nama branch mengikuti type:

```
feat/<nama-fitur>       contoh: feat/group-management
fix/<nama-bug>          contoh: fix/reconnect-loop
refactor/<area>         contoh: refactor/message-handler
chore/<task>            contoh: chore/baileys-7
docs/<topik>            contoh: docs/readme
restore/<task>          contoh: restore/baileys-v7   (revival proyek terbengkalai)
```

- Branch selalu berasal dari `main` yang terbaru.
- Jangan commit langsung ke branch orang lain.
- Hapus branch setelah di-merge.

## 4. Pull Request (PR)

Buat PR ketika perubahan sudah lolos cek lokal (lihat §6) dan siap di-review.

Judul PR = Conventional Commits (sama seperti commit utama).

Isi deskripsi PR minimal:

```
## Apa
Ringkasan perubahan dalam 1-3 kalimat.

## Kenapa
Alasan / konteks / issue yang diselesaikan. Closes #123

## Cómo diuji
- [ ] node src/index.js boot sampai pairing/QR tanpa error
- [ ] Semua module ter-import (tidak ada syntax/import error)
- [ ] typecheck / lint lolos

## Catatan reviewer
Area yang perlu diperhatikan, risiko, atau TODO.
```

## 5. Merge

Strategi default repo ini: **Squash merge** untuk PR fitur/fix/refactor.

Alasan: menjaga riwayat `main` tetap bersih — satu PR = satu commit di `main`, mudah di-revert dan dibaca.

Pengecualian: **Merge commit** hanya untuk branch jangka panjang yang commit- nya benar-benar terpisah dan layak dilihat (mis. `restore/*` bertahap). Diskusikan sebelum merge.

Aturan merge:

- **Jangan pernah** merge sebelum PR hijau (cek lokal lolos + review).
- **Jangan pernah** `push --force` ke `main`.
- **Jangan pernah** merge commit yang message-nya tidak jelas.
- Squash message akhir tetap format Conventional Commits.
- Hapus branch setelah merge.

## 6. Cek sebelum commit / PR (definisi "selesai")

Jalankan dari root repo:

```bash
# 1. Semua file JS bisa di-parse (tidak ada syntax error)
node --run lint 2>/dev/null || for f in $(git ls-files '*.js'); do node --check "$f" || exit 1; done

# 2. Boot aplikasi sampai titik koneksi (harus berhenti di pairing/QR, bukan error import)
timeout 15 node src/index.js || true

# 3. (jika ada) test & typecheck
npm test --if-present
npm run typecheck --if-present
```

PR/commit dianggap lolos hanya jika ketiga cek di atas berhasil.

## 7. Release & Tag

- Gunakan [Semantic Versioning](https://semver.org/): `vMAJOR.MINOR.PATCH`.
- Tag setelah merge ke `main`: `git tag -a v2.0.0 -m "release 2.0.0" && git push origin v2.0.0`.
- Bump `version` di `package.json` pada commit `chore(release): v2.0.0`.

## 8. Ringkasan cepat

```
ubah kecil & aman        -> commit langsung ke main
fitur / fix / refactor   -> branch -> commit atomik -> PR -> squash merge -> hapus branch
migrasi besar / restore  -> branch restore/* -> PR -> merge commit (bila perlu) -> tag
```
