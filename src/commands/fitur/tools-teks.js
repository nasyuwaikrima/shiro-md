// Tools Teks — dipisah dari utility.js (modularisasi fase 3).
import {
  CASE_MODES,
  changeCase,
  diffLines,
  formatJson,
  markdownToPlain,
  parseRegexSlash,
  runRegex,
} from '../../lib/text-tools.js';

/**
 * @param {any} ctx @returns {Promise<boolean>} true bila command tertangani.
 */
export default async function handle(ctx) {
  const { m, sock, text, args, command, reply, alert, quoted, mime } = ctx;
  const isPremium = ctx.isPremium || ctx.isOwner;
  switch (command) {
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

        default:
      return false;
  }
}
