// Konverter Markdown → HTML lokal (tanpa jaringan): heading, bold/italic,
// code inline, fenced code block, daftar, blockquote, link, hr, paragraf.
// Dipakai fitur .md.

export const MD_MAX = 50_000;

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMd(s) {
  let out = escapeHtml(s);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  return out;
}

/**
 * Render blok fenced code ``` ... ``` jadi <pre><code>.
 * @param {string[]} baris
 * @returns {{ html: string, next: number }}
 */
function blokCode(baris) {
  const isi = [];
  let i = 1;
  for (; i < baris.length && !/^```/.test(baris[i]); i++) isi.push(baris[i]);
  const html = `<pre><code>${escapeHtml(isi.join('\n'))}</code></pre>`;
  return { html, next: Math.min(i + 1, baris.length) };
}

/**
 * Konversi Markdown ke dokumen HTML utuh.
 * @param {string} md
 * @param {{ title?: string }} [opts]
 * @returns {string}
 */
export function markdownToHtml(md, { title = 'Dokumen' } = {}) {
  const teks = String(md ?? '').slice(0, MD_MAX);
  if (!teks.trim()) throw new Error('Markdown kosong.');
  const baris = teks.split(/\r?\n/);
  const out = [];
  let list = /** @type {''|'ul'|'ol'} */ ('');

  const tutupList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = '';
    }
  };

  for (let i = 0; i < baris.length; i++) {
    const line = baris[i];
    const trimmed = line.trim();

    if (/^```/.test(trimmed)) {
      tutupList();
      const blok = blokCode(baris.slice(i));
      out.push(blok.html);
      i += blok.next - 1;
      continue;
    }
    if (!trimmed) {
      tutupList();
      continue;
    }
    const h = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (h) {
      tutupList();
      const lvl = h[1].length;
      out.push(`<h${lvl}>${inlineMd(h[2])}</h${lvl}>`);
      continue;
    }
    if (/^(\*{3}|-{3}|_{3})$/.test(trimmed)) {
      tutupList();
      out.push('<hr>');
      continue;
    }
    if (/^>\s?/.test(trimmed)) {
      tutupList();
      const isi = trimmed.replace(/^>\s?/, '');
      out.push(`<blockquote>${inlineMd(isi)}</blockquote>`);
      continue;
    }
    const ul = trimmed.match(/^[-*]\s+(.+)$/);
    const ol = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (ul || ol) {
      const jenis = ul ? 'ul' : 'ol';
      if (list !== jenis) {
        tutupList();
        out.push(`<${jenis}>`);
        list = jenis;
      }
      out.push(`<li>${inlineMd((ul || ol)?.[1] ?? '')}</li>`);
      continue;
    }
    tutupList();
    out.push(`<p>${inlineMd(trimmed)}</p>`);
  }
  tutupList();

  const judul = escapeHtml(String(title ?? '').trim() || 'Dokumen');
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${judul}</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1a1f2b;background:#fff;max-width:720px;margin:0 auto;padding:24px;line-height:1.6}
h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.2em 0 .5em}
h1{font-size:1.8em;border-bottom:2px solid #e5e7eb;padding-bottom:.3em}
h2{font-size:1.4em}h3{font-size:1.15em}
p{margin:.6em 0}
code{background:#f3f4f6;border:1px solid #e5e7eb;border-radius:3px;padding:.1em .35em;font-size:.92em}
pre{background:#f3f4f6;border:1px solid #e5e7eb;border-radius:6px;padding:12px;overflow-x:auto}
pre code{background:none;border:none;padding:0}
blockquote{border-left:4px solid #d1d5db;margin:.8em 0;padding:.2em 0 .2em 14px;color:#4b5563}
ul,ol{margin:.6em 0;padding-left:1.6em}
li{margin:.25em 0}
a{color:#1d4ed8;text-decoration:none}
hr{border:none;border-top:1px solid #e5e7eb;margin:1.5em 0}
</style>
</head>
<body>
${out.join('\n')}
</body>
</html>`;
}
