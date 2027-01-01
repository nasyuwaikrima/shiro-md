import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Root proyek (tempat package.json berada). */
export const ROOT = path.resolve(__dirname, '..');

export const SRC = __dirname;
// SHIRO_DATA_DIR: override lokasi data (dipakai test supaya tidak menyentuh
// data asli, atau saat deploy dengan direktori data terpisah).
export const DATA_DIR = process.env.SHIRO_DATA_DIR || path.join(ROOT, 'data');
export const SESSION_DIR = path.join(ROOT, 'session');
export const PLUGINS_DIR = path.join(SRC, 'plugins');
export const COMMANDS_DIR = path.join(SRC, 'commands');
export const USERS_DB = path.join(DATA_DIR, 'users.json');
export const OWNER_DB = path.join(DATA_DIR, 'owner.json');
export const PREMIUM_DB = path.join(DATA_DIR, 'premium.json');
export const BANS_DB = path.join(DATA_DIR, 'bans.json');
export const GROUPS_DB = path.join(DATA_DIR, 'groups.json');
export const ORG_DB = path.join(DATA_DIR, 'organizations.json');
export const INCIDENTS_DB = path.join(DATA_DIR, 'incidents.json');
export const GUARDIAN_DB = path.join(DATA_DIR, 'guardian.json');
export const PERMISSIONS_DB = path.join(DATA_DIR, 'permissions.json');
export const AUTOMATION_DB = path.join(DATA_DIR, 'automation.json');
export const ENTRY_DB = path.join(DATA_DIR, 'entry.json');
export const POLICIES_DB = path.join(DATA_DIR, 'policies.json');
export const ANALYTICS_DB = path.join(DATA_DIR, 'analytics.json');
export const COINS_DB = path.join(DATA_DIR, 'coins.json');
export const SUBSCRIPTIONS_DB = path.join(DATA_DIR, 'subscriptions.json');
export const ORDERS_DB = path.join(DATA_DIR, 'orders.json');
export const SHOP_ORDERS_DB = path.join(DATA_DIR, 'shop-orders.json');
export const CHAT_STATS_DB = path.join(DATA_DIR, 'chat-stats.json');
export const SHARED_BLACKLIST_DB = path.join(DATA_DIR, 'shared-blacklist.json');
export const DZIKIR_DB = path.join(DATA_DIR, 'dzikir.json');
export const TABUNGAN_DB = path.join(DATA_DIR, 'tabungan.json');
export const REMINDERS_DB = path.join(DATA_DIR, 'reminders.json');
export const MOOD_DB = path.join(DATA_DIR, 'mood.json');
export const DOMPET_DB = path.join(DATA_DIR, 'dompet.json');
export const UTANG_DB = path.join(DATA_DIR, 'utang.json');
export const PEMBUKUAN_DB = path.join(DATA_DIR, 'pembukuan.json');
export const STOK_DB = path.join(DATA_DIR, 'stok.json');
export const ORDERAN_DB = path.join(DATA_DIR, 'orderan.json');
export const KUPON_DB = path.join(DATA_DIR, 'kupon.json');
export const IURAN_DB = path.join(DATA_DIR, 'iuran.json');
export const KOMUNITAS_DB = path.join(DATA_DIR, 'komunitas.json');
export const DAPUR_DB = path.join(DATA_DIR, 'dapur.json');
export const BELANJA_DB = path.join(DATA_DIR, 'belanja.json');

export const SESSION_DB = path.join(SESSION_DIR, 'shiro.db');
