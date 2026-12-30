# DESIGN — Sistem Pesan Bot

> **Status: v1 DI-APPROVE oleh owner (nasyuwaikrima), 29 Desember 2026.**
> Preview terkirim ke nomor owner via preview queue, direview langsung di
> WhatsApp, disetujui tanpa revisi.

## Revisi v1.1 — 29 Desember 2026 (fix delivery, WAJIB)

Bisect `.dbg` + battery self-test T1–T7 membuktikan: **`externalAdReply`
(kartu link) ditolak server WhatsApp untuk akun ini dalam bentuk apa pun**
(byte mentah maupun thumbnailUrl saja) — pesan tidak dapat ack sama sekali.
Semua elemen lain lolos (status=3/4 di JID yang sama): teks polos, flags
`forwardingScore: 999`, label channel, interactiveMessage dengan **header
image** + tombol quick reply, dan gambar utuh.

Dampak pada desain:

- `styleContext()` = flags forwarding + label channel saja. **Tanpa
  externalAdReply.** Jangan menambahkan kembali tanpa bukti server menerima.
- Foto dipindah ke **header image interactiveMessage** (`.menu`, `.allmenu`)
  atau **pesan gambar terpisah**.
- Baris "foto thumbnail (JPEG 640×360 via sharp)" pada tabel di bawah:
  tidak berlaku lagi — sharp/axios keluar dari `src/lib/style.js`.

## Revisi v1.2 — 29 Desember 2026 (visual alert + channel utama)

Feedback owner atas alert v1.1: teks polos = "kureng", gambar utuh +
caption = "fotonya jadi besar, jelek". Bentuk final alert = **interaktif
dengan header image** — persis bentuk `.menu` yang di-approve owner:

- Banner header image per jenis alert (ALERT_THUMBS) + body + footer.
- SATU tombol quick reply fungsional per jenis: owner/premium/limit →
  `.owner`; processing/input → `.menu`. Interactive message WAJIB punya
  tombol (aturan Baileys: nativeFlow wajib, maksimal 10 quick reply).
- Header image gagal fetch → fallback teks + label (dekorasi tidak boleh
  mematikan pesan).

Channel utama diganti ke **Shiro - MD** (`120363276206770314@newsletter`,
invite `0029VaeNhn28V0tllW8HWs2R`); channel lama dihapus dari config.
`idch` dan `autoFollowChannels` kini channel yang sama.

## Revisi v2.0 — 29 Desember 2026 (alert OG — bentuk final)

Owner menolak thumbnail besar (v1.2 header image) dan semua gaya teks
(opsi A/B/C). Bentuk final = **kartu OG (Open Graph link-preview)** —
thumbnail + judul + deskripsi seperti preview link WhatsApp:

- `sendAlert()` → teks + `linkPreview` { matched-text (link channel),
  title, description ≤140 karakter, jpegThumbnail ~320px } + label channel.
- Bentuk wire = `extendedTextMessage` previewType 0 — preview link OG
  standar WhatsApp, BUKAN externalAdReply (yang masih terlarang).
- Thumbnail per jenis alert tetap (ALERT_THUMBS); fetch gagal → fallback
  teks + label (URL channel di teks memicu OG otomatis).
- `ogThumb()` (sharp + axios) kembali ke style.js — khusus thumbnail OG,
  bukan byte externalAdReply yang dulu mati.
- Link invite channel di config (`channelInvite`) — satu sumber untuk
  matched-text kartu OG dan promo channel di alert.

## Revisi v2.1 — 29 Desember 2026 (OG besar + tombol alternatif + validasi seragam)

Feedback owner v2.0: kartu OG bagus, tapi (1) thumbnail kurang besar,
(2) perlu tombol alternatif.

- `ogThumb`: kotak 500×500 (fit cover) — rasio kotak = kartu OG lebih
  tinggi di client = tampil lebih besar.
