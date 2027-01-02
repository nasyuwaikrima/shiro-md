# Checklist Fitur Premium

Katalog ide ada di [PREMIUM-FEATURES.md](PREMIUM-FEATURES.md). File ini mencatat
fitur yang sudah dibangun, gate yang dipakai, dan bukti test-nya. Setiap PR
fitur premium wajib memperbarui checklist ini.

Gate:
- Pengguna: `premiumFeatures` (subscription aktif) atau `premium.json` legacy.
- Grup: `groupPremium` (Group Pro) atau tier premium di `groups.json`.

## Sudah jalan

- [x] **Wave 11 FINAL — gelombang API 72 fitur (PR #198) — KATALOG 700 NOMOR TUNTAS**:
  - Berita RSS (#17, #41, #42, #131, #137, #139, #18, #43): `.berita`,
    `.beritatech`, `.esports`, `.beritadaerah`, `.pengumuman`,
    `.hiburanberita`, `.cekfakta`, `.wayback` — lib `berita.js`
  - Hiburan (#13, #39, #40, #135, #136): `.anime`, `.animewed`,
    `.film`, `.topfilm`, `.jadtv`, `.eventjadwal` — lib `hiburan.js`
  - Islam & musik API (#2, #3, #121, #125, #97, #14, #150, #151,
    #152, #15): `.sholat` (+arah kiblat), `.imsakiyah`, `.quran`,
    `.hadits`, `.kamusen`, `.lirik`, `.radio`, `.radiogenre`,
    `.mbsearch`, `.resepapi` — lib `mediaapi.js`
  - Pasar & harga (#4, #5, #6, #141, #142, #83, #35, #268, #198,
    #36): `.kurs`, `.kurskonvert`, `.kripto`, `.kriptowatch`,
    `.saham`, `.sahamwatch`, `.birate`, `.feargreed`, `.indeks`,
    `.hargapangan`, `.hargabangunan`, `.hargabekas`, `.linkproduk`
    — lib `market.js`
  - Bencana & cuaca (#1, #31, #33, #34, #132, #133, #134, #8, #32):
    `.gempa`, `.gempaglobal`, `.peringatan`, `.vulkanik`, `.banjir`,
    `.hotspot`, `.pemadaman`, `.cuacadetail`, `.udara` — lib
    `bencana.js`
  - Net info (#9, #11, #12, #44, #19, #21, #46, #47): `.ipwhois`,
    `.domaincek`, `.githubstats`, `.githubrelease`, `.usernamecek`,
    `.screenshot`, `.preview`, `.wallpaperweb`, `.stikerweb`,
    `.gambarai`, `.aichat` — lib `netinfo.js`
  - Temuan Overpass (#119, #202-#207, #485): `.faskes`, `.spbu`,
    `.restarea`, `.wisatadekat`, `.kulinerdekat`, `.penginapan`,
    `.atm`, `.masjid`, `.toilet` — lib `temuan.js`
  - Layanan publik (#28, #29, #37, #38, #84, #86, #200, #273):
    `.resi`, `.kereta`, `.lowongan`, `.beasiswa`, `.imei` (Luhn),
    `.tariftol`, `.krl`, `.transjakarta`, `.kapal` — lib `layanan.js`
  - Utilitas API (#20, #59, #16, #673, #675): `.tsstext`,
    `.terjemah`, `.kbbi`, `.goldenhour`, `.pasangsurut` — lib
    `utilapi.js`
  - Rute & mesin eksternal (#10, #23, #49): `.rute` (haversine +
    OSRM), `.ocr` & `.whisper` (generator perintah CLI Tesseract/
    Whisper untuk server user) — lib `mesin.js`
  - Pola API: semua fungsi terima `{ fetchImpl }` injectable,
    test 100% mock tanpa jaringan, error "Layanan <nama> sedang
    tidak bisa dihubungi" seragam, `AbortSignal.timeout(10s)`.
- [x] **Wave 10 — 40 fitur katalog (PR #197) — pool offline 620 nomor HABIS**:
  - Tani & ternak (#658-#672): `.bibit`, `.pupuk`, `.tanamluas`,
    `.hidroponik`, `.irigasi`, `.ayamkampung`, `.produksi`,
    `.ternakharga`, `.bobottaksir`, `.ikanbudidaya`, `.pakanikan`,
    `.poc`, `.mendaki`, `.jalur`, `.kemah`, `.pengamatan` — lib
    `tani.js` (`produksi.json`, `pengamatan.json`)
  - Outdoor & alam (#674-#684): `.fasebulan` (astronomi synodic),
    `.kalenderbulan`, `.menyelam`, `.memancing`, `.tangkapan`,
    `.navigasi`, `.gps` (DMS↔desimal), `.jarak` (haversine),
    `.waypoint`, `.cuacaekstrem`, `.luarnegeri`, `.etikaibadah`,
    `.trail`, `.cuacamini` — lib `outdoor.js` (`tangkapan.json`,
    `waypoint.json`)
  - Varia (#169-#171, #221-#230, #272-#276): grup `.welcomecard`,
    `.rulescard` (sharp), `.papanfaq`; user `.peliharaan`,
    `.vaksinhewan`, `.rumahperawatan`, `.aset`, `.transportasi`,
    `.kuliner`, `.umrah` — lib `varia.js` (`faqgrup.json`,
    `peliharaan.json`, `aset.json`)
  - Video generator ffmpeg (#147, #148, #281): `.kompres`,
    `.videogif`, `.ekstrakaudio`, `.trim`, `.merge` — lib `video.js`
  - Test: `tani` + `tani-commands`, `outdoor` + `outdoor-commands`,
    `varia` + `varia-commands`, `video` + `video-commands`
- [x] **Wave 9 — 71 fitur katalog sekaligus (PR #196)** — semuanya lokal:
  - Media desain (#603-#620): `.infografis`, `.chart`, `.spanduk`,
    `.backdrop`, `.slide`, `.labelkemasan`, `.mockuphp`,
    `.mockupkaos`, `.kartunama`, `.vcardqr`, `.avatarpixel`,
    `.wallpaperpola`, `.brosur`, `.storyig`, `.thumbmarket`,
    `.enhance`, `.logoteks`, `.postermotiv`, `.idcard` (sharp),
    `.gifteks` (generator ffmpeg) — lib `media3.js`
  - Devkit infra (#621-#641): `.systemd`, `.nginxproxy`, `.compose`,
    `.actions`, `.editorconfig`, `.lisensi`, `.changeloggen`,
    `.semver`, `.sshconf`, `.xmlcek`, `.toml`, `.sechdr`,
    `.htaccess`, `.secretgen`, `.basicauth`, `.ipcek`, `.chmod`,
    `.sqlinsert`, `.csvbersih`, `.pivot`, `.outlier` — lib
    `devkit5.js`
  - Riset & statistik (#642-#657): `.acakseed`, `.slovin`,
    `.statdata`, `.korelasi`, `.frekuensi`, `.persentil`,
    `.kuartil`, `.kuesionerpdf` (PDF), grup `.kuesioner`,
    `.metodologi`, `.istilahstat`, `.satuanilmiah`,
    `.stokpakaian`, `.laundry`, `.resephemat`, `.catering`,
    `.rempah` — lib `riset.js` (`kuesioner.json`,
    `stokpakaian.json`)
  - Game akhir (#685-#700): `.tebakmusik`, `.tebakolahraga`,
    `.tebaklagu`, `.surya`, `.tebakarti`, `.tebakkota`,
    `.tebaktokoh`, `.tod`, `.wyr`, `.nhie`, `.pola`, `.memory`,
    `.simon`, `.matcerita`, `.bkg`, `.antonim2` — lib `game4.js`
  - Test: `media3` + `media3-commands`, `devkit5` +
    `devkit5-commands`, `riset` + `riset-commands`, `game4` +
    `game4-commands`
- [x] **Wave 8 — 56 fitur katalog sekaligus (PR #195)** — semuanya lokal:
  - Acara komunitas (#407-#415): grup `.twibbon`, `.donasi`,
    `.panitia`, `.mcpanduan`, `.sponsor`, `.biayaacara`,
    `.izinkeramaian` (PDF), `.qrcheckin` (QR bwip-js), `.papan` —
    lib `acara.js` (`donasi.json`, `panitia.json`, `acaraqr.json`,
    `papan.json`)
  - Media kreatif (#416-#436): `.paspor`, `.hapusbg`, `.cropvert`,
    `.watermark`, `.polaroid`, `.komik`, `.coverebook`, `.siluet`,
    `.kalenderfoto`, `.katalogstiker` (sharp); `.slideshow`,
    `.framevid`, `.audiopotong`, `.audiotempo`, `.kartugif`
    (generator ffmpeg); `.metronom`, `.chord`, `.hashtag`,
    `.biomedsos`, `.carousel`, `.ucapanbesar`, `.checksum` — lib
    `media2.js`
  - Islam keluarga (#577-#592): user `.nikahpanduan`, `.sakinah`,
    `.tarbiyah`, `.tebaksurat`, `.aqiqah`, `.walimah`,
    `.manasikdzikir`, `.sedekahjariyah`, `.jamakqashar`,
    `.doamusafir`, `.adatnikah`, `.prosesi`, `.sambutan`,
    `.hafalan`; grup `.ramadankeluarga`, `.talikasih` — lib
    `islam4.js` (`ramadan.json`, `hafalan.json`, `talikasih.json`)
  - Komunitas (#593-#602): grup `.prestasi`, `.apresiasi`,
    `.kontak`, `.pengurus`, `.adart`, `.bentukkomunitas`,
    `.grupsehat`, `.sanksi`, `.atribut`, `.kodeetik` — lib
    `komunitas2.js` (`prestasi.json`, `apresiasi.json`,
    `kontak.json`, `sanksi.json`, `atribut.json`)
  - Test: `acara` + `acara-commands`, `media2` + `media2-commands`,
    `islam4` + `islam4-commands`, `komunitas2` +
    `komunitas2-commands`
- [x] **Wave 7 — 62 fitur katalog sekaligus (PR #194)** — semuanya lokal:
  - Toko online 2 (#515-#530): `.domain`, `.roas`, `.budgetiklan`,
    `.biayapacking`, `.deskripsitoko`, `.sk`, `.privasi`, `.luncur`,
    `.hargalangganan`, `.refund`, `.followup`, `.liveselling`,
    `.patuh`, `.faqtemplate`, `.afiliasi`, `.afiliasilink` — lib
    `toko2.js`; grup `.lead`, `.rekaplead`, `.forecast` (`lead.json`,
    `penjualan.json`)
  - Sekolah (#531-#545): grup `.presensi`, `.nilai`, `.jadwalguru`,
    `.pelanggaran`, `.proker`, `.perpus`, `.pinjambuku`;
    user `.kartuujian` (PDF), `.undanganwali`, `.rapor`,
    `.proposal`, `.ipk`, `.kuliah`, `.ujiankul`, `.surataktif`,
    `.sastra` — lib `sekolah.js` (`presensi.json`, `nilai.json`,
    `jadwalguru.json`, `pelanggaran.json`, `proker.json`,
    `perpus.json`, `kuliah.json`)
  - Sastra & menulis (#546-#560): `.majas`, `.istilahsastra`,
    `.haiku`, `.senryu`, `.intrinsik`, `.drama`, `.pidato`,
    `.kutipan`, `.padanan`, `.baca`, `.bukurekom`, `.bukuringkas`,
    `.esaibeasiswa`, `.bacacepat`, `.pustaka`, `.namapena` — lib
    `sastra.js` (`bacaan.json`, `pustaka.json`)
  - Keluarga & sehat (#561-#576): `.lansia`, `.obatlansia`,
    `.infeksi`, `.stimulasi`, `.imundewasa`, `.gizihamil`, `.anc`,
    `.persalinan`, `.tumbuhkel`, `.pubertas`, `.screentime`,
    `.tersedak`, `.sekolahsiap`, `.nifas`, `.terapi`, `.alergikel`
    — lib `keluarga.js` (`obat.json`, `hamil.json`, `tumbuh.json`,
    `screen.json`, `terapi.json`, `alergi.json`)
  - Test: `toko2`, `sekolah` + `sekolah-commands`, `sastra`,
    `keluarga` + `keluarga-commands` (+ perintah toko2 tercakup di
    test lib & command utilitas)
- [x] **Wave 6 — 73 fitur katalog sekaligus (PR #193)** — semuanya lokal:
  - Devkit generator a (#437-#445): `.gitignore`, `.dockerfile`,
    `.curl`, `.robots`, `.sitemap`, `.htmlcek`, `.csscek`,
    `.json2ts`, `.json2qs`, `.qs2json`, `.slug`, `.urlinfo` — lib
    `devkit3.js`
  - Devkit web & encode (#446-#455): `.metaseo`, `.gambarcek`,
    `.gambaroptim`, `.svg2png`, `.mermaid`, `.telpon`, `.lorem`,
    `.terbilang`, `.terbilangrp`, `.romawi`, `.b32`, `.b58`,
    `.rot13`, `.envkit` — lib `devkit4.js` (sharp)
  - Rumah tangga (#456-#469): `.perkakas`, `.ukuranbaju`,
    `.jahitdasar`, `.diy`, `.listrikaman`, `.furnitur`,
    `.tararuang`, `.koleksi`, `.tanamhias`, `.alatmasak`,
    `.panensimpan`, `.resepsaya`, `.jadwalbersih`, `.declutter`,
    `.panganaman` — lib `rumah2.js` (`koleksi.json`,
    `tanamhias.json`, `resepsaya.json`)
  - Trip & gaya hidup hijau (#470-#484): `.galon`, `.lpg`,
    `.travel`, `.tempuh`, `.visa`, `.bandara`, `.hujan`,
    `.evakuasi`, `.listrikhemat`, `.listrikbanding`, `.kompos`,
    `.daurulang`, `.hijau`, `.anakchecklist` — lib `trip2.js`
    (`jurnal.json`, `aksihijau.json`)
  - Game tebak 3 (#486-#500): `.tebakmakanan`, `.tebakprofesi`,
    `.tebakfilm`, `.tebaklogo`, `.tebakhewan`, `.tebakkabkota`,
    `.tebakcampur`, `.tebaktahun`, `.higherlower`, `.anagram`,
    `.rantai`, `.dadu`, `.koin`, `.whoami` — lib `game3.js`
  - Syariah & dana (#501-#514): `.murabahah`, `.mudharabah`,
    `.zakattani`, `.zakatternak`, `.zakatku`, `.wasiat`,
    `.qurban`, `.sedekahku`, `.investsyariah`, `.ribacek`,
    `.tabungankuliah`, `.nafkah`, `.biayasekolah`, grup
    `.arisan`, `.titipan` — lib `syariah.js` (`zakat.json`,
    `sedekah.json`, `investsyariah.json`, `arisan.json`,
    `titipan.json`)
  - Test: `devkit3` + `devkit3-commands`, `devkit4` +
    `devkit4-commands`, `rumah2` + `rumah2-commands`, `trip2` +
    `trip2-commands`, `game3` + `game3-commands`, `syariah` +
    `syariah-commands`
- [x] **Wave 5 — 60 fitur katalog sekaligus (PR #192)** — semuanya lokal:
  - Edukasi & bahasa (#346-#352): `.kbi`, `.jawabkbi`, `.latihaksara`,
    `.jawabaksara`, `.kamujawa`, `.kamussunda`, `.kamudll`,
    `.peribahasa2`, `.jawabperibahasa`, `.olim` — lib `edukasi.js`
  - Pelajaran & sains (#353-#359): `.ujian`, `.rumus`, `.fisika`,
    `.unsur`, `.planet`, `.sejarahid`, `.sejarahdunia` — lib
    `pelajaran.js`
  - Budaya & teks (#360-#365 #393-#395): `.provinsi`, `.slang`,
    `.gaya`, `.fabel`, `.tts`, `.jadwalpel`, `.adat`, `.rumahadat`,
    `.tradisi` — lib `budaya.js`
  - Sehat harian (#366-#372): `.logmakan`, `.lemak`, `.diabetes`,
    `.senam`, `.olahraga2`, `.sleeplog`, `.mpasi` — lib `sehat3.js`
  - Sehat keluarga (#373-#380): `.tumbuh`, `.menyusui`, `.camilan`,
    `.lambung`, `.mental`, `.stoprokok`, `.tekanan`, `.sanitasi` —
    lib `sehat4.js`
  - Islam fiqih (#381-#386): `.fiqih`, `.haji`, `.manasik`, `.wird`,
    `.juzamma`, `.tajwid` — lib `islam2.js`
  - Islam praktik (#387-#392): `.islamkuis`, `.jawabislam`,
    `.catatpuasa`, `.kurban`, `.sunnah`, `.mahfudzot`, `.makhraj` —
    lib `islam3.js` (`ibadah.json`)
  - Event komunitas (#396-#404 #406): `.rsvp`, `.polling`, `.ulang`,
    `.tamu`, `.undangan`, `.bagi`, `.undian`, `.kask`, `.pinjam`,
    `.pertumbuhan` — lib `event.js` (`event.json`)
  - Test: `edukasi` + `edukasi-commands`, `pelajaran` +
    `pelajaran-commands`, `budaya` + `budaya-commands`, `sehat3` +
    `sehat3-commands`, `sehat4`, `islam2` + `islam2-commands`,
    `islam3` + `islam3-commands`, `event` + `event-commands`
- [x] **Wave 4 — 56 fitur katalog sekaligus (PR #191)** — semuanya lokal:
  - Media visual (#277 #278 #279 #283 #284): `.feed`, `.banner`,
    `.batik`, `.logo`, `.sertifikatbatch` — lib `visual2.js`
  - Game grup (#285 #286 #288-#292): `.bahasa`, `.hewan`, `.liga`,
    `.streak`, `.skor`, `.catur`, `.duel` — lib `games-more3.js`
  - Devkit 2 (#280 #282 #293-#300): `.transpose`, `.srt`, `.jschema`,
    `.regex`, `.sql`, `.ua`, `.kontras`, `.dummy`, `.grafik`, `.mock`
    — lib `devkit2.js`
  - UMKM keuangan (#311 #312 #314 #315 #319 #320 #321): `.sahamtax`,
    `.polis`, `.pinjol`, `.kartuku`, `.crm`, `.loyal`, `.komisi` — lib
    `umkm2.js` (4 DB baru)
  - UMKM operasional (#316-#318 #322-#327): `.deskripsi`, `.ongkir`,
    `.komplain`, `.kontrak`, `.suratjalan`, `.bazar`, `.ramadan`,
    `.bundling`, `.retur` — lib `umkm3.js`
  - Organisasi (#328-#330 #333-#337): `.pitch`, `.swot`, `.kas`,
    `.formulirpdf`, `.notulen`, `.tugas`, `.prioritas`, `.lpj` — lib
    `orgkerja.js` (`orgkerja.json`)
  - Administrasi (#331 #332 #338-#345): `.kuasa`, `.izinsekolah`,
    `.nosurat`, `.arsip`, `.resign`, `.hadirpdf`, `.beritaacara`,
    `.klasifikasi`, `.inv`, `.memo`, `.dinas` — lib `administrasi.js`
    (`administrasi.json`)
  - Test: `visual2` + `visual2-commands`, `games-more3` +
    `games3-commands`, `devkit2`, `umkm2` + `umkm23-commands`,
    `umkm3`, `orgkerja` + `kerjakan-commands`, `administrasi` +
    `administrasi-commands`
- [x] **Wave 3 — 57 fitur katalog sekaligus (PR #190)** — semuanya lokal:
  - UMKM (#233-#244): `.reseller`, `.langganan`, `.caption`,
    `.namausaha`, `.katalogpdf`, `.posterdiskon`, `.cs`, `.konten`,
    `.sop`, `.walink`, `.bep`, `.emailb2b` — lib `umkm.js`
    (`umkm.json`)
  - Dana pribadi (#224 #225 #226 #227 #228 #229 #231 #232 #263):
    `.renovasi`, `.budget`, `.danadarurat`, `.asuransijiwa`,
    `.dendapajak`, `.kreditkartu`, `.nikah`, `.pensiun`, `.rumahbiaya`
    — lib `dana.js`
  - Investasi (#301-#310 #313): `.dividen`, `.sbn`, `.dca`, `.rr`,
    `.jurnal` (`trading-journal.json`), `.sizing`, `.emas`, `.lunasin`,
    `.inflasi`, `.networth`, `.kur` — lib `investasi.js`
  - Karier & edukasi (#245-#252): `.it`, `.tps`, `.toefl`, `.outline`,
    `.belajar`, `.jurusan`, `.wawancara`, `.motivasi`, `.rekomendasi`
    — lib `karier.js`
  - Sehat lanjutan (#253-#260): `.1rm`, `.tantangan`, `.mealkalori`,
    `.obat`, `.imtanak`, `.tidursehat`, `.alergi`, `.detak` — lib
    `sehat2.js`
  - Trip & properti (#261 #262 #264-#267 #269-#271 #275): `.servis`,
    `.inspeksi`, `.pindah`, `.rumahaman`, `.bahan`, `.itinerary`,
    `.packing`, `.liburan`, `.beacukai` — lib `trip.js`
  - Test: `umkm` + `umkm-commands`, `dana` + `dana-commands`,
    `investasi` + `investasi-commands`, `karier` + `karier-commands`,
    `sehat2` + `sehat2-commands`, `trip` + `trip-commands`
- [x] **Wave 2 — 45 fitur katalog sekaligus (PR #189)** — semuanya lokal:
  - Komunitas grup (#166 #172-#182): `.turnamen`, `.poin`, `.piket`,
    `.tiket`, `.kartu`, `.referral`, `.welcome`, `.pasif`, `.export`,
    `.backup`, `.aturan`, `.namagrup` — lib `komunitas.js`
    (`komunitas.json`), gate grup premium
  - Devkit (#184 #185 #186 #187 #188 #189 #190 #191 #192 #193 #194
    #195 #197): `.urlenc`, `.urldec`, `.jwt`, `.cron`, `.http`, `.ts`,
    `.uuid`, `.pw`, `.warna`, `.char`, `.entity`, `.minify`, `.commit`,
    `.subnet`, `.readme` — lib `devkit.js`
  - Rumah & dapur (#211-#220): `.dapur`, `.belanja`, `.meal`, `.masak`,
    `.katering`, `.simpan`, `.tanam`, `.hama`, `.pakan`, `.akua` — lib
    `rumah.js` (`dapur.json`, `belanja.json`)
  - Game & hiburan (#162 #287 #495 #497 #167 #405): `.lagu`,
    `.scatter`, `.bingo`, `.terkap`, `.pixel`, `.countdown` — lib
    `games-more2.js`
  - Harian (#199 #201 #208 #209 #210): `.kendaraan`, `.perjalanan`,
    `.karbon`, `.listrik`, `.tagihan`, `.bbm` — lib `harian.js`
  - Test: `komunitas` + `komunitas-commands`, `devkit` +
    `devkit-commands`, `rumah` + `rumah-commands`, `games-more2` +
    `games2-commands`, `harian` + `harian-commands`
- [x] **Wave 1 — 40 fitur katalog sekaligus (PR #188)** — semuanya lokal,
  gate premium user (`utility.js`) atau grup premium (`group.js`):
  - Dokumen (#88 #89 #92 #53 #74): `.mdhtml`, `.suratl`, `.suratu`,
    `.penawaran`, `.invoice` (+ kwitansi LUNAS), `.kpr` — lib
    `md-html.js`, `surat-advance.js`, `invoice-pdf.js`, `kpr.js`
  - Media (#144 #22 #145 #153 #146 #24 #155 #149): `.efek`, `.meme`,
    `.kolase`, `.wallpaper`, `.thumbnail`, `.qr` (diupgrade lokal
    bwip-js), `.qrlogo`, `.qrdecode`, `.sticker2` — lib `media-studio.js`,
    `qr-studio.js`, `sticker-gif.js`
  - Toko grup (#76 #77 #78 #79 #85): `.jual`, `.stok`, `.orderan`,
    `.kupon`, `.iuran` — lib `toko.js` + 5 DB baru di `paths.js`,
    gate grup premium, mutasi admin
  - Game (#156 #157 #163 #168): `.wordle`, `.hangman`, `.kilat`,
    `.ular` — lib `games-more.js`, state per chat
  - Kuis (#159 #160 #161 #164 #165): `.kuis bendera|ibukota|sejarah|
    sains|harga` + `.jawab` — lib `kuis.js` (bank 100+ soal faktual)
  - Ibadah (#122 #124 #126 #130 #123): `.ibadah`, `.asmaulhusna`,
    `.kisah`, `.doasholat`, `.doa` — lib `islam-kit.js` (99 nama,
    13 kisah, ayat kursi lengkap)
  - Data (#114 #115 #118 #58): `.gizi`, `.gizihitung`, `.p3k`,
    `.olahraga`, `.kamus` — lib `sehat-data.js`, `kamus-daerah.js`
  - Util (#45 #90 #102): `.cekweb`, `.nik`, `.aksara bali|lontara` —
    lib `uptime-check.js`, `nik-wilayah.js`, `aksara-lain.js`
  - Test: `dokumen-commands`, `media-commands`, `dokumen-ekstra`,
    `media-studio`, `toko-commands`, `toko`, `games-more`,
    `game-islam-util-commands`, `kuis`, `kuis-commands`, `islam-kit`,
    `sehat-data`, `sehat-commands`, `util-ekstra`, `kuis.test`
- [x] **Pencatat utang/piutang (`.utang`, `.piutang`)** — #75 di katalog
  - Command: `.utang tambah <jumlah> <nama> [tempo hari]`, `.utang lunas <id>`, `.utang hapus <id|semua>`, `.utang` (rekap); alias `.piutang`
  - Lokasi: `src/lib/utang.js`, `src/paths.js` (`UTANG_DB`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: per pengguna di `data/utang.json` via JsonStore (aman restart); jenis utang/piutang, tempo 0-3650 hari, maks 30 aktif; rekap total + deteksi jatuh tempo
  - Test: `test/unit/utang-fidyah.test.js` (7 test gabungan fidyah/puasa)
- [x] **Fidyah & qadha puasa (`.fidyah`, `.qadha`)** — #127 di katalog
  - Command: `.fidyah <hari> [harga_beras_kg]`, `.qadha <hari>`
  - Lokasi: `src/lib/fidyah-puasa.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: takaran beras 2,5 kg/hari, harga default 12.000/kg (bisa kustom 1.000-1 jt), total + alternatif uang; disclaimer fiqih umum
  - Test: `test/unit/utang-fidyah.test.js`
- [x] **Kalender puasa sunnah (`.puasa`)** — #128 di katalog
  - Command: `.puasa [1-365 hari]` (default 60)
  - Lokasi: `src/lib/fidyah-puasa.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: Hijriah Umm al-Qura via Intl — Ayyamul Bidh (13-15), Tarwiyah/Arafah (Dzulhijjah), Tasu'a/Asyura (Muharram), Senin/Kamis otomatis
  - Test: `test/unit/utang-fidyah.test.js`
- [x] **Label harga & barcode produk (`.barcode`, `.label`)** — #54 di katalog
  - Command: `.barcode <kode>`, `.label <nama> | <harga> | <kode> [| toko]`
  - Lokasi: `src/lib/label-harga.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: barcode CODE128 via bwip-js (maks 40 karakter ASCII); label 600×360 via sharp (header toko, nama, harga merah, barcode); kirim PNG
  - Test: `test/unit/tools-ekstra.test.js` (8 test gabungan 4 toolkit)
- [x] **Generator CV PDF (`.cv`)** — #91 di katalog
  - Command: `.cv nama | posisi | kontak | ringkasan | pengalaman1;pengalaman2 | pendidikan | skill1,skill2`
  - Lokasi: `src/lib/cv-pdf.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: pdf-lib A4 satu halaman ATS-friendly (Helvetica, aksen amber, bungkus teks otomatis, 8 pengalaman maks); kirim dokumen PDF
  - Test: `test/unit/tools-ekstra.test.js`
- [x] **Konverter charset/encoding (`.charset`)** — #196 di katalog
  - Command: `.charset <teks>` (semua encoding), `.charset decode <hex|latin1|base64|codepoint> <data>`
  - Lokasi: `src/lib/charset-convert.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: Buffer Node lokal — utf8/latin1/hex/base64/codepoint dua arah, validasi HEX & codepoint; batas 200 karakter
  - Test: `test/unit/tools-ekstra.test.js`
- [x] **Konverter JSON ↔ YAML (`.yaml`, `.toyaml`)** — #183 di katalog
  - Command: `.yaml <yaml>` → JSON, `.toyaml <json>` → YAML
  - Lokasi: `src/lib/yaml-convert.js` (paket `yaml`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: parse/stringify paket yaml lokal; validasi ketat; batas 10.000 karakter; output blok kode
  - Test: `test/unit/tools-ekstra.test.js`
- [x] **Latihan pernapasan/relaksasi (`.napas`)** — #117 di katalog
  - Command: `.napas tenang|478|relax|energik`, `.napas list` (alias kotak/tidur/relaksasi)
  - Lokasi: `src/lib/napas.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: panduan teks 4 pola dengan hitungan detik per tahap + jumlah ronde; disclaimer edukasi ringan bukan terapi medis
  - Test: `test/unit/napas.test.js` (4 test)
- [x] **Dompet keuangan pribadi (`.dompet`, `.keuangan`)** — #71 di katalog
  - Command: `.dompet masuk|keluar <jumlah> [kategori] [catatan]`, `.dompet laporan`, `.dompet reset`, `.dompet bantuan`
  - Lokasi: `src/lib/dompet.js`, `src/paths.js` (`DOMPET_DB`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: per pengguna di `data/dompet.json` via JsonStore (aman restart); kategori makan/transport/belanja/tagihan/hiburan/lain; laporan saldo + rekap kategori bulan WIB + 5 mutasi terakhir (maks 50 tx)
  - Test: `test/unit/dompet.test.js` (6 test)
- [x] **Pengingat minum air/obat & kontrol kesehatan (`.ingat`, `.pengingat`)** — #110 & #120 di katalog
  - Command: `.ingat <menit> <teks>`, `.ingat ulang <menit> <teks>`, `.ingat air|obat|kontrol [menit]`, `.ingat list`, `.ingat hapus <id|semua>`
  - Lokasi: `src/lib/pengingat.js`, `src/paths.js` (`REMINDERS_DB`), `src/commands/utility.js`, tick eksekusi di `src/index.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: tersimpan di `data/reminders.json` via JsonStore (aman restart); interval 1-10080 menit; sekali jalan atau berulang; maks 10 per chat; dieksekusi tick 60 detik index.js lewat `runDuePengingat()`
  - Test: `test/unit/pengingat-mood.test.js` (7 test gabungan dengan .mood)
- [x] **Mood tracker (`.mood`)** — #116 di katalog
  - Command: `.mood <1-5> [catatan]` (timpa catatan hari sama), `.mood status [1-30 hari]`
  - Lokasi: `src/lib/mood.js`, `src/paths.js` (`MOOD_DB`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: tersimpan di `data/mood.json` (maks 90 hari); ringkasan 7 hari default, rata-rata, streak baik (level ≥4), tanggal WIB
  - Test: `test/unit/pengingat-mood.test.js`
- [x] **Pencatat target tabungan (`.tabungan`, `.nabung`)** — #82 di katalog
  - Command: `.tabungan mulai <target> [nama]`, `.tabungan set <jumlah> [catatan]`, `.tabungan tarik <jumlah> [catatan]`, `.tabungan status`, `.tabungan reset`; alias `.nabung`
  - Lokasi: `src/lib/tabungan.js`, `src/paths.js` (`TABUNGAN_DB`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: per pengguna tersimpan di `data/tabungan.json` via JsonStore (aman restart); target 10.000-100 jt; progress bar persen, sisa, mutasi 3 terakhir
  - Test: `test/unit/tabungan.test.js` (5 test)
- [x] **Palet warna dari gambar (`.palet`)** — #143 di katalog
  - Command: kirim/quote gambar lalu `.palet [3-8]` (default 5)
  - Lokasi: `src/lib/palet-warna.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: sharp sampling 64×64 raw RGB, kuantisasi bucket 32-step, rata-rata per bucket, porsi persen; output hex + rgb
  - Test: `test/unit/palet-warna.test.js` (5 test)
- [x] **Tic-tac-toe lawan bot (`.ttt`, `.tictactoe`)** — #158 di katalog
  - Command: `.ttt mulai`, `.ttt <1-9>`, `.ttt stop`; alias `.tictactoe`
  - Lokasi: `src/lib/tictactoe.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: minimax penuh (bot tak terkalahkan, tie-break posisi terkecil), sesi per chat TTL 10 menit, kemenangan baris/kolom/diagonal + seri
  - Test: `test/unit/tictactoe.test.js` (6 test)
- [x] **Konversi CSV → JSON/tabel (`.csv`)** — #87 di katalog
  - Command: `.csv <data csv>` — baris pertama jadi header
  - Lokasi: `src/lib/csv-json.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: parser CSV lokal (kutip ganda, koma di dalam kutip, pemisah ,/;); output tabel markdown + preview JSON; batas 50 baris / 20 kolom / 10.000 karakter
  - Test: `test/unit/csv-sitasi.test.js` (8 test gabungan dengan .sitasi)
- [x] **Pembuat sitasi/daftar pustaka (`.sitasi`, `.kutip`)** — #107 di katalog (alternatif manual, tanpa DOI lookup)
  - Command: `.sitasi apa|mla|chicago <penulis> | <tahun> | <judul> | <sumber>`, tanpa jenis = ketiga gaya; `.sitasi list`
  - Lokasi: `src/lib/sitasi.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: template APA 7 / MLA 9 / Chicago 17 lokal; nama dibalik otomatis + inisial (APA); field maks 120 karakter; validasi field wajib
  - Test: `test/unit/csv-sitasi.test.js`
- [x] **Kalkulator PPh/PPN/THR prorata (`.hitung`)** — #80 di katalog
  - Command: `.hitung ppn <harga> [persen]`, `.hitung pph <bruto_setahun>`, `.hitung thr <gaji> <masa_kerja>`
  - Lokasi: `src/lib/premium-calc.js` (`ppn`, `pph21`, `thrProrata`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (mengikuti pola `.hitung` premium)
  - Data: PPN default 11% (UU HPP); PPh 21 progresif artikel 17 (5/15/25/30/35%) dengan rincian per lapisan; THR prorata = gaji × masa kerja / 12; disclaimer edukasi bukan pajak resmi
  - Test: `test/unit/premium-calc.test.js` (14 test total, +2 baru)
- [x] **Gambar ke ASCII art (`.ascii`)** — #154 di katalog
  - Command: kirim/quote gambar lalu `.ascii [lebar 16-100]`, `.ascii invert`; bantuan `.ascii bantuan`
  - Lokasi: `src/lib/ascii-art.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: sharp grayscale + resize inside, mapping 10 karakter gelap→terang (`@#%*+=-:. `), invert opsional; hasil dikirim sebagai blok monospace
  - Test: `test/unit/ascii-art.test.js` (4 test)
- [x] **Dzikir/tasbih counter (`.dzikir`, `.tasbih`)** — #129 di katalog
  - Command: `.dzikir` (tambah 1), `.dzikir <n>`, `.dzikir mulai [target 1-1000] [zikir]`, `.dzikir kurang [n]`, `.dzikir reset`, `.dzikir status`; alias `.tasbih`
  - Lokasi: `src/lib/dzikir.js`, `src/paths.js` (`DZIKIR_DB`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: per pengguna tersimpan di `data/dzikir.json` via JsonStore (aman restart); target default 33 (maks 1000), progress bar, total sepanjang masa
  - Test: `test/unit/dzikir.test.js` (5 test)
- [x] **Kartu ucapan/poster/sertifikat generator (`.kartu`)** — #52 di katalog
  - Command: `.kartu ucapan <teks>`, `.kartu poster <teks> | <atribusi>`, `.kartu sertifikat <nama> | <deskripsi>`, `.kartu list`; alias langsung `.poster`, `.sertifikat`
  - Lokasi: `src/lib/kartu.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: SVG 1080×1080 latar solid navy + aksen amber (tanpa gradasi), teks dibungkus otomatis (maks 220 karakter, sub 80), escape XML; render PNG via sharp
  - Test: `test/unit/kartu.test.js` (6 test)
- [x] **Pembuat tabel rundown acara (`.rundown`)** — #94 di katalog
  - Command: `.rundown "09:00-09:30 Pembukaan" | "09:30-10:30 Materi"`, `judul: Nama |` opsional; alias `.acara`
  - Lokasi: `src/lib/rundown.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: parsing lokal sesi "jam mulai[-jam selesai] judul", durasi otomatis (jam 24-jam, titik/d titik dua diterima), total durasi terjadwal, maks 20 sesi/judul 60 karakter
  - Test: `test/unit/rundown-surat.test.js` (7 test gabungan dengan .surat)
- [x] **Template surat perjanjian/sewa/kuasa (`.surat`)** — #93 di katalog
  - Command: `.surat <jenis> <nama> [| pihak kedua]`, `.surat list`; jenis perjanjian/sewa/kuasa
  - Lokasi: `src/lib/surat.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: template tanam 3 jenis dengan tanggal WIB otomatis, pihak kedua opsional; nama maks 40 karakter; disclaimer bukan nasihat hukum
  - Test: `test/unit/rundown-surat.test.js`
- [x] **Kalkulator keuangan tambahan: split bill, HPP & margin, investasi majemuk (`.hitung`)** — #72, #73, #81 di katalog
  - Command: `.hitung splitbill <total> <orang> [pembulatan]`, `.hitung hpp <modal/unit> <biaya/unit> [margin%]`, `.hitung investasi <awal> <bulanan> <bunga%> <bulan>`
  - Lokasi: `src/lib/premium-calc.js` (`splitBill`, `hppMargin`, `investasiMajemuk`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (mengikuti pola `.hitung` premium)
  - Data: split bill pembulatan ke atas + selisih kumpulan; HPP = modal + biaya, harga jual dibulatkan ke atas; investasi bunga majemuk bulanan + tabel checkpoint; edukasi keuangan
  - Test: `test/unit/premium-calc.test.js` (12 test total, +4 baru)
- [x] **Toolkit gambar (`.gambar`, `.imgtool`)** — #50 di katalog
  - Command: `.gambar resize <lebar> [tinggi]`, `.gambar crop <lebar> <tinggi>`, `.gambar compress [kualitas 10-95]`, `.gambar watermark <teks>`, `.gambar convert jpeg|png|webp` (kirim/quote gambar dulu)
  - Lokasi: `src/lib/image-tool.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: sharp lokal — resize inside/cover (maks 3000 px), crop center, JPEG mozjpeg, watermark SVG kiri bawah (maks 60 karakter, escape XML), convert jpeg/png/webp
  - Test: `test/unit/image-tool.test.js` (8 test)
- [x] **Toolkit PDF (`.pdf`)** — #51 di katalog
  - Command: `.pdf info`, `.pdf split`, `.pdf compress` (kirim/quote PDF), `.pdf merge`, `.pdf list`, `.pdf clear`
  - Lokasi: `src/lib/pdf-tool.js`, `src/commands/utility.js`, hook cache di `src/handler.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: pdf-lib lokal — merge 2-5 PDF, split per halaman (maks 20), kompres ulang object streams, info halaman/judul/penulis; cache dokumen per chat maks 5 file TTL 30 menit; split/compress kirim ulang dokumen
  - Test: `test/unit/pdf-tool.test.js` (8 test)
- [x] **Word counter & keterbacaan (`.wordcount`, `.hitungkata`)** — #55 di katalog
  - Command: `.wordcount <teks>`, reply pesan lalu `.wordcount`; alias `.hitungkata`; batas 12000 karakter
  - Lokasi: `src/lib/wordcount.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: statistik lokal (kata/karakter/kalimat/paragraf/unik/terpanjang/top 5 kata, stopword difilter); estimasi baca 200 kata/menit; keterbacaan heuristik 🟢🟡🔴 dari rata kata/kalimat
  - Test: `test/unit/wordcount.test.js` (5 test)
- [x] **Ringkasan materi pelajaran (`.materi`, `.pelajaran`)** — #100 di katalog
  - Command: `.materi <topik|nomor>`, `.materi list`, `.materi bantuan`; alias `.pelajaran`
  - Lokasi: `src/lib/materi.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: bank tanam 10 topik (IPA, IPS, Matematika, Bahasa) berisi 4-5 poin rangkuman bernomor; disclaimer pelajari buku untuk detail
  - Test: `test/unit/materi.test.js` (5 test)
- [x] **Dongeng anak (`.dongeng`, `.cerita`)** — #99 di katalog
  - Command: `.dongeng list`, `.dongeng <judul|nomor>`, `.dongeng acak`, `.dongeng lanjut`, `.dongeng stop`; alias `.cerita`
  - Lokasi: `src/lib/dongeng.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: bank tanam 6 dongeng (Kancil dan Buaya, Semut dan Merpati, Timun Mas, Danau Toba, Malin Kundang, Semut Berpunggung Sempit) 3 bagian per cerita; sesi baca per chat TTL 30 menit, kirim bertahap per bagian
  - Test: `test/unit/dongeng.test.js` (6 test)
- [x] **Cek ejaan & kata baku (`.ejaan`, `.baku`)** — #95 di katalog (alternatif bank tanam EYD, tanpa scrape)
  - Command: `.ejaan <teks>`, reply pesan lalu `.ejaan`; alias `.baku`; batas 1000 karakter
  - Lokasi: `src/lib/ejaan.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: bank tanam 60+ pasangan nonbaku → baku (apotik, resiko, ijin, dimana, kerjasama, dst); deteksi kata tunggal & gabungan dua kata; perbaikan mempertahankan huruf kapital awal; disclaimer KBBI
  - Test: `test/unit/ejaan.test.js` (5 test)
- [x] **Kamus sinonim & antonim (`.sinonim`, `.antonim`, `.tesaurus`)** — #56 di katalog (alternatif bank tanam, tanpa scrape KBBI)
  - Command: `.sinonim <kata>`, `.antonim <kata>`, `.tesaurus <kata>`; batas 40 karakter
  - Lokasi: `src/lib/tesaurus.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: bank tanam 40 kata umum (sinonim + antonim + contoh); pencarian lewat kata, sinonim, atau antonim; saran kata huruf-awal sama saat tidak ditemukan; disclaimer cek KBBI
  - Test: `test/unit/tesaurus.test.js` (6 test)
- [x] **Bank soal latihan sekolah (`.soal`, `.latihan`)** — #96 di katalog
  - Command: `.soal`, `.soal <jenjang> [mapel]`, `.soal jawab <A-D|teks>`, `.soal batal`, `.soal list`, `.soal bantuan`; alias `.latihan`
  - Lokasi: `src/lib/soal.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: data tanam 28 soal pilihan ganda (SD/SMP/SMA × matematika/ipa/ips/bahasa) dengan kunci + penjelasan; sesi per chat TTL 10 menit; jawaban diterima huruf/angka/teks opsi
  - Test: `test/unit/soal.test.js` (6 test)
- [x] **Transliterasi Latin → Hijaiyah (`.hijaiyah`)** — #101 di katalog
  - Command: `.hijaiyah <teks>`, `.hijaiyah peta`, `.hijaiyah bantuan`; alias `.arab`
  - Lokasi: `src/lib/hijaiyah.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: peta huruf Arab lokal — harakat fathah/kasrah/dhammah, sukun konsonan akhir, digraf kh/sy/ng/ny (خ ش ڭ ڽ), p/g/v (پ غ ڤ), angka Arab-Indi ٠-٩; batas 300 karakter; disclaimer ejaan bervariasi
  - Test: `test/unit/hijaiyah.test.js` (6 test)
- [x] **Timer Pomodoro & stopwatch (`.pomodoro`, `.stopwatch`)** — #106 di katalog
  - Command: `.pomodoro mulai [fokus] [istirahat]`, `.pomodoro status`, `.pomodoro stop`; `.stopwatch mulai/status/stop/batal`
  - Lokasi: `src/lib/pomodoro.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: sesi di memori per chat (pomodoro & stopwatch terpisah); fase pomodoro maju otomatis fokus → istirahat → selesai lalu sesi dihapus; rentang fokus 1-120, istirahat 1-30 menit; formatDurasi jam/menit/detik
  - Test: `test/unit/pomodoro.test.js` (7 test)
- [x] **Eksperimen sains anak (`.sains`)** — #105 di katalog
  - Command: `.sains`, `.sains <kategori>`, `.sains list`, `.sains bantuan`; alias `.eksperimen`
  - Lokasi: `src/lib/sains-anak.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: data tanam 8 eksperimen (fisika, kimia, biologi, udara & cuaca — 2 per kategori) dengan bahan rumah, langkah bernomor, penjelasan sains, dan catatan aman; tanpa jaringan
  - Test: `test/unit/sains-anak.test.js` (5 test)
- [x] **Jadwal imunisasi anak (`.imunisasi`, `.vaksin`)** — #113 di katalog
  - Command: `.imunisasi <tanggal lahir anak>`; alias `.vaksin`
  - Lokasi: `src/lib/imunisasi.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: data tanam 6 tahap (lahir: HB-0/BCG; 2-4 bulan: HB, Polio, DPT-HB-Hib, PCV, Rotavirus; 9 & 18 bulan: Campak/MR); tanggal target = lahir + n bulan kalender (clamp akhir bulan); status ✅/⬜ per tanggal; disclaimer puskesmas/posyandu
  - Test: `test/unit/imunisasi.test.js` (5 test)
- [x] **Kalkulator masa subur & kehamilan (`.subur`, `.kehamilan`)** — #112 di katalog
  - Command: `.subur <hpht> [siklus 20-45]`, `.kehamilan <hpht>`, `.subur kehamilan <hpht>`; alias `.masasubur`
  - Lokasi: `src/lib/subur.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: kalender lokal — ovulasi = siklus − 14 hari luteal, jendela subur 7 hari, haid berikutnya; HPL Naegele 280 hari, usia kandungan minggu/hari, trimester 1-3; HPHT masa depan ditolak; disclaimer edukasi
  - Test: `test/unit/subur.test.js` (5 test)
- [x] **Kategori tekanan darah (`.tensi`)** — #111 di katalog
  - Command: `.tensi <sistolik>/<diastolik> [nadi]`; alias `.tekanandarah`
  - Lokasi: `src/lib/tekanan-darah.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: klasifikasi lokal 5 kategori (normal, elevated, stage 1-2, krisis) dari nilai tertinggi sistolik/diastolik; validasi rentang 50-300/30-200 mmHg dan nadi 20-250 bpm; disclaimer bukan diagnosis
  - Test: `test/unit/tekanan-darah.test.js` (4 test)
- [x] **Kebutuhan air & tidur harian (`.air`, `.tidur`)** — #109 di katalog
  - Command: `.air <berat kg> [aktivitas]`, `.tidur <umur>`; alias `.hidrasi`, `.minum`, `.jamtidur`
  - Lokasi: `src/lib/air-tidur.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: rumus lokal ±33 ml/kg + bonus aktivitas (0–1.000 ml, pembulatan 50 ml, gelas @250 ml); rekomendasi tidur 6 kelompok umur (balita–lansia); disclaimer edukasi
  - Test: `test/unit/air-tidur.test.js` (5 test)
- [x] **Kalkulator kalori/TDEE & target berat (`.kalori`, `.tdee`, `.bmr`)** — #108 di katalog
  - Command: `.kalori bmr <berat> <tinggi> <umur> <l|p>`, `.kalori tdee ... <aktivitas>`, `.kalori target ... <turun|tetap|naik>`; alias `.bmr`, `.tdee`
  - Lokasi: `src/lib/kalori.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: rumus Mifflin-St Jeor lokal; 5 faktor aktivitas (1,2–1,9); target turun −500/tetap 0/naik +300 kalori dengan estimasi kg/minggu; peringatan di bawah batas aman (1.500 l / 1.200 p); disclaimer edukasi
  - Test: `test/unit/kalori.test.js` (7 test)
- [x] **Generator nama bayi & arti (`.namabayi`)** — #104 di katalog
  - Command: `.namabayi` (5 nama acak), `.namabayi l|p [awalan] [1-10]`, `.namabayi cari <kata>`, `.namabayi bantuan`; alias `.babyname`
  - Lokasi: `src/lib/nama-bayi.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: data tanam 80 nama (40 laki-laki + 40 perempuan) dengan arti; filter gender & awalan, acak tanpa duplikat (maks 10), cari nama/arti multi-kata; tanpa jaringan
  - Test: `test/unit/nama-bayi.test.js` (7 test)
- [x] **Kamus peribahasa & ungkapan (`.peribahasa`, `.pepatah`, `.ungkapan`)** — #103 di katalog
  - Command: `.peribahasa` (harian WIB), `.peribahasa harian`, `.peribahasa acak [peribahasa|ungkapan]`, `.peribahasa <kata kunci>`, `.peribahasa list [halaman]`, `.peribahasa bantuan`; alias `.pepatah`, `.ungkapan`
  - Lokasi: `src/lib/peribahasa.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: data tanam 65 entri (51 peribahasa + 14 ungkapan) dengan arti; cari teks/arti multi-kata; harian deterministik tanggal WIB; daftar 8 entri/halaman; tanpa jaringan
  - Test: `test/unit/peribahasa.test.js` (8 test)
- [x] **Generator pantun & puisi lokal (`.pantun`, `.puisi`)** — #98 di katalog
  - Command: `.pantun [tema] [1-5]`, `.pantun acak [1-5]`, `.pantun list`, `.pantun bantuan`, `.pantun puisi [tema]`, `.puisi [tema]`, `.puisi list`; alias `.sajak`
  - Lokasi: `src/lib/pantun.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: template lokal 6 tema (cinta, persahabatan, sekolah, alam, lucu, nasihat); 4 paket rima pantun (ai-an, ang-i, u-a, ar-a) dengan sampiran & isi terpisah; 2 puisi 4 baris per tema; tanpa jaringan; batch maks 5
  - Test: `test/unit/pantun.test.js` (7 test)
- [x] **Ringkasan teks panjang heuristik (`.ringkas`)** — #48 di katalog
  - Command: `.ringkas [1-10] <teks>` (default 3 kalimat); alias `.ringkasan`, `.rangkum`, `.summarize`; bisa reply pesan panjang
  - Lokasi: `src/lib/summarize.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: heuristik ekstraktif lokal (frekuensi kata kunci + stopword Indonesia, tanpa jaringan); batas input 12.000 karakter, ringkasan maks 600 karakter
  - Test: `test/unit/summarize.test.js` (6 test)
- [x] **Transliterasi aksara Jawa/Sunda (`.aksara`)** — #57 di katalog
  - Command: `.aksara jawa <teks>`, `.aksara sunda <teks>`, `.aksara <teks>` (default Jawa), `.aksara peta [jawa|sunda]`, `.aksara bantuan`; alias `.jawa`, `.sunda`; teks aksara yang dikirim otomatis dibaca jadi Latin
  - Lokasi: `src/lib/aksara.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: peta karakter Unicode Javanese & Sundanese lokal; suku kata + sandhangan vokal + pangkon/pamaaeh + tanda final ng/r/h + angka; dua arah (auto-deteksi blok Unicode)
  - Test: `test/unit/aksara.test.js` (8 test)
- [x] **Trivia & fakta harian + kuis (`.trivia`, `.kuis`)** — #30 di katalog
  - Command: `.trivia` (fakta harian WIB), `.trivia <kategori>`, `.trivia acak [kategori]`, `.trivia list`, `.trivia kuis [kategori]`, `.trivia jawab <A-D|teks>`, `.trivia batal`; alias `.fakta`, `.tahukah`, `.kuis`
  - Lokasi: `src/lib/trivia.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: bank lokal 6 kategori (30 fakta, 24 kuis pilihan ganda); sesi kuis per chat di memori TTL 10 menit; tanpa jaringan
  - Test: `test/unit/trivia.test.js` (8 test)
- [x] **Tools teks: JSON, diff, regex, markdown, case (`.json`, `.diff`, `.regex`, `.md`, `.case`)** — #27 di katalog
  - Command: `.json [min] <json>`, `.diff <lama> | <baru>`, `.regex /pola/flags <teks>` / `<pola> | <teks>`, `.md <markdown>`, `.case <mode> <teks>`; alias `.markdown`, `.upper`, `.lower`, `.judul`, `.title`, `.sentence`, `.snake`, `.kebab`, `.camel`, `.pascal`, `.toggle`
  - Lokasi: `src/lib/text-tools.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: murni lokal (tanpa jaringan); diff LCS per baris (cap 400 baris), regex cap 50 match, bisa ambil teks dari reply
  - Test: `test/unit/text-tools.test.js` (9 test)
- [x] **Shared blacklist antar grup (`.blacklist`)** — #67 di katalog
  - Command: `.blacklist` (status), `.blacklist on|off`, `.blacklist add <tag/reply/nomor> [alasan]`, `.blacklist del|cek <target>`, `.blacklist list` (alias `.sblacklist`)
  - Lokasi: `src/lib/shared-blacklist.js`, `src/lib/groups.js`, `src/commands/group.js`, hook di `src/handler.js`
  - Gate: grup premium/organisasi (`isPremiumGroup` / `ctx.organization`), kelola khusus admin; member terdaftar diblokir di grup opt-in (admin & owner dikecualikan)
  - Data: `data/shared-blacklist.json` (cap 500, upsert per JID, normalisasi 08… → 62…); opt-in `sharedBlacklist` di `groups.json` (ikut backup/restore)
  - Test: `test/unit/shared-blacklist.test.js` (6 test)
- [x] **Weton, kecocokan & primbon (`.primbon`, `.kecocokan`)** — #70 di katalog
  - Command: `.primbon` (hari ini WIB), `.primbon <tanggal|nama weton>`, `.primbon cocok <p1> | <p2>`, `.kecocokan <tgl1> <tgl2>` / `<weton1> | <weton2>`
  - Lokasi: `src/lib/calendar-id.js` (`parseWetonInput`, `WETON_COCOK`, `cekKecocokan`), `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: neptu hari/pasaran + 7 kategori kecocokan (jumlah neptu bagi 7) di data tanam; disclaimer budaya
  - Test: `test/unit/primbon.test.js` (5 test)
- [x] **Quote & kata mutiara harian (`.quote`)** — #69 di katalog
  - Command: `.quote`, `.quote <kategori>`, `.quote acak [kategori]`, `.quote list`; alias `.qotd`, `.kata`, `.katamutiara`
  - Lokasi: `src/lib/quotes.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: bank lokal 7 kategori (42 quote) di `src/lib/quotes.js`; quote harian deterministik dari tanggal WIB, tanpa jaringan
  - Test: `test/unit/quotes.test.js` (6 test)
- [x] **Kalender Hijriah/Jawa/weton + libur nasional + umur (`.kalender`)** — #26 di katalog
  - Command: `.kalender` (hari ini WIB), `.kalender <tanggal>` (DD-MM-YYYY / YYYY-MM-DD), `.kalender libur [tahun]`, `.kalender umur <tanggal lahir>`; alias `.tanggal`, `.weton`, `.hijriah`, `.libur`, `.umur`
  - Lokasi: `src/lib/calendar-id.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: Hijriah via `Intl islamic-umalqura`; kalender Jawa = Hijriah + 512 tahun; weton + neptu berjangkar 17 Agustus 1945 (Jumat Legi); libur nasional data tanam 2026–2027 di `HOLIDAYS` (perbarui tahunan)
  - Test: `test/unit/calendar-id.test.js` (7 test)
- [x] **Zona waktu & waktu dunia (`.zona`)** — #68 di katalog
  - Command: `.zona` (WIB/WITA/WIT + UTC), `.zona dunia`, `.zona <kota|negara|IANA|offset>` (mis. `.zona Tokyo`, `.zona +8`, `.zona new york`)
  - Lokasi: `src/lib/timezone.js`, `src/commands/utility.js`
  - Gate: pengguna premium/owner (`isPremium || isOwner`)
  - Data: statis + `Intl` lokal (alias kota/negara, `Etc/GMT` untuk offset), tanpa jaringan
  - Test: `test/unit/timezone.test.js` (6 test)
- [x] **Formulir pendaftaran via chat / wizard (`.form`)** — #63 di katalog
  - Command: `.form buat <judul> | <tanya 1> | <tanya 2>`, `.form isi`, `.form batal`, `.form lihat|buka|tutup|hasil|hapus` (alias `.formulir`)
  - Lokasi: `src/lib/groups.js` (`sanitizeForm`), `src/lib/forms.js` (wizard sesi 5 menit), `src/commands/group.js`, hook di `src/handler.js`
  - Gate: grup premium (`isPremiumGroup`); buat/kelola khusus admin, isi bebas member
  - Data: `form { title, fields, open, responses }` di `groups.json` (maks 8 pertanyaan, 200 pendaftar, dedupe per JID)
  - Test: `test/unit/form.test.js` (4 test)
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
  - Test: `test/unit/faq.test.js` (6 test), PR #138
- [x] **Katalog produk & pesanan (`.katalog`, `.order`)** — #66 di katalog
  - Command: `.katalog add|del|list|clear`, `.order <id> <jumlah> [catatan]`, `.order list|done|cancel`
  - Lokasi: `src/lib/groups.js`, `src/lib/shop.js`, `src/commands/group.js`
  - Gate: katalog admin + grup premium; pesan/lihat sendiri bebas member grup premium; daftar & status admin
  - Data: `catalog { items }` di `groups.json` (cap 50, ikut backup/restore); pesanan di `data/shop-orders.json` (runtime, cap 500)
  - Test: `test/unit/katalog.test.js` (6 test), PR #140
- [x] **Absensi event via kode (`.absen`, `.hadir`)** — #62 di katalog
  - Command: `.absen buka <kode> <durasi> <judul>`, `.absen hadir <kode>` / `.absen <kode>` / `.hadir <kode>`, `.absen rekap`, `.absen tutup`, `.absen` (status)
  - Lokasi: `src/lib/attendance.js`, `src/lib/groups.js`, `src/commands/group.js`
  - Gate: grup premium (`isPremiumGroup`); buka/tutup/rekap khusus admin
  - Data: `attendance` di `groups.json` (satu sesi aktif, hadir unik per JID, cap 500)
  - Test: `test/unit/absen.test.js` (5 test)
- [x] **Statistik chat grup lanjutan (`.statistik`)** — #60 di katalog
  - Command: `.statistik [1-30 hari]` — total pesan, member aktif, jam aktif WIB, top pengirim, kata populer
  - Lokasi: `src/lib/chat-stats.js`, hook di `src/handler.js`, command di `src/commands/group.js`, sweep di `src/index.js`
  - Gate: admin grup + grup premium (`isPremiumGroup` / organisasi)
  - Data: `data/chat-stats.json` (lokal, tanpa isi pesan, retensi 30 hari)
  - Test: `test/unit/chat-stats.test.js` (5 test)
- [x] **Word cloud & laporan mingguan (`.wordcloud`, `.laporan`)** — #61 di katalog
  - Command: `.wordcloud [1-30 hari]` (alias `.wc`) mengirim PNG word cloud; `.laporan [1-30 hari]` merangkum pesan, join/keluar, insiden, command, jam aktif, pengirim teratas, kata populer
  - Lokasi: `src/lib/wordcloud.js`, `src/lib/chat-stats.js` (`weeklyReport`), `src/commands/group.js`
  - Gate: admin grup + grup premium (`isPremiumGroup` / organisasi)
  - Data: membaca `data/chat-stats.json` dan `data/analytics.json`
  - Test: `test/unit/wordcloud.test.js` (5 test)
- [x] **Pengumuman terjadwal (`.announce`)** — #65 di katalog
  - Command: `.announce <durasi> <teks>`, `.announce every <durasi> <teks>`, `.announce list`, `.announce cancel <id>`
  - Lokasi: `src/lib/automation.js`, `src/commands/group.js`, tick di `index.js`
  - Gate: admin grup + grup premium (`isPremiumGroup`)
  - Data: `data/automation.json`
  - Test: `test/unit/automation.test.js` (4 test) — sudah ada sebelum katalog, terverifikasi

## Antrean berikutnya

Urutan dari sortir S di katalog, pilih yang lokal dan tidak butuh API key:

- [x] ~~Sisa katalog~~ — TUNTAS: 700/700 nomor dibangun (10 Jan 2027)
- [x] Butuh mesin eksternal: OCR `tesseract.js` (#23) & transkripsi
  `whisper.cpp` (#49) hadir sebagai generator perintah CLI (lib
  `mesin.js`) karena engine tidak tersedia di sandbox — pasang di
  server lalu jalankan perintah yang dihasilkan `.ocr` / `.whisper`;
  ffmpeg video (#147 #148) juga generator perintah (lib `video.js`)

## Status verifikasi

- `npm test`: 2141/2141 lulus (10 Jan 2027)
- `npm run typecheck`: 0 error
- PR terkait: #135 (fix test deterministik), #136 (test `.poll`),
  #137 (kalkulator premium), #138 (FAQ auto-reply), #140 (katalog & pesanan),
  #141 (absensi), #142 (statistik chat), #143 (word cloud), #144 (formulir),
  #145 (zona waktu), #146 (kalender), #147 (quote harian), #148 (primbon),
  #149 (shared blacklist), #150 (tools teks), #151 (trivia & fakta),
  #152 (aksara Jawa/Sunda), #153 (ringkasan teks), #154 (pantun & puisi),
  #155 (kamus peribahasa), #156 (nama bayi), #157 (kalori/TDEE),
  #158 (air & tidur), #159 (tekanan darah), #160 (subur & kehamilan),
  #161 (imunisasi anak), #162 (sains anak), #163 (pomodoro & stopwatch),
  #164 (hijaiyah), #165 (bank soal), #166 (tesaurus), #167 (ejaan baku),
  #168 (dongeng anak), #169 (materi pelajaran), #170 (word counter),
  #171 (toolkit PDF), #172 (toolkit gambar), #173 (splitbill/hpp/investasi),
  #174 (rundown & surat), #175 (kartu generator), #176 (dzikir counter),
  #177 (ASCII art), #178 (PPh/PPN/THR), #179 (CSV), #180 (sitasi),
  #181 (tic-tac-toe), #182 (palet warna), #183 (tabungan), #184 (pengingat),
  #185 (mood tracker), #186 (dompet), #187 (napas), #188 (barcode/label),
  #189 (CV PDF), #190 (charset), #191 (JSON↔YAML), #192 (utang/piutang),
  #193 (fidyah/qadha), #194 (puasa sunnah)
