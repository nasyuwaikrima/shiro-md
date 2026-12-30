// Uploader media ke beberapa layanan: Catbox, Telegraph, Uguu, Flonime.

import fs from 'node:fs';
import axios from 'axios';
import FormData from 'form-data';
import { fileTypeFromBuffer } from 'file-type';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('uploader');

export async function CatBox(filePath) {
  try {
    const formData = new FormData();
    formData.append('fileToUpload', fs.createReadStream(filePath));
    formData.append('reqtype', 'fileupload');
    formData.append('userhash', '');

    const response = await axios.post(
      'https://catbox.moe/user/api.php',
      formData,
      { headers: formData.getHeaders() },
    );
    return response.data;
  } catch (error) {
    log.error('Catbox uploader gagal', { error });
    return 'Terjadi kesalahan saat upload ke Catbox.';
  }
}

export async function TelegraPh(filePath) {
  if (!fs.existsSync(filePath)) throw new Error('File not Found');
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath));
  const data = await axios({
    url: 'https://telegra.ph/upload',
    method: 'POST',
    headers: form.getHeaders(),
    data: form,
  });
  return `https://telegra.ph${data.data[0].src}`;
}

export async function UploadFileUgu(filePath) {
  const form = new FormData();
  form.append('files[]', fs.createReadStream(filePath));
  const data = await axios({
    url: 'https://uguu.se/upload.php',
    method: 'POST',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.212 Safari/537.36',
      ...form.getHeaders(),
    },
    data: form,
  });
  return data.data.files[0];
}

export async function floNime(media, options = {}) {
  const detected = await fileTypeFromBuffer(media);
  const ext = detected?.ext || options.ext || 'bin';
  const form = new FormData();
  form.append('file', media, `tmp.${ext}`);
  const response = await axios.post('https://flonime.my.id/upload', form, {
    headers: form.getHeaders(),
  });
  return response.data;
}
