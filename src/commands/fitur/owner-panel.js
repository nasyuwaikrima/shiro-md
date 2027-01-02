// Panel statistik owner: ringkasan kesehatan bot dalam satu command
// (.panelowner). Owner-only. Data dibaca langsung dari file db di DATA_DIR
// (read-only) + statistik runtime — tanpa memutasi apa pun.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from '../../paths.js';
import { apiStat } from '../../lib/apicache.js';
import { menuKategoriDaftar } from '../../lib/menu-katalog.js';

/** Baca JSON db (return {} bila tidak ada/rusak). @param {string} file */
function bacaDb(file) {
  try {
    const p = join(DATA_DIR, file);
    if (!existsSync(p)) return {};
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return {};
  }
}

/** Ukuran file bila ada (byte). @param {string} file */
function ukuran(file) {
  try {
    const p = join(DATA_DIR, file);
    return existsSync(p) ? statSync(p).size : 0;
  } catch {
    return 0;
  }
}

/** Jumlah file db (*.json) di data dir. */
function jumlahFileDb() {
  try {
    return readdirSync(DATA_DIR).filter((f) => f.endsWith('.json') && !f.endsWith('.meta.json')).length;
  } catch {
    return 0;
  }
}

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { command, reply, isOwner } = ctx;
  if (command !== 'panelowner') return false;

  if (!isOwner) {
    await ctx.alert.premiumAlert('Panel owner khusus pemilik bot 🛡️');
    return true;
  }

  const users = bacaDb('users.json');
  const premium = bacaDb('premium.json');
  const groups = bacaDb('groups.json');
  const subs = bacaDb('subscriptions.json');
  const quota = bacaDb('apiquota.json');

  const totalUser = Object.keys(users).length;
  const premiumUser = Object.values(premium).filter((p) => p && (p.expiry === null || (typeof p.expiry === 'number' && p.expiry > Date.now()))).length;
  const totalGrup = Object.keys(groups).length;
  const grupPremium = Object.values(groups).filter((g) => g && (g.premiumUntil === null || (typeof g.premiumUntil === 'number' && g.premiumUntil > Date.now()))).length;
  const subAktif = Object.values(subs).filter((s) => s && s.status === 'active').length;

  const hariIni = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const pakaiApi = Object.values(quota).filter((q) => q && q.tanggal === hariIni).reduce((t, q) => t + (q.poin || 0), 0);
  const penggunaApi = Object.values(quota).filter((q) => q && q.tanggal === hariIni).length;

  const uptime = process.uptime();
  const jam = Math.floor(uptime / 3600);
  const menit = Math.floor((uptime % 3600) / 60);
  const mem = Math.round(process.memoryUsage().rss / 1024 / 1024);

  const totalKategori = menuKategoriDaftar().length;

  const daftarDb = ['users.json', 'groups.json', 'premium.json', 'subscriptions.json', 'apiquota.json']
    .map((f) => `◉ ${f}: ${(ukuran(f) / 1024).toFixed(1)} KB`)
    .join('\n');

  const teks = [
    '🛡️ *PANEL OWNER*',
    '',
    `◉ Uptime : ${jam}j ${menit}m · RAM ${mem} MB`,
    `◉ Pengguna : ${totalUser} terdaftar`,
    `◉ Premium user : ${premiumUser}`,
    `◉ Grup : ${totalGrup} tercatat · ${grupPremium} premium`,
    `◉ Subscription aktif : ${subAktif}`,
    '',
    `📊 *API hari ini*`,
    `◉ Poin terpakai : ${pakaiApi} · oleh ${penggunaApi} pengguna`,
    `◉ Cache modul : ${apiStat().cacheAktif ? 'aktif' : 'off'} (${apiStat().entriCache} entri)`,
    `◉ Rate limit : ${apiStat().lajuAktif ? 'aktif' : 'off'}`,
    '',
    `📦 *Katalog*`,
    `◉ ${totalKategori} kategori command · 700/700 fitur`,
    `◉ File db : ${jumlahFileDb()} JSON`,
    daftarDb,
  ].join('\n');
  await reply(teks);
  return true;
}