- Alert BLOKIR (owner/premium/limit/error) = STACK dua pesan: kartu OG +
  pesan tombol (📜 Menu / 👑 Owner). Satu pesan OG + tombol tidak mungkin
  — protokol WhatsApp memisahkan preview (extendedTextMessage) dari
  tombol (nativeFlow/interactiveMessage).
- Alert sesaat (processing/input): kartu OG saja, tanpa tombol.
- `ALERT_THUMBS.error` = logo bot; SYSTEM ERROR kini alert OG ke chat
  user (sebelumnya teks polos ke `0@s.whatsapp.net` — tak terlihat siapa
  pun; detail teknis tetap di log server).
- Validasi seragam lewat alert OG: penolakan owner → `OWNER ACCESS
  ONLY`; admin group → `ADMIN GROUP ONLY`; bot bukan admin → `BOT BUKAN
  ADMIN`; limit habis → `LIMIT HABIS` (sebelumnya judul PREMIUM yang
  salah). Penolakan informatif (group/private) tetap reply teks biasa.
- Cakupan wiring: owner.js (15), group.js (12), plugins plugin-add/get/del
  (3) — semua lewat `ctx.alert`.

## Revisi v2.2 — 29 Desember 2026 (alert SATU pesan utuh)

Feedback owner v2.1: stack 2 pesan "kurang menyatu". Bentuk final =
**SATU interactiveMessage** — persis bentuk `.menu` yang di-approve:

- Header image **kotak 500px** (buffer hasil `ogThumb`, bukan URL
  landscape) — satu bubble: gambar + teks + tombol, tidak ada pesan
  kedua.
- Body: `【 TITLE 】` + teks + baris promo channel; footer Shiro;
  tombol quick reply 📜 Menu + 👑 Owner (fungsional).
- Kenapa bukan OG card + tombol: protokol memisahkan preview
  (extendedTextMessage) dari tombol (nativeFlow) — tidak bisa satu pesan.
  InteractiveMessage adalah satu-satunya bentuk "gambar + tombol = 1
  bubble".
- Header image gagal → fallback teks + label (dekorasi tidak boleh
  mematikan pesan).

## Revisi v2.3 — 29 Desember 2026 (FINAL — opsi B di-approve owner)

Owner memilih **opsi B** dari batch perbandingan (A kartu OG+link /
B album-art+tombol / C kartu OG 640 / D carousel), dengan satu revisi:
**link channel di teks dibuang — "lebih rapi"**.

- `sendAlert()` = SATU interactiveMessage: banner album-art
  (`ogBanner()`: thumbnail tajam 380px di tengah latar blur 16:9) +
  body `【 TITLE 】` + teks + footer + tombol 📜 Menu / 👑 Owner +
  label channel (contextInfo). Tanpa URL channel di teks.
- Branding channel tetap via `forwardedNewsletterMessageInfo` (label),
  bukan link telanjang.
- Banner gagal → interactive tanpa header tetap terkirim; interaktif
  gagal total → fallback teks + label.
- Command demo `.previewstyle`/`.teststyle` DIHAPUS — desain sudah
  final, showcase tidak diperlukan lagi (codebase bersih untuk publik).

## Menu v3 — 29 Desember 2026 (kategori + status + ringkas)

- `.menu` = status user (role Free/Premium/Owner, saldo, bar limit
  `▰▰▱▱`, countdown reset harian 00:00 WIB) + info bot (runtime, total
  fitur, mode public/self, speed) + tombol kategori.
- `.menu <kategori>` (alias: dl/gc/tool/own/plg) = daftar fitur kategori
  itu dengan penanda 🆕 baru · Ⓛ limit · Ⓟ premium.
- `.allmenu` = ringkasan kategori compact — isi lengkap disembunyikan
  (pola read-more) supaya chat tidak penuh.
- `src/lib/registry.js` = sumber kebenaran tunggal: nama command
  dienumerasi otomatis dari grup case file command + properti .command
  plugin (array & regex); penanda kurasi manual di MARKERS.
