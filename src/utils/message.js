// Utilitas umum: waktu, format, HTTP, dan bantuan pesan.
// Hasil penggabungan System/message.js + Library/myfunction.js (duplikat dibuang).

import axios from 'axios';
import moment from 'moment-timezone';

export const unixTimestampSeconds = (date = new Date()) =>
  Math.floor(date.getTime() / 1000);

export const getRandom = (ext) =>
  `${Math.floor(Math.random() * 10000)}${ext}`;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const isUrl = (url) =>
  url.match(
    /https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&/=]*)/,
    'gi',
  );

export const getBuffer = async (url, options) => {
  try {
    const res = await axios({
      method: 'get',
      url,
      headers: { DNT: 1, 'Upgrade-Insecure-Request': 1 },
      ...options,
      responseType: 'arraybuffer',
    });
    return res.data;
  } catch (err) {
    return err;
  }
};

export const fetchJson = async (url, options) => {
  try {
    const res = await axios({
      method: 'GET',
      url,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/95.0.4638.69 Safari/537.36',
      },
      ...options,
    });
    return res.data;
  } catch (err) {
    return err;
  }
};

export const formatSize = (bytes) => {
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  if (bytes === 0) return '0 Bytes';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
};

export const bytesToSize = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
};

export const getSizeMedia = (input) =>
  new Promise((resolve, reject) => {
    if (/http/.test(input)) {
      axios
        .get(input)
        .then((res) => {
          const length = parseInt(res.headers['content-length'], 10);
          if (!isNaN(length)) resolve(bytesToSize(length, 3));
        })
        .catch(reject);
    } else if (Buffer.isBuffer(input)) {
      resolve(bytesToSize(Buffer.byteLength(input), 3));
    } else {
      reject(new Error('getSizeMedia: input harus URL atau Buffer'));
    }
  });

export const runtime = (seconds) => {
  seconds = Number(seconds);
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const dDisplay = d > 0 ? `${d}${d === 1 ? ' day, ' : ' days, '}` : '';
  const hDisplay = h > 0 ? `${h}${h === 1 ? ' hour, ' : ' hours, '}` : '';
  const mDisplay = m > 0 ? `${m}${m === 1 ? ' min, ' : ' mins, '}` : '';
  const sDisplay = s > 0 ? `${s}${s === 1 ? ' sec' : ' secs'}` : '';
  return dDisplay + hDisplay + mDisplay + sDisplay;
};

export const clockString = (ms) => {
  const h = isNaN(ms) ? '--' : Math.floor(ms / 3600000);
  const m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60;
  const s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60;
  return [h, m, s].map((v) => v.toString().padStart(2, '0')).join(':');
};

export const getTime = (format, date) =>
  date
    ? moment(date).locale('id').format(format)
    : moment.tz('Asia/Jakarta').locale('id').format(format);

export const formatDate = (n, locale = 'id') =>
  new Date(n).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });

export const tanggal = (numer) => {
  const myMonths = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const myDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  const tgl = new Date(numer);
  const day = tgl.getDate();
  const bulan = tgl.getMonth();
  const thisDay = myDays[tgl.getDay()];
  const yy = tgl.getYear();
  const year = yy < 1000 ? yy + 1900 : yy;
  return `${thisDay}, ${day} - ${myMonths[bulan]} - ${year}`;
};

export const jsonformat = (string) => JSON.stringify(string, null, 2);

export const parseMention = (text = '') =>
  [...text.matchAll(/@([0-9]{5,16}|0)/g)].map((v) => `${v[1]}@s.whatsapp.net`);

export const getGroupAdmins = (participants = []) =>
  participants
    .filter((p) => p.admin === 'admin' || p.admin === 'superadmin')
    .map((p) => p.id);
