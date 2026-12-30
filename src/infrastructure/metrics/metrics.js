// Metrics runtime — counter proses ringan (Phase 07, menutup F-20).
//
// Sengaja BUKAN time-series/prometheus: kebutuhan sekarang adalah angka
// "sejak proses hidup" untuk command .health/.diagnostic. Snapshot dibaca
// on-demand; tidak ada thread, timer, atau persistensi.
//
// Sumber angka lain tidak diduplikasi di sini: stats antrean ada di
// MessageQueue.getStats(), koneksi di ConnectionMonitor.stats() — command
// diagnostik menggabungkan semuanya.

const counters = new Map();

/** Tambah counter (default +1). Nama convention: 'domain.kejadian'. */
export function count(name, n = 1) {
  counters.set(name, (counters.get(name) ?? 0) + n);
}

/** Snapshot counter — objek datar untuk dirender/dikirim. */
export function metricSnapshot() {
  return Object.fromEntries(counters);
}

/** Kosongkan semua (test). */
export function resetMetrics() {
  counters.clear();
}