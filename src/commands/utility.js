// Command tools tambahan: kalkulator, hash, base64, password, QR, shortlink,
// cuaca, Wikipedia, translate, DNS, info npm, pengingat, sticker converter.

import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import sharp from 'sharp';
import { thumbnail } from '../config.js';
import { box, ogThumb, styleContext } from '../lib/style.js';
import { evaluate } from '../lib/calc.js';
import {
  parseAngka,
  zakatMal,
  cicilan,
  bmi,
  diskon,
  splitBill,
  hppMargin,
  investasiMajemuk,
  ppn,
  pph21,
  thrProrata,
  ZAKAT_NISAB_DEFAULT,
} from '../lib/premium-calc.js';
import { parseDuration, sisaWaktu } from '../lib/bans.js';
import {
  getZoneInfo,
  indonesiaTime,
  worldTime,
  suggestZones,
  formatClock,
  WIB_ZONE,
} from '../lib/timezone.js';
import {
  parseDateInput,
  dateInfo,
  todayInJakarta,
  holidaysForYear,
  availableHolidayYears,
  hitungUmur,
  wetonFromDate,
  parseWetonInput,
  cekKecocokan,
  formatDateId,
} from '../lib/calendar-id.js';
import {
  QUOTE_CATEGORIES,
  resolveCategory,
  listCategories,
  quoteOfDay,
  randomQuote,
} from '../lib/quotes.js';
import {
  TRIVIA_CATEGORIES,
  resolveTriviaCategory,
  listTriviaCategories,
  factOfDay,
  randomFact,
  startQuizSession,
  getQuizSession,
  clearQuizSession,
  checkQuizAnswer,
  formatQuizOptions,
} from '../lib/trivia.js';
import {
  SCRIPT_LABELS,
  resolveScript,
  detectScript,
  toAksara,
  fromAksara,
  getAksaraTable,
} from '../lib/aksara.js';
import {
  MAX_SUMMARY_INPUT,
  summarizeText,
} from '../lib/summarize.js';
import {
  PANTUN_THEMES,
  PANTUN_MAX_BATCH,
  resolvePantunTheme,
  listPantunThemes,
  generatePantun,
  generatePantunBatch,
  generatePuisi,
  formatPantun,
  formatPuisi,
} from '../lib/pantun.js';
import {
  PERIBAHASA_KIND_LABELS,
  PERIBAHASA_PAGE_SIZE,
  resolvePeribahasaKind,
  searchPeribahasa,
  randomPeribahasa,
  peribahasaOfDay,
  getPeribahasaPage,
  formatPeribahasa,
} from '../lib/peribahasa.js';
import {
  GENDER_LABELS,
  NAMA_BAYI_MAX_COUNT,
  resolveGender,
  generateNamaBayi,
  searchNamaBayi,
  formatNamaBayiList,
} from '../lib/nama-bayi.js';
import {
  ACTIVITY_LEVELS,
  GOALS,
  resolveActivity,
  resolveGoal,
  analyzeKalori,
} from '../lib/kalori.js';
import {
  GELAS_ML,
  kebutuhanAir,
  kebutuhanTidur,
} from '../lib/air-tidur.js';
import { klasifikasiTekanan } from '../lib/tekanan-darah.js';
import {
  SIKLUS_DEFAULT,
  masaSubur,
  infoKehamilan,
} from '../lib/subur.js';
import { jadwalImunisasi } from '../lib/imunisasi.js';
import {
  SAINS_KATEGORI,
  resolveKategori,
  listKategori,
  randomEksperimen,
  formatEksperimen,
} from '../lib/sains-anak.js';
import {
  POMODORO_FOCUS_MIN,
  POMODORO_BREAK_MIN,
  formatDurasi,
  startPomodoro,
  getPomodoro,
  stopPomodoro,
  startStopwatch,
  getStopwatch,
  stopStopwatch,
} from '../lib/pomodoro.js';
import {
  toHijaiyah,
  getHijaiyahTable,
} from '../lib/hijaiyah.js';
import {
  SOAL_JENJANG,
  SOAL_MAPEL,
  resolveJenjang,
  resolveMapel,
  listSoalKategori,
  startSoalSession,
  getSoalSession,
  clearSoalSession,
  checkSoalAnswer,
} from '../lib/soal.js';
import {
  TESAURUS,
  cariTesaurus,
  saranTesaurus,
  formatTesaurus,
} from '../lib/tesaurus.js';
import {
  KATA_BAKU,
  cekEjaan,
  perbaikiEjaan,
} from '../lib/ejaan.js';
import {
  DONGENG,
  resolveDongeng,
  randomDongeng,
  startDongengSession,
  getDongengSession,
  clearDongengSession,
  paragrafLanjutan,
  formatBab,
  formatListDongeng,
} from '../lib/dongeng.js';
import {
  MATERI,
  resolveMateri,
  formatListMateri,
  formatMateri,
} from '../lib/materi.js';
import {
  analisisTeks,
  formatWordcount,
} from '../lib/wordcount.js';
import {
  RUNDOWN_MAX_ITEMS,
  parseRundown,
  formatRundown,
} from '../lib/rundown.js';
import {
  SURAT_JENIS,
  SURAT_MAX_NAMA,
  resolveSuratJenis,
  buatSurat,
  formatSurat,
} from '../lib/surat.js';
import {
  KARTU_JENIS,
  KARTU_MAX_TEKS,
  KARTU_MAX_SUB,
  resolveKartuJenis,
  renderKartu,
} from '../lib/kartu.js';
import {
  DZIKIR_TARGET_DEFAULT,
  DZIKIR_TARGET_MAX,
  dzikirMulai,
  dzikirTambah,
  dzikirKurang,
  dzikirReset,
  dzikirStatus,
  formatDzikir,
} from '../lib/dzikir.js';
import {
  ASCII_WIDTH_DEFAULT,
  ASCII_WIDTH_MAX,
  gambarKeAscii,
} from '../lib/ascii-art.js';
import {
  TABUNGAN_TARGET_MIN,
  TABUNGAN_TARGET_MAX,
  tabunganMulai,
  tabunganSetor,
  tabunganTarik,
  tabunganStatus,
  tabunganHapus,
  formatTabungan,
} from '../lib/tabungan.js';
import {
  REMINDER_MAX_MENIT,
  PRESET_PENGINGAT,
  tambahPengingat,
  listPengingat,
  hapusPengingat,
  formatListPengingat,
} from '../lib/pengingat.js';
import {
  MOOD_MAX_CATATAN,
  catatMood,
  ringkasanMood,
  formatMood,
} from '../lib/mood.js';
import {
  DOMPET_KATEGORI,
  dompetCatat,
  dompetLaporan,
  dompetReset,
  formatDompet,
} from '../lib/dompet.js';
import {
  resolvePola,
  listPola,
  formatNapas,
} from '../lib/napas.js';
import {
  barcodePng,
  labelHarga,
} from '../lib/label-harga.js';
import {
  parseCv,
  renderCvPdf,
} from '../lib/cv-pdf.js';
import {
  formatCharset,
  encodeCharset,
  decodeCharset,
} from '../lib/charset-convert.js';
import {
  yamlToJson,
  jsonToYaml,
} from '../lib/yaml-convert.js';
import {
  utangTambah,
  utangList,
  utangLunas,
  utangHapus,
  utangHapusSemua,
  utangRekap,
  formatUtang,
} from '../lib/utang.js';
import {
  hitungFidyah,
  infoQadha,
  puasaSunnahMendatang,
  formatPuasaSunnah,
} from '../lib/fidyah-puasa.js';
import {
  efekFoto,
  memeCaption,
  kolaseFoto,
  wallpaperKutipan,
  buatThumbnail,
} from '../lib/media-studio.js';
import { buatQr, qrBerlogo, decodeQr } from '../lib/qr-studio.js';
import { gifKeWebpSticker } from '../lib/sticker-gif.js';
import { markdownToHtml } from '../lib/md-html.js';
import {
  suratLamaran,
  suratUndangan,
  penawaranHarga,
} from '../lib/surat-advance.js';
import { buatInvoicePdf } from '../lib/invoice-pdf.js';
import { kpr, formatKpr } from '../lib/kpr.js';
import {
  TABEL_GIZI,
  gizi,
  saranGizi,
  giziHitung,
  pertolonganPertama,
  p3kList,
  programOlahraga,
  resolveLevel,
  DISCLAIMER_P3K,
} from '../lib/sehat-data.js';
import {
  BAHASA_DAERAH,
  kamusDaerah,
  kamusDaerahList,
  resolveBahasa,
  DISCLAIMER_KAMUS,
} from '../lib/kamus-daerah.js';
import {
  wordleBaru,
  wordleTebak,
  wordleStatus,
  hangmanBaru,
  hangmanTebak,
  hangmanGambar,
  matKilatBaru,
  matKilatJawab,
  matKilatAktif,
  ularTanggaBaru,
  ularTanggaLempar,
  ularTanggaStatus,
} from '../lib/games-more.js';
import {
  niatIbadah,
  tataCaraIbadah,
  asmaulHusna,
  asmaulHusnaCari,
  kisahTokoh,
  kisahAcak,
  kisahList,
  doaSholat,
  doaSholatSemua,
  doaHarian,
  doaAcak,
  formatNiat,
  formatTataCara,
  formatAsmaulHusna,
  formatKisah,
  formatDoa,
} from '../lib/islam-kit.js';
import { cekStatus, formatUptime } from '../lib/uptime-check.js';
import { validasiNik, formatNik } from '../lib/nik-wilayah.js';
import { latinKeBali, latinKeLontara, formatAksaraLain } from '../lib/aksara-lain.js';
import {
  resolveTopik,
  kuisMulai,
  kuisJawab,
  kuisStatus,
  kuisBatal,
  KUIS_TOPIK,
} from '../lib/kuis.js';
import {
  pajakKendaraan,
  simJadwal,
  biayaPerjalanan,
  karbonHitung,
  listrikHitung,
  airHitung,
  bbmKonversi,
  bandingkanKonsumsi,
  formatPajakKendaraan,
  formatSimJadwal,
  formatPerjalanan,
  formatKarbon,
  formatListrik,
  formatAir,
  formatBbm,
  formatBandingKonsumsi,
} from '../lib/harian.js';
import {
  laguMulai,
  laguAktif,
  laguJawab,
  laguBatal,
  scatterMulai,
  scatterJawab,
  scatterStatus,
  bingoMulai,
  bingoCentang,
  bingoCek,
  bingoKartu,
  pantunLanjut,
  pantunCek,
  pantunSkor,
  pixelateGambar,
  pixelateLevel,
  countdownSet,
  countdownList,
  countdownHapus,
} from '../lib/games-more2.js';
import {
  urlEncode,
  urlDecode,
  jwtDecode,
  cronExplain,
  httpStatus,
  httpHeaderArti,
  unixKonversi,
  unixSekarang,
  uuidBuat,
  kekuatanPassword,
  warnaKonversi,
  charKode,
  entityKeChar,
  charKeEntity,
  minifyCss,
  minifyJs,
  minifyHtml,
  commitHelp,
  commitValidasi,
  commitSaran,
  subnetInfo,
  readmeDraft,
} from '../lib/devkit.js';
import {
  dapurAdd,
  dapurPakai,
  dapurKedaluwarsa,
  dapurList,
  formatDapur,
  belanjaAdd,
  belanjaCek,
  belanjaList,
  belanjaClear,
  formatBelanja,
  mealPlan,
  mealSimpan,
  mealAktif,
  mealTampil,
  masakKonversi,
  kateringHitung,
  kateringMenu,
  tipsSimpan,
  tanamInfo,
  jadwalTanam,
  hamaInfo,
  pakanHitung,
  akuaInfo,
  akuaCek,
} from '../lib/rumah.js';
import {
  dividenHitung,
  passiveIncome,
  sbnYield,
  sbnSimulasi,
  dcaSimulasi,
  riskReward,
  jurnalCatat,
  jurnalRekap,
  jurnalBersih,
  positionSizing,
  emasHitung,
  emasSimulasi,
  pelunasanUtang,
  inflasiNilai,
  netWorth,
  kurSimulasi,
  formatDividen,
  formatSbn,
  formatDca,
  formatRr,
  formatJurnal,
  formatSizing,
  formatEmas,
  formatLunasin,
  formatInflasi,
  formatNetWorth,
  formatKur,
} from '../lib/investasi.js';
import {
  renovasiHitung,
  budgeting,
  budgetCek,
  danaDarurat,
  asuransiJiwa,
  dendaPajak,
  kreditKartu,
  nikahHitung,
  pensiunHitung,
  rumahBiaya,
  formatRenovasi,
  formatBudgeting,
  formatBudgetCek,
  formatDanaDarurat,
  formatAsuransiJiwa,
  formatDendaPajak,
  formatKreditKartu,
  formatNikah,
  formatPensiun,
  formatRumahBiaya,
} from '../lib/dana.js';
import {
  resellerProfit,
  langgananAdd,
  langgananList,
  langgananHapus,
  langgananTotal,
  captionPromo,
  namaUsaha,
  katalogPdf,
  posterDiskon,
  csTemplate,
  kontenKalender,
  sopTemplate,
  waLink,
  bepHitung,
  omzetTarget,
  emailPenawaran,
  formatResellerProfit,
  formatLangganan,
  formatLanggananTotal,
  formatCaption,
  formatNamaUsaha,
  formatCs,
  formatKontenKalender,
  formatSop,
  formatWaLink,
  formatBep,
  formatOmzetTarget,
  formatEmailPenawaran,
} from '../lib/umkm.js';
import {
  servisJadwal,
  servisBiaya,
  servisTotal,
  inspeksiBekas,
  checklistPindah,
  kardusEstimasi,
  keamananRumah,
  kontakDarurat,
  bangunanHitung,
  itinerary,
  travelChecklist,
  budgetLiburan,
  beacukaiInfo,
  
  formatServisJadwal,
  formatServisBiaya,
  formatServisTotal,
  formatInspeksiBekas,
  formatChecklistPindah,
  formatKardusEstimasi,
  formatKeamananRumah,
  formatKontakDarurat,
  formatBangunan,
  formatItinerary,
  formatTravelChecklist,
  formatBudgetLiburan,
  formatBeacukai,
} from '../lib/trip.js';
import {
  itKamus,
  itKamusAcak,
  tpsMulai,
  tpsJawab,
  tpsBatal,
  toeflMulai,
  toeflJawab,
  toeflBatal,
  outlineEsai,
  jadwalBelajar,
  jurusanInfo,
  jurusanCocok,
  wawancaraTip,
  wawancaraLatihan,
  suratMotivasi,
  suratRekomendasi,
  formatItKamus,
  formatTpsSoal,
  formatToeflSoal,
  formatOutline,
  formatJadwal,
  formatJurusan,
  formatWawancara,
} from '../lib/karier.js';
import {
  hitung1rm,
  progresBeban,
  tantanganMulai,
  tantanganCatat,
  tantanganStatus,
  mealKalori,
  obatInfo,
  imtAnak,
  tidurHitung,
  tidurTips,
  alergiInfo,
  zonaDetak,
  format1rm,
  formatProgresBeban,
  formatMealKalori,
  formatObat,
  formatImtAnak,
  formatTidur,
  formatAlergi,
  formatZona,
} from '../lib/sehat2.js';
import {
  feedDesain,
  bannerGrup,
  polaBatik,
  logoInisial,
  sertifikatBatch,
} from '../lib/visual2.js';
import {
  pajakSaham,
  polisAdd,
  polisList,
  polisKlaim,
  polisKlaimStatus,
  polisTotal,
  bungaEfektif,
  kartuAdd,
  kartuList,
  kartuUpdate,
  kartuHapus,
  crmAdd,
  crmOrder,
  crmInfo,
  crmTop,
  crmCari,
  loyalAdd,
  loyalBeli,
  loyalTukar,
  loyalTop,
  komisiHitung,
  komisiSimulasi,
  formatPajakSaham,
  formatPolis,
  formatPolisTotal,
  formatBungaEfektif,
  formatKartuKredit,
  formatCrmInfo,
  formatCrmTop,
  formatCrmCari,
  formatLoyalitas,
  formatLoyalTop,
  formatKomisi,
  formatKomisiSimulasi,
} from '../lib/umkm2.js';
import {
  deskripsiProduk,
  ongkirVolumetrik,
  komplainTemplate,
  kontrakFreelance,
  suratJalan,
  bazarChecklist,
  promoRamadan,
  bundlingHitung,
  returCatat,
  returRekap,
  returHapus,
  formatDeskripsiProduk,
  formatOngkirVolumetrik,
  formatKomplain,
  formatKontrak,
  formatSuratJalan,
  formatBazarChecklist,
  formatPromoRamadan,
  formatBundling,
} from '../lib/umkm3.js';
import {
  suratKuasa,
  suratIzinSekolah,
  suratSakitCetak,
  nomorSurat,
  nomorList,
  nomorReset,
  arsipTambah,
  arsipCari,
  arsipByKategori,
  arsipHapus,
  suratResign,
  daftarHadirPdf,
  beritaAcara,
  klasifikasiCari,
  klasifikasiList,
  usulKode,
  invoiceAdd,
  invoiceList,
  invoiceLunas,
  invoiceRekap,
  memoInternal,
  dinasChecklist,
  dinasBiaya,
  formatNosurat,
  formatArsip,
  formatKlasifikasi,
  formatInvoice,
} from '../lib/administrasi.js';
import {
  transposeChord,
  chordList,
  srtKeTeks,
  teksKeSrt,
  jsonValidate,
  regexCari,
  regexTes,
  sqlFormat,
  uaParse,
  kontrasWCAG,
  dummyData,
  grafikAscii,
  sparkline,
  mockResponse,
} from '../lib/devkit2.js';
import {
  pitchDeck,
  swotMulai,
  swotJawab,
  swotStatus,
  kasCatat,
  kasSaldo,
  kasRekap,
  formulirPdf,
  notulenCatat,
  notulenLihat,
  notulenTerakhir,
  tugasAdd,
  tugasSelesai,
  tugasList,
  tugasTerlambat,
  prioritasRingkas,
  lpjTemplate,
  formatPitchDeck,
  formatSwotHasil,
  formatSwotStatus,
  formatKasSaldo,
  formatKasRekap,
  formatNotulen,
  formatTugas,
  formatPrioritas,
  formatLpj,
} from '../lib/orgkerja.js';
import {
  kataDaerahMulai,
  kataDaerahJawab,
  kataDaerahBatal,
  hewanMulai,
  hewanJawab,
  hewanBatal,
  ligaMulai,
  ligaCatat,
  ligaTop,
  ligaAkhiri,
  ligaStatus,
  streakCatat,
  streakTop,
  skorSet,
  skorTop,
  skorReset,
  caturMulai,
  caturJawab,
  caturBatal,
  duelMulai,
  duelJawab,
  duelStatus,
  duelBatal,
} from '../lib/games-more3.js';
import {
  islamKuis,
  islamKuisJawab,
  islamKuisBatal,
  puasaCatat,
  puasaRekap,
  puasaHapus,
  kurbanBagi,
  sunnahCara,
  sunnahList,
  mahfudzot,
  mahfudzotList,
  makhrajHuruf,
  makhrajKelompok,
  formatIslamKuis,
  formatIslamKuisHasil,
  formatPuasaRekap,
  formatKurbanBagi,
  formatSunnahCara,
  formatMahfudzot,
  formatMakhrajHuruf,
  formatMakhrajKelompok,
} from '../lib/islam3.js';
import {
  ujianMulai,
  ujianJawab,
  ujianBatal,
  rumusMat,
  rumusMatList,
  fisikaRumus,
  fisikaRumusList,
  fisikaHitung,
  unsurCari,
  unsurNomor,
  planetInfo,
  planetList,
  sejarahID,
  sejarahIDRentang,
  sejarahDunia,
  sejarahDuniaRentang,
  formatUjianSoal,
  formatRumusMat,
  formatFisikaRumus,
  formatFisikaHitung,
  formatUnsur,
  formatPlanet,
  formatSejarahID,
  formatSejarahDunia,
} from '../lib/pelajaran.js';
import {
  kbiMulai,
  kbiJawab,
  kbiBatal,
  aksaraLatihan,
  aksaraJawab,
  aksaraBatal,
  kamusJawa,
  kamusSunda,
  kamusDaerahLain,
  kamusDaerahLainList,
  peribahasaKuis,
  peribahasaJawab,
  peribahasaBatal,
  olimMulai,
  olimJawab,
  olimBatal,
  formatKbiSoal,
  formatAksaraSoal,
  formatEntriKamus,
  formatEntriDaerah,
  formatPeribahasaSoal,
  formatOlimSoal,
} from '../lib/edukasi.js';
import {
  ibukotaKuis,
  ibukotaJawab,
  ibukotaBatal,
  slangCari,
  ubahGaya,
  fabelBuat,
  ttsMulai,
  ttsJawab,
  ttsStatus,
  ttsBatal,
  jadwalSekolah,
  adatLengkap,
  adatRumah,
  tradisiInfo,
  tradisiAcak,
  formatIbukotaSoal,
  formatJadwalSekolah,
  formatAdatLengkap,
  formatAdat,
  formatTradisi,
} from '../lib/budaya.js';
import {
  metaSeoBuat,
  gambarCek,
  gambarOptim,
  svgKePng,
  mermaidBuat,
  telponFormat,
  loremBuat,
  terbilangRupiah,
  terbilang as angkaTerbilang,
  angkaKeRomawi,
  romawiKeAngka,
  base32Encode,
  base32Decode,
  base58Encode,
  base58Decode,
  rot13 as rot13Encode,
  envTemplate,
} from '../lib/devkit4.js';
import {
  galonKalk,
  lpgKalk,
  jurnalTambah as tripJurnalTambah,
  jurnalList as tripJurnalList,
  jurnalRekap as tripJurnalRekap,
  jurnalHapus as tripJurnalHapus,
  formatJurnalList as formatTripJurnalList,
  formatJurnalRekap as formatTripJurnalRekap,
  waktuTempuh,
  visaPanduan,
  bandaraPanduan,
  berkendaraHujan,
  evakuasiPanduan,
  listrikHemat,
  listrikBanding,
  komposPanduan,
  daurUlangInfo,
  hijauMulai,
  hijauCekin,
  hijauStatus,
  hijauHapus,
  formatHijauStatus,
  anakChecklist,
} from '../lib/trip2.js';
import {
  makananMulai,
  makananJawab,
  makananBatal,
  formatMakananSoal,
  profesiMulai,
  profesiJawab,
  profesiBatal,
  formatProfesiSoal,
  filmMulai,
  filmJawab,
  filmBatal,
  formatFilmSoal,
  logoMulai,
  logoJawab,
  logoBatal,
  formatLogoSoal,
  hewanMulai as hewan3Mulai,
  hewanJawab as hewan3Jawab,
  hewanBatal as hewan3Batal,
  formatHewanSoal as formatHewan3Soal,
  kabkotaMulai,
  kabkotaJawab,
  kabkotaBatal,
  formatKabkotaSoal,
  campurMulai,
  campurJawab,
  campurBatal,
  formatCampurSoal,
  tahunMulai,
  tahunJawab,
  tahunBatal,
  formatTahunSoal,
  angkaMulai,
  angkaTebak,
  angkaBatal,
  anagramMulai,
  anagramJawab,
  anagramSkip,
  anagramBatal,
  rantaiMulai,
  rantaiJawab,
  rantaiSkor,
  rantaiBatal,
  daduLempar,
  koinLempar,
  formatDadu,
  formatKoin,
  whoamiMulai,
  whoamiPetunjuk,
  whoamiJawab,
  whoamiBatal,
} from '../lib/game3.js';
import {
  gitignoreBuat,
  dockerfileBuat,
  curlKonvert,
  robotsBuat,
  sitemapBuat,
  htmlCek,
  cssCek,
  jsonKeTs,
  jsonKeQs,
  qsKeJson,
  slugBuat,
  urlInspeksi,
} from '../lib/devkit3.js';
import {
  murabahahKalk,
  mudharabahSim,
  zakatTani,
  zakatTernak,
  wasiatCek,
  qurbanKalk,
  ribaChecklist,
  pendidikanTabung,
  nafkahKalk,
  biayaSekolah,
  zakatCatat,
  zakatRekap,
  zakatHapus,
  formatZakatRekap,
  sedekahTarget,
  sedekahCatat,
  sedekahProgres,
  sedekahHapus,
  formatSedekahProgres,
  investSyariahTambah,
  investSyariahRekap,
  investSyariahHapus,
  formatInvestRekap,
} from '../lib/syariah.js';
import {
  perkakasInfo,
  ukuranBaju,
  panduanJahitDasar,
  diyIde,
  listrikPanduan,
  furniturTips,
  tataRuang,
  koleksiTambah,
  koleksiList,
  koleksiRekap,
  koleksiHapus,
  tanamTambah,
  tanamJatuhTempo,
  tanamSiram,
  tanamHapus,
  alatMasakResep,
  panenSimpan,
  resepTambah,
  resepCari,
  resepHapus,
  resepBuku,
  jadwalBersih,
  declutterTips,
  panganAman,
} from '../lib/rumah2.js';
import {
  domainIde,
  roasKalk,
  biayaIklanKalk,
  packingKalk,
  deskripsiTokoTemplate,
  syaratKetentuanBuat,
  privasiBuat,
  luncurChecklist,
  langgananKalk,
  refundKalk,
  emailFollowup,
  livesellingSkrip,
  patuhChecklist,
  faqTemplate,
  afiliasiBuat,
  afiliasiLink,
} from '../lib/toko2.js';
import {
  kartuUjianPdf,
  undanganWaliBuat,
  raporBuat,
  proposalSekolahBuat,
  ipkKalk,
  ipkSimulasi,
  kuliahAdd,
  kuliahList,
  kuliahHapus,
  ujianAdd,
  ujianList,
  ujianHapus,
  suratAktifBuat,
  sastraMulai,
  sastraJawab,
  sastraBatal,
  formatSastraSoal,
} from '../lib/sekolah.js';
import {
  lansiaPanduan,
  obatTambah,
  obatList,
  obatMinum,
  obatHapus,
  infeksiLansiaPanduan,
  stimulasiAud,
  imunisasiDewasa,
  giziHamil,
  hamilMulai,
  hamilJadwal,
  hamilKontrol,
  hamilHapus,
  persalinanSiap,
  tumbuhLog,
  tumbuhStatus,
  tumbuhHapus,
  pubertasPanduan,
  screenSet,
  screenLog,
  screenStatus,
  screenHapus,
  tersedakP3k,
  sekolahSiapChecklist,
  nifasPanduan,
  terapiTambah,
  terapiList,
  terapiSelesai,
  terapiHapus,
  alergiTambah,
  alergiList,
  alergiHapus,
  riwayatTambah,
  riwayatList,
  riwayatHapus,
} from '../lib/keluarga.js';
import {
  majasInfo,
  istilahSastra,
  haikuBuat,
  senryuBuat,
  intrinsikAnalisis,
  dramaPanduan,
  pidatoBuat,
  kutipanMulai,
  kutipanJawab,
  kutipanBatal,
  formatKutipanSoal,
  padananCari,
  bacaCatat,
  bacaTarget,
  bacaProgres,
  bacaSelesai,
  bacaHapus,
  bukuRekom,
  bukuRingkas,
  esaiBeasiswaPanduan,
  bacaCepatMulai,
  bacaCepatSelesai,
  bacaCepatBatal,
  pustakaAdd,
  pustakaCari,
  pustakaRekap,
  pustakaHapus,
  namaPena,
  bioPenaBuat,
} from '../lib/sastra.js';
import {
  pernikahanPanduan,
  sakinahPanduan,
  tarbiyahPanduan,
  tebaksuratMulai,
  tebaksuratJawab,
  tebaksuratBatal,
  formatTebakSurat,
  aqiqahPanduan,
  walimahChecklist,
  manasikDzikir,
  sedekahJariyahPanduan,
  jamakQasharPanduan,
  doaMusafir,
  adatNikahDaerah,
  prosesiMakna,
  sambutanPanitiaBuat,
  hafalSet,
  hafalMurajaah,
  hafalStatus,
  hafalHapus,
} from '../lib/islam4.js';
import {
  pasporBuat,
  hapusBgSolid,
  cropVertikal,
  watermarkBuat,
  polaroidBuat,
  gridEstetik,
  komikPanel,
  coverEbookBuat,
  siluetBuat,
  kalenderFotoBuat,
  katalogStikerBuat,
  slideshowPerintah,
  framePerintah,
  audioPotongPerintah,
  audioTempoPerintah,
  kartuGifPerintah,
  metronomBuat,
  tapTempoDaftar,
  chordInfo,
  formatChord,
  hashtagBuat,
  bioMedsosBuat,
  carouselRencana,
  ucapanHariBesar,
  checksumBuat,
  checksumBanding,
} from '../lib/media2.js';
import {
  infografisBuat,
  chartBuat,
  spandukBuat,
  backdropBuat,
  slideBuat,
  labelKemasanBuat,
  mockupHp,
  mockupKaos,
  kartuNamaBuat,
  vCardQrBuat,
  avatarPixelBuat,
  wallpaperPolaBuat,
  brosurBuat,
  storyBuat,
  thumbnailMarketplaceBuat,
  enhanceBuat,
  gifTeksPerintah,
  logoTeksBuat,
  posterMotivasiBuat,
  idCardBuat,
  idCardQrBuat,
} from '../lib/media3.js';
import {
  acakSeed,
  slovinKalk,
  statistikDeskriptif,
  pearsonKalk,
  frekuensiTabel,
  persentilKalk,
  kuartilKalk,
  kuesionerPdf,
  metodologiPanduan,
  istilahStatistik,
  satuanKonvert,
  stokPakaianTambah,
  stokPakaianList,
  stokPakaianKurang,
  stokPakaianHapus,
  laundryChecklist,
  resepHemat,
  cateringMingguan,
  simpanRempah,
} from '../lib/riset.js';
import {
  musikMulai,
  musikJawab,
  musikBatal,
  formatMusikSoal,
  olahragaMulai,
  olahragaJawab,
  olahragaBatal,
  formatOlahragaSoal,
  laguMulai as lagu4Mulai,
  laguJawab as lagu4Jawab,
  laguBatal as lagu4Batal,
  formatLaguSoal as formatLagu4Soal,
  suryaMulai,
  suryaJawab,
  suryaBatal,
  formatSuryaSoal,
  kbbiMulai,
  kbbiJawab,
  kbbiBatal,
  formatKbbiSoal,
  kotaMulai,
  kotaJawab,
  kotaBatal,
  formatKotaSoal,
  tokohMulai,
  tokohJawab,
  tokohBatal,
  formatTokohSoal,
  todMulai,
  todJawab,
  todSelesai,
  todStatus,
  wyrMulai,
  wyrJawab,
  wyrBatal,
  nhieMulai,
  nhieJawab,
  nhieBatal,
  polaMulai,
  polaJawab,
  polaBatal,
  memoryMulai,
  memoryJawab,
  memoryBatal,
  simonMulai,
  simonJawab,
  simonBatal,
  ceritaMulai,
  ceritaJawab,
  ceritaBatal,
  bkgJalan,
  bkgSkor,
  bkgReset,
  antonimMulai,
  antonimJawab,
  antonimSkip,
  antonimBatal,
} from '../lib/game4.js';
import {
  systemdBuat,
  nginxProxyBuat,
  composeBuat,
  actionsBuat,
  editorconfigBuat,
  lisensiBuat,
  changelogDariCommit,
  semverParse,
  semverBump,
  semverBanding,
  sshConfigBuat,
  xmlCek,
  xmlPretty,
  tomlKeJson,
  jsonKeToml,
  securityHeaderBuat,
  htaccessRedirect,
  htaccessForceSsl,
  secretBuat,
  apiKeyBuat,
  basicAuthHeader,
  ipCek,
  chmodAngka,
  chmodSimbol,
  chmodJelaskan,
  csvKeInsert,
  csvBersih,
  pivotTabel,
  outlierDeteksi,
} from '../lib/devkit5.js';
import {
  kompresPerintah,
  videoKeGifPerintah,
  ekstrakAudioPerintah,
  audioInfoSaran,
  trimPerintah,
  mergePerintah,
} from '../lib/video.js';
import {
  animeCari,
  animeJadwal,
  filmCari,
  boxOffice,
  jadwalTvScrape,
  jadwalTv,
  eventJadwal,
} from '../lib/hiburan.js';
import {
  gempaTerkini,
  gempaGlobal,
  peringatanCuaca,
  statusVulkanik,
  banjirKota,
  hotspot,
  pemadamanCari,
  cuacaDetail,
  udaraCek,
} from '../lib/bencana.js';
import {
  beritaTerbaru,
  beritaTech,
  beritaEsports,
  beritaDaerah,
  pengumumanGov,
  beritaHiburan,
  cekFakta,
  waybackCari,
} from '../lib/berita.js';
import {
  sholatJadwal,
  imsakiyah,
  quranCari,
  haditsAcak,
  kamusEn,
  lirikCari,
  radioCari,
  radioGenre,
  musicBrainzCari,
  resepCari as resepApiCari,
} from '../lib/mediaapi.js';
import {
  kursCari,
  kursKonvert,
  kriptoCari,
  kriptoWatchlist,
  sahamCari,
  sahamWatchlist,
  biRate,
  fearGreed,
  indeksGlobal,
  hargaPangan,
  hargaBangunan,
  hargaBekas,
  linkProduk,
} from '../lib/market.js';
import {
  peliharaanPanduan,
  vaksinTambah,
  vaksinList,
  vaksinJatuhTempo,
  vaksinHapus,
  rumahPerawatan,
  asetCatat,
  asetList,
  asetRekap,
  asetUpdate,
  asetHapus,
  transportLokal,
  kulinerDaerah,
  umrahChecklist,
} from '../lib/varia.js';
import {
  faseBulan,
  kalenderBulan,
  menyelamPanduan,
  memancingPanduan,
  tangkapanCatat,
  tangkapanList,
  tangkapanRekap,
  tangkapanHapus,
  formatTangkapanList,
  navigasiPanduan,
  gpsKonvert,
  jarakHaversine,
  waypointTambah,
  waypointList,
  waypointJarak,
  waypointHapus,
  formatWaypointList,
  cuacaEkstremPanduan,
  luarNegeriChecklist,
  etikaKunjungan,
  trailPanduan,
  cuacaMini,
} from '../lib/outdoor.js';
import {
  bibitPanduan,
  pupukKalk,
  tanamLuasKalk,
  hidroponikPanduan,
  irigasiKalk,
  ayamKampungPanduan,
  produksiCatat,
  produksiRekap,
  produksiHapus,
  bobotTaksiran,
  ternakHargaKalk,
  ikanBudidaya,
  pakanIkanPanduan,
  pocPanduan,
  mendakiPanduan,
  jalurPendakian,
  kemahChecklist,
  pengamatanCatat,
  pengamatanList,
  pengamatanRekap,
  pengamatanHapus,
} from '../lib/tani.js';
import {
  logMakan,
  logHari,
  logBersih,
  lemakPinggang,
  risikoDiabetes,
  peregangan,
  senamPagi,
  jadwalOlahraga,
  tidurCatat,
  tidurRata,
  mpasiJadwal,
  mpasiPrinsip,
  formatLogHari,
  formatLemak,
  formatDiabetes,
  formatPeregangan,
  formatJadwalOlahraga,
  formatTidurCatat,
  formatTidurRata,
  formatMpasi,
} from '../lib/sehat3.js';
import {
  fiqihCari,
  hajiTataCara,
  manasikFase,
  manasikList,
  dzikirHarian,
  dzikirAcak,
  juzAmma,
  juzAmmaList,
  tajwidPelajari,
  tajwidList,
  tajwidKuis,
  tajwidJawab,
  tajwidBatal,
  tajwidStatus,
  formatFiqih,
  formatHaji,
  formatManasik,
  formatDzikir as formatDzikirWaktu,
  formatDzikirSatu as formatDzikirSatuWaktu,
  formatJuzAmma,
  formatTajwid,
  formatTajwidSoal,
} from '../lib/islam2.js';
import {
  csvToJson,
  formatCsvResult,
} from '../lib/csv-json.js';
import {
  SITASI_FORMATS,
  resolveSitasiFormat,
  buatSitasi,
  formatSemuaSitasi,
} from '../lib/sitasi.js';
import {
  mulaiTtt,
  getSesiTtt,
  stopTtt,
  langkahPemain,
  formatPapan,
} from '../lib/tictactoe.js';
import {
  PALET_MAX,
  paletWarna,
  formatPalet,
} from '../lib/palet-warna.js';
import {
  PDF_CACHE_MAX,
  PDF_SPLIT_MAX_PAGES,
  cachePdf,
  getPdfCache,
  clearPdfCache,
  mergePdfFiles,
  pdfInfo,
  splitPdf,
  compressPdf,
} from '../lib/pdf-tool.js';
import {
  IMAGE_FORMATS,
  IMAGE_MAX_DIM,
  resizeImage,
  cropImage,
  compressImage,
  watermarkImage,
  convertImage,
  imageInfo,
  ekstensiFormat,
} from '../lib/image-tool.js';
import {
  formatJson,
  diffLines,
  parseRegexSlash,
  runRegex,
  markdownToPlain,
  changeCase,
  CASE_MODES,
} from '../lib/text-tools.js';
import {
  addReminder,
  listReminders,
  cancelReminder,
} from '../lib/reminders.js';
import {
  faskesTerdekat,
  spbuTerdekat,
  restAreaTerdekat,
  wisataTerdekat,
  kulinerTerdekat as kulinerDekatCari,
  penginapanTerdekat,
  atmTerdekat,
  masjidTerdekat,
  toiletTerdekat,
} from '../lib/temuan.js';
import { terminalTerdekat } from '../lib/temuan.js';
import { busJadwal } from '../lib/layanan.js';
import {
  ruteCek,
  ocrPerintah,
  whisperPerintah,
} from '../lib/mesin.js';
import { denganCache, apiLaju } from '../lib/apicache.js';
import { apiPakai, BOBOT_API } from '../lib/apiquota.js';
import { menuTampil, menuKategoriDaftar } from '../lib/menu-katalog.js';
import {
  ttsUrl,
  ttsBahasa,
  terjemahTeks,
  kbbiCari,
  goldenHour,
  pasangSurut,
} from '../lib/utilapi.js';
import {
  ipWhois,
  domainCek,
  sslExpirySaran,
  githubStats,
  githubRelease,
  usernameCek,
  screenshotCek,
  previewMeta,
  wallpaperCari,
  stikerCari,
  gambarAi,
  aiChat,
} from '../lib/netinfo.js';
import {
  resiCek,
  keretaJadwal,
  lowonganCari,
  beasiswaInfo,
  imeiInfo,
  tarifTol,
  krlJadwal,
  transjakartaJadwal,
  kapalJadwal,
} from '../lib/layanan.js';
import { ensureShiroId } from '../lib/groups.js';
import { ensureUserShiroId, findNameByJid } from '../lib/users.js';

const USER_AGENT = 'ShiroMD/2.0 (+https://shirocloud.nasyuwaikrima.cv)';

async function getJson(url, timeout = 12_000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getText(url, timeout = 12_000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function weatherLabel(code) {
  if (code === 0) return 'Cerah';
  if ([1, 2, 3].includes(code)) return 'Berawan';
  if ([45, 48].includes(code)) return 'Berkabut';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Gerimis';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Hujan';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Salju';
  if ([95, 96, 99].includes(code)) return 'Badai petir';
  return 'Tidak diketahui';
}

function formatNumber(n) {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(10)));
}

function formatRupiah(n) {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
}

const HITUNG_PREMIUM = new Set(['zakat', 'cicilan', 'bmi', 'diskon', 'splitbill', 'hpp', 'investasi', 'ppn', 'pph', 'thr']);

const HITUNG_HELP = {
  zakat: 'Format: .hitung zakat <harta>\nContoh: .hitung zakat 100000000',
  cicilan: 'Format: .hitung cicilan <pokok> <bunga%> <tenor_bulan>\nContoh: .hitung cicilan 10000000 12 12',
  bmi: 'Format: .hitung bmi <berat_kg> <tinggi_cm>\nContoh: .hitung bmi 70 175',
  diskon: 'Format: .hitung diskon <harga> <diskon%>\nContoh: .hitung diskon 200000 15',
  splitbill: 'Format: .hitung splitbill <total> <orang> [pembulatan]\nContoh: .hitung splitbill 250000 4 1000',
  hpp: 'Format: .hitung hpp <modal/unit> <biaya/unit> [margin%]\nContoh: .hitung hpp 15000 5000 30',
  investasi: 'Format: .hitung investasi <setoran_awal> <setoran_bulanan> <bunga%_tahun> <bulan>\nContoh: .hitung investasi 500000 200000 6 24',
  ppn: 'Format: .hitung ppn <harga> [persen]\nContoh: .hitung ppn 1000000 11',
  pph: 'Format: .hitung pph <bruto_setahun>\nContoh: .hitung pph 120000000',
  thr: 'Format: .hitung thr <gaji_bulanan> <masa_kerja_bulan>\nContoh: .hitung thr 6000000 8',
};

function generatePassword(length = 16) {
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const symbols = '!@#$%&*?-_';
  const all = lower + upper + digits + symbols;
  const pick = (set) => set[crypto.randomInt(set.length)];
  const chars = [pick(lower), pick(upper), pick(digits), pick(symbols)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

async function translateText(text, target) {
  try {
    const data = await getJson(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(text)}`,
    );
    const out = (data?.[0] || [])
      .map((part) => part?.[0] || '')
      .join('')
      .trim();
    if (out) return { translated: out, source: data?.[2] || 'auto' };
  } catch {
    // coba fallback MyMemory di bawah
  }
  const mm = await getJson(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=auto|${encodeURIComponent(target)}`,
  );
  const out = mm?.responseData?.translatedText;
  if (!out) throw new Error('Terjemahan tidak tersedia.');
  return { translated: out, source: 'auto' };
}

async function downloadMedia(sock, quoted) {
  if (typeof quoted?.download === 'function') return quoted.download();
  return sock.downloadMediaMessage(quoted, 'buffer', {});
}

/** Peta slot pemain duel per chat (jid → nomor pemain 1-999). */
const duelSlot = new Map();

/** Route game tebak MCQ (game3): satu pola mulai/jawab/batal untuk semua jenis. */
function game3McqRoute(m, reply, sub, cfg) {
  const { mulai, jawab, batal, format, perintah } = cfg;
  try {
    const isi = (sub || '').trim().toLowerCase();
    if (isi === 'batal') return reply(batal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
    if (/^[abc]$|^[123]$/.test(isi)) {
      const r = /** @type {Record<string, any>} */ (jawab(m.chat, isi));
      if (!r) return reply(`Tidak ada game aktif. Mulai: ${perintah}`);
      if (r.error) return reply(`❌ ${r.error}`);
      if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Game selesai!'}`);
      return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}${r.pembahasan ? `\n💡 ${r.pembahasan}` : ''}\n\n${format(r.berikutnya)}`);
    }
    return reply(format(mulai(m.chat)));
  } catch (err) {
    return reply(`❌ ${err.message}`);
  }
}

/** Route .kuis <bendera|ibukota|sains|harga|status> ke engine kuis bank baru. */
function kuisBaruRoute(m, reply, sub) {
  try {
    if (sub === 'batal') {
      return reply(kuisBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
    }
    if (sub === 'status') {
      const s = kuisStatus(m.chat);
      if (!s) return reply('Tidak ada kuis aktif. Mulai: .kuis bendera|ibukota|sains|harga');
      return reply(
        `🧠 *Kuis ${KUIS_TOPIK[s.topik]}* — soal ${s.nomor}/${s.total}\n${s.pertanyaan}` +
          (s.opsi ? `\n${s.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n')}` : '') +
          `\n\nBenar ${s.benar} · salah ${s.salah}`,
      );
    }
    const t = kuisMulai(m.chat, /** @type {import('../lib/kuis.js').KuisTopik} */ (sub));
    return reply(
      `🧠 *Kuis ${KUIS_TOPIK[t.topik]}* — soal ${t.nomor}/${t.total}\n${t.pertanyaan}` +
        (t.opsi ? `\n${t.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n')}` : '') +
        '\n\nJawab: .jawab <jawaban> · Batalkan: .kuis batal',
    );
  } catch (err) {
    return reply(`❌ ${err.message}`);
  }
}

export async function handle(ctx) {
  const {
    m,
    sock,
    text,
    args,
    command,
    reply,
    alert,
    quoted,
    mime,
  } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;

  /** Gerbang kuota API harian — bila habis kembalikan pesan penolakan (string) atau null. */
  const cekApiKuota = (namaCommand) => {
    const bobot = BOBOT_API[namaCommand] ?? 1;
    const q = apiPakai(m.sender || ctx.sender, bobot);
    if (!q.ok) return q.pesan;
    return null;
  };

  switch (command) {
    // ================= SHIRO ID (M19) =================
    case 'id': {
      if (ctx.isGroup) {
        const sid = ensureShiroId(ctx.m.chat);
        return reply(
          '🆔 *SHIRO ID*\n' +
            `◉ Grup: \`${sid}\`\n` +
            `◉ JID: \`${ctx.m.chat}\`\n\n` +
            'Pakai ID grup ini di command `.org` — termasuk dari private chat.',
        );
      }
      const uid = ensureUserShiroId(ctx.m.sender);
      const nama = findNameByJid(ctx.m.sender);
      return reply(
        '🆔 *SHIRO ID*\n' +
          `◉ Kamu: \`${uid}\`${nama ? ` (*${nama}*)` : ''}\n\n` +
          'Pakai ID kamu di command owner (mis. `.org owner`).',
      );
    }

    // ================= KALKULATOR =================
    case 'kalk':
    case 'kalkulator':
    case 'hitung': {
      const jenis = (args[0] || '').toLowerCase();
      if (command === 'hitung' && HITUNG_PREMIUM.has(jenis)) {
        if (!isPremium) {
          await alert.premiumAlert(
            'Kalkulator zakat, cicilan, BMI, dan diskon khusus pengguna premium 💎\n\n' +
              'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
          );
          return true;
        }
        const arg = args.slice(1);
        const angka = arg.map(parseAngka);
        try {
          let judul = '🧮 Hitung';
          /** @type {string[]} */
          let baris = [];
          if (jenis === 'zakat') {
            if (arg.length < 1 || !Number.isFinite(angka[0])) return reply(HITUNG_HELP.zakat);
            const z = zakatMal(angka[0]);
            judul = '🧮 Hitung Zakat';
            baris = [
              `◉ Harta  : ${formatRupiah(z.harta)}`,
              `◉ Nisab  : ${formatRupiah(ZAKAT_NISAB_DEFAULT)} (asumsi 85 g emas)`,
              `◉ Status : ${z.wajib ? 'wajib zakat' : 'belum wajib'}`,
              `◉ Zakat  : ${formatRupiah(z.zakat)} (2,5%)`,
            ];
          } else if (jenis === 'cicilan') {
            if (arg.length < 3 || angka.slice(0, 3).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.cicilan);
            }
            const c = cicilan(angka[0], angka[1], angka[2]);
            judul = '🧮 Hitung Cicilan';
            baris = [
              `◉ Pokok       : ${formatRupiah(c.pokok)}`,
              `◉ Bunga/tahun : ${c.bungaPersen}%`,
              `◉ Tenor       : ${c.tenorBulan} bulan`,
              `◉ Per bulan   : ${formatRupiah(c.perBulan)}`,
              `◉ Total bayar : ${formatRupiah(c.totalBayar)}`,
              `◉ Total bunga : ${formatRupiah(c.totalBunga)}`,
            ];
          } else if (jenis === 'splitbill') {
            if (arg.length < 2 || angka.slice(0, 2).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.splitbill);
            }
            const s = splitBill(angka[0], angka[1], { pembulatan: angka[2] ?? 0 });
            judul = '🧮 Split Bill';
            baris = [
              `◉ Total    : ${formatRupiah(s.total)}`,
              `◉ Orang    : ${s.orang}`,
              `◉ Pembulatan: ${s.pembulatan ? `ke ${formatRupiah(s.pembulatan)}` : 'tanpa'}`,
              `◉ Per orang: ${formatRupiah(s.perOrang)}`,
              `◉ Terkumpul: ${formatRupiah(s.kumpul)} (sisa ${formatRupiah(s.sisa)})`,
            ];
          } else if (jenis === 'hpp') {
            if (arg.length < 2 || angka.slice(0, 2).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.hpp);
            }
            const h = hppMargin(angka[0], angka[1], { margin: angka[2] ?? 30 });
            judul = '🧮 HPP & Margin';
            baris = [
              `◉ Modal/unit : ${formatRupiah(h.modalPerUnit)}`,
              `◉ Biaya/unit : ${formatRupiah(h.biayaPerUnit)}`,
              `◉ HPP        : ${formatRupiah(h.hpp)}`,
              `◉ Margin     : ${h.margin}%`,
              `◉ Harga jual : ${formatRupiah(h.hargaJual)}`,
              `◉ Laba/unit  : ${formatRupiah(h.laba)}`,
            ];
          } else if (jenis === 'investasi') {
            if (arg.length < 4 || angka.slice(0, 4).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.investasi);
            }
            const inv = investasiMajemuk(angka[0], angka[1], angka[2], angka[3]);
            judul = '🧮 Simulasi Investasi';
            baris = [
              `◉ Setoran awal  : ${formatRupiah(inv.setoranAwal)}`,
              `◉ Bulanan       : ${formatRupiah(inv.setoranBulanan)}`,
              `◉ Bunga/tahun   : ${inv.bungaPersenTahun}% × ${inv.bulan} bulan`,
              `◉ Total setoran : ${formatRupiah(inv.totalSetoran)}`,
              `◉ Saldo akhir   : ${formatRupiah(inv.saldoAkhir)}`,
              `◉ Total bunga   : ${formatRupiah(inv.totalBunga)}`,
            ];
          } else if (jenis === 'ppn') {
            if (arg.length < 1 || !Number.isFinite(angka[0])) return reply(HITUNG_HELP.ppn);
            const t = ppn(angka[0], { persen: angka[1] ?? 11 });
            judul = '🧮 Hitung PPN';
            baris = [
              `◉ Harga : ${formatRupiah(t.harga)}`,
              `◉ PPN   : ${t.persen}%`,
              `◉ Pajak : ${formatRupiah(t.pajak)}`,
              `◉ Total : ${formatRupiah(t.total)}`,
            ];
          } else if (jenis === 'pph') {
            if (arg.length < 1 || !Number.isFinite(angka[0])) return reply(HITUNG_HELP.pph);
            const t = pph21(angka[0]);
            judul = '🧮 Hitung PPh 21 (progresif)';
            baris = [
              `◉ Bruto : ${formatRupiah(t.bruto)}`,
              ...t.rincian.map(
                (r) => `◉ ${r.rentang} (${r.persen}%) : ${formatRupiah(r.pajak)}`,
              ),
              `◉ PPh 21: ${formatRupiah(t.pajak)}`,
              `◉ Neto  : ${formatRupiah(t.neto)}`,
            ];
          } else if (jenis === 'thr') {
            if (arg.length < 2 || angka.slice(0, 2).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.thr);
            }
            const t = thrProrata(angka[0], angka[1]);
            judul = '🧮 THR Prorata';
            baris = [
              `◉ Gaji/bulan : ${formatRupiah(t.gajiBulanan)}`,
              `◉ Masa kerja : ${t.bulanKerja} bulan (${t.proporsi}%)`,
              `◉ THR        : ${formatRupiah(t.thr)}`,
            ];
          } else if (jenis === 'bmi') {
            if (arg.length < 2 || angka.slice(0, 2).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.bmi);
            }
            const b = bmi(angka[0], angka[1]);
            judul = '🧮 Hitung BMI';
            baris = [
              `◉ Berat : ${angka[0]} kg`,
              `◉ Tinggi: ${angka[1]} cm`,
              `◉ BMI   : ${b.bmi}`,
              `◉ Kategori: ${b.kategori}`,
            ];
          } else {
            if (arg.length < 2 || angka.slice(0, 2).some((n) => !Number.isFinite(n))) {
              return reply(HITUNG_HELP.diskon);
            }
            const d = diskon(angka[0], angka[1]);
            judul = '🧮 Hitung Diskon';
            baris = [
              `◉ Harga    : ${formatRupiah(d.harga)}`,
              `◉ Diskon   : ${d.persen}%`,
              `◉ Potongan : ${formatRupiah(d.potongan)}`,
              `◉ Bayar    : ${formatRupiah(d.bayar)}`,
            ];
          }
          await alert.card({
            title: judul,
            thumbUrl: thumbnail,
            body: box(judul.replace('🧮 ', ''), baris),
          });
        } catch (err) {
          reply(`❌ ${err.message}`);
        }
        return true;
      }
      if (!text) {
        return reply(
          'Contoh: .kalk (12 + 8) * 3\n' +
            'Kalkulator premium: .hitung zakat|cicilan|bmi|diskon',
        );
      }
      try {
        const hasil = formatNumber(evaluate(text));
        await alert.card({
          title: '🧮 Kalkulator',
          thumbUrl: thumbnail,
          body: box('Hasil', [`◉ Soal  : ${text}`, `◉ Hasil : ${hasil}`]),
        });
      } catch (err) {
        reply(`❌ ${err.message}`);
      }
      return true;
    }

    // ================= TOOLS TEKS =================
    case 'json': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tools teks (JSON, diff, regex, markdown, case) khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const minify = sub === 'min' || sub === 'minify' || sub === 'raw';
      const pretty = sub === 'format' || sub === 'rapi' || sub === 'pretty';
      let input = text.trim();
      if (minify || pretty) input = args.slice(1).join(' ').trim();
      if (!input && quoted?.text) input = String(quoted.text).trim();
      if (!input) {
        return reply(
          'Format: .json <json> · .json min <json>\n' +
            'Contoh: .json {"nama":"SHIRO","aktif":true}\n' +
            'Bisa juga reply pesan JSON dengan .json',
        );
      }
      const res = formatJson(input, { minify });
      if (!res.ok) return reply(`❌ ${res.error}`);
      const out =
        res.output.length > 3000
          ? `${res.output.slice(0, 3000)}\n… (dipotong)`
          : res.output;
      return reply(
        `🧾 *JSON ${minify ? 'Minify' : 'Format'}* (${res.type}, ${res.output.length} karakter)\n\n` +
          `\`\`\`${out}\`\`\``,
      );
    }

    case 'diff': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tools teks (JSON, diff, regex, markdown, case) khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const inline = text.trim();
      const quotedText = quoted?.text ? String(quoted.text) : '';
      /** @type {string | null} */
      let a = null;
      /** @type {string | null} */
      let b = null;
      if (quotedText && inline && !inline.includes('|')) {
        a = quotedText;
        b = inline;
      } else {
        const raw = inline || quotedText;
        const idx = raw.indexOf('|');
        if (idx >= 0) {
          a = raw.slice(0, idx).trim();
          b = raw.slice(idx + 1).trim();
        }
      }
      if (a === null || b === null) {
        return reply(
          'Format: .diff <teks lama> | <teks baru>\n' +
            'Contoh: .diff halo dunia | halo shiro\n' +
            'Bisa juga reply pesan lama lalu ketik .diff <teks baru>',
        );
      }
      const res = diffLines(a, b);
      if (res.same) return reply('✅ Tidak ada perbedaan.');
      const shown = res.ops.slice(0, 60).map((op) => {
        const mark = op.type === 'add' ? '+' : op.type === 'del' ? '-' : ' ';
        return `${mark} ${op.text}`;
      });
      const sisa = res.ops.length - shown.length;
      return reply(
        `🔀 *Diff Teks*\n` +
          `◉ Ditambah : ${res.added} baris\n` +
          `◉ Dihapus  : ${res.removed} baris\n` +
          `◉ Sama     : ${res.unchanged} baris\n\n` +
          `\`\`\`${shown.join('\n')}\`\`\`` +
          (sisa > 0 ? `\n… dan ${sisa} baris lain` : '') +
          (res.truncated ? '\n⚠️ Input lebih dari 400 baris, dipotong.' : ''),
      );
    }

    case 'regex': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tools teks (JSON, diff, regex, markdown, case) khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      /** @type {string} */
      let pattern = '';
      /** @type {string} */
      let flags = '';
      /** @type {string} */
      let target = '';
      if (raw.startsWith('/')) {
        const spec = parseRegexSlash(raw);
        if (!spec) {
          return reply(
            'Format regex: /pola/flags <teks>\nContoh: .regex /shiro/gi halo SHIRO shiro',
          );
        }
        pattern = spec.pattern;
        flags = spec.flags;
        target = spec.rest;
        if (!target && quoted?.text) target = String(quoted.text);
      } else {
        const idx = raw.indexOf('|');
        if (idx < 0) {
          return reply(
            'Format: .regex /pola/flags <teks>\nAtau: .regex <pola> | <teks>\n' +
              'Contoh: .regex /\\b\\d+/g order 12 dan 345',
          );
        }
        pattern = raw.slice(0, idx).trim();
        target = raw.slice(idx + 1).trim();
      }
      if (!target) return reply('Teks yang diuji kosong. Tambahkan contoh teks setelah pola.');
      const res = runRegex(pattern, flags, target);
      if (!res.ok) return reply(`❌ ${res.error}`);
      if (!res.matches.length) {
        return reply(`🔍 *Regex* /${pattern}/${res.flags}\nTidak ada yang cocok di teks.`);
      }
      const rows = res.matches.map((m, i) => {
        const groups = m.groups.length
          ? ` · grup: ${m.groups.map((g) => (g === undefined ? '-' : g)).join(', ')}`
          : '';
        return `${i + 1}. "${m.text}" @${m.index}-${m.end}${groups}`;
      });
      return reply(
        `🔍 *Regex* /${pattern}/${res.flags}\n` +
          `Cocok: ${res.matches.length}${res.capped ? ' (batas tercapai)' : ''}\n` +
          rows.join('\n'),
      );
    }

    case 'md':
    case 'markdown': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tools teks (JSON, diff, regex, markdown, case) khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = (text.trim() || String(quoted?.text || '').trim());
      if (!raw) {
        return reply(
          'Format: .mdhtml <teks markdown>\nContoh: .md ## Judul\\n**tebal** dan [link](https://example.com)\n' +
            'Bisa juga reply pesan markdown dengan .md',
        );
      }
      const plain = markdownToPlain(raw);
      if (!plain) return reply('Hasil markdown kosong.');
      const out = plain.length > 3500 ? `${plain.slice(0, 3500)}\n… (dipotong)` : plain;
      return reply(`📝 *Markdown → Teks Polos*\n\n${out}`);
    }

    case 'case':
    case 'upper':
    case 'lower':
    case 'uppercase':
    case 'lowercase':
    case 'kapital':
    case 'judul':
    case 'title':
    case 'sentence':
    case 'kalimat':
    case 'snake':
    case 'kebab':
    case 'camel':
    case 'pascal':
    case 'toggle': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tools teks (JSON, diff, regex, markdown, case) khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      /** @type {string} */
      let mode;
      let raw;
      if (command === 'case') {
        mode = (args[0] || '').toLowerCase();
        raw = args.slice(1).join(' ');
      } else {
        mode = command === 'upper' || command === 'uppercase' || command === 'kapital'
          ? 'upper'
          : command === 'lower' || command === 'lowercase'
            ? 'lower'
            : command === 'judul'
              ? 'title'
              : command === 'kalimat'
                ? 'sentence'
                : command;
        raw = text;
      }
      if (!raw.trim() && quoted?.text) raw = String(quoted.text);
      if (!mode) {
        return reply(
          `Format: .case <mode> <teks>\nMode: ${CASE_MODES.join(', ')}\n` +
            'Contoh: .case snake Halo Dunia → halo_dunia',
        );
      }
      if (!raw.trim()) {
        return reply('Teksnya kosong. Contoh: .case upper halo dunia');
      }
      const out = changeCase(raw, mode);
      if (out === null) {
        return reply(
          `Mode "${mode}" tidak dikenal.\nMode: ${CASE_MODES.join(', ')}`,
        );
      }
      return reply(`🔤 *Ubah Kapitalisasi* (${mode})\n\n${out}`);
    }

    // ================= KALKULATOR KALORI & TDEE =================
    case 'kalori':
    case 'tdee':
    case 'bmr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator kalori, TDEE & target berat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      let mode;
      /** @type {string[]} */
      let rest = [];
      if (command === 'bmr' || command === 'tdee') {
        mode = command;
        rest = args;
      } else {
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'bmr' || sub === 'tdee' || sub === 'target') {
          mode = sub;
          rest = args.slice(1);
        }
      }
      const fmt = (n) => n.toLocaleString('id-ID');
      const help =
        'Format:\n' +
        '◉ .kalori bmr <berat> <tinggi> <umur> <l|p>\n' +
        '◉ .kalori tdee <berat> <tinggi> <umur> <l|p> <aktivitas>\n' +
        '◉ .kalori target <berat> <tinggi> <umur> <l|p> <aktivitas> <turun|tetap|naik>\n' +
        `◉ Aktivitas: ${Object.keys(ACTIVITY_LEVELS).join(', ')}\n` +
        `◉ Tujuan: ${Object.keys(GOALS).join(', ')}\n` +
        'Contoh: .kalori bmr 70 170 25 l · .kalori target 70 170 25 l sedang turun';
      if (!mode) return reply(help);
      const gender = resolveGender(rest[3]);
      if (!gender) {
        return reply(`Jenis kelamin harus l atau p.\n\n${help}`);
      }
      const activity = mode === 'bmr' ? null : rest[4];
      if (mode !== 'bmr') {
        const key = resolveActivity(activity);
        if (!key) {
          return reply(
            `Aktivitas "${activity || '?'}" tidak dikenal.\n` +
              `Pilihan: ${Object.keys(ACTIVITY_LEVELS).join(', ')}`,
          );
        }
      }
      const goal = mode === 'target' ? rest[5] : null;
      if (mode === 'target' && !resolveGoal(goal)) {
        return reply(
          `Tujuan "${goal || '?'}" tidak dikenal.\n` +
            `Pilihan: ${Object.keys(GOALS).join(', ')}`,
        );
      }
      const angka = rest.slice(0, 3).map(parseAngka);
      try {
        const res = analyzeKalori({
          weightKg: angka[0],
          heightCm: angka[1],
          ageYears: angka[2],
          gender,
          activity,
          goal: mode === 'target' ? goal : null,
        });
        const profil = `${GENDER_LABELS[gender]} · ${fmt(angka[0])} kg · ${fmt(angka[1])} cm · ${fmt(angka[2])} th`;
        if (mode === 'bmr') {
          return reply(
            `🔥 *BMR (Mifflin-St Jeor)*\n` +
              `◉ Profil : ${profil}\n` +
              `◉ BMR    : ${fmt(res.bmr)} kalori/hari\n\n` +
              'BMR = kebutuhan saat istirahat total.\n' +
              `Lanjut: .kalori tdee ${rest[0]} ${rest[1]} ${rest[2]} ${rest[3]} <aktivitas>\n\n` +
              '_Edukasi umum, bukan saran medis._',
          );
        }
        const t = /** @type {NonNullable<ReturnType<typeof analyzeKalori>['tdee']>} */ (res.tdee);
        const tdeLine =
          `◉ BMR      : ${fmt(res.bmr)} kalori/hari\n` +
          `◉ Aktivitas: ${t.activity} (×${String(t.factor).replace('.', ',')})\n` +
          `◉ TDEE     : ${fmt(t.calories)} kalori/hari`;
        if (mode === 'tdee') {
          return reply(
            `⚡ *TDEE*\n◉ Profil : ${profil}\n${tdeLine}\n\n` +
              `Target: .kalori target ${rest.slice(0, 5).join(' ')} <turun|tetap|naik>\n\n` +
              '_Edukasi umum, bukan saran medis._',
          );
        }
        const target = /** @type {NonNullable<ReturnType<typeof analyzeKalori>['target']>} */ (res.target);
        const deltaText = target.delta === 0 ? '±0/hari' : `${target.delta > 0 ? '+' : ''}${target.delta}/hari`;
        const minggu =
          target.weeklyKg === 0
            ? null
            : `◉ Estimasi: ±${Math.abs(target.weeklyKg).toLocaleString('id-ID')} kg/minggu`;
        const lines = [
          `🎯 *Target Kalori*`,
          `◉ Profil : ${profil}`,
          tdeLine,
          `◉ Tujuan : ${target.label} (${deltaText})`,
          `◉ Saran  : ${fmt(target.calories)} kalori/hari`,
        ];
        if (minggu) lines.push(minggu);
        if (target.belowSafe) {
          lines.push(`⚠️ Di bawah batas aman (${fmt(target.safeMin || 0)} kalori/hari) — konsultasi ahli gizi.`);
        }
        lines.push('', '_Edukasi umum, bukan saran medis._');
        return reply(lines.join('\n'));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KEBUTUHAN AIR & TIDUR =================
    case 'air':
    case 'hidrasi':
    case 'minum':
    case 'tidur':
    case 'jamtidur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kebutuhan air & tidur harian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const fmt = (n) => n.toLocaleString('id-ID');
      const isTidur = command === 'tidur' || command === 'jamtidur';
      if (isTidur) {
        if (!args[0]) {
          return reply('Format: .tidur <umur>\nContoh: .tidur 25');
        }
        try {
          const t = kebutuhanTidur(parseAngka(args[0]));
          return reply(
            `😴 *Kebutuhan Tidur*\n` +
              `◉ Umur: ${fmt(t.ageYears)} th (${t.label})\n` +
              `◉ Rekomendasi: ${t.min}-${t.max} jam/malam\n\n` +
              'Tips: jam tidur konsisten, hindari layar 1 jam sebelum tidur.\n' +
              '_Edukasi ringan, bukan saran medis._',
          );
        } catch (err) {
          return reply(`❌ ${err.message}`);
        }
      }
      if (!args[0]) {
        return reply('Format: .air <berat kg> [aktivitas]\nContoh: .air 60 sedang');
      }
      const activity = args[1] || 'tidak_aktif';
      if (!resolveActivity(activity)) {
        return reply(
          `Aktivitas "${activity}" tidak dikenal.\n` +
            `Pilihan: ${Object.keys(ACTIVITY_LEVELS).join(', ')}`,
        );
      }
      try {
        const a = kebutuhanAir({ weightKg: parseAngka(args[0]), activity });
        return reply(
          `💧 *Kebutuhan Air Harian*\n` +
            `◉ Berat     : ${fmt(a.weightKg)} kg\n` +
            `◉ Aktivitas : ${a.activity}${a.bonus ? ` (+${fmt(a.bonus)} ml)` : ''}\n` +
            `◉ Total     : ${fmt(a.ml)} ml (~${a.gelas} gelas @${GELAS_ML} ml)\n\n` +
            'Jeda minum tiap 1-2 jam; tambah saat panas atau olahraga.\n' +
            '_Edukasi ringan, bukan saran medis._',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KATEGORI TEKANAN DARAH =================
    case 'tensi':
    case 'tekanandarah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kategori tekanan darah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!args[0]) {
        return reply('Format: .tensi <sistolik>/<diastolik> [nadi]\nContoh: .tensi 120/80 · .tensi 135/85 72');
      }
      const bagian = args[0].split('/');
      const nadi = args[1] !== undefined ? parseAngka(args[1]) : null;
      try {
        const t = klasifikasiTekanan(parseAngka(bagian[0]), parseAngka(bagian[1]), { pulse: nadi });
        const lines = [
          '🩺 *Tekanan Darah*',
          `◉ Bacaan  : ${t.systolic}/${t.diastolic} mmHg`,
          `◉ Kategori: ${t.emoji} ${t.label}`,
          `◉ Catatan : ${t.note}`,
        ];
        if (t.pulse !== null) lines.push(`◉ Nadi    : ${t.pulse} bpm`);
        lines.push('', '_Edukasi umum, bukan diagnosis. Bila keluhan berlanjut, periksa ke tenaga medis._');
        return reply(lines.join('\n'));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= MASA SUBUR & KEHAMILAN =================
    case 'subur':
    case 'masasubur':
    case 'kehamilan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator masa subur & kehamilan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isHamilCmd = command === 'kehamilan';
      const sub = (args[0] || '').toLowerCase();
      const hamil = isHamilCmd || sub === 'kehamilan' || sub === 'hpl' || sub === 'hamil';
      const help =
        'Format:\n' +
        `◉ .subur <tanggal hpht> [siklus ${SIKLUS_DEFAULT}] — perkiraan masa subur\n` +
        '◉ .kehamilan <tanggal hpht> — HPL & usia kandungan\n' +
        '◉ Tanggal: DD-MM-YYYY atau YYYY-MM-DD\n' +
        'Contoh: .subur 01-01-2027 · .subur 01-01-2027 30 · .kehamilan 01-12-2026';
      if (!args.length || sub === 'bantuan' || sub === 'help') return reply(help);
      const dateToken = hamil && !isHamilCmd ? args[1] : args[0];
      const parts = parseDateInput(dateToken);
      if (!parts) {
        return reply(
          `Tanggal "${dateToken || '?'}" tidak dikenal. Gunakan DD-MM-YYYY atau YYYY-MM-DD.\n\n${help}`,
        );
      }
      try {
        if (hamil) {
          const k = infoKehamilan(parts, { now: Date.now() });
          return reply(
            '🤰 *Estimasi Kehamilan*\n' +
              `◉ HPHT  : ${formatDateId(k.hpht)}\n` +
              `◉ HPL   : ${formatDateId(k.hpl)} (Naegele, 280 hari)\n` +
              `◉ Usia kandungan: ${k.usiaKehamilan.minggu} minggu ${k.usiaKehamilan.hari} hari (trimester ${k.trimester})\n` +
              `◉ Sisa  : ±${k.sisaHari} hari menuju HPL\n\n` +
              '_Edukasi umum; USG lebih akurat. Bukan diagnosis._',
          );
        }
        const siklus = args[1] !== undefined ? parseAngka(args[1]) : SIKLUS_DEFAULT;
        const s = masaSubur(parts, { cycleDays: siklus, now: Date.now() });
        return reply(
          '🌸 *Perkiraan Masa Subur*\n' +
            `◉ HPHT        : ${formatDateId(s.hpht)} (siklus ${s.cycleDays} hari)\n` +
            `◉ Ovulasi     : ${formatDateId(s.ovulasi)}\n` +
            `◉ Masa subur  : ${formatDateId(s.suburAwal).split(', ').pop()} - ${formatDateId(s.suburAkhir).split(', ').pop()} (${s.jendelaHari} hari)\n` +
            `◉ Haid berikut: ${formatDateId(s.haidBerikut).split(', ').pop()}\n\n` +
            '_Edukasi kalender, bukan jaminan — pola tiap orang berbeda._',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= JADWAL IMUNISASI ANAK =================
    case 'imunisasi':
    case 'vaksin': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal imunisasi anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!args[0]) {
        return reply('Format: .imunisasi <tanggal lahir anak>\nContoh: .imunisasi 15-06-2026');
      }
      const parts = parseDateInput(args[0]);
      if (!parts) {
        return reply(
          `Tanggal "${args[0]}" tidak dikenal. Gunakan DD-MM-YYYY atau YYYY-MM-DD.`,
        );
      }
      try {
        const j = jadwalImunisasi(parts, { now: Date.now() });
        const rows = j.items
          .map((item) => {
            const tanda = item.status === 'selesai' ? '✅' : '⬜';
            return `${tanda} ${item.label} (${formatDateId(item.date).split(', ').pop()}): ${item.vaccines.join(', ')}`;
          })
          .join('\n');
        const usiaText = `${j.usia.bulan} bulan ${j.usia.hariSisa} hari`;
        const berikut = j.berikutnya
          ? `◉ Berikutnya: ${j.berikutnya.label} — ${j.berikutnya.vaccines.join(', ')}\n`
          : '';
        return reply(
          `💉 *Jadwal Imunisasi Anak*\n` +
            `◉ Lahir: ${formatDateId(j.tanggalLahir)} (usia ${usiaText})\n` +
            `◉ Selesai: ${j.selesaiCount}/${j.items.length}\n` +
            (berikut ? `${berikut}\n` : '') +
            `${rows}\n\n` +
            '_Edukasi umum — ikuti jadwal resmi puskesmas/posyandu._',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= EKSPERIMEN SAINS ANAK =================
    case 'sains':
    case 'eksperimen': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Eksperimen sains anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const help =
        'Format:\n' +
        '◉ .sains — eksperimen acak\n' +
        `◉ .sains <kategori> — ${Object.keys(SAINS_KATEGORI).join(', ')}\n` +
        '◉ .sains list — daftar kategori\n' +
        'Alias: .eksperimen';
      if (sub === 'bantuan' || sub === 'help') return reply(help);
      if (sub === 'list' || sub === 'kategori') {
        const rows = listKategori()
          .map((k) => `◉ ${k.key} — ${k.label} (${k.jumlah} eksperimen)`)
          .join('\n');
        return reply(
          `🔬 *Kategori Eksperimen*\n${rows}\n\n` +
            'Ketik .sains <kategori> · .sains untuk acak',
        );
      }
      if (sub) {
        const key = resolveKategori(sub);
        if (!key) {
          return reply(
            `Kategori "${sub}" tidak dikenal.\nPilihan: ${Object.keys(SAINS_KATEGORI).join(', ')}`,
          );
        }
        const item = randomEksperimen(key);
        return reply(
          `${formatEksperimen(item)}\n\n_Acak dari ${SAINS_KATEGORI[key]} · .sains ${sub} lagi · .sains list_`,
        );
      }
      const item = randomEksperimen(null);
      return reply(
        `${formatEksperimen(item)}\n\n_Acak · .sains <kategori> · .sains list_`,
      );
    }

    // ================= TIMER POMODORO & STOPWATCH =================
    case 'pomodoro':
    case 'stopwatch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Timer Pomodoro & stopwatch khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();

      if (command === 'pomodoro') {
        if (sub === 'mulai' || sub === 'start') {
          try {
            const focusMin = args[1] !== undefined ? parseAngka(args[1]) : POMODORO_FOCUS_MIN.default;
            const breakMin = args[2] !== undefined ? parseAngka(args[2]) : POMODORO_BREAK_MIN.default;
            const aktif = getPomodoro(m.chat);
            if (aktif && !aktif.done) {
              return reply(
                `⏳ *Pomodoro masih jalan*\n` +
                  `◉ Fase   : ${aktif.phase === 'fokus' ? 'Fokus' : 'Istirahat'}\n` +
                  `◉ Sisa   : ${formatDurasi(aktif.sisaMs)}\n\n` +
                  'Stop dulu: .pomodoro stop',
              );
            }
            const s = startPomodoro(m.chat, { focusMin, breakMin });
            return reply(
              `🍅 *Pomodoro dimulai*\n` +
                `◉ Fokus     : ${s.focusMin} menit\n` +
                `◉ Istirahat : ${s.breakMin} menit\n\n` +
                'Cek sisa waktu: .pomodoro status · Berhenti: .pomodoro stop',
            );
          } catch (err) {
            return reply(`❌ ${err.message}`);
          }
        }
        if (sub === 'status' || sub === 'cek') {
          const s = getPomodoro(m.chat);
          if (!s) return reply('Tidak ada pomodoro aktif. Mulai: .pomodoro mulai');
          if (s.done) {
            return reply('🎉 *Sesi pomodoro selesai!* Lanjut lagi: .pomodoro mulai');
          }
          const fase = s.phase === 'fokus'
            ? `Fokus (sisa ${formatDurasi(s.sisaMs)})`
            : `Istirahat (sisa ${formatDurasi(s.sisaMs)})`;
          if (s.faseBaru) {
            return reply(`✅ *Fokus selesai!* Sekarang istirahat ${s.breakMin} menit.\nSisa: ${formatDurasi(s.sisaMs)}`);
          }
          return reply(
            `🍅 *Pomodoro*\n◉ Fase: ${fase}\n\nBerhenti: .pomodoro stop`,
          );
        }
        if (sub === 'stop' || sub === 'batal') {
          const s = stopPomodoro(m.chat);
          return reply(
            s
              ? '🛑 Pomodoro dihentikan.'
              : 'Tidak ada pomodoro aktif di chat ini.',
          );
        }
        return reply(
          'Format:\n' +
            `◉ .pomodoro mulai [fokus 1-${POMODORO_FOCUS_MIN.max}] [istirahat 1-${POMODORO_BREAK_MIN.max}] (default ${POMODORO_FOCUS_MIN.default}/${POMODORO_BREAK_MIN.default})\n` +
            '◉ .pomodoro status\n' +
            '◉ .pomodoro stop',
        );
      }

      // stopwatch
      if (sub === 'mulai' || sub === 'start') {
        const aktif = getStopwatch(m.chat);
        if (aktif) {
          return reply(
            `⏳ Stopwatch masih jalan: ${formatDurasi(aktif.elapsedMs)}\nStop: .stopwatch stop`,
          );
        }
        startStopwatch(m.chat);
        return reply('⏱️ *Stopwatch dimulai.*\nStop: .stopwatch stop · Batal: .stopwatch batal');
      }
      if (sub === 'stop') {
        const s = stopStopwatch(m.chat);
        if (!s) return reply('Tidak ada stopwatch aktif. Mulai: .stopwatch mulai');
        return reply(`⏱️ *Hasil Stopwatch*\n◉ Durasi: ${formatDurasi(s.elapsedMs)}\n\nMulai lagi: .stopwatch mulai`);
      }
      if (sub === 'status' || sub === 'cek') {
        const s = getStopwatch(m.chat);
        if (!s) return reply('Tidak ada stopwatch aktif. Mulai: .stopwatch mulai');
        return reply(`⏱️ *Stopwatch*\n◉ Berjalan: ${formatDurasi(s.elapsedMs)}\n\nStop: .stopwatch stop`);
      }
      if (sub === 'batal') {
        const s = stopStopwatch(m.chat);
        return reply(s ? '🛑 Stopwatch dibatalkan.' : 'Tidak ada stopwatch aktif di chat ini.');
      }
      return reply(
        'Format:\n' +
          '◉ .stopwatch mulai\n' +
          '◉ .stopwatch status\n' +
          '◉ .stopwatch stop — tampilkan hasil\n' +
          '◉ .stopwatch batal — buang tanpa hasil',
      );
    }

    // ================= LATIN → HIJAIYAH =================
    case 'hijaiyah':
    case 'arab': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Transliterasi Latin → Hijaiyah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (raw === 'peta' || raw === 'list' || raw === 'tabel') {
        const table = getHijaiyahTable();
        const cons = table.consonants.map((c) => `${c.latin} ${c.char}`).join(' · ');
        const vowels = table.vowels.map((v) => `${v.latin} ${v.char}`).join(' · ');
        return reply(
          `🗺️ *Peta ${table.label}*\n` +
            `◉ Konsonan: ${cons}\n` +
            `◉ Vokal: ${vowels}\n` +
            `◉ Angka: ${table.digits}\n\n` +
            'Contoh: .hijaiyah assalamualaikum · .hijaiyah batik',
        );
      }
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .hijaiyah <teks> — Latin → Hijaiyah\n' +
            '◉ .hijaiyah peta — peta karakter\n' +
            'Alias: .arab\n' +
            'Contoh: .hijaiyah assalamualaikum',
        );
      }
      if (raw.length > 300) {
        return reply('Maksimal 300 karakter per transliterasi.');
      }
      const hasil = toHijaiyah(raw);
      if (!hasil.trim()) return reply('Teks tidak bisa ditransliterasi.');
      return reply(`🕌 *Latin → Hijaiyah*\n\n${raw}\n→ ${hasil}\n\n_Ejaan Arab bervariasi; ini transliterasi umum._`);
    }

    // ================= BANK SOAL LATIHAN SEKOLAH =================
    case 'soal':
    case 'latihan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Bank soal latihan sekolah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const listReply = () => {
        const rows = listSoalKategori()
          .map(
            (j) =>
              `◉ ${j.jenjang} — ${j.label} (${j.total} soal): ${j.mapel
                .map((m) => `${m.key} ${m.jumlah}`)
                .join(', ')}`,
          )
          .join('\n');
        return reply(
          `📚 *Kategori Soal*\n${rows}\n\n` +
            'Ketik .soal sd · .soal smp matematika · .soal jawab <A-D>',
        );
      };
      const handleAnswer = (rawAnswer) => {
        const session = getSoalSession(m.chat);
        if (!session) {
          return reply('Tidak ada soal aktif di chat ini. Mulai: .soal');
        }
        if (!rawAnswer.trim()) {
          return reply('Jawab dengan .soal jawab <A-D> atau teks opsinya.');
        }
        const res = checkSoalAnswer(session.soal, rawAnswer);
        if (!res) {
          return reply('Jawaban tidak dikenali. Pilih A, B, C, D, atau tulis teks opsinya.');
        }
        clearSoalSession(m.chat);
        const lines = [
          res.correct ? '✅ *Benar!*' : '❌ *Salah.*',
          `Jawaban: ${res.answerLetter}. ${res.answerText}`,
        ];
        if (!res.correct) lines.push(`Jawabanmu: ${res.letter}. ${res.text}`);
        if (res.explain) lines.push('', res.explain);
        lines.push('', 'Latihan lagi: .soal · Pilih jenjang: .soal list');
        return reply(lines.join('\n'));
      };
      const startSoal = (rawJenjang, rawMapel) => {
        let jenjang = null;
        let mapel = null;
        const jInput = String(rawJenjang || '').trim();
        if (jInput) {
          jenjang = resolveJenjang(jInput);
          if (!jenjang) {
            return reply(
              `Jenjang "${jInput}" tidak dikenal.\nPilihan: ${Object.keys(SOAL_JENJANG).join(', ')}`,
            );
          }
        }
        const mInput = String(rawMapel || '').trim();
        if (mInput) {
          mapel = resolveMapel(mInput);
          if (!mapel) {
            return reply(
              `Mapel "${mInput}" tidak dikenal.\nPilihan: ${Object.keys(SOAL_MAPEL).join(', ')}`,
            );
          }
        }
        const aktif = getSoalSession(m.chat);
        if (aktif) {
          return reply(
            '🎯 *Masih ada soal yang belum dijawab*\n' +
              `${aktif.soal.question}\n\n` +
              `${aktif.soal.options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n')}\n\n` +
              'Jawab: .soal jawab <A-D> · Batalkan: .soal batal',
          );
        }
        const session = startSoalSession(m.chat, { jenjang, mapel });
        if (!session) {
          return reply('Belum ada soal untuk kombinasi itu. Coba .soal list');
        }
        return reply(
          `🎯 *Soal ${SOAL_JENJANG[session.soal.jenjang]} — ${SOAL_MAPEL[session.soal.mapel]}*\n` +
            `${session.soal.question}\n\n` +
            `${session.soal.options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n')}\n\n` +
            'Jawab: .soal jawab <A-D|teks> · Batalkan: .soal batal\n' +
            'Waktu: 10 menit',
        );
      };

      if (sub === 'jawab' || sub === 'answer') {
        return handleAnswer(args.slice(1).join(' '));
      }
      if (sub === 'batal' || sub === 'stop') {
        return reply(
          clearSoalSession(m.chat)
            ? 'Sesi soal dibatalkan.'
            : 'Tidak ada soal aktif di chat ini.',
        );
      }
      if (sub === 'list' || sub === 'kategori') return listReply();
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .soal — soal acak semua jenjang\n' +
            '◉ .soal <jenjang> [mapel] — SD/SMP/SMA · matematika/ipa/ips/bahasa\n' +
            '◉ .soal jawab <A-D|teks> — jawab soal aktif\n' +
            '◉ .soal batal — batalkan sesi\n' +
            '◉ .soal list — daftar kategori\n' +
            'Alias: .latihan',
        );
      }
      return startSoal(args[0], args[1]);
    }

    // ================= KAMUS SINONIM & ANTONIM =================
    case 'sinonim':
    case 'antonim':
    case 'tesaurus': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kamus sinonim & antonim khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const kata = text.trim();
      if (!kata) {
        return reply(
          'Format:\n' +
            '◉ .sinonim <kata> — cari sinonim\n' +
            '◉ .antonim <kata> — cari antonim\n' +
            '◉ .tesaurus <kata> — sinonim + antonim\n' +
            `Bank lokal: ${TESAURUS.length} kata`,
        );
      }
      if (kata.length > 40) {
        return reply('Kata kunci maksimal 40 karakter.');
      }
      const entry = cariTesaurus(kata);
      if (!entry) {
        const saran = saranTesaurus(kata, 5);
        return reply(
          `Kata "${kata}" tidak ada di bank tesaurus.\n` +
            (saran.length ? `Coba: ${saran.join(', ')}` : 'Coba kata lain.'),
        );
      }
      const fokus = command === 'sinonim' ? 'sinonim' : command === 'antonim' ? 'antonim' : 'semua';
      const cocokText = entry.cocok === 'kata' ? '' : ` (ditemukan via ${entry.cocok} "${kata}")`;
      return reply(
        `${formatTesaurus(entry, { fokus })}${cocokText}\n\n` +
          `_Bank lokal — cek KBBI untuk makna lengkap._`,
      );
    }

    // ================= CEK EJAAN & KATA BAKU =================
    case 'ejaan':
    case 'baku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek ejaan & kata baku khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      let raw = text.trim();
      if (raw === 'bantuan' || raw === 'help') raw = '';
      if (!raw && quoted?.text) raw = String(quoted.text).trim();
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .ejaan <teks> — cek kata nonbaku\n' +
            '◉ Reply pesan lalu .ejaan — cek pesan itu\n' +
            `Bank lokal: ${Object.keys(KATA_BAKU).length} pasangan nonbaku → baku\n` +
            'Contoh: .ejaan silahkan ke apotik dibeli obyeck',
        );
      }
      if (raw.length > 1000) {
        return reply('Maksimal 1000 karakter per pemeriksaan.');
      }
      const hasil = cekEjaan(raw);
      if (!hasil.length) {
        return reply(`✅ *Ejaan sudah baku*\n\n${raw}\n\n_Bank lokal ${Object.keys(KATA_BAKU).length} pasangan — cek KBBI untuk kata lain._`);
      }
      const rows = hasil.map((h) => `◉ ${h.nonbaku} → ${h.baku}`).join('\n');
      const teksPerbaikan = perbaikiEjaan(raw);
      return reply(
        `✍️ *Cek Ejaan* (${hasil.length} perbaikan)\n${rows}\n\n` +
          `Perbaikan:\n${teksPerbaikan}\n\n` +
          '_Bank lokal EYD — cek KBBI untuk kata lain._',
      );
    }

    // ================= DONGENG ANAK =================
    case 'dongeng':
    case 'cerita': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Dongeng anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list' || sub === 'daftar' || !sub) {
        if (!sub) {
          const aktif = getDongengSession(m.chat);
          if (aktif) {
            return reply(
              `📖 *Bacaan belum selesai*: ${aktif.judul}\n` +
                'Lanjut: .dongeng lanjut · Berhenti: .dongeng stop · Daftar: .dongeng list',
            );
          }
        }
        return reply(formatListDongeng());
      }
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .dongeng list — daftar dongeng\n' +
            '◉ .dongeng acak — mulai dongeng acak\n' +
            '◉ .dongeng <judul|nomor> — mulai dongeng pilihan\n' +
            '◉ .dongeng lanjut — bagian berikutnya\n' +
            '◉ .dongeng stop — berhenti membaca\n' +
            'Alias: .cerita',
        );
      }
      if (sub === 'lanjut' || sub === 'next') {
        const lanjut = paragrafLanjutan(m.chat);
        if (!lanjut) {
          return reply('Tidak ada bacaan aktif. Mulai: .dongeng <judul|nomor> · Daftar: .dongeng list');
        }
        if (lanjut.selesai) {
          return reply(
            `🎉 *${lanjut.judul} — Tamat!*\n\nDongeng lain: .dongeng list · Acak: .dongeng acak`,
          );
        }
        const story = resolveDongeng(lanjut.judul);
        if (!story) {
          clearDongengSession(m.chat);
          return reply('Bacaan tidak ditemukan lagi. Mulai: .dongeng list');
        }
        return reply(formatBab(story, lanjut.index));
      }
      if (sub === 'stop' || sub === 'batal') {
        return reply(
          clearDongengSession(m.chat)
            ? 'Bacaan dihentikan.'
            : 'Tidak ada bacaan aktif di chat ini.',
        );
      }
      /** @type {any} */
      let story = null;
      if (sub === 'acak' || sub === 'random') {
        story = randomDongeng();
      } else {
        story = resolveDongeng(text.trim());
        if (!story) {
          return reply(
            `Dongeng "${text.trim()}" tidak ditemukan.\n` +
              'Daftar: .dongeng list · Acak: .dongeng acak',
          );
        }
      }
      startDongengSession(m.chat, { judul: story.judul });
      return reply(
        `${formatBab(story, 0)}\n\n_Jadwal baca hangus 30 menit bila tidak dilanjutkan._`,
      );
    }

    // ================= RINGKASAN MATERI PELAJARAN =================
    case 'materi':
    case 'pelajaran': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ringkasan materi pelajaran khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (raw === 'list' || raw === 'daftar' || !raw) {
        return reply(
          `${formatListMateri()}\n\nContoh: .materi fotosintesis · .materi 5`,
        );
      }
      if (raw === 'bantuan' || raw === 'help') {
        return reply(
          'Format:\n' +
            '◉ .materi <topik|nomor> — rangkuman materi\n' +
            '◉ .materi list — daftar topik\n' +
            'Alias: .pelajaran',
        );
      }
      const item = resolveMateri(raw);
      if (!item) {
        return reply(
          `Topik "${raw}" tidak ada di bank materi.\n` +
            'Daftar: .materi list',
        );
      }
      return reply(formatMateri(item));
    }

    // ================= TOOLKIT PDF =================
    case 'pdf': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Toolkit PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const ukuran = (b) =>
        b >= 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
      const kirimPdf = (buffer, fileName) =>
        sock.sendMessage(
          m.chat,
          { document: buffer, fileName, mimetype: 'application/pdf', contextInfo: styleContext() },
          { quoted: m },
        );
      const ambilPdf = async () => {
        if (!mime || !/pdf/i.test(mime)) return null;
        return downloadMedia(sock, quoted);
      };
      if (sub === 'info' || sub === 'split' || sub === 'compress') {
        const buffer = await ambilPdf();
        if (!buffer) {
          return reply('Kirim/quote PDF lalu ketik .pdf info · .pdf split · .pdf compress');
        }
        try {
          if (sub === 'info') {
            const info = await pdfInfo(buffer);
            return reply(
              '📄 *Info PDF*\n' +
                `◉ Halaman : ${info.pages}\n` +
                `◉ Judul   : ${info.title}\n` +
                `◉ Penulis : ${info.author}\n` +
                `◉ Ukuran  : ${ukuran(info.sizeBytes)}\n` +
                `◉ Hal. 1  : ${info.halamanPertama.width}×${info.halamanPertama.height} pt`,
            );
          }
          if (sub === 'split') {
            const bagian = await splitPdf(buffer, { maxPages: PDF_SPLIT_MAX_PAGES });
            await reply(`✂️ *PDF dipecah jadi ${bagian.length} file* — mengirim...`);
            for (const b of bagian) {
              await kirimPdf(b.buffer, `halaman-${b.page}.pdf`);
            }
            return true;
          }
          const c = await compressPdf(buffer);
          await kirimPdf(c.buffer, 'compressed.pdf');
          return reply(
            '🗜️ *PDF dikompres ulang*\n' +
              `◉ Sebelum : ${ukuran(c.before)}\n` +
              `◉ Sesudah : ${ukuran(c.after)} (hemat ${c.hematPersen}%)\n` +
              `◉ Halaman : ${c.pages}\n\n` +
              '_Besarnya penghematan tergantung PDF sumber._',
          );
        } catch (err) {
          return reply(`❌ ${err.message}`);
        }
      }
      if (sub === 'merge') {
        const files = getPdfCache(m.chat);
        try {
          const res = await mergePdfFiles(files);
          await kirimPdf(res.buffer, 'merged.pdf');
          clearPdfCache(m.chat);
          return reply(
            `🧩 *PDF digabung*\n` +
              `◉ File    : ${files.length}\n` +
              `◉ Halaman : ${res.pages}\n` +
              `◉ Ukuran  : ${ukuran(res.buffer.length)}\n\n` +
              'Cache dikosongkan — kirim PDF baru untuk merge berikutnya.',
          );
        } catch (err) {
          return reply(`❌ ${err.message}`);
        }
      }
      if (sub === 'list') {
        const files = getPdfCache(m.chat);
        if (!files.length) {
          return reply('Cache kosong. Kirim PDF (tanpa caption) lalu ketik .pdf merge bila sudah lengkap.');
        }
        const rows = files
          .map((f, i) => `◉ ${i + 1}. ${f.name} — ${f.pages} halaman, ${ukuran(f.buffer.length)}`)
          .join('\n');
        return reply(
          `📎 *Cache PDF (${files.length}/${PDF_CACHE_MAX})*\n${rows}\n\n` +
            'Gabung: .pdf merge · Kosongkan: .pdf clear',
        );
      }
      if (sub === 'clear') {
        return reply(
          clearPdfCache(m.chat) ? 'Cache PDF dikosongkan.' : 'Cache PDF sudah kosong.',
        );
      }
      return reply(
        'Format:\n' +
          '◉ Kirim/quote PDF lalu .pdf info · .pdf split · .pdf compress\n' +
          `◉ .pdf merge — gabung ${2}-${PDF_CACHE_MAX} PDF yang dikirim ke chat ini\n` +
          '◉ .pdf list · .pdf clear',
      );
    }

    // ================= TOOLKIT GAMBAR =================
    case 'gambar':
    case 'imgtool': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Toolkit gambar khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const help =
        'Format:\n' +
        '◉ Kirim/quote gambar lalu:\n' +
        `◉ .gambar resize <lebar> [tinggi 16-${IMAGE_MAX_DIM}]\n` +
        '◉ .gambar crop <lebar> <tinggi>\n' +
        '◉ .gambar compress [kualitas 10-95]\n' +
        '◉ .gambar watermark <teks>\n' +
        `◉ .gambar convert jpeg|png|webp`;
      if (!sub || sub === 'bantuan' || sub === 'help') return reply(help);
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dulu, lalu ketik .gambar <sub>.');
      }
      const media = await downloadMedia(sock, quoted);
      const kirimGambar = (buffer, format) =>
        sock.sendMessage(
          m.chat,
          { image: buffer, mimetype: `image/${format}`, contextInfo: styleContext() },
          { quoted: m },
        );
      const selesai = async (buffer, label) => {
        const info = await imageInfo(buffer);
        await kirimGambar(buffer, info.format === 'tidak dikenal' ? 'jpeg' : info.format);
        return reply(
          `✅ *${label}*\n` +
            `◉ Hasil : ${info.width}×${info.height} (${info.format})\n` +
            `◉ Ukuran: ${(info.sizeBytes / 1024).toFixed(1)} KB`,
        );
      };
      try {
        if (sub === 'resize') {
          const buffer = await resizeImage(media, {
            width: args[1],
            height: args[2] ?? null,
          });
          return selesai(buffer, 'Resize');
        }
        if (sub === 'crop') {
          if (args[2] === undefined) {
            return reply('Format: .gambar crop <lebar> <tinggi>\nContoh: .gambar crop 1080 1080');
          }
          const buffer = await cropImage(media, { width: args[1], height: args[2] });
          return selesai(buffer, 'Crop');
        }
        if (sub === 'compress') {
          const buffer = await compressImage(media, { quality: args[1] ?? 70 });
          return selesai(buffer, 'Compress (JPEG)');
        }
        if (sub === 'watermark') {
          const teks = args.slice(1).join(' ').trim();
          const buffer = await watermarkImage(media, { text: teks });
          return selesai(buffer, 'Watermark');
        }
        if (sub === 'convert') {
          const format = (args[1] || '').toLowerCase();
          const buffer = await convertImage(media, { format });
          const ekstensi = ekstensiFormat(format);
          const info = await imageInfo(buffer);
          await sock.sendMessage(
            m.chat,
            { document: buffer, fileName: `convert.${ekstensi}`, mimetype: `image/${format}`, contextInfo: styleContext() },
            { quoted: m },
          );
          return reply(
            `🔄 *Convert ke ${format}*\n` +
              `◉ Hasil : ${info.width}×${info.height}\n` +
              `◉ Ukuran: ${(info.sizeBytes / 1024).toFixed(1)} KB`,
          );
        }
        return reply(
          `Sub "${sub}" tidak dikenal.\n${help}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= RUNDOWN ACARA =================
    case 'rundown':
    case 'acara': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pembuat rundown acara khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .rundown "10:00-10:15 Buka acara" | "10:15-10:30 Sambutan" | ...\n' +
            `◉ Maksimal ${RUNDOWN_MAX_ITEMS} sesi, pisahkan dengan tanda |\n` +
            'Jam boleh satu (10:00) atau rentang (10:00-10:15)',
        );
      }
      const judulMatch = /^judul\s*:\s*([^|\n]+)/i.exec(raw);
      let judul = 'Rundown Acara';
      let isi = raw;
      if (judulMatch) {
        judul = judulMatch[1].trim().slice(0, 60) || judul;
        isi = raw.slice(judulMatch[0].length).replace(/^\|/, '').trim();
      }
      const parsed = parseRundown(isi);
      if (!parsed.ok) return reply(`❌ ${parsed.error}`);
      return reply(formatRundown(parsed, { judul }));
    }

    // ================= TEMPLATE SURAT =================
    case 'surat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template surat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list' || sub === 'jenis' || !sub) {
        const rows = Object.entries(SURAT_JENIS)
          .map(([key, label]) => `◉ ${key} — ${label}`)
          .join('\n');
        return reply(
          `📄 *Jenis Surat*\n${rows}\n\n` +
            'Format: .surat <jenis> <nama pihak> [| nama pihak kedua]\n' +
            'Contoh: .surat perjanjian PT Maju | CV Berkah · .surat kuasa Budi',
        );
      }
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .surat list — jenis surat\n' +
            '◉ .surat <jenis> <nama> [| nama kedua]\n' +
            `Nama maksimal ${SURAT_MAX_NAMA} karakter`,
        );
      }
      const jenis = resolveSuratJenis(sub);
      if (!jenis) {
        return reply(
          `Jenis "${sub}" tidak dikenal.\nPilihan: ${Object.keys(SURAT_JENIS).join(', ')}`,
        );
      }
      const isi = args.slice(1).join(' ');
      const [nama, lawan] = isi.split('|').map((s) => s.trim());
      try {
        const surat = buatSurat({ jenis, nama, lawan });
        return reply(formatSurat(surat));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KARTU UCAPAN / POSTER / SERTIFIKAT =================
    case 'kartu':
    case 'poster':
    case 'sertifikat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator kartu khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = command === 'kartu' ? (args[0] || '').toLowerCase() : command;
      const teksPenuh = command === 'kartu' ? args.slice(1).join(' ').trim() : text.trim();
      if (sub === 'list' || sub === 'jenis' || !sub) {
        const rows = Object.entries(KARTU_JENIS)
          .map(([key, label]) => `◉ ${key} — ${label}`)
          .join('\n');
        return reply(
          `🎨 *Jenis Kartu*\n${rows}\n\n` +
            'Format: .kartu <jenis> <teks> [| keterangan]\n' +
            'Contoh: .kartu ucapan Selamat menikah, Budi & Sari! · .kartu poster Kerja keras tak mengkhianati hasil | Anonim',
        );
      }
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .kartu list — jenis kartu\n' +
            '◉ .kartu <jenis> <teks> [| keterangan]\n' +
            `Teks maksimal ${KARTU_MAX_TEKS} karakter, keterangan ${KARTU_MAX_SUB} karakter`,
        );
      }
      if (!resolveKartuJenis(sub)) {
        return reply(
          `Jenis "${sub}" tidak dikenal.\nPilihan: ${Object.keys(KARTU_JENIS).join(', ')}`,
        );
      }
      const isi = teksPenuh;
      if (!isi) {
        return reply(`Teks kartu wajib diisi.\nContoh: .${command === 'kartu' ? 'kartu' : command} ${sub} Selamat ulang tahun!`);
      }
      const [teks, subTeks] = isi.split('|').map((s) => s.trim());
      try {
        const kartu = await renderKartu({ jenis: sub, teks, sub: subTeks });
        await sock.sendMessage(
          m.chat,
          { image: kartu.buffer, mimetype: 'image/png', contextInfo: styleContext() },
          { quoted: m },
        );
        return reply(
          `🎨 *${KARTU_JENIS[kartu.jenis]}* selesai — PNG 1080×1080.\n` +
            'Ulangi: .kartu list · Jenis lain: .kartu <jenis> <teks>',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= DZIKIR / TASBIH COUNTER =================
    case 'dzikir':
    case 'tasbih': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Dzikir & tasbih counter khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'mulai' || sub === 'start') {
          const s = dzikirMulai(id, {
            target: args[1] ?? DZIKIR_TARGET_DEFAULT,
            zikir: args[2] ?? 'subhanallah',
          });
          return reply(`📿 *Dzikir dimulai — target ${s.target} ${s.zikir}*\n\n${formatDzikir(s)}`);
        }
        if (sub === 'kurang' || sub === 'minus') {
          const s = dzikirKurang(id, { jumlah: args[1] ?? 1 });
          return reply(formatDzikir(s));
        }
        if (sub === 'reset') {
          const s = dzikirReset(id);
          return reply(`♻️ Hitungan direset.\n\n${formatDzikir(s)}`);
        }
        if (sub === 'status') {
          return reply(formatDzikir(dzikirStatus(id)));
        }
        if (/^\d+$/.test(sub)) {
          const s = dzikirTambah(id, { jumlah: Number(sub) });
          return reply(formatDzikir(s));
        }
        if (!sub || sub === 'tambah' || sub === 'plus') {
          const s = dzikirTambah(id, { jumlah: 1 });
          return reply(formatDzikir(s));
        }
        return reply(
          'Format:\n' +
            '◉ .dzikir — tambah 1 hitungan\n' +
            '◉ .dzikir 10 — tambah 10\n' +
            `◉ .dzikir mulai [target 1-${DZIKIR_TARGET_MAX}] [zikir] — sesi baru\n` +
            '◉ .dzikir kurang [n] · .dzikir reset · .dzikir status\n' +
            'Alias: .tasbih',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= GAMBAR KE ASCII ART =================
    case 'ascii': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Gambar ke ASCII art khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'bantuan' || sub === 'help' || (!sub && !mime)) {
        return reply(
          'Format:\n' +
            `◉ Kirim/quote gambar lalu .ascii [lebar 16-${ASCII_WIDTH_MAX}]\n` +
            '◉ .ascii invert — balik gelap/terang\n' +
            `Default lebar ${ASCII_WIDTH_DEFAULT} kolom`,
        );
      }
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dulu, lalu ketik .ascii.');
      }
      try {
        const invert = sub === 'invert';
        const width = invert || /^\d+$/.test(sub) ? sub : args[1];
        const teks = await gambarKeAscii(await downloadMedia(sock, quoted), {
          width,
          invert,
        });
        return reply(
          `🖥️ *ASCII Art*\n\`\`\`\n${teks}\n\`\`\`\n_Dark mode tampil lebih jelas._`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= CSV → JSON/TABEL =================
    case 'csv': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Konversi CSV khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .csv <data csv> — baris pertama jadi header\n' +
            'Contoh:\n.nama,umur\nBudi,17\nSari,16',
        );
      }
      const parsed = csvToJson(raw);
      if (!parsed.ok) return reply(`❌ ${parsed.error}`);
      return reply(formatCsvResult(parsed));
    }

    // ================= SITASI / DAFTAR PUSTAKA =================
    case 'sitasi':
    case 'kutip': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pembuat sitasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list' || sub === 'format' || !sub) {
        const rows = Object.entries(SITASI_FORMATS)
          .map(([key, label]) => `◉ ${key} — ${label}`)
          .join('\n');
        return reply(
          `📌 *Format Sitasi*\n${rows}\n\n` +
            'Format: .sitasi <apa|mla|chicago> <penulis> | <tahun> | <judul> | <sumber>\n' +
            'Tanpa jenis = tampilkan ketiganya sekaligus.\n' +
            'Contoh: .sitasi apa Tulus | 2019 | Monokrom | Ruang Vidya',
        );
      }
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .sitasi list — daftar format\n' +
            '◉ .sitasi <apa|mla|chicago> <penulis> | <tahun> | <judul> | <sumber>\n' +
            '◉ .sitasi <penulis> | <tahun> | <judul> | <sumber> — ketiga gaya',
        );
      }
      const isi = args.slice(1).join(' ').trim() || text.trim();
      const [penulis, tahun, judul, sumber] = isi.split('|').map((s) => s.trim());
      try {
        const jenis = resolveSitasiFormat(sub);
        if (jenis) {
          const hasil = buatSitasi({ format: jenis, penulis, tahun, judul, sumber });
          return reply(`📌 *${hasil.label}*\n${hasil.teks}\n\n_Gaya lain: .sitasi list_`);
        }
        const meta = { penulis: sub, tahun, judul, sumber };
        return reply(`📚 *Daftar Pustaka*\n\n${formatSemuaSitasi(meta)}\n\n_Gaya lain: .sitasi list_`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= TIC-TAC-TOE LAWAN BOT =================
    case 'ttt':
    case 'tictactoe': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tic-tac-toe lawan bot khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'mulai' || sub === 'start' || !sub) {
        mulaiTtt(m.chat);
        return reply(
          `🎮 *Tic-tac-toe* — kamu X, bot O.\n\n${formatPapan(Array(9).fill(''))}\n\n` +
            'Langkah: .ttt <1-9> · Berhenti: .ttt stop',
        );
      }
      if (sub === 'stop' || sub === 'batal') {
        return reply(stopTtt(m.chat) ? 'Permainan dihentikan.' : 'Tidak ada permainan aktif.');
      }
      if (/^\d+$/.test(sub)) {
        const lanjut = getSesiTtt(m.chat);
        if (!lanjut) {
          return reply('Tidak ada permainan aktif. Mulai: .ttt');
        }
        try {
          const res = langkahPemain(m.chat, Number(sub));
          if (!res) return reply('Tidak ada permainan aktif. Mulai: .ttt');
          if (res.error) return reply(`❌ ${res.error}`);
          let hasil = '';
          if (res.hasil === 'X') hasil = '🎉 *Kamu menang!* (bot minta rematch: .ttt)';
          else if (res.hasil === 'O') hasil = '🤖 *Bot menang!* Coba lagi: .ttt';
          else if (res.hasil === 'seri') hasil = '🤝 *Seri!* Rematch: .ttt';
          else hasil = `Bot memilih ${res.posisiBot}. Giliranmu: .ttt <1-9>`;
          return reply(`${formatPapan(res.papan)}\n\n${hasil}`);
        } catch (err) {
          return reply(`❌ ${err.message}`);
        }
      }
      return reply(
        'Format:\n' +
          '◉ .ttt mulai — mulai permainan\n' +
          '◉ .ttt <1-9> — langkahmu (X)\n' +
          '◉ .ttt stop — berhenti',
      );
    }

    // ================= PALET WARNA DARI GAMBAR =================
    case 'palet': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Palet warna khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (!raw && !mime) {
        return reply(
          'Format:\n' +
            `◉ Kirim/quote gambar lalu .palet [3-${PALET_MAX}]\n` +
            'Contoh: .palet 6',
        );
      }
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dulu, lalu ketik .palet [3-8].');
      }
      try {
        const p = await paletWarna(await downloadMedia(sock, quoted), {
          jumlah: raw || 5,
        });
        return reply(`${formatPalet(p)}\n\n_Lokal via sharp — cocok untuk referensi desain._`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= PENCATAT TARGET TABUNGAN =================
    case 'tabungan':
    case 'nabung': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat target tabungan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'mulai' || sub === 'start') {
          const target = args[1];
          if (!target) return reply(`Format: .tabungan mulai <target ${TABUNGAN_TARGET_MIN}-${TABUNGAN_TARGET_MAX}> [nama]`);
          const s = tabunganMulai(id, {
            target: parseAngka(target),
            nama: args.slice(2).join(' '),
          });
          return reply(`💰 *Target tabungan dibuat*\n\n${formatTabungan(s)}`);
        }
        if (sub === 'set' || sub === 'setor') {
          const s = tabunganSetor(id, {
            jumlah: parseAngka(args[1]),
            catatan: args.slice(2).join(' '),
          });
          return reply(formatTabungan(s));
        }
        if (sub === 'tarik') {
          const s = tabunganTarik(id, {
            jumlah: parseAngka(args[1]),
            catatan: args.slice(2).join(' '),
          });
          return reply(formatTabungan(s));
        }
        if (sub === 'reset' || sub === 'hapus') {
          return reply(
            tabunganHapus(id)
              ? 'Data tabungan dihapus. Mulai lagi: .tabungan mulai <target>'
              : 'Belum ada data tabungan.',
          );
        }
        return reply(formatTabungan(tabunganStatus(id)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= PENGINGAT BERULANG =================
    case 'ingat':
    case 'pengingat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const preset = PRESET_PENGINGAT[sub];
      try {
        if (sub === 'list' || sub === 'daftar' || !sub) {
          return reply(formatListPengingat(listPengingat(m.chat)));
        }
        if (sub === 'hapus' || sub === 'del') {
          const target = (args[1] || '').toLowerCase();
          const ada = hapusPengingat(m.chat, target === 'semua' ? null : target || null);
          return reply(ada ? 'Pengingat dihapus.' : 'Pengingat tidak ditemukan.');
        }
        if (preset) {
          const menit = args[1] ? Number(parseAngka(args[1])) : preset.intervalMenit;
          const rec = tambahPengingat({
            chat: m.chat,
            userId: m.sender,
            teks: preset.teks,
            intervalMenit: menit,
            berulang: true,
          });
          return reply(
            `⏰ *Pengingat ${sub} dibuat* — berulang tiap ${rec.intervalMenit} menit.\n` +
              `Teks: ${rec.teks}\nID: \`${rec.id}\` · Hapus: .ingat hapus ${rec.id}`,
          );
        }
        if (sub === 'bantuan' || sub === 'help') {
          return reply(
            'Format:\n' +
              '◉ .ingat <menit> <teks> — pengingat sekali\n' +
              '◉ .ingat ulang <menit> <teks> — berulang\n' +
            `◉ .ingat air|obat|kontrol [menit] — preset kesehatan\n` +
              `◉ .ingat list · .ingat hapus <id|semua>\n` +
              `Interval 1-${REMINDER_MAX_MENIT} menit · maks 10 per chat`,
          );
        }
        const berulang = sub === 'ulang' || sub === 'repeat';
        const menitToken = berulang ? args[1] : args[0];
        const teks = (berulang ? args.slice(2) : args.slice(1)).join(' ').trim();
        const rec = tambahPengingat({
          chat: m.chat,
          userId: m.sender,
          teks,
          intervalMenit: parseAngka(menitToken),
          berulang,
        });
        return reply(
          `⏰ *Pengingat dibuat* — ${berulang ? `berulang tiap ${rec.intervalMenit} menit` : `sekali pada ±${rec.intervalMenit} menit lagi`}.\n` +
            `Teks: ${rec.teks}\nID: \`${rec.id}\` · Hapus: .ingat hapus ${rec.id}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= MOOD TRACKER =================
    case 'mood': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Mood tracker khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .mood <1-5> [catatan] — catat hari ini (1 berat, 5 ceria)\n' +
            '◉ .mood status [hari 1-30] — ringkasan\n' +
            'Contoh: .mood 4 hari produktif',
        );
      }
      if (/^[1-5]$/.test(sub)) {
        const entry = catatMood(id, {
          level: Number(sub),
          catatan: args.slice(1).join(' '),
        });
        return reply(
          `${entry.emoji} *Mood tercatat — ${entry.label}*\n` +
            `◉ Tanggal: ${entry.tanggal}\n` +
            (entry.catatan ? `◉ Catatan: ${entry.catatan}\n` : '') +
            '\nRingkasan: .mood status',
        );
      }
      if (/^\d+$/.test(sub)) {
        return reply('❌ Level mood harus angka 1-5.');
      }
      const hariToken = sub === 'status' || !sub ? args[1] : sub;
      const r = ringkasanMood(id, { hari: parseAngka(hariToken || 7) });
      return reply(formatMood(r));
    }

    // ================= DOMPET KEUANGAN PRIBADI =================
    case 'dompet':
    case 'keuangan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Dompet keuangan pribadi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'masuk' || sub === 'keluar') {
          const l = dompetCatat(id, {
            tipe: sub,
            jumlah: parseAngka(args[1]),
            kategori: (args[2] || 'lain').toLowerCase(),
            catatan: args.slice(3).join(' '),
          });
          return reply(
            `${sub === 'masuk' ? '📈' : '📉'} *Tercatat ${sub}*\n` +
              `◉ Jumlah: Rp ${l.mutasi.jumlah.toLocaleString('id-ID')}\n` +
              `◉ Kategori: ${l.mutasi.kategori}\n` +
              `◉ Saldo sekarang: Rp ${l.saldo.toLocaleString('id-ID')}`,
          );
        }
        if (sub === 'reset') {
          return reply(
            dompetReset(id) ? 'Data dompet dihapus.' : 'Belum ada data dompet.',
          );
        }
        if (sub === 'bantuan' || sub === 'help' || !sub) {
          return reply(
            'Format:\n' +
              '◉ .dompet masuk <jumlah> [kategori] [catatan]\n' +
              '◉ .dompet keluar <jumlah> [kategori] [catatan]\n' +
              `◉ Kategori: ${DOMPET_KATEGORI.join(', ')}\n` +
              '◉ .dompet laporan · .dompet reset\n' +
              'Contoh: .dompet keluar 25000 makan bakso',
          );
        }
        return reply(formatDompet(dompetLaporan(id)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= LATIHAN PERNAPASAN =================
    case 'napas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan pernapasan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim().toLowerCase();
      if (raw === 'list' || raw === 'pola' || !raw) {
        const rows = listPola()
          .map((p) => `◉ ${p.key} — ${p.label} (${p.ronde} ronde, ±${p.totalDetik} detik)`)
          .join('\n');
        return reply(`🌬️ *Pola Napas*\n${rows}\n\nContoh: .napas tenang · .napas 478`);
      }
      try {
        return reply(formatNapas(raw));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= LABEL HARGA & BARCODE =================
    case 'barcode':
    case 'label': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Label harga & barcode khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .barcode <kode produk> — barcode CODE128\n' +
            '◉ .label <nama> | <harga> | <kode> [| nama toko]\n' +
            'Contoh: .label Kopi Arabika 250g | 85000 | KPI-250',
        );
      }
      const kirimPng = (buffer, fileName) =>
        sock.sendMessage(
          m.chat,
          { image: buffer, mimetype: 'image/png', fileName, contextInfo: styleContext() },
          { quoted: m },
        );
      try {
        if (sub === 'kode' || (command === 'barcode' && sub)) {
          const kode = command === 'barcode' ? text.trim() : args[1] || '';
          const { buffer, kode: final } = await barcodePng({ kode });
          await kirimPng(buffer, `barcode-${final}.png`);
          return reply(`🏷️ Barcode CODE128 untuk \`${final}\` — PNG siap cetak.`);
        }
        if (sub === 'buat' || (command === 'label' && sub !== 'bantuan')) {
          const isi = command === 'label' ? text.trim() : args.slice(1).join(' ');
          const [nama, harga, kode, toko] = isi.split('|').map((s) => s.trim());
          const label = await labelHarga({
            nama,
            harga: parseAngka(harga),
            kode,
            toko,
          });
          await kirimPng(label.buffer, `label-${label.kode}.png`);
          return reply(
            `🏷️ *Label harga* — ${label.nama}\n` +
              `◉ Harga : Rp ${label.harga.toLocaleString('id-ID')}\n` +
              `◉ Kode  : \`${label.kode}\``,
          );
        }
        return reply(
          'Format:\n' +
            '◉ .barcode <kode produk> — barcode CODE128\n' +
            '◉ .label <nama> | <harga> | <kode> [| nama toko]\n' +
            'Contoh: .label Kopi Arabika 250g | 85000 | KPI-250',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= GENERATOR CV PDF =================
    case 'cv': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator CV PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .cv nama | posisi | kontak | ringkasan | pengalaman1;pengalaman2 | pendidikan | skill1,skill2\n' +
            'Contoh:\n.cv Budi Santoso | Admin Staff | 0812xxx | 3 tahun admin | Admin toko;Input data | SMK | Excel,Spreadsheet',
        );
      }
      try {
        const data = parseCv(raw);
        const { buffer } = await renderCvPdf(data);
        await sock.sendMessage(
          m.chat,
          {
            document: buffer,
            fileName: `CV-${data.nama.replace(/\s+/g, '-')}.pdf`,
            mimetype: 'application/pdf',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
        return reply(
          `📄 *CV ${data.nama}* selesai — PDF A4 ATS-friendly.\n` +
            `◉ Posisi: ${data.posisi}\n◉ Pengalaman: ${data.pengalaman.length} poin\n\n` +
            '_Template sederhana — tambahkan foto/referensi manual bila perlu._',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KONVERTER CHARSET =================
    case 'charset': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Konverter charset khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'bantuan' || sub === 'help') {
        return reply(
          'Format:\n' +
            '◉ .charset <teks> — tampilkan semua encoding\n' +
            '◉ .charset decode <hex|latin1|base64|codepoint> <data>\n' +
            'Contoh: .charset halo dunia · .charset decode hex 68616c6f',
        );
      }
      try {
        if (sub === 'decode') {
          const format = args[1] || 'hex';
          const data = args.slice(2).join(' ');
          const teks = decodeCharset(data, { format });
          return reply(`🔤 *Decode ${format}*\n${teks}`);
        }
        const teks = text.trim();
        if (!teks) {
          return reply(
            'Format:\n' +
              '◉ .charset <teks> — tampilkan semua encoding\n' +
              '◉ .charset decode <hex|latin1|base64|codepoint> <data>\n' +
              'Contoh: .charset halo dunia · .charset decode hex 68616c6f',
          );
        }
        if (teks.length > 200) return reply('Maksimal 200 karakter.');
        return reply(formatCharset(teks));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= JSON ↔ YAML =================
    case 'yaml':
    case 'toyaml': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Konverter JSON/YAML khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = text.trim();
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .yaml <yaml> — konversi ke JSON\n' +
            '◉ .toyaml <json> — konversi ke YAML\n' +
            'Contoh: .yaml nama: Budi\\numur: 17',
        );
      }
      try {
        if (command === 'yaml') {
          const { json } = yamlToJson(raw);
          return reply(`🔁 *YAML → JSON*\n\`\`\`json\n${json.slice(0, 2000)}\n\`\`\``);
        }
        const { yaml } = jsonToYaml(raw);
        return reply(`🔁 *JSON → YAML*\n\`\`\`\n${yaml.slice(0, 2000)}\n\`\`\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= UTANG & PIUTANG =================
    case 'utang':
    case 'piutang': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat utang & piutang khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'tambah') {
          const jenis = command === 'piutang' ? 'piutang' : 'utang';
          const jumlah = parseAngka(args[1]);
          const sisa = args.slice(2);
          let jatuhTempoHari = 30;
          if (sisa.length && /^\d+$/.test(sisa.at(-1))) {
            jatuhTempoHari = Number(sisa.at(-1));
            sisa.pop();
          }
          const rec = utangTambah({
            userId: id,
            jenis,
            nama: sisa.join(' '),
            jumlah,
            jatuhTempoHari,
          });
          return reply(
            `🧾 *Catatan ${jenis} dibuat*\n` +
              `◉ Pihak : ${rec.pihak}\n` +
              `◉ Jumlah: Rp ${rec.jumlah.toLocaleString('id-ID')}\n` +
              `◉ Tempo : ${rec.jatuhTempo} hari\n` +
              `ID: \`${rec.id}\` · Tandai lunas: .utang lunas ${rec.id}`,
          );
        }
        if (sub === 'lunas') {
          const done = utangLunas(id, args[1] || '');
          return reply(
            done
              ? `✅ Catatan \`${done.id}\` (${done.pihak} — Rp ${done.jumlah.toLocaleString('id-ID')}) ditandai lunas.`
              : 'Catatan tidak ditemukan. Cek: .utang list',
          );
        }
        if (sub === 'hapus') {
          if ((args[1] || '').toLowerCase() === 'semua') {
            return reply(
              utangHapusSemua(id)
                ? 'Semua catatan utang/piutang dihapus.'
                : 'Belum ada catatan.',
            );
          }
          return reply(
            utangHapus(id, args[1] || '')
              ? 'Catatan dihapus.'
              : 'Catatan tidak ditemukan.',
          );
        }
        return reply(formatUtang(utangRekap(id)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= FIDYAH & QADHA PUASA =================
    case 'fidyah':
    case 'qadha': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator fidyah & qadha khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const hari = args[0] || '';
      const harga = args[1] || 12000;
      try {
        if (command === 'qadha') {
          const q = infoQadha(parseAngka(hari));
          return reply(`🕌 *Qadha Puasa*\n${q.pesan}\n\n_Edukasi fiqih umum — rujuk ustadz untuk kasus khusus._`);
        }
        const f = hitungFidyah(parseAngka(hari), { hargaBerasKg: parseAngka(harga) });
        return reply(
          `🕌 *Fidyah Puasa*\n` +
            `◉ Hari puasa    : ${f.hariPuasa}\n` +
            `◉ Takaran beras : 2,5 kg/hari (${f.berasKg} kg total)\n` +
            `◉ Harga beras   : Rp ${f.hargaBerasKg.toLocaleString('id-ID')}/kg\n` +
            `◉ Fidyah (beras): Rp ${f.total.toLocaleString('id-ID')}\n` +
            `◉ Alternatif uang: Rp ${f.alternatifUang.toLocaleString('id-ID')}\n\n` +
            '_Edukasi fiqih umum — takaran/pendapat berbeda, rujuk ustadz._',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KALENDER PUASA SUNNAH =================
    case 'puasa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender puasa sunnah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const hari = args[0] || 60;
      try {
        const hasil = puasaSunnahMendatang({ hari: parseAngka(hari) });
        return reply(formatPuasaSunnah(hasil));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= WORD COUNTER & KETERBACAAN =================
    case 'wordcount':
    case 'hitungkata': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Statistik teks & keterbacaan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      let raw = text.trim();
      if (!raw && quoted?.text) raw = String(quoted.text).trim();
      if (!raw) {
        return reply(
          'Format:\n' +
            '◉ .wordcount <teks> — statistik kata & keterbacaan\n' +
            '◉ Reply pesan lalu .wordcount\n' +
            'Contoh: .wordcount <tempel teks>',
        );
      }
      if (raw.length > 12000) {
        return reply('Maksimal 12000 karakter.');
      }
      const a = analisisTeks(raw);
      return reply(`${formatWordcount(a)}\n\n_Lokal & heuristik — untuk perkiraan saja._`);
    }

    // ================= RINGKASAN TEKS =================
    case 'ringkas':
    case 'ringkasan':
    case 'summarize':
    case 'rangkum': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ringkasan teks panjang khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      let maxSentences = 3;
      let raw = text.trim();
      const first = args[0] || '';
      if (/^\d+$/.test(first)) {
        maxSentences = Math.min(10, Math.max(1, Number(first)));
        raw = args.slice(1).join(' ').trim();
      }
      if (!raw && quoted?.text) raw = String(quoted.text).trim();
      if (!raw) {
        return reply(
          'Format: .ringkas [1-10 kalimat] <teks>\n' +
            'Contoh: .ringkas <tempel teks panjang> · .ringkas 5 <teks>\n' +
            'Bisa juga reply pesan panjang lalu ketik .ringkas',
        );
      }
      if (raw.length > MAX_SUMMARY_INPUT) {
        return reply(
          `Teks terlalu panjang (${raw.length} karakter). Maksimal ${MAX_SUMMARY_INPUT} karakter.`,
        );
      }
      const res = summarizeText(raw, { maxSentences });
      if (!res.ok) return reply(`❌ ${res.error}`);
      const kw = res.keywords.length
        ? `\n◉ Kata kunci: ${res.keywords.join(', ')}`
        : '';
      return reply(
        `📝 *Ringkasan Teks*\n` +
          `◉ Kalimat : ${res.sentences} → ${res.usedSentences}\n` +
          `◉ Panjang : ${res.originalLength} → ${res.summaryLength} karakter (${res.ratio}%)${kw}\n\n` +
          `${res.summary}\n\n` +
          '_Ringkasan heuristik lokal — periksa ulang bagian penting._',
      );
    }

    // ================= HASH =================
    case 'hash': {
      if (!text) return reply('Contoh: .hash halo dunia');
      const hash = (algo) => crypto.createHash(algo).update(text).digest('hex');
      await alert.card({
        title: '🔐 Hash',
        thumbUrl: thumbnail,
        body: box('Hasil Hash', [
          `◉ MD5    : ${hash('md5')}`,
          `◉ SHA1   : ${hash('sha1')}`,
          `◉ SHA256 : ${hash('sha256')}`,
        ]),
      });
      return true;
    }

    // ================= BASE64 =================
    case 'b64':
    case 'base64':
    case 'b64d':
    case 'b64decode': {
      const decode = /d$|decode/i.test(command);
      if (!text) {
        return reply(
          decode
            ? 'Contoh: .b64d aGFsbyBkdW5pYQ=='
            : 'Contoh: .b64 halo dunia',
        );
      }
      try {
        const result = decode
          ? Buffer.from(text.trim(), 'base64').toString('utf8')
          : Buffer.from(text, 'utf8').toString('base64');
        if (!result) return reply('Hasil kosong / input tidak valid.');
        await alert.card({
          title: decode ? '🔓 Base64 Decode' : '🔒 Base64 Encode',
          thumbUrl: thumbnail,
          body: box(decode ? 'Decode' : 'Encode', [
            `◉ Input : ${text}`,
            `◉ Hasil : ${result}`,
          ]),
        });
      } catch {
        reply('❌ Input Base64 tidak valid.');
      }
      return true;
    }

    // ================= PASSWORD =================
    case 'password':
    case 'passgen': {
      const requested = parseInt(args[0], 10);
      const length = Number.isFinite(requested)
        ? Math.max(8, Math.min(64, requested))
        : 16;
      const password = generatePassword(length);
      await alert.card({
        title: '🔑 Password Generator',
        thumbUrl: thumbnail,
        buttons: [
          { type: 'cta_copy', text: '📋 Salin Password', code: password },
        ],
        body: `${box('Password Acak', [
          `◉ Panjang : ${length} karakter`,
          `◉ Password: ${password}`,
        ])}\n\nSimpan di tempat aman — password tidak disimpan bot.`,
      });
      return true;
    }

    // ================= QR CODE =================
    case 'qr':
    case 'qrcode': {
      const raw = (text || '').trim();
      if (!raw) return reply('Contoh: .qr https://shirocloud.nasyuwaikrima.cv');
      const [isi, scaleRaw] = raw.split('|').map((s) => s.trim());
      try {
        const png = await buatQr(isi, { scale: scaleRaw ? Number(scaleRaw) : undefined });
        await sock.sendMessage(
          m.chat,
          {
            image: png,
            mimetype: 'image/png',
            caption: `🔳 QR Code (dibuat lokal)\n\nIsi: ${isi}`,
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    // ================= SHORTLINK =================
    case 'short':
    case 'shortlink': {
      const url = text.trim().split(/\s+/)[0];
      if (!/^https?:\/\/\S+$/i.test(url)) {
        return reply('Contoh: .short https://example.com/link-panjang');
      }
      try {
        let short = '';
        try {
          short = (
            await getText(
              `https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`,
            )
          ).trim();
        } catch {
          short = '';
        }
        if (!/^https?:\/\//i.test(short)) {
          short = (
            await getText(
              `https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`,
            )
          ).trim();
        }
        if (!/^https?:\/\//i.test(short)) throw new Error('Gagal memperpendek link');

        await alert.card({
          title: '🔗 Shortlink',
          thumbUrl: thumbnail,
          body: box('Link Pendek', [
            `◉ Asli  : ${url}`,
            `◉ Pendek: ${short}`,
          ]),
        });
      } catch (err) {
        reply(`❌ ${err.message}`);
      }
      return true;
    }

    // ================= ZONA WAKTU =================
    case 'zona':
    case 'zona-waktu':
    case 'timezone':
    case 'waktudunia': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Zona waktu & waktu dunia khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const now = Date.now();
      const sub = (args[0] || '').toLowerCase();

      if (!args.length) {
        const rows = indonesiaTime(now).map((z) =>
          z.city
            ? `◉ ${z.code.padEnd(4)} · ${z.city.padEnd(9)}: ${z.clock.time}`
            : `◉ ${z.code.padEnd(4)}${' '.repeat(11)}: ${z.clock.time}`,
        );
        return reply(
          '🕒 *Waktu Indonesia*\n' +
            `${rows.join('\n')}\n` +
            `◉ Tanggal: ${formatClock(WIB_ZONE, now).date}\n\n` +
            'Ketik .zona <kota> — contoh: .zona Tokyo · .zona +8\n' +
            'Daftar kota dunia: .zona dunia',
        );
      }

      if (sub === 'dunia' || sub === 'world') {
        const rows = worldTime(now).map(
          (z) => `◉ ${z.city.padEnd(12)} ${z.clock.time} · ${z.diffFromWib}`,
        );
        return reply(`🌍 *Waktu Dunia*\n${rows.join('\n')}`);
      }

      const info = getZoneInfo(text, now);
      if (info.ok) {
        const diff =
          info.diffFromWib === 'sama dengan WIB'
            ? info.diffFromWib
            : `${info.diffFromWib} dari WIB ${formatClock(WIB_ZONE, now).time}`;
        return reply(
          `🕒 *${info.label}*\n` +
            `◉ Waktu   : ${info.clock.timeWithSeconds}\n` +
            `◉ Tanggal : ${info.clock.date}\n` +
            `◉ Selisih : ${diff}`,
        );
      }

      if (args.length > 1) {
        const each = args
          .map((a) => ({ raw: a, info: getZoneInfo(a, now) }))
          .filter((x) => x.info.ok);
        if (each.length) {
          const rows = each.map((x) => {
            const i = x.info;
            return `◉ ${i.label}: ${i.clock.time} · ${i.clock.date}`;
          });
          return reply(`🌍 *Waktu Dunia*\n${rows.join('\n')}`);
        }
      }

      const saran = suggestZones(text);
      return reply(
        `Zona "${text}" tidak dikenali.` +
          (saran.length ? `\nMungkin maksudmu: ${saran.join(', ')}` : '') +
          '\nContoh: .zona Tokyo · .zona New York · .zona London · .zona +8 · .zona Asia/Jakarta',
      );
    }

    // ================= QUOTE HARIAN =================
    case 'quote':
    case 'qotd':
    case 'kata':
    case 'katamutiara': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Quote & kata mutiara harian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list' || sub === 'kategori') {
        const rows = listCategories().map((c) => `◉ ${c.key} — ${c.label}`);
        return reply(
          `💬 *Kategori Quote*\n${rows.join('\n')}\n\n` +
            'Ketik .quote <kategori> untuk quote harian · .quote acak [kategori] untuk acak.',
        );
      }
      const isRandom = sub === 'acak' || sub === 'random';
      const rawCategory = isRandom ? args[1] : args[0];
      let category = null;
      if (rawCategory) {
        category = resolveCategory(rawCategory);
        if (!category) {
          return reply(
            `Kategori "${rawCategory}" tidak dikenal.\n` +
              `Pilihan: ${Object.keys(QUOTE_CATEGORIES).join(', ')}`,
          );
        }
      }
      if (isRandom) {
        const q = randomQuote(category);
        return reply(
          `💬 *Kutipan ${QUOTE_CATEGORIES[q.category]}*\n\n` +
            `"${q.text}"\n— ${q.author}\n\n` +
            'Acak\nKetik .quote acak · .quote <kategori> · .quote list',
        );
      }
      const q = quoteOfDay(category, Date.now());
      return reply(
        `💬 *Kutipan ${QUOTE_CATEGORIES[q.category]}*\n\n` +
          `"${q.text}"\n— ${q.author}\n\n` +
          `Quote harian · ${q.dateKey}\n` +
          'Ketik .quote acak · .quote <kategori> · .quote list',
      );
    }

    // ================= GENERATOR NAMA BAYI =================
    case 'namabayi':
    case 'babyname': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator nama bayi & arti khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const help =
        'Format:\n' +
        '◉ .namabayi — 5 nama acak\n' +
        '◉ .namabayi l|p [awalan] [1-10] — filter gender/awalan\n' +
        '◉ .namabayi cari <kata> — cari nama/arti\n' +
        '◉ .namabayi bantuan — bantuan\n' +
        'Alias: .babyname\n' +
        'Contoh: .namabayi l a 5 · .namabayi p 3 · .namabayi cari cahaya';
      if (sub === 'bantuan' || sub === 'help') return reply(help);
      if (sub === 'cari' || sub === 'search') {
        const query = args.slice(1).join(' ').trim();
        if (!query) {
          return reply('Cari nama/arti dengan .namabayi cari <kata>\nContoh: .namabayi cari cahaya');
        }
        if (query.length > 60) {
          return reply('Kata kunci maksimal 60 karakter.');
        }
        const results = searchNamaBayi(query, { limit: 8 });
        if (!results.length) {
          return reply(
            `Tidak ada nama bayi yang cocok dengan "${query}".\n` +
              'Coba kata lain atau .namabayi bantuan',
          );
        }
        const rows = results
          .map(
            (item, i) =>
              `${i + 1}. *${item.nama}* (${GENDER_LABELS[item.gender]}) — ${item.arti}`,
          )
          .join('\n');
        return reply(
          `🔍 *Cari Nama: "${query}"* (${results.length} hasil)\n\n${rows}\n\n` +
            '_Cari kata lain: .namabayi cari <kata>_',
        );
      }
      /** @type {string | null} */
      let gender = null;
      /** @type {string | null} */
      let prefix = null;
      let count = 5;
      let i = 0;
      const g = resolveGender(args[0]);
      if (g) {
        gender = g;
        i++;
      }
      if (args[i] !== undefined && !/^\d+$/.test(args[i])) {
        if (!/^[a-z]{1,10}$/i.test(args[i])) {
          return reply(
            `Awalan "${args[i]}" tidak valid. Gunakan huruf saja (maks 10), mis. .namabayi l a 5`,
          );
        }
        prefix = args[i].toLowerCase();
        i++;
      }
      if (args[i] !== undefined) {
        if (!/^\d+$/.test(args[i])) {
          return reply(
            `Jumlah "${args[i]}" tidak valid. Isi angka 1-${NAMA_BAYI_MAX_COUNT}.`,
          );
        }
        count = Number(args[i]);
        if (count < 1 || count > NAMA_BAYI_MAX_COUNT) {
          return reply(`Jumlah harus 1-${NAMA_BAYI_MAX_COUNT}.`);
        }
        i++;
      }
      if (args[i] !== undefined) {
        return reply(help);
      }
      const { items, total } = generateNamaBayi({ gender, prefix, count });
      if (!items.length) {
        const ket = [
          gender ? GENDER_LABELS[gender].toLowerCase() : null,
          prefix ? `awalan "${prefix}"` : null,
        ]
          .filter(Boolean)
          .join(' ');
        return reply(
          `Tidak ada nama bayi${ket ? ` ${ket}` : ''} di kamus.\n` +
            'Coba awalan lain atau ketik .namabayi bantuan',
        );
      }
      const footer =
        total > items.length ? `\n\n_Menampilkan ${items.length} dari ${total} nama_` : '';
      return reply(
        `${formatNamaBayiList(items, { gender, prefix })}${footer}\n\n` +
          '_Contoh: .namabayi l a 5 · .namabayi cari cahaya_',
      );
    }

    // ================= KAMUS PERIBAHASA & UNGKAPAN =================
    case 'peribahasa':
    case 'pepatah':
    case 'ungkapan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kamus peribahasa & ungkapan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const defaultKind = command === 'ungkapan' ? 'ungkapan' : null;
      const sub = (args[0] || '').toLowerCase();
      const help =
        'Format:\n' +
        '◉ .peribahasa — peribahasa hari ini (WIB)\n' +
        '◉ .peribahasa acak [peribahasa|ungkapan] — pilih acak\n' +
        '◉ .peribahasa <kata kunci> — cari teks/arti\n' +
        '◉ .peribahasa list [halaman] — daftar kamus\n' +
        'Alias: .pepatah, .ungkapan';
      if (sub === 'bantuan' || sub === 'help') return reply(help);
      if (sub === 'list' || sub === 'daftar' || sub === 'semua') {
        const page = getPeribahasaPage(args[1] || 1);
        const rows = page.items
          .map(
            (entry, i) =>
              `${(page.page - 1) * PERIBAHASA_PAGE_SIZE + i + 1}. "${entry.text}" — ${entry.meaning}`,
          )
          .join('\n');
        return reply(
          `📖 *Kamus Peribahasa & Ungkapan* (${page.page}/${page.totalPages} · ${page.total} entri)\n\n` +
            `${rows}\n\n` +
            `Halaman berikut: .peribahasa list ${Math.min(page.totalPages, page.page + 1)} · ` +
            'Cari: .peribahasa <kata kunci>',
        );
      }
      if (sub === 'acak' || sub === 'random') {
        const rawKind = args[1] || '';
        let kind = defaultKind;
        if (rawKind) {
          const resolved = resolvePeribahasaKind(rawKind);
          if (!resolved) {
            return reply(
              `Jenis "${rawKind}" tidak dikenal. Pilihan: peribahasa, ungkapan`,
            );
          }
          kind = resolved;
        }
        const entry = randomPeribahasa(Math.random, kind);
        return reply(
          `${formatPeribahasa(entry)}\n\n_Acak · .peribahasa list · .peribahasa <kata kunci>_`,
        );
      }
      if (!sub) {
        if (defaultKind === 'ungkapan') {
          const entry = randomPeribahasa(Math.random, 'ungkapan');
          return reply(
            `${formatPeribahasa(entry)}\n\n_Ungkapan acak · .ungkapan <kata kunci> · .peribahasa list_`,
          );
        }
        const entry = peribahasaOfDay(Date.now());
        const label = PERIBAHASA_KIND_LABELS[entry.kind] || 'Peribahasa';
        return reply(
          `📖 *${label} Hari Ini* (${entry.dateKey})\n"${entry.text}"\n\nArtinya: ${entry.meaning}\n\n` +
            'Ketik .peribahasa acak · .peribahasa list · .peribahasa <kata kunci>',
        );
      }
      if (sub === 'harian' || sub === 'hariini') {
        const entry = peribahasaOfDay(Date.now(), defaultKind);
        return reply(
          `📖 *${PERIBAHASA_KIND_LABELS[entry.kind]} Hari Ini* (${entry.dateKey})\n"${entry.text}"\n\nArtinya: ${entry.meaning}`,
        );
      }
      const query = text.trim();
      if (query.length > 100) {
        return reply('Kata kunci maksimal 100 karakter.');
      }
      const results = searchPeribahasa(query, { kind: defaultKind, limit: 5 });
      if (!results.length) {
        return reply(
          `Tidak ada peribahasa/ungkapan yang cocok dengan "${query}".\n` +
            'Coba kata lain atau ketik .peribahasa list',
        );
      }
      const rows = results
        .map(
          (entry, i) =>
            `${i + 1}. ${PERIBAHASA_KIND_LABELS[entry.kind]}: "${entry.text}"\n   Arti: ${entry.meaning}`,
        )
        .join('\n');
      return reply(
        `🔍 *Hasil: "${query}"* (${results.length} hasil)\n\n${rows}\n\n` +
          '_Cari kata lain: .peribahasa <kata kunci>_',
      );
    }

    // ================= PANTUN & PUISI =================
    case 'pantun':
    case 'puisi':
    case 'sajak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator pantun & puisi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isPuisiCmd = command === 'puisi' || command === 'sajak';
      const help =
        'Format:\n' +
        '◉ .pantun [tema] [1-5] — pantun 4 baris\n' +
        '◉ .pantun acak — tema acak\n' +
        '◉ .puisi [tema] — puisi bebas\n' +
        '◉ .pantun list — daftar tema\n' +
        'Alias: .puisi, .sajak\n' +
        'Contoh: .pantun cinta · .pantun sekolah 3 · .puisi alam';
      const listReply = () => {
        const rows = listPantunThemes().map((t) => `◉ ${t.key} — ${t.label}`);
        return reply(
          `📚 *Tema Pantun & Puisi*\n${rows.join('\n')}\n\n` +
            'Ketik .pantun <tema> · .puisi <tema> · .pantun list',
        );
      };
      const themeError = (input) =>
        `Tema "${input}" tidak dikenal.\n` +
        `Pilihan: ${Object.keys(PANTUN_THEMES).join(', ')}`;

      if (isPuisiCmd) {
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'list' || sub === 'tema') return listReply();
        if (sub === 'bantuan' || sub === 'help') return reply(help);
        let theme = null;
        if (sub && sub !== 'acak' && sub !== 'random') {
          theme = resolvePantunTheme(sub);
          if (!theme) return reply(themeError(args[0]));
        }
        const poem = generatePuisi(theme);
        if (!poem) return reply('Puisi tidak tersedia.');
        return reply(
          `${formatPuisi(poem)}\n\n_Puisi lokal acak · .puisi <tema> · .pantun list_`,
        );
      }

      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list' || sub === 'tema' || sub === 'kategori') return listReply();
      if (sub === 'bantuan' || sub === 'help') return reply(help);
      if (sub === 'puisi' || sub === 'sajak') {
        const rawTheme = args[1] || '';
        let theme = null;
        if (rawTheme && rawTheme.toLowerCase() !== 'acak') {
          theme = resolvePantunTheme(rawTheme);
          if (!theme) return reply(themeError(rawTheme));
        }
        const poem = generatePuisi(theme);
        if (!poem) return reply('Puisi tidak tersedia.');
        return reply(
          `${formatPuisi(poem)}\n\n_Puisi lokal acak · .puisi <tema> · .pantun list_`,
        );
      }
      if (!sub) {
        const poem = generatePantun(null);
        return reply(
          `${formatPantun(poem)}\n\n_Buat lagi: .pantun · Pilih tema: .pantun list_`,
        );
      }
      if (sub === 'acak' || sub === 'random') {
        const rawCount = args[1] || '1';
        const count = /^\d+$/.test(rawCount) ? Number(rawCount) : 1;
        const batch = generatePantunBatch(null, count);
        if (!batch) return reply('Pantun tidak tersedia.');
        const body = batch
          .map((poem, i) => `${formatPantun(poem)}${i < batch.length - 1 ? '\n\n' : ''}`)
          .join('');
        return reply(`${body}\n\n_Tema acak · .pantun list`);
      }
      const theme = resolvePantunTheme(sub);
      if (!theme) return reply(themeError(args[0]));
      let count = 1;
      if (args[1] !== undefined) {
        if (!/^\d+$/.test(args[1])) {
          return reply(`Jumlah "${args[1]}" tidak valid. Isi angka 1-${PANTUN_MAX_BATCH}.`);
        }
        count = Math.min(PANTUN_MAX_BATCH, Math.max(1, Number(args[1])));
      }
      const batch = generatePantunBatch(theme, count);
      if (!batch) return reply('Pantun tidak tersedia.');
      const body = batch
        .map((poem, i) => `${formatPantun(poem)}${i < batch.length - 1 ? '\n\n' : ''}`)
        .join('');
      return reply(
        `${body}\n\n_Buat lagi: .pantun ${theme} · Tema lain: .pantun list_`,
      );
    }

    // ================= TRIVIA & FAKTA HARIAN =================
    case 'trivia':
    case 'fakta':
    case 'tahukah':
    case 'tahukahkamu':
    case 'kuis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Trivia, fakta harian & kuis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const isKuis = command === 'kuis';
      // Topik kuis bank baru (bendera/ibukota/sains/harga) di-route ke
      // kuis.js — kategori trivia lama tetap lewat jalannya sendiri.
      const KUIS_TOPIK_BARU = ['bendera', 'ibukota', 'sains', 'harga'];
      if (
        command === 'kuis' &&
        (sub === 'status' || sub === 'batal' || KUIS_TOPIK_BARU.includes(sub))
      ) {
        return kuisBaruRoute(m, reply, sub);
      }
      const help =
        'Format:\n' +
        '◉ .trivia — fakta harian (WIB)\n' +
        '◉ .trivia <kategori> — fakta harian per kategori\n' +
        '◉ .trivia acak [kategori] — fakta acak\n' +
        '◉ .trivia kuis [kategori] — mulai kuis pilihan ganda\n' +
        '◉ .trivia jawab <A-D|teks> — jawab kuis aktif\n' +
        '◉ .trivia batal — batalkan kuis\n' +
        '◉ .trivia list — daftar kategori\n' +
        'Alias: .fakta, .tahukah, .kuis';
      const listReply = () => {
        const rows = listTriviaCategories().map((c) => `◉ ${c.key} — ${c.label}`);
        return reply(
          `📚 *Kategori Trivia*\n${rows.join('\n')}\n\n` +
            'Ketik .trivia <kategori> · .trivia kuis [kategori] · .trivia acak [kategori]',
        );
      };
      const handleAnswer = (rawAnswer) => {
        const session = getQuizSession(m.chat);
        if (!session) {
          return reply('Tidak ada kuis aktif di chat ini. Mulai dengan .trivia kuis');
        }
        if (!rawAnswer.trim()) {
          return reply(
            'Jawab dengan .trivia jawab <A-D> atau teks opsinya.\nContoh: .trivia jawab A',
          );
        }
        const res = checkQuizAnswer(session.quiz, rawAnswer);
        if (!res) {
          return reply(
            'Jawaban tidak dikenali. Pilih A, B, C, atau D, atau tulis teks opsinya.',
          );
        }
        clearQuizSession(m.chat);
        const lines = [
          res.correct ? '✅ *Benar!*' : '❌ *Salah.*',
          `Jawaban: ${res.answerLetter}. ${res.answerText}`,
        ];
        if (!res.correct) lines.push(`Jawabanmu: ${res.letter}. ${res.text}`);
        if (res.explain) lines.push('', res.explain);
        lines.push('', 'Main lagi: .trivia kuis · Fakta harian: .trivia');
        return reply(lines.join('\n'));
      };
      const startQuiz = (rawCat) => {
        let category = null;
        const catInput = String(rawCat || '').trim();
        if (catInput) {
          category = resolveTriviaCategory(catInput);
          if (!category) {
            return reply(
              `Kategori "${catInput}" tidak dikenal.\n` +
                `Pilihan: ${Object.keys(TRIVIA_CATEGORIES).join(', ')}`,
            );
          }
        }
        const aktif = getQuizSession(m.chat);
        if (aktif) {
          return reply(
            '🎯 *Masih ada kuis yang belum dijawab*\n' +
              `${aktif.quiz.question}\n\n` +
              `${formatQuizOptions(aktif.quiz).join('\n')}\n\n` +
              'Jawab: .trivia jawab <A-D> · Batalkan: .trivia batal',
          );
        }
        const session = startQuizSession(m.chat, { category });
        const label = TRIVIA_CATEGORIES[session.quiz.category];
        return reply(
          `🎯 *Kuis Trivia — ${label}*\n${session.quiz.question}\n\n` +
            `${formatQuizOptions(session.quiz).join('\n')}\n\n` +
            'Jawab: .trivia jawab <A-D|teks> · Batalkan: .trivia batal\n' +
            'Waktu: 10 menit',
        );
      };

      if (isKuis) {
        if (sub === 'jawab' || sub === 'answer') {
          return handleAnswer(args.slice(1).join(' '));
        }
        if (sub === 'batal' || sub === 'stop') {
          return reply(
            clearQuizSession(m.chat)
              ? 'Kuis dibatalkan.'
              : 'Tidak ada kuis aktif di chat ini.',
          );
        }
        if (sub === 'list' || sub === 'kategori') return listReply();
        return startQuiz(args.join(' '));
      }

      if (!sub) {
        const fact = factOfDay(null, Date.now());
        return reply(
          `🌍 *Fakta Hari Ini — ${TRIVIA_CATEGORIES[fact.category]}*\n${fact.text}\n\n` +
            `Fakta harian · ${fact.dateKey}\n` +
            'Ketik .trivia acak · .trivia kuis · .trivia list',
        );
      }
      if (sub === 'list' || sub === 'kategori') return listReply();
      if (sub === 'acak' || sub === 'random') {
        const rawCat = args[1] || '';
        let category = null;
        if (rawCat) {
          category = resolveTriviaCategory(rawCat);
          if (!category) {
            return reply(
              `Kategori "${rawCat}" tidak dikenal.\n` +
                `Pilihan: ${Object.keys(TRIVIA_CATEGORIES).join(', ')}`,
            );
          }
        }
        const fact = randomFact(category);
        return reply(
          `🌍 *Fakta Acak — ${TRIVIA_CATEGORIES[fact.category]}*\n${fact.text}\n\n` +
            'Ketik .trivia · .trivia kuis · .trivia list',
        );
      }
      if (sub === 'kuis' || sub === 'quiz') return startQuiz(args[1] || '');
      if (sub === 'jawab' || sub === 'answer') {
        return handleAnswer(args.slice(1).join(' '));
      }
      if (sub === 'batal' || sub === 'stop') {
        return reply(
          clearQuizSession(m.chat)
            ? 'Kuis dibatalkan.'
            : 'Tidak ada kuis aktif di chat ini.',
        );
      }
      const category = resolveTriviaCategory(text);
      if (!category) {
        return reply(
          `Kategori "${text}" tidak dikenal.\n` +
            `Pilihan: ${Object.keys(TRIVIA_CATEGORIES).join(', ')}\n\n${help}`,
        );
      }
      const fact = factOfDay(category, Date.now());
      return reply(
        `🌍 *Fakta Hari Ini — ${TRIVIA_CATEGORIES[fact.category]}*\n${fact.text}\n\n` +
          `Fakta harian · ${fact.dateKey}\n` +
          'Ketik .trivia acak · .trivia kuis · .trivia list',
      );
    }

    // ================= AKSARA JAWA / SUNDA =================
    case 'aksara':
    case 'jawa':
    case 'sunda': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Transliterasi aksara Jawa & Sunda khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const help =
        'Format:\n' +
        '◉ .aksara jawa <teks> — Latin → aksara Jawa\n' +
        '◉ .aksara sunda <teks> — Latin → aksara Sunda\n' +
        '◉ .aksara bali <teks> — Latin → aksara Bali (dasar)\n' +
        '◉ .aksara lontara <teks> — Latin → Lontara (dasar)\n' +
        '◉ .aksara <teks> — default aksara Jawa\n' +
        '◉ .aksara peta [jawa|sunda] — peta karakter\n' +
        '◉ Kirim tulisan aksara Jawa/Sunda → otomatis dibaca jadi Latin\n' +
        'Alias: .jawa <teks>, .sunda <teks>\n' +
        'Contoh: .aksara jawa aku · .aksara sunda sunda';
      let script = command === 'sunda' ? 'sunda' : 'jawa';
      let raw = text.trim();
      if (command === 'aksara') {
        const first = (args[0] || '').toLowerCase();
        if (first === 'bali' || first === 'lontara') {
          const isi = args.slice(1).join(' ').trim() || (quoted?.text ? String(quoted.text).trim() : '');
          if (!isi) {
            return reply(`Format: .aksara ${first} <teks> — transliterasi dasar, bukan ortografi lengkap.`);
          }
          const hasil = first === 'bali' ? latinKeBali(isi) : latinKeLontara(isi);
          return reply(formatAksaraLain(hasil, first));
        }
        if (first === 'peta' || first === 'list' || first === 'tabel') {
          const targetInput = args[1] || 'jawa';
          const target = resolveScript(targetInput);
          if (!target) {
            return reply(`Aksara "${targetInput}" tidak dikenal. Pilihan: jawa, sunda`);
          }
          const table = getAksaraTable(target);
          const cons = table.consonants.map((c) => `${c.latin} ${c.char}`).join(' · ');
          const vowels = table.vowels.map((v) => `${v.latin} ${v.char}`).join(' · ');
          const finals = table.finals.map((f) => `${f.latin} ${f.char}`).join(' · ');
          return reply(
            `🗺️ *Peta ${table.label}*\n` +
              `◉ Konsonan: ${cons}\n` +
              `◉ Vokal: ${vowels}\n` +
              `◉ Final: ${finals}\n\n` +
              'Contoh: .aksara jawa aku · .aksara sunda sunda',
          );
        }
        if (first === 'bantuan' || first === 'help') return reply(help);
        const resolved = resolveScript(first);
        if (resolved) {
          script = resolved;
          raw = args.slice(1).join(' ').trim();
        }
      }
      if (!raw && quoted?.text) raw = String(quoted.text).trim();
      if (!raw) return reply(help);
      if (raw.length > 300) {
        return reply('Maksimal 300 karakter per transliterasi.');
      }
      const detected = detectScript(raw);
      const arah = detected
        ? `${SCRIPT_LABELS[detected]} → Latin`
        : `Latin → ${SCRIPT_LABELS[script]}`;
      const hasil = detected ? fromAksara(raw) : toAksara(raw, script);
      if (!hasil.trim()) return reply('Teks tidak bisa ditransliterasi.');
      return reply(`🔤 *${arah}*\n\n${raw} → ${hasil}`);
    }

    // ================= PRIMBON & KECOCOKAN WETON =================
    case 'primbon':
    case 'kecocokan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Primbon weton & kecocokan pasangan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const today = todayInJakarta(Date.now());
      const toWeton = (raw) => {
        const date = parseDateInput(raw);
        if (date) return { ...wetonFromDate(date), date };
        const parsed = parseWetonInput(raw);
        return parsed ? { ...parsed, date: null } : null;
      };

      let mode = 'weton';
      let rest = args.slice();
      if (command === 'kecocokan') {
        mode = 'cocok';
      } else {
        const first = (rest[0] || '').toLowerCase();
        if (first === 'cocok' || first === 'kecocokan' || first === 'jodoh') {
          mode = 'cocok';
          rest = rest.slice(1);
        }
      }

      if (mode === 'cocok') {
        const raw = rest.join(' ').trim();
        /** @type {string[] | null} */
        let pair = null;
        if (raw.includes('|')) {
          const parts = raw.split('|').map((s) => s.trim()).filter(Boolean);
          if (parts.length === 2) pair = parts;
        } else {
          const tokens = raw.split(/\s+/).filter(Boolean);
          if (tokens.length === 2 && tokens.every((t) => parseDateInput(t))) {
            pair = tokens;
          } else if (tokens.length === 4) {
            pair = [tokens.slice(0, 2).join(' '), tokens.slice(2).join(' ')];
          }
        }
        const w1 = pair ? toWeton(pair[0]) : null;
        const w2 = pair ? toWeton(pair[1]) : null;
        if (!w1 || !w2) {
          return reply(
            'Format kecocokan weton:\n' +
              '◉ .kecocokan <tanggal1> <tanggal2> — contoh .kecocokan 17-08-1945 01-01-2027\n' +
              '◉ .kecocokan <weton1> | <weton2> — contoh .kecocokan jumat legi | selasa kliwon',
          );
        }
        const hasil = cekKecocokan(w1, w2);
        return reply(
          '💞 *Kecocokan Weton*\n' +
            `◉ Weton 1 : ${w1.weton} (neptu ${w1.neptu})\n` +
            `◉ Weton 2 : ${w2.weton} (neptu ${w2.neptu})\n` +
            `◉ Jumlah  : ${hasil.totalNeptu} → sisa ${hasil.sisa} (bagi 7)\n` +
            `◉ Hasil   : *${hasil.nama}*\n` +
            `${hasil.arti}\n` +
            `Saran: ${hasil.saran}\n\n` +
            'Primbon adalah warisan budaya, bukan penentu takdir.',
        );
      }

      const q = rest.join(' ').trim();
      /** @type {ReturnType<typeof wetonFromDate> | null} */
      let weton = null;
      /** @type {{ year: number, month: number, day: number } | null} */
      let dateParts = null;
      if (!q) {
        dateParts = today;
        weton = wetonFromDate(today);
      } else {
        const d = parseDateInput(q);
        if (d) {
          dateParts = d;
          weton = wetonFromDate(d);
        } else {
          weton = parseWetonInput(q);
        }
      }
      if (!weton) {
        return reply(
          'Format: .primbon <tanggal|weton>\n' +
            'Contoh: .primbon 17-08-1945 · .primbon jumat legi\n' +
            'Kecocokan: .primbon cocok 17-08-1945 | 01-01-2027',
        );
      }
      const lines = ['🔮 *Primbon Weton*'];
      if (dateParts) lines.push(`📅 ${dateInfo(dateParts).gregorian.text}`);
      lines.push(
        `◉ Weton  : ${weton.weton}`,
        `◉ Neptu  : ${weton.neptu} (hari ${weton.weekdayNeptu} + pasaran ${weton.pasaranNeptu})`,
        `◉ Hari   : ${weton.weekday} · Pasaran: ${weton.pasaran}`,
        '',
        'Kecocokan: .kecocokan <tgl1> <tgl2> · .primbon cocok <weton1> | <weton2>',
      );
      return reply(lines.join('\n'));
    }

    // ================= KALENDER =================
    case 'kalender':
    case 'tanggal':
    case 'weton':
    case 'hijriah':
    case 'libur':
    case 'umur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender Hijriah/Jawa, weton, libur nasional, dan hitung umur khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const today = todayInJakarta(Date.now());
      let mode = 'tanggal';
      let rest = args.slice();
      if (command === 'libur' || command === 'liburnasional') {
        mode = 'libur';
      } else if (command === 'umur') {
        mode = 'umur';
      } else if (command === 'weton') {
        mode = 'weton';
      } else {
        const first = (rest[0] || '').toLowerCase();
        if (first === 'libur' || first === 'libur-nasional') {
          mode = 'libur';
          rest = rest.slice(1);
        } else if (first === 'umur' || first === 'usia') {
          mode = 'umur';
          rest = rest.slice(1);
        } else if (first === 'weton') {
          mode = 'weton';
          rest = rest.slice(1);
        }
      }

      if (mode === 'libur') {
        const year = rest.length ? Number(rest[0]) : today.year;
        if (!Number.isInteger(year) || year < 1900 || year > 2100) {
          return reply('Format: .kalender libur [tahun]\nContoh: .kalender libur 2027');
        }
        const list = holidaysForYear(year);
        if (!list.length) {
          return reply(
            `Data libur nasional ${year} belum tersedia (data tersimpan: ${availableHolidayYears().join(', ')}).\n` +
              'Perbarui data tanam saat SKB tahunan terbit.',
          );
        }
        const rows = list.map((h) => {
          const parts = { year, month: h.month, day: h.day };
          const wd = new Intl.DateTimeFormat('id-ID', {
            weekday: 'short',
            timeZone: 'UTC',
          }).format(new Date(Date.UTC(year, h.month - 1, h.day, 12)));
          return `◉ ${h.day} ${new Intl.DateTimeFormat('id-ID', {
            month: 'short',
            timeZone: 'UTC',
          }).format(new Date(Date.UTC(year, h.month - 1, h.day, 12)))} (${wd}) — ${h.name}`;
        });
        return reply(
          `📆 *Libur Nasional ${year}*\n${rows.join('\n')}\n\n` +
            'Data tanam lokal — konfirmasi SKB resmi untuk cuti bersama.',
        );
      }

      if (mode === 'umur') {
        const q = rest.join(' ').trim();
        if (!q) {
          return reply(
            'Format: .kalender umur <tanggal lahir>\nContoh: .kalender umur 17-08-1945',
          );
        }
        const birth = parseDateInput(q);
        if (!birth) {
          return reply(
            'Tanggal tidak valid. Format: DD-MM-YYYY atau YYYY-MM-DD (contoh: .kalender umur 17-08-1945).',
          );
        }
        const res = hitungUmur(birth, today);
        if (!res) return reply('Tanggal lahir tidak boleh di masa depan.');
        const bInfo = dateInfo(birth);
        const nextText = res.daysUntil === 0 ? 'hari ini 🎂' : `${res.daysUntil} hari lagi`;
        return reply(
          '🎂 *Hitung Umur*\n' +
            `◉ Lahir   : ${bInfo.gregorian.text}\n` +
            `◉ Weton   : ${bInfo.weton.weton} (neptu ${bInfo.weton.neptu})\n` +
            `◉ Usia    : ${res.years} tahun ${res.months} bulan ${res.days} hari\n` +
            `◉ Total   : ${res.totalDays.toLocaleString('id-ID')} hari\n` +
            `◉ Ultah berikutnya: ${res.nextInfo.gregorian.text} (${nextText})`,
        );
      }

      const q = rest.join(' ').trim();
      const parts = q ? parseDateInput(q) : today;
      if (!parts) {
        return reply(
          'Tanggal tidak valid. Format: DD-MM-YYYY atau YYYY-MM-DD (contoh: .kalender 17-08-1945).',
        );
      }
      const info = dateInfo(parts);
      const lines = [
        `📅 *${info.gregorian.text}*`,
        `◉ Masehi : ${info.date.day}-${String(info.date.month).padStart(2, '0')}-${info.date.year}`,
        `◉ Hijriah: ${info.hijri.day} ${info.hijri.monthName} ${info.hijri.year} H`,
        `◉ Jawa   : ${info.javanese.day} ${info.javanese.monthName} ${info.javanese.year} AJ`,
        `◉ Weton  : ${info.weton.weton} (neptu ${info.weton.neptu})`,
      ];
      if (info.holiday) lines.push(`🎉 Libur : ${info.holiday.name}`);
      if (!q) {
        lines.push('', 'Ketik .kalender <tanggal> · .kalender libur [tahun] · .kalender umur <tanggal>');
      }
      return reply(lines.join('\n'));
    }

    // ================= CUACA =================
    case 'cuaca':
    case 'weather': {
      if (!text) return reply('Contoh: .cuaca Jakarta');
      try {
        const geo = await getJson(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(text)}&count=1&language=id&format=json`,
        );
        const place = geo?.results?.[0];
        if (!place) return reply(`Lokasi "${text}" tidak ditemukan.`);

        const data = await getJson(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`,
        );
        const cur = data?.current;
        if (!cur) return reply('Data cuaca tidak tersedia.');

        const lokasi = [place.name, place.admin1, place.country]
          .filter(Boolean)
          .join(', ');
        await alert.card({
          title: '🌤️ Cuaca',
          thumbUrl: thumbnail,
          body: `${box(lokasi, [
            `◉ Cuaca     : ${weatherLabel(cur.weather_code)}`,
            `◉ Suhu      : ${cur.temperature_2m}°C`,
            `◉ Terasa    : ${cur.apparent_temperature}°C`,
            `◉ Kelembapan: ${cur.relative_humidity_2m}%`,
            `◉ Angin     : ${cur.wind_speed_10m} km/j`,
          ])}`,
        });
      } catch (err) {
        reply(`❌ Gagal ambil data cuaca: ${err.message}`);
      }
      return true;
    }

    // ================= WIKIPEDIA =================
    case 'wiki':
    case 'wikipedia': {
      if (!text) return reply('Contoh: .wiki Ibu Kota Indonesia');
      try {
        const search = await getJson(
          `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(text)}&srlimit=1&format=json&origin=*`,
        );
        const title = search?.query?.search?.[0]?.title;
        if (!title) return reply(`Artikel "${text}" tidak ditemukan di Wikipedia.`);
        const summary = await getJson(
          `https://id.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
        );
        const extract =
          summary.extract || search.query.search[0].snippet.replace(/<[^>]+>/g, '');
        const link = summary.content_urls?.desktop?.page;
        await alert.card({
          title: `📚 ${summary.title || title}`,
          thumbUrl: summary.thumbnail?.source || thumbnail,
          body: `${extract.slice(0, 900)}${link ? `\n\n🔗 ${link}` : ''}`,
        });
      } catch (err) {
        reply(`❌ Gagal mengambil Wikipedia: ${err.message}`);
      }
      return true;
    }

    // ================= TRANSLATE =================
    case 'tr':
    case 'translate': {
      const target = (args[0] || '').toLowerCase();
      const isi = args.slice(1).join(' ');
      if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/.test(target) || !isi) {
        return reply(
          'Format: .tr <kode bahasa> <teks>\n' +
            'Kode bahasa 2-3 huruf — contoh: .tr en selamat pagi dunia · .tr id good morning',
        );
      }
      try {
        const res = await translateText(isi, target);
        await alert.card({
          title: '🌐 Translate',
          thumbUrl: thumbnail,
          body: box('Terjemahan', [
            `◉ Dari   : ${res.source}`,
            `◉ Ke     : ${target}`,
            `◉ Hasil  : ${res.translated}`,
          ]),
        });
      } catch (err) {
        reply(`❌ Gagal menerjemahkan: ${err.message}`);
      }
      return true;
    }

    // ================= DNS / IP =================
    case 'ip':
    case 'dns': {
      if (!text) return reply('Contoh: .ip google.com');
      const domain = text
        .trim()
        .replace(/^https?:\/\//i, '')
        .split('/')[0]
        .toLowerCase();
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
        return reply('Domain tidak valid. Contoh: .ip google.com');
      }
      try {
        const [v4, v6] = await Promise.allSettled([
          dns.resolve4(domain),
          dns.resolve6(domain),
        ]);
        const ipv4 = v4.status === 'fulfilled' ? v4.value : [];
        const ipv6 = v6.status === 'fulfilled' ? v6.value : [];
        if (!ipv4.length && !ipv6.length) {
          return reply(`Domain ${domain} tidak memiliki record A/AAAA.`);
        }
        await alert.card({
          title: '🌐 DNS Lookup',
          thumbUrl: thumbnail,
          body: box(domain, [
            ...ipv4.map((ip) => `◉ A    : ${ip}`),
            ...ipv6.map((ip) => `◉ AAAA : ${ip}`),
          ]),
        });
      } catch (err) {
        reply(`❌ Lookup gagal: ${err.message}`);
      }
      return true;
    }

    // ================= NPM INFO =================
    case 'npm':
    case 'npminfo': {
      const pkg = text.trim();
      if (!pkg) return reply('Contoh: .npm axios');
      if (!/^(@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/i.test(pkg)) {
        return reply('Nama package tidak valid. Contoh: .npm axios');
      }
      try {
        const info = await getJson(
          `https://registry.npmjs.org/${encodeURIComponent(pkg)}/latest`,
        );
        const lines = [
          `◉ Nama    : ${info.name || pkg}`,
          `◉ Versi   : ${info.version || '-'}`,
          `◉ Lisensi : ${info.license || '-'}`,
          `◉ Deskripsi: ${(info.description || '-').slice(0, 240)}`,
        ];
        if (info.homepage) lines.push(`◉ Homepage: ${info.homepage}`);
        await alert.card({
          title: '📦 NPM Package',
          thumbUrl: thumbnail,
          body: box('Info Package', lines),
        });
      } catch (err) {
        reply(`❌ Package "${pkg}" tidak ditemukan atau gagal diambil.`);
      }
      return true;
    }

    // ================= PENGINGAT =================
    case 'remind':
    case 'reminder': {
      const first = (args[0] || '').toLowerCase();

      if (first === 'list') {
        const list = listReminders(m.chat);
        if (!list.length) return reply('Tidak ada pengingat aktif di chat ini.');
        const lines = list.map(
          (r) => `◉ #${r.id} · ${sisaWaktu(r.dueAt)} lagi · ${r.text}`,
        );
        await alert.card({
          title: '⏰ Daftar Pengingat',
          thumbUrl: thumbnail,
          body: box('Pengingat Aktif', lines),
        });
        return true;
      }

      if (first === 'cancel') {
        const id = args[1];
        if (!id) return reply('Contoh: .remind cancel 1');
        return reply(
          cancelReminder(m.chat, id)
            ? `✅ Pengingat #${id} dibatalkan.`
            : `Pengingat #${id} tidak ditemukan.`,
        );
      }

      const durationMs = parseDuration(args[0]);
      const pesan = args.slice(1).join(' ').trim();
      if (!durationMs || durationMs <= 0) {
        return reply(
          'Format: .remind <durasi> <pesan>\nContoh: .remind 10m minum obat\nDaftar: .remind list · Batalkan: .remind cancel <id>',
        );
      }
      if (durationMs > 30 * 86_400_000) {
        return reply('Durasi maksimal pengingat 30 hari.');
      }
      if (!pesan) return reply('Pesannya mana? Contoh: .remind 10m minum obat');

      const rec = addReminder({
        chatId: m.chat,
        text: pesan,
        durationMs,
        onFire: async () => {
          await alert.card({
            title: '⏰ Pengingat',
            thumbUrl: thumbnail,
            chat: m.chat,
            quoted: null,
            body: box('Waktunya!', [
              `◉ Pesan : ${pesan}`,
              `◉ User  : ${ctx.pushname || 'kamu'}`,
            ]),
          });
        },
      });

      await alert.card({
        title: '⏰ Pengingat Dipasang',
        thumbUrl: thumbnail,
        body: box('Detail', [
          `◉ ID     : #${rec.id}`,
          `◉ Waktu  : ${new Date(rec.dueAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
          `◉ Pesan  : ${pesan}`,
        ]),
      });
      return true;
    }

    // ================= STICKER IMAGE =================
    case 'sticker':
    case 'stiker':
    case 's': {
      if (!/image\//.test(mime)) {
        return reply('Kirim/reply gambar dengan caption .sticker (video butuh ffmpeg).');
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const sticker = await sharp(media, { animated: /gif/i.test(mime) })
          .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        await sock.sendMessage(m.chat, { sticker }, { quoted: m });
      } catch (err) {
        reply(`❌ Gagal membuat sticker: ${err.message}`);
      }
      return true;
    }

    // ================= DOKUMEN: MD→HTML, SURAT, INVOICE, KPR =================
    case 'mdhtml': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Markdown → HTML khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .mdhtml <teks markdown>\n' +
            'Contoh:\n.md # Judul\nHalo *tebal* dan `kode`',
        );
      }
      try {
        const html = markdownToHtml(isi);
        await sock.sendMessage(
          m.chat,
          {
            document: Buffer.from(html, 'utf8'),
            fileName: 'shiro.html',
            mimetype: 'text/html',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
        return reply('🌐 HTML jadi — buka di browser.');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'suratl': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat lamaran kerja khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .suratl <nama>|<posisi>|<perusahaan>|[pengalaman]|[telepon]|[tanggal YYYY-MM-DD]\n' +
            'Tambah " singkat" di akhir untuk versi ringkas.\n' +
            'Contoh: .suratl Budi|Penjahit|Konveksi Maju|5 tahun|0812xxx',
        );
      }
      const gaya = /\ssingkat$/i.test(isi) ? 'singkat' : 'formal';
      const [nama, posisi, perusahaan, pengalaman, telepon, tanggal] = isi
        .replace(/\ssingkat$/i, '')
        .split('|')
        .map((s) => s.trim());
      try {
        const s = suratLamaran({
          nama,
          posisi,
          perusahaan,
          pengalaman: pengalaman || null,
          telepon: telepon || null,
          tanggal: tanggal || null,
          gaya,
        });
        return reply(s.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'suratu': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat undangan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .suratu <acara>|<tanggal YYYY-MM-DD>|<waktu>|<tempat>|<penyelenggara>|[tujuan]\n' +
            'Contoh: .suratu Walimatul khitan|2027-01-10|08.00|Kediaman keluarga|Bpk. Hasan',
        );
      }
      const [acara, tanggal, waktu, tempat, penyelenggara, tujuan] = isi
        .split('|')
        .map((s) => s.trim());
      try {
        const s = suratUndangan({
          acara,
          tanggal,
          waktu,
          tempat,
          penyelenggara,
          tujuan: tujuan || null,
        });
        return reply(s.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'penawaran': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat penawaran harga khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .penawaran <toko>|<tujuan>|<nama>;qty;harga|...|[diskon%]|[ppn]\n' +
            'Contoh: .penawaran Jahitan Ibu|Bu Sari|Seragam;10;85000|Kemeja;5;120000|10|ppn',
        );
      }
      const [toko, tujuan, ...sisa] = isi.split('|').map((s) => s.trim());
      const items = sisa
        .filter((s) => s.includes(';'))
        .map((s) => {
          const [nama, qty, harga] = s.split(';').map((p) => p.trim());
          return { nama, qty: parseAngka(qty), harga: parseAngka(harga) };
        });
      if (!toko || !tujuan || !items.length) {
        return reply('Toko, tujuan, dan minimal satu item wajib. Item pakai titik-koma: <nama>;qty;harga');
      }
      const diskonRaw = sisa.find((s) => /^\d+([.,]\d+)?%?$/.test(s));
      const pakaiPpn = sisa.some((s) => /^ppn$/i.test(s));
      try {
        const hasil = penawaranHarga({
          toko,
          tujuan,
          items,
          diskon: diskonRaw ? parseAngka(diskonRaw) : undefined,
          ppn: pakaiPpn,
        });
        return reply(hasil.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'invoice': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Invoice & kwitansi PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .invoice <toko>|<kepada>|<nama>;qty;harga|...|[diskon%]\n' +
            'Kwitansi LUNAS: .invoice kwitansi <toko>|<kepada>|...\n' +
            'Contoh: .invoice Jahitan Ibu|Bu Sari|Seragam;10;85000',
        );
      }
      let tipe = /** @type {'invoice' | 'kwitansi'} */ ('invoice');
      let isiData = isi;
      if (/^kwitansi\s+/i.test(isi)) {
        tipe = 'kwitansi';
        isiData = isi.replace(/^kwitansi\s+/i, '');
      }
      const [toko, kepada, ...sisa] = isiData.split('|').map((s) => s.trim());
      const items = sisa
        .filter((s) => s.includes(';'))
        .map((s) => {
          const [nama, qty, harga] = s.split(';').map((p) => p.trim());
          return { nama, qty: parseAngka(qty), harga: parseAngka(harga) };
        });
      if (!toko || !kepada || !items.length) {
        return reply('Toko, kepada, dan minimal satu item wajib. Item pakai titik-koma: <nama>;qty;harga');
      }
      const diskonRaw = sisa.find((s) => /^\d+([.,]\d+)?%?$/.test(s));
      try {
        const pdf = await buatInvoicePdf(
          { toko, kepada, items, diskon: diskonRaw ? parseAngka(diskonRaw) : undefined },
          { tipe },
        );
        await sock.sendMessage(
          m.chat,
          {
            document: Buffer.from(pdf),
            fileName: `${tipe}-${Date.now()}.pdf`,
            mimetype: 'application/pdf',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
        return reply(tipe === 'kwitansi' ? '🧾 Kwitansi PDF jadi — tandanya LUNAS.' : '🧾 Invoice PDF jadi.');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kpr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi KPR khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .kpr <harga>|<dp%>|<bunga%>|<tenor th>[|<bunga floating%>|<tahun fix>]\n' +
            'Contoh: .kpr 500000000|20|6|15\n' +
            'Bunga dua periode: .kpr 500000000|20|5|15|8,5|3',
        );
      }
      const p = isi.split('|').map((s) => s.trim());
      try {
        const hasil = kpr(
          parseAngka(p[0]),
          parseAngka(p[1]),
          parseAngka(p[2]),
          parseAngka(p[3]),
          {
            bungaFloating: p[4] ? parseAngka(p[4]) : undefined,
            tahunFloating: p[5] ? parseAngka(p[5]) : undefined,
          },
        );
        return reply(formatKpr(hasil));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= GAMES: WORDLE, HANGMAN, KILAT, ULAR TANGGA =================
    case 'wordle': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Wordle Indonesia khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (!sub || sub === 'baru') {
          wordleBaru(m.chat);
          return reply(
            '🟩 *Wordle Indonesia*\nTebak kata 5 huruf dalam 6 kesempatan.\n' +
              'Tebak: .wordle <kata>\nPapan: .wordle status',
          );
        }
        if (sub === 'status') {
          return reply(wordleStatus(m.chat) || 'Tidak ada ronde aktif. Mulai: .wordle');
        }
        const hasil = wordleTebak(m.chat, sub);
        const papan = hasil.feedback
          .map((w) => (w === 'hijau' ? '🟩' : w === 'kuning' ? '🟨' : '⬜'))
          .join('');
        if (hasil.menang) {
          return reply(`🎉 *BENAR!*\n${papan}\nKata: *${hasil.kata}*\n\nRonde baru: .wordle`);
        }
        if (hasil.kalah) {
          return reply(`💀 Kesempatan habis.\n${papan}\nKata: *${hasil.kata}*\n\nBalas dendam: .wordle`);
        }
        return reply(`${papan}\nSisa ${hasil.sisa} kesempatan.`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hangman': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Hangman khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (!sub || sub === 'baru') {
          const s = hangmanBaru(m.chat);
          return reply(
            `🪢 *Hangman*\nKategori: ${s.kategori}\n\n${hangmanGambar(s.nyawa)}\n${s.tampil}\n\nTebak huruf: .hangman <huruf>`,
          );
        }
        const h = hangmanTebak(m.chat, sub);
        const judul = h.menang ? '🎉 *BENAR!*' : h.kalah ? '💀 *Tamat*' : '🤔';
        return reply(
          `${judul}\n\n${hangmanGambar(h.nyawa)}\n${h.tampil}` +
            (h.menang || h.kalah ? `\nKata: *${h.kata}*\n\nRonde baru: .hangman` : `\nNyawa: ${'❤️'.repeat(h.nyawa)}`),
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kilat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis matematika kilat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (!sub || ['1', '2', '3'].includes(sub)) {
          const s = matKilatBaru(m.chat, {
            level: sub ? /** @type {1 | 2 | 3} */ (Number(sub)) : 1,
          });
          return reply(
            `⚡ *Kuis Kilat level ${s.level}*\n${s.soal.teks} = ?\n\nJawab: .kilat <angka>\n3 nyawa — nyawa habis, selesai.`,
          );
        }
        if (sub === 'status') {
          const s = matKilatAktif(m.chat);
          if (!s) return reply('Tidak ada sesi aktif. Mulai: .kilat');
          return reply(`⚡ Skor: ${s.skor} · streak ${s.streak} · nyawa ${s.nyawa}\n${s.soal.teks} = ?`);
        }
        if (!/^-?\d+([.,]\d+)?$/.test(sub)) {
          return reply('Jawab dengan angka: .kilat <angka>\nStatus: .kilat status');
        }
        const r = matKilatJawab(m.chat, /** @type {number} */ (parseAngka(sub)));
        if (r.selesai) {
          return reply(`🏁 Kilat selesai!\nSkor akhir: *${r.skor}*\nJawaban terakhir: ${r.jawaban}\n\nMulai lagi: .kilat`);
        }
        const status = r.benar ? '✅ Benar!' : '❌ Salah!';
        const soalBaru = r.soal ? r.soal.teks : 'Soal berikutnya siap.';
        return reply(
          `${status}\nSkor: ${r.skor} · streak ${r.streak} · nyawa ${'❤️'.repeat(Math.max(0, r.nyawa ?? 0))}\n\n${soalBaru} = ?`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ular': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ular tangga khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (!sub || sub === 'baru' || /^\d{6,}$/.test(sub)) {
          const nomorRaw = sub === 'baru' ? args.slice(1) : args;
          const pemain = nomorRaw
            .map((a) => a.replace(/\D/g, ''))
            .filter((a) => a.length >= 6)
            .map((a) => `${a}@s.whatsapp.net`);
          if (pemain.length < 2) {
            return reply('Format: .ular <nomor1> <nomor2> [nomor3] [nomor4]\nContoh: .ular 628111 628222');
          }
          ularTanggaBaru(m.chat, pemain);
          return reply(`🎲 *Ular Tangga*\n${ularTanggaStatus(m.chat)}\n\nLempar: .ular lempar`);
        }
        if (sub === 'status') {
          return reply(ularTanggaStatus(m.chat) || 'Tidak ada permainan. Mulai: .ular <nomor1> <nomor2>');
        }
        const r = ularTanggaLempar(m.chat);
        const evt =
          r.event === 'tangga'
            ? '\n🪜 Naik tangga!'
            : r.event === 'ular'
              ? '\n🐍 Kena ular, turun!'
              : '';
        const status = r.menang
          ? `🎉 *P${r.nomor} MENANG!*`
          : `Giliran: P${r.giliran}`;
        return reply(
          `🎲 Dadu: ${r.dadu} → P${r.nomor} di petak ${r.posisiBaru}${evt}\n${status}\n\n${ularTanggaStatus(m.chat)}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= IBADAH: NIAT, TATA CARA, ASMAUL HUSNA, KISAH, DOA =================
    case 'ibadah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Niat & tata cara ibadah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const nama = args.slice(1).join(' ').trim();
      try {
        if (!sub || sub === 'bantuan') {
          return reply(
            'Format:\n' +
              '◉ .ibadah niat <subuh|zuhur|asar|maghrib|isya|wudhu|puasa|qadha>\n' +
              '◉ .ibadah tatacara <sholat|wudhu>\n' +
              'Contoh: .ibadah niat subuh',
          );
        }
        if (sub === 'niat') return reply(formatNiat(niatIbadah(nama)));
        if (sub === 'tatacara' || sub === 'tata') return reply(formatTataCara(tataCaraIbadah(nama)));
        return reply('Sub tidak dikenal. Pakai: niat atau tatacara.');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'asmaulhusna': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Asmaul Husna khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi) return reply(formatAsmaulHusna(asmaulHusna()));
        if (/^cari\s+/i.test(isi)) {
          const hasil = asmaulHusnaCari(isi.replace(/^cari\s+/i, ''));
          if (!hasil.length) return reply('Tidak ada nama yang cocok.');
          return reply(
            `💎 *Hasil pencarian (${hasil.length})*\n` +
              hasil.map((h) => `◉ ${h.nomor}. ${h.latin} — ${h.arti}`).join('\n'),
          );
        }
        if (/^\d+$/.test(isi)) return reply(formatAsmaulHusna(asmaulHusna(Number(isi))));
        const temuan = asmaulHusnaCari(isi);
        if (!temuan.length) return reply(`Nama "${isi}" tidak ada. Cari: .asmaulhusna cari malik`);
        return reply(formatAsmaulHusna(temuan[0]));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kisah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kisah nabi & sahabat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'list') {
          return reply(
            `📖 Kisah tersedia:\n◉ ${kisahList().join('\n◉ ')}\n\nContoh: .kisah musa · .kisah acak`,
          );
        }
        if (isi === 'acak') return reply(formatKisah(kisahAcak()));
        const hasil = kisahTokoh(isi);
        if (!hasil.length) return reply(`Kisah "${isi}" tidak ada. Lihat: .kisah list`);
        return reply(formatKisah(hasil[0]));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'doasholat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Doa setelah sholat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi) {
          return reply(
            `🕌 Doa setelah sholat:\n${doaSholatSemua()
              .map((d, i) => `◉ ${i + 1}. ${d}`)
              .join('\n')}\n\nContoh: .doasholat ayat kursi · .doasholat 3`,
          );
        }
        return reply(formatDoa(doaSholat(/^\d+$/.test(isi) ? Number(isi) : isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'doa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Doa harian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'acak') return reply(formatDoa(doaAcak()));
        return reply(formatDoa(doaHarian(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= GAME & HIBURAN LAIN =================
    case 'lagu': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak lagu daerah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'baru') {
          const s = laguMulai(m.chat);
          return reply(
            `🎵 *Tebak Lagu Daerah* (1/${s.totalPetunjuk})\n${s.petunjuk}\n\nJawab: .lagu <judul>\nNyawa: ${'❤️'.repeat(s.nyawa)}`,
          );
        }
        if (isi === 'batal') {
          const b = laguBatal(m.chat);
          return reply(b ? `Kuis dibatalkan. Lagunya: *${b.judul}* (${b.daerah})` : 'Tidak ada kuis aktif.');
        }
        const r = laguJawab(m.chat, isi);
        if (r.benar) return reply(`🎉 *BENAR!*\n${r.judul} — ${r.daerah}\n\nLagu baru: .lagu`);
        if (r.selesai) return reply(`💀 Nyawa habis.\nLagunya: *${r.judul}* (${r.daerah})\n\nBalas dendam: .lagu`);
        return reply(`❌ Salah! Nyawa ${'❤️'.repeat(r.nyawa || 0)}\nPetunjuk ${r.petunjukKe}/3:\n${r.petunjuk}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'scatter': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Scattergories khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'baru' || /^[A-Za-z]$/.test(isi)) {
          const s = scatterMulai(m.chat, { huruf: /^[A-Za-z]$/.test(isi) ? isi : undefined });
          return reply(
            `🔤 *Scattergories — huruf ${s.huruf}*\n${s.kategori.map((k, i) => `${i + 1}. ${k}`).join('\n')}\n\nJawab: .scatter jawab <jwb1> | <jwb2> | <jwb3> | <jwb4> | <jwb5>`,
          );
        }
        if (isi === 'status') return reply(scatterStatus(m.chat) || 'Tidak ada ronde. Mulai: .scatter');
        if (isi.startsWith('jawab')) {
          const jawaban = isi.replace(/^jawab\s*/i, '').split('|').map((s) => s.trim());
          const r = scatterJawab(m.chat, jawaban);
          const baris = r.hasil
            .map((h, i) => `${i + 1}. ${h.valid ? '✅' : `❌ ${h.alasan}`} ${h.jawaban || '—'}`)
            .join('\n');
          return reply(`🔤 *Hasil*\n${baris}\nSkor: *${r.skor}*${r.selesai ? '\nSemua kategori terjawab — ronde selesai!' : ''}`);
        }
        return reply('Format: .scatter [baru] · .scatter jawab <a> | <b> | <c> | <d> | <e> · .scatter status');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bingo': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Bingo grup khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const digitSaya = Number((ctx.sender || m.sender || '').replace(/[^0-9]/g, '').slice(-1)) || 0;
      const nomorSaya = digitSaya === 0 ? 1 : digitSaya;
      try {
        if (!sub || ['3', '4', '5'].includes(sub)) {
          const ukuran = sub ? /** @type {3 | 4 | 5} */ (Number(sub)) : 3;
          bingoMulai(m.chat, { ukuran, pemain: [nomorSaya] });
          return reply(
            `🎱 *Bingo dimulai* (${sub || 3}×${sub || 3})\nKartumu:\n${bingoKartu(m.chat, nomorSaya)}\n\nCentang: .bingo centang <angka> · Cek: .bingo cek`,
          );
        }
        if (sub === 'centang') {
          const r = bingoCentang(m.chat, nomorSaya, parseAngka(args[1]) ?? 0);
          return reply(r.ketemu ? `✔️ ${r.angka} tercentang.` : `✖️ ${r.angka} tidak ada di kartumu.`);
        }
        if (sub === 'cek') {
          const r = bingoCek(m.chat, args[1] ? Number(args[1]) : nomorSaya);
          if (r.bingo) {
            return reply(`🎉 *BINGO!* Pemain ${r.nomor} menang!\nGaris: ${r.garis.map((g) => `${g.jenis} ${g.posisi.map((p) => p + 1).join(',')}`).join(' · ')}`);
          }
          return reply(`Belum bingo (pemain ${r.nomor}). Lanjut centang!`);
        }
        if (sub === 'kartu') return reply(bingoKartu(m.chat, args[1] ? Number(args[1]) : nomorSaya));
        return reply('Format: .bingo [3|4|5] · .bingo centang <angka> · .bingo cek · .bingo kartu');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'terkap': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Lanjutkan pantun khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'baru') {
          const s = pantunLanjut(m.chat);
          return reply(
            `📜 *Lanjutkan pantun* (rima ${s.rima})\n${s.bait.join('\n')}\n_\`\`\`\n...\n\`\`\`_\n\nKirim baris ke-4: .terkap <bait>`,
          );
        }
        if (isi === 'skor') return reply(`🏆 Skor terkap chat ini: *${pantunSkor(m.chat)}*`);
        const r = pantunCek(m.chat, isi);
        if (r.benar) return reply(`🎉 *Tepat!*\nSkor: ${r.skor}\n\n${r.pantunBaru ? `Pantun baru dikirim di atas — .terkap untuk lihat.` : 'Lanjut: .terkap'}`);
        if (r.percobaan === 1) return reply(`❌ Belum tepat. Sisa ${r.sisa} kesempatan.`);
        return reply(`💡 Jawabannya:\n${r.jawaban}\n\nSkor: ${pantunSkor(m.chat)} — pantun baru? .terkap`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pixel': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pixelate gambar khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dengan caption .pixel [8-64]\nSemakin besar angka, semakin kasar pikselnya.');
      }
      try {
        const level = args[0] ? pixelateLevel(parseAngka(args[0]) ?? 0) : 16;
        const buffer = await pixelateGambar(await downloadMedia(sock, quoted), { level });
        await sock.sendMessage(
          m.chat,
          { image: buffer, mimetype: 'image/png', caption: `🧩 Pixelate level ${level}`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'countdown': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Countdown event khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'set') {
          const nama = args[1] || '';
          const tanggal = args[2] || '';
          const jam = args[3] || undefined;
          const c = countdownSet(m.chat, nama, tanggal, jam);
          return reply(`⏳ *${c.nama}*\n◉ ${c.tanggal}${c.jam ? ` ${c.jam}` : ''}\n◉ ${c.teks}`);
        }
        if (sub === 'hapus') {
          const r = countdownHapus(m.chat, args[1] || '');
          return reply(`🗑️ Countdown *${r.nama}* dihapus.`);
        }
        const list = countdownList(m.chat);
        return reply(
          list.length
            ? `⏳ *Countdown aktif*\n${list.map((c, i) => `◉ ${i + 1}. ${c.nama} — ${c.teks} (${c.status})`).join('\n')}`
            : 'Tidak ada countdown. Set: .countdown set <nama> <YYYY-MM-DD> [HH:mm]',
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= DEVKIT =================
    case 'urlenc':
    case 'urldec': {
      const isi = (text || '').trim();
      if (!isi) return reply(`Format: .${command} <teks>`);
      try {
        const hasil = command === 'urlenc' ? urlEncode(isi) : urlDecode(isi);
        return reply(`🔗 *URL ${command === 'urlenc' ? 'Encode' : 'Decode'}*\n${hasil}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jwt': {
      const token = (text || '').trim();
      if (!token) return reply('Format: .jwt <token>\n_Decode tanpa verifikasi tanda tangan._');
      try {
        const r = jwtDecode(token);
        return reply(
          `🔑 *JWT*\n◉ Header : ${JSON.stringify(r.header)}\n` +
            `◉ Payload: ${JSON.stringify(r.payload)}\n` +
            `◉ Kadaluarsa: ${r.sisaHari === null ? 'tidak ada' : `${r.sisaHari} hari lagi`}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'cron': {
      const expr = (text || '').trim();
      if (!expr) return reply("Format: .cron <'*/5 * * * *'>\nContoh: .cron 0 8 * * 1");
      try {
        const r = cronExplain(expr);
        return reply(`⏰ *Cron: \`${expr}\`*\n${r.deskripsi}\n\n5 jadwal berikut:\n${r.next5.map((n) => `◉ ${n}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'http': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .http <kode 404> atau <nama-header>\nContoh: .http 404 · .http content-type');
      try {
        if (/^\d{3}$/.test(isi)) {
          const r = httpStatus(isi);
          return reply(`🌐 *HTTP ${r.kode} — ${r.arti}*\n◉ Kelas: ${r.kelas}\n◉ Tips: ${r.tips}`);
        }
        return reply(`🌐 *Header ${isi}*\n${httpHeaderArti(isi)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ts': {
      const isi = (text || '').trim();
      if (!isi) {
        const s = unixSekarang();
        return reply(`🕐 *Sekarang*\n◉ Unix: ${s.unixDetik}\n◉ WIB : ${s.wib}\n\nKonversi: .ts <unix 10/13 digit>`);
      }
      try {
        const r = unixKonversi(isi);
        return reply(`🕐 *Timestamp*\n◉ ISO  : ${r.iso}\n◉ WIB  : ${r.wib}\n◉ ${r.relatif}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'uuid': {
      const v = (args[0] || 'v4').toLowerCase();
      try {
        return reply(`🆔 \`${uuidBuat(v)}\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pw':
    case 'passcek': {
      const pw = (text || '').trim();
      if (!pw) return reply('Format: .passcek <password>\n_Kekuatan dicek lokal, tidak dikirim ke mana pun._');
      const r = kekuatanPassword(pw);
      const bar = '■'.repeat(r.skor) + '□'.repeat(4 - r.skor);
      return reply(
        `🔒 *Kekuatan: ${r.label}*\n[${bar}]\n${r.saran.length ? `\nSaran:\n${r.saran.map((s) => `◉ ${s}`).join('\n')}` : ''}`,
      );
    }

    case 'warna': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .warna <#ff0000 | merah | rgb(1,2,3) | hsl(120,50%,50%)>');
      try {
        const r = warnaKonversi(isi);
        return reply(
          `🎨 *${isi}*\n◉ HEX: ${r.hex}\n◉ RGB: rgb(${r.r}, ${r.g}, ${r.b})\n◉ HSL: hsl(${r.h}, ${r.s}%, ${r.l}%)${r.nama ? `\n◉ Nama: ${r.nama}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'char':
    case 'entity': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .char <satu karakter> · .entity <teks ber-entity>');
      try {
        if (command === 'char') {
          const r = charKode([...isi][0]);
          return reply(
            `🔤 *${r.char}*\n◉ Unicode: ${r.unicode}\n◉ Desimal: ${r.decimal}${r.htmlEntity ? `\n◉ Entity : ${r.htmlEntity}` : ''}${r.nama ? `\n◉ Nama   : ${r.nama}` : ''}`,
          );
        }
        return reply(`🔤 *Entity → teks*\n${entityKeChar(isi)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'minify': {
      const sub = (args[0] || '').toLowerCase();
      const isi = args.slice(1).join(' ') || (quoted?.text ? String(quoted.text) : '');
      if (!['css', 'js', 'html'].includes(sub) || !isi) {
        return reply('Format: .minify <css|js|html> <teks>\nBisa juga reply pesan berisi kode.');
      }
      try {
        const r = sub === 'css' ? minifyCss(isi) : sub === 'js' ? minifyJs(isi) : minifyHtml(isi);
        return reply(
          `📦 *Minify ${sub}*\n◉ Asli : ${r.asli.length} char\n◉ Mini : ${r.mini.length} char\n◉ Hemat: ${r.hematPersen}%\n\n\`\`\`\n${r.mini.slice(0, 2000)}\n\`\`\``,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'commit': {
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          const msg = commitSaran(args[1] || '', args[2] || '', args.slice(3).join(' '));
          return reply(`📝 \`${msg}\``);
        }
        if (sub === 'cek') {
          const msg = args.slice(1).join(' ');
          if (!msg) return reply('Format: .commit cek <pesan commit>');
          const r = commitValidasi(msg);
          return reply(r.ok ? '✅ Pesan commit valid.' : `❌ ${r.alasan}`);
        }
        return reply(commitHelp());
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'subnet': {
      const cidr = (text || '').trim();
      if (!cidr) return reply('Format: .subnet 192.168.1.0/24');
      try {
        const r = subnetInfo(cidr);
        return reply(
          `🌐 *Subnet ${cidr}*\n` +
            `◉ Network : ${r.network}\n◉ Broadcast: ${r.broadcast}\n◉ Mask: ${r.mask}\n` +
            `◉ Host    : ${r.hostUsable} usable (${r.hostTotal} total)\n◉ Rentang : ${r.rentang}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'readme': {
      const raw = quoted?.text ? String(quoted.text) : (text || '').trim();
      if (!raw) return reply('Kirim/reply package.json dengan caption .readme');
      try {
        const pkg = JSON.parse(raw);
        return reply(readmeDraft(pkg));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= RUMAH & DAPUR =================
    case 'dapur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Stok dapur khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'tambah') {
          const nama = args[1] || '';
          const jumlah = parseAngka(args[2]) ?? 0;
          const satuan = args[3] || undefined;
          const expRaw = (args[4] || '').match(/^exp:(\d+)$/);
          const d = dapurAdd(id, nama, jumlah, {
            satuan,
            kedaluwarsaHari: expRaw ? Number(expRaw[1]) : undefined,
          });
          return reply(
            `🧺 *Stok dapur: ${d.nama}*\n◉ Jumlah: ${d.jumlah} ${d.satuan || ''}${d.kedaluwarsa ? `\n◉ Kedaluwarsa: ${d.kedaluwarsa}` : ''}\nID: \`${d.id}\``,
          );
        }
        if (sub === 'pakai') {
          const d = dapurPakai(id, args[1] || '', parseAngka(args[2]) ?? 0);
          return reply(`✅ *${d.nama}* -${args[2]} → sisa ${d.jumlah} ${d.satuan || ''}`);
        }
        if (sub === 'kadaluarsa') {
          const items = dapurKedaluwarsa(id);
          return reply(items.length ? `🚨 *Segera kedaluwarsa*\n${formatDapur(items)}` : 'Tidak ada item kedaluwarsa ≤ 3 hari.');
        }
        const items = dapurList(id);
        return reply(items.length ? formatDapur(items) : 'Dapur kosong.\nTambah: .dapur tambah <nama> <jumlah> [satuan] [exp:<hari>]');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'belanja': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Daftar belanja khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.chat;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'tambah') {
          const item = args[1] || '';
          const qty = args[2] ? parseAngka(args[2]) : undefined;
          const harga = args[3] ? parseAngka(args[3]) : undefined;
          const b = belanjaAdd(id, item, { qty, harga });
          return reply(`🛒 *${b.item}* × ${b.qty}${b.harga ? ` — Rp ${b.harga.toLocaleString('id-ID')}` : ''}\nID: \`${b.id}\``);
        }
        if (sub === 'cek') {
          const b = belanjaCek(id, args[1] || '');
          return reply(`✅ *${b.item}* dibeli.\nSudah dicheck: Rp ${(b.totalCek || 0).toLocaleString('id-ID')}`);
        }
        if (sub === 'clear') {
          const n = belanjaClear(id, { hanyaSelesai: (args[1] || '') === 'selesai' });
          return reply(`🗑️ ${n} item dihapus.`);
        }
        const list = belanjaList(id);
        return reply(list.length ? formatBelanja(list) : 'Daftar belanja kosong.\nTambah: .belanja tambah <item> [qty] [harga]');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'meal': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Meal planner khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'simpan') {
          const aktif = mealAktif(m.chat);
          if (!aktif) return reply('Belum ada rencana. Buat dulu: .meal plan [gaya] [porsi]');
          mealSimpan(m.chat, aktif);
          return reply('💾 Rencana minggu ini disimpan.');
        }
        if (sub === 'tampil') {
          return reply(mealTampil(mealAktif(m.chat)) || 'Belum ada rencana tersimpan. Buat: .meal plan');
        }
        const gaya = sub || 'standar';
        const porsi = args[1] ? parseAngka(args[1]) : 1;
        const plan = mealPlan(m.chat, { gaya, porsi: porsi ?? 1 });
        mealSimpan(m.chat, plan);
        return reply(mealTampil(plan));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'masak': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .masak <jumlah> <dari> ke <ke>\nContoh: .masak 2 cangkir terigu ke gram');
      try {
        const hasil = masakKonversi(...(/** @type {[number, string, string]} */ (
          (() => {
            const [jumlah, ...sisa] = isi.split(/\s+/);
            const keIdx = sisa.findIndex((s) => s.toLowerCase() === 'ke');
            const dari = keIdx > 0 ? sisa.slice(0, keIdx).join(' ') : sisa[0];
            const ke = keIdx >= 0 ? sisa.slice(keIdx + 1).join(' ') : sisa[1];
            return [Number(jumlah), dari, ke || ''];
          })()
        )));
        return reply(`🍳 *${hasil.jumlah} ${hasil.dari} = ${hasil.hasil} ${hasil.ke}*`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'katering': {
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'menu') {
          return reply(
            `🍱 *Paket katering*\n${kateringMenu().map((p) => `◉ *${p.label}* — Rp ${p.harga.toLocaleString('id-ID')}\n  ${p.isi}`).join('\n')}`,
          );
        }
        const orang = parseAngka(args[0]) ?? 0;
        if (!orang) return reply('Format: .katering <orang> <hemat|standar|premium> [box]\nMenu: .katering menu');
        const r = kateringHitung({ orang, paket: args[1] || 'standar', box: args[2] ? parseAngka(args[2]) : undefined });
        return reply(
          `🍱 *Katering ${r.label}*\n` +
            `◉ Box: ${r.box} × Rp ${r.perBox.toLocaleString('id-ID')}\n` +
            (r.potongan ? `◉ Diskon: -Rp ${r.potongan.toLocaleString('id-ID')}\n` : '') +
            `◉ *Total: Rp ${r.total.toLocaleString('id-ID')}*`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'simpan': {
      const bahan = (text || '').trim();
      if (!bahan) return reply('Format: .simpan <bahan>\nContoh: .simpan cabai');
      try {
        const t = tipsSimpan(bahan);
        return reply(
          `🧊 *Cara simpan ${t.bahan}*\n◉ ${t.simpan}\n◉ Tahan: ${t.masaSimpan}${t.hatiHati ? `\n⚠️ ${t.hatiHati}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tanam': {
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'jadwal') {
          const bulan = parseAngka(args[1]) ?? 0;
          const j = jadwalTanam(bulan);
          return reply(`🌱 *Jadwal tanam bulan ${j.bulan}* (${j.musim})\n◉ ${j.cocok.join(', ')}`);
        }
        const nama = (text || '').trim();
        if (!nama) return reply('Format: .tanam <tanaman> · .tanam jadwal <bulan 1-12>');
        const t = tanamInfo(nama);
        return reply(
          `🌱 *${t.nama}*\n◉ Panen : ${t.masaPanen}\n◉ Cara  : ${t.cara}\n◉ Media : ${t.media}\n◉ Siram : ${t.siramPerHari}\n◉ Musim : ${t.musim}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hama': {
      const nama = (text || '').trim();
      if (!nama) return reply('Format: .hama <nama hama/penyakit>\nContoh: .hama kutu daun');
      try {
        const h = hamaInfo(nama);
        return reply(
          `🐛 *${h.nama}*\n◉ Gejala: ${h.gejala}\n\nPenanganan:\n${h.penanganan.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\n◉ Pencegahan: ${h.pencegahan}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pakan': {
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      if (!args[0]) {
        return reply('Format: .pakan <jenis> <jumlah> [bobot kg] [harga/kg]\nContoh: .pakan sapi 5 300 50000');
      }
      try {
        const r = pakanHitung({
          jenis: args[0],
          jumlah: p[1],
          bobotKg: p[2] || undefined,
          hargaKg: p[3] || undefined,
        });
        return reply(
          `🐮 *Pakan ${r.jenis}* (${r.jumlah} ekor)\n` +
            `◉ Per hari : ${r.perHari} kg\n◉ Per bulan: ${r.perBulan} kg\n` +
            `◉ Estimasi : Rp ${r.biayaEstimasi.toLocaleString('id-ID')}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'akua': {
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'cek') {
          const r = akuaCek(parseAngka(args[1]) ?? 0, parseAngka(args[2]) ?? 0, args[3] || '');
          return reply(
            `💧 *Cek air ${r.jenis}*\n◉ Suhu: ${r.suhu}°C · pH: ${r.ph}\n` +
              (r.ok ? '◉ ✅ Parameter aman.' : `◉ ⚠️ ${r.peringatan.join('\n◉ ⚠️ ')}`),
          );
        }
        const nama = (text || '').trim();
        if (!nama) return reply('Format: .akua <jenis ikan> · .akua cek <suhu> <ph> <jenis>');
        const a = akuaInfo(nama);
        return reply(
          `💧 *${a.jenis}*\n◉ Suhu  : ${a.suhu}\n◉ pH    : ${a.ph}\n◉ Oksigen: ${a.oksigen}\n◉ Tebar : ${a.padatTebar}\n${a.catatan ? `◉ ${a.catatan}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= INVESTASI & UTANG CERDAS =================
    case 'dividen': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator dividen khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        if ((args[0] || '') === 'target') {
          const h = passiveIncome({ targetBulanan: p[1] || 0, yieldPersen: p[2] || 0 });
          return reply(
            `🎯 *Passive Income*\n◉ Target : Rp ${h.perTahun ? Math.round(h.perTahun / 12).toLocaleString('id-ID') : p[1]} / bulan\n◉ Yield  : ${p[2]}%/tahun\n◉ Modal dibutuhkan: Rp ${h.modalDibutuhkan.toLocaleString('id-ID')}\n\n_Edukasi — yield bukan jaminan._`,
          );
        }
        return reply(formatDividen(dividenHitung({ modal: p[0] || 0, yieldPersen: p[1] || 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sbn': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator SBN khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const p = (sub === 'sim' ? args.slice(1) : args).map((s) => parseAngka(s) ?? 0);
      try {
        if (sub === 'sim') {
          return reply(formatSbn(sbnSimulasi({ modal: p[0] || 0, kuponPersen: p[1] || 0, tahun: p[2] || 0 })));
        }
        return reply(formatSbn(sbnYield({ nominal: p[0] || 0, kuponPersen: p[1] || 0, tenorTahun: p[2] || 0, hargaBeli: p[3] || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dca': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi DCA khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatDca(dcaSimulasi({ setoranBulanan: p[0] || 0, bulan: p[1] || 0, hargaAwal: p[2] || 0, hargaAkhir: p[3] || 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Risk/reward khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatRr(riskReward({ entry: p[0] || 0, stop: p[1] || 0, target: p[2] || 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jurnal': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jurnal trading khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'catat') {
          const r = jurnalCatat(id, {
            aset: args[1] || '',
            arah: (args[2] || '').toLowerCase(),
            masuk: parseAngka(args[3]) ?? 0,
            keluar: parseAngka(args[4]) ?? 0,
            lot: args[5] ? parseAngka(args[5]) : undefined,
            catatan: args[6] || undefined,
          });
          return reply(`📓 *Tercatat ${r.id}* — ${r.hasil.toUpperCase()} ${r.profit >= 0 ? '+' : ''}Rp ${r.profit.toLocaleString('id-ID')}`);
        }
        if (sub === 'bersih') {
          return reply(jurnalBersih(id) ? '🗑️ Jurnal dibersihkan.' : 'Jurnal sudah kosong.');
        }
        return reply(formatJurnal(jurnalRekap(id)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sizing': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Position sizing khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        const h = p.length >= 4
          ? positionSizing({ modal: p[0], risikoPersen: p[1], entry: p[2], stop: p[3] })
          : positionSizing({ modal: p[0], entry: p[1], stop: p[2] });
        return reply(formatSizing(h));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'emas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator emas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        if (sub === 'sim') {
          const sim = emasSimulasi({ gram: p[1] || 0, hargaSekarang: p[2] || 0, targetHarga: p[3] || 0, tahun: p[4] || undefined });
          return reply(`🥇 *Simulasi Emas*\n◉ Sekarang : Rp ${sim.nilaiSekarang.toLocaleString('id-ID')}\n◉ Target   : Rp ${sim.nilaiTarget.toLocaleString('id-ID')}\n◉ Kenaikan : ${sim.kenaikanPersen}% (${sim.perTahunPersen}%/tahun)`);
        }
        const hitung = /^\d/.test(args[0] || '')
          ? emasHitung({ gramBeli: p[0], hargaGram: p[1] || 0 })
          : emasHitung({ budget: p[1] || 0, hargaGram: p[2] || 0 });
        return reply(formatEmas(hitung));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'lunasin': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Strategi pelunasan utang khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const metode = (args[0] || '').toLowerCase();
      const ekstra = parseAngka(args[1]) ?? 0;
      const fields = args.slice(2).join(' ').split(';').map((s) => s.trim()).filter(Boolean);
      const utang = [];
      for (let i = 0; i + 3 < fields.length || (i < fields.length && utang.length === 0); i += 4) {
        utang.push({
          nama: fields[i],
          sisa: parseAngka(fields[i + 1]) ?? 0,
          bungaPersen: parseAngka(fields[i + 2]) ?? 0,
          angsuranMin: parseAngka(fields[i + 3]) ?? 0,
        });
      }
      try {
        return reply(formatLunasin(pelunasanUtang({ utang, ekstraBulanan: ekstra, metode })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'inflasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator inflasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatInflasi(inflasiNilai({ nominal: p[0] || 0, tahunLalu: p[1] || 0, inflasiPersen: p[2] || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'networth': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Hitung kekayaan bersih khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      const parseItem = (bag) => {
        const f = bag.split(';').map((s) => s.trim()).filter(Boolean);
        const out = [];
        for (let i = 0; i + 1 < f.length; i += 2) {
          out.push({ nama: f[i], nilai: parseAngka(f[i + 1]) ?? 0 });
        }
        return out;
      };
      try {
        const asetBag = isi.match(/aset ([^h]+?)(?=\s*hutang|$)/i)?.[1] || '';
        const hutangBag = isi.match(/hutang (.+)$/i)?.[1] || '';
        return reply(formatNetWorth(netWorth({ aset: parseItem(asetBag), hutang: parseItem(hutangBag) })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi KUR khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        const h = p.length >= 3
          ? kurSimulasi({ pokok: p[0], bungaPersen: p[1], tenorBulan: p[2] })
          : kurSimulasi({ pokok: p[0], tenorBulan: p[1] });
        return reply(formatKur(h));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KEUANGAN PRIBADI =================
    case 'renovasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Estimasi renovasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const luas = parseAngka(args[0]) ?? 0;
      const tingkat = (args[1] || '').toLowerCase();
      const item = args.slice(2).join(' ').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
        const [nama, biaya] = s.split(':').map((x) => x.trim());
        return { nama, biaya: parseAngka(biaya) ?? 0 };
      });
      try {
        return reply(formatRenovasi(renovasiHitung({ luasM2: luas, tingkat, item: item.length ? item : undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'budget': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Rencana anggaran khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'cek') {
          return reply(formatBudgetCek(budgetCek({ penghasilan: parseAngka(args[1]) ?? 0, kebutuhanNyata: parseAngka(args[2]) ?? 0 })));
        }
        return reply(formatBudgeting(budgeting({
          penghasilan: parseAngka(args[0]) ?? 0,
          kebutuhanPersen: args[1] ? parseAngka(args[1]) : undefined,
          tabunganPersen: args[2] ? parseAngka(args[2]) : undefined,
          hiburanPersen: args[3] ? parseAngka(args[3]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'danadarurat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Dana darurat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatDanaDarurat(danaDarurat({
          pengeluaranBulanan: parseAngka(args[0]) ?? 0,
          statusKerja: args[1] || 'karyawan',
          sudahTerkumpul: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'asuransijiwa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Asuransi jiwa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatAsuransiJiwa(asuransiJiwa({
          penghasilanTahunan: parseAngka(args[0]) ?? 0,
          tanggungan: args[1] ? parseAngka(args[1]) : undefined,
          utang: args[2] ? parseAngka(args[2]) : undefined,
          dana: args[3] ? parseAngka(args[3]) : undefined,
          umur: args[4] ? parseAngka(args[4]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dendapajak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Denda pajak kendaraan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatDendaPajak(dendaPajak({ pokokPajak: parseAngka(args[0]) ?? 0, hariTelat: parseAngka(args[1]) ?? 0 })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kreditkartu': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Bunga kartu kredit khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatKreditKartu(kreditKartu({
          tagihan: parseAngka(args[0]) ?? 0,
          bungaPersen: args[1] ? parseAngka(args[1]) : undefined,
          hariTelat: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'nikah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Estimasi biaya pernikahan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatNikah(nikahHitung({
          paket: args[0] || 'standar',
          undangan: args[1] ? parseAngka(args[1]) : undefined,
          mahar: args[2] ? parseAngka(args[2]) : undefined,
          konsep: args[3] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pensiun': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi pensiun khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPensiun(pensiunHitung({
          umurSekarang: parseAngka(args[0]) ?? 0,
          umurPensiun: parseAngka(args[1]) ?? 0,
          pengeluaranBulanan: parseAngka(args[2]) ?? 0,
          inflasiPersen: args[3] ? parseAngka(args[3]) : undefined,
          returnPersen: args[4] ? parseAngka(args[4]) : undefined,
          sudahTerkumpul: args[5] ? parseAngka(args[5]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rumahbiaya': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Biaya jual/beli rumah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatRumahBiaya(rumahBiaya({
          harga: parseAngka(args[0]) ?? 0,
          jualBeli: args[1] || 'beli',
          tahunPunya: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= UMKM & JUALAN =================
    case 'reseller': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator reseller khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatResellerProfit(resellerProfit({
          hargaJual: p[0] || 0,
          hpp: p[1] || 0,
          ongkirMasuk: p[2] || undefined,
          ongkirKeluar: p[3] || undefined,
          feePersen: p[4] || undefined,
          jumlah: p[5] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'langganan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat langganan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const [nama, harga, tgl] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = langgananAdd(id, { nama, harga: parseAngka(harga) ?? 0, tanggalTagih: parseAngka(tgl) ?? 0 });
          return reply(`📌 *Langganan ${r.nama}* — Rp ${r.harga.toLocaleString('id-ID')} / tgl ${r.tanggalTagih}\nID: \`${r.ref}\``);
        }
        if (sub === 'hapus') {
          return reply(langgananHapus(id, args[1] || '') ? 'Langganan dihapus.' : 'Tidak ditemukan. Lihat: .langganan list');
        }
        if (sub === 'total') {
          return reply(formatLanggananTotal(langgananTotal(id)));
        }
        const list = langgananList(id);
        return reply(list.length ? formatLangganan(list) : 'Belum ada langganan.\nAdd: .langganan add <nama>|<harga>|<tgl 1-28>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'caption': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator caption khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [produk, harga, promo, gaya] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const r = captionPromo({
          produk,
          harga: harga ? parseAngka(harga) : undefined,
          promo: promo || undefined,
          gaya: gaya || undefined,
        });
        return reply(formatCaption(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'namausaha': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ide nama usaha khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [tema, jenis] = (text || '').trim().split(/\s+/);
      try {
        return reply(formatNamaUsaha(namaUsaha(tema || '', jenis || undefined)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'katalogpdf': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Katalog PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const toko = args[0] || 'Katalog Produk';
      const items = (text || '').trim().split('\n')
        .map((s) => s.trim())
        .filter((s) => s.includes('|'))
        .map((s) => {
          const [nama, harga, desk] = s.split('|').map((x) => x.trim());
          return { nama, harga: parseAngka(harga) || 0, desk: desk || undefined };
        });
      if (!items.length) {
        return reply('Format: .katalogpdf [nama toko] lalu baris <nama>|<harga>|[deskripsi]\nContoh:\n.katalogpdf Toko Ibu\nSeragam sekolah|85000|Lengkap set');
      }
      try {
        const pdf = await katalogPdf(items, { toko });
        await sock.sendMessage(
          m.chat,
          { document: Buffer.from(pdf), fileName: `katalog-${Date.now()}.pdf`, mimetype: 'application/pdf', contextInfo: styleContext() },
          { quoted: m },
        );
        return reply(`📚 Katalog ${items.length} produk terkirim.`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'posterdiskon': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Poster diskon khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, diskon, warna, toko] = (text || '').trim().split('|').map((s) => s.trim());
      if (!judul) return reply('Format: .posterdiskon <judul>|<diskon%>|[warna merah/jingga/hijau/biru/ungu/pink]|[toko]');
      try {
        const r = await posterDiskon({ judul, diskonPersen: parseAngka(diskon) ?? 0, warna: warna || undefined, toko: toko || undefined });
        await sock.sendMessage(
          m.chat,
          { image: r.buffer, mimetype: 'image/png', caption: `🏷️ *${r.judul}* — DISKON ${r.diskonPersen}%`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'cs': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template CS khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatCs(csTemplate((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'konten': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender konten khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatKontenKalender(kontenKalender({
          bulan: parseAngka(args[0]) ?? 0,
          jenisUsaha: args[1] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sop': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template SOP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatSop(sopTemplate((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'walink': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Link wa.me khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nomor, pesan] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const r = await waLink({ nomor: nomor || '', pesan: pesan || undefined });
        await sock.sendMessage(
          m.chat,
          { image: await r.qr, mimetype: 'image/png', caption: `📱 *Link WhatsApp*\n${r.url}`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'bep': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator BEP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'target') {
          const [omzet, persen] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          return reply(formatOmzetTarget(omzetTarget({ omzetBulan: parseAngka(omzet) ?? 0, targetPersen: parseAngka(persen) ?? 0 })));
        }
        const p = (text || '').trim().split('|').map((s) => parseAngka(s) ?? 0);
        return reply(formatBep(bepHitung({ biayaTetap: p[0], hargaJual: p[1], biayaVariabel: p[2] })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'emailb2b': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Email penawaran khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [pengirim, penerima, topik, poinRaw] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const r = emailPenawaran({
          pengirim,
          penerima,
          topik,
          poin: (poinRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        });
        return reply(formatEmailPenawaran(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= TRIP & PROPERTI =================
    case 'servis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Panduan servis kendaraan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const jenis = (args[0] || '').toLowerCase();
      try {
        if (args[1] === 'biaya') {
          const paket = (args[2] || '').toLowerCase();
          if (paket) return reply(formatServisBiaya(servisBiaya({ jenis, paket })));
          return reply(formatServisTotal(servisTotal(jenis, new Date().getFullYear())));
        }
        const kmSekarang = parseAngka(args[1]) ?? 0;
        const kmTerakhir = args[2] ? parseAngka(args[2]) : undefined;
        return reply(formatServisJadwal(servisJadwal({ jenis, kmSekarang, kmServisTerakhir: kmTerakhir })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'inspeksi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Inspeksi kendaraan bekas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      return reply(formatInspeksiBekas(inspeksiBekas()));
    }

    case 'pindah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist pindahan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tanggal = args[0] || '';
      const kamar = args[1] ? parseAngka(args[1]) : undefined;
      try {
        const hasil = formatChecklistPindah(checklistPindah({ hariH: tanggal }));
        const kardus = kamar ? `\n\n📦 ${formatKardusEstimasi(kardusEstimasi(kamar))}` : '';
        return reply(`${hasil}${kardus}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rumahaman': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Keamanan rumah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      return reply(`${formatKeamananRumah(keamananRumah())}\n\n${formatKontakDarurat(kontakDarurat())}`);
    }

    case 'bahan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator bahan bangunan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatBangunan(bangunanHitung({
          jenis: args[0] || '',
          luasM2: parseAngka(args[1]) ?? 0,
          lapis: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'itinerary': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Perencana itinerary khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const kota = args[0] || '';
      const hari = parseAngka(args[1]) || undefined;
      const minat = args[2] || undefined;
      try {
        return reply(formatItinerary(itinerary({ kota, hari, minat })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'packing': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist traveling khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatTravelChecklist(travelChecklist({
          jenis: args[0] || 'domestik',
          hari: parseAngka(args[1]) ?? 0,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'liburan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Budget liburan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatBudgetLiburan(budgetLiburan({
          orang: p[0] || 0,
          hari: p[1] || 0,
          transportasi: p[2] || 0,
          penginapanPerMalam: p[3] || 0,
          makanPerHari: p[4] || 0,
          aktivitas: p[5] || 0,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'beacukai': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Info bea cukai khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const nilai = args[0] ? parseAngka(args[0]) : null;
      try {
        return reply(formatBeacukai(beacukaiInfo(nilai)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KARIER & EDUKASI =================
    case 'it': {
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'acak') return reply(formatItKamus(itKamusAcak()));
        return reply(formatItKamus(itKamus(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tps': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan TPS CPNS khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || /^\d+$/.test(isi)) {
          const t = tpsMulai(m.chat, { jumlah: isi ? parseAngka(isi) ?? 5 : 5 });
          return reply(formatTpsSoal(t));
        }
        if (isi === 'batal') return reply(tpsBatal(m.chat) ? 'Latihan dibatalkan.' : 'Tidak ada latihan aktif.');
        const r = tpsJawab(m.chat, isi);
        if (!r || 'error' in r) return reply('Tidak ada latihan aktif. Mulai: .tps 5');
        if ('pesan' in r && r.pesan) return reply(`${r.pesan}`);
        return reply(
          `${r.benar ? '✅ Benar!' : '❌ Salah!'} Jawaban: ${r.jawabanBenar}\n${r.berikutnya ? formatTpsSoal(r.berikutnya) : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'toefl': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan TOEFL mini khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || /^\d+$/.test(isi)) {
          const t = toeflMulai(m.chat, { jumlah: isi ? parseAngka(isi) ?? 5 : 5 });
          return reply(formatToeflSoal(t));
        }
        if (isi === 'batal') return reply(toeflBatal(m.chat) ? 'Latihan dibatalkan.' : 'Tidak ada latihan aktif.');
        const r = toeflJawab(m.chat, isi);
        if (!r || 'error' in r) return reply('Tidak ada latihan aktif. Mulai: .toefl 5');
        if ('pesan' in r && r.pesan) return reply(`${r.pesan}`);
        return reply(
          `${r.benar ? '✅ Benar!' : '❌ Salah!'} Jawaban: ${r.jawabanBenar}\n${r.pembahasan ? `💡 ${r.pembahasan}\n` : ''}${r.berikutnya ? formatToeflSoal(r.berikutnya) : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'outline': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Outline esai khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .outline <topik> [poin 3-5] [argumentatif|deskriptif|narasi]\nContoh: .outline dampak media sosial 4');
      const p = isi.split(/\s+/);
      const poin = /^\d+$/.test(p.at(-1) || '') ? p.pop() : undefined;
      const jenis = ['argumentatif', 'deskriptif', 'narasi'].includes((p.at(-1) || '').toLowerCase()) ? p.pop() : undefined;
      try {
        return reply(formatOutline(outlineEsai(p.join(' '), { poin: poin ? parseAngka(poin) ?? undefined : undefined, jenis })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'belajar': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal belajar khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/);
      const mapel = (p[0] || '').split(',').map((s) => s.trim()).filter(Boolean);
      try {
        return reply(formatJadwal(jadwalBelajar({
          mapel,
          tanggalUjian: p[1] || '',
          hariTersedia: p[2] ? parseAngka(p[2]) : undefined,
          menitPerSesi: p[3] ? parseAngka(p[3]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jurusan': {
      const isi = (text || '').trim();
      try {
        if (!isi) return reply('Format: .jurusan <nama> · .jurusan cocok <minat>\nContoh: .jurusan cocok menulis');
        if (isi.startsWith('cocok')) {
          const hasil = jurusanCocok(isi.replace(/^cocok\s*/i, ''));
          if (!hasil.length) return reply('Tidak ada jurusan yang cocok dengan minat itu. Coba: .jurusan informatika');
          return reply(`🎓 *Jurusan yang cocok*\n${hasil.map((j) => `◉ *${j.jurusan}* — ${j.fokus}`).join('\n')}`);
        }
        return reply(formatJurusan(jurusanInfo(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'wawancara': {
      const isi = (text || '').trim();
      try {
        if (isi === 'latihan') {
          return reply(`🎤 *Latihan wawancara*\n${wawancaraLatihan()}`);
        }
        return reply(formatWawancara(wawancaraTip(isi || undefined)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'motivasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat motivasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, tujuan, program, latar, ...alasan] = (text || '').trim().split(';').map((s) => s.trim());
      try {
        const s = suratMotivasi({ nama, tujuan, program, latarBelakang: latar, alasan: alasan.filter(Boolean) });
        return reply(s);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rekomendasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat rekomendasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, pemberi, posisi, hubungan, ...keunggulan] = (text || '').trim().split(';').map((s) => s.trim());
      try {
        const s = suratRekomendasi({
          nama,
          pemberi,
          posisi,
          hubungan,
          keunggulan: keunggulan.filter(Boolean),
        });
        return reply(s);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KESEHATAN LANJUTAN =================
    case '1rm': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator 1RM khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = hitung1rm({ berat: parseAngka(args[0]) ?? 0, repetisi: parseAngka(args[1]) ?? 0 });
        if ((args[2] || '') === 'progres') return reply(formatProgresBeban(progresBeban({ rm1Sekarang: r.rataRata })));
        return reply(format1rm(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tantangan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tantangan harian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const nomorSaya = (m.sender || ctx.sender || '').replace(/[^0-9]/g, '').slice(-3) || '1';
      try {
        if (sub === 'mulai') {
          tantanganMulai(m.chat, args[1] || '', parseAngka(args[2]) ?? 0, {
            hari: args[3] ? parseAngka(args[3]) : undefined,
          });
          return reply(tantanganStatus(m.chat));
        }
        if (sub === 'catat') {
          const r = tantanganCatat(m.chat, nomorSaya, parseAngka(args[1]) ?? 0);
          return reply(
            `✅ +${args[1]} → total ${r.totalNomor}${r.selesai ? '\n🎉 *Target tercapai!*' : ` · sisa ${r.sisa}`}\n🔥 Streak: ${r.streak} hari`,
          );
        }
        const s = tantanganStatus(m.chat);
        return reply(s || 'Tidak ada tantangan. Mulai: .tantangan mulai <pushup|situp|plank> <target>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'mealkalori': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Rencana makan kalori khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatMealKalori(mealKalori({
          targetKalori: parseAngka(args[0]) ?? 0,
          gaya: args[1] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'obat': {
      const nama = (text || '').trim();
      if (!nama) return reply('Format: .obat <nama obat>\nContoh: .obat paracetamol');
      try {
        return reply(formatObat(obatInfo(nama)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'imtanak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'IMT anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatImtAnak(imtAnak({
          usiaBulan: parseAngka(args[0]) ?? 0,
          jenisKelamin: args[1] || '',
          beratKg: parseAngka(args[2]) ?? 0,
          tinggiCm: parseAngka(args[3]) ?? 0,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tidursehat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Panduan tidur khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'tips') {
          return reply(`😴 *Sleep hygiene*\n${tidurTips().map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
        }
        return reply(formatTidur(tidurHitung({
          bangunJam: parseAngka(args[0]) ?? 0,
          bangunMenit: args[1] ? parseAngka(args[1]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'alergi': {
      const nama = (text || '').trim();
      if (!nama) return reply('Format: .alergi <alergen>\nContoh: .alergi telur');
      try {
        return reply(formatAlergi(alergiInfo(nama)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'detak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Zona detak jantung khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatZona(zonaDetak({
          usia: parseAngka(args[0]) ?? 0,
          restingHr: args[1] ? parseAngka(args[1]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= MEDIA VISUAL 2 =================
    case 'feed': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Desain feed IG khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [jenis, judul, sub, warna] = (text || '').trim().split('|').map((s) => s.trim());
      if (!judul) {
        return reply('Format: .feed <quote|promo|tips>|<judul>|<sub>|[warna]\nContoh: .feed promo|Bedak jerawat|Rp 89.000|hijau');
      }
      try {
        const png = await feedDesain({ judul, sub: sub || undefined, warna: warna || undefined, jenis: jenis || undefined });
        await sock.sendMessage(
          m.chat,
          { image: png, mimetype: 'image/png', caption: `📸 Feed ${jenis || 'quote'} 1080×1080 jadi`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'banner': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Banner grup khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, tagline, warna] = (text || '').trim().split('|').map((s) => s.trim());
      if (!nama) return reply('Format: .banner <nama grup>|<tagline>|[warna]\nContoh: .banner Penjahit Nusantara|Belajar jahit bareng|ungu');
      try {
        const png = await bannerGrup({ namaGrup: nama, tagline: tagline || undefined, warna: warna || undefined });
        await sock.sendMessage(
          m.chat,
          { image: png, mimetype: 'image/png', caption: '🚩 Banner 1500×500 jadi', contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'batik': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pola batik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [motif, dasar, motifWarna, ukuran] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const png = await polaBatik({
          motif: motif || undefined,
          warnaDasar: dasar || undefined,
          warnaMotif: motifWarna || undefined,
          ukuran: ukuran ? parseAngka(ukuran) : undefined,
        });
        await sock.sendMessage(
          m.chat,
          { image: png, mimetype: 'image/png', caption: `🎨 Pola batik ${motif || 'kawung'} (inspirasi motif)`, contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'logo': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Logo inisial khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [inisial, bentuk, warna1, warna2] = (text || '').trim().split('|').map((s) => s.trim());
      if (!inisial) return reply('Format: .logo <inisial 1-3>|[lingkaran|kotak|perisai]|[warna1 hex]|[warna2 hex]\nContoh: .logo BJ|perisai|#0f172a|#f59e0b');
      try {
        const png = await logoInisial({ inisial, bentuk: bentuk || undefined, warna1: warna1 || undefined, warna2: warna2 || undefined });
        await sock.sendMessage(
          m.chat,
          { image: png, mimetype: 'image/png', caption: '🛡️ Logo 512×512 jadi', contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'sertifikatbatch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Sertifikat batch khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [acara, tanggal, penerimaRaw, penyelenggara] = (text || '').trim().split('|').map((s) => s.trim());
      if (!acara || !tanggal || !penerimaRaw) {
        return reply('Format: .sertifikatbatch <acara>|<tanggal>|<penerima1;penerima2;...>|[penyelenggara]');
      }
      try {
        const pdf = await sertifikatBatch({
          judulAcara: acara,
          tanggal,
          penerima: penerimaRaw.split(';').map((s) => s.trim()).filter(Boolean),
          penyelenggara: penyelenggara || undefined,
        });
        await sock.sendMessage(
          m.chat,
          { document: Buffer.from(pdf), fileName: `sertifikat-${Date.now()}.pdf`, mimetype: 'application/pdf', contextInfo: styleContext() },
          { quoted: m },
        );
        return reply('🎓 Sertifikat batch terkirim.');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= UMKM KEUANGAN =================
    case 'sahamtax': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pajak jual saham khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPajakSaham(pajakSaham({
          hargaBeli: parseAngka(args[0]) ?? 0,
          hargaJual: parseAngka(args[1]) ?? 0,
          lot: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'polis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat polis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = polisAdd(id, {
            jenis: args[1] || '',
            premi: parseAngka(args[2]) ?? 0,
            tagihHari: parseAngka(args[3]) ?? 0,
            perusahaan: args[4] || undefined,
          });
          return reply(`📋 *Polis ${r.jenis}* — Rp ${r.premi.toLocaleString('id-ID')}/bln, tagih tgl ${r.tagihHari}\nID: \`${r.ref}\``);
        }
        if (sub === 'klaim') {
          const r = polisKlaim(id, args[1] || '', {
            jumlah: parseAngka(args[2]) ?? 0,
            kronologi: args.slice(3).join(' '),
          });
          return reply(`🧾 Klaim \`${r.ref}\` diajukan: Rp ${r.jumlah.toLocaleString('id-ID')} — status *${r.status}*`);
        }
        if (sub === 'status') {
          const r = polisKlaimStatus(id, args[1] || '', (args[2] || '').toLowerCase());
          return reply(`🧾 Klaim \`${r.ref}\` → *${r.status}*`);
        }
        if (sub === 'total') return reply(formatPolisTotal(polisTotal(id)));
        const list = polisList(id);
        return reply(list.length ? formatPolis(list) : 'Belum ada polis.\nAdd: .polis add <jiwa|kesehatan|kendaraan|properti> <premi> <tgl tagih 1-28>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pinjol': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek bunga pinjol khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const p = (sub === 'flat' ? args.slice(1) : args).map((s) => parseAngka(s) ?? 0);
      try {
        const h = sub === 'flat'
          ? bungaEfektif({ flat: p[0] || 0, pokok: p[1] || undefined })
          : bungaEfektif({ bungaHarian: p[0] || 0, pokok: p[1] || undefined, tenorHari: p[2] || undefined });
        return reply(formatBungaEfektif(h));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kartuku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat kartu kredit khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = kartuAdd(id, {
            nama: args[1] || '',
            tagihHari: parseAngka(args[2]) ?? 0,
            limit: args[3] ? parseAngka(args[3]) : undefined,
            totalTagihan: args[4] ? parseAngka(args[4]) : undefined,
          });
          return reply(`💳 *Kartu ${r.nama}* — tagih tgl ${r.tagihHari}\nID: \`${r.ref}\``);
        }
        if (sub === 'update') {
          const r = kartuUpdate(id, args[1] || '', parseAngka(args[2]) ?? 0);
          return reply(`💳 *${r.nama}* tagihan kini Rp ${(r.totalTagihan ?? 0).toLocaleString('id-ID')}`);
        }
        if (sub === 'hapus') {
          return reply(kartuHapus(id, args[1] || '') ? 'Kartu dihapus.' : 'Tidak ditemukan. Lihat: .kartuku list');
        }
        const list = kartuList(id);
        return reply(list.length ? formatKartuKredit(list) : 'Belum ada kartu.\nAdd: .kartuku add <nama> <tgl tagih 1-28>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'crm': {
      if (!isPremium) {
        await alert.premiumAlert(
          'CRM mini khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = crmAdd(id, { nama: args[1] || '', hp: args[2] || undefined, catatan: args.slice(3).join(' ') || undefined });
          return reply(`🤝 *Pelanggan ${r.nama}* terdaftar.`);
        }
        if (sub === 'order') {
          const r = crmOrder(id, args[1] || '', { item: args[2] || '', nilai: parseAngka(args[3]) ?? 0 });
          return reply(`🛍️ Order \`${r.id}\` untuk *${r.nama}* — Rp ${r.nilai.toLocaleString('id-ID')}`);
        }
        if (sub === 'top') return reply(formatCrmTop(crmTop(id, parseAngka(args[1]) ?? 5)));
        if (sub === 'cari') return reply(formatCrmCari(crmCari(id, args[1] || '')));
        return reply(formatCrmInfo(crmInfo(id, args[1] || '')));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'loyal': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Program loyalitas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'beli') {
          const r = loyalBeli(m.chat, (args[1] || '').replace(/[^0-9]/g, ''), parseAngka(args[2]) ?? 0);
          return reply(`⭐ ${r.nomor}: +${r.poinDidapat} poin → saldo ${r.poin} (${r.tier})`);
        }
        if (sub === 'tukar') {
          const r = loyalTukar(m.chat, (args[1] || '').replace(/[^0-9]/g, ''), parseAngka(args[2]) ?? 0);
          return reply(`🎁 ${r.nomor}: -${r.poinDipakai} poin → saldo ${r.poin} (${r.tier})`);
        }
        if (sub === 'top') return reply(formatLoyalTop(loyalTop(m.chat, parseAngka(args[1]) ?? 5)));
        const r = loyalAdd(m.chat, (args[0] || '').replace(/[^0-9]/g, ''));
        return reply(formatLoyalitas(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'komisi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator komisi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'sim') {
          const p = args.slice(1).map((s) => parseAngka(s) ?? 0);
          return reply(formatKomisiSimulasi(komisiSimulasi({ omzetA: p[0] || 0, omzetB: p[1] || 0, komisiPersen: p[2] || 0 })));
        }
        const omzet = parseAngka(args[0]) ?? 0;
        const persen = parseAngka(args[1]) ?? 0;
        const tierRaw = args.slice(2).join(' ');
        const tierBonus = tierRaw
          ? tierRaw.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
              const [min, bonus] = s.split(':').map((x) => x.trim());
              return { min: parseAngka(min) ?? 0, bonus: parseAngka(bonus) ?? 0 };
            })
          : undefined;
        return reply(formatKomisi(komisiHitung({ omzet, komisiPersen: persen, tierBonus })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= UMKM OPERASIONAL =================
    case 'deskripsi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator deskripsi produk khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, fiturRaw, kategori, gaya] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatDeskripsiProduk(deskripsiProduk({
          nama: nama || '',
          fitur: (fiturRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
          kategori: kategori || undefined,
          gaya: gaya || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ongkir': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Ongkir volumetrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = (text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(formatOngkirVolumetrik(ongkirVolumetrik({
          panjangCm: p[0] || 0,
          lebarCm: p[1] || 0,
          tinggiCm: p[2] || 0,
          beratKg: p[3] || 0,
          tarifPerKg: p[4] || undefined,
          minKg: p[5] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'komplain': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template komplain khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatKomplain(komplainTemplate((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kontrak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kontrak freelance khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const f = (text || '').trim().split('|').map((s) => s.trim());
      // Field ke-6 bisa berupa dp% atau langsung tenggat (YYYY-MM-DD).
      const tanggalIdx = f.findIndex((s, i) => i >= 5 && /^\d{4}-\d{2}-\d{2}$/.test(s));
      const tenggat = tanggalIdx >= 0 ? f[tanggalIdx] : f[5];
      const dp = tanggalIdx > 5 ? f[5] : undefined;
      const hak = tanggalIdx >= 0 ? f[tanggalIdx + 1] : f[7];
      try {
        return reply(formatKontrak(kontrakFreelance({
          pekerja: f[0],
          pemberi: f[1],
          jenisPekerjaan: f[2],
          nilai: parseAngka(f[3]) ?? 0,
          termin: f[4] || undefined,
          dpPersen: dp ? parseAngka(dp) : undefined,
          tenggat: tenggat || '',
          hakCipta: hak || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'suratjalan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat jalan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [penerima, itemsRaw, pengirim, kendaraan] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatSuratJalan(suratJalan({
          penerima: penerima || '',
          items: (itemsRaw || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
            const [nama, qty] = s.split(':').map((x) => x.trim());
            return { nama, qty: parseAngka(qty) ?? 1 };
          }),
          pengirim: pengirim || undefined,
          kendaraan: kendaraan || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bazar': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist bazar khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatBazarChecklist(bazarChecklist({
          hariSisa: parseAngka(args[0]) ?? 0,
          jenis: args[1] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ramadan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender promo Ramadan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPromoRamadan(promoRamadan({ jenisUsaha: (text || '').trim() || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bundling': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator bundling khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [itemsRaw, diskon, ongkir, gratis] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatBundling(bundlingHitung({
          items: (itemsRaw || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
            const [nama, harga] = s.split(':').map((x) => x.trim());
            return { nama, harga: parseAngka(harga) ?? 0 };
          }),
          diskonPersen: diskon ? parseAngka(diskon) : undefined,
          ongkir: ongkir ? parseAngka(ongkir) : undefined,
          gratisOngkir: gratis ? /gratis|ya|true/i.test(gratis) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'retur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat retur khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'catat') {
          const [produk, jumlah, alasan, tindakan] = args.slice(1).join(' ').split(':').map((s) => s.trim());
          const r = returCatat(m.chat, {
            produk,
            jumlah: parseAngka(jumlah) ?? 1,
            alasan: alasan || 'lain',
            tindakan: tindakan || 'ganti',
          });
          return reply(`↩️ Retur \`${r.ref}\` — *${r.produk}* × ${r.jumlah} (${r.alasan} → ${r.tindakan})`);
        }
        if (sub === 'hapus') {
          return reply(returHapus(m.chat, args[1] || '') ? 'Retur dihapus.' : 'Tidak ditemukan.');
        }
        const r = returRekap(m.chat);
        if (!r.jumlahCatatan) return reply('Belum ada retur.\nCatat: .retur catat <produk>:<jumlah>:<alasan>:<tindakan>');
        return reply(
          `↩️ *Rekap retur*\n◉ Catatan: ${r.jumlahCatatan} · unit: ${r.totalUnit}\n` +
            `◉ Per alasan: ${Object.entries(r.perAlasan).map(([k, v]) => `${k} ${v}`).join(', ')}\n` +
            `◉ Per tindakan: ${Object.entries(r.perTindakan).map(([k, v]) => `${k} ${v}`).join(', ')}${r.produkTerbanyak ? `\n◉ Terbanyak: ${r.produkTerbanyak}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ADMINISTRASI & SURAT =================
    case 'kuasa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat kuasa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [pemberi, penerima, urusan, tanggal] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(suratKuasa({
          pemberi: { nama: pemberi || '' },
          penerima: { nama: penerima || '' },
          urusan: urusan || '',
          tanggal: tanggal || undefined,
        }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'izinsekolah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat izin sekolah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'sakit') {
          return reply(suratSakitCetak({
            nama: args[1] || '',
            hariSakit: parseAngka(args[2]) ?? 0,
            diagnosa: args[3] || undefined,
            dokter: args[4] || undefined,
          }));
        }
        const [namaSiswa, kelas, tanggal, alasan, orangTua] = args.slice(1).join(' ').split('|').map((s) => s.trim());
        return reply(suratIzinSekolah({
          jenis: sub || 'izin',
          namaSiswa: namaSiswa || '',
          kelas: kelas || '',
          tanggal: tanggal || '',
          alasan: alasan || '',
          orangTua: orangTua || '',
        }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'nosurat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Nomor surat otomatis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'list') return reply(formatNosurat(nomorList(m.chat, args[1] ? parseAngka(args[1]) : undefined)));
        if (sub === 'reset') {
          return reply(nomorReset(m.chat, parseAngka(args[1]) ?? 0) ? `Counter surat ${args[1]} direset.` : 'Tidak ada counter untuk tahun itu.');
        }
        if (sub) {
          const r = nomorSurat(m.chat, { kode: sub });
          return reply(`🔢 Nomor surat: \`${r.nomor}\``);
        }
        return reply('Format: .nosurat <SK|RT|UND|LPJ> · .nosurat list [tahun]');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'arsip': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Arsip dokumen khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const kategori = args[1] || 'lain';
          const judul = args.slice(2).join(' ');
          const r = arsipTambah(m.chat, { judul, kategori });
          return reply(`🗂️ Diarsipkan \`${r.id}\` [${r.kategori}] — ${r.judul}`);
        }
        if (sub === 'cari') return reply(formatArsip(arsipCari(m.chat, args[1] || '')));
        if (sub === 'hapus') {
          return reply(arsipHapus(m.chat, args[1] || '') ? 'Arsip dihapus.' : 'Tidak ditemukan.');
        }
        const kategori = ['surat', 'keuangan', 'keanggotaan', 'kegiatan', 'lain'].includes(sub) ? sub : null;
        const list = arsipByKategori(m.chat, kategori || 'lain');
        return reply(list.length ? formatArsip(list) : 'Arsip kosong untuk kategori itu.\nAdd: .arsip add <kategori> <judul>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'resign': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Surat pengunduran diri khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, jabatan, perusahaan, tanggalEfektif, alasan, admin] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(suratResign({
          nama: nama || '',
          jabatan: jabatan || '',
          perusahaan: perusahaan || '',
          tanggalEfektif: tanggalEfektif || '',
          alasan: alasan || undefined,
          admin: admin || undefined,
        }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hadirpdf': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Daftar hadir PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const judul = args[0] || '';
      const tanggal = args[1] || '';
      const peserta = args.slice(2).join(' ').split(';').map((s) => s.trim()).filter(Boolean);
      if (!judul || !tanggal || !peserta.length) {
        return reply('Format: .hadirpdf <judul> <tanggal> <nama1;nama2;...>\nContoh: .hadirpdf Rapat Bulanan 2027-01-10 Budi;Sari;Andi');
      }
      try {
        const pdf = await daftarHadirPdf({ judul, tanggal, peserta });
        await sock.sendMessage(
          m.chat,
          { document: Buffer.from(pdf), fileName: `hadir-${Date.now()}.pdf`, mimetype: 'application/pdf', contextInfo: styleContext() },
          { quoted: m },
        );
        return reply(`📋 Daftar hadir ${peserta.length} peserta terkirim.`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'beritaacara': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Berita acara khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nomor, judul, hari, tanggal, tempat, pesertaRaw, hasilRaw] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(beritaAcara({
          nomor: nomor || '',
          judul: judul || '',
          hari: hari || '',
          tanggal: tanggal || '',
          tempat: tempat || '',
          peserta: (pesertaRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
          hasil: (hasilRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'klasifikasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kode klasifikasi arsip khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (isi === 'list') return reply(formatKlasifikasi(klasifikasiList()));
        if (isi.startsWith('usul')) {
          const r = usulKode(isi.replace(/^usul\s*/i, ''));
          return reply(`🗃️ Usulan kode untuk "${r.kata}": *${r.kode} — ${r.uraian}*`);
        }
        return reply(formatKlasifikasi(klasifikasiCari(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'inv': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat invoice khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const r = invoiceAdd(m.chat, {
            pelanggan: args[1] || '',
            jumlah: parseAngka(args[2]) ?? 0,
            jatuhTempo: args[3] || '',
            catatan: args[4] || undefined,
          });
          return reply(`🧾 *Invoice \`${r.id}\`* — ${r.pelanggan} · Rp ${r.jumlah.toLocaleString('id-ID')} · tempo ${r.jatuhTempo}`);
        }
        if (sub === 'lunas') {
          const r = invoiceLunas(m.chat, args[1] || '');
          return reply(`✅ Invoice \`${r.id}\` (${r.pelanggan}) lunas.`);
        }
        if (sub === 'rekap') {
          const r = invoiceRekap(m.chat);
          return reply(
            `🧾 *Rekap invoice*\n◉ Tertagih : Rp ${r.totalTertagih.toLocaleString('id-ID')} (${r.jumlahAktif} aktif)\n◉ Terlambat: Rp ${r.totalTerlambat.toLocaleString('id-ID')} (${r.jumlahTerlambat})\n◉ Lunas    : ${r.jumlahLunas}`,
          );
        }
        const list = invoiceList(m.chat);
        return reply(list.length ? formatInvoice(list) : 'Tidak ada invoice aktif.\nAdd: .inv add <pelanggan> <jumlah> <YYYY-MM-DD>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'memo': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Memo internal khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [dari, kepada, perihal, isiRaw] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(memoInternal({
          dari: dari || '',
          kepada: kepada || '',
          perihal: perihal || '',
          isi: (isiRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dinas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist perjalanan dinas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'biaya') {
          const b = dinasBiaya({
            hari: parseAngka(args[1]) ?? 0,
            hotelPerMalam: parseAngka(args[2]) ?? 0,
            uangHarian: args[3] ? parseAngka(args[3]) : undefined,
            transport: args[4] ? parseAngka(args[4]) : undefined,
          });
          return reply(
            `🚗 *Biaya dinas* (${b.hari} hari)\n◉ Hotel: Rp ${b.biayaHotel.toLocaleString('id-ID')}\n◉ Uang harian: Rp ${b.biayaHarian.toLocaleString('id-ID')}\n◉ Transport: Rp ${b.biayaTransport.toLocaleString('id-ID')}\n◉ *Total: Rp ${b.total.toLocaleString('id-ID')}*`,
          );
        }
        return reply(dinasChecklist({ tujuan: args[1] || args[0] || '', hari: parseAngka(args[2] || args[1]) ?? 0 }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= DEVKIT 2 =================
    case 'transpose': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Transposer chord khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const m1 = (text || '').trim().match(/^([\s\S]+?)\s+([+-]?\d{1,2})\s*(naik|turun)?$/i);
      if (!m1) return reply('Format: .transpose <lirik+dengan chord> <semitone> [naik|turun]\nContoh: .transpose C G Am F 2 naik');
      try {
        const semi = parseAngka(m1[2]) ?? 0;
        const hasil = transposeChord(m1[1], semi, { naik: m1[3] ? /naik/i.test(m1[3]) : undefined });
        return reply(`🎸 *Transpose ${semi > 0 ? '+' : ''}${semi}*\n\`\`\`\n${hasil}\n\`\`\`\nChord: ${chordList(hasil).join(', ')}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'srt': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .srt <teks biasa → SRT> atau .srt <isi SRT → teks polos>\nDeteksi otomatis dari tanda -->.');
      try {
        if (isi.includes('-->')) {
          return reply(`📝 *SRT → teks*\n${srtKeTeks(isi)}`);
        }
        const durasiMatch = isi.match(/\s(\d{1,2})\s*$/);
        const durasi = durasiMatch ? parseAngka(durasiMatch[1]) : undefined;
        const teks = durasiMatch ? isi.replace(/\s\d{1,2}\s*$/, '') : isi;
        return reply(`📝 *Teks → SRT*\n\`\`\`\n${teksKeSrt(teks, { durasiDetik: durasi })}\n\`\`\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jschema': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Validator JSON Schema khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const parts2 = (text || '').trim().split(/\n\s*\n/);
      try {
        const data = JSON.parse(parts2[0]);
        const schema = JSON.parse(parts2[1] || '{}');
        const r = jsonValidate(data, schema);
        return reply(
          r.valid
            ? '✅ Data valid sesuai schema.'
            : `❌ Tidak valid:\n${r.errors.map((e) => `◉ ${e}`).join('\n')}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}\n\nFormat: blok 1 JSON data, blok 2 JSON schema (pisahkan baris kosong).`);
      }
    }

    case 'regextest': {
      const isi = (text || '').trim();
      try {
        if (!isi) return reply('Format: .regextest <nama> [teks]\nContoh: .regextest email · .regextest email budi@mail.com');
        const spasi = isi.indexOf(' ');
        const nama = spasi === -1 ? isi : isi.slice(0, spasi);
        const teks = spasi === -1 ? '' : isi.slice(spasi + 1);
        if (!teks) {
          const r = regexCari(nama);
          return reply(`🔍 *${r.nama}*\n◉ Regex: \`${r.regex}\`\n◉ Contoh: ${r.contoh}\n◉ ${r.arti}`);
        }
        const r = regexTes(nama, teks);
        return reply(r.match ? `✅ Cocok${r.cocok ? `: ${r.cocok}` : ''}` : `❌ Tidak cocok${r.groups ? `\n${JSON.stringify(r.groups)}` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sql': {
      if (!isPremium) {
        await alert.premiumAlert(
          'SQL formatter khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .sql <query>');
      try {
        return reply(`🗄️ *SQL*\n\`\`\`\n${sqlFormat(isi)}\n\`\`\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ua': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .ua <user-agent string>');
      const r = uaParse(isi);
      return reply(
        `🖥️ *User-Agent*\n◉ Browser: ${r.browser}${r.versi ? ` ${r.versi}` : ''}\n◉ OS: ${r.os}\n◉ Perangkat: ${r.perangkat}${r.bot ? '\n◉ 🤖 Bot terdeteksi' : ''}`,
      );
    }

    case 'kontras': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek kontras WCAG khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [c1, c2] = (text || '').trim().split(/\s+/);
      if (!c1 || !c2) return reply('Format: .kontras <hex1> <hex2>\nContoh: .kontras #000000 #ffffff');
      try {
        const r = kontrasWCAG(c1, c2);
        return reply(
          `🎨 *Kontras ${c1} vs ${c2}*\n◉ Rasio: ${r.rasio}:1 (${r.level})\n◉ Teks normal: ${r.lulusTeksNormal ? '✅ lulus' : '❌ gagal'} · Teks besar: ${r.lulusTeksBesar ? '✅ lulus' : '❌ gagal'}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dummy': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator dummy data khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const jumlah = parseAngka(args[0] || '') || 5;
      const fields = args[1] ? args[1].split(',').map((s) => s.trim()).filter(Boolean) : undefined;
      try {
        const rows = dummyData({ jumlah, fields });
        return reply(`🧪 *${rows.length} data dummy*\n\`\`\`\n${JSON.stringify(rows, null, 1).slice(0, 1500)}\n\`\`\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'grafik': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Grafik ASCII khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const dataRaw = (args[0] || '').split(',').map((s) => parseAngka(s) ?? 0).filter((n) => n >= 0);
      if (!dataRaw.length) return reply('Format: .grafik <angka,angka,...> [tinggi 6-20]\nContoh: .grafik 3,7,2,9,5');
      try {
        const tinggi = args[1] ? parseAngka(args[1]) : undefined;
        return reply(`📊 *Grafik*\n\`\`\`\n${grafikAscii({ data: dataRaw, tinggi })}\n\`\`\`\nSparkline: ${sparkline(dataRaw)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'mock': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Mock API khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const path = args[0] || '';
      const fields = args.slice(1).join(' ').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
        const [tipe, nama] = s.split(':').map((x) => x.trim());
        return { nama: nama || tipe, tipe: tipe };
      });
      try {
        const r = mockResponse({ path, fields });
        return reply(`🧪 *Mock ${path}*\n\`\`\`\n${JSON.stringify(r.body, null, 1).slice(0, 1200)}\n\`\`\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ORGANISASI & KERJA TIM =================
    case 'pitch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Outline pitch deck khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [usaha, masalah, solusi, target, model] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(formatPitchDeck(pitchDeck({ usaha, masalah, solusi, target: target || undefined, model: model || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'swot': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Analisis SWOT khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      const isi = args.slice(1).join(' ');
      try {
        if (sub === 'mulai') {
          const s = swotMulai(m.chat);
          return reply(`📊 *SWOT* — langkah 1/4: ${s.topik.label}\n${s.topik.petunjuk}\n\nJawab: .swot jawab <teks>`);
        }
        if (sub === 'status') {
          const s = swotStatus(m.chat);
          return reply(s ? formatSwotStatus(s) : 'Tidak ada wizard SWOT. Mulai: .swot mulai');
        }
        if (sub === 'jawab' || sub) {
          const r = /** @type {Record<string, any>} */ (swotJawab(m.chat, sub === 'jawab' ? isi : `${sub} ${isi}`.trim()));
          if (r.selesai) return reply(formatSwotHasil(r));
          return reply(`📊 Tercatat. Lanjut ${r.topik.label}:\n${r.topik.petunjuk}\n\n.swot jawab <teks>`);
        }
        return reply('Format: .swot mulai · .swot jawab <teks> · .swot status');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Buku kas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'masuk' || sub === 'keluar') {
          const r = kasCatat(m.chat, { jenis: sub, jumlah: parseAngka(args[1]) ?? 0, keterangan: args.slice(2).join(' ') });
          return reply(`💰 *Kas ${r.jenis}* Rp ${r.jumlah.toLocaleString('id-ID')} — ${r.keterangan}\nID: \`${r.id}\``);
        }
        if (sub === 'saldo') return reply(formatKasSaldo(kasSaldo(m.chat)));
        if (sub === 'rekap') return reply(formatKasRekap(kasRekap(m.chat, { rentang: args[1] || undefined })));
        return reply('Format: .kas masuk|keluar <jumlah> <ket> · .kas saldo · .kas rekap [7|30|semua]');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'formulirpdf': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Formulir PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [acara, tanggal, penyelenggara, ...fields] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        const pdf = await formulirPdf({ namaAcara: acara || '', fields, tanggal: tanggal || undefined, penyelenggara: penyelenggara || undefined });
        await sock.sendMessage(
          m.chat,
          { document: Buffer.from(pdf), fileName: `formulir-${Date.now()}.pdf`, mimetype: 'application/pdf', contextInfo: styleContext() },
          { quoted: m },
        );
        return reply(`📝 Formulir ${fields.length} kolom terkirim.`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'notulen': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Notulen rapat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'lihat') return reply(formatNotulen(notulenLihat(m.chat, args[1] || '')));
        if (sub === 'terakhir') return reply(formatNotulen(notulenTerakhir(m.chat)));
        const [topik, pesertaRaw, poinRaw, tindakRaw] = (text || '').trim().split('|').map((s) => s.trim());
        const r = notulenCatat(m.chat, {
          topik: topik || '',
          peserta: (pesertaRaw || '').split(',').map((s) => s.trim()).filter(Boolean),
          poin: (poinRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
          tindakLanjut: (tindakRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        });
        return reply(formatNotulen(r));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tugas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tugas tim khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const [judul, penanggung, deadline, prioritas] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = tugasAdd(m.chat, {
            judul,
            penanggung: penanggung || '',
            deadline: deadline || undefined,
            prioritas: prioritas || undefined,
          });
          return reply(`📌 *Tugas ${r.id}* — ${r.judul}\n◉ PIC: ${r.penanggung} · prioritas ${r.prioritas}${r.deadline ? `\n◉ Deadline: ${r.deadline}` : ''}`);
        }
        if (sub === 'selesai') {
          const r = tugasSelesai(m.chat, args[1] || '');
          return reply(`✅ Tugas \`${r.id}\` (${r.judul}) selesai.`);
        }
        if (sub === 'telat') return reply(formatTugas(tugasTerlambat(m.chat)));
        const filter = { penanggung: args[1] || undefined, prioritas: args[2] || undefined };
        return reply(formatTugas(tugasList(m.chat, filter)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'prioritas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Prioritas tugas khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatPrioritas(prioritasRingkas(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'lpj': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Template LPJ khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [namaKegiatan, tanggal, masukRaw, keluarRaw, capaianRaw, kendalaRaw] = (text || '').trim().split('|').map((s) => s.trim());
      const parseAnggaran = (raw) => (raw || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
        const [nama, nilai] = s.split(':').map((x) => x.trim());
        return { nama, nilai: parseAngka(nilai) ?? 0 };
      });
      try {
        return reply(formatLpj(lpjTemplate({
          namaKegiatan,
          tanggal: tanggal || '',
          anggaran: (masukRaw || keluarRaw)
            ? { masuk: parseAnggaran(masukRaw), keluar: parseAnggaran(keluarRaw) }
            : undefined,
          capaian: (capaianRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
          kendala: (kendalaRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= GAME GRUP LAIN =================
    case 'bahasa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak kata daerah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'baru') {
          const s = kataDaerahMulai(m.chat);
          return reply(`🗣️ *Tebak kata daerah* (${s.bahasa})\nArtinya: *${s.arti}*\nKata daerahnya? Nyawa: ${'❤️'.repeat(s.nyawa)}\nJawab: .bahasa <kata>`);
        }
        if (isi === 'batal') {
          const b = kataDaerahBatal(m.chat);
          return reply(b ? `Dibatalkan — katanya: *${b.kata}* (${b.bahasa})` : 'Tidak ada ronde.');
        }
        const r = kataDaerahJawab(m.chat, isi);
        if (r.benar) return reply(`🎉 *BENAR!* ${r.kata} = ${r.arti} (${r.bahasa})\n\nRonde baru: .bahasa`);
        if (r.selesai) return reply(`💀 Nyawa habis.\nKata: *${r.kata}* (${r.bahasa}) = ${r.arti}\n\nBalas dendam: .kata`);
        return reply(`❌ Salah! Nyawa ${'❤️'.repeat(r.nyawa || 0)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hewan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak hewan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'baru') {
          const s = hewanMulai(m.chat);
          return reply(`🐾 *Tebak hewan* (petunjuk 1/${s.totalPetunjuk})\n${s.petunjuk}\nNyawa: ${'❤️'.repeat(s.nyawa)}\nJawab: .hewan <nama>`);
        }
        if (isi === 'batal') {
          const b = hewanBatal(m.chat);
          return reply(b ? `Dibatalkan — hewannya: *${b.hewan}*` : 'Tidak ada ronde.');
        }
        const r = hewanJawab(m.chat, isi);
        if (r.benar) return reply(`🎉 *BENAR!* Hewannya: ${r.hewan}\n\nRonde baru: .hewan`);
        if (r.selesai) return reply(`💀 Nyawa habis.\nHewannya: *${r.hewan}*\n\nBalas dendam: .hewan`);
        return reply(`❌ Salah! Nyawa ${'❤️'.repeat(r.nyawa || 0)}\nPetunjuk ${r.petunjukKe}:\n${r.petunjuk}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'liga': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Liga musiman khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'mulai') {
          const l = ligaMulai(m.chat, { nama: args[1] || undefined, hari: args[2] ? (parseAngka(args[2]) || undefined) : undefined });
          return reply(`🏆 *Liga ${l.nama} dimulai* (${l.hari} hari)\nCatat: .liga catat <nomor> <poin>`);
        }
        if (sub === 'catat') {
          const nomor = parseAngka(args[1]) ?? 0;
          const r = ligaCatat(m.chat, nomor, parseAngka(args[2]) ?? 0);
          return reply(`⭐ Pemain ${r.nomor}: ${r.poin > 0 ? '+' : ''}${r.poin} → total ${r.total}`);
        }
        if (sub === 'top') {
          const rows = ligaTop(m.chat, args[1] ? (parseAngka(args[1]) || 10) : 10);
          return reply(rows.length ? `🏆 *Leaderboard*\n${rows.map((r, i) => `◉ ${i + 1}. ${r.nomor} — ${r.poin} poin (${r.main}x main)`).join('\n')}` : 'Belum ada poin.');
        }
        if (sub === 'akhiri') {
          const r = ligaAkhiri(m.chat);
          return reply(`🏁 *Liga ${r.nama} selesai!*\n🥇 Juara: ${r.juara} (${r.poin} poin)\n\nMusim baru: .liga mulai`);
        }
        return reply(ligaStatus(m.chat) || 'Tidak ada liga. Mulai: .liga mulai');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'streak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Streak harian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'top') {
          const rows = streakTop(m.chat, args[1] ? (parseAngka(args[1]) || 10) : 10);
          return reply(rows.length ? `🔥 *Streak terpanjang*\n${rows.map((r, i) => `◉ ${i + 1}. ${r.nomor} — ${r.streak} hari`).join('\n')}` : 'Belum ada streak.');
        }
        const nomor = args[0]
          ? (parseAngka(args[0]) || 0)
          : (Number((m.sender || ctx.sender || '').replace(/[^0-9]/g, '').slice(-1)) || 1);
        const r = streakCatat(m.chat, nomor);
        return reply(`🔥 ${r.nomor}: streak *${r.streak} hari* (maks ${r.maks})${r.lanjut ? '' : '\nStreak baru dimulai!'}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'skor': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Papan skor khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'set') {
          const r = skorSet(m.chat, args[1] || '', (args[2] || '').replace(/[^0-9]/g, ''), parseAngka(args[3]) ?? 0);
          return reply(`🎯 ${sub}: ${r.nomor} → ${r.skor}`);
        }
        if (sub === 'reset') {
          skorReset(m.chat, args[1] || undefined);
          return reply('🗑️ Skor direset.');
        }
        const game = sub === 'top' ? (args[1] || '') : sub;
        const n = sub === 'top' ? args[2] : args[1];
        const rows = skorTop(m.chat, game, n ? (parseAngka(n) || 10) : 10);
        return reply(rows.length ? `🎯 *Skor ${sub}*\n${rows.map((r, i) => `◉ ${i + 1}. ${r.nomor} — ${r.skor}`).join('\n')}` : `Belum ada skor. Set: .skor set <game> <nomor> <skor>`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'catur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Teka-teki catur khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'baru') {
          const s = caturMulai(m.chat);
          return reply(`♟️ *Mate in 1* — ${s.deskripsi}\n\n${s.diagram}\n\nJawab (notasi e2e4): .catur <langkah>`);
        }
        if (isi === 'batal') {
          const b = caturBatal(m.chat);
          return reply(b ? `Dibatalkan — solusinya: ${b.solusi}` : 'Tidak ada teka-teki.');
        }
        const r = caturJawab(m.chat, isi);
        if (r.benar) return reply(`🎉 *Skakmat!* Langkah: ${r.solusi}\n\nTeka-teki baru: .catur`);
        return reply(`❌ Bukan itu. Percobaan ${r.percobaan}/2${r.percobaan === 0 ? `\nSolusinya: ${r.solusi}` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'duel': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Duel kuis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'status') return reply(duelStatus(m.chat) || 'Tidak ada duel. Mulai: .duel 1 2');
        if (sub === 'batal') return reply(duelBatal(m.chat) ? 'Duel dibatalkan.' : 'Tidak ada duel.');
        if (/^[1-9]\d{0,2}$/.test(sub) && args[1] && /^[1-9]\d{0,2}$/.test(args[1])) {
          const d = duelMulai(m.chat, Number(sub), Number(args[1]));
          duelSlot.set(m.chat, {
            [String(m.sender || ctx.sender || '')]: Number(sub),
            [String(args[2] || 'lawan')]: Number(args[1]),
          });
          return reply(`⚔️ *Duel kuis dimulai!* Pemain ${d.pemain[0]} vs ${d.pemain[1]}\n${d.total} soal · jawab .duel <A-D>\n\nSoal 1: ${d.soal.tanya}`);
        }
        const slot = duelSlot.get(m.chat)?.[String(m.sender || ctx.sender || '')] || 1;
        const r = duelJawab(m.chat, slot, sub);
        if (r.selesai) {
          return reply(`🏁 *Duel selesai!*\n${r.pemenang ? `🏆 Pemenang: ${r.pemenang}` : '🤝 Seri!'}\nSkor: ${r.skorA} vs ${r.skorB}`);
        }
        return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: ${r.jawabanBenar}`} Skor ${r.skorA}-${r.skorB}\nSoal ${r.soal ? `${r.soal.nomor}/${r.soal.total}` : '?'}: ${r.soal ? r.soal.tanya : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ISLAM PRAKTIK =================
    case 'islamkuis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis islami khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const kategori = ['tajwid', 'fiqih'].includes((args[0] || '').toLowerCase()) ? args[0].toLowerCase() : undefined;
      const jumlah = kategori ? (args[1] ? parseAngka(args[1]) : undefined) : (args[0] ? parseAngka(args[0]) : undefined);
      try {
        if ((args[0] || '') === 'batal') return reply(islamKuisBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        const t = islamKuis(m.chat, { kategori, jumlah });
        return reply(formatIslamKuis(t));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jawabislam': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis islami khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .jawabislam <A-D>');
      try {
        const r = islamKuisJawab(m.chat, isi);
        if (!r) return reply('Tidak ada kuis aktif. Mulai: .islamkuis');
        if (r.pesan && r.selesai) return reply(formatIslamKuisHasil(r));
        return reply(
          `${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\nSkor: ${r.skor.tajwid || 0} tajwid · ${r.skor.fiqih || 0} fiqih\n${r.berikut ? formatIslamKuis(r.berikut) : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'catatpuasa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tracker puasa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'rekap') {
          const tahun = args[1] ? parseAngka(args[1]) : undefined;
          const total = args[2] ? parseAngka(args[2]) : undefined;
          return reply(formatPuasaRekap(puasaRekap(id, { tahun, totalQadhaWajib: total })));
        }
        if (sub === 'hapus') {
          return reply(puasaHapus(id, args[1] || '') ? 'Catatan puasa dihapus.' : 'Tidak ditemukan.');
        }
        const jenis = sub || 'sunnah';
        const r = puasaCatat(id, { jenis, tanggal: args[1] || undefined, keterangan: args[2] || undefined });
        return reply(`🌙 *Puasa ${r.jenis}* ${r.tanggal} tercatat!\nID: \`${r.id}\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kurban': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pembagian kurban khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const jenis = (args[1] || 'sapi').toLowerCase();
      try {
        return reply(formatKurbanBagi(kurbanBagi({
          beratKg: parseAngka(args[0]) ?? 0,
          pembagian: jenis,
          jumlahSapi: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sunnah': {
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'list') return reply(`🕌 Sholat sunnah:\n◉ ${sunnahList().join('\n◉ ')}\n\nContoh: .sunnah dhuha`);
        return reply(formatSunnahCara(sunnahCara(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'mahfudzot': {
      const isi = (text || '').trim();
      try {
        if (isi === 'list') return reply(`📜 Mahfudzot:\n◉ ${mahfudzotList().map((m, i) => `${i + 1}. ${m}`).join('\n◉ ')}`);
        if (/^\d+$/.test(isi)) return reply(formatMahfudzot(mahfudzot(Number(isi))));
        return reply(formatMahfudzot(mahfudzot()));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'makhraj': {
      const isi = (text || '').trim();
      try {
        if (['halqi', 'lisan', 'syafatan', 'nasal'].includes(isi)) {
          return reply(formatMakhrajKelompok(makhrajKelompok(isi)));
        }
        if (!isi) return reply('Format: .makhraj <huruf (ba|ب)> · .makhraj halqi|lisan|syafatan|nasal');
        return reply(formatMakhrajHuruf(makhrajHuruf(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KESEHATAN HARIAN =================
    case 'logmakan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log makanan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'lihat') {
          const h = logHari(id);
          return reply(h ? formatLogHari(h) : 'Belum ada catatan hari ini.\nLog: .logmakan <makanan> <kalori>');
        }
        if (sub === 'bersih') {
          const r = logBersih(id);
          return reply(`🗑️ ${r.dihapus} catatan hari ini dihapus.`);
        }
        const toks = args;
        const kalori = toks.length >= 2 ? (parseAngka(toks.at(-1) || '') || 0) : 0;
        const nama = toks.length >= 2 ? toks.slice(0, -1).join(' ') : (toks[0] || '');
        const r = logMakan(id, { makanan: nama, kalori });
        const h = logHari(id);
        return reply(`🍽️ *${r.makanan}* (${r.kalori} kkal) dicatat.\nTotal hari ini: ${h ? `${h.total} kkal (${h.jumlah} catatan)` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'lemak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator lemak tubuh khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatLemak(lemakPinggang({
          jenisKelamin: args[0] || '',
          pinggangCm: parseAngka(args[1]) ?? 0,
          leherCm: parseAngka(args[2]) ?? 0,
          tinggiCm: parseAngka(args[3]) ?? 0,
          pinggulCm: args[4] ? parseAngka(args[4]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'diabetes': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Skor risiko diabetes khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatDiabetes(risikoDiabetes({
          umur: parseAngka(args[0]) ?? 0,
          bmi: parseAngka(args[1]) ?? 0,
          riwayatKeluarga: args[2] || undefined,
          hipertensi: args[3] || undefined,
          aktifFisik: args[4] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'senam': {
      const konteks = (args[0] || '').toLowerCase();
      try {
        if (!konteks || konteks === 'pagi') return reply(formatPeregangan(senamPagi()));
        return reply(formatPeregangan(peregangan(konteks)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'olahraga2': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal olahraga mingguan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        return reply(formatJadwalOlahraga(jadwalOlahraga({
          hariAktif: parseAngka(args[0]) ?? 0,
          jenis: args[1] || undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sleeplog': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Sleep log khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'rata') {
          const r = tidurRata(id);
          return reply(r ? formatTidurRata(r) : 'Belum ada catatan tidur.\nCatat: .sleeplog <jamTidur> <jamBangun>');
        }
        return reply(formatTidurCatat(tidurCatat(id, { jamTidur: args[0] || '', jamBangun: args[1] || '' })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'mpasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Panduan MPASI khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '') === 'prinsip') {
          return reply(`🍼 *7 prinsip MPASI*\n${mpasiPrinsip().map((p, i) => `${i + 1}. ${p}`).join('\n')}`);
        }
        return reply(formatMpasi(mpasiJadwal(parseAngka(args[0]) ?? 0)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ISLAM FIQIH =================
    case 'fiqih': {
      const isi = (text || '').trim();
      try {
        const hasil = fiqihCari(isi);
        return reply(
          `📖 *Istilah fiqih*\n${hasil.map((h) => `◉ *${h.istilah}* — ${h.arti}${h.contoh ? `\n  ${h.contoh}` : ''}`).join('\n')}\n\n_Rujuk ulama/ustadz untuk detail._`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'haji': {
      const jenis = (text || '').trim().toLowerCase();
      try {
        return reply(formatHaji(hajiTataCara(jenis || 'umrah')));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'manasik': {
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'list') return reply(`🕋 Fase manasik:\n◉ ${manasikList().join('\n◉ ')}\n\nContoh: .manasik talbiyah`);
        return reply(formatManasik(manasikFase(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'wird': {
      const waktu = (text || '').trim().toLowerCase();
      try {
        if (!waktu || waktu === 'acak') return reply(formatDzikirSatuWaktu(dzikirAcak()));
        return reply(formatDzikirWaktu(dzikirHarian(waktu)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'juzamma': {
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'list') return reply(`📖 Juz Amma (37 surah):\n${juzAmmaList().map((s) => `◉ ${s}`).join('\n')}\n\nContoh: .juzamma 78 · .juzamma an-nas`);
        return reply(formatJuzAmma(juzAmma(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tajwid': {
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'list') return reply(`📖 Hukum tajwid:\n◉ ${tajwidList().join('\n◉ ')}\n\nBelajar kuis: .tajwid mulai`);
        if (isi === 'mulai') return reply(formatTajwidSoal(tajwidKuis(m.chat)));
        if (isi === 'batal') return reply(tajwidBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        if (isi === 'status') return reply(tajwidStatus(m.chat) || 'Tidak ada kuis aktif.');
        if (/^[abc]$|^[123]$/i.test(isi)) {
          const r = tajwidJawab(m.chat, isi);
          if (!r || 'error' in r) return reply('Tidak ada kuis aktif. Mulai: .tajwid mulai');
          if (r.pesan && r.selesai) return reply(`${r.pesan}`);
          const rr = /** @type {Record<string, any>} */ (r);
          return reply(`${rr.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${rr.jawabanBenar}*`}${rr.penjelasan ? `\n💡 ${rr.penjelasan}` : ''}\n${rr.berikut ? formatTajwidSoal(rr.berikut) : ''}`);
        }
        return reply(formatTajwid(tajwidPelajari(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= PELAJARAN & SAINS =================
    case 'ujian': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan ujian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(ujianBatal(m.chat) ? 'Ujian dibatalkan.' : 'Tidak ada ujian aktif.');
        if (/^[a-d]$|^[1-4]$/.test(isi)) {
          const j = ujianJawab(m.chat, isi);
          if (j && !('error' in j)) {
            const r = /** @type {Record<string, any>} */ (j);
            if (r.pesan && r.selesai) return reply(`${r.pesan}`);
            return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.berikut ? formatUjianSoal(r.berikut) : ''}`);
          }
          const t = ujianMulai(m.chat, { jumlah: 5 });
          return reply(formatUjianSoal(t));
        }
        if (!isi) {
          const t = ujianMulai(m.chat, { jumlah: 5 });
          return reply(formatUjianSoal(t));
        }
        const p = isi.split(/\s+/);
        const jumlah = /^\d+$/.test(p.at(-1) || '') ? p.pop() : undefined;
        const mapel = p.length >= 2 ? p.pop() : undefined;
        const jenjang = p[0] || undefined;
        const t = ujianMulai(m.chat, { jenjang, mapel, jumlah: jumlah ? parseAngka(jumlah) ?? 5 : 5 });
        return reply(formatUjianSoal(t));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rumus': {
      const isi = (text || '').trim();
      try {
        if (!isi) return reply(`📐 Rumus tersedia:\n${rumusMatList()}\n\nContoh: .rumus lingkaran`);
        return reply(formatRumusMat(rumusMat(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'fisika': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Fisika khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      try {
        if (!isi) return reply(`⚛️ Rumus fisika:\n${fisikaRumusList()}\n\nHitung: .fisika hitung kecepatan s=100 t=2`);
        if (isi.startsWith('hitung')) {
          const body = isi.replace(/^hitung\s*/i, '');
          const jenis = body.split(/\s+/)[0];
          const data = {};
          for (const m of body.matchAll(/([a-zA-ZΔ]+)\s*=\s*([\d.,]+)/g)) {
            data[m[1]] = parseAngka(m[2]) ?? 0;
          }
          return reply(formatFisikaHitung(fisikaHitung(jenis, data)));
        }
        return reply(formatFisikaRumus(fisikaRumus(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'unsur': {
      const isi = (text || '').trim();
      try {
        if (/^\d+$/.test(isi)) return reply(formatUnsur(unsurNomor(parseAngka(isi) ?? 0)));
        return reply(formatUnsur(unsurCari(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'planet': {
      const isi = (text || '').trim();
      try {
        if (!isi) return reply(`${planetList()}\n\nContoh: .planet bumi`);
        return reply(formatPlanet(planetInfo(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sejarahid': {
      const isi = (text || '').trim();
      try {
        if (isi.includes('-')) {
          const [dari, sampai] = isi.split('-').map((s) => parseAngka(s) ?? 0);
          const daftar = sejarahIDRentang(dari, sampai);
          return reply(
            `🏛️ *Sejarah Indonesia ${dari}-${sampai}*\n${daftar.map((e) => `◉ ${e.tahun} — ${e.peristiwa}`).join('\n')}`,
          );
        }
        const h = sejarahID(isi ? parseAngka(isi) ?? undefined : undefined);
        return reply(h ? formatSejarahID(h) : `Tidak ada peristiwa dekat tahun ${isi}. Coba rentang: .sejarahid 1942-1949`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sejarahdunia': {
      const isi = (text || '').trim();
      try {
        if (isi.includes('-') && !isi.startsWith('-')) {
          const [dari, sampai] = isi.split('-').map((s) => parseAngka(s) ?? 0);
          const daftar = sejarahDuniaRentang(dari, sampai);
          return reply(
            `🌍 *Sejarah dunia ${dari}-${sampai}*\n${daftar.map((e) => `◉ ${e.tahun} — ${e.peristiwa}`).join('\n')}`,
          );
        }
        const h = sejarahDunia(isi ? parseAngka(isi) ?? undefined : undefined);
        return reply(h ? formatSejarahDunia(h) : `Tidak ada peristiwa dekat tahun ${isi}. Contoh: .sejarahdunia 1945`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= EDUKASI & BAHASA =================
    case 'kbi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis tata bahasa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(kbiBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        const t = kbiMulai(m.chat, { jumlah: /^\d+$/.test(isi) ? parseAngka(isi) ?? 5 : 5 });
        return reply(formatKbiSoal(t));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jawabkbi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis tata bahasa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = kbiJawab(m.chat, (text || '').trim());
      if (!r || 'error' in r) return reply('Tidak ada kuis aktif. Mulai: .kbi');
      const rr = /** @type {Record<string, any>} */ (r);
      if (rr.pesan) return reply(`${rr.pesan}`);
      return reply(`${rr.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${rr.jawabanBenar}*`}\n${rr.berikut ? formatKbiSoal(rr.berikut) : ''}`);
    }

    case 'latihaksara': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan aksara Jawa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(aksaraBatal(m.chat) ? 'Latihan dibatalkan.' : 'Tidak ada latihan aktif.');
        const t = aksaraLatihan(m.chat);
        return reply(formatAksaraSoal(t));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jawabaksara': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan aksara Jawa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = aksaraJawab(m.chat, (text || '').trim());
      if (!r || 'error' in r) return reply('Tidak ada latihan aktif. Mulai: .latihaksara');
      const rr = /** @type {Record<string, any>} */ (r);
      if (rr.pesan) return reply(`${rr.pesan}`);
      return reply(`${rr.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${rr.jawabanBenar}*`}\n${rr.berikut ? formatAksaraSoal(rr.berikut) : ''}`);
    }

    case 'kamujawa': {
      const isi = (text || '').trim();
      try {
        const e = kamusJawa(isi);
        return reply(formatEntriKamus(e, 'Jawa'));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kamussunda': {
      const isi = (text || '').trim();
      try {
        const e = kamusSunda(isi);
        return reply(formatEntriKamus(e, 'Sunda'));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kamudll': {
      const isi = (text || '').trim();
      try {
        if (!isi) {
          const list = kamusDaerahLainList();
          return reply(`📚 Kamus daerah lain:\n${list.map((l) => `◉ ${l.label} — ${l.jumlah} kata`).join('\n')}\n\nContoh: .kamudll minang makan`);
        }
        const [bahasa, ...kata] = isi.split(/\s+/);
        const e = kamusDaerahLain(bahasa, kata.join(' '));
        return reply(formatEntriDaerah(e));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'peribahasa2': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis peribahasa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(peribahasaBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        const t = peribahasaKuis(m.chat, { jumlah: /^\d+$/.test(isi) ? parseAngka(isi) ?? 5 : 5 });
        return reply(formatPeribahasaSoal(t));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jawabperibahasa': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis peribahasa khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = peribahasaJawab(m.chat, (text || '').trim());
      if (!r || 'error' in r) return reply('Tidak ada kuis aktif. Mulai: .peribahasa2');
      const rr = /** @type {Record<string, any>} */ (r);
      if (rr.pesan) return reply(`${rr.pesan}`);
      return reply(`${rr.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${rr.jawabanBenar}*`}\n${rr.berikut ? formatPeribahasaSoal(rr.berikut) : ''}`);
    }

    case 'olim': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Latihan olimpiade MTK khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(olimBatal(m.chat) ? 'Latihan dibatalkan.' : 'Tidak ada latihan aktif.');
        if (['sd', 'smp', 'campur'].includes(isi)) {
          const t = olimMulai(m.chat, { level: isi });
          return reply(formatOlimSoal(t));
        }
        const r = olimJawab(m.chat, isi);
        if (!r || 'error' in r) return reply('Tidak ada latihan aktif atau jawaban bukan angka. Mulai: .olim sd');
        const rr = /** @type {Record<string, any>} */ (r);
        if (rr.pesan) return reply(`${rr.pesan}`);
        return reply(`${rr.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${rr.jawabanBenar}*`}\n${rr.berikut ? formatOlimSoal(rr.berikut) : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= BUDAYA & TEKS KREATIF =================
    case 'provinsi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis ibu kota provinsi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(ibukotaBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        if (/^[abc]$/i.test(isi)) {
          const r = ibukotaJawab(m.chat, isi);
          if (!r) return reply('Tidak ada kuis aktif. Mulai: .provinsi');
          const rr = /** @type {Record<string, any>} */ (r);
          if (rr.selesai) return reply(`${rr.pesan || '🏁 Kuis selesai!'}`);
          return reply(`${rr.benar ? '✅ Benar!' : `❌ Salah! Ibu kota ${rr.provinsi}: *${rr.jawabanBenar}*`}\n${rr.berikutnya ? formatIbukotaSoal(rr.berikutnya) : ''}`);
        }
        const t = ibukotaKuis(m.chat, { jumlah: /^\d+$/.test(isi) ? parseAngka(isi) ?? 10 : 10 });
        return reply(formatIbukotaSoal(t));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'slang': {
      const isi = (text || '').trim();
      try {
        const r = slangCari(isi);
        return reply(
          `💬 *${r.slang}*\n◉ Arti: ${r.arti}${r.contoh ? `\n◉ Contoh: ${r.contoh}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'gaya': {
      const p = (text || '').trim().split(/\s+/);
      const gaya = (p[0] || '').toLowerCase();
      const teks = p.slice(1).join(' ');
      if (!teks || !['santai', 'formal'].includes(gaya)) {
        return reply('Format: .gaya <santai|formal> <teks>\nContoh: .gaya santai Saya ingin menyampaikan bahwa pemberitahuan ini telah diterima');
      }
      try {
        return reply(`💬 *${gaya === 'santai' ? 'Santai' : 'Formal'}*\n${ubahGaya(teks, gaya)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'fabel': {
      const isi = (text || '').trim().split(/\s+/);
      try {
        const r = fabelBuat({ tokoh: isi[0] || undefined, pelajaran: isi.slice(1).join(' ') || undefined });
        return reply(`📖 *${r.cerita}*\n\n🌟 *Moril:* ${r.moril}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tts': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Teka-teki silang khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (!isi || isi === 'baru') {
          const r = /** @type {Record<string, any>} */ (ttsMulai(m.chat));
          return reply(r.pesan || r.diagram || 'TTS siap. Jawab: .tts <no> <jawaban>');
        }
        if (isi === 'status') {
          const s = /** @type {Record<string, any>} */ (ttsStatus(m.chat) || {});
          return reply(s.pesan || `🧩 TTS ${s.selesai ? 'selesai' : 'berjalan'}: ${s.terjawab ?? 0}/${s.total ?? 0} terjawab.`);
        }
        if (isi === 'batal') return reply(ttsBatal(m.chat) ? 'TTS dibatalkan.' : 'Tidak ada TTS aktif.');
        const spasi = isi.indexOf(' ');
        const no = parseAngka(spasi === -1 ? isi : isi.slice(0, spasi)) ?? 0;
        const jawaban = spasi === -1 ? '' : isi.slice(spasi + 1).trim();
        if (!no || !jawaban) return reply('Format: .tts <no petunjuk> <jawaban>\nStatus: .tts status');
        const r = /** @type {Record<string, any>} */ (ttsJawab(m.chat, no, jawaban));
        if (r.selesai) return reply(`🎉 *TTS selesai — menang!*\n${r.pesan || ''}`);
        return reply(`${r.benar ? '✅ Benar!' : '❌ Belum tepat.'}${r.pesan ? `\n${r.pesan}` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jadwalpel': {
      const mapel = (args[0] || '').split(',').map((s) => s.trim()).filter(Boolean);
      try {
        return reply(formatJadwalSekolah(jadwalSekolah({
          mapel,
          hariSekolah: args[1] ? parseAngka(args[1]) : undefined,
          jamPerHari: args[2] ? parseAngka(args[2]) : undefined,
        })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'adat': {
      const daerah = (text || '').trim();
      try {
        return reply(formatAdatLengkap(adatLengkap(daerah)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rumahadat': {
      const daerah = (text || '').trim();
      try {
        return reply(formatAdat(adatRumah(daerah)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tradisi': {
      const isi = (text || '').trim();
      try {
        if (!isi || isi === 'acak') return reply(formatTradisi(tradisiAcak()));
        return reply(formatTradisi(tradisiInfo(isi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= DEVKIT WEB & ENCODE =================
    case 'metaseo': {
      const [judul, deskripsi, url = '', gambar = ''] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(metaSeoBuat({ judul, deskripsi, url: url || undefined, gambar: gambar || undefined }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .metaseo <judul> | <deskripsi> | [url] | [gambar]`);
      }
    }

    case 'gambarcek': {
      if (!/image/.test(mime)) return reply('Reply/kirim gambar dengan caption .gambarcek');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await gambarCek(media);
        const rek = r.rekomendasi.length ? `\n${r.rekomendasi.map((s) => `◉ ${s}`).join('\n')}` : '';
        return reply(
          `🖼️ *Cek Gambar Web*\n◉ Format: ${r.format}\n◉ Dimensi: ${r.lebar}×${r.tinggi}\n` +
            `◉ Ukuran: ${(r.byte / 1024).toFixed(1)} KB${rek}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'gambaroptim': {
      if (!/image/.test(mime)) return reply('Reply/kirim gambar dengan caption .gambaroptim');
      try {
        const media = await downloadMedia(sock, quoted);
        const out = await gambarOptim(media);
        await sock.sendMessage(
          m.chat,
          { image: out, caption: '🗜️ Hasil optimasi WebP', contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'svg2png': {
      const svg = (text || '').trim() || String(quoted?.text || '').trim();
      if (!svg) return reply('Kirim/tulis SVG: .svg2png <svg xml>');
      try {
        const png = await svgKePng(svg);
        await sock.sendMessage(
          m.chat,
          { image: png, caption: '🔄 SVG → PNG', contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'mermaid': {
      const jenis = (args[0] || '').toLowerCase();
      const spec = args.slice(1).join(' ');
      try {
        const daftar = spec.split(',').map((s) => s.trim()).filter(Boolean);
        return reply('```\n' + mermaidBuat(jenis, daftar) + '\n```');
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .mermaid <flow|sequence|pie> <spec koma-terpisah>`);
      }
    }

    case 'telpon': {
      const isi = (text || '').trim();
      try {
        const r = telponFormat(isi);
        if (!r.valid) return reply(`❌ Nomor tidak valid: ${r.alasan}`);
        return reply(
          `📱 *${r.e164}*\n◉ Negara: ${r.negara} (+${r.kodeNegara})\n◉ Format nasional: ${r.nasional}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'lorem': {
      const n = parseAngka(args[0] || '') ?? 1;
      const kalimat = parseAngka(args[1] || '') ?? 4;
      try {
        return reply(loremBuat({ paragraf: n, kalimatPerParagraf: kalimat }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'terbilang': {
      const isi = (text || '').replace(/[rp.]/gi, '').trim();
      try {
        return reply(angkaTerbilang(parseAngka(isi) ?? NaN));
      } catch (err) {
        return reply(`❌ ${err.message}\nContoh: .terbilang 1500000`);
      }
    }

    case 'terbilangrp': {
      const isi = (text || '').replace(/[rp.]/gi, '').trim();
      try {
        return reply(terbilangRupiah(parseAngka(isi) ?? NaN));
      } catch (err) {
        return reply(`❌ ${err.message}\nContoh: .terbilangrp 1500000`);
      }
    }

    case 'romawi': {
      const isi = (text || '').trim().toUpperCase();
      try {
        if (/^\d+$/.test(isi)) return reply(`${isi} → *${angkaKeRomawi(parseAngka(isi) ?? 0)}*`);
        return reply(`${isi} → *${romawiKeAngka(isi)}*`);
      } catch (err) {
        return reply(`❌ ${err.message}\nContoh: .romawi 2026 · .romawi MMXXVI`);
      }
    }

    case 'b32': {
      const mode = (args[0] || '').toLowerCase();
      const isi = args.slice(1).join(' ');
      try {
        if (mode === 'enc') return reply(`🔐 Base32: \`${base32Encode(isi, { padding: false })}\``);
        if (mode === 'dec') return reply(`🔓 Base32: \`${base32Decode(isi)}\``);
        return reply('Format: .b32 <enc|dec> <teks>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'b58': {
      const mode = (args[0] || '').toLowerCase();
      const isi = args.slice(1).join(' ');
      try {
        if (mode === 'enc') return reply(`🔐 Base58: \`${base58Encode(isi)}\``);
        if (mode === 'dec') return reply(`🔓 Base58: \`${base58Decode(isi)}\``);
        return reply('Format: .b58 <enc|dec> <teks>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rot13': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .rot13 <teks>');
      return reply(`🔁 ROT13: \`${rot13Encode(isi)}\``);
    }

    case 'envkit': {
      const stack = (args[0] || '').toLowerCase();
      try {
        return reply(`⚙️ Contoh .env untuk *${stack}*:\n${envTemplate(stack)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= TRIP & RUMAH HIJAU =================
    case 'galon': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator galon khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = galonKalk({
        jumlahOrang: parseAngka(args[0] || '') ?? 0,
        hari: parseAngka(args[1] || '') ?? 7,
      });
      return reply(r.teks);
    }

    case 'lpg': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator LPG khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = lpgKalk({ jumlahOrang: parseAngka(args[0] || '') ?? 4 });
      return reply(r.teks);
    }

    case 'travel': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jurnal perjalanan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [kota, rating, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = tripJurnalTambah(id, {
            kota: kota || '',
            rating: parseAngka(rating || '') ?? 3,
            catatan: catatan.join('|') || undefined,
          });
          return reply(`✍️ Jurnal *${r.kota}* (${r.rating}/5) tersimpan.`);
        }
        if (sub === 'rekap') return reply(formatTripJurnalRekap(tripJurnalRekap(id)));
        if (sub === 'hapus') {
          const r = tripJurnalHapus(id, args[1] || '');
          return reply(`🗑️ Entri #${r.dihapus.id} dihapus. Sisa ${r.sisa} catatan.`);
        }
        const daftar = tripJurnalList(id);
        if (!daftar.length) return reply('Jurnal masih kosong. Tambah: .travel tambah <kota> | <rating 1-5>');
        return reply(formatTripJurnalList(daftar));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jurnal tambah <kota> | <rating> | [catatan]`);
      }
    }

    case 'tempuh': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Estimasi waktu tempuh khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = waktuTempuh({
          km: parseAngka(args[0] || '') ?? 0,
          kecepatan: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
          berangkat: args[2] || undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tempuh <km> [kecepatan] [jam berangkat]`);
      }
    }

    case 'visa': {
      try {
        return reply(visaPanduan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bandara': {
      try {
        return reply(bandaraPanduan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hujan': {
      const jenis = (args[0] || 'motor').toLowerCase();
      try {
        return reply(berkendaraHujan(jenis).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'evakuasi': {
      try {
        return reply(evakuasiPanduan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'listrikhemat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator listrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = listrikHemat({
          perangkat: args[0] || 'perangkat',
          watt: parseAngka(args[1] || '') ?? 0,
          jamPerHari: parseAngka(args[2] || '') ?? 1,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .listrikhemat <perangkat> <watt> <jam/hari>`);
      }
    }

    case 'listrikbanding': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Banding listrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const daftar = (text || '').split(',').map((s) => {
          const [perangkat, watt, jam] = s.trim().split(/[:|]/);
          return { perangkat, watt: parseAngka(watt || '') ?? 0, jamPerHari: parseAngka(jam || '') ?? 1 };
        });
        const r = listrikBanding(daftar);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .listrikbanding AC:900:8, kulkas:100:24`);
      }
    }

    case 'kompos': {
      try {
        return reply(komposPanduan((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'daurulang': {
      try {
        return reply(daurUlangInfo((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hijau': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tantangan aksi hijau khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'mulai') {
          const r = /** @type {Record<string, any>} */ (hijauMulai(id, args.slice(1).join(' ')));
          return reply(`🌱 *${r.label}* dimulai — target ${r.targetHari} hari.\n${r.deskripsi || ''}\n\nCekin tiap hari: .hijau cekin`);
        }
        if (sub === 'cekin') return reply(hijauCekin(id).teks);
        if (sub === 'hapus') {
          hijauHapus(id);
          return reply('🗑️ Tantangan dihapus. Mulai lagi: .hijau mulai <nama>');
        }
        return reply(formatHijauStatus(hijauStatus(id)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hijau mulai <plastik|transport|listrik|kompos|tumbler>`);
      }
    }

    case 'anakchecklist': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Checklist perjalanan anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = anakChecklist({
          usiaAnak: parseAngka(args[0] || '') ?? 5,
          hari: parseAngka(args[1] || '') ?? 3,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .anakchecklist <usia anak> <jumlah hari>`);
      }
    }

    // ================= GAME TEBAK 3 =================
    case 'tebakmakanan':
    case 'tebakprofesi':
    case 'tebakfilm':
    case 'tebaklogo':
    case 'tebakhewan':
    case 'tebakkabkota':
    case 'tebakcampur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Game tebak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const petaGame = {
        tebakmakanan: { mulai: makananMulai, jawab: makananJawab, batal: makananBatal, format: formatMakananSoal, perintah: '.tebakmakanan' },
        tebakprofesi: { mulai: profesiMulai, jawab: profesiJawab, batal: profesiBatal, format: formatProfesiSoal, perintah: '.tebakprofesi' },
        tebakfilm: { mulai: filmMulai, jawab: filmJawab, batal: filmBatal, format: formatFilmSoal, perintah: '.tebakfilm' },
        tebaklogo: { mulai: logoMulai, jawab: logoJawab, batal: logoBatal, format: formatLogoSoal, perintah: '.tebaklogo' },
        tebakhewan: { mulai: hewan3Mulai, jawab: hewan3Jawab, batal: hewan3Batal, format: formatHewan3Soal, perintah: '.tebakhewan' },
        tebakkabkota: { mulai: kabkotaMulai, jawab: kabkotaJawab, batal: kabkotaBatal, format: formatKabkotaSoal, perintah: '.tebakkabkota' },
        tebakcampur: { mulai: campurMulai, jawab: campurJawab, batal: campurBatal, format: formatCampurSoal, perintah: '.tebakcampur' },
      };
      return game3McqRoute(m, reply, text, petaGame[command]);
    }

    case 'tebaktahun': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak tahun khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(tahunBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        if (/^\d{4}$/.test(isi)) {
          const r = /** @type {Record<string, any>} */ (tahunJawab(m.chat, parseAngka(isi) ?? 0));
          if (!r) return reply('Tidak ada game aktif. Mulai: .tebaktahun');
          if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Tahun: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Selesai!'}`);
          return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Tahun: *${r.jawabanBenar}*`}\n\n${formatTahunSoal(r.berikutnya)}`);
        }
        return reply(formatTahunSoal(tahunMulai(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'higherlower': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak angka khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(angkaBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        const tebakan = parseAngka(isi);
        if (!Number.isFinite(tebakan)) {
          const r = angkaMulai(m.chat);
          return reply(`${r.pesan}\n_Tebak: .higherlower <angka 1-100>_`);
        }
        const r = /** @type {Record<string, any>} */ (angkaTebak(m.chat, tebakan));
        if (!r) return reply('Tidak ada game aktif. Mulai: .higherlower');
        if (r.benar) return reply(`${r.pesan || `🎉 *Tebakan benar: ${r.target}*`}\n${r.hebat ? '🏆 Hebat — di bawah 8 percobaan!' : `${r.percobaan} percobaan.`}`);
        return reply(`📈 ${r.arah === 'lebih besar' ? 'Tebakanmu *terlalu kecil*' : 'Tebakanmu *terlalu besar*'}\nPercobaan: ${r.percobaan}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'anagram': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Anagram khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(anagramBatal(m.chat) ? 'Anagram dibatalkan.' : 'Tidak ada anagram aktif.');
        if (isi === 'skip') {
          const r = /** @type {Record<string, any>} */ (anagramSkip(m.chat));
          return reply(`⏭️ Kata dilewati. Anagram baru: *${r.huruf}*`);
        }
        if (!isi) {
          const r = anagramMulai(m.chat);
          return reply(`🔤 *Anagram ronde ${r.ronde}*\nSusun: *${r.huruf}*\nJawab: .anagram <kata> · Skip: .anagram skip`);
        }
        const r = /** @type {Record<string, any>} */ (anagramJawab(m.chat, isi));
        if (r.benar) return reply(`✅ *${isi}* benar!${r.selesai ? '\n🏁 Anagram selesai!' : ''}`);
        return reply(`❌ Belum tepat.${r.petunjuk ? `\n💡 Petunjuk: huruf pertama *${r.petunjuk}*` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'rantai': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Sambung kata khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(rantaiBatal(m.chat) ? 'Rantai kata dibatalkan.' : 'Tidak ada rantai aktif.');
        if (isi === 'skor') return reply(rantaiSkor(m.chat));
        if (!isi) {
          const r = rantaiMulai(m.chat);
          return reply(`🔗 *Sambung Kata*\nKata awal: *${r.kata}*\nSambung kata mulai huruf *${r.hurufAkhir}*\nContoh: .rantai ${r.kata.slice(0, 1) === r.hurufAkhir ? 'katabaru' : '…'}`);
        }
        const r = /** @type {Record<string, any>} */ (rantaiJawab(m.chat, m.sender, isi));
        return reply(`🔗 *${r.kata || isi}* → sambung huruf *${r.hurufAkhir}*${r.catatan ? `\n_${r.catatan}_` : ''}${r.skor ? ` · skor ${r.skor}` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dadu': {
      const n = parseAngka(args[0] || '') ?? 1;
      const sisi = parseAngka(args[1] || '') ?? 6;
      try {
        return reply(formatDadu(daduLempar(n, sisi)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'koin': {
      return reply(formatKoin(koinLempar()));
    }

    case 'whoami': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Who am I khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(whoamiBatal(m.chat) ? 'Who am I dibatalkan.' : 'Tidak ada game aktif.');
        if (isi === 'petunjuk') {
          const r = /** @type {Record<string, any>} */ (whoamiPetunjuk(m.chat));
          if (!r) return reply('Tidak ada game aktif. Mulai: .whoami');
          if (r.habis) return reply(`🔚 Petunjuk habis! Tokohnya: *${r.nama}*`);
          return reply(`💡 Petunjuk ${r.petunjukKe}/${r.totalPetunjuk}: ${r.petunjuk}`);
        }
        if (!isi) {
          const r = whoamiMulai(m.chat);
          return reply(`🕵️ *Who am I?* (petunjuk ${r.petunjukKe}/${r.totalPetunjuk})\n${r.petunjuk}\n\nJawab: .whoami <nama> · Petunjuk: .whoami petunjuk`);
        }
        const r = /** @type {Record<string, any>} */ (whoamiJawab(m.chat, isi));
        if (r.benar) return reply(`🎉 Benar! Tokohnya *${r.nama}*.${r.selesai ? ' 🏁' : ''}`);
        return reply(`❌ Bukan ${isi}. Coba lagi atau .whoami petunjuk`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= DEVKIT GENERATOR =================
    case 'gitignore': {
      try {
        return reply(`📁 .gitignore untuk *${(text || '').trim()}*:\n${gitignoreBuat((text || '').trim())}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'dockerfile': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      if (!isi) return reply('Kirim/reply isi package.json: .dockerfile <json>');
      try {
        return reply(dockerfileBuat(isi));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'curl': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      if (!isi) return reply('Format: .curl <perintah curl>  (awali dengan "node curl ..." untuk target node)');
      try {
        let target = 'fetch';
        let sumber = isi;
        const mTarget = isi.match(/^(fetch|node)\s+(.*)$/is);
        if (mTarget) {
          target = mTarget[1];
          sumber = mTarget[2];
        }
        return reply(`🔄 curl → ${target}:\n${curlKonvert(sumber, /** @type {'fetch'|'node'} */ (target))}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'robots': {
      const disallow = args.filter((a) => !a.includes('=')).map((a) => (a.startsWith('/') ? a : `/${a.replace(/^\/+/, '')}`));
      const sitemapArg = args.find((a) => a.startsWith('sitemap='));
      try {
        return reply(
          `🤖 robots.txt:\n${robotsBuat({
            disallow,
            sitemap: sitemapArg ? sitemapArg.slice(8) : undefined,
          })}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .robots <path1,path2> [sitemap=https://...]`);
      }
    }

    case 'sitemap': {
      const urls = (text || '').split(/[\s,]+/).filter((s) => s.startsWith('http'));
      try {
        return reply(`🗺️ sitemap.xml:\n${sitemapBuat(urls)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'htmlcek': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      if (!isi) return reply('Kirim/reply HTML: .htmlcek <html>');
      const r = htmlCek(isi);
      return reply(`${r.valid ? '✅ HTML valid' : `⚠️ ${r.masalah.length} masalah`}\n${r.masalah.join('\n')}`);
    }

    case 'csscek': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      if (!isi) return reply('Kirim/reply CSS: .csscek <css>');
      const r = cssCek(isi);
      return reply(`${r.valid ? '✅ CSS valid' : `⚠️ ${r.masalah.length} masalah`}\n${r.masalah.join('\n')}`);
    }

    case 'json2ts': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      if (!isi) return reply('Format: .json2ts <json> [NamaInterface]');
      try {
        const nama = args.length && /^[A-Za-z_]\w*$/.test(args[args.length - 1]) ? args[args.length - 1] : 'Hasil';
        const jsonIsi = nama === 'Hasil' ? isi : isi.slice(0, isi.lastIndexOf(args[args.length - 1])).trim();
        return reply(`🧩 ${jsonKeTs(jsonIsi, nama)}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'json2qs': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .json2qs <json>');
      try {
        return reply(`🔗 \`${jsonKeQs(JSON.parse(isi))}\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'qs2json': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .qs2json <query string>');
      try {
        return reply(`🔓 \`${JSON.stringify(qsKeJson(isi))}\``);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'slug': {
      const isi = (text || '').trim();
      if (!isi) return reply('Format: .slug <teks> — hasil slug URL');
      return reply(`🐌 \`${slugBuat(isi)}\``);
    }

    case 'urlinfo': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      if (!isi) return reply('Format: .urlinfo <url>');
      try {
        const r = urlInspeksi(isi);
        const q = Object.entries(r.query || {}).map(([k, v]) => `◉ ${k} = ${v}`).join('\n');
        return reply(
          `🔍 *${isi.slice(0, 60)}*\n◉ Protokol: ${r.protokol}\n◉ Host: ${r.host} (domain: ${r.domain}.${r.tld})\n` +
            `◉ Port: ${r.port ?? 'default'}\n◉ Path: ${r.path || '/'}\n◉ Hash: ${r.hash || '-'}${q ? `\nQuery:\n${q}` : ''}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KEUANGAN SYARIAH =================
    case 'murabahah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator murabahah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = murabahahKalk({
          harga: parseAngka(args[0] || '') ?? 0,
          uangMuka: parseAngka(args[1] || '') ?? 0,
          marginPersen: parseAngka(args[2] || '') ?? 0,
          tenor: parseAngka(args[3] || '') ?? 12,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .murabahah <harga> <uang muka> <margin%> <tenor bulan>`);
      }
    }

    case 'mudharabah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simulasi mudharabah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = mudharabahSim({
          modal: parseAngka(args[0] || '') ?? 0,
          nisbahInvestorPersen: parseAngka(args[1] || '') ?? 0,
          laba: parseAngka(args[2] || '') ?? 0,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .mudharabah <modal> <nisbah investor %> <laba>`);
      }
    }

    case 'zakattani': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator zakat tani khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = zakatTani({
          jenis: (args[0] || 'padi').toLowerCase(),
          hasilPanenKg: parseAngka(args[1] || '') ?? 0,
          irigasi: (args[2] || 'hujan').toLowerCase(),
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .zakattani <padi|jagung|lainnya> <hasil kg> <hujan|biaya>`);
      }
    }

    case 'zakatternak': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator zakat ternak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = zakatTernak({ jenis: (args[0] || 'kambing').toLowerCase(), jumlah: parseAngka(args[1] || '') ?? 0 });
        return reply(r.teks || (r.wajib ? `Wajib zakat: ${r.jumlahZakat} ${r.jenisZakat}.` : `${r.ket}`));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .zakatternak <kambing|sapi|unta> <jumlah>`);
      }
    }

    case 'zakatku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat zakat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const catatan = args.slice(3).join(' ');
          const r = zakatCatat(id, {
            jenis: (args[1] || 'zakat').toLowerCase(),
            jumlahRupiah: parseAngka(args[2] || '') ?? 0,
            catatan: catatan || undefined,
          });
          return reply(`🕌 ${r.jenis} Rp ${Number(r.jumlahRupiah).toLocaleString('id-ID')} tercatat.`);
        }
        if (sub === 'hapus') {
          zakatHapus(id, args[1] || '');
          return reply('🗑️ Entri zakat dihapus.');
        }
        return reply(formatZakatRekap(zakatRekap(id, args[1] ? parseAngka(args[1]) : undefined)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .zakatku catat <zakat|sedekah|fidyah|fitrah> <nominal> | rekap [tahun] | hapus <id>`);
      }
    }

    case 'wasiat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator wasiat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = wasiatCek({
          harta: parseAngka(args[0] || '') ?? 0,
          wasiatRupiah: parseAngka(args[1] || '') ?? 0,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wasiat <total harta> <nominal wasiat>`);
      }
    }

    case 'qurban': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator qurban khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const ambil = (kunci, def) => {
          const i = args.indexOf(kunci);
          return i >= 0 && args[i + 1] ? parseAngka(args[i + 1]) ?? def : def;
        };
        const r = qurbanKalk({
          jumlahKambing: ambil('kambing', 0),
          jumlahSapi: ambil('sapi', 0),
          hargaKambing: ambil('hargakambing', undefined),
          hargaSapi: ambil('hargasapi', undefined),
          patunganOrangSapi: ambil('patungan', undefined),
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .qurban [kambing N] [sapi N] [hargakambing N] [hargasapi N] [patungan N]`);
      }
    }

    case 'sedekahku': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat sedekah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'progres').toLowerCase();
      try {
        if (sub === 'target') {
          sedekahTarget(id, parseAngka(args[1] || '') ?? 0);
          return reply(`🎯 Target sedekah bulan ini: Rp ${Number(parseAngka(args[1] || '') ?? 0).toLocaleString('id-ID')}`);
        }
        if (sub === 'catat') {
          const r = sedekahCatat(id, parseAngka(args[1] || '') ?? 0, args[2] || 'rutin');
          return reply(`🤲 Sedekah Rp ${Number(r.rupiah).toLocaleString('id-ID')} tercatat.`);
        }
        if (sub === 'hapus') {
          sedekahHapus(id, args[1] || '');
          return reply('🗑️ Entri sedekah dihapus.');
        }
        return reply(formatSedekahProgres(sedekahProgres(id)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sedekahku target <nominal> | catat <nominal> [rutin|jariyah|darurat] | hapus <id>`);
      }
    }

    case 'investsyariah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat investasi syariah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'rekap') return reply(formatInvestRekap(investSyariahRekap(id)));
        if (sub === 'hapus') {
          investSyariahHapus(id, args[1] || '');
          return reply('🗑️ Entri investasi dihapus.');
        }
        if (/^(sbn|emas|reksadana|sahamsyariah)$/.test(sub)) {
          investSyariahTambah(id, { instrumen: sub, nominal: parseAngka(args[1] || '') ?? 0 });
          return reply(`📈 ${sub} Rp ${Number(parseAngka(args[1] || '') ?? 0).toLocaleString('id-ID')} tercatat.`);
        }
        return reply('Format: .investsyariah <sbn|emas|reksadana|sahamsyariah> <nominal> | rekap | hapus <id>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ribacek': {
      return reply(ribaChecklist());
    }

    case 'tabungankuliah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator tabungan pendidikan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = pendidikanTabung({
          usiaAnak: parseAngka(args[0] || '') ?? 0,
          biayaTahunanSekarang: parseAngka(args[1] || '') ?? 0,
          usiaKuliah: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tabungankuliah <usia anak> <biaya kuliah/tahun> [usia kuliah]`);
      }
    }

    case 'nafkah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator nafkah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const penghasilan = parseAngka(args[0] || '') ?? 0;
        const komponen = args.slice(1).map((a) => {
          const [nama, persen] = a.split('=');
          return { nama, persen: parseAngka(persen || '') ?? 0 };
        });
        const r = nafkahKalk({ penghasilan, komponen });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nafkah <penghasilan> <makan=40> <tabungan=20> ...`);
      }
    }

    case 'biayasekolah': {
      try {
        const r = biayaSekolah({
          jenjang: (args[0] || 'sd').toLowerCase(),
          jenis: (args[1] || 'negeri').toLowerCase(),
          kota: (args[2] || 'provinsi').toLowerCase(),
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biayasekolah <tk|sd|smp|sma|sma-swasta> [negeri|swasta] [provinsi|ibu_kota]`);
      }
    }

    // ================= RUMAH TANGGA =================
    case 'perkakas': {
      try {
        return reply(perkakasInfo((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ukuranbaju': {
      const ambil = (kunci) => {
        const m = (text || '').match(new RegExp(`${kunci}[=:\\s]+([0-9.,]+)`, 'i'));
        return m ? parseAngka(m[1]) ?? 0 : 0;
      };
      try {
        return reply(ukuranBaju({
          lingkarDada: ambil('dada'),
          lingkarPinggang: ambil('pinggang'),
          lingkarPinggul: ambil('pinggul'),
          tinggi: ambil('tinggi'),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ukuranbaju dada=90 pinggang=75 pinggul=96 [tinggi=165]`);
      }
    }

    case 'jahitdasar':
      return reply(panduanJahitDasar().teks);

    case 'diy': {
      try {
        return reply(diyIde((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'listrikaman': {
      try {
        return reply(listrikPanduan((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'furnitur': {
      try {
        return reply(furniturTips((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tararuang': {
      return reply(tataRuang({
        jenisRumah: args[0] || undefined,
        anggaran: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
      }).teks);
    }

    case 'koleksi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Koleksi hobi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, kategori, kondisi, nilai] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = koleksiTambah(id, { nama, kategori, kondisi, nilaiRupiah: parseAngka(nilai || '') ?? 0 });
          return reply(`🧺 *${r.nama}* (${r.kategori}) tersimpan. Nilai: Rp ${Number(r.nilai).toLocaleString('id-ID')}`);
        }
        if (sub === 'rekap') return reply(koleksiRekap(id).teks);
        if (sub === 'hapus') {
          const r = koleksiHapus(id, args[1] || '');
          return reply(`🗑️ *${r.dihapus.nama}* dihapus. Sisa ${r.sisa} item.`);
        }
        const daftar = koleksiList(id);
        if (!daftar.length) return reply('Koleksi kosong. Tambah: .koleksi tambah <nama> | <kategori> | [kondisi] | [nilai Rp]');
        return reply(`🧺 *Koleksi (${daftar.length})*\n${daftar.map((r) => `◉ #${r.id} ${r.nama} — ${r.kategori}${r.nilai ? ` · Rp ${Number(r.nilai).toLocaleString('id-ID')}` : ''}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .koleksi tambah <nama> | <kategori> | [kondisi] | [nilai Rp]`);
      }
    }

    case 'tanamhias': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat tanaman hias khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || 'jatah').toLowerCase();
      try {
        if (sub === 'tambah') {
          const r = tanamTambah(m.chat, {
            nama: args[1] || '',
            intervalHari: parseAngka(args[2] || '') ?? 0,
            catatan: args.slice(3).join(' '),
          });
          return reply(`🌱 *${r.nama}* terdaftar — siram tiap ${r.intervalHari} hari. Mulai sekarang.`);
        }
        if (sub === 'siram') return reply(tanamSiram(m.chat, args[1] || '').teks);
        if (sub === 'hapus') {
          const r = tanamHapus(m.chat, args[1] || '');
          return reply(`🗑️ *${r.dihapus.nama}* dihapus. Sisa ${r.sisa} tanaman.`);
        }
        return reply(tanamJatuhTempo(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tanamhias tambah <nama> <interval hari> [catatan] | siram <nama> | hapus <nama>`);
      }
    }

    case 'alatmasak': {
      try {
        return reply(alatMasakResep((args[0] || '').toLowerCase(), args.slice(1).join(' ')).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .alatmasak <airfryer|ricecooker> [bahan]`);
      }
    }

    case 'panensimpan': {
      try {
        return reply(panenSimpan((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'resepsaya': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Buku resep pribadi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'cari').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, bahan, langkah] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          resepTambah(id, { nama, bahan, langkah });
          return reply(`📖 Resep *${nama}* tersimpan di buku resep.`);
        }
        if (sub === 'hapus') {
          const r = resepHapus(id, args[1] || '');
          return reply(`🗑️ Resep *${r.dihapus.nama}* dihapus. Sisa ${r.sisa}.`);
        }
        const cocok = resepCari(id, sub === 'cari' ? args.slice(1).join(' ') : args.slice(0).join(' '));
        return reply(cocok.map((r) => `📖 *${r.nama}*\n◉ Bahan: ${r.bahan}\n◉ Langkah: ${r.langkah}`).join('\n\n'));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resepsaya tambah <nama> | <bahan> | <langkah> | cari [kata] | hapus <nama>`);
      }
    }

    case 'jadwalbersih':
      return reply(jadwalBersih({
        jumlahPenghuni: parseAngka(args[0] || '') ?? undefined,
        luas: parseAngka(args[1] || '') ?? undefined,
      }).teks);

    case 'declutter': {
      try {
        return reply(declutterTips((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'panganaman': {
      try {
        return reply(panganAman((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= TOKO ONLINE 2 =================
    case 'domain': {
      try {
        return reply(domainIde((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .domain <kata kunci usaha>`);
      }
    }

    case 'roas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator ROAS khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = roasKalk({
          omzetIklan: parseAngka(args[0] || '') ?? 0,
          biayaIklan: parseAngka(args[1] || '') ?? 0,
          hppPersen: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
          targetRoaS: args[3] ? parseAngka(args[3]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .roas <omzet dari iklan> <biaya iklan> [hpp%] [target ROAS]`);
      }
    }

    case 'budgetiklan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator budget iklan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = biayaIklanKalk({
          targetOmzet: parseAngka(args[0] || '') ?? 0,
          roasTarget: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .budgetiklan <target omzet> [roas target]`);
      }
    }

    case 'biayapacking': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator packing khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = packingKalk({
          jumlahOrder: parseAngka(args[0] || '') ?? 0,
          biayaKemasanPerOrder: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
          labelPerOrder: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biayapacking <jumlah order> [kemasan/order] [label/order]`);
      }
    }

    case 'deskripsitoko': {
      const [nama, jenis, keunggulan] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(deskripsiTokoTemplate({
          namaToko: nama || '',
          jenisUsaha: jenis || undefined,
          keunggulan: (keunggulan || '').split(';').map((s) => s.trim()).filter(Boolean),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .deskripsitoko <nama toko> | <jenis usaha> | keunggulan1;keunggulan2`);
      }
    }

    case 'sk': {
      const [nama, kategori] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(syaratKetentuanBuat({ namaToko: nama || '', kategoriUsaha: kategori || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sk <nama toko> | [kategori usaha]`);
      }
    }

    case 'privasi': {
      try {
        return reply(privasiBuat({ namaToko: (text || '').trim() }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .privasi <nama toko>`);
      }
    }

    case 'luncur': {
      try {
        return reply(luncurChecklist((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .luncur [ebook|kursus|template|aplikasi]`);
      }
    }

    case 'hargalangganan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Perencana langganan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = langgananKalk({
          biayaBulanan: parseAngka(args[0] || '') ?? 0,
          targetMember: parseAngka(args[1] || '') ?? 0,
          diskonTahunanPersen: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargalangganan <biaya bulanan> <target member> [diskon tahunan %]`);
      }
    }

    case 'refund': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator refund khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = refundKalk({
          hargaBarang: parseAngka(args[0] || '') ?? 0,
          jenis: (args[1] || 'retur').toLowerCase(),
          penanggung: (args[2] || 'penjual').toLowerCase(),
          biayaKirim: args[3] ? parseAngka(args[3]) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .refund <harga barang> <retur|rusak|salah_kirim|dibatalkan> [penjual|pembeli] [ongkir]`);
      }
    }

    case 'followup': {
      try {
        const r = emailFollowup({
          produk: args[0] || '',
          harga: parseAngka(args[1] || '') ?? 0,
          namaPembeli: args.slice(2).join(' ') || undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .followup <produk> <harga> [nama pembeli]`);
      }
    }

    case 'liveselling': {
      try {
        const r = livesellingSkrip({
          produk: args[0] || '',
          harga: parseAngka(args[1] || '') ?? 0,
          stok: args[2] ? parseAngka(args[2]) ?? undefined : undefined,
          platform: args[3] || undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .liveselling <produk> <harga> [stok] [platform]`);
      }
    }

    case 'patuh':
      return reply(patuhChecklist().teks);

    case 'faqtemplate': {
      const [nama, jenis] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(faqTemplate({ namaToko: nama || '', jenisUsaha: jenis || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .faqtemplate <nama toko> | [jenis usaha]`);
      }
    }

    case 'afiliasi': {
      try {
        const r = afiliasiBuat({
          nama: args[0] || '',
          panjang: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
        });
        return reply(r.teks || `🏷️ Kode afiliasi: *${r.kode}*`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .afiliasi <nama> [panjang 4-12]`);
      }
    }

    case 'afiliasilink': {
      try {
        const r = afiliasiLink({ baseUrl: args[0] || '', kode: args[1] || '', produk: args.slice(2).join(' ') || undefined });
        return reply(r.teks || `🔗 ${r.url}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .afiliasilink <url toko> <kode> [produk]`);
      }
    }

    // ================= SEKOLAH & KULIAH (USER) =================
    case 'kartuujian': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kartu ujian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, nomor, kelas] = args.slice(0, 3);
      if (!nama || !nomor) return reply('Format: .kartuujian <nama> <nomor peserta> <kelas> | <tanggal1/jam1/mapel1; tanggal2/jam2/mapel2>');
      const jadwal = (args.slice(3).join(' ').split('|')[1] || '').split(';').map((s) => {
        const [tanggal, jam, mapel] = s.split('/').map((x) => x.trim());
        return { tanggal, jam, mapel };
      }).filter((j) => j.mapel);
      try {
        const r = await kartuUjianPdf({
          nama,
          nomorPeserta: nomor,
          kelas: kelas || '-',
          jadwal,
        });
        await sock.sendMessage(
          m.chat,
          { document: r.buffer, fileName: `Kartu-Ujian-${r.nama}.pdf`, mimetype: 'application/pdf', caption: `🎫 Kartu ujian ${r.nama}` },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'undanganwali': {
      try {
        const [sekolah, acara, tanggal, ...sisa] = (text || '').split('|').map((s) => s.trim());
        return reply(undanganWaliBuat({
          namaSekolah: sekolah || '',
          acara: acara || '',
          tanggal: tanggal || '',
          tempat: sisa[0] || '',
          namaSiswa: sisa[1] || undefined,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .undanganwali <nama sekolah> | <acara> | <tanggal> | <tempat> | [nama siswa]`);
      }
    }

    case 'rapor': {
      try {
        const bagian = (text || '').split('|').map((s) => s.trim());
        const nilaiPairs = (bagian[2] || '').split(';').map((s) => {
          const [mapel, angka] = s.split('=').map((x) => x.trim());
          return [mapel, parseAngka(angka || '') ?? 0];
        });
        const nilai = /** @type {Record<string, number>} */ (Object.fromEntries(nilaiPairs));
        return reply(raporBuat({ nama: bagian[0] || '', kelas: bagian[1] || '', nilai, waliKelas: bagian[3] || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .rapor <nama> | <kelas> | MTK=90;IPA=85 | [wali kelas]`);
      }
    }

    case 'proposal': {
      try {
        const [kegiatan, bidang, anggaran, tanggal] = (text || '').split('|').map((s) => s.trim());
        return reply(proposalSekolahBuat({
          namaKegiatan: kegiatan || '',
          bidang: bidang || undefined,
          anggaran: anggaran ? parseAngka(anggaran) ?? undefined : undefined,
          tanggal: tanggal || undefined,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .proposal <nama kegiatan> | [bidang] | [anggaran] | [tanggal]`);
      }
    }

    case 'ipk': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator IPK khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        if ((args[0] || '').toLowerCase() === 'sim') {
          const r = ipkSimulasi({
            ipkSekarang: parseAngka(args[1] || '') ?? 0,
            sksLulus: parseAngka(args[2] || '') ?? 0,
            sksTarget: parseAngka(args[3] || '') ?? 0,
            ipkTarget: parseAngka(args[4] || '') ?? 0,
          });
          return reply(r.teks);
        }
        const nilai = args.map((a) => {
          const [sks, angka] = a.split('=');
          return { sks: parseAngka(sks || '') ?? 0, angka };
        });
        return reply(ipkKalk({ nilai }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ipk <sks=angka> ... (mis. .ipk 3=A 4=AB) · .ipk sim <ipk> <sks lulus> <sks target> <ipk target>`);
      }
    }

    case 'kuliah': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal kuliah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'add') {
          const r = kuliahAdd(id, {
            hari: (args[1] || '').toLowerCase(),
            jamMulai: args[2] || '',
            jamSelesai: args[3] || '',
            mataKuliah: args[4] || '',
            ruang: args[5] || undefined,
          });
          return reply(`📚 *${r.mataKuliah}* — ${r.hari} ${r.jamMulai}-${r.jamSelesai}${r.ruang ? ` (${r.ruang})` : ''} tersimpan.`);
        }
        if (sub === 'hapus') {
          kuliahHapus(id, args[1] || '');
          return reply('🗑️ Slot kuliah dihapus.');
        }
        const daftar = kuliahList(id, sub === 'list' ? undefined : sub).items;
        if (!daftar.length) return reply('Belum ada jadwal kuliah. Tambah: .kuliah add <hari> <jam mulai> <jam selesai> <matkul> [ruang]');
        return reply(`📚 *Jadwal Kuliah*\n${daftar.map((r) => `◉ ${r.hari} ${r.jamMulai}-${r.jamSelesai}: ${r.mataKuliah}${r.ruang ? ` (${r.ruang})` : ''}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kuliah add <hari> <jam mulai> <jam selesai> <matkul> [ruang] | list [hari] | hapus <id>`);
      }
    }

    case 'ujiankul': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal UTS/UAS khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'add') {
          const r = ujianAdd(id, {
            mataKuliah: args[1] || '',
            tanggal: args[2] || '',
            jam: args[3] || '',
            jenis: (args[4] || 'UTS').toUpperCase(),
          });
          return reply(`📝 *${r.jenis} ${r.mataKuliah}* — ${r.tanggal} ${r.jam} tercatat.`);
        }
        if (sub === 'hapus') {
          ujianHapus(id, args[1] || '');
          return reply('🗑️ Jadwal ujian dihapus.');
        }
        const daftar = ujianList(id).items;
        if (!daftar.length) return reply('Belum ada jadwal ujian. Tambah: .ujiankul add <matkul> <YYYY-MM-DD> <jam> [UTS|UAS]');
        return reply(`📝 *Jadwal Ujian*\n${daftar.map((r) => `◉ ${r.tanggal} ${r.jam}: ${r.jenis} ${r.mataKuliah}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ujiankul add <matkul> <tanggal> <jam> [UTS|UAS] | list | hapus <id>`);
      }
    }

    case 'surataktif': {
      try {
        const [jenis, nama, nim, ...sisa] = (text || '').split('|').map((s) => s.trim());
        return reply(suratAktifBuat({
          jenis: (jenis || 'kampus').toLowerCase(),
          nama: nama || '',
          nim: nim || undefined,
          kelas: jenis.toLowerCase() === 'sekolah' ? nim || undefined : undefined,
          prodi: sisa[0] || undefined,
          keperluan: sisa[1] || sisa[0] || '',
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .surataktif <sekolah|kampus> | <nama> | <nis/nim> | <kelas/prodi> | <keperluan>`);
      }
    }

    case 'sastra': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis sastra khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(sastraBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        if (/^[abc]$|^[123]$/.test(isi)) {
          const r = /** @type {Record<string, any>} */ (sastraJawab(m.chat, isi));
          if (!r) return reply('Tidak ada kuis aktif. Mulai: .sastra');
          if (r.error) return reply(`❌ ${r.error}`);
          if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Kuis selesai!'}`);
          return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n\n${formatSastraSoal(r.berikutnya)}`);
        }
        return reply(formatSastraSoal(sastraMulai(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KELUARGA & KESEHATAN =================
    case 'lansia': {
      try {
        const r = lansiaPanduan((text || '').trim() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'obatlansia': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat obat lansia khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const r = obatTambah(id, { nama: args[1] || '', dosis: args[2] || undefined, jadwal: args[3] || 'pagi' });
          return reply(`💊 *${r.nama}* tersimpan — jadwal: ${r.jadwal}.`);
        }
        if (sub === 'minum') {
          const r = /** @type {Record<string, any>} */ (obatMinum(id, args[1] || '', (args[2] || '').toLowerCase()));
          return reply(`✅ ${r.obat} ditandai diminum sesi ${r.sesi}.`);
        }
        if (sub === 'hapus') {
          obatHapus(id, args[1] || '');
          return reply('🗑️ Obat dihapus dari pengingat.');
        }
        return reply(obatList(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .obatlansia tambah <nama> [dosis] <pagi,sore> | minum <nama> <sesi> | list | hapus <nama>`);
      }
    }

    case 'infeksi':
      return reply(infeksiLansiaPanduan().teks);

    case 'stimulasi': {
      try {
        return reply(stimulasiAud((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .stimulasi <0-1|1-2|2-3|3-4|4-5> (usia tahun)`);
      }
    }

    case 'imundewasa':
      return reply(imunisasiDewasa().teks);

    case 'gizihamil': {
      try {
        return reply(giziHamil(parseAngka(args[0] || '') ?? 1).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'anc': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat kontrol kehamilan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'jadwal').toLowerCase();
      try {
        if (sub === 'mulai') {
          const r = hamilMulai(id, args[1] || '');
          return reply(`🤰 Rekam kehamilan dimulai. HPHT ${r.hpht} — HPL ${r.hpl}.\nJadwal kontrol: .anc jadwal`);
        }
        if (sub === 'kontrol') {
          const r = /** @type {Record<string, any>} */ (hamilKontrol(id, args[1] || undefined));
          return reply(r.teks || `🩺 Kontrol ${r.kode ?? ''} tercatat.`);
        }
        if (sub === 'hapus') {
          hamilHapus(id);
          return reply('🗑️ Rekam kehamilan dihapus. Mulai lagi: .anc mulai <HPHT YYYY-MM-DD>');
        }
        return reply(hamilJadwal(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .anc mulai <HPHT YYYY-MM-DD> | jadwal | kontrol | hapus`);
      }
    }

    case 'persalinan':
      return reply(persalinanSiap().teks);

    case 'tumbuhkel': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log pertumbuhan anak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'log') {
          const r = /** @type {Record<string, any>} */ (tumbuhLog(id, {
            namaAnak: args[1] || '',
            usiaBulan: parseAngka(args[2] || '') ?? 0,
            tinggiCm: parseAngka(args[3] || '') ?? 0,
            beratKg: parseAngka(args[4] || '') ?? 0,
          }));
          return reply(`📏 *${r.namaAnak ?? args[1]}* — ${r.usiaBulan ?? args[2]} bln: ${r.tinggiCm ?? args[3]} cm / ${r.beratKg ?? args[4]} kg tercatat.`);
        }
        if (sub === 'hapus') {
          const r = /** @type {Record<string, any>} */ (tumbuhHapus(id, args[1] || '', args[2] ? parseAngka(args[2]) ?? undefined : undefined));
          return reply(`🗑️ Data ${r.namaAnak ?? args[1]} dihapus.`);
        }
        return reply(tumbuhStatus(id, args[1] || '').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tumbuhkel log <nama anak> <usia bulan> <tinggi cm> <berat kg> | status <nama> | hapus <nama>`);
      }
    }

    case 'pubertas': {
      try {
        return reply(pubertasPanduan((text || '').trim().toLowerCase() || 'putri').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pubertas <putra|putri>`);
      }
    }

    case 'screentime': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pengingat screen time khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'set') {
          const r = screenSet(id, { usiaAnak: parseAngka(args[1] || '') ?? 0, batasMenit: parseAngka(args[2] || '') ?? 0 });
          return reply(`⏰ Jatah layar: ${r.batasMenit} menit/hari untuk anak usia ${r.usiaAnak} tahun.`);
        }
        if (sub === 'log') {
          const r = /** @type {Record<string, any>} */ (screenLog(id, parseAngka(args[1] || '') ?? 0));
          return reply(`📱 ${r.menit} menit tercatat hari ini. ${r.sisa != null ? `Sisa jatah: ${r.sisa} menit.` : ''}`);
        }
        if (sub === 'hapus') {
          screenHapus(id);
          return reply('🗑️ Pengaturan screen time dihapus. Set lagi: .screentime set <usia> <batas menit>');
        }
        return reply(screenStatus(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .screentime set <usia anak> <batas menit> | log <menit> | status | hapus`);
      }
    }

    case 'tersedak': {
      try {
        return reply(tersedakP3k((text || '').trim().toLowerCase() || 'anak').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tersedak <balita|anak>`);
      }
    }

    case 'sekolahsiap': {
      try {
        return reply(sekolahSiapChecklist({
          jenjang: (args[0] || 'sd').toLowerCase(),
          kelas: args[1] ? parseAngka(args[1]) ?? undefined : undefined,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sekolahsiap <tk|sd|smp|sma> [kelas]`);
      }
    }

    case 'nifas': {
      try {
        return reply(nifasPanduan(parseAngka(args[0] || '') ?? 1).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nifas <minggu 1-6>`);
      }
    }

    case 'terapi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal terapi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const r = terapiTambah(id, {
            jenis: args[1] || '',
            hariPekan: args[2] || '',
            jam: args[3] || '',
            tempat: args[4] || undefined,
          });
          return reply(`🏥 *${r.jenis}* — ${r.hariPekan} ${r.jam}${r.tempat ? ` (${r.tempat})` : ''} tersimpan.`);
        }
        if (sub === 'selesai') {
          terapiSelesai(id, args[1] || '');
          return reply('✅ Sesi terapi ditandai selesai.');
        }
        if (sub === 'hapus') {
          terapiHapus(id, args[1] || '');
          return reply('🗑️ Jadwal terapi dihapus.');
        }
        return reply(terapiList(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .terapi tambah <jenis> <hari1,hari2> <jam> [tempat] | list | selesai <id> | hapus <id>`);
      }
    }

    case 'alergikel': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Catatan alergi & riwayat kesehatan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const r = alergiTambah(id, {
            namaAnggota: args[1] || '',
            alergen: args[2] || '',
            reaksi: args[3] || undefined,
            tingkat: (args[4] || 'ringan').toLowerCase(),
          });
          return reply(`⚠️ Alergi ${r.namaAnggota}: *${r.alergen}* (${r.tingkat}). Beritahu tenaga medis saat berobat.`);
        }
        if (sub === 'riwayat') {
          if ((args[1] || '').toLowerCase() === 'tambah') {
            riwayatTambah(id, { namaAnggota: args[2] || '', kondisi: args[3] || '', tahun: args[4] ? parseAngka(args[4]) ?? undefined : undefined });
            return reply('📋 Riwayat kesehatan tercatat.');
          }
          if ((args[1] || '').toLowerCase() === 'hapus') {
            riwayatHapus(id, args[2] || '');
            return reply('🗑️ Riwayat dihapus.');
          }
          return reply(riwayatList(id).teks);
        }
        if (sub === 'hapus') {
          alergiHapus(id, args[1] || '');
          return reply('🗑️ Catatan alergi dihapus.');
        }
        return reply(alergiList(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .alergikel tambah <nama> <alergen> [reaksi] [ringan|sedang|berat] | riwayat [tambah|hapus|list] | list | hapus <id>`);
      }
    }

    // ================= SASTRA & MENULIS =================
    case 'majas': {
      try {
        return reply(majasInfo((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'istilahsastra': {
      try {
        return reply(istilahSastra((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'haiku':
      return reply(haikuBuat({ tema: (text || '').trim().toLowerCase() || undefined }).teks);

    case 'senryu':
      return reply(senryuBuat().teks);

    case 'intrinsik': {
      const ambil = (kunci) => {
        const m = (text || '').match(new RegExp(`${kunci}[=:\\s]+([^\\n]+?)(?=\\s+(?:tokoh|latar|konflik|judul|tema|amanat)[=:\\s]|$)`, 'i'));
        return m ? m[1].trim() : '';
      };
      try {
        return reply(intrinsikAnalisis({
          judul: ambil('judul') || undefined,
          tokoh: ambil('tokoh'),
          latar: ambil('latar'),
          konflik: ambil('konflik'),
          tema: ambil('tema') || undefined,
          amanat: ambil('amanat') || undefined,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .intrinsik tokoh=Aminah latar=desa pesisir 1945 konflik=perang memisahkan keluarga`);
      }
    }

    case 'drama':
      return reply(dramaPanduan((text || '').trim().toLowerCase() || undefined).teks);

    case 'pidato': {
      const [acara, audiens, durasi, poin] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(pidatoBuat({
          acara: acara || '',
          audiens: audiens || undefined,
          durasiMenit: durasi ? parseAngka(durasi) ?? undefined : undefined,
          poinKunci: (poin || '').split(';').map((s) => s.trim()).filter(Boolean),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pidato <acara> | [audiens] | [durasi menit] | [poin1;poin2]`);
      }
    }

    case 'kutipan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis kutipan sastra khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(kutipanBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        if (/^[abc]$|^[123]$/.test(isi)) {
          const r = /** @type {Record<string, any>} */ (kutipanJawab(m.chat, isi));
          if (!r) return reply('Tidak ada kuis aktif. Mulai: .kutipan');
          if (r.error) return reply(`❌ ${r.error}`);
          if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Kuis selesai!'}`);
          return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n\n${formatKutipanSoal(r.berikutnya)}`);
        }
        return reply(formatKutipanSoal(kutipanMulai(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'padanan': {
      try {
        return reply(padananCari((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'baca': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat bacaan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'progres').toLowerCase();
      try {
        if (sub === 'target') return reply(bacaTarget(id, parseAngka(args[1] || '') ?? 0).teks);
        if (sub === 'selesai') return reply(bacaSelesai(id, args.slice(1).join(' ')).teks);
        if (sub === 'hapus') {
          bacaHapus(id, args.slice(1).join(' '));
          return reply('🗑️ Buku dihapus dari daftar bacaan.');
        }
        if (sub === 'catat') {
          const [judul, hal, total] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = bacaCatat(id, { judul: judul || '', halamanSekarang: parseAngka(hal || '') ?? 0, halamanTotal: total ? parseAngka(total) ?? undefined : undefined });
          return reply(`📚 *${r.judul}* — hal ${r.sekarang}${r.total ? `/${r.total}` : ''} tercatat.`);
        }
        return reply(bacaProgres(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .baca catat <judul> | <halaman> [total] | target <n/hari> | selesai <judul> | hapus <judul>`);
      }
    }

    case 'bukurekom': {
      try {
        return reply(bukuRekom((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bukuringkas': {
      try {
        return reply(bukuRingkas((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'esaibeasiswa':
      return reply(esaiBeasiswaPanduan((text || '').trim().toLowerCase() || undefined).teks);

    case 'bacacepat': {
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi.startsWith('selesai')) {
          const angkaDibaca = isi.match(/\d+/);
          return reply(bacaCepatSelesai(m.chat, angkaDibaca ? parseAngka(angkaDibaca[0]) ?? 0 : 0).teks);
        }
        if (isi === 'batal') return reply(bacaCepatBatal(m.chat) ? 'Latihan dibatalkan.' : 'Tidak ada latihan aktif.');
        return reply(bacaCepatMulai(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pustaka': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Perpustakaan pribadi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'cari').toLowerCase();
      try {
        if (sub === 'add') {
          const [judul, pengarang, tahun, rak, genre] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = pustakaAdd(id, { judul, pengarang, tahun: tahun ? parseAngka(tahun) ?? undefined : undefined, rak, genre });
          return reply(`🏛️ *${r.judul}* (${r.pengarang}) masuk rak *${r.rak}*.`);
        }
        if (sub === 'rekap') return reply(pustakaRekap(id).teks);
        if (sub === 'hapus') {
          const r = pustakaHapus(id, args.slice(1).join(' '));
          return reply(`🗑️ *${r.dihapus.judul}* dihapus. Sisa ${r.sisa} judul.`);
        }
        const cocok = pustakaCari(id, sub === 'cari' ? args.slice(1).join(' ') : args.slice(0).join(' '));
        return reply(`🏛️ *Rak (${cocok.length})*\n${cocok.map((b) => `◉ ${b.judul} — ${b.pengarang}${b.tahun ? ` (${b.tahun})` : ''} [${b.rak}]`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pustaka add <judul> | [pengarang] | [tahun] | [rak] | cari [kata] | rekap | hapus <judul>`);
      }
    }

    case 'namapena': {
      try {
        const r = namaPena({ genre: (args[0] || '').toLowerCase() || undefined });
        return reply(`${r.teks}\n\nBuat bio: .biope <nama pena> | <genre> | <minat>`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'biope': {
      const [nama, genre, minat] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(bioPenaBuat({ namaPena: nama || undefined, genre: genre || undefined, minat: minat || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biope <nama pena> | <genre> | <minat>`);
      }
    }

    // ================= ISLAM KELUARGA (USER) =================
    case 'nikahpanduan': {
      try {
        return reply(pernikahanPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nikahpanduan [meminang|akad|pasca]`);
      }
    }

    case 'sakinah': {
      try {
        return reply(sakinahPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sakinah [pagi|makan|tidur|masuk_rumah]`);
      }
    }

    case 'tarbiyah': {
      try {
        return reply(tarbiyahPanduan((text || '').trim().toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tarbiyah <0-3|4-6|7-9|10-12|remaja>`);
      }
    }

    case 'tebaksurat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak surat khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim().toLowerCase();
      try {
        if (isi === 'batal') return reply(tebaksuratBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        if (/^[abc]$|^[123]$/.test(isi)) {
          const r = /** @type {Record<string, any>} */ (tebaksuratJawab(m.chat, isi));
          if (!r) return reply('Tidak ada kuis aktif. Mulai: .tebaksurat');
          if (r.error) return reply(`❌ ${r.error}`);
          if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Kuis selesai!'}`);
          return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n\n${formatTebakSurat(r.berikutnya)}`);
        }
        return reply(formatTebakSurat(tebaksuratMulai(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'aqiqah': {
      try {
        return reply(aqiqahPanduan((text || '').trim().toLowerCase() || 'putra').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .aqiqah <putra|putri>`);
      }
    }

    case 'walimah': {
      try {
        const r = /** @type {Record<string, any>} */ (walimahChecklist({
          budgetRupiah: parseAngka(args[0] || '') ?? 10000000,
          jumlahTamu: parseAngka(args[1] || '') ?? 100,
        }));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .walimah <budget Rp> <jumlah tamu>`);
      }
    }

    case 'manasikdzikir': {
      try {
        return reply(manasikDzikir((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .manasikdzikir [ihram|tawaf|sai|wukuf]`);
      }
    }

    case 'sedekahjariyah':
      return reply(sedekahJariyahPanduan().teks);

    case 'jamakqashar': {
      try {
        return reply(jamakQasharPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jamakqashar [jamak_taqdim|jamak_takhir|qashar]`);
      }
    }

    case 'doamusafir': {
      try {
        return reply(doaMusafir((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .doamusafir [sebelum|di_jalan|sampai]`);
      }
    }

    case 'adatnikah': {
      try {
        return reply(adatNikahDaerah((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'prosesi': {
      try {
        return reply(prosesiMakna((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'sambutan': {
      const [acara, tempat, poin] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(sambutanPanitiaBuat({
          acara: acara || '',
          tempat: tempat || undefined,
          poinTerimaKasih: (poin || '').split(';').map((s) => s.trim()).filter(Boolean),
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sambutan <acara> | [tempat] | poin1;poin2`);
      }
    }

    case 'hafalan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tracker hafalan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'set') {
          const [juz, surat, ayat] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const [ayatMulai, ayatSelesai] = (ayat || '').split('-').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (hafalSet(id, {
            juz: parseAngka(juz || '') ?? 30,
            surat: surat || '',
            ayatMulai: parseAngka(ayatMulai || '') ?? 1,
            ayatSelesai: parseAngka(ayatSelesai || '') ?? undefined,
          }));
          return reply(`📖 Target hafalan *${r.surat}* tersimpan. ID: \`${r.id ?? r.targetId ?? ''}\`\nMurajaah: .hafalan murajaah <id>`);
        }
        if (sub === 'murajaah') {
          const r = /** @type {Record<string, any>} */ (hafalMurajaah(id, args[1] || ''));
          return reply(r.teks || `🔁 Murajaah tercatat. Streak: ${r.streak ?? 1}`);
        }
        if (sub === 'hapus') {
          hafalHapus(id, args[1] || '');
          return reply('🗑️ Target hafalan dihapus.');
        }
        return reply(hafalStatus(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hafalan set <juz> | <surat> | <ayat mulai-akhir> | murajaah <id> | status | hapus <id>`);
      }
    }

    // ================= MEDIA KREATIF =================
    case 'paspor': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .paspor <2x3|3x4|4x6>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Foto paspor khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await pasporBuat(media, (text || '').trim().toLowerCase() || '3x4');
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'hapusbg': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .hapusbg');
      if (!isPremium) {
        await alert.premiumAlert(
          'Hapus background khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await hapusBgSolid(media, { warna: (text || '').trim() });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'cropvert': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .cropvert [tengah|atas]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Crop 9:16 khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await cropVertikal(media, (text || '').trim().toLowerCase() || 'tengah');
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'watermark': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .watermark <teks>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Watermark khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const teks = (text || '').trim();
      if (!teks) return reply('Format: .watermark <teks>');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await watermarkBuat(media, teks);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'polaroid': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .polaroid [caption]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Polaroid khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await polaroidBuat(media, { caption: (text || '').trim() });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'komik': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .komik <judul>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Komik panel khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await komikPanel([media], { judul: (text || '').trim() });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'coverebook': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .coverebook <judul>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Cover e-book khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const judul = (text || '').trim();
      if (!judul) return reply('Format: .coverebook <judul>');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await coverEbookBuat(media, { judul });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'siluet': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .siluet');
      if (!isPremium) {
        await alert.premiumAlert(
          'Siluet khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await siluetBuat(media);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'kalenderfoto': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .kalenderfoto <bulan 1-12> <tahun> | <tanggal=acara;...>');
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalender foto khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [bulan, tahun, acara] = (text || '').split('|').map((s) => s.trim());
      try {
        const media = await downloadMedia(sock, quoted);
        const daftarAcara = (acara || '').split(';').map((s) => {
          const [tanggal, nama] = s.split('=').map((x) => x.trim());
          return { tanggal: parseAngka(tanggal || '') ?? 0, nama: nama || 'acara' };
        }).filter((a) => a.tanggal >= 1 && a.tanggal <= 31);
        const r = await kalenderFotoBuat(media, {
          bulan: parseAngka(bulan || '') ?? 1,
          tahun: parseAngka(tahun || '') ?? new Date().getFullYear(),
          acara: daftarAcara,
        });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kalenderfoto <bulan> <tahun> | <tanggal=acara;...>`);
      }
      return true;
    }

    case 'katalogstiker': {
      if (!/image/.test(mime)) return reply('Reply stiker/gambar dengan caption .katalogstiker [judul]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Katalog stiker khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await katalogStikerBuat([media], { judul: (text || '').trim() || 'Stiker Saya' });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'slideshow': {
      const paths = (text || '').split(/\s+/).filter((s) => s.startsWith('/') || s.includes('.'));
      try {
        return reply(slideshowPerintah(paths).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .slideshow /path/foto1.jpg /path/foto2.jpg [minimum 2 foto]`);
      }
    }

    case 'framevid': {
      try {
        return reply(framePerintah((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .framevid <path video> [setiap N detik]`);
      }
    }

    case 'audiopotong': {
      try {
        const pathArg = args[0] || '';
        const r = audioPotongPerintah(pathArg, {
          mulaiDetik: args[1] ? parseAngka(args[1]) ?? 0 : 0,
          durasiDetik: args[2] ? parseAngka(args[2]) ?? 60 : 60,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .audiopotong <path audio> [mulai detik] [durasi]`);
      }
    }

    case 'audiotempo': {
      try {
        const pathArg = args[0] || '';
        const r = audioTempoPerintah(pathArg, { tempo: parseAngka(args[1] || '') ?? 1.25 });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .audiotempo <path audio> [tempo 0.5-2.0]`);
      }
    }

    case 'kartugif': {
      try {
        const paths = (text || '').split(/\s+/).filter(Boolean);
        return reply(kartuGifPerintah(paths).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kartugif /path/frame1.png /path/frame2.png`);
      }
    }

    case 'metronom': {
      const bpm = parseAngka(args[0] || '') ?? 100;
      try {
        const r = metronomBuat(bpm, { ketukan: parseAngka(args[1] || '') ?? 4 });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .metronom <bpm 20-300> [ketukan 4]`);
      }
    }

    case 'chord': {
      try {
        return reply(formatChord(chordInfo((text || '').trim())));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .chord <C|Am|G7|...>`);
      }
    }

    case 'hashtag': {
      try {
        const r = hashtagBuat((text || '').trim(), { platform: 'instagram' });
        return reply(`${r.teks}\n\nBio: .biomedsos <nama> | <minat>`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hashtag <topik>`);
      }
    }

    case 'biomedsos': {
      const [nama, minat] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(bioMedsosBuat({ nama: nama || '', minat: minat || '' }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biomedsos <nama> | <minat>`);
      }
    }

    case 'carousel': {
      const [topik, jumlah] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(carouselRencana({ topik: topik || '', jumlahSlide: jumlah ? parseAngka(jumlah) ?? undefined : undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .carousel <topik> | [jumlah slide 3-10]`);
      }
    }

    case 'ucapanbesar': {
      const [acara, nama, dari] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(ucapanHariBesar(acara || '', { nama: nama || '', dari: dari || '' }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ucapanbesar <idul fitri|natal|kemerdekaan|...> | [untuk] | [dari]`);
      }
    }

    case 'checksum': {
      const isi = (text || '').trim();
      try {
        const r = checksumBuat(Buffer.from(isi, 'utf8'));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .checksum <teks> — hitung SHA-256`);
      }
    }

    // ================= MEDIA DESAIN =================
    case 'infografis': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Infografis khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, poinRaw] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await infografisBuat({ judul: judul || '', poin: (poinRaw || '').split(';').map((s) => s.trim()).filter(Boolean) });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .infografis <judul> | <poin1;poin2;poin3>`);
      }
      return true;
    }

    case 'chart': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Chart dari CSV khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [csv, jenis, judul] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await chartBuat(csv || '', { jenis: (jenis || 'bar').toLowerCase(), judul: judul || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .chart <label,nilai per baris> | [bar|line] | [judul]\nContoh: .chart Jan,120\nFeb,150 | line | Penjualan`);
      }
      return true;
    }

    case 'spanduk': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Spanduk khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [teks, subTeks, ukuran, warna] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await spandukBuat({ teks: teks || '', subTeks, ukuran: (ukuran || '3x1').toLowerCase(), warna });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .spanduk <teks> | [subteks] | [3x1|4x1|5x1] | [warna hex]`);
      }
      return true;
    }

    case 'backdrop': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .backdrop [teks nama]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Backdrop meeting khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await backdropBuat(media, { teks: (text || '').trim() || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'slide': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Slide presentasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, isi, nomor, tema] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await slideBuat({
          judul: judul || '',
          isi: (isi || '').split(';').map((s) => s.trim()).filter(Boolean),
          nomor: nomor ? parseAngka(nomor) ?? undefined : undefined,
          tema: (tema || 'terang').toLowerCase(),
        });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .slide <judul> | <isi1;isi2> | [nomor] | [terang|gelap]`);
      }
      return true;
    }

    case 'labelkemasan': {
      if (!/image/.test(mime)) return reply('Reply foto produk dengan caption .labelkemasan <nama> | [komposisi] | [berat]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Label kemasan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, komposisi, berat] = (text || '').split('|').map((s) => s.trim());
      if (!nama) return reply('Format: .labelkemasan <nama produk> | [komposisi] | [berat]');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await labelKemasanBuat(media, { namaProduk: nama, komposisi, berat });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'mockuphp': {
      if (!/image/.test(mime)) return reply('Reply foto/screenshot dengan caption .mockuphp');
      if (!isPremium) {
        await alert.premiumAlert(
          'Mockup HP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await mockupHp(media);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'mockupkaos': {
      if (!/image/.test(mime)) return reply('Reply foto desain dengan caption .mockupkaos [warna hex]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Mockup kaos khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await mockupKaos(media, { warna: (text || '').trim() || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'kartunama': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kartu nama khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, jabatan, perusahaan, telepon, email] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await kartuNamaBuat({ nama: nama || '', jabatan, perusahaan, telepon: telepon || '', email });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kartunama <nama> | [jabatan] | [perusahaan] | <telepon> | [email]\nQR vCard: .vcardqr <nama> | <telepon>`);
      }
      return true;
    }

    case 'vcardqr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'QR vCard khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, telepon, email, perusahaan] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await vCardQrBuat({ nama: nama || '', telepon: telepon || '', email, perusahaan });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .vcardqr <nama> | <telepon> | [email] | [perusahaan]`);
      }
      return true;
    }

    case 'avatarpixel': {
      try {
        const r = await avatarPixelBuat({ seed: (text || '').trim() || undefined });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .avatarpixel [seed]`);
      }
      return true;
    }

    case 'wallpaperpola': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Wallpaper 4K khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [pola, warna, warnaDasar] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await wallpaperPolaBuat({ pola: (pola || 'polkadot').toLowerCase(), warna, warnaDasar });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wallpaperpola [polkadot|garis|segitiga] | [warna] | [warna dasar]`);
      }
      return true;
    }

    case 'brosur': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Brosur lipat tiga khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, p1, p2, p3, warna] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await brosurBuat({ judul: judul || '', panel1: p1 || '', panel2: p2 || '', panel3: p3 || '', warna });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .brosur <judul> | <Judul1 | isi1> | <Judul2 | isi2> | <Judul3 | isi3> | [warna]`);
      }
      return true;
    }

    case 'storyig': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .storyig [teks atas] | [teks bawah]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Template story khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [teksAtas, teksBawah] = (text || '').split('|').map((s) => s.trim());
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await storyBuat(media, { teksAtas, teksBawah });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'thumbmarket': {
      if (!/image/.test(mime)) return reply('Reply foto produk dengan caption .thumbmarket <judul> | <harga> | [badge]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Thumbnail marketplace khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, harga, badge] = (text || '').split('|').map((s) => s.trim());
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await thumbnailMarketplaceBuat(media, {
          judul: judul || '',
          hargaRupiah: parseAngka(harga || '') ?? 0,
          badge,
        });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .thumbmarket <judul> | <harga> | [badge]`);
      }
      return true;
    }

    case 'enhance': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .enhance');
      if (!isPremium) {
        await alert.premiumAlert(
          'Auto-enhance khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await enhanceBuat(media);
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'gifteks': {
      const teks = (text || '').trim();
      try {
        return reply(gifTeksPerintah(teks).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .gifteks <teks 1-80> — perintah ffmpeg siap jalan`);
      }
    }

    case 'logoteks': {
      const [teks, gaya, warna] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await logoTeksBuat(teks || '', { gaya: (gaya || 'minimal').toLowerCase(), warna });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .logoteks <teks> | [minimal|tebal|miring] | [warna hex]`);
      }
      return true;
    }

    case 'postermotiv': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .postermotiv <kutipan> | [penulis]');
      if (!isPremium) {
        await alert.premiumAlert(
          'Poster motivasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [kutipan, penulis] = (text || '').split('|').map((s) => s.trim());
      if (!kutipan) return reply('Format: .postermotiv <kutipan> | [penulis]');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await posterMotivasiBuat(media, { kutipan, penulis });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'idcard': {
      if (!isPremium) {
        await alert.premiumAlert(
          'ID card acara khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [nama, acara, jabatan, kode] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = kode
          ? await idCardQrBuat({ nama: nama || '', acara: acara || '', jabatan, kode })
          : await idCardBuat({ nama: nama || '', acara: acara || '', jabatan, kode });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .idcard <nama> | <acara> | [jabatan] | [kode → QR]`);
      }
      return true;
    }

    // ================= RISET & STATISTIK =================
    case 'acakseed': {
      try {
        const [seed, rentang, jumlah] = (text || '').split('|').map((s) => s.trim());
        const [min, max] = (rentang || '').split('-').map((s) => s.trim());
        return reply(acakSeed(seed || Date.now(), {
          min: min ? parseAngka(min) ?? 0 : 0,
          max: max ? parseAngka(max) ?? 100 : 100,
          jumlah: jumlah ? parseAngka(jumlah) ?? 10 : 10,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .acakseed <seed> | <min-max> | <jumlah>`);
      }
    }

    case 'slovin': {
      try {
        return reply(slovinKalk({ populasi: parseAngka(args[0] || '') ?? 0, margin: args[1] ? parseAngka(args[1]) ?? undefined : undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .slovin <populasi> [margin 0.01-0.2]`);
      }
    }

    case 'statdata': {
      try {
        const angka = (text || '').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null && Number.isFinite(n));
        return reply(statistikDeskriptif(angka).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .statdata 70 80 85 90 95`);
      }
    }

    case 'korelasi': {
      try {
        const [xRaw, yRaw] = (text || '').split('|').map((s) => s.trim());
        const x = (xRaw || '').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null);
        const y = (yRaw || '').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null);
        return reply(pearsonKalk(x, y).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .korelasi <x1 x2 x3> | <y1 y2 y3>`);
      }
    }

    case 'frekuensi': {
      try {
        const angka = (text || '').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null);
        return reply(frekuensiTabel(angka).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .frekuensi <angka1 angka2 ...>`);
      }
    }

    case 'persentil': {
      try {
        const p = parseAngka(args[0] || '') ?? 50;
        const angka = args.slice(1).join(' ').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null);
        return reply(persentilKalk(angka, p).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .persentil <0-100> <angka1 angka2 ...>`);
      }
    }

    case 'kuartil': {
      try {
        const angka = (text || '').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null);
        return reply(kuartilKalk(angka).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kuartil <angka1 angka2 ...>`);
      }
    }

    case 'kuesionerpdf': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuesioner PDF khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const [judul, petunjuk, pertanyaanRaw] = (text || '').split('|').map((s) => s.trim());
      try {
        const r = await kuesionerPdf({
          judul: judul || '',
          petunjuk: petunjuk || undefined,
          pertanyaan: (pertanyaanRaw || '').split(';').map((s) => s.trim()).filter(Boolean),
        });
        await sock.sendMessage(
          m.chat,
          { document: r.buffer, fileName: r.nama, mimetype: 'application/pdf', caption: `📋 Kuesioner — ${judul || ''}` },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kuesionerpdf <judul> | [petunjuk] | <p1;p2;p3>`);
      }
      return true;
    }

    case 'metodologi': {
      try {
        return reply(metodologiPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .metodologi [kualitatif|kuantitatif|mix]`);
      }
    }

    case 'istilahstat': {
      try {
        return reply(istilahStatistik((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'satuanilmiah': {
      try {
        const [nilai, dari, ke] = args;
        return reply(satuanKonvert(parseAngka(nilai || '') ?? 0, (dari || '').toLowerCase(), (ke || '').toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .satuanilmiah <nilai> <dari> <ke> — contoh: .satuanilmiah 5 km mil`);
      }
    }

    case 'stokpakaian': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Stok pakaian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [pemilik, jenis, ukuran, jumlah] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = stokPakaianTambah(id, { pemilik: pemilik || '', jenis: (jenis || 'kaos').toLowerCase(), ukuran: (ukuran || 'M').toUpperCase(), jumlah: parseAngka(jumlah || '') ?? 1 });
          return reply(`👕 ${r.teks}`);
        }
        if (sub === 'kurang') {
          const r = /** @type {Record<string, any>} */ (stokPakaianKurang(id, args[1] || '', parseAngka(args[2] || '') ?? 1));
          return reply(`📉 ${r.teks || `${r.jenis ?? ''} dikurangi ${args[2] ?? 1}.`}`);
        }
        if (sub === 'hapus') {
          stokPakaianHapus(id, args[1] || '');
          return reply('🗑️ Entri stok pakaian dihapus.');
        }
        const hasil = /** @type {any} */ (stokPakaianList(id, undefined));
        if (Array.isArray(hasil)) {
          if (!hasil.length) return reply('Stok pakaian kosong. Tambah: .stokpakaian tambah <pemilik> | <jenis> | <ukuran> | <jumlah>');
          return reply(`👕 *Stok Pakaian (${hasil.length})*\n${hasil.map((r) => `◉ ${r.pemilik}: ${r.jenis} ${r.ukuran} ×${r.jumlah}`).join('\n')}`);
        }
        return reply(hasil.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .stokpakaian tambah <pemilik> | <jenis> | <ukuran> | <jumlah> | list | kurang <id> <jumlah> | hapus <id>`);
      }
    }

    case 'laundry':
      return reply(laundryChecklist({ jumlahOrang: parseAngka(args[0] || '') ?? 4, frekuensi: parseAngka(args[1] || '') ?? undefined }).teks);

    case 'resephemat': {
      try {
        return reply(resepHemat(parseAngka(args[0] || '') ?? 0, { porsi: parseAngka(args[1] || '') ?? undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resephemat <budget Rp> [porsi]`);
      }
    }

    case 'catering':
      return reply(cateringMingguan({
        jumlahPorsi: parseAngka(args[0] || '') ?? 20,
        budgetPerPorsi: parseAngka(args[1] || '') ?? undefined,
        selera: (args[2] || '').toLowerCase() || undefined,
      }).teks);

    case 'rempah': {
      try {
        return reply(simpanRempah((text || '').trim() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= GAME 4 =================
    case 'tebakmusik':
    case 'tebakolahraga':
    case 'tebaklagu':
    case 'surya':
    case 'tebakarti':
    case 'tebakkota':
    case 'tebaktokoh': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Game tebak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const peta4 = {
        tebakmusik: { mulai: musikMulai, jawab: musikJawab, batal: musikBatal, format: formatMusikSoal, perintah: '.tebakmusik' },
        tebakolahraga: { mulai: olahragaMulai, jawab: olahragaJawab, batal: olahragaBatal, format: formatOlahragaSoal, perintah: '.tebakolahraga' },
        tebaklagu: { mulai: lagu4Mulai, jawab: lagu4Jawab, batal: lagu4Batal, format: formatLagu4Soal, perintah: '.tebaklagu' },
        surya: { mulai: suryaMulai, jawab: suryaJawab, batal: suryaBatal, format: formatSuryaSoal, perintah: '.surya' },
        tebakarti: { mulai: kbbiMulai, jawab: kbbiJawab, batal: kbbiBatal, format: formatKbbiSoal, perintah: '.tebakarti' },
        tebakkota: { mulai: kotaMulai, jawab: kotaJawab, batal: kotaBatal, format: formatKotaSoal, perintah: '.tebakkota' },
        tebaktokoh: { mulai: tokohMulai, jawab: tokohJawab, batal: tokohBatal, format: formatTokohSoal, perintah: '.tebaktokoh' },
      };
      return game3McqRoute(m, reply, text, peta4[command]);
    }

    case 'tod': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Truth or dare khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim().toLowerCase();
      try {
        if (sub === 'selesai') {
          const r = /** @type {Record<string, any>} */ (todSelesai(m.chat));
          if (!r) return reply('Tidak ada game aktif. Mulai: .tod');
          return reply(r.pesan);
        }
        if (sub === 'status') {
          const r = todStatus(m.chat);
          return reply(r ? `🎯 Ronde ${r.ronde} · ${r.poin} poin\nTantangan: ${r.tantangan}` : 'Tidak ada game aktif. Mulai: .tod');
        }
        if (sub === 'truth' || sub === 'dare') {
          const r = /** @type {Record<string, any>} */ (todJawab(m.chat, sub));
          if (!r) return reply('Tidak ada game aktif. Mulai: .tod');
          return reply(r.pesan);
        }
        return reply(todMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'wyr': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Would you rather khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim().toUpperCase();
      try {
        if (sub === 'BATAL') return reply(wyrBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        if (sub === 'A' || sub === 'B') {
          const r = /** @type {Record<string, any>} */ (wyrJawab(m.chat, sub));
          if (!r) return reply('Tidak ada game aktif. Mulai: .wyr');
          return reply(r.pesan);
        }
        return reply(wyrMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'nhie': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Never have I ever khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim().toLowerCase();
      try {
        if (sub === 'batal') return reply(nhieBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        if (sub === 'pernah' || sub === 'belum') {
          const r = /** @type {Record<string, any>} */ (nhieJawab(m.chat, sub));
          if (!r) return reply('Tidak ada game aktif. Mulai: .nhie');
          return reply(r.pesan);
        }
        return reply(nhieMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pola': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak pola khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim();
      try {
        if (sub.toLowerCase() === 'batal') return reply(polaBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        const angka = parseAngka(sub);
        if (angka != null && sub !== '') {
          const r = /** @type {Record<string, any>} */ (polaJawab(m.chat, angka));
          if (!r) return reply('Tidak ada game aktif. Mulai: .pola');
          return reply(r.pesan);
        }
        return reply(polaMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'memory': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Game memory khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim().toLowerCase();
      try {
        if (sub === 'batal') return reply(memoryBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        if (sub) {
          const r = /** @type {Record<string, any>} */ (memoryJawab(m.chat, sub));
          if (!r) return reply('Tidak ada game aktif. Mulai: .memory');
          return reply(r.pesan);
        }
        return reply(memoryMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'simon': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Simon says khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim().toLowerCase();
      try {
        if (sub === 'batal') return reply(simonBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        if (sub) {
          const r = /** @type {Record<string, any>} */ (simonJawab(m.chat, sub));
          if (!r) return reply('Tidak ada game aktif. Mulai: .simon');
          return reply(r.pesan);
        }
        return reply(simonMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'matcerita': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis matematika cerita khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim();
      try {
        if (sub.toLowerCase() === 'batal') return reply(ceritaBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
        const angka = parseAngka(sub);
        if (Number.isFinite(angka)) {
          const r = /** @type {Record<string, any>} */ (ceritaJawab(m.chat, angka));
          if (!r) return reply('Tidak ada kuis aktif. Mulai: .matcerita sd');
          return reply(r.pesan || r.teks);
        }
        const level = sub.toLowerCase();
        const mulai = /** @type {Record<string, any>} */ (ceritaMulai(m.chat, { level: ['sd', 'smp', 'sma'].includes(level) ? level : 'sd' }));
        return reply(mulai.pesan || mulai.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .matcerita [sd|smp|sma] — jawab dengan angka`);
      }
    }

    case 'bkg': {
      const sub = (text || '').trim().toLowerCase();
      try {
        if (sub === 'skor') {
          const r = bkgSkor(m.chat);
          return reply(r ? r.pesan : 'Belum ada permainan. Main: .bkg <batu|gunting|kertas>');
        }
        if (sub === 'reset') {
          bkgReset(m.chat);
          return reply('🔄 Skor batu-gunting-kertas direset.');
        }
        if (/^(batu|gunting|kertas)$/.test(sub)) {
          const r = /** @type {Record<string, any>} */ (bkgJalan(m.chat, sub));
          return reply(r.pesan);
        }
        return reply('Format: .bkg <batu|gunting|kertas> · skor · reset');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'antonim2': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tebak antonim khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (text || '').trim().toLowerCase();
      try {
        if (sub === 'batal') return reply(antonimBatal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
        if (sub === 'skip') {
          const r = /** @type {Record<string, any>} */ (antonimSkip(m.chat));
          return reply(`⏭️ Kata dilewati. Kata baru: *${r.kata}*`);
        }
        if (sub) {
          const r = /** @type {Record<string, any>} */ (antonimJawab(m.chat, sub));
          if (!r) return reply('Tidak ada game aktif. Mulai: .antonim2');
          return reply(r.pesan);
        }
        return reply(antonimMulai(m.chat).pesan);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= DEVKIT INFRA =================
    case 'systemd': {
      const [nama, execPath, workingDir, user] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(systemdBuat({ nama: nama || '', execPath: execPath || '', workingDir, user, deskripsi: 'Layanan buatan devkit' }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .systemd <nama> | <path eksekusi> | [dir kerja] | [user]`);
      }
    }

    case 'nginxproxy': {
      const [domain, port, ssl] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(nginxProxyBuat({ domain: domain || '', port: parseAngka(port || '') ?? 3000, ssl: ssl === 'ssl' || ssl === 'true', email: undefined }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nginxproxy <domain> | <port> | [ssl]`);
      }
    }

    case 'compose': {
      try {
        const nama = args[0] || '';
        const layanan = args.slice(1).join(' ').split(';').map((s) => {
          const bagian = s.trim().split(':');
          return { nama: (bagian[0] || '').trim(), image: (bagian[1] || '').trim(), port: bagian[2] ? parseAngka(bagian[2]) ?? undefined : undefined };
        }).filter((l) => l.nama && l.image);
        return reply(composeBuat({ nama, layanan }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .compose <nama proyek> <nama:image:port;...>`);
      }
    }

    case 'actions':
      return reply(actionsBuat({ nama: (text || '').trim() || undefined }));

    case 'editorconfig': {
      try {
        return reply(editorconfigBuat((text || '').trim().toLowerCase() || 'umum'));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .editorconfig [node|python|go|umum]`);
      }
    }

    case 'lisensi': {
      const [jenis, pemilik, tahun] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(lisensiBuat((jenis || 'MIT').toLowerCase(), { pemilik: pemilik || '', tahun: tahun ? parseAngka(tahun) ?? undefined : undefined }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .lisensi <MIT|Apache-2.0|GPL-3.0|BSD-3|MPL-2.0|Unlicense> | <pemilik> | [tahun]`);
      }
    }

    case 'changeloggen': {
      try {
        const pesan = (text || '').split('\n').map((s) => s.trim()).filter(Boolean);
        return reply(changelogDariCommit(pesan));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .changeloggen <daftar pesan commit, satu per baris>`);
      }
    }

    case 'semver': {
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'bump' && args[2]) {
          const r = semverBump(args[1] || '', (args[2] || 'patch').toLowerCase(), { label: args[3] || undefined });
          return reply(`📦 ${args[1]} → *${r}*`);
        }
        const p = semverParse(args[0] || '');
        return reply(`📦 *${args[0]}*\n◉ Major: ${p.major} · Minor: ${p.minor} · Patch: ${p.patch}${p.prerelease ? `\n◉ Prerelease: ${p.prerelease}` : ''}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .semver <versi> · .semver bump <versi> <major|minor|patch|prerelease>`);
      }
    }

    case 'sshconf': {
      const [alias, host, user, port, key] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(sshConfigBuat({ alias: alias || '', host: host || '', user, port: port ? parseAngka(port) ?? undefined : undefined, key }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sshconf <alias> | <host> | [user] | [port] | [path key]`);
      }
    }

    case 'xmlcek': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      try {
        if (/^(pretty|rapikan)/i.test(isi)) return reply(xmlPretty(isi.replace(/^pretty\s+/i, '')));
        const r = xmlCek(isi);
        return reply(`${r.valid ? '✅ XML valid' : `⚠️ ${r.masalah.length} masalah`}\n${r.masalah.join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .xmlcek <xml> · .xmlcek pretty <xml>`);
      }
    }

    case 'toml': {
      const sub = (args[0] || '').toLowerCase();
      const isi = (text || '').split('|').slice(1).join('\n').trim();
      try {
        if (sub === 'kejson') return reply(`🔓 \`${JSON.stringify(tomlKeJson(isi))}\``);
        if (sub === 'ketoml') return reply(`🔒 \`${jsonKeToml(JSON.parse(isi))}\``);
        return reply('Format: .toml kejson <toml, pakai | untuk baris baru> · .toml ketoml <json>');
      } catch (err) {
        return reply(`❌ ${err.message}\nContoh: .toml kejson [a] | b = 1`);
      }
    }

    case 'sechdr': {
      const [format, frame] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(securityHeaderBuat({ format: (format || 'nginx').toLowerCase(), frame: frame || undefined }));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sechdr [nginx|express] | [DENY|SAMEORIGIN]`);
      }
    }

    case 'htaccess': {
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'ssl') return reply(htaccessForceSsl(args[1] || ''));
        const aturan = (args.join(' ') || '').split(';').map((s) => {
          const [dari, ke] = s.split('>').map((x) => x.trim());
          return { dari: dari || '', ke: ke || '' };
        }).filter((r) => r.dari && r.ke);
        return reply(htaccessRedirect(aturan));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .htaccess /lama>/baru;/lama2>/baru2 · .htaccess ssl <domain>`);
      }
    }

    case 'secretgen': {
      const panjang = parseAngka(args[0] || '') ?? 32;
      try {
        const r = secretBuat(panjang, { format: (args[1] || 'hex').toLowerCase() });
        return reply(`🔐 \`${r}\`\nAPI key: \`${apiKeyBuat()}\``);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .secretgen [panjang 16-128] [hex|base64url|base62]`);
      }
    }

    case 'basicauth': {
      const [user, pass] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(basicAuthHeader(user || '', pass || ''));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .basicauth <user> | <password>`);
      }
    }

    case 'ipcek': {
      try {
        const r = ipCek((text || '').trim());
        return reply(`${r.valid ? '✅' : '❌'} *${(text || '').trim()}*\n◉ Versi: ${r.versi ?? '-'}\n◉ ${r.valid ? 'Valid' : r.alasan}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ipcek <alamat IPv4/IPv6>`);
      }
    }

    case 'chmod': {
      const isi = (text || '').trim();
      try {
        if (/^\d{3,4}$/.test(isi)) {
          const simbol = chmodSimbol(parseAngka(isi) ?? 0);
          return reply(`🔐 *${isi}* → \`${simbol}\`\n${chmodJelaskan(parseAngka(isi) ?? 0)}`);
        }
        return reply(`🔐 \`${isi}\` → *${chmodAngka(isi)}*`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .chmod 754 · .chmod rwxr-xr--`);
      }
    }

    case 'sqlinsert': {
      const [tabel, csv] = (text || '').split('|').map((s) => s.trim());
      try {
        const daftar = csvKeInsert(csv || '', tabel || '');
        return reply(`🗄️ ${daftar.length} INSERT:\n${daftar.map((q) => `\`${q}\``).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sqlinsert <tabel> | <csv header + baris>`);
      }
    }

    case 'csvbersih': {
      try {
        const r = /** @type {Record<string, any>} */ (csvBersih((text || '').trim()));
        return reply(`${r.teks}\n\n\`\`\`\n${r.csv}\n\`\`\``);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .csvbersih <csv multiline>`);
      }
    }

    case 'pivot': {
      try {
        const barisPenuh = (text || '').split('\n');
        const [konfig, agregat] = barisPenuh[0].split('|').map((s) => s.trim());
        const [baris, kolom, nilai] = konfig.split(',').map((s) => s.trim());
        const barisArray = barisPenuh.slice(1).map((l) => {
          const b = l.split(',').map((x) => x.trim());
          return { [baris]: b[0], [kolom]: b[1], [nilai]: parseAngka(b[2] || '') ?? 0 };
        }).filter((o) => o[baris]);
        const r = /** @type {Record<string, any>} */ (pivotTabel(barisArray, { baris, kolom, nilai, agregat: (agregat || 'sum').toLowerCase() }));
        return reply(`📊 *Pivot*\n${r.teks}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat (baris 1 = kolom, sisanya data):\n.pivot kota,produk,omzet | sum\nJakarta,A,100\nJakarta,B,50`);
      }
    }

    case 'outlier': {
      try {
        const angka = (text || '').split(/[\s,]+/).map((s) => parseAngka(s)).filter((n) => n != null);
        return reply(outlierDeteksi(angka).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .outlier <angka1 angka2 ... (min 5)>`);
      }
    }

    // ================= VIDEO (GENERATOR FFMPEG) =================
    case 'kompres': {
      try {
        const [path, kualitas, resolusi] = (text || '').split('|').map((s) => s.trim());
        return reply(kompresPerintah(path || '', { kualitas: (kualitas || 'sedang').toLowerCase(), resolusi: (resolusi || '720p').toLowerCase() }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kompres <path video> | [rendah|sedang|tinggi] | [480p|720p|1080p]`);
      }
    }

    case 'videogif': {
      try {
        const [path, mulai, durasi] = (text || '').split('|').map((s) => s.trim());
        return reply(videoKeGifPerintah(path || '', {
          mulaiDetik: mulai ? parseAngka(mulai) ?? 0 : 0,
          durasiDetik: durasi ? parseAngka(durasi) ?? 10 : 10,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .videogif <path video> | [mulai detik] | [durasi 1-60]`);
      }
    }

    case 'ekstrakaudio': {
      try {
        const [path, format] = (text || '').split('|').map((s) => s.trim());
        const r = ekstrakAudioPerintah(path || '', { format: (format || 'mp3').toLowerCase() });
        return reply(`${r.teks}\n\n${audioInfoSaran((format || 'mp3').toLowerCase())}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ekstrakaudio <path video> | [mp3|aac|opus]`);
      }
    }

    case 'trim': {
      try {
        const [path, mulai, akhir, encode] = (text || '').split('|').map((s) => s.trim());
        return reply(trimPerintah(path || '', {
          mulaiDetik: parseAngka(mulai || '') ?? 0,
          akhirDetik: parseAngka(akhir || '') ?? 0,
          encodeUlang: encode === 'encode',
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .trim <path video> | <mulai detik> | <akhir detik> | [encode]`);
      }
    }

    case 'merge': {
      try {
        const paths = (text || '').split(/[\s|]+/).filter((s) => s.includes('.'));
        return reply(mergePerintah(paths).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .merge <path1> <path2> [path3...] — min 2 video`);
      }
    }

    // ================= VARIA (PELIHARAAN, ASET, PERJALANAN) =================
    case 'peliharaan': {
      try {
        return reply(peliharaanPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'vaksinhewan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Pencatat vaksin hewan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [namaHewan, jenis, tanggal, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (vaksinTambah(id, { namaHewan: namaHewan || '', jenis: (jenis || 'vaksin').toLowerCase(), tanggal: tanggal || '', catatan: catatan.join('|') || undefined }));
          return reply(`💉 ${r.teks || `${r.namaHewan} — ${r.jenis} tercatat ${r.tanggal}.`}`);
        }
        if (sub === 'jatuhtempo') return reply(vaksinJatuhTempo(id).teks);
        if (sub === 'hapus') {
          vaksinHapus(id, args[1] || '');
          return reply('🗑️ Entri perawatan hewan dihapus.');
        }
        return reply(vaksinList(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .vaksinhewan tambah <nama hewan> | <vaksin|grooming|obat_cacing|vet> | <YYYY-MM-DD> | list | jatuhtempo | hapus <id>`);
      }
    }

    case 'rumahperawatan': {
      try {
        return reply(rumahPerawatan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'aset': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Portofolio aset khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const [jenis, nama, nilai, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (asetCatat(id, {
            jenis: (jenis || 'tabungan').toLowerCase(),
            nama: nama || '',
            nilaiRupiah: parseAngka(nilai || '') ?? 0,
            catatan: catatan.join('|') || undefined,
          }));
          return reply(`💼 ${r.teks || `${r.nama} — Rp ${Number(r.nilai).toLocaleString('id-ID')} tercatat.`}`);
        }
        if (sub === 'update') {
          const r = /** @type {Record<string, any>} */ (asetUpdate(id, args[1] || '', parseAngka(args[2] || '') ?? 0));
          return reply(`🔄 ${r.teks || `${r.nama} → Rp ${Number(r.nilai ?? args[2]).toLocaleString('id-ID')}`}`);
        }
        if (sub === 'hapus') {
          asetHapus(id, args[1] || '');
          return reply('🗑️ Aset dihapus.');
        }
        if (sub === 'list') return reply(asetList(id).teks);
        return reply(asetRekap(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .aset catat <jenis> | <nama> | <nilai Rp> | list | rekap | update <id> <nilai> | hapus <id>`);
      }
    }

    case 'transportasi': {
      try {
        return reply(transportLokal((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kuliner': {
      try {
        return reply(kulinerDaerah((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'umrah': {
      try {
        const [jenis, paket] = (text || '').split('|').map((s) => s.trim());
        return reply(umrahChecklist({ jenis: (jenis || 'umrah').toLowerCase(), paketRupiah: paket ? parseAngka(paket) ?? undefined : undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .umrah [umrah|haji] | [paket Rp]`);
      }
    }

    // ================= OUTDOOR & ALAM =================
    case 'fasebulan': {
      try {
        const tgl = (text || '').trim() || new Date().toISOString().slice(0, 10);
        const r = faseBulan(tgl);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .fasebulan [YYYY-MM-DD]`);
      }
    }

    case 'kalenderbulan': {
      try {
        const tahun = parseAngka(args[0] || '') ?? new Date().getFullYear();
        const bulan = parseAngka(args[1] || '') ?? new Date().getMonth() + 1;
        const r = /** @type {Record<string, any>} */ (kalenderBulan(tahun, bulan));
        return reply(r.teks || `📅 *Fase Bulan*\n${r.fase.map((f) => `◉ ${f.fase}: ${f.tanggal}`).join('\n')}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kalenderbulan <tahun> <bulan>`);
      }
    }

    case 'menyelam': {
      try {
        return reply(menyelamPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .menyelam [snorkeling|freedive|scuba]`);
      }
    }

    case 'memancing': {
      try {
        const [target, ikan] = (text || '').split('|').map((s) => s.trim());
        return reply(memancingPanduan((target || 'kolam').toLowerCase(), ikan || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .memancing [kolam|laut|sungai|rawa] | [ikan]`);
      }
    }

    case 'tangkapan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log tangkapan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const [ikan, jumlah, berat, lokasi, umpan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (tangkapanCatat(id, {
            ikan: ikan || '',
            jumlah: parseAngka(jumlah || '') ?? 1,
            beratKg: berat ? parseAngka(berat) ?? undefined : undefined,
            lokasi,
            umpan,
          }));
          return reply(`🐟 ${r.teks || `${r.ikan} ×${r.jumlah} tercatat.`}`);
        }
        if (sub === 'list') return reply(formatTangkapanList(tangkapanList(id, parseAngka(args[1] || '') ?? 30), parseAngka(args[1] || '') ?? 30));
        if (sub === 'hapus') {
          tangkapanHapus(id, args[1] || '');
          return reply('🗑️ Entri tangkapan dihapus.');
        }
        return reply(tangkapanRekap(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tangkapan catat <ikan> | <jumlah> | [berat kg] | [lokasi] | [umpan] | list [hari] | rekap | hapus <id>`);
      }
    }

    case 'navigasi': {
      try {
        return reply(navigasiPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .navigasi [kompas|peta|azimuth|matahari]`);
      }
    }

    case 'gps': {
      try {
        const r = /** @type {Record<string, any>} */ (gpsKonvert((text || '').trim(), /^[-\d.]+\s*,/.test((text || '').trim()) ? 'desimal' : 'dms'));
        return reply(`📍 *${r.dms}*\n◉ Desimal: ${r.desimal}\n◉ Derajat ${r.derajat}°, menit ${r.menit}', detik ${r.detik}" ${r.arah}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .gps <6°12'34.8"S atau -6.2096>`);
      }
    }

    case 'jarak': {
      try {
        const [a, b] = (text || '').split('|').map((s) => s.trim());
        const [lat1, lon1] = a.split(',').map((s) => parseAngka(s.trim()) ?? 0);
        const [lat2, lon2] = b.split(',').map((s) => parseAngka(s.trim()) ?? 0);
        const km = jarakHaversine(lat1, lon1, lat2, lon2);
        return reply(`📏 Jarak: *${km} km*`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jarak <lat,lon> | <lat,lon>`);
      }
    }

    case 'waypoint': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Waypoint khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'simpan') {
          const [nama, lat, lon, ...ket] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (waypointTambah(id, { nama: nama || '', lat: parseAngka(lat || '') ?? 0, lon: parseAngka(lon || '') ?? 0, keterangan: ket.join('|') || undefined }));
          return reply(`📍 ${r.teks || `${r.nama} tersimpan (${r.lat}, ${r.lon}).`}`);
        }
        if (sub === 'jarak') {
          const r = waypointJarak(id, args[1] || '', args[2] || '');
          return reply(r.teks);
        }
        if (sub === 'hapus') {
          waypointHapus(id, args[1] || '');
          return reply('🗑️ Waypoint dihapus.');
        }
        return reply(formatWaypointList(waypointList(id)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .waypoint simpan <nama> | <lat> | <lon> | [ket] | list | jarak <idA> <idB> | hapus <id>`);
      }
    }

    case 'cuacaekstrem': {
      try {
        return reply(cuacaEkstremPanduan((text || '').trim().toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cuacaekstrem <banjir|angin_kencang|hujan_lebat|gelombang_laut|cuaca_panas>`);
      }
    }

    case 'luarnegeri':
      return reply(luarNegeriChecklist({ hari: parseAngka(args[0] || '') ?? 7, negara: args[1] || undefined }).teks);

    case 'etikaibadah': {
      try {
        return reply(etikaKunjungan((text || '').trim().toLowerCase()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .etikaibadah <masjid|gereja|pura|vihara|klenteng|kampung_adat>`);
      }
    }

    case 'trail':
      return reply(trailPanduan((text || '').trim().toLowerCase() || undefined).teks);

    case 'cuacamini': {
      try {
        const [suhu, kelembapan] = args.map((s) => parseAngka(s) ?? 0);
        const r = /** @type {Record<string, any>} */ (cuacaMini({ suhu, kelembapan }));
        return reply(`🌡️ ${suhu}°C / RH ${kelembapan}%\n◉ Indeks panas: ${r.heatIndexC}°C (${r.kategori})`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cuacamini <suhu C> <kelembapan %>`);
      }
    }

    // ================= TANI & TERNAK =================
    case 'bibit': {
      try {
        return reply(bibitPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pupuk': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator pupuk khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [komoditas, luas, fase] = (text || '').split('|').map((s) => s.trim());
        return reply(pupukKalk({ komoditas: komoditas || '', luasM2: parseAngka(luas || '') ?? 0, fase: fase || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pupuk <komoditas> | <luas m²> | [vegetatif|generatif]`);
      }
    }

    case 'tanamluas': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator tanam khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [panjang, lebar, jarak] = (text || '').split('|').map((s) => s.trim());
        return reply(tanamLuasKalk({ panjangM: parseAngka(panjang || '') ?? 0, lebarM: parseAngka(lebar || '') ?? 0, jarakTanam: jarak || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tanamluas <panjang m> | <lebar m> | [jarak 50x50]`);
      }
    }

    case 'hidroponik': {
      try {
        return reply(hidroponikPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'irigasi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator irigasi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [luas, komoditas, et0] = (text || '').split('|').map((s) => s.trim());
        return reply(irigasiKalk({ luasHa: parseAngka(luas || '') ?? 0, komoditas: komoditas || undefined, et0: et0 ? parseAngka(et0) ?? undefined : undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .irigasi <luas ha> | [komoditas] | [et0 mm/hari]`);
      }
    }

    case 'ayamkampung': {
      try {
        return reply(ayamKampungPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ayamkampung [telur|pedaging|bibit]`);
      }
    }

    case 'produksi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log produksi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (/^\d/.test(sub)) {
          const [telur, susu] = sub.split('|');
          const r = /** @type {Record<string, any>} */ (produksiCatat(id, { telur: parseAngka(telur || '') ?? 0, literSusu: susu ? parseAngka(susu) ?? 0 : 0 }));
          return reply(r.diperbarui ? `🔄 Produksi ${r.tanggal} diperbarui: ${r.telur} telur${r.literSusu ? `, ${r.literSusu} L susu` : ''}.` : `📈 Produksi ${r.tanggal}: ${r.telur} telur${r.literSusu ? `, ${r.literSusu} L susu` : ''} tercatat.`);
        }
        if (sub === 'hapus') {
          produksiHapus(id, args[1] || '');
          return reply('🗑️ Catatan produksi dihapus.');
        }
        const hariRekap = parseAngka(args[1] || '');
        return reply(produksiRekap(id, Number.isFinite(hariRekap) ? hariRekap : 7).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .produksi <telur> [susu L] | rekap [hari] | hapus <YYYY-MM-DD>`);
      }
    }

    case 'ternakharga': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator ternak khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [jenis, berat, skema, harga] = (text || '').split('|').map((s) => s.trim());
        const r = ternakHargaKalk({
          jenis: jenis || 'sapi',
          beratKg: parseAngka(berat || '') ?? 0,
          skema: (skema || 'per_kg').toLowerCase(),
          hargaPerKg: harga ? parseAngka(harga) ?? undefined : undefined,
          hargaEkor: harga ? parseAngka(harga) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ternakharga <sapi|kambing|ayam> | <berat kg> | [per_kg|per_ekor] | [harga]\nTaksiran bobot: .bobottaksir <lingkar dada cm> | <panjang badan cm>`);
      }
    }

    case 'bobottaksir': {
      try {
        const [ld, pb, jenis] = (text || '').split('|').map((s) => s.trim());
        return reply(bobotTaksiran({ lingkarDadaCm: parseAngka(ld || '') ?? 0, panjangBadanCm: parseAngka(pb || '') ?? 0, jenis: jenis || 'sapi' }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .bobottaksir <lingkar dada cm> | <panjang badan cm> | [sapi|kambing]`);
      }
    }

    case 'ikanbudidaya': {
      try {
        return reply(ikanBudidaya((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pakanikan': {
      try {
        return reply(pakanIkanPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'poc': {
      try {
        return reply(pocPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'mendaki': {
      try {
        return reply(mendakiPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jalur': {
      try {
        const [gunung, jalur] = (text || '').split('|').map((s) => s.trim());
        return reply(jalurPendakian(gunung || '', jalur || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jalur <gunung> | [jalur]`);
      }
    }

    case 'kemah':
      return reply(kemahChecklist({ hari: parseAngka(args[0] || '') ?? 2, orang: parseAngka(args[1] || '') ?? 4 }).teks);

    case 'pengamatan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Log pengamatan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const id = m.sender || ctx.sender;
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const [jenis, nama, lokasi, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (pengamatanCatat(id, { jenis, nama, lokasi, catatan: catatan.join('|') || undefined }));
          return reply(`🔭 ${r.nama} (${r.jenis}) tercatat di ${r.lokasi} — ${r.tanggal}.`);
        }
        if (sub === 'list') {
          const daftar = pengamatanList(id, sub === 'list' ? undefined : undefined);
          if (!daftar.length) return reply('Log kosong. Catat: .pengamatan catat <burung|tanaman> | <nama> | [lokasi]');
          return reply(`🔭 *Log (${daftar.length})*\n${daftar.map((r) => `◉ #${r.id} ${r.nama} — ${r.jenis} · ${r.lokasi} · ${r.tanggal}`).join('\n')}`);
        }
        if (sub === 'hapus') {
          pengamatanHapus(id, args[1] || '');
          return reply('🗑️ Catatan pengamatan dihapus.');
        }
        return reply(pengamatanRekap(id).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pengamatan catat <burung|tanaman> | <nama> | [lokasi] | list | rekap | hapus <id>`);
      }
    }

    // ================= HIBURAN (API) =================
    case 'anime': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari anime khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!apiLaju(m.chat, 'anime')) return reply('⏳ Tunggu ±5 detik sebelum cari anime lagi.');
      const tolak = cekApiKuota('anime');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:anime:${(text || '').trim().toLowerCase()}`, 600_000, () => animeCari((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .anime <judul> · .animewed [senin-minggu]`);
      }
    }

    case 'animewed': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jadwal anime khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await denganCache(`api:animewed:${(text || '').trim().toLowerCase()}`, 600_000, () => animeJadwal((text || '').trim().toLowerCase() || undefined));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'film': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari film khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tolak = cekApiKuota('film');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:film:${(text || '').trim().toLowerCase()}`, 600_000, () => filmCari((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .film <judul> (cakupan film animasi — sumber MAL)`);
      }
    }

    case 'topfilm': {
      try {
        const r = await denganCache('api:topfilm', 3_600_000, () => boxOffice());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'jadtv': {
      const isi = (text || '').trim() || String(quoted?.text || '').trim();
      try {
        if (/^https?:\/\//.test(isi)) return reply((/** @type {Record<string, any>} */ (await jadwalTv(isi))).teks || 'Tidak ada jadwal terbaca.');
        const r = /** @type {Record<string, any>} */ (jadwalTvScrape(isi));
        if (!r.ok) return reply(`❌ ${r.pesan || 'Struktur halaman tidak dikenali.'}`);
        const baris = r.tabel.map((t) => t.baris.map((b) => `◉ ${b.join(' — ')}`).join('\n')).join('\n\n');
        return reply(`📺 *Jadwal TV*\n${baris}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jadtv <html tabel jadwal> atau <url>`);
      }
    }

    case 'eventjadwal': {
      try {
        const r = await eventJadwal((text || '').trim().toLowerCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .eventjadwal [kota]`);
      }
    }

    // ================= BENCANA & CUACA (API PUBLIK) =================
    case 'gempa': {
      if (!apiLaju(m.chat, 'gempa')) return reply('⏳ Tunggu ±5 detik sebelum cek gempa lagi.');
      try {
        const r = await denganCache('api:gempa', 60_000, () => gempaTerkini());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'gempaglobal': {
      if (!apiLaju(m.chat, 'gempaglobal')) return reply('⏳ Tunggu ±5 detik sebelum cek lagi.');
      try {
        const r = await denganCache('api:gempaglobal', 300_000, () => gempaGlobal());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'peringatan': {
      try {
        const r = await denganCache('api:peringatan', 300_000, () => peringatanCuaca());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'vulkanik': {
      try {
        const r = await statusVulkanik((text || '').trim().toLowerCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .vulkanik [merapi|semeru|...]`);
      }
    }

    case 'banjir': {
      try {
        const r = await denganCache(`api:banjir:${(text || 'jbd').trim().toLowerCase()}`, 120_000, () => banjirKota((text || '').trim().toLowerCase() || 'jbd'));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .banjir [jbd|bdg|sby|srk|mks|tgr]`);
      }
    }

    case 'hotspot': {
      try {
        const r = await hotspot();
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pemadaman': {
      try {
        const r = await pemadamanCari((text || '').trim().toLowerCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'cuacadetail': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cuaca detail 7 hari khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!apiLaju(m.chat, 'cuacadetail')) return reply('⏳ Tunggu ±5 detik sebelum cek cuaca lagi.');
      const tolak = cekApiKuota('cuacadetail');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:cuaca:${(text || '').trim().toLowerCase()}`, 900_000, () => cuacaDetail((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cuacadetail <nama kota>`);
      }
    }

    case 'udara': {
      try {
        const r = await denganCache(`api:udara:${(text || '').trim().toLowerCase()}`, 900_000, () => udaraCek((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .udara <nama kota>`);
      }
    }

    // ================= BERITA (RSS) =================
    case 'berita': {
      const tolak = cekApiKuota('berita');
      if (tolak) return reply(tolak);
      try {
        const r = await denganCache(`api:berita:${(text || 'antara').trim().toLowerCase()}`, 600_000, () => beritaTerbaru((text || '').trim().toLowerCase() || undefined));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .berita [antara|kompas|detik|cnn|tempo]`);
      }
    }

    case 'beritatech': {
      try {
        return reply((await denganCache('api:beritatech', 600_000, () => beritaTech())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'esports': {
      try {
        return reply((await denganCache('api:esports', 600_000, () => beritaEsports())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'beritadaerah': {
      try {
        return reply((await denganCache(`api:beritadaerah:${(text || 'jogja').trim().toLowerCase()}`, 600_000, () => beritaDaerah((text || '').trim().toLowerCase() || 'jogja'))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .beritadaerah [jogja|surabaya|medan|makassar|semarang|bandung]`);
      }
    }

    case 'pengumuman': {
      try {
        return reply((await denganCache('api:pengumuman', 600_000, () => pengumumanGov())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'hiburanberita': {
      try {
        return reply((await denganCache('api:hiburan', 600_000, () => beritaHiburan())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'cekfakta': {
      try {
        const r = await cekFakta((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .cekfakta <kata kunci isu>`);
      }
    }

    case 'wayback': {
      try {
        const r = await waybackCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wayback <url>`);
      }
    }

    // ================= ISLAM & MUSIK (API PUBLIK) =================
    case 'sholat': {
      try {
        const [kota, tanggal] = (text || '').split('|').map((s) => s.trim());
        const r = await denganCache(`api:sholat:${(kota || '').toLowerCase()}:${tanggal || 'hari-ini'}`, 10_800_000, () => sholatJadwal(kota || '', tanggal || null));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sholat <nama kota> | [YYYY-MM-DD]`);
      }
    }

    case 'imsakiyah': {
      try {
        const [kota, tanggal] = (text || '').split('|').map((s) => s.trim());
        const r = await denganCache(`api:imsakiyah:${(kota || '').toLowerCase()}`, 10_800_000, () => imsakiyah(kota || '', tanggal || null));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .imsakiyah <nama kota> | [YYYY-MM-DD]`);
      }
    }

    case 'quran': {
      try {
        const [surat, ayat] = (text || '').split('|').map((s) => s.trim());
        const r = await denganCache(`api:quran:${(surat || '').toLowerCase()}:${ayat || ''}`, 86_400_000, () => quranCari(surat || '', ayat ? parseAngka(ayat) ?? null : null));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .quran <nomor/nama surat> | [nomor ayat]`);
      }
    }

    case 'hadits': {
      try {
        const r = await haditsAcak((text || '').trim().toLowerCase() || null);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hadits [bukhari|muslim|abudawud|tirmidzi|nasai|ibumajah]`);
      }
    }

    case 'kamusen': {
      try {
        const r = await kamusEn((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kamusen <kata inggris>`);
      }
    }

    case 'lirik': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari lirik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const [judul, artis] = (text || '').split('|').map((s) => s.trim());
        const r = await lirikCari(judul || '', artis || null);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .lirik <judul> | [artis]`);
      }
    }

    case 'radio': {
      try {
        const r = await radioCari((text || '').trim() || null);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .radio [kata kunci] · genre: .radiogenre <tag>`);
      }
    }

    case 'radiogenre': {
      try {
        const r = await radioGenre((text || '').trim().toLowerCase());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .radiogenre <tag, mis. dangdut|jazz|rock>`);
      }
    }

    case 'mbsearch': {
      try {
        const r = await musicBrainzCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .mbsearch <nama artis>`);
      }
    }

    case 'resepapi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cari resep khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await resepApiCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resepapi <bahan utama, mis. ayam>`);
      }
    }

    // ================= PASAR & HARGA (API) =================
    case 'kurs': {
      try {
        const [kode] = (text || '').trim().split(/\s+/);
        return reply((await denganCache('api:kurs', 10_800_000, () => kursCari(kode || undefined))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kurs [kode mata uang, mis. IDR] · konversi: .kurskonvert 100 USD IDR`);
      }
    }

    case 'kurskonvert': {
      try {
        const [nilai, dari, ke] = (text || '').trim().split(/\s+/);
        return reply((await denganCache(`api:kurskonv:${(dari || 'USD').toUpperCase()}:${(ke || 'IDR').toUpperCase()}`, 10_800_000, () => kursKonvert(parseAngka(nilai || '') ?? 0, (dari || 'USD').toUpperCase(), (ke || 'IDR').toUpperCase()))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kurskonvert <nilai> <dari> <ke>`);
      }
    }

    case 'kripto': {
      const tolak = cekApiKuota('kripto');
      if (tolak) return reply(tolak);
      try {
        if (!apiLaju(m.chat, 'kripto')) return reply('⏳ Tunggu ±5 detik sebelum cek kripto lagi.');
        return reply((await denganCache(`api:kripto:${(text || '').trim()}`, 120_000, () => kriptoCari((text || '').trim() || undefined))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kripto [bitcoin|ethereum|...] · watchlist: .kriptowatch <koin>`);
      }
    }

    case 'kriptowatch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Watchlist kripto khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await kriptoWatchlist(m.chat, (text || '').trim() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kriptowatch [bitcoin] — tanpa argumen = tampilkan watchlist`);
      }
    }

    case 'saham': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek saham khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tolak = cekApiKuota('saham');
      if (tolak) return reply(tolak);
      try {
        if (!apiLaju(m.chat, 'saham')) return reply('⏳ Tunggu ±5 detik sebelum cek saham lagi.');
        return reply((await denganCache(`api:saham:${(text || '').trim().toUpperCase()}`, 120_000, () => sahamCari((text || '').trim().toUpperCase() || undefined))).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .saham <simbol, mis. BBCA.JK> · watchlist: .sahamwatch`);
      }
    }

    case 'sahamwatch': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Watchlist saham khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      try {
        const r = await sahamWatchlist(m.chat, (text || '').trim().toUpperCase() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sahamwatch [BBCA.JK]`);
      }
    }

    case 'birate':
      return reply((await denganCache('api:birate', 21_600_000, () => biRate())).teks);

    case 'feargreed':
      return reply((await denganCache('api:feargreed', 1_800_000, () => fearGreed())).teks);

    case 'indeks':
      return reply((await denganCache('api:indeks', 300_000, () => indeksGlobal())).teks);

    case 'hargapangan': {
      try {
        return reply(hargaPangan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargapangan [beras|cabai|...]`);
      }
    }

    case 'hargabangunan': {
      try {
        return reply(hargaBangunan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargabangunan [semen|besi|...]`);
      }
    }

    case 'hargabekas': {
      try {
        return reply(hargaBekas((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .hargabekas [beat|nmax|avanza|...]`);
      }
    }

    case 'linkproduk': {
      try {
        const [marketplace, keyword] = (text || '').split('|').map((s) => s.trim());
        return reply(linkProduk((marketplace || 'shopee').toLowerCase(), keyword || '').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .linkproduk <shopee|tokopedia|lazada|blibli> | <kata kunci>`);
      }
    }

    // ================= TEMUAN TERDEKAT (OVERPASS) =================
    case 'faskes':
    case 'spbu':
    case 'restarea':
    case 'wisatadekat':
    case 'kulinerdekat':
    case 'penginapan':
    case 'atm':
    case 'masjid':
    case 'terminal':
    case 'toilet': {
      const koordinat = (text || '').match(/(-?\d+[.,]?\d*)\s*,\s*(-?\d+[.,]?\d*)/);
      const lat = koordinat ? parseFloat(koordinat[1].replace(',', '.')) : null;
      const lon = koordinat ? parseFloat(koordinat[2].replace(',', '.')) : null;
      if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return reply('Format: .<command> <lat>,<lon> — atau kirim lokasi WhatsApp lalu reply dengan command.\nContoh: .spbu -6.2,106.8');
      }
      try {
        const peta = {
          faskes: faskesTerdekat,
          spbu: spbuTerdekat,
          restarea: restAreaTerdekat,
          wisatadekat: wisataTerdekat,
          kulinerdekat: kulinerDekatCari,
          penginapan: penginapanTerdekat,
          atm: atmTerdekat,
          masjid: masjidTerdekat,
          terminal: terminalTerdekat,
          toilet: toiletTerdekat,
        };
        const r = await peta[command](lat, lon);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= UTILITAS API =================
    case 'tsstext': {
      const teks = (text || '').trim();
      try {
        const [isi, bahasa] = teks.split('|').map((s) => s.trim());
        const r = ttsUrl(isi || '', { bahasa: bahasa || 'id' });
        return reply(`${r.teks}\n\n${r.url}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tsstext <teks> | [bahasa: id|en|ja|ar|su|jv]`);
      }
    }

    case 'terjemah': {
      try {
        const [teks, target] = (text || '').split('|').map((s) => s.trim());
        const r = await terjemahTeks(teks || '', target || 'id');
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .terjemah <teks> | [kode bahasa target, mis. id|en|ja]`);
      }
    }

    case 'kbbi': {
      try {
        const r = await denganCache(`api:kbbi:${(text || '').trim().toLowerCase()}`, 86_400_000, () => kbbiCari((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kbbi <kata baku>`);
      }
    }

    case 'goldenhour': {
      try {
        const [lat, lon, tanggal] = (text || '').split(/[\s,]+/).filter(Boolean);
        const r = await goldenHour(parseAngka(lat || '') ?? 0, parseAngka(lon || '') ?? 0, tanggal || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .goldenhour <lat> <lon> [YYYY-MM-DD]`);
      }
    }

    case 'pasangsurut': {
      try {
        const [lat, lon] = (text || '').split(/[\s,]+/).filter(Boolean);
        const r = await pasangSurut(parseAngka(lat || '') ?? 0, parseAngka(lon || '') ?? 0);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pasangsurut <lat> <lon>`);
      }
    }

    // ================= NET INFO (API) =================
    case 'ipwhois': {
      try {
        const r = await ipWhois((text || '').trim() || undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ipwhois [alamat IP]`);
      }
    }

    case 'domaincek': {
      try {
        const r = await domainCek((text || '').trim());
        return reply(`${r.teks}\n\n${sslExpirySaran((text || '').trim())}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .domaincek <domain, mis. contoh.id>`);
      }
    }

    case 'githubstats': {
      try {
        const r = await denganCache(`api:ghstats:${(text || '').trim().toLowerCase()}`, 600_000, () => githubStats((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .githubstats <pemilik/repo>`);
      }
    }

    case 'githubrelease': {
      try {
        const r = await denganCache(`api:ghrel:${(text || '').trim().toLowerCase()}`, 3_600_000, () => githubRelease((text || '').trim()));
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .githubrelease <pemilik/repo>`);
      }
    }

    case 'usernamecek': {
      try {
        const r = await usernameCek((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .usernamecek <nama pengguna tanpa @>`);
      }
    }

    case 'screenshot': {
      const url = (text || '').trim();
      try {
        const r = screenshotCek(url);
        return reply(`${r.teks}\n\n${r.preview}`);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .screenshot <url>`);
      }
    }

    case 'preview': {
      try {
        const r = await previewMeta((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .preview <url>`);
      }
    }

    case 'wallpaperweb': {
      try {
        const r = await wallpaperCari((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .wallpaperweb <kata kunci>`);
      }
    }

    case 'stikerweb': {
      try {
        return reply(stikerCari((text || '').trim()).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .stikerweb <kata kunci>`);
      }
    }

    case 'gambarai': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Generator gambar AI khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const tolak = cekApiKuota('gambarai');
      if (tolak) return reply(tolak);
      try {
        const r = gambarAi((text || '').trim());
        await sock.sendMessage(m.chat, { image: { url: r.url }, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .gambarai <deskripsi gambar 3-500 char>`);
      }
      return true;
    }

    case 'aichat': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Chat AI khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!apiLaju(m.chat, 'aichat', 10_000)) return reply('⏳ Chat AI dipakai berturut-turut — tunggu ±10 detik.');
      const tolak = cekApiKuota('aichat');
      if (tolak) return reply(tolak);
      try {
        const r = await aiChat((text || '').trim());
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .aichat <pertanyaan>`);
      }
    }

    // ================= LAYANAN PUBLIK (BANK + API KUSTOM) =================
    case 'resi': {
      try {
        const [kurir, nomor] = (text || '').split('|').map((s) => s.trim());
        const r = await resiCek((kurir || '').toLowerCase(), nomor || '');
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .resi <jne|jnt|sicepat|anteraja|pos|spx> | <nomor resi>`);
      }
    }

    case 'kereta': {
      try {
        return reply((await keretaJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kereta [kota asal, mis. jakarta]`);
      }
    }

    case 'lowongan': {
      try {
        return reply((await lowonganCari((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .lowongan [bidang, mis. programmer]`);
      }
    }

    case 'beasiswa': {
      try {
        return reply((await beasiswaInfo((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .beasiswa [lpdp|erasmus|...]`);
      }
    }

    case 'imei': {
      try {
        return reply((await imeiInfo((text || '').trim())).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .imei <15 digit IMEI>`);
      }
    }

    case 'tariftol': {
      try {
        return reply((await tarifTol((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .tariftol [rute, mis. cipularang]`);
      }
    }

    case 'krl': {
      try {
        return reply((await krlJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .krl [lin, mis. bogor|bekasi]`);
      }
    }

    case 'transjakarta': {
      try {
        return reply((await transjakartaJadwal((text || '').trim() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .transjakarta [nomor koridor 1-13]`);
      }
    }

    case 'kapal': {
      try {
        return reply((await kapalJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kapal [pelabuhan, mis. merak]`);
      }
    }

    case 'bus': {
      try {
        return reply((await busJadwal((text || '').trim().toLowerCase() || undefined)).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .bus [kota/rute, mis. bandung]`);
      }
    }

    // ================= DAFTAR COMMAND =================
    case 'daftar': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Daftar command khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const r = menuTampil((text || '').trim().toLowerCase() || undefined);
      return reply(r.teks);
    }

    // ================= RUTE & MESIN EKSTERNAL =================
    case 'rute': {
      try {
        const [asal, tujuan, kecepatan] = (text || '').split('|').map((s) => s.trim());
        const pAsal = (asal || '').match(/(-?\d+[.,]?\d*)\s*,\s*(-?\d+[.,]?\d*)/);
        const pTujuan = (tujuan || '').match(/(-?\d+[.,]?\d*)\s*,\s*(-?\d+[.,]?\d*)/);
        if (!pAsal || !pTujuan) return reply('Format: .rute <lat,lon asal> | <lat,lon tujuan> | [kecepatan km/jam]');
        const r = await ruteCek({
          asalLat: parseFloat(pAsal[1].replace(',', '.')),
          asalLon: parseFloat(pAsal[2].replace(',', '.')),
          tujuanLat: parseFloat(pTujuan[1].replace(',', '.')),
          tujuanLon: parseFloat(pTujuan[2].replace(',', '.')),
          namaAsal: asal, namaTujuan: tujuan,
          kecepatan: kecepatan ? parseAngka(kecepatan) ?? undefined : undefined,
        });
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .rute <lat,lon asal> | <lat,lon tujuan>`);
      }
    }

    case 'ocr': {
      const path = (text || '').trim();
      try {
        return reply(ocrPerintah(path).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ocr <path gambar di server> [bahasa ind+eng]`);
      }
    }

    case 'whisper': {
      const path = (text || '').trim();
      try {
        return reply(whisperPerintah(path).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .whisper <path audio di server> [model tiny|base|small|medium|large]`);
      }
    }

    // ================= KALKULATOR HARIAN =================
    case 'kendaraan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator pajak & SIM khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'pajak') {
          const njkb = parseAngka(args[1]);
          if (!njkb) return reply('Format: .kendaraan pajak <NJKB> [bobot%] [hari telat]\nContoh: .kendaraan pajak 100000000 1.2 30');
          const bobot = args[2] ? parseAngka(args[2]) : undefined;
          const telat = args[3] ? parseAngka(args[3]) : undefined;
          return reply(
            formatPajakKendaraan(
              pajakKendaraan({
                njkb,
                bobotPersen: bobot,
                dendaHariTerlambat: telat ?? 0,
              }),
            ),
          );
        }
        if (sub === 'sim') {
          const tgl = (args[1] || '').trim();
          if (!tgl) return reply('Format: .kendaraan sim <terbit YYYY-MM-DD>\nContoh: .kendaraan sim 2023-06-15');
          return reply(formatSimJadwal(simJadwal(tgl)));
        }
        return reply('Format:\n◉ .kendaraan pajak <NJKB> [bobot%] [hari telat]\n◉ .kendaraan sim <terbit YYYY-MM-DD>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'perjalanan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Biaya perjalanan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .perjalanan <jarak> <km/liter> <harga bbm> [tol km] [tol/km] [parkir] [makan] [penginapan] [orang]\n' +
            'Contoh: .perjalanan 300 12 10000 80 1000 20000 50000',
        );
      }
      const p = isi.split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        const hasil = biayaPerjalanan({
          jarakKm: p[0],
          konsumsiKmLiter: p[1],
          hargaBbm: p[2],
          tolKm: p[3] || 0,
          tolPerKm: p[4] || 0,
          parkir: p[5] || 0,
          makan: p[6] || 0,
          penginapan: p[7] || 0,
          orang: p[8] || 1,
        });
        return reply(formatPerjalanan(hasil));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'karbon': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Jejak karbon khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .karbon [kwh] [bensin L] [gas kg] [pesawat km] [motor km] [mobil km]\n' +
            'Contoh: .karbon 150 20 5 0 800 300',
        );
      }
      const p = isi.split(/\s+/).map((s) => parseAngka(s) ?? 0);
      try {
        return reply(
          formatKarbon(
            karbonHitung({
              listrikKwh: p[0] || 0,
              bensinLiter: p[1] || 0,
              gasKg: p[2] || 0,
              penerbanganKm: p[3] || 0,
              motorKm: p[4] || 0,
              mobilKm: p[5] || 0,
            }),
          ),
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'listrik': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Hitung tagihan listrik khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const p = ((text || '').trim().split(/\s+/).map((s) => parseAngka(s) ?? 0));
      if (!p[0]) {
        return reply('Format: .listrik <kwh> [tarif/kwh] [admin]\nContoh: .listrik 250');
      }
      try {
        return reply(formatListrik(listrikHitung({ kwh: p[0], tarif: p[1] || undefined, admin: p[2] || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tagihan':
    case 'airtagihan': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Hitung tagihan air khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .tagihan <m3> [golongan a|b|usaha|toko]\nContoh: .tagihan 15 b',
        );
      }
      const p = isi.split(/\s+/);
      try {
        return reply(formatAir(airHitung({ m3: parseAngka(p[0]) ?? 0, golongan: p[1] || undefined })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bbm': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kalkulator BBM khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'banding') {
          const p = args.slice(1).map((s) => parseAngka(s) ?? 0);
          if (!p[0] || !p[1] || !p[2] || !p[3]) {
            return reply('Format: .bbm banding <km/l A> <km/l B> <jarak> <harga>\nContoh: .bbm banding 40 12 300 10000');
          }
          return reply(formatBandingKonsumsi(bandingkanKonsumsi({ a: p[0], b: p[1], jarakKm: p[2], hargaLiter: p[3] })));
        }
        const p = args.map((s) => parseAngka(s) ?? 0);
        if (!p[0] || !p[1] || !p[2]) {
          return reply('Format: .bbm <jarak> <liter> <harga>\nContoh: .bbm 300 20 10000\nBanding: .bbm banding <km/l A> <km/l B> <jarak> <harga>');
        }
        return reply(formatBbm(bbmKonversi({ jarakKm: p[0], liter: p[1], hargaLiter: p[2] })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= JAWAB KUIS BANK BARU =================
    case 'jawab': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kuis premium khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) return reply('Jawaban kosong. Contoh: .jawab b');
      const r = kuisJawab(m.chat, isi);
      if (!r || 'error' in r) {
        return reply(
          'Tidak ada kuis aktif atau jawaban tak bisa dinilai.\nMulai: .kuis bendera|ibukota|sains|harga',
        );
      }
      const status = r.benar ? '✅ *Benar!*' : `❌ Salah — jawaban: *${r.jawabanBenar}*`;
      if (r.selesai && r.pesan) return reply(`${status}\n\n${r.pesan}`);
      return reply(
        `${status}${r.fakt ? `\n💡 ${r.fakt}` : ''}\nSkor: ${r.skor.benar} benar / ${r.skor.salah} salah\nSoal ${r.nomor}/${r.total} — sisa ${r.sisa}`,
      );
    }

    // ================= CEK WEB & VALIDASI NIK =================
    case 'cekweb': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Cek status website khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const url = (args[0] || '').trim();
      if (!url) {
        return reply('Format: .cekweb <url>\nContoh: .cekweb https://example.com');
      }
      try {
        return reply(formatUptime(await cekStatus(url)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'nik': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Validasi NIK khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const raw = (args[0] || '').replace(/\D/g, '');
      if (!raw) {
        return reply(
          'Format: .nik <16 digit NIK>\nContoh: .nik 3201010101800001\n\n_Kode wilayah, tanggal lahir & gender dicek dari strukturnya._',
        );
      }
      return reply(formatNik(validasiNik(raw)));
    }

    // ================= DATA SEHAT & KAMUS DAERAH =================
    case 'gizi': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Tabel gizi pangan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .gizi <pangan> — nilai per 100 g\n' +
            'Contoh: .gizi tempe · Hitung porsi: .gizihitung nasi putih 200; telur rebus 100',
        );
      }
      if (/^list$/i.test(isi)) {
        return reply(`🥗 Pangan tersedia (${TABEL_GIZI.length}):\n◉ ${TABEL_GIZI.map((p) => p.nama).join('\n◉ ')}`);
      }
      const item = gizi(isi);
      if (!item) {
        const saran = saranGizi(isi, 5);
        return reply(
          `Pangan "${isi}" tidak ada di tabel.\n` +
            (saran.length ? `Maksudmu: ${saran.join(', ')}?` : 'Coba: nasi, ayam, telur, tempe, tahu.'),
        );
      }
      return reply(
        `🥗 *${item.nama}* (per 100 g)\n` +
          `◉ Kalori : ${item.kalori} kkal\n` +
          `◉ Protein: ${item.protein} g\n` +
          `◉ Lemak  : ${item.lemak} g\n` +
          `◉ Karbo  : ${item.karbo} g\n\n_${item.label}_`,
      );
    }

    case 'gizihitung': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Hitung gizi porsi khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          'Format: .gizihitung <pangan gram; pangan gram>\n' +
            'Contoh: .gizihitung nasi putih 200; telur rebus 100',
        );
      }
      const pasangan = isi
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const hasil = s.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)$/);
          return hasil
            ? { nama: hasil[1].trim(), gram: Number(hasil[2].replace(',', '.')) }
            : null;
        });
      if (!pasangan.length || pasangan.some((p) => p === null)) {
        return reply('Format tiap porsi: <nama pangan> <gram>, pisahkan porsi dengan titik-koma.');
      }
      try {
        const total = giziHitung(pasangan);
        const rincian = total.rincian
          .map((r) => `◉ ${r.nama} ${r.gram} g — ${r.kalori} kkal`)
          .join('\n');
        return reply(
          `🥗 *Total Gizi*\n${rincian}\n\n` +
            `◉ Kalori : ${total.total.kalori} kkal\n` +
            `◉ Protein: ${total.total.protein} g\n` +
            `◉ Lemak  : ${total.total.lemak} g\n` +
            `◉ Karbo  : ${total.total.karbo} g`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'p3k': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Panduan pertolongan pertama khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          `⛑️ Kondisi tersedia:\n◉ ${p3kList().join('\n◉ ')}\n\nContoh: .p3k luka bakar`,
        );
      }
      const p = pertolonganPertama(isi);
      if (!p) {
        return reply(`Kondisi "${isi}" tidak ada. Coba: ${p3kList().slice(0, 4).join(', ')}`);
      }
      return reply(
        `⛑️ *P3K: ${p.kondisi}*\n` +
          p.langkah.map((s, i) => `${i + 1}. ${s}`).join('\n') +
          (p.hatiHati ? `\n\n⚠️ ${p.hatiHati}` : '') +
          `\n🏥 Ke IGD bila: ${p.keIGD}\n\n_${DISCLAIMER_P3K}_`,
      );
    }

    case 'olahraga': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Program olahraga harian khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const levelRaw = args[0] || '';
      const hariRaw = args[1];
      if (!levelRaw) {
        return reply('Format: .olahraga <pemula|menengah|lanjut> [1-14 hari]\nContoh: .olahraga pemula');
      }
      const lv = resolveLevel(levelRaw);
      if (!lv) return reply('Level tidak dikenal. Pilihan: pemula, menengah, lanjut.');
      try {
        const prog = programOlahraga(lv, { hari: hariRaw ? Number(hariRaw) : null });
        const jadwal = prog.jadwal
          .map((d) => `◉ H${d.hari} ${d.fokus}: ${d.latihan.join(', ')}`)
          .join('\n');
        return reply(
          `💪 *Program ${prog.label} (${prog.jumlahHari} hari)*\n` +
            `Push-up ${prog.repetisi.pushUp}× · squat ${prog.repetisi.squat}× · plank ${prog.repetisi.plankDetik} dtk\n\n` +
            `${jadwal}\n\n💧 ${prog.catatanHidrasi}`,
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kamus': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kamus bahasa daerah khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply(
          '📚 Kamus daerah:\n' +
            Object.entries(BAHASA_DAERAH)
              .map(([k, v]) => `◉ ${v} — .kamus ${k}`)
              .join('\n') +
            '\n\nContoh: .kamus jawa terima kasih',
        );
      }
      const [bahasaRaw, ...frasa] = isi.split(/\s+/);
      const b = resolveBahasa(bahasaRaw);
      if (!b) {
        return reply(
          `Bahasa tidak dikenal. Pilihan: ${Object.values(BAHASA_DAERAH).join(', ')}`,
        );
      }
      const q = frasa.join(' ').trim();
      if (!q) {
        const list = kamusDaerahList(b);
        return reply(
          `📚 *${BAHASA_DAERAH[b]}*\n` +
            list
              .map((f) => `◉ ${f.id} → ${f.daerah}${f.catatan ? ` (${f.catatan})` : ''}`)
              .join('\n') +
            `\n\n_${DISCLAIMER_KAMUS}_`,
        );
      }
      const f = kamusDaerah(b, q);
      if (!f) {
        return reply(`"${q}" tidak ada di kamus ${BAHASA_DAERAH[b]}. Lihat semua: .kamus ${b}`);
      }
      return reply(
        `📚 *${f.id} → ${f.daerah}* (${BAHASA_DAERAH[b]})` +
          (f.catatan ? `\n${f.catatan}` : '') +
          `\n\n_${DISCLAIMER_KAMUS}_`,
      );
    }

    // ================= STUDIO MEDIA (SHARP LOKAL) =================
    case 'efek': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Efek foto khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const sub = (args[0] || '').toLowerCase();
      if (!sub || sub === 'list' || sub === 'bantuan') {
        return reply(
          'Jenis efek:\n' +
            '◉ grayscale, sepia, blur, sharpen\n' +
            '◉ negatif, vintage, kontras, hangat\n\n' +
            'Kirim/quote gambar lalu: .efek <jenis>',
        );
      }
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dulu, lalu ketik .efek <jenis>.');
      }
      try {
        const buffer = await efekFoto(await downloadMedia(sock, quoted), sub);
        await sock.sendMessage(
          m.chat,
          {
            image: buffer,
            mimetype: 'image/jpeg',
            caption: `✨ Efek *${sub}*`,
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'meme': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Meme generator khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dengan caption: .meme <teks atas>|<teks bawah>');
      }
      const [atas, bawah] = (text || '').split('|').map((s) => s.trim());
      if (!atas) {
        return reply('Format: .meme <teks atas>|<teks bawah>\nBagian bawah opsional.');
      }
      try {
        const buffer = await memeCaption(await downloadMedia(sock, quoted), atas, bawah || null);
        await sock.sendMessage(
          m.chat,
          { image: buffer, mimetype: 'image/png', caption: '😂 Meme jadi', contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'kolase': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Kolase foto khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!mime || !/^image\//.test(mime)) {
        return reply('Kirim/quote gambar dulu — .kolase buat 4 panel efek berbeda.');
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const buffer = await kolaseFoto(
          await Promise.all([
            efekFoto(media, 'grayscale'),
            efekFoto(media, 'sepia'),
            efekFoto(media, 'hangat'),
            efekFoto(media, 'kontras'),
          ]),
          { kolom: 2 },
        );
        await sock.sendMessage(
          m.chat,
          {
            image: buffer,
            mimetype: 'image/jpeg',
            caption: '🖼️ Kolase 4 efek (b/w, sepia, hangat, kontras)',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'wallpaper': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Wallpaper kutipan khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply('Format: .wallpaper <teks>|<penulis>\nPenulis opsional.\nContoh: .wallpaper Pelan-pelan tapi terus|Shiro');
      }
      const [teks, penulis] = isi.split('|').map((s) => s.trim());
      try {
        const png = await wallpaperKutipan({ teks, penulis: penulis || null });
        await sock.sendMessage(
          m.chat,
          {
            image: png,
            mimetype: 'image/png',
            caption: '📱 Wallpaper 1080×1350 jadi',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'thumb':
    case 'thumbnail': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Thumbnail maker khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi) {
        return reply('Format: .thumbnail <judul>|<sub>\nSub opsional.\nContoh: .thumbnail Tutorial Jahit Tas|Untuk pemula');
      }
      const [judul, sub] = isi.split('|').map((s) => s.trim());
      try {
        const png = await buatThumbnail({ judul, sub: sub || null });
        await sock.sendMessage(
          m.chat,
          {
            image: png,
            mimetype: 'image/png',
            caption: '🎬 Thumbnail 1280×720 jadi',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'qrlogo': {
      if (!isPremium) {
        await alert.premiumAlert(
          'QR berlogo khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      const isi = (text || '').trim();
      if (!isi && (!mime || !/^image\//.test(mime))) {
        return reply('Format: .qrlogo <teks> — opsional reply gambar untuk logo di tengah.');
      }
      if (!isi) return reply('Teks QR wajib. Contoh: .qrlogo wa.me/628xxx');
      try {
        const logo = mime && /^image\//.test(mime) ? await downloadMedia(sock, quoted) : null;
        const png = await qrBerlogo({ data: isi, logo });
        await sock.sendMessage(
          m.chat,
          {
            image: png,
            mimetype: 'image/png',
            caption: `🔳 QR berlogo\n\nIsi: ${isi}`,
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'qrdecode': {
      if (!isPremium) {
        await alert.premiumAlert(
          'Baca QR khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!mime) return reply('Reply gambar/sticker QR dengan caption .qrdecode');
      try {
        await decodeQr(await downloadMedia(sock, quoted));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'sticker2': {
      if (!isPremium) {
        await alert.premiumAlert(
          'GIF → stiker WebP khusus pengguna premium 💎\n\n' +
            'Paket trial 3 hari gratis: ketik .claim\nLihat paket: .plans',
        );
        return true;
      }
      if (!mime || !/gif/.test(mime)) {
        return reply('Reply GIF dengan caption .sticker2 — jadi stiker animasi 512×512.');
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const sticker = await gifKeWebpSticker(media);
        await sock.sendMessage(m.chat, { sticker }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    // ================= STICKER → IMAGE =================
    case 'toimg':
    case 'toimage': {
      if (!/webp|sticker/.test(mime)) {
        return reply('Reply sticker dengan caption .toimg');
      }
      try {
        const media = await downloadMedia(sock, quoted);
        const png = await sharp(media).png().toBuffer();
        await sock.sendMessage(
          m.chat,
          { image: png, caption: '🖼️ Sticker → Image', contextInfo: styleContext() },
          { quoted: m },
        );
      } catch (err) {
        reply(`❌ Gagal konversi sticker: ${err.message}`);
      }
      return true;
    }

    default:
      return false;
  }
}
