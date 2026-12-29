// Plugin: cari gambar Pinterest via API resource BaseSearchResource.
// Command: .pin <query>

const handler = async (m, { conn, text, command }) => {
  if (!text) return m.reply(`Contoh: .${command} cat aesthetic`);

  await conn.sendMessage(m.chat, { react: { text: '🕓', key: m.key } });

  let urls = [];
  try {
    const url =
      'https://www.pinterest.com/resource/BaseSearchResource/get/?data=' +
      encodeURIComponent(
        JSON.stringify({
          options: { query: encodeURIComponent(text) },
        }),
      );

    const res = await fetch(url, {
      method: 'HEAD',
      headers: {
        'screen-dpr': '4',
        'x-pinterest-pws-handler': 'www/search/[scope].js',
      },
    });

    if (!res.ok) throw new Error(`Error ${res.status}`);

    const linkHeader = res.headers.get('Link');
    if (!linkHeader) throw new Error(`Hasil kosong untuk "${text}"`);

    urls = [...linkHeader.matchAll(/<(.*?)>/gm)].map((a) => a[1]);
  } catch (e) {
    return m.reply(String(e.message));
  }

  // Baileys 7: kirim media langsung lewat sendMessage (pola album lama
  // dengan relayMessage + messageSecret sudah tidak diperlukan).
  let sent = 0;
  for (const url of urls) {
    if (sent >= 10) break;
    try {
      const r = await fetch(url, { redirect: 'follow' });
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;

      const arr = await r.arrayBuffer();
      const buffer = Buffer.from(arr);

      await conn.sendMessage(m.chat, {
        image: buffer,
        caption: `📌 Pinterest Result\n🔎 Query: ${text}`,
      });
      sent++;
    } catch {
      // lewati gambar yang gagal
    }
  }

  if (!sent) return m.reply('❌ Tidak ada gambar valid.');

  await conn.sendMessage(m.chat, { react: { text: null, key: m.key } });
};

handler.help = ['pin <query>'];
handler.tags = ['search', 'image'];
handler.command = /^pin$/i;

export default handler;
