# DESIGN — Sistem Pesan Bot

> **Status: v1 DI-APPROVE oleh owner (nasyuwaikrima), 29 Desember 2026.**
> Preview terkirim ke nomor owner via preview queue, direview langsung di
> WhatsApp, disetujui tanpa revisi.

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

## Belum didekorasi (kandidas iterasi v2)

- Welcome/goodbye member group (`src/lib/participants.js`) — masih teks polos,
  padahal bisa pakai kartu avatar user
- Hasil ping/runtime/download — masih teks polos
- Pesan error handler — masih teks polos
