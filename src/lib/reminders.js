// Pengingat in-memory per chat — dipanggil command .remind.
// Timer di-unref supaya tidak menahan proses saat shutdown; daftar hilang
// kalau bot restart (pengingat adalah fitur sesi, bukan data permanen).

const reminders = new Map();
let nextId = 1;

function chatStore(chatId) {
  if (!reminders.has(chatId)) reminders.set(chatId, new Map());
  return reminders.get(chatId);
}

function cleanup(chatId, id) {
  const store = reminders.get(chatId);
  if (!store) return;
  store.delete(id);
  if (!store.size) reminders.delete(chatId);
}

/**
 * Jadwalkan pengingat. Return record { id, chatId, text, dueAt }.
 * onFire(id) dipanggil setelah record dihapus dari daftar aktif.
 */
export function addReminder({ chatId, text, durationMs, onFire }) {
  const id = String(nextId++);
  const dueAt = Date.now() + durationMs;
  const timer = setTimeout(() => {
    cleanup(chatId, id);
    Promise.resolve()
      .then(() => onFire?.({ id, chatId, text, dueAt }))
      .catch(() => {});
  }, durationMs);
  timer.unref?.();
  const record = { id, chatId, text, dueAt, timer };
  chatStore(chatId).set(id, record);
  return { id, chatId, text, dueAt };
}

export function listReminders(chatId) {
  const store = reminders.get(chatId);
  if (!store) return [];
  return [...store.values()]
    .map(({ id, text, dueAt }) => ({ id, text, dueAt }))
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function cancelReminder(chatId, id) {
  const store = reminders.get(chatId);
  const record = store?.get(String(id));
  if (!record) return false;
  clearTimeout(record.timer);
  cleanup(chatId, String(id));
  return true;
}
