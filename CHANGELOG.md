# Changelog

Semua rilis penting dicatat di file ini. Format mengikuti
[Keep a Changelog](https://keepachangelog.com/id/1.1.0/) + angka semver.

## [Unreleased]

### Ditambahkan
- **Modularisasi fase 3 — 7 modul baru** (PR #208):
  `toko-online-2`, `umkm-operasional`, `umkm-keuangan`,
  `umkm-jualan`, `keuangan-pribadi`, `investasi-utang-cerdas`,
  `tools-teks` — total ±84 case pindah; `utility.js`
  12.310 → 10.851 baris. Resolver import otomatis v5 (kunci objek,
  destructuring, alias import). Helper lintas modul pindah ke
  `fitur/_shared.js`. 15 section kecil sengaja tinggal di inti
  (gap kecil per section).
- **Jembatan backup infrastruktur + audit section utility** (PR #207):
  - `.backupdb infra` / `.backupdb infrarest <nama>` — lihat &
    restore snapshot infrastruktur `backups/` (dibuat otomatis tiap
    6 jam oleh backup-manager, retensi 12); lib `infraList`/
    `infraRestore` + export `INFRA_DIR`.
  - Audit section `utility.js`: 106 section, terbesar 286 baris —
    struktur sudah granular; ekstraksi fisik lanjutan resmi dibatalkan
    (laporan "18.290 baris" sebelumnya adalah bug penghitung regex
    yang gagal menangkap marker `→` non-ASCII).
- **Backup db + README onboarding + fix game minus** (PR #206):
  - `src/lib/backup-otomatis.js` — snapshot `data/*.json` ke
    `data/backup/<stamp>/` (presisi detik), rotasi 7 snapshot
    terakhir, restore penuh. Command owner `.backupdb buat|list|restore`.
  - README — bagian env opsional API & katalog premium 700 fitur.
  - Fix bug game tebak: soal matematika pengurangan bisa negatif
    (`a-b`), padahal normalize jawaban membuang minus → tak terjawabkan.
    Kini a/b ditukar bila perlu.
- **Panel statistik owner + pembersihan import** (PR #205):
  - `src/commands/fitur/owner-panel.js` — command `.panelowner`
    (owner-only): uptime, RAM, jumlah user/premium/grup/grup premium,
    subscription aktif, poin API terpakai hari ini, status cache &
    rate limit, ukuran file db. Read-only, tanpa memutasi apa pun.
  - Pembersihan 262 import mati sisa modularisasi di `utility.js`
    (12.559 → 12.310 baris) — codemod deteksi pemakaian per nama.
- **Kuota API harian berbobot** (PR #202):
  - `src/lib/apiquota.js` — 60 poin/hari per pengguna, bobot per fitur
    (`.aichat` 5, `.gambarai` 5, `.cuacadetail`/`.film`/`.anime`/
    `.kripto`/`.saham` 2, lainnya 1). Reset otomatis ganti tanggal WIB.
  - Menutup celah: premium user lewat dari limit harian global handler,
    tapi kuota API khusus ini tetap membatasi pemakaian provider.
  - Ter-wire di 8 command berbobot tertinggi; test `apiquota` (5 test:
    bobot, habis, reset WIB, sisa non-mutasi, bawaan).
- **Pengembangan pasca-tuntas: dokumentasi hidup, cache API, menu kategori** (PR #200):
  - `PREMIUM-FEATURES.md` — 700 baris katalog ditandai ✅ (realisasi
    700/700) + header status mengarah ke `DAFTAR-COMMAND.md`.
  - `src/lib/apicache.js` — cache TTL & rate limit per chat untuk
    command ber-API; aktif hanya dengan env `SHIRO_API_CACHE=1` /
    `SHIRO_RATE_LIMIT=1` (default off supaya test mock bebas state).
    Ter-wire di 30 titik: gempa, cuaca, udara, kurs, kripto, saham,
    birate, feargreed, indeks, banjir, berita (6 varian), sholat,
    imsakiyah, quran, anime, film, topfilm, github, kbbi.
  - `src/lib/menu-katalog.js` — menu kategori dinamis (18 grup,
    948 command) tergenerate dari handler; command baru `.daftar
    [kategori]` (premium).
  - Regenerasi `DAFTAR-COMMAND.md` (927 → terkini).
- **Audit & dokumentasi katalog 700 fitur** (PR #199):
  - `DAFTAR-COMMAND.md` — daftar 927 command unik tergenerate
    otomatis per kategori (utility 767 + group 161 + main).
  - Test guard `command-registry.test.js`: anti duplikat case
    (dead code dalam switch), anti command hilang diam-diam
    (minimum 900), wajib ada `default: return false`, dan
    verifikasi command ikonik tiap wave masih ter-wire.
  - Perbaikan ditemukan audit: 4 duplikat case di `utility.js`
    (case kedua = dead code) di-rename — `.regextest`, `.airtagihan`,
    `.remind`→`.reminder`, `.passcek`.
  - Gap katalog tertutup: #475 `.terminal` (stasiun/terminal
    terdekat via Overpass) & #483 `.bus` (jadwal & tarif AKAP,
    10 rute utama).
- **Wave 11 FINAL — gelombang API 72 fitur, KATALOG 700 NOMOR TUNTAS** (PR #198):
  Berita RSS (#17, #41, #42, #131, #137, #139, #18, #43): `.berita`,
  `.beritatech`, `.esports`, `.beritadaerah`, `.pengumuman`,
  `.hiburanberita`, `.cekfakta`, `.wayback`. Hiburan (#13, #39,
  #40, #135, #136): `.anime`, `.animewed`, `.film`, `.topfilm`,
  `.jadtv`, `.eventjadwal`. Islam & musik API (#2, #3, #121, #125,
  #97, #14, #150, #151, #152, #15): `.sholat` (+arah kiblat),
  `.imsakiyah`, `.quran`, `.hadits`, `.kamusen`, `.lirik`, `.radio`,
  `.radiogenre`, `.mbsearch`, `.resepapi`. Pasar (#4, #5, #6, #141,
  #142, #83, #35, #268, #198, #36): `.kurs`, `.kurskonvert`,
  `.kripto`, `.kriptowatch`, `.saham`, `.sahamwatch`, `.birate`,
  `.feargreed`, `.indeks`, `.hargapangan`, `.hargabangunan`,
  `.hargabekas`, `.linkproduk`. Bencana (#1, #31, #33, #34, #132,
  #133, #134, #8, #32): `.gempa`, `.gempaglobal`, `.peringatan`,
  `.vulkanik`, `.banjir`, `.hotspot`, `.pemadaman`, `.cuacadetail`,
  `.udara`. Net info (#9, #11, #12, #44, #19, #21, #46, #47):
  `.ipwhois`, `.domaincek`, `.githubstats`, `.githubrelease`,
  `.usernamecek`, `.screenshot`, `.preview`, `.wallpaperweb`,
  `.stikerweb`, `.gambarai`, `.aichat`. Temuan Overpass (#119,
  #202-#207, #485): `.faskes`, `.spbu`, `.restarea`, `.wisatadekat`,
  `.kulinerdekat`, `.penginapan`, `.atm`, `.masjid`, `.toilet`.
  Layanan publik (#28, #29, #37, #38, #84, #86, #200, #273): `.resi`,
  `.kereta`, `.lowongan`, `.beasiswa`, `.imei`, `.tariftol`, `.krl`,
  `.transjakarta`, `.kapal`. Utilitas (#20, #59, #16, #673, #675):
  `.tsstext`, `.terjemah`, `.kbbi`, `.goldenhour`, `.pasangsurut`.
  Rute & mesin (#10, #23, #49): `.rute`, `.ocr`, `.whisper`.
  Pola API: `{ fetchImpl }` injectable, test 100% mock tanpa jaringan,
  error seragam, timeout 10 detik. **Total katalog premium: 700/700
  nomor selesai** (fitur offline 620 + API 80).
- **Wave 10 katalog premium — 40 fitur lokal baru (pool offline 620 habis)** (PR #197):
  Tani & ternak (#658-#672): `.bibit`, `.pupuk`, `.tanamluas`,
  `.hidroponik`, `.irigasi`, `.ayamkampung`, `.produksi`,
  `.ternakharga`, `.bobottaksir`, `.ikanbudidaya`, `.pakanikan`,
  `.poc`, `.mendaki`, `.jalur`, `.kemah`, `.pengamatan`. Outdoor
  & alam (#674-#684): `.fasebulan`, `.kalenderbulan`, `.menyelam`,
  `.memancing`, `.tangkapan`, `.navigasi`, `.gps`, `.jarak`,
  `.waypoint`, `.cuacaekstrem`, `.luarnegeri`, `.etikaibadah`,
  `.trail`, `.cuacamini`. Varia (#169-#171, #221-#230, #272-#276):
  grup `.welcomecard`, `.rulescard`, `.papanfaq`; user
  `.peliharaan`, `.vaksinhewan`, `.rumahperawatan`, `.aset`,
  `.transportasi`, `.kuliner`, `.umrah`. Video (generator ffmpeg,
  #147 #148 #281): `.kompres`, `.videogif`, `.ekstrakaudio`,
  `.trim`, `.merge`.
- **Wave 9 katalog premium — 71 fitur lokal baru** (PR #196):
  Media desain (#603-#620): `.infografis`, `.chart`, `.spanduk`,
  `.backdrop`, `.slide`, `.labelkemasan`, `.mockuphp`,
  `.mockupkaos`, `.kartunama`, `.vcardqr`, `.avatarpixel`,
  `.wallpaperpola`, `.brosur`, `.storyig`, `.thumbmarket`,
  `.enhance`, `.gifteks`, `.logoteks`, `.postermotiv`, `.idcard`.
  Devkit infra (#621-#641): `.systemd`, `.nginxproxy`, `.compose`,
  `.actions`, `.editorconfig`, `.lisensi`, `.changeloggen`,
  `.semver`, `.sshconf`, `.xmlcek`, `.toml`, `.sechdr`,
  `.htaccess`, `.secretgen`, `.basicauth`, `.ipcek`, `.chmod`,
  `.sqlinsert`, `.csvbersih`, `.pivot`, `.outlier`. Riset &
  statistik (#642-#657): `.acakseed`, `.slovin`, `.statdata`,
  `.korelasi`, `.frekuensi`, `.persentil`, `.kuartil`,
  `.kuesionerpdf`, grup `.kuesioner`, `.metodologi`,
  `.istilahstat`, `.satuanilmiah`, `.stokpakaian`, `.laundry`,
  `.resephemat`, `.catering`, `.rempah`. Game akhir (#685-#700):
  `.tebakmusik`, `.tebakolahraga`, `.tebaklagu`, `.surya`,
  `.tebakarti`, `.tebakkota`, `.tebaktokoh`, `.tod`, `.wyr`,
  `.nhie`, `.pola`, `.memory`, `.simon`, `.matcerita`, `.bkg`,
  `.antonim2`.
- **Wave 8 katalog premium — 56 fitur lokal baru** (PR #195):
  Acara komunitas (#407-#415, grup): `.twibbon`, `.donasi`,
  `.panitia`, `.mcpanduan`, `.sponsor`, `.biayaacara`,
  `.izinkeramaian`, `.qrcheckin`, `.papan`. Media kreatif
  (#416-#436): `.paspor`, `.hapusbg`, `.slideshow`, `.cropvert`,
  `.watermark`, `.framevid`, `.audiopotong`, `.audiotempo`,
  `.metronom`, `.chord`, `.hashtag`, `.biomedsos`, `.carousel`,
  `.polaroid`, `.komik`, `.coverebook`, `.siluet`, `.kalenderfoto`,
  `.kartugif`, `.katalogstiker`, `.ucapanbesar`, `.checksum`.
  Islam keluarga (#577-#592): `.nikahpanduan`, `.sakinah`,
  `.tarbiyah`, `.ramadankeluarga` (grup), `.hafalan`, `.tebaksurat`,
  `.aqiqah`, `.walimah`, `.manasikdzikir`, `.sedekahjariyah`,
  `.jamakqashar`, `.doamusafir`, `.adatnikah`, `.talikasih` (grup),
  `.prosesi`, `.sambutan`. Komunitas (#593-#602, grup): `.prestasi`,
  `.apresiasi`, `.kontak`, `.pengurus`, `.adart`,
  `.bentukkomunitas`, `.grupsehat`, `.sanksi`, `.atribut`,
  `.kodeetik`. Juga: refactor `rumah2.js` ke JsonStore atomik.
- **Wave 7 katalog premium — 62 fitur lokal baru** (PR #194):
  Toko online (#515-#530): `.domain`, `.roas`, `.budgetiklan`,
  `.biayapacking`, `.deskripsitoko`, `.sk`, `.privasi`, `.luncur`,
  `.hargalangganan`, `.refund`, `.followup`, `.liveselling`,
  `.patuh`, `.faqtemplate`, `.afiliasi`, `.afiliasilink`, grup
  `.lead`, `.rekaplead`, `.forecast`. Sekolah (#531-#545): grup
  `.presensi`, `.nilai`, `.jadwalguru`, `.pelanggaran`, `.proker`,
  `.perpus`, `.pinjambuku`; user `.kartuujian`, `.undanganwali`,
  `.rapor`, `.proposal`, `.ipk`, `.kuliah`, `.ujiankul`,
  `.surataktif`, `.sastra`. Sastra & menulis (#546-#560):
  `.majas`, `.istilahsastra`, `.haiku`, `.senryu`, `.intrinsik`,
  `.drama`, `.pidato`, `.kutipan`, `.padanan`, `.baca`, `.bukurekom`,
  `.bukuringkas`, `.esaibeasiswa`, `.bacacepat`, `.pustaka`,
  `.namapena`. Keluarga & sehat (#561-#576): `.lansia`,
  `.obatlansia`, `.infeksi`, `.stimulasi`, `.imundewasa`,
  `.gizihamil`, `.anc`, `.persalinan`, `.tumbuhkel`, `.pubertas`,
  `.screentime`, `.tersedak`, `.sekolahsiap`, `.nifas`, `.terapi`,
  `.alergikel`.
- **Wave 6 katalog premium — 73 fitur lokal baru** (PR #193):
  Devkit generator (#437-#455): `.gitignore`, `.dockerfile`, `.curl`,
  `.robots`, `.sitemap`, `.htmlcek`, `.csscek`, `.json2ts`,
  `.json2qs`, `.qs2json`, `.slug`, `.urlinfo`, `.metaseo`,
  `.gambarcek`, `.gambaroptim`, `.svg2png`, `.mermaid`, `.telpon`,
  `.lorem`, `.terbilang`, `.terbilangrp`, `.romawi`, `.b32`, `.b58`,
  `.rot13`, `.envkit`. Rumah tangga (#456-#469): `.perkakas`,
  `.ukuranbaju`, `.jahitdasar`, `.diy`, `.listrikaman`, `.furnitur`,
  `.tararuang`, `.koleksi`, `.tanamhias`, `.alatmasak`, `.panensimpan`,
  `.resepsaya`, `.jadwalbersih`, `.declutter`, `.panganaman`. Trip &
  hijau (#470-#484): `.galon`, `.lpg`, `.travel`, `.tempuh`, `.visa`,
  `.bandara`, `.hujan`, `.evakuasi`, `.listrikhemat`,
  `.listrikbanding`, `.kompos`, `.daurulang`, `.hijau`,
  `.anakchecklist`. Game tebak (#486-#500): `.tebakmakanan`,
  `.tebakprofesi`, `.tebakfilm`, `.tebaklogo`, `.tebakhewan`,
  `.tebakkabkota`, `.tebakcampur`, `.tebaktahun`, `.higherlower`,
  `.anagram`, `.rantai`, `.dadu`, `.koin`, `.whoami`. Syariah &
  dana (#501-#514): `.murabahah`, `.mudharabah`, `.zakattani`,
  `.zakatternak`, `.zakatku`, `.wasiat`, `.qurban`, `.sedekahku`,
  `.investsyariah`, `.ribacek`, `.tabungankuliah`, `.nafkah`,
  `.biayasekolah`, grup `.arisan` & `.titipan`.
- **Wave 5 katalog premium — 60 fitur lokal baru** (PR #192):
  Edukasi & bahasa: kuis PUEBI (`.kbi`, `.jawabkbi` #346), latihan
  aksara Jawa (`.latihaksara`, `.jawabaksara` #347), kamus Jawa
  (`.kamujawa` #348), kamus Sunda (`.kamussunda` #349), kamus daerah
  lain (`.kamudll` #350), peribahasa (`.peribahasa2`,
  `.jawabperibahasa` #351), olimpiade MTK (`.olim` #352). Pelajaran:
  ujian SD/SMP/SMA (`.ujian` #353), rumus MTK (`.rumus` #354), fisika
  + kalkulator (`.fisika` #355), tabel periodik (`.unsur` #356),
  planet (`.planet` #357), sejarah ID & dunia (`.sejarahid`,
  `.sejarahdunia` #358-#359). Budaya: kuis ibu kota provinsi
  (`.provinsi` #360), slang (`.slang` #361), formal↔santai (`.gaya`
  #362), fabel (`.fabel` #363), TTS mini (`.tts` #364), jadwal
  pelajaran (`.jadwalpel` #365), adat (`.adat`, `.rumahadat` #393-#394),
  tradisi (`.tradisi` #395). Sehat: log makan (`.logmakan` #366),
  lemak pinggang (`.lemak` #367), risiko diabetes (`.diabetes` #368),
  peregangan & senam (`.senam` #369), jadwal olahraga (`.olahraga2`
  #370), sleep log (`.sleeplog` #371), MPASI (`.mpasi` #372), tumbuh
  kembang (`.tumbuh` #373), menyusui (`.menyusui` #374), nutrisi
  camilan (`.camilan` #375), diet lambung (`.lambung` #376), mental
  + hotline (`.mental` #377), stop rokok (`.stoprokok` #378), log
  tensi (`.tekanan` #379), sanitasi (`.sanitasi` #380). Islam: kamus
  fiqih (`.fiqih` #381), haji/umrah (`.haji` #382), manasik
  (`.manasik` #383), dzikir pagi-sore (`.wird` #384), Juz Amma
  (`.juzamma` #385), tajwid (`.tajwid` #386), kuis islam
  (`.islamkuis`, `.jawabislam` #387), tracker puasa (`.catatpuasa`
  #388), kurban (`.kurban` #389), sholat sunnah (`.sunnah` #390),
  mahfudzot (`.mahfudzot` #391), makhraj (`.makhraj` #392). Event
  grup: RSVP (`.rsvp` #396), polling (`.polling` #397), pengingat
  berulang (`.ulang` #398), tamu (`.tamu` #399), undangan
  (`.undangan` #400), bagi kelompok (`.bagi` #401), undian
  (`.undian` #402), kas komunitas (`.kask` #403), pinjam barang
  (`.pinjam` #404), pertumbuhan member (`.pertumbuhan` #406).
- **Wave 4 katalog premium — 56 fitur lokal baru** (PR #191):
  Media visual: feed IG (`.feed` #277), banner grup (`.banner` #278),
  pola batik (`.batik` #279), logo inisial (`.logo` #283), sertifikat
  batch (`.sertifikatbatch` #284). Game grup: tebak kata daerah
  (`.bahasa` #285), tebak hewan (`.hewan` #286), liga musiman
  (`.liga` #288), streak harian (`.streak` #289), papan skor
  (`.skor` #290), catur mate-in-1 (`.catur` #291), duel kuis
  (`.duel` #292). Devkit 2: transposer chord (`.transpose` #280),
  SRT (`.srt` #282), JSON Schema (`.jschema` #293), regex lib
  (`.regex` #294), SQL formatter (`.sql` #295), user-agent (`.ua`
  #296), kontras WCAG (`.kontras` #297), dummy data (`.dummy` #298),
  grafik ASCII (`.grafik` #299), mock API (`.mock` #300). UMKM
  keuangan: pajak saham (`.sahamtax` #311), polis & klaim (`.polis`
  #312), cek pinjol (`.pinjol` #314), kartu kredit (`.kartuku` #315),
  CRM (`.crm` #319), loyalitas (`.loyal` #320), komisi (`.komisi`
  #321). UMKM operasional: deskripsi produk (`.deskripsi` #316),
  ongkir volumetrik (`.ongkir` #317), komplain (`.komplain` #318),
  kontrak freelance (`.kontrak` #322), surat jalan (`.suratjalan`
  #323), checklist bazar (`.bazar` #324), promo Ramadan (`.ramadan`
  #325), bundling (`.bundling` #326), retur (`.retur` #327).
  Organisasi: pitch deck (`.pitch` #328), SWOT (`.swot` #329), buku
  kas (`.kas` #330), formulir PDF (`.formulirpdf` #333), notulen
  (`.notulen` #334), tugas tim (`.tugas` #335), prioritas
  (`.prioritas` #336), LPJ (`.lpj` #337). Administrasi: surat kuasa
  (`.kuasa` #331), izin sekolah (`.izinsekolah` #332), nomor surat
  (`.nosurat` #338), arsip (`.arsip` #339), resign (`.resign` #340),
  daftar hadir PDF (`.hadirpdf` #341), berita acara (`.beritaacara`
  #341), klasifikasi (`.klasifikasi` #342), invoice (`.inv` #343),
  memo (`.memo` #344), perjalanan dinas (`.dinas` #345).
- **Wave 3 katalog premium — 57 fitur lokal baru** (PR #190):
  UMKM: profit reseller (`.reseller` #233), langganan (`.langganan`
  #234), caption promo (`.caption` #235), nama usaha (`.namausaha`
  #236), katalog PDF (`.katalogpdf` #237), poster diskon
  (`.posterdiskon` #238), template CS (`.cs` #239), kalender konten
  (`.konten` #240), SOP (`.sop` #241), wa.me+QR (`.walink` #242),
  BEP & omzet (`.bep` #243), email B2B (`.emailb2b` #244). Dana:
  renovasi (`.renovasi` #224), budgeting (`.budget` #225), dana
  darurat (`.danadarurat` #226), asuransi jiwa (`.asuransijiwa`
  #227), denda pajak (`.dendapajak` #228), kartu kredit
  (`.kreditkartu` #229), pernikahan (`.nikah` #231), pensiun
  (`.pensiun` #232), rumah jual/beli (`.rumahbiaya` #263). Investasi:
  dividen (`.dividen` #301), SBN (`.sbn` #302), DCA (`.dca` #303),
  risk/reward (`.rr` #304), jurnal trading (`.jurnal` #305), position
  sizing (`.sizing` #306), emas (`.emas` #307), snowball/avalanche
  (`.lunasin` #308), inflasi (`.inflasi` #309), net worth
  (`.networth` #310), KUR (`.kur` #313). Karier: kamus IT (`.it`
  #245), TPS CPNS (`.tps` #246), TOEFL mini (`.toefl` #247), outline
  esai (`.outline` #248), jadwal belajar (`.belajar` #249), jurusan
  (`.jurusan` #250), wawancara (`.wawancara` #251), surat motivasi &
  rekomendasi (`.motivasi`, `.rekomendasi` #252). Sehat: 1RM
  (`.1rm` #253), tantangan (`.tantangan` #254), meal kalori
  (`.mealkalori` #255), obat (`.obat` #256), IMT anak (`.imtanak`
  #257), tidur (`.tidursehat` #258), alergi (`.alergi` #259), zona
  detak (`.detak` #260). Trip & properti: servis (`.servis` #261-#262),
  inspeksi bekas (`.inspeksi` #266), pindahan (`.pindah` #264),
  keamanan rumah (`.rumahaman` #265), bahan bangunan (`.bahan` #267),
  itinerary (`.itinerary` #269), packing (`.packing` #270), budget
  liburan (`.liburan` #271), bea cukai (`.beacukai` #275).
- **Wave 2 katalog premium — 45 fitur lokal baru** (PR #189):
  Komunitas grup: turnamen bracket (`.turnamen` #166), poin & ranking
  (`.poin` #172), jadwal piket (`.piket` #173), tiket helpdesk
  (`.tiket` #174), kartu anggota (`.kartu` #175), referral
  (`.referral` #176), welcome template (`.welcome` #177), member
  pasif (`.pasif` #178), export CSV (`.export` #179), backup config
  (`.backup` #180), template aturan & nama grup (`.aturan`,
  `.namagrup` #181-#182). Devkit: URL enc/dec (`.urlenc`, `.urldec`
  #184), JWT decode (`.jwt` #185), cron explainer (`.cron` #186),
  HTTP status/header (`.http` #187), unix timestamp (`.ts` #188),
  UUID (`.uuid` #189), kekuatan password (`.pw` #190), konversi
  warna (`.warna` #191), unicode/entity (`.char`, `.entity` #192),
  minify CSS/JS/HTML (`.minify` #193), conventional commit
  (`.commit` #194), subnet CIDR (`.subnet` #195), README generator
  (`.readme` #197). Rumah & dapur: stok dapur (`.dapur` #211),
  belanja bersama (`.belanja` #212), meal planner (`.meal` #213),
  konversi masak (`.masak` #214), katering (`.katering` #215), tips
  simpan (`.simpan` #216), tanam (`.tanam` #217), hama (`.hama`
  #218), pakan ternak (`.pakan` #219), aquarium (`.akua` #220).
  Game & hiburan: tebak lagu daerah (`.lagu` #162), scattergories
  (`.scatter` #287), bingo grup (`.bingo` #495), lanjutkan pantun
  (`.terkap` #497), pixelate (`.pixel` #167), countdown
  (`.countdown` #405). Harian: pajak & SIM (`.kendaraan` #199),
  biaya perjalanan (`.perjalanan` #201), jejak karbon (`.karbon`
  #208), tagihan listrik/air (`.listrik`, `.tagihan` #209), BBM
  (`.bbm` #210).
- **Wave 1 katalog premium — 40 fitur lokal baru** (PR #188):
  Dokumen: markdown→HTML (`.mdhtml` #88), surat lamaran & undangan
  (`.suratl`, `.suratu` #89), penawaran harga (`.penawaran` #92),
  invoice/kwitansi PDF (`.invoice` #53), simulasi KPR amortisasi
  (`.kpr` #74). Media: efek foto (`.efek` #144), meme (`.meme` #22),
  kolase 4 efek (`.kolase` #145), wallpaper kutipan (`.wallpaper`
  #153), thumbnail 1280×720 (`.thumbnail` #146), QR lokal bwip-js
  (`.qr` diupgrade #24), QR berlogo (`.qrlogo` #155), baca QR
  (`.qrdecode` #24), GIF→stiker WebP (`.sticker2` #149). Toko grup:
  pembukuan (`.jual` #76), stok (`.stok` #77), orderan (`.orderan`
  #78), kupon (`.kupon` #79), iuran (`.iuran` #85). Game: wordle ID
  (`.wordle` #156), hangman (`.hangman` #157), kuis kilat (`.kilat`
  #163), ular tangga (`.ular` #168). Kuis bank: bendera/ibukota/
  sejarah/sains/harga (`.kuis <topik>`, `.jawab` #159-161 #164-165).
  Ibadah: niat & tata cara (`.ibadah` #122), asmaul husna 99
  (`.asmaulhusna` #124), kisah nabi & sahabat (`.kisah` #126), doa
  setelah sholat (`.doasholat` #130), doa harian (`.doa` #123).
  Data: gizi pangan (`.gizi`, `.gizihitung` #114), pertolongan
  pertama (`.p3k` #115), program olahraga (`.olahraga` #118), kamus
  daerah (`.kamus` #58). Util: cek web (`.cekweb` #45), validasi NIK
  (`.nik` #90), aksara Bali/Lontara (`.aksara bali|lontara` #102).
- **Pencatat utang/piutang (`.utang`, `.piutang`)**: `.utang tambah
  <jumlah> <nama> [tempo hari]`, `.utang lunas <id>`, `.utang hapus
  <id|semua>`, `.utang` — rekap total aktif + jatuh tempo. Tersimpan di
  data/utang.json (aman restart). Memenuhi #75.
- **Fidyah & qadha puasa (`.fidyah`, `.qadha`)**: takaran beras 2,5 kg/
  hari × harga beras (bisa kustom), alternatif uang, dan pengingat
  qadha. Memenuhi #127.
- **Kalender puasa sunnah (`.puasa [hari]`)**: Ayyamul Bidh, Senin/Kamis,
  Tarwiyah, Arafah, Tasu'a/Asyura dihitung dari Hijriah Umm al-Qura
  dalam 1-365 hari ke depan. Memenuhi #128.
- **Label harga & barcode produk (`.barcode`, `.label`)**: barcode
  CODE128 PNG via bwip-js + label harga rapi (nama, harga merah, barcode)
  via sharp. `.barcode <kode>`, `.label <nama> | <harga> | <kode> [|
  toko]`. Memenuhi #54.
- **Generator CV PDF (`.cv`)**: PDF A4 satu halaman ATS-friendly via
  pdf-lib — nama, posisi, kontak, ringkasan, pengalaman (pisah ;),
  pendidikan, keterampilan (pisah ,). Memenuhi #91.
- **Konverter charset (`.charset`)**: UTF-8/latin1/HEX/base64/codepoint
  dua arah — `.charset <teks>` tampilkan semua, `.charset decode <format>
  <data>`. Memenuhi #196.
- **Konverter JSON ↔ YAML (`.yaml`, `.toyaml`)**: validasi + pretty print
  via paket yaml. Memenuhi #183.
- **Latihan pernapasan terpandu (`.napas`)**: 4 pola lokal (kotak/box,
  4-7-8, relaksasi cepat, coherent breathing) dengan langkah berhitung
  detik + jumlah ronde. `.napas <pola>`, `.napas list`; disclaimer
  edukasi ringan.
- **Dompet keuangan pribadi (`.dompet`, `.keuangan`)**: catat masuk/
  keluar per pengguna — `.dompet masuk <jumlah> [kategori] [catatan]`,
  `.dompet keluar <jumlah> [kategori] [catatan]` (kategori: makan,
  transport, belanja, tagihan, hiburan, lain), `.dompet laporan` (saldo +
  rekap kategori bulan WIB + 5 mutasi terakhir), `.dompet reset`.
  Tersimpan di data/dompet.json (aman restart). Memenuhi #71.
- **Pengingat berulang (`.ingat`, `.pengingat`)**: `.ingat <menit> <teks>`
  (sekali jalan), `.ingat ulang <menit> <teks>` (berulang), preset
  kesehatan `.ingat air|obat|kontrol [menit]`, `.ingat list`, `.ingat
  hapus <id|semua>`. Tersimpan di data/reminders.json (aman restart),
  dieksekusi tick 60 detik di index.js. Interval 1-10080 menit, maks 10
  per chat — memenuhi #110 (minum air & obat) dan #120 (kontrol
  kesehatan).
- **Mood tracker (`.mood`)**: catat harian `.mood <1-5> [catatan]`
  (menimpa catatan hari sama), `.mood status [1-30 hari]` — daftar 7
  hari, rata-rata, streak baik, tersimpan di data/mood.json (aman
  restart). Memenuhi #116.
- **Pencatat target tabungan (`.tabungan`, `.nabung`)**: saldo per
  pengguna tersimpan di data/tabungan.json (aman restart). `.tabungan
  mulai <target> [nama]`, `.tabungan set <jumlah> [catatan]`, `.tabungan
  tarik <jumlah> [catatan]`, `.tabungan status`, `.tabungan reset`;
  progress bar + mutasi terakhir.
- **Palet warna dari gambar (`.palet`)**: ekstrak 3-8 warna dominan via
  sharp (kuantisasi bucket RGB + rata-rata per bucket), tampil sebagai
  hex + rgb + porsi persen. Kirim/quote gambar lalu `.palet [jumlah]`.
- **Tic-tac-toe lawan bot (`.ttt`, `.tictactoe`)**: papan 3×3, pemain X
  vs bot O dengan minimax (tak terkalahkan). `.ttt mulai`, `.ttt <1-9>`,
  `.ttt stop`; sesi per chat hangus 10 menit.
- **Konversi CSV → JSON/tabel (`.csv`)**: parser CSV lokal dengan
  dukungan kutip & koma di dalam kutip, pemisah koma/titik koma. Baris
  pertama jadi header; output tabel markdown + preview JSON. Maks 50
  baris / 20 kolom / 10.000 karakter.
- **Pembuat sitasi/daftar pustaka (`.sitasi`, `.kutip`)**: format APA 7,
  MLA 9, dan Chicago 17 dari metadata yang diketik (penulis, tahun,
  judul, sumber). `.sitasi apa ...` untuk satu gaya atau tanpa jenis
  untuk ketiganya sekaligus; nama dibalik otomatis + inisial.
- **PPh/PPN/THR prorata (`.hitung`)**: tiga subcommand pajak & tunjangan —
  `.hitung ppn <harga> [persen]` (default PPN 11%), `.hitung pph
  <bruto_setahun>` (PPh 21 progresif artikel 17 dengan rincian per
  lapisan), dan `.hitung thr <gaji_bulanan> <masa_kerja>` (THR prorata).
  Edukasi, bukan pajak resmi.
- **Gambar ke ASCII art (`.ascii`)**: konversi gambar jadi teks ASCII
  via sharp — grayscale, lebar 16-100 kolom (default 48), mode invert
  untuk membalik gelap/terang. Kirim/quote gambar lalu `.ascii [lebar]`.
- **Dzikir/tasbih counter (`.dzikir`, `.tasbih`)**: hitungan per pengguna
  tersimpan di data/dzikir.json (aman restart). `.dzikir` tambah 1,
  `.dzikir 10` tambah 10, `.dzikir mulai [target 1-1000] [zikir]`,
  `.dzikir kurang [n]`, `.dzikir reset`, `.dzikir status`; progress bar +
  total sepanjang masa.
- **Kartu ucapan/poster/sertifikat (`.kartu`, `.poster`, `.sertifikat`)**:
  PNG 1080×1080 via sharp + SVG — latar solid navy, aksen amber, teks
  dibungkus otomatis. `.kartu ucapan <teks>`, `.kartu poster <teks> |
  <atribusi>`, `.kartu sertifikat <nama> | <deskripsi>`; alias langsung
  `.poster` dan `.sertifikat` tanpa menyebut jenis.
- **Rundown acara (`.rundown`)**: susun tabel acara dari daftar
  `"09:00-09:30 Pembukaan" | "09:30-10:30 Materi"` — durasi tiap sesi
  dihitung otomatis plus total durasi terjadwal. Maks 20 sesi; judul
  opsional via `judul: Nama | ...`. Alias `.acara`.
- **Template surat (`.surat`)**: draft perjanjian kerjasama, sewa ruang,
  dan surat kuasa dari data tanam, diisi nama pihak + tanggal WIB
  otomatis. `.surat <jenis> <nama> [| pihak kedua]`, `.surat list`;
  disclaimer bukan nasihat hukum.
- **Kalkulator keuangan tambahan (`.hitung`)**: tiga subcommand baru —
  `.hitung splitbill <total> <orang> [pembulatan]` (patungan dengan
  pembulatan ke atas), `.hitung hpp <modal/unit> <biaya/unit> [margin%]`
  (HPP + harga jual + laba per unit UMKM), dan `.hitung investasi
  <setoran_awal> <setoran_bulanan> <bunga%> <bulan>` (bunga majemuk).
- **Toolkit gambar (`.gambar`, `.imgtool`)**: proses gambar via sharp,
  lokal tanpa jaringan. Kirim/quote gambar lalu `.gambar resize <lebar>
  [tinggi]`, `.gambar crop <lebar> <tinggi>`, `.gambar compress [kualitas
  10-95]`, `.gambar watermark <teks>`, `.gambar convert jpeg|png|webp`.
- **Toolkit PDF (`.pdf`)**: merge, split per halaman, info, dan kompres
  ulang via pdf-lib — lokal tanpa jaringan. Kirim/quote PDF lalu
  `.pdf info|split|compress`; untuk merge, PDF yang dikirim ke chat
  otomatis tersimpan di cache (maks 5, hangus 30 menit) lalu ketik
  `.pdf merge`. Split maks 20 halaman; `.pdf list`, `.pdf clear`.
- **Word counter & keterbacaan (`.wordcount`, `.hitungkata`)**: statistik
  lokal teks — jumlah kata/karakter/kalimat/paragraf, kata unik, kata
  terpanjang, 5 kata paling sering muncul, estimasi waktu baca (200 kata/
  menit), dan tingkat keterbacaan heuristik. Bisa reply pesan.
- **Ringkasan materi pelajaran (`.materi`, `.pelajaran`)**: bank tanam 10
  topik SD/SMP/SMA (fotosintesis, siklus air, tata surya, proklamasi,
  Perang Dunia 2, bangun datar, persamaan kuadrat, teks eksposisi, hukum
  Newton, sistem pencernaan) berupa rangkuman poin bernomor.
  `.materi <topik|nomor>`, `.materi list`.
- **Dongeng anak (`.dongeng`, `.cerita`)**: bank lokal 6 cerita (fabel,
  nusantara, moral) yang dikirim bertahap per bagian. `.dongeng <judul|
  nomor>` mulai baca, `.dongeng lanjut` ke bagian berikutnya sampai tamat,
  `.dongeng list` daftar, `.dongeng acak`, `.dongeng stop`; sesi hangus
  30 menit.
- **Cek ejaan & kata baku (`.ejaan`, `.baku`)**: bank lokal 60+ pasangan
  nonbaku → baku yang sering salah (apotik→apotek, resiko→risiko,
  dimana→di mana, kerjasama→kerja sama, dll). `.ejaan <teks>` menampilkan
  daftar perbaikan dan versi teks yang sudah dibetulkan; bisa reply pesan.
  Tanpa jaringan, disclaimer cek KBBI.
- **Kamus sinonim & antonim (`.sinonim`, `.antonim`, `.tesaurus`)**: bank
  lokal 40 kata umum beserta sinonim, antonim, dan contoh kalimat.
  Pencarian cocok lewat kata, sinonim, atau antonim; kalau tidak ada,
  bot menyarankan kata lain di bank. Tanpa jaringan.
- **Bank soal latihan sekolah (`.soal`, `.latihan`)**: 28 soal pilihan
  ganda data tanam untuk SD/SMP/SMA per mapel (matematika, IPA, IPS,
  bahasa) dengan kunci dan penjelasan. `.soal <jenjang> [mapel]` mulai
  sesi kuis 10 menit per chat, `.soal jawab <A-D|teks>` menilai dengan
  penjelasan, `.soal list` menampilkan kategori.
- **Transliterasi Latin → Hijaiyah (`.hijaiyah`)**: huruf Arab dengan
  harakat (fathah/kasrah/dhammah), sukun untuk konsonan akhir, digraf
  kh/sy/ng/ny, huruf khas p/g/v (پ غ ڤ), dan angka Arab-Indi.
  `.hijaiyah <teks>`, `.hijaiyah peta` untuk peta karakter. Alias `.arab`.
- **Timer Pomodoro & stopwatch (`.pomodoro`, `.stopwatch`)**: sesi di
  memori per chat. `.pomodoro mulai [fokus 1-120] [istirahat 1-30]`
  (default 25/5) dengan fase maju otomatis fokus → istirahat → selesai,
  plus `.pomodoro status` dan `.pomodoro stop`. `.stopwatch mulai/status/
  stop/batal` menampilkan durasi berjalan dan hasil akhir.
- **Eksperimen sains anak (`.sains`)**: data tanam 8 eksperimen rumahan
  dari 4 kategori (fisika, kimia, biologi, udara & cuaca) lengkap dengan
  bahan, langkah bernomor, penjelasan "kenapa bisa", dan catatan aman.
  `.sains` acak, `.sains <kategori>`, `.sains list`. Alias `.eksperimen`.
- **Jadwal imunisasi anak (`.imunisasi`, `.vaksin`)**: data tanam 6 tahap
  (lahir, 2-4 bulan, 9 bulan, 18 bulan) mengikuti pola jadwal Kemenkes.
  `.imunisasi <tanggal lahir anak>` menampilkan tiap tahap dengan tanggal
  target, tanda ✅/⬜ untuk yang sudah lewat, usia anak, dan vaksin
  berikutnya. Disclaimer edukasi puskesmas/posyandu.
- **Kalkulator masa subur & kehamilan (`.subur`, `.kehamilan`)**: edukasi
  kalender lokal. `.subur <hpht> [siklus 20-45]` memperkirakan ovulasi,
  jendela subur 7 hari, dan haid berikutnya; `.kehamilan <hpht>` menghitung
  HPL (Naegele, 280 hari), usia kandungan per minggu/hari, trimester, dan
  sisa hari. Alias `.masasubur`.
- **Kategori tekanan darah (`.tensi`)**: edukasi lokal. `.tensi
  <sistolik>/<diastolik> [nadi]` mengelompokkan bacaan ke 5 kategori
  (normal, elevated, hipertensi stage 1-2, krisis) dengan catatan tindak
  lanjut dan disclaimer bukan diagnosis. Alias `.tekanandarah`.
- **Kebutuhan air & tidur harian (`.air`, `.tidur`)**: edukasi ringan
  lokal. `.air <berat kg> [aktivitas]` menghitung kebutuhan air harian
  (±33 ml/kg + bonus aktivitas, dibulatkan 50 ml, dalam gelas @250 ml),
  `.tidur <umur>` memberi rekomendasi jam tidur per kelompok umum
  (balita hingga lansia). Alias `.hidrasi`, `.minum`, `.jamtidur`.
- **Kalkulator kalori/TDEE & target berat (`.kalori`, `.tdee`, `.bmr`)**:
  BMR rumus Mifflin-St Jeor, TDEE dengan 5 level aktivitas, dan target
  kalori harian untuk tujuan turun/tetap/naik beserta estimasi perubahan
  berat per minggu. `.kalori bmr <berat> <tinggi> <umur> <l|p>`,
  `.kalori tdee ... <aktivitas>`, `.kalori target ... <turun|tetap|naik>`;
  ada peringatan saat target di bawah batas aman. Alias `.bmr`, `.tdee`.
- **Generator nama bayi & arti (`.namabayi`)**: kamus lokal 80 nama
  (40 laki-laki, 40 perempuan) beserta artinya. `.namabayi` memberi 5
  nama acak tanpa duplikat, `.namabayi l|p [awalan] [1-10]` memfilter
  jenis kelamin dan awalan, `.namabayi cari <kata>` mencari di nama
  maupun arti. Alias `.babyname`.
- **Kamus peribahasa & ungkapan (`.peribahasa`, `.pepatah`, `.ungkapan`)**:
  kamus lokal berisi peribahasa dan ungkapan beserta artinya. `.peribahasa`
  menampilkan peribahasa harian (WIB), `.peribahasa acak [peribahasa|ungkapan]`,
  `.peribahasa <kata kunci>` mencari di teks maupun arti, `.peribahasa list
  [halaman]` membuka daftar. Alias `.pepatah` dan `.ungkapan`.
- **Generator pantun & puisi lokal (`.pantun`, `.puisi`)**: pengguna
  premium mendapat pantun 4 baris dengan rima sampiran-isi yang cocok
  dari 6 tema (cinta, persahabatan, sekolah, alam, lucu, nasihat) plus
  puisi bebas 4 baris. `.pantun [tema] [1-5]`, `.pantun acak [1-5]`,
  `.pantun list`, `.puisi [tema]`, `.pantun puisi [tema]`; alias `.sajak`.
  Semua template lokal, tanpa jaringan.
- **Ringkasan teks panjang heuristik (`.ringkas`)**: pengguna premium
  mendapat ringkasan ekstraktif lokal (tanpa jaringan/AI) dari teks
  panjang atau pesan yang di-reply. `.ringkas [1-10] <teks>` memilih
  kalimat berbobot kata kunci, mempertahankan urutan asli, menampilkan
  jumlah kalimat, rasio panjang, dan kata kunci. Alias `.ringkasan`,
  `.rangkum`, `.summarize`; batas input 12.000 karakter.
- **Transliterasi aksara Jawa/Sunda (`.aksara`)**: konversi dua arah
  lokal tanpa jaringan. `.aksara jawa <teks>` / `.aksara sunda <teks>`
  mengubah Latin ke aksara (suku kata, sandhangan vokal, angka, gugus
  konsonan, tanda final ng/r/h), sedangkan teks aksara Jawa/Sunda yang
  dikirim otomatis dibaca jadi Latin. `.aksara peta [jawa|sunda]` menampilkan
  peta karakter. Alias `.jawa`, `.sunda`.
- **Trivia, fakta harian & kuis (`.trivia`, `.kuis`)**: pengguna premium
  mendapat fakta harian deterministik per tanggal WIB dari bank lokal 6
  kategori (`.trivia`, `.trivia <kategori>`, `.trivia acak [kategori]`,
  `.trivia list`), plus kuis pilihan ganda per chat dengan sesi 10 menit
  (`.trivia kuis [kategori]` / `.kuis`, `.trivia jawab <A-D|teks>`,
  `.trivia batal`). Alias `.fakta`, `.tahukah`. Tanpa jaringan.
- **Tools teks premium (`.json`, `.diff`, `.regex`, `.md`, `.case`)**:
  semua lokal tanpa jaringan. `.json [min] <json>` memformat/minify JSON
  (bisa reply pesan JSON); `.diff <lama> | <baru>` diff per baris berbasis
  LCS (bisa reply pesan lama); `.regex /pola/flags <teks>` atau
  `.regex <pola> | <teks>` menguji regex dengan indeks & grup;
  `.md <markdown>` mengubah markdown ke teks polos; `.case <mode> <teks>`
  beserta alias `.upper`, `.lower`, `.judul`, `.snake`, `.kebab`,
  `.camel`, `.pascal`, `.toggle`. Khusus pengguna premium.
- **Shared blacklist antar grup (`.blacklist`)**: admin grup premium
  mengelola daftar blacklist bersama lintas grup (`.blacklist
  add|del|cek|list`, `.blacklist on|off`). Store di
  `data/shared-blacklist.json` (cap 500, normalisasi nomor lokal 08… → 62…);
  grup opt-in lewat field `sharedBlacklist` di `groups.json` (ikut
  backup/restore). Handler memblokir command member terdaftar di grup yang
  opt-in (admin & owner dikecualikan, gagal-closed saat premium/org tidak
  aktif).
- **Primbon weton & kecocokan pasangan (`.primbon`, `.kecocokan`)**:
  pengguna premium melihat weton + neptu dari tanggal atau nama weton
  (`.primbon 17-08-1945`, `.primbon jumat legi`), dan kecocokan dua orang
  dari dua tanggal atau dua weton (`.kecocokan 17-08-1945 01-01-2027`,
  `.kecocokan jumat legi | selasa kliwon`). Hasil memakai 7 kategori
  primbon (Pegat, Ratu, Jodoh, Topo, Tinari, Padu, Sujanan) dari jumlah
  neptu bagi 7, lengkap dengan saran dan catatan budaya.
- **Quote & kata mutiara harian (`.quote`)**: pengguna premium mendapat
  quote harian deterministik per tanggal WIB dari bank lokal 7 kategori
  (`.quote`, `.quote kerja`, `.quote acak [kategori]`, `.quote list`).
  Alias `.qotd`, `.kata`, `.katamutiara`. Tanpa jaringan.
- **Kalender Hijriah/Jawa/weton + libur nasional + umur (`.kalender`)**:
  pengguna premium melihat tanggal hari ini (WIB) atau tanggal tertentu
  (`.kalender 17-08-1945` / `YYYY-MM-DD`) lengkap dengan Hijriah
  (`islamic-umalqura` via `Intl`), kalender Jawa, weton + neptu, dan tanda
  libur nasional. `.kalender libur [tahun]` menampilkan data tanam libur
  nasional 2026–2027; `.kalender umur <tanggal lahir>` menghitung usia dan
  ulang tahun berikutnya. Alias: `.tanggal`, `.weton`, `.hijriah`, `.libur`,
  `.umur`.
- **Zona waktu & waktu dunia (`.zona`)**: pengguna premium melihat waktu
  Indonesia (WIB/WITA/WIT + UTC) via `.zona`, jam kota besar dunia via
  `.zona dunia`, atau zona tertentu via `.zona Tokyo` / `.zona +8` /
  `.zona Asia/Jakarta` (alias kota/negara, offset tetap, nama IANA; selisih
  dari WIB sadar DST). Murni lokal lewat `Intl`, tanpa jaringan.
- **Formulir pendaftaran via chat (`.form`, `.formulir`)**: admin grup
  premium membuat formulir multi-pertanyaan (`.form buat <judul> |
  <tanya 1> | ...`, maks 8). Member mengisi bertahap lewat `.form isi`
  dengan wizard di memori (timeout 5 menit, ketik `batal` untuk berhenti,
  kirim ulang memperbarui jawaban). Admin melihat `.form lihat`, `.form
  hasil`, `.form buka|tutup`, `.form hapus`. Definisi + respons tersimpan
  di `form` pada `groups.json` (cap 200 pendaftar).
- **Word cloud & laporan mingguan (`.wordcloud`, `.laporan`)**: admin grup
  premium bisa membuat PNG word cloud dari kata populer (`.wordcloud [hari]`)
  dan laporan ringkas aktivitas grup (`.laporan [hari]`).
- **Statistik chat grup (`.statistik`)**: admin grup premium melihat total
  pesan, member aktif, jam tersibuk (WIB), top pengirim, dan kata populer
  untuk 1–30 hari terakhir. Data lokal di `data/chat-stats.json` tanpa
  menyimpan isi pesan, retensi 30 hari.
- **Absensi event via kode (`.absen`, `.hadir`)**: admin grup premium
  membuka sesi `.absen buka <kode> <durasi> <judul>`; member hadir lewat
  `.absen hadir <kode>` atau `.hadir <kode>`. Rekap `.absen rekap`, tutup
  `.absen tutup`. Sesi disimpan di `attendance` pada `groups.json`
  (satu sesi aktif per grup).
- **Katalog produk & pesanan (`.katalog`, `.order`)**: admin grup premium
  bisa menyimpan produk (`catalog { items }` di groups.json, cap 50 item,
  ikut backup/restore). Member memesan lewat `.order <id> <jumlah>
  [catatan]`; admin memproses `.order list|done|cancel`. Pesanan tersimpan
  di `data/shop-orders.json` (runtime, gitignored, cap 500 entri).
- **FAQ auto-reply (`.faq`)**: admin grup premium bisa menyimpan pasangan
  kata kunci dan jawaban (`faq { enabled, items }` di groups.json, cap 50
  entri × 60/500 karakter), ikut backup/restore grup. Pencocokan utuh per
  kata, case-insensitive, frasa terpanjang menang. Handler membalas pesan
  grup non-command saat FAQ aktif. Command: `.faq on|off|add|del|list|clear`.
- **Kalkulator premium (`.hitung`)**: `zakat`, `cicilan`, `bmi`, dan
  `diskon` lewat `src/lib/premium-calc.js` (tanpa jaringan). Khusus
  pengguna premium/owner; ekspresi matematika biasa tetap gratis. Parser
  angka menerima format ribuan Indonesia (`1.000.000`) dan desimal koma.
- **Polling native (`.poll`)**: voting WhatsApp asli via helper `poll`
  Baileys (`pollCreationMessageV3`, single-select) — `.poll <pertanyaan>
  | <pilihan 1> | <pilihan 2>`. Batas konservatif 2–12 pilihan, pertanyaan
  200 / pilihan 50 karakter, duplikat ditolak; gate admin grup (permission
  `tag`, tanpa syarat bot admin / premium). Alias `.voting`.
- **Word Filter (`.wordfilter`)**: kata terlarang per grup — `wordFilter
  { enabled, words }` di groups.json (overlay org/workspace ikut merge
  nested). Deteksi di guardian pipeline dengan batas kata (case-insensitive,
  "pak" ≠ "paket"), hukuman warn → mute → kick sesuai ambang, insiden
  bertipe `wordfilter`. Cap 50 kata × 40 karakter; ikut backup/restore
  grup. Command: `.wordfilter on|off|add|del|list|clear` (admin grup
  premium) + entri registry `.org set` (diarahkan ke command khusus).
- **Subscription Core (M1+M2)**: katalog paket (`individual_monthly`,
  `group_monthly`) dengan validasi schema + `lib/subscription.js` —
  lifecycle PENDING→ACTIVE→GRACE→EXPIRED/CANCELLED (state machine,
  transisi ilegal ditolak), entitlement resolver fail-closed, lazy expiry
  + grace 3 hari, `cancelAtPeriodEnd`, renewal rolling, audit via
  incident log. Keputusan produk terkunci: 30 hari rolling, grace 3 hari,
  renewal dari expiry lama, pembayaran manual (gateway terakhir).
- **Enforcement (M3)**: langganan aktif kini menutup gate premium —
  `isPremium` di handler (individual, `premiumFeatures`), kuota harian
  `dailyLimit` di users.js (top-up langsung saat beli, reset
  `max(limitMax, kuota)`), premium grup via `groupPremium` di
  `isPremiumGroup` tanpa menyentuh tier groups.json (compatibility mode
  sampai migrasi M7; legacy hangus + langganan aktif tetap premium).
- **Customer Commands (M4)**: `.plans` (etalase paket), `.subscribe`
  (order langganan; alias `.beli`, `.subscribe batal` membatalkan),
  `.myplan` (status + sisa waktu), `.renew` (perpanjang — sisa masa
  aktif menumpuk). Order manual `lib/billing.js`: state machine
  pending → approved/rejected/cancelled, satu order pending per
  subject, approve idempotent, audit incident log.
- **Billing Manual (M5)**: verifikasi order oleh owner bot — `.subs`
  (daftar order pending / semua), `.subacc <kode>` (setujui → aktivasi
  atau perpanjangan idempotent), `.subrej <kode> <alasan>` (tolak).
  Pelanggan dinotifikasi langsung di chat subject; gagal kirim tidak
  menggagalkan aktivasi. Pembayaran otomatis (gateway) menyusul —
  nanti hanya menambah order dengan source `gateway`.
- **Lifecycle Automation (M6)**: reminder otomatis H-7/H-3/H-1 sebelum
  langganan berakhir + pemberitahuan sekali saat masuk grace — sekali
  per threshold (`notified` di record subscription), dikirim sweeper
  per jam via `checkReminders()`; reconciliation kedaluwarsa massal
  dengan `sweepSubscriptions()` di sweeper yang sama. Lib bebas sock
  (return `[[jid, text]]`) — mudah diuji tanpa mock WhatsApp.
- **Migration & Release (M7)**: `.submigrate` (owner) memindahkan
  premium lama ke subscription dengan provenance `legacy_migration` —
  user premium.json (tanpa expiry) → `individual_monthly` default 30
  hari, grup tier premium → `group_monthly` dengan expiry `premiumUntil`
  asli. Idempotent (subject ber-sub aktif dilewati), jalur legacy tidak
  dimatikan otomatis (compatibility mode M3 tetap jalan sampai owner
  yakin mengosongkan premium.json / tier manual).
- **UI etalase interaktif**: seluruh permukaan pelanggan (`.plans`
  `.subscribe` `.myplan` `.renew`) dan verifikasi owner (`.subs`
  `.subacc` `.subrej`) tampil sebagai kartu foto premium + tombol
  quick_reply — ID tombol = command (tap `.subscribe <plan>` langsung
  jadi order, `.subacc <kode>` langsung approve). Notifikasi approve/
  reject ke pelanggan juga kartu. Kartu gagal kirim → fallback teks
  (dekorasi tidak mematikan pesan).
- **Katalog 4 paket**: 🎁 Trial 3 hari (GRATIS, khusus pengguna baru —
  `.claim`/`.klaim`, aktif langsung tanpa verifikasi owner, sekali per
  nomor seumur hidup, premiumFeatures + limit 30/hari), SHIRO Mingguan
  (7 hari, grace 1), SHIRO Bulanan (30 hari, grace 3), SHIRO Group Pro.
  Anti-farming: trial ditolak bila nomor pernah punya record subscription
  apa pun; order trial diblokir fail-closed di billing (harus lewat
  `.claim`). Tombol etalase sadar konteks (grup → Group Pro, pribadi →
  Trial/Mingguan/Bulanan).
- **Kebijakan akses fitur** (entitlement baru: `orgAccess`,
  `groupManageQuota`, `joinQuota`): `.org` khusus pelanggan aktif
  (free dibekukan otomatis saat langganan habis); `.join` free dilarang
  total, pelanggan dapat kuota mingguan (reset Senin 00:00 WIB);
  kelola grup (kick/promote/demote/close/open) dibatasi kuota mingguan —
  free 5/minggu, pelanggan hingga 200/minggu. Kuota disimpan per user
  (`weekly` di users.json) dengan reset otomatis.
- **Full Control Group Pro** (entitlement `fullControl`, hanya lewat
  Group Pro — premium individual tidak membuat grup premium):
  `.mutebot on|off` — member biasa di-mute, bot hanya menuruti admin
  grup & owner bot (fitur pasif antilink/jam tenang tetap jalan);
  mode fail-closed — langganan hangus → otomatis kembali 'all',
  perpanjang → mode tersimpan langsung efektif lagi.
- **Trial Group Pro 7 hari**: `.claim` di dalam grup (admin grup saja)
  → aktif langsung tanpa verifikasi; batas **3 grup per pengguna**
  (`claimedBy` di record subscription) + sekali per grup (anti-farming);
  lewat order diblokir fail-closed. Tombol etalase grup:
  🎁 Trial Grup 7 Hari / 👥 Group Pro / 🎁 Trial 3 Hari (per nomor).
- **Bantuan Nilai & Validasi Config — M21**:
  - **Registry key `.org set`**: `CONFIG_DOC` di `commands/organization.js`
    jadi satu sumber bantuan & validasi — 10 key (antilink, antilinkStrict,
    antispam, antiflood, punishment, customWelcome, customGoodbye, rules,
    quietStart, quietEnd). Key tak dikenal ditolak (fail-closed — tidak ada
    config hantu); key bersarang/basis-only (mediaControl, entrySecurity,
    smartModeration, locked, botMode, tier) diarahkan ke command khusus.
  - **Bantuan sadar nilai**: `.org set` tanpa argumen → daftar key + nilai +
    arti + contoh + arah command khusus; value tidak diisi → bantuan key itu;
    nilai invalid → error dengan format valid + contoh. Hapus key kini eksplisit
    via `-` (sebelumnya: value kosong menghapus diam-diam).
  - **Punishment ter-parse**: `.org set punishment warn:1 mute:3 kick:5` →
    objek ambang (sebelumnya string tersimpan tapi diabaikan engine).
  - **Sweep bantuan nilai**: ±25 pesan di group.js/owner.js/utility.js kini
    memuat nilai valid + arti + contoh saat value kosong/invalid (mutebot,
    antilink, setpunishment, grouplock, joinapproval, entrysecurity ×6,
    smartmod ×3, permission ×2, announce cancel, policy ×4, analytics ×2,
    audit, quietset/quietaku, tr, addowner, ban).
  - **`.ban` ketat**: token mirip durasi tapi invalid (`7dx`) ditolak dengan
    format — tidak lagi diam-diam jadi alasan + ban permanen.
  - `ringkasConfig` merender nilai objek sebagai JSON — punishment/
    mediaControl tidak tampil `[object Object]` lagi.
- **Identitas SHIRO — M20: Nama dari Riwayat Pesan**:
  - **Fallback riwayat store**: welcome/goodbye/promote/demote yang
    record usernya belum punya nama sekarang men-scan pushName dari
    riwayat pesan in-memory (`findRecentPushName`, 5000 pesan, terbaru
    dulu, cocok digit lintas domain JID). Menutup celah pesan
    history-sync & yang ter-drop queue — keduanya tersimpan di store
    tapi tidak lewat handler.
  - Hasil scan langsung dipersist ke record user (`updateIdentity`) —
    lookup berikutnya instan tanpa scan.
  - Batas jujur: nama buku kontak HP owner tidak disinkronkan WhatsApp
    ke bot (device-local), dan `onWhatsApp` hanya mengonfirmasi
    keberadaan nomor — nama yang tersedia tetap `notify`/pushname
    orang tersebut.
- **Identitas SHIRO — M19: Nama, ID Ramah & Org dari Private Chat**:
  - **Nama, bukan JID mentah**: welcome/goodbye/promote/demote kini
    menampilkan pushname (di-capture handler ke record user) — LID
    di-resolve ke PN supaya mention WhatsApp bisa merender nama kontak.
    Kartu organisasi menampilkan `Owner: *Nama* (@digits)` alih-alih
    JID mentah. Nama belum dikenal → fallback `@digits` (perilaku lama).
  - **SHIRO ID ramah**: `shiro-grb-xxxxxxxx` (grup) & `shiro-us-xxxxxxxx`
    (user) — di-generate sekali, tersimpan permanen (groups.json /
    users.json). Command `.id`: di grup = ID grup, di DM = ID diri.
    Org/workspace pakai format lawas (`org-*`/`ws-*`) — tanpa migrasi
    merusak. `shiroId` bukan bagian backup/restore (identitas, bukan
    config).
  - **`.org` dari private chat**: `grup/pindah/lepas/info/config/set`
    menerima referensi grup eksplisit (SHIRO ID / JID / nama
    terdaftar) saat di DM; `setws/setorg` DM menerima ref ws/org.
    Di dalam grup — format lama utuh (target = grup ini).
  - **Transfer owner** `.org owner <org> <nomor|shiro-us-id>` — ID user
    di-resolve ke PN hasil resolve (bukan menebak digit LID yang bukan
    nomor HP); tampilan owner ramah nama.
  - Owner Center: `/api/groups` membawa `shiroId`; tabel dashboard
    menampilkan ID ramah. Modul baru `lib/shiro-ids.js` (murni
    format/generasi — penyimpanan tetap di store masing-masing).
- **SHIRO Group Control — M18: Anti-Spam Pola (Fase 01 tuntas)**:
  - **Ring spam terkoordinasi**: teks ternormalisasi (case + spasi)
    identik dari ≥ 3 member berbeda dalam 60 dtk → `antispam_ring` —
    menutup celah antispam lama yang hanya menangkap pengulangan
    per-pengirim. Teks < 15 char tidak terdeteksi (obrolan wajar).
  - **Pola ekstrem satu pesan**: run huruf ≥ 50 atau ≥ 30 emoji →
    `antispam_pola`. Pemisah/whitespace/tanda baca tidak dihitung —
    teks format wajar lolos.
  - Gate policy `antispam` yang sama (tanpa key policy baru); hukuman
    lewat pipeline yang ada (warning → mute → kick sesuai ambang),
    insiden + security report ikut menghitung tipe baru. Deterministik,
    tanpa AI.
- **Owner Center — M17: Command Proxy (Fase 04 tahap 2)**:
  - **`POST /api/command`** — satu-satunya jalur tulis dashboard,
    opt-in via `OWNER_CENTER_PROXY=1` (tanpa opt-in → 403). Body
    `{ text, group? }`, JSON-only, cap 4KB, rate limit 30/menit, satu
    konkurensi (409).
  - **Jalur handler asli** (`center/proxy.js`): pesan sintetis
    sender=owner → `smsg` → `handler` — tidak ada logika command yang
    diduplikasi, perilaku identik dengan ngetik di WA. Balasan tetap
    terkirim ke WhatsApp dan di-capture untuk respons web (konten
    transien feedback seperti card "sedang diproses" disaring).
  - **Audit**: tiap eksekusi tercatat insiden `center` (ok/failed,
    actor `owner-center`) — termasuk yang gagal.
  - Dashboard: panel "Jalankan Command" muncul hanya saat proxy aktif
    (flag `proxy.enabled` di `/api/status`).
  - Trust model didokumentasikan: pemegang token = setara owner bot;
    semua lapisan (loopback default, tanpa CORS, auth timing-safe)
    tetap berlaku.
- **Owner Center — M16: Dashboard Read-Only (Fase 04 tahap 1)**:
  - **`src/center/`**: server `node:http` + dashboard satu halaman
    (self-contained, tanpa dependency/aset eksternal). Env
    `OWNER_CENTER_TOKEN` (min 8 karakter, **fail-closed** — tanpa token
    server tidak dibuat), `OWNER_CENTER_HOST` (default `127.0.0.1`),
    `OWNER_CENTER_PORT` (default `8787`).
  - **Auth**: Bearer token untuk `/api/*` (perbandingan timing-safe
    sha256); halaman dashboard menerima token via `?token=` sekali lalu
    pindah ke sessionStorage + bersihkan URL. Query tidak pernah di-log.
  - **Read-only ditegakkan**: selain GET → 405; tanpa CORS header;
    `cache-control: no-store` + CSP `default-src 'none'` (connect hanya
    same-origin). Command proxy (jalur tulis) sengaja belum dibangun.
  - **Endpoint**: `/api/status` (versi, uptime, memori, connection
    monitor, queue stats), `/api/groups` (tier, proteksi efektif,
    guardian, health score), `/api/subscriptions` (+ order pending),
    `/api/incidents?limit=`, `/api/analytics?days=` — murni koleksi dari
    sumber yang ada (`listGroupIds`/`listSubscriptions` baru, read-only).
  - Wiring `index.js`: start setelah socket siap, `onShutdown` close;
    gagal start tidak mematikan bot.
- **SHIRO Group Control — M15: Silent Group Experience (Fase 02)**:
  - **Kartu batch anti-spam**: satu event participants dengan banyak
    member (add massal / kick raid / promote ramai) kini terkirim
    **satu kartu gabungan** dengan semua mention, bukan N kartu;
    aturan grup ikut sekali per event. Member tunggal — format lama
    tetap.
  - **Jam tenang per-user** `.quietaku 22-6|off` (WIB, boleh lewat
    tengah malam): reminder langganan (DM non-urgent) **ditunda** ke
    sweep berikutnya — tidak ditandai terkirim, tidak dibuang. Perintah
    bot tetap jalan; kartu grup sudah tunduk jam tenang grup.
  - Sisa Fase 02: welcome adaptif (sengaja ditahan — ranah AI,
    keputusan owner: jangan buru-buru).
- **SHIRO Group Control — M14: Admin Activity Audit**:
  - **`.audit [1-90 hari]`**: agregasi insiden per actor manusia dalam
    window — total aksi, top 3 type, aktivitas terakhir; aksi otomatis
    (guardian/risk_engine/system) dihitung terpisah. Gate admin grup
    (data yang sama dengan `.modlog`, tidak ada gate premium baru).
  - Sumber: `incidents.json` yang sudah ada — **tanpa store/data baru**;
    actor `-`/bot tidak dianggap admin. `lib/analytics.js`:
    `adminAudit()`; urutan top-type deterministik.
- **SHIRO Group Control — M13: Group Health Score**:
  - **`.grouphealth`** (admin + Group Pro/organisasi): skor kesehatan
    grup 0–100 dari 4 faktor terbobot — proteksi (30: antilink/antispam/
    antiflood/mediaControl/smartmod), stabilitas member (25: rasio
    join-leave), beban moderasi (25: insiden per 100 pesan),
    konsentrasi risiko (20: member dengan warning menumpuk).
  - Level 🟢 sehat (≥75) / 🟡 perlu perhatian (≥50) / 🔴 kritis, plus
    saran perbaikan untuk faktor di bawah 60 (terburuk dulu).
  - Sumber data: agregat harian M10 + guardian — tanpa data baru,
    tanpa PII. Grup tanpa data tercatat dijawab jujur (null), tidak
    mengarang skor. `lib/analytics.js`: `healthScore()` +
    `healthSuggestions()`.
- **SHIRO Group Control — M12: Guardian Recovery**:
  - **Deteksi bot dicabut admin / dikeluarkan**: event participants di
    grup aktif (Group Pro/organisasi) → DM owner: proteksi grup itu mati
    (antilink/antispam/antiflood berhenti) beserta ID grup. Bot
    dipromosikan lagi → kabar *proteksi pulih*.
  - **`.leavegc` tidak alarm**: keluar atas permintaan owner ditandai
    sekali pakai (TTL 60 dtk) — event `remove` yang menyusul redam;
    `remove` nyata berikutnya tetap alarm. Gagal keluar → tanda dibuang.
  - **Insiden** `bot_demoted` / `bot_removed` / `bot_promoted` (aktor =
    yang mencabut/mempromosikan) + cooldown notifikasi 10 menit per
    (grup, jenis) anti replay. DM owner fail-soft per tujuan; insiden
    tetap tercatat walau notifikasi gagal. Modul `lib/recovery.js`,
    state in-memory saja (tanpa store JSON baru).
- **SHIRO Group Control — M11: Smart Moderation**:
  - **Risk Analysis** (`lib/smart-moderation.js`): skor risiko 0–100 per
    pesan dari pelanggaran terdeteksi + sinyal teks (minta OTP, judi
    online, iming-iming hadiah, investasi cepat, ajakan klik) + riwayat
    warning. Level low/medium/high.
  - **Sinyal AI advisory (opt-in)** `.smartmod ai on` — skor AI hanya
    MENAMBAH risiko, tidak pernah jadi eksekutor; hanya teks bersinyal
    yang dikirim ke API, cache 10 menit, timeout 8 dtk, gagal = tanpa
    sinyal AI (fail-closed, aturan deterministik tetap jalan).
  - **Policy Engine eskalasi** `.smartmod on|off`, `.smartmod escalate
    on|off`, `.smartmod threshold <mute> <kick>`: ambang skor menaikkan
    hukuman (warn → mute → kick), tidak pernah menurunkan; ambang
    jumlah warning tetap jadi dasar.
  - **Flag audit** `.smartmod test <teks>`: pesan tanpa pelanggaran
    aturan tapi berisiko tinggi → insiden `risk_flag` (admin meninjau,
    tidak dihapus/dihukum), cooldown 5 menit per member.
  - `.guardian` menampilkan status smart moderation; config tersimpan di
    groups.json/overlay (key `smartModeration`, merge nested), ikut
    backup/restore & template policy (strict-security dsb.).
- **SHIRO Group Control — M10: Advanced Analytics**:
  - **Agregat harian per grup** di `data/analytics.json`: jumlah pesan,
    command, join/leave, insiden per tipe, histogram jam WIB. Direkam
    hanya untuk grup aktif (premium/organisasi) — **tanpa isi pesan,
    nama, nomor, atau ID member**; retensi **90 hari** dibersihkan
    sweeper (`sweepAnalytics`). Tidak ada backfill/rekayasa data historis
    sebelum pencatatan dimulai.
  - **`.analytics [7d|30d|90d]`** (alias `.insight`): pesan, command,
    hari aktif, pertumbuhan member (+join/-leave/net), insiden moderasi
    per 100 pesan + rincian tipe, jam sibuk WIB, pembanding periode
    sebelumnya (null bila periode pembanding belum tercakup), risiko
    member tertinggi. Gate Group Pro/organisasi.
  - **`.analytics trend [durasi]`**: deret harian sejak pencatatan
    pertama — hari sebelum data ada tidak dikarang.
  - **Insiden terhitung otomatis** dari `recordIncident` (hanya angka +
    tipe, detail/aktor/target tidak disalin ke analytics.json); hook
    pesan & command di handler, hook join/leave di participants;
    `.allmenu` memadatkan kategori panjang agar tetap muat batas kartu.
- **SHIRO Group Control — M9: Policy Management**:
  - **Template kebijakan** `.policy templates` / `.policy show`:
    6 template tervalidasi (community-standard, gaming-community,
    marketplace, education, strict-security, announcement-only).
  - **Preview & apply** `.policy preview`, `.policy apply <template>`
    (multi-grup / `all` khusus owner); cakupan semua key Group Control
    termasuk entrySecurity. Grup di dalam organisasi ditulis ke overlay
    grup sehingga policy menang atas config org/workspace.
  - **Import/export JSON** `.policy export` / `.policy import <json>` —
    validasi ketat, key tak dikenal & nilai liar diabaikan; isolasi
    penuh (tidak ada store policy kedua, data tetap di groups.json /
    organizations.json).
  - **Versioning & rollback** `.policy history` / `.policy rollback <v>`
    — 20 versi terakhir per scope (grup / `org:` / `ws:`), rollback
    tercatat sebagai versi baru; setiap penerapan tercatat insiden
    `policy`.
  - **Policy org/workspace** `.policy org <orgId> <template>` dan
    `.policy ws <wsId> <template>` diwarisi ke grup turunan.
  - **Merge config nested** — `getGroupConfig` kini merge objek
    `mediaControl`, `punishment`, `entrySecurity` sehingga overlay
    parsial tidak menghapus key sibling dari lapisan di bawahnya.
- **SHIRO Group Control — M8: Entry Security & Anti-Raid**:
  - **Join approval** `.joinapproval on|off`, `.joinrequests`,
    `.joinapprove` / `.joinreject` — memakai API Baileys
    `groupJoinApprovalMode`, `groupRequestParticipantsList/Update`;
    kegagalan API dikembalikan jelas dan dicatat `result: failed`.
  - **Verifikasi member** `.verify` / `.unverify` + policy
    `.entrysecurity verification on|off`; member baru dibatasi memakai
    command sampai verified/grace habis (fail-closed).
  - **Anti-raid** ambang join per window (`.entrysecurity antiraid`,
    `threshold`, `window`, aksi `alert|kick`), **join cooldown**
    (keluar→masuk ulang), flag suspicious join (non-admin add, LID-only,
    method join).
  - **Audit join** lengkap di `data/entry.json` (retensi 7 hari) +
    insiden `join`, `join_request`, `join_approve`, `join_reject`,
    `join_raid`, `join_cooldown`, `verify`, `unverify`; outcome API
    tercatat di field `result`.
  - Event `group.join-request` terpasang di `index.js`; hook join/leave
    di `participants.js`; tick automation kini fail-closed saat Group Pro
    hangus; actor insiden Guardian/`unwarn`/`gunban` diperbaiki;
    parser punishment disatukan di `groups.js`.
- **SHIRO Group Control — Phase 7: Intelligence & Analytics**:
  - `.groupstats` / `.securityreport` / `.weeklyreport` / `.activity`:
    laporan keamanan 7 hari — status proteksi, insiden per tipe, pesan
    dihapus, warning, kick, mute, ban internal, top risiko member.
  - `.topwarn`: peringkat warning aktif per member.
  - `.incident` / `.modlog`: riwayat insiden & moderasi grup.
  - `.memberstats`: alias `.memberinfo` dengan skor risiko 0-100
    (`riskScore`, 20 per warning aktif).
  - `src/lib/analytics.js` membaca langsung `incidents.json` +
    `guardian.json` (tanpa data duplikat); `incidentsByChat()` helper.
- **SHIRO Group Control — Phase 6: Automation**:
  - `.announce <durasi> <teks>` (sekali) dan `.announce every <durasi>`
    (berulang) + `.announce list` / `.announce cancel <id>` — jadwal
    persisten di `automation.json`.
  - `.lockdown [durasi]` / `.lockdown off`: tutup grup sementara, buka
    otomatis saat durasi habis (tick 60 detik).
  - Auto rules: peraturan grup (`.setrules`) otomatis dikirim kartu saat
    member baru join, berdampingan dengan welcome.
  - Satu tick scheduler 60 detik untuk pengumuman + auto unlock; semua
    aksi tercatat insiden `automation`.
- **SHIRO Group Control — Phase 5: Permission System**:
  - **Role internal** `.setrole <target> moderator|member` — role SHIRO
    tidak memberi hak admin WhatsApp; admin grup/owner tetap bypass.
  - **Matriks permission** `.permission moderator <perm> on|off` (warn,
    mute, kick, ban, info, config, promote, add, tag) + override per
    member `.permission member <target> <perm> on|off`.
  - **Kedaluwarsa role** (opsional), fail-closed: member tanpa role /
    permission tak dikenal = ditolak; db rusak tidak memberi izin.
  - **Audit** perubahan role & permission tercatat insiden `role` /
    `permission`. Semua gate command moderasi di group.js memakai
    permission matrix.
  - Command: `.permission`, `.setrole`, `.permissions`.
- **SHIRO Group Control — Phase 4: Group Administration**:
  - Konfigurasi grup via bot (Group Pro): `.setname`, `.setdesc`,
    `.setppgc` (kutip/kirim gambar), `.setrules` + `.rules` (peraturan
    tampil kapan saja).
  - **Member management**: `.add` (tambah nomor ke grup, pakai kuota
    kelola grup + bot wajib admin).
  - **Kunci konfigurasi** `.grouplock on|off`: membekukan perubahan
    konfigurasi grup (setname/setdesc/setppgc/setrules/restore) kecuali
    owner bot.
  - **Backup & restore** `.groupbackup` (JSON siap salin) dan
    `.grouprestore` — whitelist key + validasi tipe; input liar
    diabaikan, bukan crash; semua perubahan config tercatat insiden
    `config`.
- **SHIRO Group Control — Phase 3: Content Control**:
  - `.mediacontrol <jenis> <all|admin|off>` per grup untuk 11 jenis:
    text, image, video, audio, document, sticker, location, contact,
    poll, forward, mention. `admin` = hanya admin, `off` = dilarang
    untuk member (admin tetap lolos), `all` = bebas.
  - Evaluasi lewat Guardian Engine yang sama → hapus + warning +
    punishment + insiden (`type: content`); policy terisolasi per grup
    & bisa diwariskan dari organisasi.
- **SHIRO Group Control — Phase 2: Member Control**:
  - **Ban internal grup** `.ban` / `.unban` (admin grup): member tidak
    bisa memakai command SHIRO di grup itu — tidak dikeluarkan dari WA.
    Owner tetap memakai `.ban` global; terisolasi per grup; fail-closed
    saat Group Pro hangus.
  - **Mute manual** `.mute [target] [durasi]` / `.unmute` (Group Pro),
    durasi memakai format `30m/2h/7d`, default 1 jam.
  - **Member info** `.memberinfo` / `.checkmember`: role, warning aktif,
    status mute, ban internal, 5 riwayat insiden terakhir.
  - **Reset moderasi** `.resetmember`: bersihkan warning + mute + ban
    dalam satu langkah (riwayat insiden tetap untuk audit).
  - Audit insiden untuk kick/promote/demote/mute/unmute/ban/unban/
    resetmember; helper `incidentsByTarget()` untuk riwayat per member.
- **SHIRO Group Control — Phase 1: Guardian Foundation**:
  - **Guardian Engine** (`src/lib/guardian.js`): satu pintu evaluasi
    antilink WA, antilink strict (semua URL), antispam (3x teks sama/30
    detik), antiflood (8 pesan/10 detik) → warning → punishment →
    insiden. Policy diwariskan Organization > Workspace > Group lewat
    `getGroupConfig`; tiap grup terisolasi.
  - **Punishment engine**: ambang warn/mute/kick (default 1/3/5) via
    `.setpunishment warn:1 mute:3 kick:5`, warning aktif kedaluwarsa 7
    hari, eskalasi otomatis.
  - **Warning engine**: `.warn`, `.unwarn`, `.warnings` — riwayat per
    member + waktu, tercatat di incidents (audit).
  - **Mute internal** per member per grup (diabetes 1 jam saat ambang
    mute): command member dibisukan, fail-closed saat Group Pro hangus,
    pengumuman ber-cooldown 5 menit.
  - **Command baru**: `.antispam`, `.antiflood`, `.setpunishment`,
    `.guardian`, `.warn`, `.unwarn`, `.warnings`; `.antilink strict`
    untuk blokir semua URL.
  - **Fail-safe**: tanpa bot admin tidak ada tindakan (delete/kick);
    admin & owner bebas; grup free tidak menjalankan Guardian otomatis.
  - Sweep kedaluwarsa warning/mute terpasang di loop berkala index.js.
- **Group Pro include premium untuk akun pembeli** (dipermudah sesuai
  arahan owner): saat langganan grup diaktifkan (order approve / trial
  klaim), akun pembeli/penklaim otomatis dapat **premium user-level**
  dengan expiry sama dengan langganan grupnya — global seperti premium
  individual, bukan benefit member-grup. Pembeli yang sudah punya
  premium sendiri tidak ditimpa. Tidak ada logika konteks-grup.
- **Auto-leave grup**: langganan Group Pro yang grace-nya lewat tanpa
  perpanjang → bot keluar dari grup otomatis (dicek sweeper per jam,
  ditandai `leftAt`, gagal kirim dicoba ulang). Fitur premium & org
  membeku otomatis via entitlement fail-closed. Grup hasil migrasi
  legacy tidak diejek keluar — keputusannya milik owner.
- **SHIRO Coin** (fondasi monetisasi, Pillar 05): ledger pra-bayar
  `data/coins.json` (atomic, audit 50 tx/user) + konversi satu arah ke
  saldo — `.coin` (cek), `.convert <jumlah>` (kurs 1 coin = 100 saldo),
  `.coinadd <nomor> <jumlah>` (owner, wajib incident log). Payment
  gateway sengaja terakhir: sumber coin saat ini grant manual owner.
- Pindah workspace: `.org pindah <ws>` (owner organisasi) — grup berpindah
  antar workspace dalam organisasi yang sama, config overlay ikut.
- Preferensi `.senyap` (per user): anggota yang tidak mau di-tag bisa
  opt-out sendiri — `.tagall`/`.hidetag` otomatis melewati mereka
  (mention & teks). Toggle gratis, tersimpan di profil user.
- Security overview: `.security` (owner) — insiden 24 jam per type, total
  tersimpan, ban aktif + tiga terbaru. Melengkapi `.incidents` (detail).
- Eskalasi antilink otomatis: config `antilinkKick` (berjenjang) —
  pelanggar ke-N di-kick otomatis (mis. `.org setorg antilinkKick 3`),
  hitungan dari incident log; kick superadmin gagal dengan aman dan
  tetap tercatat.
- Incident log (Pillar 01): jejak audit aksi keamanan — antilink
  (penghapusan link), ban/unban — tercatat di `data/incidents.json`
  (gitignored, cap FIFO 500). Review via `.incidents [jumlah]` (owner).
- Jam tenang (quiet hours) berjenjang: `quietStart`/`quietEnd` (jam WIB,
  boleh lewat tengah malam) via `.org setorg/setws/set` atau `.quietset
  22-6` per grup premium. Selama jam tenang welcome/goodbye/kartu
  promote/demote dan peringatan antilink disenyapkan — penghapusan link
  tetap berjalan (keamanan senyap).
- README: panduan komunitas multi-grup — konsep, matriks peran, command
  `.org`, config berjenjang, dan catatan perilaku antilink (kebalikan
  owner/admin, syarat bot admin).
- Goodbye custom berjenjang: `.org setorg/setws/set customGoodbye <teks>`
  (placeholder `{user}` `{grup}` `{total}` — total = sisa member) + command
  per-grup `.goodbyeset` untuk grup premium (cermin `.welcomeset`,
  reset dengan `hapus`). Precedence sama: grup > workspace > organisasi.
- Welcome per organisasi: `.org setorg customWelcome <teks>` (placeholder
  `{user}` `{grup}` `{total}`) berlaku untuk semua grup anggota org —
  config berjenjang org → ws → grup, paling spesifik menang; kosongkan
  value untuk kembali ke `.welcomeset` per grup.
- Akses `.org` berbasis peran: **owner bot** (semua) > **owner organisasi**
  (kelola org-nya: workspace, grup, config setorg/setws) > **admin
  workspace** (daftar/lepaskan grup + config grup di ws-nya saja).
  Fail-closed: peran tak dikenali selalu ditolak. `.org buat` kini
  self-service untuk semua user (maks 3 organisasi per nomor), `.org
  owner <org> <nomor>` transfer kepemilikan (owner bot) — sekaligus
  memperbaiki data owner lama yang tersimpan sebagai digit LID.
- Pillar 03 — Multi-Group Management (65%): command owner `.org` untuk
  mengelola Organization → Workspace → Groups dari chat (`daftar`, `buat`,
  `ws`, `grup`, `lepas`, `info`, `config`, `set`). Lookup organisasi &
  workspace menerima id atau nama persis.
- Antilink terpusat berjenjang: config organisasi kini dieksekusi handler
  via `getGroupConfig()` — `.org setorg antilink on` menyalakan antilink
  untuk semua grup dalam organisasi, `.org setws` untuk satu workspace,
  `.org set` untuk satu grup (paling spesifik menang; hapus key dengan
  mengosongkan value → kembali ke tingkat atas / basis `groups.json`).
  Berlaku tanpa peduli tier premium grup — keputusan ada di owner bot.
- API config berjenjang di `lib/organization.js`: `updateOrgConfig` &
  `updateWorkspaceConfig` (nilai null menghapus key); skema data kini
  menyimpan `config` di tingkat org dan workspace.
- Lapisan typecheck TypeScript tanpa build step: `npm run typecheck`
  (`tsc --noEmit` + `checkJs` atas JS eksisting — runtime tetap JS murni,
  `engines >= 22.13` tidak perlu type-stripping). Konfigurasi `strict`
  inkremental: `noImplicitAny`, `useUnknownInCatchVariables`, dan
  `noUncheckedIndexedAccess` ditangguhkan (±658 temuan implicit-any) untuk
  dibereskan bertahap per direktori.

### Diperbaiki
- Bug yang tersingkap typecheck: catch handler `lib/participants.js`
  mereferensi variabel `update` yang tidak ada (ReferenceError menelan
  error asli); dead code `timeout.unref` di Promise (`core/lifecycle.js`);
  listener `sock.ev.on('error')` yang bukan event Baileys (`src/index.js`,
  tidak pernah menyala); `Date.getYear()` deprecated (`utils/message.js`).

## [2.4.1] — 2026-12-30

### Keamanan
- Fallback API key NVIDIA yang hardcoded dihapus (`config.js`) — key wajib
  via env `NVIDIA_API_KEY` (contoh: `.env.example`). Tanpa env, bot tetap
  hidup; fitur AI balas error ramah (guard di `lib/ai.js`).
- `data/owner.json` & `data/premium.json` tidak lagi ter-track git (file
  lokal tetap); `session.bak*/` masuk `.gitignore`.
- Tindakan owner yang tersisa: **rotasi key NVIDIA yang lama** — masih ada
  di histori commit, harus dianggap bocor (R-06).

### Diperbaiki
- TD-18: `LOG_LEVEL=silent` kini benar-benar membungkam logger aplikasi
  (cek eksplisit level) + test subprocess (#75).
- Boot log membaca versi dari `package.json` — fallback hardcoded `2.1.0`
  basi dihapus; versi salah tampil saat run `node src/index.js` langsung.

### Ditambahkan (tooling pengujian — di luar runtime produk)
- Production validation plan (`VALIDATION_PLAN.md`) + hasil run #1
  (`VALIDATION_REPORT.md`): soak harness sintetis (`scripts/soak-harness.js`)
  dan external metrics sampler (`scripts/metrics-sampler.js`, resolve PID
  via pgrep `--match`).

### Diubah
- Closeout roadmap 2.x: `store.loadMessage` pakai index jid:id (TD-16) —
  tidak ada lagi linear scan sampai 5000 pesan; status TD/risk final (#71).

## [2.4.0] — 2026-12-30

### Ditambahkan
- Command diagnostik owner-only: `.health` (ringkasan runtime),
  `.diagnostic`/`.diag` (detail koneksi + metrics + error terakhir),
  `.logs` (tail 500 baris log sebagai dokumen), alias `.plugins`.
- Modul metrics counter ringan (`src/infrastructure/metrics/`): pesan
  diterima/duplikat-dilewati, error pemrosesan, command didispatch.
- CHANGELOG.md ini + status fase 2.x di ROADMAP.md.

### Diubah
- Suite test restrukturisasi (Phase 06): `test/unit` (20), `test/integration`
  (4), `test/regression` (3), `test/stress` (2) — 171 test total.
- Regression test mengunci bug audit lama: replay transfer `.tf` (R-01),
  recovery JSON korup (F-15), rollback reload plugin (F-12).

## [2.3.0] — 2026-12-30

### Ditambahkan
- `JsonStore` terpusat (`src/infrastructure/storage/`): atomic write,
  deteksi + recovery file korup (arsip `.corrupt-*`, fallback `.bak`),
  schema versioning (meta sidecar) + migrasi ber-snapshot.
- Backup manager: snapshot `data/*.json` berkala ke `backups/` dengan
  retensi (`SHIRO_BACKUP_KEEP`, default 12; interval 6 jam).
- `ConnectionMonitor`: state machine koneksi (idle→connecting→online⇄
  reconnecting→fatal/stopped), counter reconnect, watchdog degraded +
  reconnect manual, `stats()` untuk diagnostik.

### Diubah
- users/bans/groups/idempotency bermigrasi ke `JsonStore` (API publik tetap).
- Owner/premium JID set di-cache (fingerprint mtime+size) — tidak ada baca
  disk per pesan.

## [2.2.0] — 2026-12-30

### Ditambahkan
- Message processing engine: deduplicator TTL (anti redelivery), message
  queue (ordering per-chat FIFO, concurrency global, bound per-chat + buang
  terlama, timeout per task, fair round-robin).
- Idempotency store persisten — `.tf` terkunci per message-id
  (`data/idempotency.json`, TTL 24 jam) anti transfer ganda.
- Plugin Runtime 2.0: fingerprint mtime+size (tanpa re-import per pesan),
  validasi export, reload transaksional dengan rollback, unload resource,
  timeout eksekusi 30s, deteksi command duplikat, health status.
- `.addplugin` mencadangkan versi lama ke `.bak`; `.listplugin`/`.plugins`
  menampilkan kesehatan plugin.

## [2.1.0] — 2026-12-30

### Ditambahkan
- Logger terpusat: console berwarna + file JSONL `logs/shiro.log`, rotasi
  ukuran 5MB, retensi 5 file, append-safe (crash-proof).
- Taksonomi error terstruktur (`src/errors/`): ShiroError + subclass
  (Connection/Storage/Plugin/Validation/Handler) + `classifyError()`.
- Lifecycle manager: state booting→running→shutting-down→stopped, cleanup
  LIFO ber-urutan dengan timeout, process guard (uncaughtException fatal →
  shutdown terkontrol; unhandledRejection non-fatal).

### Diubah
- ±60 call site `console.*` dan `process.exit(1)` liar dialihkan ke logger
  & lifecycle; 4 jalur connection fatal kini shutdown terkelola.

## [2.0.1] / [2.0.0] — baseline pra-roadmap 2.x

- Rilis fitur sebelum audit engineering; baseline 71 test.
- Audit Phase 00: ARCHITECTURE.md, AUDIT_REPORT.md (F-01…F-24),
  TECHNICAL_DEBT.md (TD-01…TD-17), RISK_REGISTER.md (R-01…R-12).