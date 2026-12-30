// Roster owner & premium — daftar JID yang dibaca SETIAP pesan di handler.
//
// Dulu handler.js membaca & parse owner.json/premium.json dari disk per
// pesan (TD-15). Sekarang: cache in-memory dengan invalidasi fingerprint
// (mtime+size) — tidak ada baca disk per pesan, tapi suntingan manual
// file tetap terpakai di pesan berikutnya.
//
// owner.json ditulis lewat JsonStore (atomic write + .bak + recovery);
// premium.json read-only dari kode (diisi manual oleh operator).

import fs from 'node:fs';
import { OWNER_DB, PREMIUM_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { StorageError } from '../errors/index.js';

const fingerprint = (stat) => `${stat.mtimeMs}-${stat.size}`;

function readList(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function toJidSet(list) {
  return new Set(list.map((v) => `${String(v).replace(/[^0-9]/g, '')}@s.whatsapp.net`));
}

/** Set JIDPN ter-cache; invalid sendiri saat fingerprint file berubah. */
class CachedJidSet {
  #file;
  /** @type {Set<string>|null} */
  #set = null;
  /** @type {string|null} */
  #stamp = null;

  constructor(file) {
    this.#file = file;
  }

  get() {
    let stat;
    try {
      stat = fs.statSync(this.#file);
    } catch {
      return this.#set ?? new Set(); // file hilang → pakai cache terakhir / kosong
    }
    const stamp = fingerprint(stat);
    if (this.#set && this.#stamp === stamp) return this.#set;

    this.#set = toJidSet(readList(this.#file));
    this.#stamp = stamp;
    return this.#set;
  }

  invalidate() {
    this.#set = null;
    this.#stamp = null;
  }
}

export const ownerJids = new CachedJidSet(OWNER_DB);
export const premiumJids = new CachedJidSet(PREMIUM_DB);

const ownerStore = new JsonStore({
  file: OWNER_DB,
  validate: (v) => {
    if (!Array.isArray(v)) throw new StorageError('owner.json harus array JID');
  },
});

/** Daftar owner mentah (array) — jalur jarangan (manajemen owner). */
export function getOwnerList() {
  return readList(OWNER_DB);
}

/** Simpan daftar owner atomic + segarkan cache set. */
export function setOwnerList(list) {
  ownerStore.write(list);
  ownerJids.invalidate();
}