// Konverter JSON ↔ YAML lokal (paket yaml, tanpa jaringan): validasi +
// pretty print. Dipakai command .yaml dan .toyaml.

import { parse as yamlParse, stringify as yamlStringify } from 'yaml';

export const YAML_MAX_CHARS = 10_000;

function cekPanjang(text) {
  if (String(text ?? '').length > YAML_MAX_CHARS) {
    throw new Error(`Maksimal ${YAML_MAX_CHARS} karakter.`);
  }
}

/** YAML → JSON (objek), plus versi pretty. */
export function yamlToJson(text) {
  cekPanjang(text);
  const raw = String(text ?? '').trim();
  if (!raw) throw new Error('YAML kosong.');
  try {
    const obj = yamlParse(raw);
    if (obj === null || typeof obj !== 'object') {
      throw new Error('YAML harus berupa objek atau array.');
    }
    return { obj, json: JSON.stringify(obj, null, 2) };
  } catch (err) {
    if (/YAML harus/.test(err.message)) throw err;
    throw new Error(`YAML tidak valid: ${String(err.message).split('\n')[0]}`);
  }
}

/** JSON → YAML (string). */
export function jsonToYaml(text) {
  cekPanjang(text);
  const raw = String(text ?? '').trim();
  if (!raw) throw new Error('JSON kosong.');
  try {
    const obj = JSON.parse(raw);
    return { obj, yaml: yamlStringify(obj).trim() };
  } catch (err) {
    throw new Error(`JSON tidak valid: ${String(err.message).split('\n')[0]}`);
  }
}
