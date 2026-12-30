// Command tools: remini/HD, tourl, case2plugin, konverter CJS<->ESM.

import fs from 'node:fs';
import { thumbnail } from '../config.js';
import { box, styleContext } from '../lib/style.js';
import { CatBox, TelegraPh, UploadFileUgu, floNime } from '../lib/uploader.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('cmd:tools');

/** Konverter ESM → CJS berbasis regex (cukup untuk command konversi). */
function convertEsmToCjs(code) {
  let out = code;

  out = out.replace(
    /import\s+([A-Za-z0-9_$]+)\s+from\s+(['"`][^'"`]+['"`]);?/g,
    (m, def, mod) => `const ${def} = require(${mod});`,
  );

  out = out.replace(
    /import\s+\{\s*([^}]+)\s*\}\s+from\s+(['"`][^'"`]+['"`]);?/g,
    (m, list, mod) => {
      const mapped = list
        .split(',')
        .map((s) => s.trim().replace(/\s+as\s+/i, ': '))
        .join(', ');
      return `const { ${mapped} } = require(${mod});`;
    },
  );

  out = out.replace(
    /import\s+\*\s+as\s+([A-Za-z0-9_$]+)\s+from\s+(['"`][^'"`]+['"`]);?/g,
    (m, name, mod) => `const ${name} = require(${mod});`,
  );

  out = out.replace(
    /import\s+(['"`][^'"`]+['"`]);?/g,
    (m, mod) => `require(${mod});`,
  );

  out = out.replace(
    /export\s+default\s+function\s+([A-Za-z0-9_$]*)/g,
    (m, name) => (name ? `function ${name}` : 'module.exports = function'),
  );

  out = out.replace(
    /export\s+default\s+class\s+([A-Za-z0-9_$]*)/g,
    (m, name) => (name ? `class ${name}` : 'module.exports = class'),
  );

  out = out.replace(/export\s+default\s+/g, 'module.exports = ');

  out = out.replace(
    /export\s+(const|let|var)\s+([A-Za-z0-9_$]+)\s*=/g,
    (m, kind, name) => `${kind} ${name} =`,
  );

  const exportVars = [];
  const originalExportVarRegex =
    /export\s+(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=/g;
  let match;
  while ((match = originalExportVarRegex.exec(code)) !== null) {
    exportVars.push(match[1]);
  }
  if (exportVars.length) {
    out += '\n\n' + exportVars.map((n) => `exports.${n} = ${n};`).join('\n') + '\n';
  }

  out = out.replace(/export\s*\{\s*([^}]+)\s*\}\s*;?/g, (m, list) =>
    list
      .split(',')
      .map((item) => {
        const part = item.trim();
        const asMatch = part.match(/^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/i);
        if (asMatch) return `exports.${asMatch[2]} = ${asMatch[1]};`;
        return `exports.${part} = ${part};`;
      })
      .join('\n'),
  );

  out = out.replace(
    /export\s+\*\s+from\s+(['"`][^'"`]+['"`]);?/g,
    (m, mod) => `Object.assign(exports, require(${mod}));`,
  );

  out = out.replace(
    /export\s+function\s+([A-Za-z0-9_$]+)\s*\(/g,
    (m, name) => `function ${name}(`,
  );

  const exportedFuncs = [];
  const funcRegex = /export\s+function\s+([A-Za-z0-9_$]+)\s*\(/g;
  while ((match = funcRegex.exec(code)) !== null) exportedFuncs.push(match[1]);
  if (exportedFuncs.length) {
    out +=
      '\n\n' + exportedFuncs.map((n) => `exports.${n} = ${n};`).join('\n') + '\n';
  }

  out = out.replace(/\n{3,}/g, '\n\n');
  return out;
}

export async function handle(ctx) {
  const { m, sock, text, command, reply, quoted, isOwn, mime, cmd, alert } = ctx;

  switch (command) {
    // ================= REMINI / HD =================
    case 'hd':
    case 'tohd':
    case 'Enhanced':
    case 'remini': {
      if (!quoted) return reply('Fotonya mana?');
      if (!/image/.test(mime)) {
        return reply(`Send/Reply Foto dengan caption ${cmd}`);
      }
      reply('Enhancing foto, tunggu sebentar...');

      try {
        const media = await sock.downloadAndSaveMediaMessage(quoted);
        const uploaded = await CatBox(media);
        const result = `https://api.deline.web.id/tools/hd?url=${uploaded}`;

        await sock.sendMessage(
          m.chat,
          {
            image: { url: result },
            caption: 'sukses meningkatkan kualitas foto',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (e) {
        log.error('remini gagal', { error: e });
        reply('Terjadi error');
      }
      return true;
    }

    // ================= UPLOAD TO URL =================
    case 'tourl': {
      // quoted dari ctx fallback ke m sendiri (selalu truthy), jadi
      // validasinya lewat mime: kosong = tidak ada media yang di-reply.
      if (!/image|video|audio|document|sticker/.test(mime)) {
        return reply('Reply media (foto/video/audio/file) yang mau di upload!');
      }

      reply('⏳ Uploading ke semua platform...');

      let media;
      try {
        media = await quoted.download();
      } catch (e) {
        log.warn('tourl download gagal', { error: e });
        return reply('Gagal mengunduh media yang di-reply, coba kirim ulang.');
      }
      const filePath = `./temp_${Date.now()}`;
      fs.writeFileSync(filePath, media);

      try {
        const catbox = await CatBox(filePath).catch(() => null);
        const tele = await TelegraPh(filePath).catch(() => null);
        const uguu = await UploadFileUgu(filePath).catch(() => null);
        const flonime = await floNime(media).catch(() => null);

        // Hasil upload = data command → kartu hasil (pola sama dengan
        // .short/.ip), bukan teks mentah.
        await alert.card({
          title: '🌐 Upload To URL',
          thumbUrl: thumbnail,
          body: box('Hasil Upload', [
            catbox ? `◉ Catbox   : ${catbox}` : '◉ Catbox   : ERROR',
            tele ? `◉ Telegraph : ${tele}` : '◉ Telegraph : ERROR',
            uguu ? `◉ Uguu      : ${uguu.url || uguu}` : '◉ Uguu      : ERROR',
            flonime?.url
              ? `◉ Flonime   : ${flonime.url}`
              : '◉ Flonime   : ERROR',
          ]),
        });
      } catch (e) {
        log.error('tourl upload gagal', { error: e });
        reply('Upload gagal ❌');
      } finally {
        await fs.promises.unlink(filePath).catch(() => {});
      }
      return true;
    }

    // ================= CASE → PLUGIN =================
    case 'case2plugin': {
      const input = ctx.args.join(' ') || (quoted && quoted.text);
      if (!input) return reply('Kirim code case atau reply case!');

      const nameMatch = input.match(/case\s+["'](.+?)["']:/);
      const name = nameMatch ? nameMatch[1] : 'cmd';
      const body = input
        .replace(/case\s+["'](.+?)["']:\s*/g, '')
        .replace(/break/g, '')
        .trim();

      const result = `// Plugin ESM — simpan di src/plugins/
export default async function handler(m, { text, args, reply, sock }) {
${body}
}

handler.help = ['${name}']
handler.tags = ['tools']
handler.command = ['${name}']
`;

      await reply(`✅ *CASE → HANDLER ESM*\n\n\`\`\`js\n${result}\n\`\`\``);
      return true;
    }

    // ================= CJS → ESM =================
    case 'cjs2esm': {
      const input = ctx.args.join(' ') || (quoted && quoted.text);
      if (!input) {
        return reply(
          "Kirim kode CJS atau reply file JS!\n\nContoh:\n.cjs2esm const fs = require('fs')",
        );
      }

      let result = input;
      result = result.replace(
        /const\s+(\w+)\s*=\s*require\(['"](.+?)['"]\)/g,
        "import $1 from '$2'",
      );
      result = result.replace(/module\.exports\s*=\s*/g, 'export default ');
      result = result.replace(
        /exports\.(\w+)\s*=\s*/g,
        'export const $1 = ',
      );

      await reply(`✅ *CJS → ESM Converted*\n\n\`\`\`js\n${result}\n\`\`\``);
      return true;
    }

    // ================= ESM → CJS =================
    case 'esm2cjs':
    case 'esm2cjsfile': {
      const q = m.quoted ? m.quoted : m;
      const input = (q.msg && (q.msg.text || q.msg.caption)) || q.text || '';
      if (!input) return reply('Kirim/quote kode ESM yang ingin di-convert.');

      try {
        const converted = convertEsmToCjs(input);
        const buffer = Buffer.from(converted, 'utf8');
        await sock.sendMessage(
          m.chat,
          {
            document: buffer,
            fileName: 'converted.cjs',
            mimetype: 'text/javascript',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        log.error('convert module gagal', { error: err });
        reply(`Gagal convert: ${err.message}`);
      }
      return true;
    }

    default:
      return false;
  }
}
