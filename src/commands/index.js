// Dispatcher command: coba tiap modul command berurutan, yang menangani
// (return true) menang. Kalau tidak ada yang cocok, jatuh ke default
// (eval owner: =>, >, $).
//
// Case baru via .addcase disisipkan ke custom.js (lihat lib/case-manager.js).

import * as main from './main.js';
import * as economy from './economy.js';
import * as coin from './coin.js';
import * as subscription from './subscription.js';
import * as billing from './billing.js';
import * as group from './group.js';
import * as owner from './owner.js';
import * as tools from './tools.js';
import * as utility from './utility.js';
import * as download from './download.js';
import * as organization from './organization.js';
import * as custom from './custom.js';
import * as diagnostics from './diagnostics.js';
import { exec } from 'node:child_process';
import util from 'node:util';
import { similarCommands, isKnownCommand } from '../lib/registry.js';
import { count as metricsCount } from '../infrastructure/metrics/metrics.js';
import { similarityBanner } from '../lib/style.js';
import { similarityThumb } from '../config.js';

const modules = [main, economy, coin, subscription, billing, group, owner, tools, utility, download, organization, custom, diagnostics];

export async function dispatchCommand(ctx) {
  metricsCount('commands.dispatched');
  for (const mod of modules) {
    const handled = await mod.handle(ctx);
    if (handled) return true;
  }

  // Prefix nyata (., !, /, dll) tapi command tidak dikenal — balas kartu
  // interaktif dengan banner "Command Not Found" + kemiripan command.
  // Pesan tanpa prefix (teks obrolan biasa) tetap silent.
  //
  // Command YANG DUKENAL tidak dikartukan walau modulnya balikin undefined:
  // konvensi early-exit `return reply(...)` (contoh: .kalk tanpa argumen)
  // membuat nilainya falsy — pesannya sudah terkirim, bukan "tidak ada
  // command". Plugin juga lewat ctx.pluginHandled (handlePlugins consume).
  const known = isKnownCommand(ctx.command) || ctx.pluginHandled === true;
  if (known) return true;

  if (ctx.prefix) {
    const commandText = `${ctx.prefix}${ctx.command}`;
    const similar = await similarCommands(ctx.command);
    const prefixed = similar.map((c) => `${ctx.prefix}${c}`);
    const thumbUrl =
      (await similarityBanner({ command: commandText, similar: prefixed })) ||
      similarityThumb;

    const text = similar.length
      ? `Command *${commandText}* tidak ditemukan.\n\nKemiripan command:\n${prefixed.map((c) => `◉ ${c}`).join('\n')}\n\nKetik .menu untuk daftar command.`
      : `Command *${commandText}* tidak ditemukan.\n\nTidak ada command yang mirip.\nKetik .menu untuk daftar command.`;

    if (ctx.alert?.card) {
      await ctx.alert.card({
        title: '⚠️ Command Tidak Ditemukan',
        thumbUrl,
        body: text,
      });
    } else {
      await ctx.reply(text);
    }
    return true;
  }

  return defaultHandler(ctx);
}

/** Eval & shell untuk owner — pengganti blok `default:` lawas. */
async function defaultHandler({ m, isOwn }) {
  if (!isOwn) return false;

  const budy = typeof m.text === 'string' ? m.text : '';

  // => : eval async, hasil di-return
  if (budy.startsWith('=>')) {
    try {
      const code = budy.slice(2);
      const result = await eval(`(async () => { return ${code} })()`);
      await m.reply(util.format(result));
    } catch (error) {
      await m.reply(`❌ Error:\n${error.message}`);
    }
    return true;
  }

  // > : eval biasa
  if (budy.startsWith('>')) {
    try {
      const code = budy.slice(1);
      let evaled = await eval(code);
      if (typeof evaled !== 'string') {
        evaled = util.inspect(evaled, { depth: 1 });
      }
      await m.reply(evaled);
    } catch (error) {
      await m.reply(`❌ Error:\n${error.message}`);
    }
    return true;
  }

  // $ : shell command
  if (budy.startsWith('$')) {
    exec(budy.slice(1), (error, stdout, stderr) => {
      if (error) return m.reply(`❌ Error:\n${error.message}`);
      if (stderr) return m.reply(`⚠️ stderr:\n${stderr}`);
      if (stdout) return m.reply(`📤 stdout:\n${stdout}`);
      return m.reply('✅ Command executed (no output)');
    });
    return true;
  }

  return false;
}
