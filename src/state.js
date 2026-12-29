// State runtime yang bisa diubah lewat command owner.
// Tidak dipersisten — reset setiap bot restart.
// Kenapa object, bukan export let? Import ESM bersifat read-only,
// jadi nilai mutable harus berupa properti dari object yang di-export.

export const state = {
  /** true = hanya owner yang bisa pakai bot; false = publik. */
  self: false,
  /** true = bot otomatis menandai pesan sebagai dibaca. */
  autoread: false,
  /** true = kirim pesan sambutan saat member baru masuk group. */
  welcome: true,
  /** true = kirim pesan perpisahan saat member keluar group. */
  goodbye: true,
};
