# 700 Fitur Premium — SEMUA TEREALISASI ✅ (700/700, 10 Jan 2027)

Dokumen ini awalnya daftar ide. **Kini status realisasi**: seluruh 700 nomor
sudah dibangun dan ter-wire (lihat `DAFTAR-COMMAND.md` untuk 927 command
dan `PREMIUM-CHECKLIST.md` untuk riwayat PR #188-#199).
Tanda ✅ di tiap baris = terpasang.

Daftar ide asli SHIRO MD yang **gratis** dan **tidak butuh API key / AI
key**: API publik gratis, scrape, atau sistem lokal/data tanam. Dipakai sebagai
bahan pemilihan fitur berbayar (`premiumFeatures` user / `groupPremium` grup).

## Filter wajib

- **Gratis**: tanpa langganan berbayar, tanpa kredit API.
- **Tanpa AI key**: tidak ada OpenAI/Anthropic/Gemini/NVIDIA key. Fitur yang
  memakai AI hanya boleh lewat jalur gratis tanpa key (lokal atau endpoint
  publik) dan ditandai terpisah — bukan andalan utama.
- Scrape taruh di `src/lib/` terpisah, wajib cache, sediakan fallback.
- Cache: gempa 1 menit, kurs/berita 10–60 menit, KBBI/resep panjang.
- Gate pakai `premiumFeatures` (user) / `groupPremium` (grup); entitlement baru
  didaftarkan di `KNOWN_ENTITLEMENTS` dulu (fail-closed).
- Batasi fitur berat dengan `dailyLimit` per paket.

## Batch 1 — 70 fitur

| # | Fitur | Sumber data | Gate | Catatan |
|---|---|---|---|---|
| 1 | Info gempa terkini BMKG | API `data.bmkg.go.id` | User | Cache 1 menit ✅ |
| 2 | Jadwal sholat + arah kiblat | API `api.myquran.com` / `api.aladhan.com` | User | Lokasi via kota/koordinat ✅ |
| 3 | Al-Qur'an + tafsir + audio murottal | API `equran.id/api/v2` | User | Kirim audio sebagai voice note ✅ |
| 4 | Kurs & konversi mata uang | API `frankfurter.app` / `open.er-api.com` | User | Cache harian ✅ |
| 5 | Harga kripto + watchlist | API `api.coingecko.com` | User | Satu request untuk banyak koin ✅ |
| 6 | Saham + watchlist | Yahoo Finance chart (tak resmi) / scrape IDX | User | Cache 5 menit, tandai tidak resmi ✅ |
| 7 | Harga emas & BBM | Scrape logammulia.com / Pertamina + data tanam | User | Cache + fallback data tanam ✅ |
| 8 | Cuaca detail + prakiraan 7 hari | API `api.open-meteo.com` + geocoding | User & grup | Pengganti `.cuaca` lama ✅ |
| 9 | Cek IP / ISP / lokasi | API `ipwho.is` | User | Tanpa key, ada limit ✅ |
| 10 | Rute, jarak, estimasi waktu tempuh | Nominatim + OSRM | User | User-Agent sopan ✅ |
| 11 | Cek domain: WHOIS/RDAP + expiry SSL | `rdap.org` + `crt.sh` JSON | User | Berguna untuk domain bisnis ✅ |
| 12 | Stats repo/user GitHub + rilis terbaru | API `api.github.com` | User | 60 req/jam tanpa key, cache ✅ |
| 13 | Info anime/manga + jadwal rilis | API `api.jikan.moe/v4` | User | Cache ✅ |
| 14 | Lirik lagu + chord gitar | API `lrclib.net` + scrape ChordTela | User | Fallback data tanam ✅ |
| 15 | Resep masakan + estimasi kalori | TheMealDB + scrape + tabel gizi lokal | User | Cocok untuk grup ✅ |
| 16 | Definisi kata KBBI | Scrape `kbbi.web.id` | User | Cache definisi ✅ |
| 17 | Ringkasan berita dari RSS | Scrape RSS Antara/Kompas/Detik/CNBC | User & grup | Cache 10 menit ✅ |
| 18 | Cek fakta / hoax | Scrape `turnbackhoax.id` | Grup | Pencarian judul ✅ |
| 19 | Screenshot website / preview URL | `image.thum.io` / Microlink free | User | Rate limit ✅ |
| 20 | Text-to-speech (voice note) | Endpoint TTS Google Translate (tak resmi) | User | Batas panjang teks ✅ |
| 21 | Cari wallpaper & stiker | Scrape Bing Images / API `wallhaven.cc` | User | Filter SFW ✅ |
| 22 | Meme generator / caption gambar | Lokal `sharp` + SVG text | User | Tanpa internet ✅ |
| 23 | OCR gambar ke teks | Lokal `tesseract.js` | User | Batasi ukuran gambar ✅ |
| 24 | Generate & decode QR/barcode | Lokal `qrcode`, `jsqr` | User | `.qr` sudah ada; tambah decode ✅ |
| 25 | Kalkulator premium: zakat, warisan, cicilan, BMI, diskon | Lokal / sistem tanam | User | `.hitung <jenis>` ✅ |
| 26 | Kalender Hijriah/Jawa/weton + libur nasional + umur | Lokal + data tanam + `Intl` | User | Update data tahunan ✅ |
| 27 | Tools teks: JSON format, diff, regex, markdown, case | Lokal murni | User | Stabil ✅ |
| 28 | Cek resi paket | Scrape situs tracking | User | Paling rawan berubah ✅ |
| 29 | Jadwal kereta KAI / bioskop | Scrape `kai.id` / jadwalnonton | Grup | Crawl pelan + cache ✅ |
| 30 | Trivia & fakta harian | `opentdb.com` + bank fakta lokal | User & grup | Feed game ✅ |
| 31 | Peringatan dini cuaca ekstrem | API BMKG | User & grup | Cache 5–15 menit ✅ |
| 32 | Kualitas udara & indeks UV | `air-quality-api.open-meteo.com` | User & grup | Perlu koordinat kota ✅ |
| 33 | Gempa global | API USGS feed harian | User | Cache 5 menit ✅ |
| 34 | Status gunung berapi | Scrape PVMBG/ESDM | User & grup | Cek berkala, jarang berubah ✅ |
| 35 | Harga pangan/sembako | Scrape Panel Harga Bapanas | User & grup | Cache harian ✅ |
| 36 | Pantau harga/diskon marketplace | Scrape Shopee/Tokopedia | User | Rapuh, cache + rotasi UA ✅ |
| 37 | Info lowongan kerja | Scrape Glints/Loker.id | User | Filter kata kunci ✅ |
| 38 | Info beasiswa | Scrape portal beasiswa | User | Cache harian ✅ |
| 39 | Info film + rating | Scrape IMDb / Letterboxd | User | Tanpa key ✅ |
| 40 | Jadwal TV & streaming | Scrape situs jadwal TV | User & grup | Cache harian ✅ |
| 41 | Berita teknologi & gawai | Scrape RSS | User | Sumber RSS tetap ✅ |
| 42 | Berita esports | Scrape RSS | User & grup | Sumber RSS tetap ✅ |
| 43 | Arsip/ringkasan artikel via Wayback | API `archive.org/wayback/available` | User | Tanpa key ✅ |
| 44 | Cek ketersediaan username | HTTP check profil publik / scrape | User | Sebagian kena anti-bot ✅ |
| 45 | Cek status website / uptime | Lokal HTTP HEAD + cron | Group | Butuh proses bot hidup ✅ |
| 46 | Generator gambar AI | `image.pollinations.ai` | User | **AI no-key** — gratis tanpa key ✅ |
| 47 | Chat AI cadangan | Endpoint publik tak resmi | User | **AI no-key, rapuh** — jangan diandalkan ✅ |
| 48 | Ringkasan teks/artikel panjang | Lokal heuristik (opsional AI no-key) | User | Batasi panjang input ✅ |
| 49 | Transkripsi voice note ke teks | Lokal `whisper.cpp` | User | **AI lokal no-key** — berat, pakai antrean ✅ |
| 50 | Toolkit gambar: crop, resize, compress, watermark, convert | Lokal `sharp` | User | Tanpa internet ✅ |
| 51 | Toolkit PDF: merge, split, compress, ekstrak teks | Lokal `pdf-lib` | User | Batasi ukuran file ✅ |
| 52 | Kartu ucapan/poster/sertifikat generator | Lokal `sharp` + template SVG | User & grup | Pakai nama/teks user ✅ |
| 53 | Invoice / kwitansi / kartu nama PDF | Lokal `pdf-lib` | User | Cocok pelaku usaha ✅ |
| 54 | Label harga & barcode produk | Lokal | User | Pelengkap katalog ✅ |
| 55 | Word counter, readability, typing test | Lokal | User | Ringan ✅ |
| 56 | Kamus sinonim/antonim | Scrape tesaurus/KBBI | User | Cache ✅ |
| 57 | Transliterasi aksara Jawa/Sunda | Lokal + data tanam | User | Peta karakter ✅ |
| 58 | Penerjemah bahasa daerah | Scrape / data tanam | User | Jawa/Sunda/Madura ✅ |
| 59 | Auto-translate pesan asing di grup | Endpoint translate tak resmi + toggle | Group | Matikan default ✅ |
| 60 | Statistik chat grup: top sender, jam aktif, kata populer | Lokal `analytics-store` | Group | Tanpa data pribadi keluar ✅ |
| 61 | Word cloud & laporan mingguan grup | Lokal | Group | Kirim ke admin ✅ |
| 62 | Absensi/daftar hadir event via kode | Lokal | Group | Simpan di store grup ✅ |
| 63 | Formulir pendaftaran via chat (wizard) | Lokal | Group | Multi-langkah, timeout ✅ |
| 64 | Auto-reply FAQ / keyword trigger | Lokal | Group | Admin set kata → balasan ✅ |
| 65 | Pengumuman terjadwal | Lokal scheduler | Group | Aman restart ✅ |
| 66 | Katalog produk & pemesanan via bot | Lokal | Group | Untuk grup jualan ✅ |
| 67 | Shared blacklist antar grup | Lokal / data tanam jaringan | Group | Hati-hati false positive ✅ |
| 68 | Zona waktu & waktu dunia | Lokal `Intl` | User | Tanpa jaringan ✅ |
| 69 | Quote & kata mutiara harian | Data tanam / `api.quotable.io` | User | Cache harian ✅ |
| 70 | Weton, kecocokan & primbon | Lokal + data tanam | User | Sumber primbon konsisten ✅ |

## Batch 2 — 154 fitur tambahan (71–224)

Semua sumber gratis, tanpa API key, dan tanpa AI key. Scrape ditandai eksplisit
dan wajib cache + fallback. "Data tanam" = dataset lokal yang dirawat manual.

### Keuangan & bisnis UMKM (71–86)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 71 | Pencatat keuangan pribadi (dompet) | Lokal | User | Pemasukan/pengeluaran + laporan ✅ |
| 72 | Split bill / patungan | Lokal | User | Hitung per orang + pembulatan ✅ |
| 73 | Kalkulator HPP & margin UMKM | Lokal | User | Harga jual, laba, diskon ✅ |
| 74 | Simulasi KPR + jadwal amortisasi | Lokal | User | Tabel cicilan per bulan ✅ |
| 75 | Pencatat utang/piutang | Lokal | User | Pengingat jatuh tempo ✅ |
| 76 | Pembukuan penjualan harian | Lokal | Group | Cocok grup jualan ✅ |
| 77 | Manajemen stok/inventaris | Lokal | Group | Stok masuk/keluar + alert ✅ |
| 78 | Manajemen pesanan & status order | Lokal | Group | Pelengkap katalog produk ✅ |
| 79 | Generator kupon/voucher diskon | Lokal | Group | Kode unik + masa berlaku ✅ |
| 80 | Kalkulator PPh/PPN/THR prorata | Lokal | User | Edukasi, bukan pajak resmi ✅ |
| 81 | Simulasi investasi bunga majemuk | Lokal | User | Setoran rutin + tenor ✅ |
| 82 | Pencatat target tabungan | Lokal | User | Progress per target ✅ |
| 83 | Suku bunga acuan BI & inflasi | Scrape BI/BPS | User | Cache bulanan ✅ |
| 84 | Cek status IMEI ponsel | Scrape Kemenperin | User | Rapuh, cache ✅ |
| 85 | Iuran rutin grup + reminder | Lokal | Group | Daftar anggota + status bayar ✅ |
| 86 | Estimasi tarif tol | Scrape | User | Cache + fallback data tanam ✅ |

### Dokumen & perkantoran (87–94)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 87 | Konversi CSV/Excel ke tabel/JSON | Lokal | User | Batasi ukuran file ✅ |
| 88 | Markdown ke HTML/PDF | Lokal | User | Pakai template bersih ✅ |
| 89 | Generator surat lamaran/undangan | Lokal template | User | Isi data via chat ✅ |
| 90 | Validasi NIK + kode wilayah | Lokal data tanam | User | Cek format & wilayah ✅ |
| 91 | Generator CV PDF | Lokal | User | Template ATS-friendly ✅ |
| 92 | Generator proposal/penawaran harga | Lokal template | User | Untuk UMKM ✅ |
| 93 | Template surat perjanjian/sewa | Data tanam | User | Wajib disclaimer bukan nasihat hukum ✅ |
| 94 | Pembuat tabel rundown acara | Lokal | User | Export teks/gambar ✅ |

### Edukasi & bahasa (95–107)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 95 | Cek ejaan & kata baku | Scrape KBBI/EYD | User | Cache ✅ |
| 96 | Bank soal latihan sekolah | Data tanam | User | SD/SMP/SMA + kunci ✅ |
| 97 | Kamus Inggris-Indonesia | API `dictionaryapi.dev` | User | No-key ✅ |
| 98 | Generator pantun/puisi | Lokal | User | Template + pilihan tema ✅ |
| 99 | Dongeng anak | Data tanam | User | Kirim bertahap ✅ |
| 100 | Ringkasan materi pelajaran | Data tanam | User | Rangkuman per topik ✅ |
| 101 | Transliterasi Latin ke Hijaiyah | Lokal | User | Peta karakter ✅ |
| 102 | Terjemah aksara Bali/Lontara | Data tanam | User | Peta karakter ✅ |
| 103 | Kamus peribahasa & ungkapan | Data tanam | User | Cari + arti ✅ |
| 104 | Generator nama bayi + arti | Data tanam | User | Filter gender/awalan ✅ |
| 105 | Eksperimen sains anak | Data tanam | User | Bahan rumah + langkah aman ✅ |
| 106 | Timer Pomodoro & stopwatch | Lokal | User | Start/stop via chat ✅ |
| 107 | Pembuat daftar pustaka/sitasi | API Crossref | User | DOI lookup no-key ✅ |

### Kesehatan & gaya hidup (108–120)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 108 | Kalkulator kalori/TDEE & target berat | Lokal | User | Rumus Mifflin-St Jeor ✅ |
| 109 | Kebutuhan air & tidur harian | Lokal | User | Edukasi ringan ✅ |
| 110 | Pengingat minum air & obat | Lokal | User | Jadwal berulang ✅ |
| 111 | Kategori tekanan darah (edukasi) | Lokal | User | Disclaimer medis ✅ |
| 112 | Kalkulator masa subur/kehamilan | Lokal | User | Edukasi ✅ |
| 113 | Jadwal imunisasi anak | Data tanam | User | Ikuti jadwal Kemenkes ✅ |
| 114 | Tabel gizi pangan lokal | Data tanam | User | Lookup nama makanan ✅ |
| 115 | Panduan pertolongan pertama | Data tanam | User | Disclaimer + kontak darurat ✅ |
| 116 | Mood tracker | Lokal | User | Catat harian + grafik ✅ |
| 117 | Latihan pernapasan/relaksasi | Lokal | User | Timer terpandu ✅ |
| 118 | Program olahraga harian | Data tanam | User | Level pemula–lanjut ✅ |
| 119 | Fasilitas kesehatan terdekat | API Overpass/OSM | User | Butuh koordinat ✅ |
| 120 | Pengingat kontrol kesehatan | Lokal | User | Berulang ✅ |

### Islam & budaya (121–130)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 121 | Jadwal imsakiyah & Ramadan | API no-key | User | Cache harian ✅ |
| 122 | Niat & tata cara ibadah | Data tanam | User | Ringkas + dalil ✅ |
| 123 | Doa harian + audio | Data tanam / scrape | User | Pesan suara ✅ |
| 124 | Asmaul Husna + arti | Data tanam | User | Lookup nomor/nama ✅ |
| 125 | Hadits pilihan | Scrape | User | Cache, sebutkan sumber ✅ |
| 126 | Kisah nabi & sahabat | Data tanam | User | Ringkasan ✅ |
| 127 | Kalkulator fidyah & qadha puasa | Lokal | User | Sesuai harga bahan pokok lokal ✅ |
| 128 | Kalender puasa sunnah | Lokal | User | Hitung otomatis dari Hijriah ✅ |
| 129 | Dzikir/tasbih counter | Lokal | User | Hitungan tersimpan ✅ |
| 130 | Doa setelah sholat & zikir harian | Data tanam | User | Pilihan tema ✅ |

### Berita & informasi publik (131–142)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 131 | Berita daerah via RSS | Scrape RSS | User & grup | Cache 10 menit ✅ |
| 132 | Info banjir PetaBencana | Scrape / API no-key | User & grup | Sumber warga + resmi ✅ |
| 133 | Titik panas karhutla | API BMKG | User & grup | Cek berkala ✅ |
| 134 | Jadwal pemadaman PLN | Scrape | User & grup | Rapuh, cache ✅ |
| 135 | Box office film | Scrape | User | Cache harian ✅ |
| 136 | Jadwal konser/event | Scrape | User & grup | Filter kota ✅ |
| 137 | Pengumuman pemerintah | RSS | User | Sumber resmi ✅ |
| 138 | Berita olahraga | RSS | User | Cache ✅ |
| 139 | Berita hiburan | RSS | User | Cache ✅ |
| 140 | Jadwal IPO/dividen IDX | Scrape | User | Bukan saran investasi ✅ |
| 141 | Fear & Greed kripto | API `alternative.me` | User | No-key ✅ |
| 142 | Indeks global (IHSG, S&P, Nikkei) | API/scrape no-key | User | Cache 5 menit ✅ |

### Media, kreatif & hiburan (143–155)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 143 | Palet warna dari gambar | Lokal | User | Ekstrak warna dominan ✅ |
| 144 | Filter & efek foto | Lokal `sharp` | User | Preset ringan ✅ |
| 145 | Kolase foto | Lokal `sharp` | User | Grid 2–9 foto ✅ |
| 146 | Thumbnail YouTube | Lokal `sharp` | User | Template teks ✅ |
| 147 | Compress video / video ke GIF | Lokal `ffmpeg` | User | Batasi durasi/ukuran ✅ |
| 148 | Ekstrak audio dari video | Lokal `ffmpeg` | User | MP3/OGG ✅ |
| 149 | GIF ke WebP sticker | Lokal | User | Pakai batas ukuran WA ✅ |
| 150 | Radio online | API `radio-browser.info` | User | Daftar stasiun per genre ✅ |
| 151 | Rekomendasi lagu per genre | API `radio-browser.info` | User | Acak + cache ✅ |
| 152 | Info album/artis MusicBrainz | API MusicBrainz | User | No-key, rate limit ✅ |
| 153 | Wallpaper kutipan teks | Lokal `sharp` | User | Ukuran khusus status/feed ✅ |
| 154 | Gambar ke ASCII art | Lokal | User | Mode teks ✅ |
| 155 | QR art berlogo & warna | Lokal `qrcode` | User | Scan-friendly ✅ |

### Game & hiburan interaktif (156–168)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 156 | Wordle bahasa Indonesia | Lokal | User & grup | Bank kata lokal ✅ |
| 157 | Hangman/scrabble | Lokal | User & grup | Multi-pemain via chat ✅ |
| 158 | Tic-tac-toe lawan bot | Lokal | User | Minimax sederhana ✅ |
| 159 | Tebak harga | Data tanam | User & grup | Poin dari tebakan terdekat ✅ |
| 160 | Kuis bendera negara | Data tanam | User & grup | Pilihan ganda ✅ |
| 161 | Kuis ibu kota dunia | Data tanam | User & grup | Pilihan ganda ✅ |
| 162 | Tebak lagu daerah | Data tanam | User & grup | Teks/audio ✅ |
| 163 | Kuis matematika kilat | Lokal | User & grup | Timer per soal ✅ |
| 164 | Kuis sejarah Indonesia | Data tanam | User & grup | Bank soal ✅ |
| 165 | Kuis sains | Data tanam | User & grup | Bank soal ✅ |
| 166 | Turnamen mini / bracket grup | Lokal | Group | Jadwal + skor otomatis ✅ |
| 167 | Tebak gambar terpixelasi | Lokal `sharp` | User & grup | Bertahap per hint ✅ |
| 168 | Ular tangga via chat | Lokal | Group | Papan teks + dadu ✅ |

### Manajemen grup & komunitas (169–182)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 169 | Welcome card bergambar | Lokal `sharp` | Group | Nama + avatar member ✅ |
| 170 | Rules card gambar grup | Lokal `sharp` | Group | Template rapi ✅ |
| 171 | Papan FAQ tersemat | Lokal | Group | Admin kelola daftar ✅ |
| 172 | Poin & ranking member mingguan | Lokal | Group | Reset mingguan ✅ |
| 173 | Jadwal piket kegiatan | Lokal | Group | Pengingat harian ✅ |
| 174 | Tiket helpdesk grup | Lokal | Group | Status buka/selesai ✅ |
| 175 | Kartu anggota digital | Lokal `sharp` | Group | Nomor anggota unik ✅ |
| 176 | Kode undangan + tracking referral grup | Lokal | Group | Hitung join via kode ✅ |
| 177 | Auto-welcome DM panduan member baru | Lokal | Group | Kirim saat join ✅ |
| 178 | Deteksi member pasif | Lokal analytics | Group | Berdasarkan aktivitas tersimpan ✅ |
| 179 | Export anggota & data grup CSV | Lokal | Group | Admin only ✅ |
| 180 | Backup/restore config grup via chat | Lokal | Group | File JSON terenkripsi/aman ✅ |
| 181 | Template aturan grup siap pakai | Data tanam | Group | Pilih + edit ✅ |
| 182 | Generator nama & deskripsi grup | Data tanam | Group | Saran nama + deskripsi ✅ |

### Developer & teknis (183–197)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 183 | Konverter JSON/YAML | Lokal | User | Validasi + pretty print ✅ |
| 184 | URL encode/decode | Lokal | User | Sekali command ✅ |
| 185 | JWT decoder (tanpa verifikasi) | Lokal | User | Jangan pernah log token ✅ |
| 186 | Cron explainer & preview | Lokal | User | Jelaskan jadwal + 5 waktu berikutnya ✅ |
| 187 | Lookup HTTP status & header | Lokal | User | Kamus status code ✅ |
| 188 | Konverter Unix timestamp | Lokal | User | Detik/milidetik + zona WIB ✅ |
| 189 | UUID generator | Lokal | User | v4 + batch ✅ |
| 190 | Password strength meter | Lokal | User | Estimasi entropi, tanpa kirim data ✅ |
| 191 | Konverter warna HEX/RGB/HSL | Lokal | User | Termasuk palet turunan ✅ |
| 192 | Unicode & HTML entity converter | Lokal | User | Escape/unescape ✅ |
| 193 | Minify CSS/JS/HTML | Lokal | User | Hemat ukuran ✅ |
| 194 | Helper conventional commit | Lokal | User | Susun pesan commit sesuai aturan ✅ |
| 195 | Kalkulator CIDR/subnet IP | Lokal | User | Network, broadcast, host ✅ |
| 196 | Konverter charset/encoding | Lokal | User | UTF-8, Latin-1, dll. ✅ |
| 197 | Generator README dari package.json | Lokal | User | Template proyek ✅ |

### Otomotif, travel & lingkungan (198–210)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 198 | Harga motor/mobil bekas | Scrape OLX | User | Rapuh, cache + filter ✅ |
| 199 | Pengingat pajak kendaraan & SIM | Lokal | User | Input tanggal manual ✅ |
| 200 | Jadwal KRL/TransJakarta | Scrape | User & grup | Cache, sumber resmi ✅ |
| 201 | Kalkulator biaya perjalanan | Lokal | User | BBM + tol + durasi ✅ |
| 202 | SPBU terdekat & harga | Overpass + data tanam | User | Koordinat user ✅ |
| 203 | Rest area jalan tol | Overpass | User | OSM no-key ✅ |
| 204 | Wisata & kuliner terdekat | Overpass | User & grup | Filter jarak ✅ |
| 205 | Penginapan terdekat | Overpass | User | OSM ✅ |
| 206 | ATM/bank terdekat | Overpass | User | OSM ✅ |
| 207 | Masjid terdekat | Overpass | User | OSM ✅ |
| 208 | Kalkulator jejak karbon | Lokal | User | Edukasi ✅ |
| 209 | Tagihan listrik & air | Lokal | User | Estimasi dari pemakaian ✅ |
| 210 | Konversi konsumsi BBM | Lokal | User | L/100km ↔ km/L ✅ |

### Rumah tangga, dapur & hobi (211–224)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 211 | Stok dapur & kedaluwarsa | Lokal | User & grup | Pengingat sebelum basi ✅ |
| 212 | Daftar belanja bersama | Lokal | Group | Semua member bisa tambah ✅ |
| 213 | Meal planner mingguan | Lokal | User | Hubungkan ke resep ✅ |
| 214 | Konversi ukuran masak | Lokal | User | Cup/gram/sendok ✅ |
| 215 | Porsi & harga katering | Lokal | User | Hitung bahan + harga jual ✅ |
| 216 | Tips menyimpan makanan | Data tanam | User | Per jenis bahan ✅ |
| 217 | Panduan berkebun & jadwal tanam | Data tanam | User | Musim + iklim Indonesia ✅ |
| 218 | Panduan hama tanaman | Data tanam | User | Gejala → kemungkinan hama ✅ |
| 219 | Kebutuhan pakan ternak | Lokal | User | Hewan + bobot + umur ✅ |
| 220 | Parameter kolam/aquarium | Lokal | User | Edukasi kualitas air ✅ |
| 221 | Perawatan hewan peliharaan | Data tanam | User | Jadwal + tips ✅ |
| 222 | Pencatat vaksin & grooming hewan | Lokal | User | Pengingat berkala ✅ |
| 223 | Tips perawatan rumah | Data tanam | User | Panduan ringan ✅ |
| 224 | Estimasi biaya renovasi | Lokal | User | Input luas + spesifikasi ✅ |

## Batch 3 — 76 fitur tambahan (225–300)

Semua gratis, tanpa API key, tanpa AI key. Mayoritas lokal murni sehingga
paling stabil untuk dijual.

### Keuangan lanjutan (225–234)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 225 | Rencana anggaran bulanan (budgeting) | Lokal | User | Alokasi per kategori + sisa ✅ |
| 226 | Kalkulator dana darurat | Lokal | User | Target 3–12 bulan pengeluaran ✅ |
| 227 | Kalkulator kebutuhan asuransi jiwa | Lokal | User | Estimasi uang pertanggungan ✅ |
| 228 | Kalkulator denda pajak kendaraan terlambat | Lokal | User | Sesuai aturan umum ✅ |
| 229 | Kalkulator bunga & biaya kartu kredit | Lokal | User | Simulasi pelunasan minimum ✅ |
| 230 | Pencatat portofolio aset | Lokal | User | Emas/saham/kas, valuasi manual ✅ |
| 231 | Kalkulator biaya pernikahan & mahar | Lokal | User | Rincian anggaran ✅ |
| 232 | Simulasi rencana pensiun | Lokal | User | Inflasi + return assumptions ✅ |
| 233 | Kalkulator profit reseller/dropship | Lokal | User | Margin + biaya operasional ✅ |
| 234 | Pencatat langganan bulanan | Lokal | User | Ingatkan yang mau habis ✅ |

### Pemasaran & bisnis (235–244)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 235 | Generator caption promosi produk | Lokal template | User | Beberapa gaya kalimat ✅ |
| 236 | Generator nama usaha + tagline | Data tanam | User | Kombinasi kata + arti ✅ |
| 237 | Pembuat katalog PDF produk | Lokal `pdf-lib` | Group | Foto + harga + kontak ✅ |
| 238 | Generator poster promo diskon | Lokal `sharp` | Group | Template cepat ✅ |
| 239 | Template balasan pelanggan (CS) | Data tanam | Group | Keluhan, tanya harga, garansi ✅ |
| 240 | Kalender konten media sosial | Lokal | Group | Ide + jadwal posting ✅ |
| 241 | Template SOP usaha kecil | Data tanam | Group | Checklist operasional ✅ |
| 242 | Generator link wa.me + QR | Lokal | User | Langsung ke chat toko ✅ |
| 243 | Kalkulator target omzet & BEP | Lokal | User | Titik impas + target bulanan ✅ |
| 244 | Template email penawaran bisnis | Lokal | User | Profesional, bisa diedit ✅ |

### Pendidikan & karier (245–252)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 245 | Kamus istilah komputer/IT | Data tanam | User | Cari istilah + penjelasan ✅ |
| 246 | Latihan soal CPNS/TPS | Data tanam | User | Bank soal + pembahasan ✅ |
| 247 | Latihan TOEFL/IELTS mini | Data tanam | User | Reading/vocab ✅ |
| 248 | Pembuat outline esai/tulisan | Lokal | User | Kerangka per topik ✅ |
| 249 | Jadwal belajar & target ujian | Lokal | User | Pengingat + progres ✅ |
| 250 | Info jurusan kuliah & prospek | Data tanam | User | Ringkasan bidang ✅ |
| 251 | Tips wawancara kerja | Data tanam | User | Bank pertanyaan + tips ✅ |
| 252 | Generator surat rekomendasi/motivasi | Lokal template | User | Isi data via chat ✅ |

### Kesehatan & kebugaran (253–260)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 253 | Kalkulator 1RM & progres beban | Lokal | User | Untuk latihan kekuatan ✅ |
| 254 | Tantangan push-up/sit-up & counter | Lokal | User & grup | Hitungan tersimpan ✅ |
| 255 | Rencana makan mingguan sesuai kalori | Lokal | User | Dari kebutuhan harian ✅ |
| 256 | Info efek samping obat | Data tanam | User | Disclaimer medis ✅ |
| 257 | Cek IMT anak & status gizi | Lokal | User | Berdasarkan umur/jenis kelamin ✅ |
| 258 | Panduan tidur & sleep hygiene | Data tanam | User | Edukasi ✅ |
| 259 | Info alergi & pantangan makan | Data tanam | User | Pencarian bahan ✅ |
| 260 | Kalkulator zona detak jantung olahraga | Lokal | User | Zona latihan per usia ✅ |

### Rumah & kendaraan (261–268)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 261 | Panduan servis kendaraan berkala | Data tanam | User | Jadwal per km/bulan ✅ |
| 262 | Estimasi biaya servis motor/mobil | Lokal | User | Pilih jenis servis ✅ |
| 263 | Simulasi biaya jual/beli rumah (BPHTB, notaris) | Lokal | User | Kasar, edukasi ✅ |
| 264 | Checklist pindahan rumah | Data tanam | User | Bisa dicentang via chat ✅ |
| 265 | Tips keamanan rumah & kontak darurat | Data tanam | User | Daftar periksa ✅ |
| 266 | Checklist inspeksi kendaraan bekas | Data tanam | User | Sebelum beli ✅ |
| 267 | Kalkulator kebutuhan cat/keramik/bahan bangunan | Lokal | User | Hitung dari luas ruangan ✅ |
| 268 | Info harga bahan bangunan | Scrape | User | Rapuh, cache + fallback ✅ |

### Travel & kuliner (269–276)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 269 | Perencana itinerary trip | Lokal | User & grup | Susun hari demi hari ✅ |
| 270 | Checklist perlengkapan traveling | Data tanam | User | Bisa dicentang ✅ |
| 271 | Estimasi budget liburan per orang | Lokal | User | Transport + penginapan + makan ✅ |
| 272 | Info transportasi umum lokal | Data tanam | User | Angkot/bus per kota ✅ |
| 273 | Info jadwal kapal/ferry | Scrape | User | Cache, sumber resmi ✅ |
| 274 | Pencari kuliner khas daerah | Data tanam | User | Per provinsi/kota ✅ |
| 275 | Info bea cukai barang bawaan | Data tanam | User | Batas & aturan umum ✅ |
| 276 | Checklist & estimasi biaya umrah/haji | Data tanam | User | Bukan pengganti agen resmi ✅ |

### Kreatif & media (277–284)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 277 | Generator desain feed Instagram | Lokal `sharp` | User | Template + teks ✅ |
| 278 | Pembuat banner/header grup | Lokal `sharp` | Group | Ukuran siap pakai ✅ |
| 279 | Pembuat pola batik/frame sederhana | Lokal | User | Generatif lokal ✅ |
| 280 | Transposer chord (ubah kunci lagu) | Lokal | User | Input kunci asal → tujuan ✅ |
| 281 | Editor video trim/merge | Lokal `ffmpeg` | User | Batasi ukuran ✅ |
| 282 | Konverter subtitle SRT ↔ teks | Lokal | User | Rapikan timestamp ✅ |
| 283 | Pembuat logo/avatar inisial | Lokal `sharp` | User | Warna + inisial ✅ |
| 284 | Sertifikat lomba batch dari CSV | Lokal `sharp`/`pdf-lib` | Group | Banyak nama sekaligus ✅ |

### Game & komunitas (285–292)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 285 | Tebak kata bahasa daerah | Data tanam | User & grup | Jawa/Sunda/Madura ✅ |
| 286 | Tebak hewan dari ciri-ciri | Data tanam | User & grup | Clue bertahap ✅ |
| 287 | Scattergories/kategori kata | Lokal | Group | Multi-pemain ✅ |
| 288 | Liga musiman & leaderboard grup | Lokal | Group | Reset per musim ✅ |
| 289 | Tantangan harian & streak grup | Lokal | Group | Misi ringan ✅ |
| 290 | Papan skor game grup | Lokal | Group | Rekap semua game ✅ |
| 291 | Teka-teki catur mate in 1 | Data tanam | User | Papan teks ✅ |
| 292 | Sistem duel kuis 1v1 | Lokal | User & grup | Challenge via mention ✅ |

### Developer & data (293–300)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 293 | Validator JSON Schema sederhana | Lokal | User | Pesan error jelas ✅ |
| 294 | Library regex siap pakai | Lokal | User | Email, HP, URL, tanggal ✅ |
| 295 | Formatter SQL | Lokal | User | Rapikan query ✅ |
| 296 | Parser & formatter User-Agent | Lokal | User | OS/browser/device ✅ |
| 297 | Cek kontras warna WCAG | Lokal | User | Rasio + saran perbaikan ✅ |
| 298 | Generator dummy data | Lokal data tanam | User | Nama/alamat/nomor palsu ✅ |
| 299 | Grafik statistik ASCII dari data | Lokal | User | Bar chart sederhana ✅ |
| 300 | Generator mock response API dari skema | Lokal | User | Untuk testing ✅ |

## Batch 4 — 200 fitur tambahan (301–500)

Semua gratis, tanpa API key, tanpa AI key. Mayoritas lokal murni / data tanam.

### Keuangan & investasi lanjutan (301–315)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 301 | Pencatat dividen & passive income | Lokal | User | Riwayat + total bulanan ✅ |
| 302 | Kalkulator yield obligasi/SBN sederhana | Lokal | User | Edukasi ✅ |
| 303 | Simulasi DCA (dollar cost averaging) | Lokal | User | Harga rata-rata + hasil ✅ |
| 304 | Kalkulator risk/reward trading | Lokal | User | Rasio + jarak stop loss ✅ |
| 305 | Jurnal trading (win/loss, psikologi) | Lokal | User | Statistik winrate ✅ |
| 306 | Kalkulator position sizing saham/kripto | Lokal | User | Berdasarkan risiko per trade ✅ |
| 307 | Kalkulator nilai tabungan emas | Lokal | User | Berat × harga acuan ✅ |
| 308 | Simulasi pelunasan utang snowball/avalanche | Lokal | User | Urutan prioritas bayar ✅ |
| 309 | Kalkulator inflasi nilai uang | Lokal | User | Nilai masa depan ✅ |
| 310 | Pencatat net worth / kekayaan bersih | Lokal | User | Aset − utang ✅ |
| 311 | Kalkulator pajak jual beli saham | Lokal | User | Final 0,1% + biaya ✅ |
| 312 | Pencatat polis & klaim asuransi | Lokal | User | Pengingat premi ✅ |
| 313 | Simulasi kredit usaha (KUR) | Lokal | User | Angsuran + total bunga ✅ |
| 314 | Cek bunga efektif pinjaman online | Lokal | User | Bandingkan biaya total ✅ |
| 315 | Pengingat jatuh tempo kartu kredit | Lokal | User | Berulang bulanan ✅ |

### Bisnis, jualan & UMKM (316–330)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 316 | Generator deskripsi produk marketplace | Lokal template | User | Beberapa gaya ✅ |
| 317 | Kalkulator ongkir volumetrik | Lokal | User | Berat aktual vs volume ✅ |
| 318 | Template balasan komplain & retur | Data tanam | Group | Nada sopan ✅ |
| 319 | CRM mini: pelanggan & riwayat order | Lokal | Group | Catatan per pelanggan ✅ |
| 320 | Program loyalitas poin pelanggan | Lokal | Group | Poin + redeem ✅ |
| 321 | Kalkulator komisi reseller/affiliate | Lokal | User | Persen + skema bertingkat ✅ |
| 322 | Template kontrak kerja freelance | Data tanam | User | Disclaimer bukan nasihat hukum ✅ |
| 323 | Pembuat surat jalan & nota pengiriman | Lokal `pdf-lib` | Group | Cetak/PDF ✅ |
| 324 | Checklist pameran/bazar | Data tanam | User | Persiapan lengkap ✅ |
| 325 | Kalender promo Ramadan/Lebaran | Data tanam | Group | Timeline campaign ✅ |
| 326 | Kalkulator harga bundling/paket | Lokal | User | Margin per paket ✅ |
| 327 | Pencatat retur & barang rusak | Lokal | Group | Laporan kerugian ✅ |
| 328 | Outline pitch deck UMKM | Data tanam | User | Susunan slide ✅ |
| 329 | Analisis SWOT lewat wizard chat | Lokal | User | Pertanyaan terpandu ✅ |
| 330 | Buku kas operasional usaha | Lokal | Group | Masuk/keluar harian ✅ |

### Kantor, dokumen & administrasi (331–345)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 331 | Template surat kuasa | Lokal template | User | Isi data via chat ✅ |
| 332 | Template surat izin/sakit sekolah | Lokal template | User | Siap cetak ✅ |
| 333 | Generator formulir pendaftaran acara PDF | Lokal `pdf-lib` | Group | Kolom isian rapi ✅ |
| 334 | Notulen rapat & agenda | Lokal | Group | Template + arsip ✅ |
| 335 | Manajemen tugas tim via chat | Lokal | Group | Assign + status ✅ |
| 336 | Pengingat deadline & prioritas | Lokal | User | Urut prioritas ✅ |
| 337 | Template laporan kegiatan (LPJ) | Lokal template | Group | Struktur baku ✅ |
| 338 | Generator nomor surat otomatis | Lokal | Group | Format instansi ✅ |
| 339 | Arsip dokumen digital berkategori | Lokal | User | Indeks + pencarian ✅ |
| 340 | Template surat pengunduran diri | Lokal template | User | Sopan dan singkat ✅ |
| 341 | Daftar hadir & berita acara | Lokal `pdf-lib` | Group | Dokumen acara ✅ |
| 342 | Kode klasifikasi & nomor arsip | Lokal | Group | Konsisten per kategori ✅ |
| 343 | Pengingat pembayaran invoice pelanggan | Lokal | Group | Terhubung data order ✅ |
| 344 | Template memo internal kantor | Lokal template | User | Ringkas ✅ |
| 345 | Checklist administrasi perjalanan dinas | Data tanam | User | Sebelum berangkat ✅ |

### Edukasi & bahasa (346–365)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 346 | Kuis tata bahasa Indonesia | Data tanam | User & grup | Pilihan ganda ✅ |
| 347 | Latihan menulis aksara Jawa | Lokal | User | Transliterasi + kuis ✅ |
| 348 | Kamus Jawa–Indonesia | Data tanam | User | Cari kata ✅ |
| 349 | Kamus Sunda–Indonesia | Data tanam | User | Cari kata ✅ |
| 350 | Kamus bahasa daerah lain | Data tanam | User | Minang/Banjar/Bugis ✅ |
| 351 | Kuis peribahasa & artinya | Data tanam | User & grup | Bank peribahasa ✅ |
| 352 | Latihan soal olimpiade matematika SD/SMP | Data tanam | User | Ada pembahasan ✅ |
| 353 | Bank soal ujian sekolah kelas 6/9/12 | Data tanam | User | Per mapel ✅ |
| 354 | Rumus matematika cepat + contoh | Data tanam | User | Cari rumus ✅ |
| 355 | Rumus fisika + kalkulator | Data tanam | User | Hitung variabel ✅ |
| 356 | Tabel periodik unsur interaktif | Data tanam | User | Cari unsur ✅ |
| 357 | Info planet & tata surya | Data tanam | User | Ringkasan fakta ✅ |
| 358 | Timeline sejarah Indonesia | Data tanam | User | Peristiwa penting ✅ |
| 359 | Timeline sejarah dunia | Data tanam | User | Peristiwa penting ✅ |
| 360 | Kuis ibu kota provinsi Indonesia | Data tanam | User & grup | Pilihan ganda ✅ |
| 361 | Kamus bahasa gaul/slang Indonesia | Data tanam | User | Arti + contoh ✅ |
| 362 | Penerjemah kalimat formal ↔ santai | Lokal | User | Aturan + kamus kecil ✅ |
| 363 | Generator fabel/cerita anak | Lokal | User | Pilih tokoh + pesan moral ✅ |
| 364 | Pembuat teka-teki silang mini | Lokal | User | Dari daftar kata ✅ |
| 365 | Pembuat jadwal pelajaran sekolah | Lokal | User | Export teks/tabel ✅ |

### Kesehatan, gizi & kebugaran (366–380)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 366 | Pencatat log makanan harian | Lokal | User | Kalori + porsi ✅ |
| 367 | Kalkulator lemak tubuh (lingkar pinggang) | Lokal | User | Estimasi ✅ |
| 368 | Skor risiko diabetes (edukasi) | Lokal | User | Disclaimer medis ✅ |
| 369 | Panduan senam & peregangan | Data tanam | User | Rutinitas ringan ✅ |
| 370 | Pengingat jadwal olahraga mingguan | Lokal | User | Berulang ✅ |
| 371 | Sleep log / pencatat tidur | Lokal | User | Durasi + kualitas ✅ |
| 372 | Panduan MPASI & jadwal makan bayi | Data tanam | User | Sesuai usia ✅ |
| 373 | Panduan tumbuh kembang balita | Data tanam | User | Tabel acuan ✅ |
| 374 | Panduan menyusui & laktasi | Data tanam | User | Edukasi ✅ |
| 375 | Info nutrisi camilan/minuman kemasan | Data tanam | User | Tabel umum ✅ |
| 376 | Panduan diet ramah lambung | Data tanam | User | Edukasi ✅ |
| 377 | Info kesehatan mental + hotline | Data tanam | User | Nomor layanan resmi ✅ |
| 378 | Panduan berhenti merokok | Data tanam | User | Langkah bertahap ✅ |
| 379 | Log tekanan darah harian | Lokal | User | Grafik tren ✅ |
| 380 | Panduan sanitasi & cuci tangan | Data tanam | User | Edukasi ✅ |

### Islam, ibadah & budaya (381–395)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 381 | Kamus istilah fiqih | Data tanam | User | Cari istilah ✅ |
| 382 | Panduan tata cara haji & umrah | Data tanam | User | Ringkasan tahapan ✅ |
| 383 | Manasik haji ringkas | Data tanam | User | Urutan + doa ✅ |
| 384 | Doa & dzikir pagi-sore | Data tanam | User | Teks + arti ✅ |
| 385 | Tafsir Juz Amma ringkas | Data tanam | User | Per surat ✅ |
| 386 | Pelajaran tajwid dasar | Data tanam | User | Hukum + contoh ✅ |
| 387 | Kuis tajwid & fiqih | Data tanam | User & grup | Bank soal ✅ |
| 388 | Tracker puasa sunnah & qadha | Lokal | User | Centang + rekap ✅ |
| 389 | Panduan pembagian daging kurban | Data tanam | User | Edukasi ✅ |
| 390 | Tata cara sholat sunnah | Data tanam | User | Ringkasan ✅ |
| 391 | Mahfudzot & kata mutiara Arab | Data tanam | User | Teks + arti ✅ |
| 392 | Belajar huruf hijaiyah & makhraj | Data tanam | User | Dasar ✅ |
| 393 | Budaya & adat Nusantara | Data tanam | User | Per daerah ✅ |
| 394 | Pakaian & rumah adat Indonesia | Data tanam | User | Per provinsi ✅ |
| 395 | Permainan tradisional Indonesia | Data tanam | User | Aturan + asal daerah ✅ |

### Komunitas, event & grup (396–415)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 396 | RSVP event dengan tombol hadir | Lokal | Group | Rekap hadir/tidak ✅ |
| 397 | Polling jadwal ala Doodle | Lokal | Group | Pilih slot tanggal ✅ |
| 398 | Pengingat acara berulang | Lokal | Group | Mingguan/bulanan ✅ |
| 399 | Daftar tamu undangan & konfirmasi | Lokal | Group | Status hadir ✅ |
| 400 | Generator undangan acara teks | Lokal | Group | Template rapi ✅ |
| 401 | Pembagi kelompok acak | Lokal | Group | Adil + jumlah tim ✅ |
| 402 | Undian pemenang adil | Lokal | Group | Tanpa bias ✅ |
| 403 | Buku kas komunitas | Lokal | Group | Iuran + pengeluaran ✅ |
| 404 | Pencatatan pinjam barang komunitas | Lokal | Group | Siapa pinjam apa ✅ |
| 405 | Countdown event | Lokal | Group | Hitung mundur ✅ |
| 406 | Laporan pertumbuhan member bulanan | Lokal analytics | Group | Join/leave ✅ |
| 407 | Bingkai foto acara (twibbon) | Lokal `sharp` | Group | Frame + nama ✅ |
| 408 | Tracker target donasi komunitas | Lokal | Group | Progress bar ✅ |
| 409 | Checklist panitia acara | Data tanam | Group | Pembagian tugas ✅ |
| 410 | Panduan MC acara | Data tanam | Group | Susunan kata ✅ |
| 411 | Template proposal sponsorship | Data tanam | Group | Struktur + penawaran ✅ |
| 412 | Kalkulator biaya acara per peserta | Lokal | Group | Total ÷ peserta ✅ |
| 413 | Template surat izin keramaian | Data tanam | Group | Format umum ✅ |
| 414 | QR check-in kehadiran acara | Lokal | Group | Scan/ketik kode ✅ |
| 415 | Papan informasi event tersemat | Lokal | Group | Agenda + lokasi ✅ |

### Media, desain & kreatif (416–435)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 416 | Pembuat foto paspor (2x3/3x4/4x6) | Lokal `sharp` | User | Background polos ✅ |
| 417 | Penghapus background warna solid | Lokal `sharp` | User | Untuk produk/foto ✅ |
| 418 | Slideshow foto jadi video | Lokal `ffmpeg` | User | Musik opsional ✅ |
| 419 | Crop vertikal 9:16 Reels/TikTok | Lokal `ffmpeg` | User | Ukuran siap unggah ✅ |
| 420 | Watermark foto/video batch | Lokal `sharp`/`ffmpeg` | User | Posisi + opacity ✅ |
| 421 | Ekstrak frame dari video | Lokal `ffmpeg` | User | Pilih detik ✅ |
| 422 | Potong/lipat audio jadi voice note | Lokal `ffmpeg` | User | Batasi durasi ✅ |
| 423 | Ubah tempo/nada audio sederhana | Lokal `ffmpeg` | User | Kecepatan 0.5–2× ✅ |
| 424 | Metronom & tap tempo | Lokal | User | Untuk musisi ✅ |
| 425 | Kamus chord gitar & piano dasar | Data tanam | User | Diagram teks ✅ |
| 426 | Generator hashtag & bio medsos | Lokal template | User | Per niche ✅ |
| 427 | Perencana thread/carousel konten | Lokal | User | Outline konten ✅ |
| 428 | Foto Polaroid/grid estetik | Lokal `sharp` | User | Template siap ✅ |
| 429 | Template komik panel | Lokal `sharp` | User | 2–4 panel ✅ |
| 430 | Cover e-book/modul | Lokal `sharp` | User | Judul + penulis ✅ |
| 431 | Gambar ke outline/siluet | Lokal `sharp` | User | Efek tepi ✅ |
| 432 | Kalender foto bulanan | Lokal `sharp` | User | Grid bulan ✅ |
| 433 | Kartu ucapan animasi GIF | Lokal `ffmpeg` | User | Dari frame teks ✅ |
| 434 | Katalog stiker milik sendiri | Lokal | User | Indeks + tag ✅ |
| 435 | Generator ucapan hari besar | Data tanam | User | Ucapan siap kirim ✅ |

### Developer, teknis & data (436–455)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 436 | Checksum file SHA-256 | Lokal | User | Verifikasi unduhan ✅ |
| 437 | Generator `.gitignore` | Lokal template | User | Per bahasa/framework ✅ |
| 438 | Generator Dockerfile dari package.json | Lokal template | User | Node/generic ✅ |
| 439 | Konverter curl ke fetch/Node | Lokal | User | Parse dasar ✅ |
| 440 | Generator robots.txt & sitemap.xml | Lokal | User | Untuk situs ✅ |
| 441 | Validator HTML/CSS dasar | Lokal | User | Kesalahan umum ✅ |
| 442 | Konverter JSON ke TypeScript interface | Lokal | User | Inferensi tipe ✅ |
| 443 | Konverter JSON ↔ query string | Lokal | User | Dua arah ✅ |
| 444 | Generator slug URL | Lokal | User | Bersih + unik ✅ |
| 445 | Parser & inspektur URL | Lokal | User | Protokol, host, query ✅ |
| 446 | Generator meta tag SEO/Open Graph | Lokal | User | Snippet HTML ✅ |
| 447 | Cek ukuran & optimasi gambar web | Lokal `sharp` | User | Laporan ukuran ✅ |
| 448 | Konverter SVG ke PNG | Lokal `sharp` | User | Pilih ukuran ✅ |
| 449 | Generator kode diagram Mermaid/PlantUML | Lokal | User | Dari teks/alur ✅ |
| 450 | Validasi & format nomor telepon E.164 | Lokal | User | Format +62 ✅ |
| 451 | Generator lorem ipsum Indonesia | Lokal | User | Panjang bebas ✅ |
| 452 | Konversi angka ke terbilang Rupiah | Lokal | User | Untuk kwitansi ✅ |
| 453 | Konversi angka Romawi | Lokal | User | Dua arah ✅ |
| 454 | Encode/decode Base32/Base58/ROT13 | Lokal | User | Toolkit encoding ✅ |
| 455 | Generator template file `.env` | Lokal | User | Dari daftar key ✅ |

### Rumah, dapur & hobi (456–470)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 456 | Panduan perkakas & peralatan rumah | Data tanam | User | Fungsi + perawatan ✅ |
| 457 | Panduan menjahit & ukuran baju | Data tanam | User | Pola dasar + ukuran ✅ |
| 458 | Panduan DIY kerajinan tangan | Data tanam | User | Bahan + langkah ✅ |
| 459 | Panduan kelistrikan rumah aman | Data tanam | User | Edukasi keselamatan ✅ |
| 460 | Tips memilih & merawat furnitur | Data tanam | User | Per material ✅ |
| 461 | Dekorasi & tata ruang rumah | Data tanam | User | Tips per ruangan ✅ |
| 462 | Pencatat koleksi hobi | Lokal | User | Buku/game/tanaman ✅ |
| 463 | Pengingat perawatan tanaman hias | Lokal | User | Siram/pupuk ✅ |
| 464 | Panduan masak air fryer/rice cooker | Data tanam | User | Resep praktis ✅ |
| 465 | Pengawetan & simpan hasil panen | Data tanam | User | Edukasi ✅ |
| 466 | Buku resep pribadi & catatan masakan | Lokal | User | Simpan resep sendiri ✅ |
| 467 | Jadwal bersih-bersih rumah | Lokal | User & grup | Rotasi tugas ✅ |
| 468 | Tips decluttering & organisasi | Data tanam | User | Per ruangan ✅ |
| 469 | Panduan keamanan pangan rumah | Data tanam | User | Edukasi ✅ |
| 470 | Kalkulator galon & gas LPG rumah | Lokal | User | Estimasi kebutuhan ✅ |

### Travel, kendaraan & lingkungan (471–485)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 471 | Travel journal & review perjalanan | Lokal | User | Catatan + rating ✅ |
| 472 | Panduan visa & dokumen perjalanan | Data tanam | User | Umum per negara ✅ |
| 473 | Estimasi waktu tempuh & jadwal istirahat | Lokal | User | Perjalanan jauh ✅ |
| 474 | Panduan transportasi bandara | Data tanam | User | Umum ✅ |
| 475 | Stasiun/terminal terdekat | API Overpass | User | OSM no-key ✅ |
| 476 | Bengkel tambal ban terdekat | API Overpass | User | OSM ✅ |
| 477 | Pengisi daya EV terdekat | API Overpass | User | OSM ✅ |
| 478 | Panduan berkendara aman saat hujan | Data tanam | User | Edukasi ✅ |
| 479 | Panduan evakuasi bencana | Data tanam | User | Per jenis bencana ✅ |
| 480 | Kalkulator penghematan listrik | Lokal | User | Ganti lampu/alat ✅ |
| 481 | Panduan daur ulang & kompos | Data tanam | User | Langkah rumah ✅ |
| 482 | Pencatat tantangan aksi hijau | Lokal | User | Streak + target ✅ |
| 483 | Jadwal & tarif bus antar kota | Scrape | User | Rapuh, cache ✅ |
| 484 | Checklist perjalanan dengan anak | Data tanam | User | Persiapan ✅ |
| 485 | Toilet umum terdekat | API Overpass | User | OSM ✅ |

### Game, kuis & hiburan (486–500)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 486 | Tebak makanan khas daerah | Data tanam | User & grup | Bank soal ✅ |
| 487 | Tebak profesi | Data tanam | User & grup | Clue bertahap ✅ |
| 488 | Tebak film dari sinopsis | Data tanam | User & grup | Sinopsis ditulis sendiri ✅ |
| 489 | Tebak angka higher/lower | Lokal | User | Cepat ✅ |
| 490 | Tebak logo lokal | Data tanam | User & grup | Pilihan ganda ✅ |
| 491 | Anagram kata acak | Lokal | User & grup | Susun huruf ✅ |
| 492 | Sambung kata berantai | Lokal | Group | Multi-pemain ✅ |
| 493 | Tebak tahun sejarah | Data tanam | User & grup | Pilihan tahun ✅ |
| 494 | Lempar dadu & koin online | Lokal | User & grup | Adil acak ✅ |
| 495 | Bingo grup | Lokal | Group | Kartu + pemenang ✅ |
| 496 | Tebak hewan dari ciri | Data tanam | User & grup | Clue bertahap ✅ |
| 497 | Lanjutkan pantun | Lokal | User & grup | Interaktif ✅ |
| 498 | Who am I: tokoh nasional | Data tanam | User & grup | Tanya jawab ✅ |
| 499 | Kuis kabupaten/kota Indonesia | Data tanam | User & grup | Pilihan ganda ✅ |
| 500 | Kuis campuran harian | Lokal | User & grup | Gabungan bank soal ✅ |

## Batch 5 — 200 fitur tambahan (501–700)

Semua gratis, tanpa API key, tanpa AI key. Mayoritas lokal murni / data tanam.

### Keuangan syariah & perencanaan keluarga (501–514)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 501 | Kalkulator cicilan murabahah syariah | Lokal | User | Margin + angsuran ✅ |
| 502 | Simulasi bagi hasil mudharabah | Lokal | User | Nisbah + proyeksi ✅ |
| 503 | Kalkulator zakat pertanian & peternakan | Lokal | User | Nisab + haul ✅ |
| 504 | Pencatat zakat & sedekah tahunan | Lokal | User | Rekap + pengingat ✅ |
| 505 | Kalkulator wasiat & hibah (batas 1/3) | Lokal | User | Edukasi ✅ |
| 506 | Kalkulator biaya qurban tahunan | Lokal | User | Tabungan target ✅ |
| 507 | Pencatat sedekah harian & target | Lokal | User | Streak + total ✅ |
| 508 | Pencatat investasi syariah | Lokal | User | Modal + hasil ✅ |
| 509 | Panduan bebas riba & checklist utang | Data tanam | User | Edukasi ✅ |
| 510 | Kalkulator tabungan pendidikan anak | Lokal | User | Target + tenor ✅ |
| 511 | Kalkulator nafkah & tunjangan keluarga | Lokal | User | Estimasi kebutuhan ✅ |
| 512 | Pencatat arisan keluarga | Lokal | Group | Urutan + status setor ✅ |
| 513 | Pencatat titipan/uang bersama keluarga | Lokal | Group | Transparansi ✅ |
| 514 | Estimasi biaya sekolah anak per tahun | Lokal | User | Per jenjang ✅ |

### Bisnis digital & e-commerce (515–530)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 515 | Rekomendasi nama domain dari kata kunci | Lokal | User | Variasi + ekstensi ✅ |
| 516 | Kalkulator ROAS & biaya iklan | Lokal | User | Laba per iklan ✅ |
| 517 | Kalkulator biaya packing & label kirim | Lokal | User | Per paket ✅ |
| 518 | Template deskripsi toko/etalase | Lokal template | Group | Beberapa gaya ✅ |
| 519 | Generator syarat & ketentuan sederhana | Data tanam | Group | Template, bukan nasihat hukum ✅ |
| 520 | Template kebijakan privasi toko online | Data tanam | Group | Template dasar ✅ |
| 521 | Checklist peluncuran produk digital | Data tanam | Group | Pra-rilis ✅ |
| 522 | Perencana harga langganan/membership | Lokal | Group | Tier + margin ✅ |
| 523 | Kalkulator biaya refund & retur | Lokal | Group | Dampak ke laba ✅ |
| 524 | Template email follow-up keranjang | Data tanam | Group | Nada sopan ✅ |
| 525 | Generator skrip live selling | Lokal template | Group | Alur jualan ✅ |
| 526 | Pencatat lead & prospek penjualan | Lokal | Group | Status follow-up ✅ |
| 527 | Forecast penjualan moving average | Lokal | Group | Dari data penjualan ✅ |
| 528 | Checklist kepatuhan toko online | Data tanam | Group | Izin & pajak umum ✅ |
| 529 | Template FAQ toko online | Data tanam | Group | Siap tempel ✅ |
| 530 | Generator kode afiliasi & tracking klik | Lokal | Group | Kode unik ✅ |

### Administrasi sekolah, kampus & organisasi (531–544)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 531 | Pencatat presensi siswa per kelas | Lokal | Group | Harian + rekap ✅ |
| 532 | Rekap nilai & ranking kelas | Lokal | Group | Export tabel ✅ |
| 533 | Pembuat kartu ujian siswa | Lokal `pdf-lib` | Group | Data dari daftar ✅ |
| 534 | Template undangan orang tua/wali | Lokal template | Group | Rapat/acara ✅ |
| 535 | Jadwal pelajaran guru + deteksi bentrok | Lokal | Group | Validasi konflik ✅ |
| 536 | Pencatat poin pelanggaran siswa | Lokal | Group | Rekap per siswa ✅ |
| 537 | Rapor ringkas sederhana | Lokal | Group | Format teks/PDF ✅ |
| 538 | Pencatat program kerja OSIS | Lokal | Group | Progres kegiatan ✅ |
| 539 | Inventaris perpustakaan sekolah | Lokal | Group | Kode buku ✅ |
| 540 | Pencatat peminjaman buku | Lokal | Group | Jatuh tempo ✅ |
| 541 | Template proposal kegiatan sekolah | Lokal template | Group | Struktur lengkap ✅ |
| 542 | Kalkulator IPK & target studi | Lokal | User | Simulasi nilai ✅ |
| 543 | Pencatat jadwal kuliah & UTS/UAS | Lokal | User | Pengingat ✅ |
| 544 | Template surat keterangan aktif sekolah/kuliah | Lokal template | User | Isi data via chat ✅ |

### Bahasa, sastra & literasi (545–560)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 545 | Kuis sastra Indonesia | Data tanam | User & grup | Bank soal ✅ |
| 546 | Panduan majas & contoh | Data tanam | User | Cari jenis majas ✅ |
| 547 | Kamus istilah sastra | Data tanam | User | Cari istilah ✅ |
| 548 | Generator haiku & senryu | Lokal | User | Tema pilihan ✅ |
| 549 | Analisis unsur intrinsik cerita | Data tanam | User | Panduan edukasi ✅ |
| 550 | Panduan menulis naskah drama | Data tanam | User | Struktur babak ✅ |
| 551 | Generator naskah pidato | Lokal template | User | Berbagai acara ✅ |
| 552 | Kuis tebak kutipan sastra | Data tanam | User & grup | Pilihan ganda ✅ |
| 553 | Kamus padanan kata asing–Indonesia | Data tanam | User | Cari padanan ✅ |
| 554 | Pencatat bacaan & target literasi | Lokal | User | Progres buku ✅ |
| 555 | Rekomendasi buku per genre | Data tanam | User | Daftar kurasi ✅ |
| 556 | Ringkasan buku populer | Data tanam | User | Poin utama ✅ |
| 557 | Panduan menulis esai beasiswa | Data tanam | User | Struktur + tips ✅ |
| 558 | Latihan membaca cepat ber-timer | Lokal | User | Teks + WPM ✅ |
| 559 | Katalog perpustakaan pribadi | Lokal | User | Cari + pinjam ✅ |
| 560 | Generator nama pena & bio penulis | Lokal | User | Variasi ✅ |

### Kesehatan lanjutan, parenting & lansia (561–576)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 561 | Panduan perawatan lansia di rumah | Data tanam | User | Edukasi ✅ |
| 562 | Pengingat obat lansia | Lokal | User | Jadwal berulang ✅ |
| 563 | Panduan pencegahan infeksi lansia | Data tanam | User | Kebersihan ✅ |
| 564 | Panduan stimulasi anak usia dini | Data tanam | User | Per usia ✅ |
| 565 | Jadwal imunisasi dewasa | Data tanam | User | Edukasi ✅ |
| 566 | Panduan gizi ibu hamil | Data tanam | User | Edukasi ✅ |
| 567 | Pengingat kontrol kehamilan | Lokal | User | Jadwal ANC ✅ |
| 568 | Panduan persiapan persalinan | Data tanam | User | Checklist ✅ |
| 569 | Log pertumbuhan anak (tinggi/berat) | Lokal | User | Grafik tren ✅ |
| 570 | Panduan pubertas & kesehatan remaja | Data tanam | User | Edukasi ✅ |
| 571 | Pengingat screen time anak | Lokal | User | Timer kebiasaan ✅ |
| 572 | P3K tersedak anak | Data tanam | User | Langkah darurat ✅ |
| 573 | Checklist persiapan sekolah anak | Data tanam | User | Perlengkapan ✅ |
| 574 | Panduan pemulihan pasca melahirkan | Data tanam | User | Edukasi ✅ |
| 575 | Pengingat jadwal terapi/fisioterapi | Lokal | User | Berulang ✅ |
| 576 | Pencatat alergi & riwayat kesehatan keluarga | Lokal | User | Data ringkas ✅ |

### Islam lanjutan & keluarga (577–588)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 577 | Panduan pernikahan dalam Islam | Data tanam | User | Ringkasan ✅ |
| 578 | Doa & adab keluarga sakinah | Data tanam | User | Kumpulan doa ✅ |
| 579 | Panduan mendidik anak dalam Islam | Data tanam | User | Edukasi ✅ |
| 580 | Checklist ibadah Ramadan keluarga | Data tanam | Group | Target bersama ✅ |
| 581 | Tracker hafalan Al-Qur'an (murajaah) | Lokal | User | Progres per surat ✅ |
| 582 | Kuis tebak surat & ayat | Data tanam | User & grup | Pilihan ganda ✅ |
| 583 | Panduan aqiqah & tasmiyah | Data tanam | User | Tata cara ✅ |
| 584 | Checklist walimah sederhana | Data tanam | User | Persiapan ✅ |
| 585 | Doa & dzikir haji/umrah | Data tanam | User | Per tahapan ✅ |
| 586 | Panduan sedekah subuh & jariyah | Data tanam | User | Edukasi ✅ |
| 587 | Panduan salat jamak & qashar | Data tanam | User | Ringkas ✅ |
| 588 | Doa perjalanan (musafir) | Data tanam | User | Teks + arti ✅ |

### Komunitas, adat & event (589–602)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 589 | Panduan adat pernikahan daerah | Data tanam | User | Per daerah ✅ |
| 590 | Pencatat sumbangan/tali kasih acara | Lokal | Group | Transparan ✅ |
| 591 | Panduan prosesi adat & makna | Data tanam | User | Edukasi ✅ |
| 592 | Template sambutan ketua panitia | Lokal template | Group | Berbagai acara ✅ |
| 593 | Pencatat prestasi/portofolio anggota | Lokal | Group | Rekap ✅ |
| 594 | Papan apresiasi member bulanan | Lokal | Group | Member teraktif ✅ |
| 595 | Bank kontak penting komunitas | Lokal | Group | Pengurus & darurat ✅ |
| 596 | Panduan struktur pengurus komunitas | Data tanam | Group | Peran + tugas ✅ |
| 597 | Template AD/ART sederhana | Data tanam | Group | Bisa diedit ✅ |
| 598 | Checklist pembentukan komunitas | Data tanam | Group | Langkah awal ✅ |
| 599 | Panduan mengelola grup diskusi sehat | Data tanam | Group | Moderasi ✅ |
| 600 | Pencatat sanksi & teguran anggota | Lokal | Group | Riwayat ✅ |
| 601 | Inventaris atribut & perlengkapan komunitas | Lokal | Group | Jumlah + kondisi ✅ |
| 602 | Template kode etik komunitas | Data tanam | Group | Siap tempel ✅ |

### Desain grafis & editing lanjutan (603–620)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 603 | Pembuat infografis sederhana | Lokal `sharp` | User | Template + data ✅ |
| 604 | Chart/graph dari CSV jadi gambar | Lokal `sharp` | User | Bar/line sederhana ✅ |
| 605 | Spanduk/banner ukuran cetak | Lokal `sharp` | User | Ukuran meteran ✅ |
| 606 | Backdrop Zoom/Meet | Lokal `sharp` | User | Ukuran layar ✅ |
| 607 | Gambar slide presentasi | Lokal `sharp` | User | Judul + isi ✅ |
| 608 | Desain label kemasan produk | Lokal `sharp` | Group | Bahan/kadaluarsa ✅ |
| 609 | Mockup produk (HP/kaos) | Lokal `sharp` | Group | Foto produk ✅ |
| 610 | Kartu nama digital + vCard QR | Lokal | User | Scan simpan kontak ✅ |
| 611 | Avatar pixel art | Lokal `sharp` | User | Dari inisial/foto ✅ |
| 612 | Wallpaper pola 4K | Lokal `sharp` | User | Generatif lokal ✅ |
| 613 | Brosur lipat tiga | Lokal `sharp` | Group | Konten 3 panel ✅ |
| 614 | Template story Instagram | Lokal `sharp` | User | 9:16 siap pakai ✅ |
| 615 | Thumbnail marketplace produk | Lokal `sharp` | Group | Latar bersih ✅ |
| 616 | Auto-enhance foto sederhana | Lokal `sharp` | User | Kontras + tajam ✅ |
| 617 | GIF teks berjalan | Lokal `ffmpeg` | User | Marquee ✅ |
| 618 | Logo teks bergaya | Lokal `sharp` | User | Monogram ✅ |
| 619 | Poster motivasi dengan foto | Lokal `sharp` | User | Kutipan + foto ✅ |
| 620 | Badge/ID card acara | Lokal `sharp`/`pdf-lib` | Group | Nama + peran ✅ |

### Developer, server & keamanan (621–638)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 621 | Generator systemd service | Lokal template | User | Unit file siap isi ✅ |
| 622 | Generator nginx reverse proxy | Lokal template | User | HTTPS + upstream ✅ |
| 623 | Generator docker-compose sederhana | Lokal template | User | App + DB ✅ |
| 624 | Generator GitHub Actions workflow | Lokal template | User | Node/test ✅ |
| 625 | Generator `.editorconfig` | Lokal template | User | Konsisten lintas editor ✅ |
| 626 | Generator file lisensi | Lokal template | User | MIT/Apache/GPL ✅ |
| 627 | Generator CHANGELOG dari commit | Lokal | User | Kelompokkan per tipe ✅ |
| 628 | Helper semantic version bump | Lokal | User | major/minor/patch ✅ |
| 629 | Generator snippet SSH config | Lokal | User | Host + identity file ✅ |
| 630 | Validator & pretty print XML | Lokal | User | Pesan error ✅ |
| 631 | Konverter TOML ↔ JSON | Lokal | User | Dua arah ✅ |
| 632 | Generator header keamanan (CSP/HSTS) | Lokal template | User | Snippet server ✅ |
| 633 | Generator `.htaccess` redirect | Lokal | User | Aturan umum ✅ |
| 634 | Generator secret acak (API/JWT) | Lokal | User | Pakai crypto random ✅ |
| 635 | Generator header Basic Auth | Lokal | User | Base64 encode ✅ |
| 636 | Validator alamat IP (v4/v6) | Lokal | User | Normalisasi ✅ |
| 637 | Kalkulator chmod (angka ↔ simbol) | Lokal | User | 755 ↔ rwxr-xr-x ✅ |
| 638 | Generator SQL INSERT dari CSV | Lokal | User | Escape aman ✅ |

### Data, statistik & riset (639–652)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 639 | Pembersih data CSV (duplikat/kosong) | Lokal | User | Ringkasan perubahan ✅ |
| 640 | Pivot tabel sederhana | Lokal | User | Baris × kolom ✅ |
| 641 | Deteksi outlier sederhana | Lokal | User | IQR/z-score ✅ |
| 642 | Generator angka acak dengan seed | Lokal | User | Reproducible ✅ |
| 643 | Kalkulator sampel penelitian (Slovin) | Lokal | User | Populasi + margin error ✅ |
| 644 | Statistik deskriptif | Lokal | User | Mean, median, SD ✅ |
| 645 | Kalkulator korelasi Pearson | Lokal | User | Dua variabel ✅ |
| 646 | Tabel distribusi frekuensi | Lokal | User | Interval kelas ✅ |
| 647 | Kalkulator persentil & kuartil | Lokal | User | Dari data ✅ |
| 648 | Pembuat kuesioner skala Likert | Lokal `pdf-lib` | User | Siap cetak ✅ |
| 649 | Rekap hasil kuesioner | Lokal | User | Rata-rata + persentase ✅ |
| 650 | Panduan metodologi penelitian ringkas | Data tanam | User | Edukasi ✅ |
| 651 | Kamus istilah statistik | Data tanam | User | Cari istilah ✅ |
| 652 | Konverter satuan ilmiah | Lokal | User | Panjang/massa/suhu/data ✅ |

### Rumah tangga, pertanian & kuliner (653–668)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 653 | Pencatat stok pakaian & ukuran keluarga | Lokal | User | Per anggota ✅ |
| 654 | Jadwal & checklist laundry | Lokal | User | Rotasi ✅ |
| 655 | Resep masakan hemat sesuai budget | Data tanam | User | Estimasi biaya ✅ |
| 656 | Panduan menu catering mingguan | Data tanam | Group | Variasi menu ✅ |
| 657 | Panduan menyimpan bumbu & rempah | Data tanam | User | Ketahanan ✅ |
| 658 | Panduan memilih bibit tanaman pangan | Data tanam | User | Musim cocok ✅ |
| 659 | Kalkulator kebutuhan pupuk per lahan | Lokal | User | Luas + dosis ✅ |
| 660 | Kalkulator luas & jarak tanam | Lokal | User | Populasi tanaman ✅ |
| 661 | Panduan hidroponik pemula | Data tanam | User | Nutrisi + pH ✅ |
| 662 | Kalkulator kebutuhan air irigasi | Lokal | User | Luas + jenis tanaman ✅ |
| 663 | Panduan beternak ayam kampung | Data tanam | User | Pakan + kandang ✅ |
| 664 | Pencatat produksi telur/susu harian | Lokal | User | Tren produksi ✅ |
| 665 | Kalkulator berat & harga jual ternak | Lokal | User | Estimasi harga ✅ |
| 666 | Panduan budidaya ikan air tawar | Data tanam | User | Kolam + pakan ✅ |
| 667 | Panduan memilih pakan ikan | Data tanam | User | Kandungan gizi ✅ |
| 668 | Panduan membuat pupuk organik cair | Data tanam | User | Bahan + fermentasi ✅ |

### Travel, transportasi & alam (669–684)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 669 | Panduan mendaki gunung + checklist | Data tanam | User | Persiapan ✅ |
| 670 | Panduan jalur pendakian populer | Data tanam | User | Ringkasan jalur ✅ |
| 671 | Checklist & aturan berkemah | Data tanam | User | Glamping/kemah ✅ |
| 672 | Log pengamatan burung/tanaman | Lokal | User | Foto + catatan ✅ |
| 673 | Golden hour & foto alam | API `sunrise-sunset.org` | User | Tanpa key ✅ |
| 674 | Kalkulator fase bulan | Lokal | User | Per tanggal ✅ |
| 675 | Info pasang surut air laut | Scrape/data tanam | User | Cek lokasi ✅ |
| 676 | Panduan snorkeling & menyelam aman | Data tanam | User | Edukasi ✅ |
| 677 | Panduan memancing & jenis umpan | Data tanam | User | Per habitat ✅ |
| 678 | Pencatat hasil tangkapan ikan | Lokal | User | Log + ukuran ✅ |
| 679 | Panduan navigasi kompas & peta | Data tanam | User | Dasar ✅ |
| 680 | Konverter koordinat GPS (DMS ↔ desimal) | Lokal | User | Dua arah ✅ |
| 681 | Pencatat waypoint perjalanan | Lokal | User | Simpan titik ✅ |
| 682 | Panduan cuaca ekstrem saat traveling | Data tanam | User | Mitigasi ✅ |
| 683 | Checklist perjalanan internasional | Data tanam | User | Dokumen + adaptor ✅ |
| 684 | Panduan etika berkunjung ke tempat ibadah/adat | Data tanam | User | Edukasi ✅ |

### Game & hiburan (685–700)

| # | Fitur | Sumber | Gate | Catatan |
|---|---|---|---|---|
| 685 | Kuis tebak alat musik | Data tanam | User & grup | Bank soal ✅ |
| 686 | Kuis tebak cabang olahraga | Data tanam | User & grup | Pilihan ganda ✅ |
| 687 | Tebak lagu wajib nasional | Data tanam | User & grup | Potongan lirik ✅ |
| 688 | Truth or dare versi aman | Data tanam | Group | Pertanyaan sopan ✅ |
| 689 | Would you rather | Data tanam | Group | Pilih ini/itu ✅ |
| 690 | Never have I ever versi aman | Data tanam | Group | Tanpa konten sensitif ✅ |
| 691 | Tebak pola angka | Lokal | User & grup | Deret logika ✅ |
| 692 | Game memory urutan | Lokal | User | Ingat urutan ✅ |
| 693 | Simon says teks | Lokal | User & grup | Instruksi cepat ✅ |
| 694 | Kuis tata surya | Data tanam | User & grup | Bank soal ✅ |
| 695 | Tebak arti kata KBBI | Data tanam | User & grup | Pilihan ganda ✅ |
| 696 | Tebak kota dari deskripsi | Data tanam | User & grup | Clue bertahap ✅ |
| 697 | Kuis matematika cerita | Lokal | User & grup | Soal kontekstual ✅ |
| 698 | Batu-gunting-kertas lawan bot | Lokal | User | Cepat ✅ |
| 699 | Tebak antonim kilat | Lokal | User & grup | Bank kata ✅ |
| 700 | Tebak tokoh dunia dari deskripsi | Data tanam | User & grup | Clue bertahap ✅ |

## Sortir — gratis, tanpa AI key, paling premium dulu

Fitur AI (hanya no-key) dikeluarkan dari peringkat utama dan ditaruh di
bagian terakhir. Nomor mengacu ke tabel di atas.

### S — Wajib premium (18)
1. #66 Katalog produk & pemesanan via bot — lokal, nilai bisnis nyata
2. #64 Auto-reply FAQ / keyword trigger — lokal, operasional grup
3. #53 Invoice / kwitansi / kartu nama PDF — lokal, dipakai pelaku usaha
4. #51 Toolkit PDF — lokal, alat kerja harian
5. #60 Statistik chat grup — lokal, insight eksklusif
6. #36 Pantau harga/diskon marketplace — scrape, alasan berlangganan
7. #52 Kartu ucapan/poster/sertifikat — lokal, hasil terlihat
8. #63 Formulir pendaftaran via chat (wizard) — lokal
9. #67 Shared blacklist antar grup — lokal, efek jaringan
10. #45 Cek uptime website — lokal, hasil langsung terasa
11. #61 Word cloud & laporan mingguan grup — lokal
12. #25 Kalkulator premium (zakat, waris, cicilan, BMI) — lokal
13. #19 Screenshot website / preview URL — API no-key
14. #23 OCR gambar ke teks — lokal
15. #50 Toolkit gambar — lokal
16. #20 Text-to-speech voice note — endpoint gratis no-key
17. #5 Harga kripto + watchlist — API no-key
18. #6 Saham + watchlist — API tak resmi no-key

### A — Premium kuat (33)
19. #59 Auto-translate pesan asing di grup
20. #7 Harga emas & BBM
21. #37 Info lowongan kerja
22. #11 Cek domain WHOIS/RDAP + SSL
23. #38 Info beasiswa
24. #62 Absensi event via kode
25. #65 Pengumuman terjadwal
26. #14 Lirik lagu + chord
27. #58 Penerjemah bahasa daerah
28. #70 Weton, kecocokan & primbon
29. #22 Meme generator
30. #13 Anime/manga
31. #15 Resep + kalori
32. #35 Harga pangan/sembako
33. #29 Jadwal KAI / bioskop
34. #28 Cek resi
35. #12 GitHub stats
36. #10 Rute & jarak
37. #48 Ringkasan teks panjang (heuristik lokal)
38. #1 Gempa BMKG
39. #2 Jadwal sholat
40. #3 Al-Qur'an + tafsir
41. #31 Peringatan dini cuaca
42. #32 Kualitas udara & UV
43. #33 Gempa global
44. #34 Status gunung berapi
45. #4 Kurs
46. #8 Cuaca + prakiraan
47. #17 Berita RSS
48. #18 Cek fakta / hoax
49. #26 Kalender Hijriah/Jawa + libur
50. #21 Wallpaper & stiker
51. #57 Transliterasi aksara Jawa/Sunda

### C — Gratis, pelengkap kecil (16)
52. #39 Info film + rating
53. #40 Jadwal TV & streaming
54. #41 Berita teknologi
55. #42 Berita esports
56. #43 Arsip via Wayback
57. #44 Cek ketersediaan username
58. #9 Cek IP / ISP
59. #16 KBBI
60. #24 QR/barcode
61. #27 Tools teks
62. #54 Label harga & barcode
63. #55 Word counter & typing test
64. #56 Sinonim/antonim
65. #68 Zona waktu & waktu dunia
66. #69 Quote harian
67. #30 Trivia & fakta harian

### AI no-key — opsional, jangan jadi andalan (3)
68. #49 Transkripsi voice note — lokal `whisper.cpp`, gratis tanpa key, tapi berat
69. #46 Generator gambar AI — `pollinations.ai`, gratis tanpa key, bergantung layanan luar
70. #47 Chat AI cadangan — endpoint publik tak resmi, paling rapuh; cukup dipakai fallback `.ai`

Catatan: #20 TTS dan #59 auto-translate memakai endpoint tak resmi Google —
gratis tanpa key, tapi bisa berubah sewaktu-waktu; cache dan sediakan fallback.

## Kandidat premium terkuat dari batch 2 (71–224)

Lokal murni, tanpa API/AI key, daya jual tinggi:

1. #76 Pembukuan penjualan harian + #77 stok + #78 pesanan — paket toko lengkap
2. #91 Generator CV PDF + #89 surat lamaran — alat kerja/karier
3. #169 Welcome card bergambar + #170 rules card — visual grup premium
4. #174 Tiket helpdesk grup + #171 papan FAQ — operasional komunitas
5. #172 Poin & ranking member mingguan + #181 template aturan grup
6. #98 Generator pantun + #104 nama bayi — konten ringan viral
7. #116 Mood tracker + #108 kalori/TDEE — kebiasaan harian
8. #143 palet warna + #146 thumbnail YouTube + #155 QR art — kreatif praktis
9. #189–#197 toolkit developer (UUID, JWT, cron, CIDR, minify)
10. #213 meal planner + #211 stok dapur — rumah tangga berulang

## Kandidat premium terkuat dari batch 3 (225–300)

1. #237 Katalog PDF produk — nilai bisnis langsung (Group Pro)
2. #266 Checklist inspeksi kendaraan bekas — penghematan nyata
3. #284 Sertifikat lomba batch dari CSV — acara/sekolah/komunitas
4. #225 Rencana anggaran bulanan + #226 dana darurat + #234 langganan — paket keuangan
5. #277 Desain feed Instagram + #238 poster promo — konten UMKM
6. #242 wa.me + QR + #235 caption promosi — alat jualan praktis
7. #245–#251 paket edukasi/karier (CPNS, TOEFL, wawancara) — musiman tapi dicari
8. #288 Liga musiman + #289 tantangan harian — retensi grup
9. #280 Transposer chord + #282 SRT converter — kreator konten
10. #293–#300 toolkit developer lokal — aman dan stabil

## Kandidat premium terkuat dari batch 4 (301–500)

1. #416–#424 toolkit media (foto paspor, background remover, slideshow, crop 9:16, audio) — lokal, hasil langsung terlihat
2. #323 surat jalan + #319 CRM mini + #320 loyalitas pelanggan — paket toko lengkap
3. #396–#414 paket event organizer (RSVP, polling jadwal, undangan, QR check-in, twibbon, proposal sponsorship)
4. #436–#455 toolkit developer & data (checksum, .gitignore, Dockerfile, JSON→TS, meta SEO, dll.)
5. #301–#315 paket investasi & utang (DCA, position sizing, snowball/avalanche, net worth)
6. #346–#365 paket edukasi (kamus daerah, bank soal, rumus, timeline sejarah)
7. #366–#380 paket kesehatan harian (log makan, tidur, tekanan darah, MPASI)
8. #471–#485 travel & lingkungan (Overpass terdekat, panduan evakuasi, aksi hijau)
9. #409–#413 perlengkapan acara komunitas (checklist panitia, panduan MC)
10. #486–#500 bank game lokal untuk retensi member grup

## Kandidat premium terkuat dari batch 5 (501–700)

1. #531–#543 paket administrasi sekolah/kampus (presensi, nilai, kartu ujian, jadwal, perpustakaan) — lokal, bisa dijual ke guru/admin
2. #561–#576 paket parenting & lansia (imunisasi, tumbuh kembang, pengingat obat, P3K) — retensi harian
3. #603–#620 toolkit desain lanjutan (infografis, brosur, slide, mockup, label kemasan, badge acara)
4. #621–#638 toolkit developer & server (systemd, nginx, docker-compose, Actions, security headers)
5. #639–#652 toolkit data & riset (pembersih CSV, statistik, korelasi, kuesioner Likert)
6. #515–#530 paket toko online (ROAS, packing, kebijakan privasi, lead, forecast)
7. #653–#668 paket pertanian & kuliner (pupuk, irigasi, hidroponik, ternak, pakan)
8. #669–#684 paket outdoor & travel (jalur pendakian, fase bulan, GPS, golden hour, etika adat)
9. #589–#602 perlengkapan komunitas (AD/ART, kode etik, kontak penting, apresiasi member)
10. #685–#700 bank game baru untuk menghidupkan grup