- Reset limit harian 00:00 WIB di users.js (`limitMax`, `limitResetAt`,
  `msUntilLimitReset`) — sebelumnya limit tidak pernah reset.

## Pesan biasa v2 — 30 Desember 2026 (owner approve: kartu interaktif)

Semua pesan biasa pakai bentuk yang sama dengan kartu `.groupinfo` —
bukan teks polosan, bukan tier teks:

- Hasil command (ping, runtime, fitur, checkin, referral, tebak, saldo)
  = `AlertMessage.card()`: header banner + `【 Judul 】` + `box()` +
  footer `◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇` + tombol 📜 Menu / 👑 Owner + label channel.
- Event grup (welcome/goodbye/promote/demote) = kartu sama, header foto
  grup asli (fallback banner bot, pola groupinfo), body mention @nomor
  (hanya JID PN — mention @lid dicurigai drop senyap), `quoted: null`
  karena event bukan balasan pesan user. Template custom welcome
  (premium) = teks owner apa adanya, tanpa kotak.
- Balasan singkat (input required, gagal, konfirmasi satu baris) tetap
  teks biasa — kartu untuk hasil & event, bukan tiap respons.
- `card()` opsi baru: `mentions` (merge ke contextInfo.mentionedJid),
  `chat` + `quoted` (override tujuan tanpa pesan asal).

Riwayat: v1 (tier T1/T2/T3 teks) ditolak owner — "kurang bagus";
v2 kartu interaktif di-approve ("nahh bagus bagus itu").

## Prinsip

Satu sistem dekorasi untuk semua pesan: `src/lib/style.js` →
`styleContext()`. Preview yang di-approve = pesan produksi (renderer sama),
jadi tidak ada jarak antara desain dan hasil.

Dekorasi gagal (host thumbnail mati, dsb.) **tidak boleh** menggagalkan
pesan — selalu ada fallback yang tetap terbalas.

## Kosakata gaya (v1, approved)

| Kind | Contoh pemakaian | Unsur |
| --- | --- | --- |
| `text` + card | `.start` greeting, konfirmasi | foto thumbnail (JPEG 640×360 via sharp) + label channel + forwarding score |
| `interactive` | `.menu`, menu utama | foto header + teks dekoratif + tombol quick reply (klik = command) |
| `list` | menu download, hasil pencarian | sheet section + baris (pilih = command) |
| `replyButtons` | konfirmasi ya/tidak | header + 2 tombol |
| `alert` | premium, limit, owner-access, processing, input | kartu per jenis (thumbnail sendiri) |

Aturan pakai:

- Tombol quick reply/list selalu berupa command yang bisa langsung jalan
  (`.menu`, `.ping`, dst.) — jangan tombol hias.
- Label channel (`forwardedNewsletterMessageInfo`) pakai `idch` dari config.
- Thumbnail: 640×360 JPEG quality 70, di-cache per URL.
- Maksimal 1 kartu per pesan; decor berlebihan = spam visual.

## Iterasi desain (workflow approve)

```
design baru → tulis spec data/previews/*.json → bot otomatis kirim ke nomor owner
→ owner approve/revise via chat → spec diarsip ke data/previews/sent/
→ kalau revisi: ulangi; kalau approve: terapkan ke kode produksi
```

Jenis spec: `text`, `image`, `interactive`, `list`, `buttons`, `alert` —
lihat komentar di `src/core/preview.js`.

## Lokasi kode

- `src/lib/style.js` — styleContext/adReply/newsletterInfo (inti dekorasi)
- `src/lib/alert.js` — thumbnail per jenis alert
- `src/core/preview.js` — preview queue (design → WhatsApp owner)
- Penerap v1: `.start`, `.menu`, `.allmenu`, `.owner`, semua alert

## Belum didekorasi (kandidas iterasi berikutnya)

- Hasil download berupa file media (audio/video/dokumen) — kartu tidak
  berlaku untuk media; bisa coba format album.
- Balasan singkat satu baris — sengaja dibiarkan teks biasa (lihat
  Pesan biasa v2).
