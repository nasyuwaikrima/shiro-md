// SHIRO ID (M19) — ID pendek ramah yang di-generate Shiro untuk grup dan
// user. Tujuannya: manusia bisa mengetik/mereferensi grup & user di
// command TANPA menyalin JID WhatsApp panjang (120363910001@g.us) —
// terutama saat mengelola organisasi dari private chat.
//
// Format: `shiro-<jenis>-<8 hex>`:
//   grup  → shiro-grb-39oh9on1  (tersimpan di groups.json: shiroId)
//   user  → shiro-us-ie83jx89a  (tersimpan di users.json: shiroId)
//
// Org/workspace memakai format lawas (org-*/ws-*) — sudah ramah dibaca
// dan migrasi ID existing akan merusak referensi tersimpan.
//
// Modul ini MURNI format/generasi — penyimpanan & lookup ada di modul
// store masing-masing (groups.js / users.js) supaya satu penulis per file.

import { randomUUID } from 'node:crypto';

export const GRB_PREFIX = 'shiro-grb-';
export const US_PREFIX = 'shiro-us-';
const ID_LEN = 8;

/** ID baru: prefix + 8 hex (UUID dipotong — cepat, tabrakan praktis nol). */
export function newShiroId(prefix) {
  return `${prefix}${randomUUID().replace(/-/g, '').slice(0, ID_LEN)}`;
}

export function isShiroGroupId(ref) {
  return typeof ref === 'string' && ref.startsWith(GRB_PREFIX);
}

export function isShiroUserId(ref) {
  return typeof ref === 'string' && ref.startsWith(US_PREFIX);
}
