// Preview queue: jembatan desain pesan → WhatsApp owner.
//
// Cara kerja: spec JSON ditulis ke data/previews/ (oleh maintainer/AI dari
// luar proses bot), watcher di bawah membacanya dan mengirim pesan-pesan
// desain ke nomor owner (config.owner[0]) untuk di-approve. File yang sudah
// diproses dipindah ke data/previews/sent/; yang gagal → .failed (tidak
// di-retry looping).
//
// Format spec:
// {
//   "to": "628xxx",            // opsional, default owner pertama
//   "title": "Design menu v2", // label log
//   "messages": [ ...spec pesan... ]
// }
//
// Jenis pesan (kind):
// { kind:'text', text, card?: {title?, body?, thumbnailUrl?} | false }
// { kind:'image', url, caption?, card? }
// { kind:'interactive', body, footer?, image?, buttons?: [{id,text}], card? }
// { kind:'list', title?, body, buttonText, sections:[{title?,rows:[{id,title,description?}]}], footer? }
// { kind:'buttons', body, footer?, header?, buttons?: [{id,text}], card? }
// { kind:'alert', title, text, thumb?: nama jenis alert | thumbUrl?: URL }

import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { owner } from '../config.js';
import sharp from 'sharp';
import { styleContext, newsletterInfo, ogThumb } from '../lib/style.js';
import { ALERT_THUMBS } from '../lib/alert.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('preview');

const PREVIEW_DIR = path.join(DATA_DIR, 'previews');
const SENT_DIR = path.join(PREVIEW_DIR, 'sent');
const WRITE_DEBOUNCE_MS = 400;
// Docs: production — "queue what you send": beri jarak antar kiriman supaya
// bukan burst; burst adalah pola spam di mata WhatsApp.
const SEND_GAP_MS = 600;

async function buildCard(card) {
  if (card === false || card === undefined) return undefined;
  return styleContext({
    title: card?.title,
    body: card?.body ?? '',
    thumbnailUrl: card?.thumbnailUrl,
  });
}

// Preset contextInfo untuk uji delivery: 'plain' | 'flags' | 'newsletter' |
// 'flags-newsletter', atau objek contextInfo mentah.undefined = ikut kartu.
function resolveContext(spec) {
  const c = spec.context;
  if (c === undefined) return buildCard(spec.card);
  if (c === false || c === 'plain') return undefined;
  if (c === 'flags') return { forwardingScore: 999, isForwarded: true };
  if (c === 'newsletter') return { forwardedNewsletterMessageInfo: newsletterInfo() };
  if (c === 'flags-newsletter') {
    return {
      forwardingScore: 999,
      isForwarded: true,
      forwardedNewsletterMessageInfo: newsletterInfo(),
    };
  }
  return c; // objek mentah
}

async function renderMessage(sock, to, spec) {
  switch (spec.kind) {
    case 'text': {
      const contextInfo = await resolveContext(spec);

      // spec.linkPreview: kartu OG/link-preview manual — thumbnail per
      // jenis (jpegThumbnail bytes), title, description. Bentuk wire sama
      // dengan preview link otomatis WhatsApp (extendedTextMessage
      // previewType 0) — BUKAN externalAdReply yang ditolak server.
      if (spec.linkPreview) {
        const lp = spec.linkPreview;
        const content = {
          text: spec.text,
          linkPreview: {
            'matched-text':
              lp.matchedText || 'https://whatsapp.com/channel/0029VaeNhn28V0tllW8HWs2R',
            title: lp.title,
            description: lp.description,
          },
        };
        if (lp.thumbUrl) {
          const thumb = await ogThumb(lp.thumbUrl, lp.thumbSize || 500);
          if (thumb) content.linkPreview.jpegThumbnail = thumb;
        }
        if (contextInfo) content.contextInfo = contextInfo;
        await sock.sendMessage(to, content);
        return;
      }

      await sock.sendMessage(to, { text: spec.text, contextInfo });
      return;
    }
    case 'image': {
      const contextInfo = await resolveContext(spec);
      await sock.sendMessage(to, {
        image: { url: spec.url },
        caption: spec.caption,
        contextInfo,
      });
      return;
    }
    case 'interactive': {
      const contextInfo = await resolveContext(spec);

      // spec.carousel: kartu dalam SATU pesan (gambar + teks + tombol per
      // kartu) — satu-satunya bentuk yang menyatukan thumbnail dan tombol
      // native dalam satu bubble (OG card + tombol mustahil: protokol
      // memisahkan extendedTextMessage dari nativeFlow).
      if (spec.carousel) {
        const cards = [];
        for (const c of spec.carousel.cards || []) {
          const img = c.thumbUrl ? await ogThumb(c.thumbUrl) : null;
          if (!img) continue; // kartu carousel wajib header gambar
          cards.push({
            header: { image: img },
            body: c.body,
            ...(c.footer ? { footer: c.footer } : {}),
            buttons: (c.buttons || []).map((b) => ({
              type: 'quick_reply',
              id: b.id,
              text: b.text,
            })),
          });
        }
        if (!cards.length) {
          throw new Error('carousel: tidak ada kartu dengan gambar valid');
        }
        await sock.sendMessage(to, {
          interactive: { carousel: { cards } },
          contextInfo,
        });
        return;
      }

      await sock.sendMessage(
        to,
        {
          interactive: {
            // Header: gambar URL (spec.image), atau teks kecil
            // (headerTitle + headerSubtitle) — tanpa gambar sama sekali.
            ...(spec.image
              ? { header: { image: { url: spec.image } } }
              : spec.headerTitle
                ? {
                    header: {
                      title: spec.headerTitle,
                      ...(spec.headerSubtitle
                        ? { subtitle: spec.headerSubtitle }
                        : {}),
                    },
                  }
                : {}),
            body: spec.body,
            ...(spec.footer ? { footer: spec.footer } : {}),
            nativeFlow: {
              buttons: (spec.buttons || []).map((b) =>
                b.type === 'single_select'
                  ? {
                      type: 'single_select',
                      title: b.title,
                      sections: b.sections,
                    }
                  : { type: 'quick_reply', id: b.id, text: b.text },
              ),
            },
          },
          contextInfo,
        },
      );
      return;
    }
    case 'list': {
      await sock.sendMessage(to, {
        list: {
          ...(spec.title ? { title: spec.title } : {}),
          body: spec.body,
          ...(spec.footer ? { footer: spec.footer } : {}),
          buttonText: spec.buttonText,
          sections: spec.sections,
        },
        contextInfo: await resolveContext(spec),
      });
      return;
    }
    case 'sticker': {
      // Sticker animated WebP — konversi GIF/animasi via sharp
      // (animated: true, tanpa ffmpeg). spec.file = path lokal,
      // spec.url = remote (fetch + fit ke 512²).
      let buf;
      if (spec.file) {
        buf = await sharp(spec.file, { animated: true }).webp().toBuffer();
      } else if (spec.url) {
        const { default: axios } = await import('axios');
        const res = await axios.get(spec.url, {
          responseType: 'arraybuffer',
          timeout: 15_000,
        });
        buf = await sharp(Buffer.from(res.data), { animated: true })
          .resize(512, 512, { fit: 'fill' })
          .webp()
          .toBuffer();
      } else {
        throw new Error('sticker butuh spec.file atau spec.url');
      }
      await sock.sendMessage(to, { sticker: buf });
      return;
    }
    case 'buttons': {
      const contextInfo = await resolveContext(spec);
      await sock.sendMessage(
        to,
        {
          replyButtons: {
            body: spec.body,
            ...(spec.footer ? { footer: spec.footer } : {}),
            ...(spec.header ? { header: { title: spec.header } } : {}),
            buttons: (spec.buttons || []).map((b) => ({ id: b.id, text: b.text })),
          },
          contextInfo,
        },
      );
      return;
    }
    case 'alert': {
      const thumbUrl =
        spec.thumbUrl || ALERT_THUMBS[spec.thumb] || undefined;
      const contextInfo = await styleContext({
        title: spec.title,
        thumbnailUrl: thumbUrl,
      });
      await sock.sendMessage(to, {
        text: `【 ${spec.title} 】\n\n${spec.text}`,
        contextInfo,
      });
      return;
    }
    default:
      throw new Error(`kind tidak dikenal: ${spec.kind}`);
  }
}

export function startPreviewQueue(sock) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  fs.mkdirSync(SENT_DIR, { recursive: true });

  const inFlight = new Set();
  const defaultTo = owner[0] ? `${owner[0]}@s.whatsapp.net` : null;

  async function processFile(file) {
    if (inFlight.has(file)) return;
    inFlight.add(file);
    try {
      const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
      // spec.to: nomor polos (→ @s.whatsapp.net) atau JID penuh (dipakai
      // apa adanya — mis. 628xxx:0@s.whatsapp.net / xxxx@lid).
      const rawTo = spec.to ? String(spec.to) : '';
      const to = rawTo
        ? rawTo.includes('@')
          ? rawTo
          : `${rawTo.replace(/[^0-9]/g, '')}@s.whatsapp.net`
        : defaultTo;
      if (!to) throw new Error('tidak ada nomor tujuan (config.owner kosong)');

      for (const msg of spec.messages || []) {
        await renderMessage(sock, to, msg);
        await new Promise((r) => setTimeout(r, SEND_GAP_MS));
      }
      fs.renameSync(file, path.join(SENT_DIR, path.basename(file)));
      log.info(`Design preview "${spec.title || path.basename(file)}" terkirim ke ${to}`);
    } catch (err) {
      log.error(`Gagal proses design preview ${path.basename(file)}`, { error: err });
      try {
        fs.renameSync(file, `${file}.failed`);
      } catch {
        // biarkan
      }
    } finally {
      inFlight.delete(file);
    }
  }

  function scheduleProcess(file) {
    // Debounce: file mungkin masih ditulis saat event pertama menyala.
    setTimeout(() => {
      if (fs.existsSync(file)) processFile(file);
    }, WRITE_DEBOUNCE_MS).unref?.();
  }

  // Spec yang ditulis saat bot mati tetap terkirim saat startup.
  for (const f of fs.readdirSync(PREVIEW_DIR)) {
    if (f.endsWith('.json')) scheduleProcess(path.join(PREVIEW_DIR, f));
  }

  fs.watch(PREVIEW_DIR, (_event, filename) => {
    if (!filename || !String(filename).endsWith('.json')) return;
    scheduleProcess(path.join(PREVIEW_DIR, String(filename)));
  });

  log.info('Preview queue aktif: data/previews/ → nomor owner');
}
