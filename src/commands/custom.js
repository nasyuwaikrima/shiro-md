// File khusus case runtime — command owner (.addcase) menyisipkan case baru
// di sini, sebelum anchor `default:`. Jangan dihapus anchor-nya.
//
// Case yang disisipkan otomatis diberi `handled = true;` oleh case-manager
// supaya dispatcher tahu case ini yang menangani command.

export async function handle(ctx) {
  const {
    m,
    sock,
    conn,
    text,
    q,
    args,
    command,
    cmd,
    prefix,
    usedPrefix,
    isCmd,
    isOwn,
    isOwner,
    isPrem,
    isPremium,
    isGroup,
    isPrivate,
    isBotAdmins,
    isAdmins,
    quoted,
    qmsg,
    mime,
    isMedia,
    groupMetadata,
    groupName,
    participants,
    groupOwner,
    user,
    mess,
    reply,
    alert,
    botNumber,
    pushname,
    sender,
    senderNumber,
    fetchJson,
    sleep,
    formatSize,
  } = ctx;

  let handled = false;

  switch (command) {
    // === Case runtime (.addcase) disisipkan tepat di atas baris `default:` ===

    default:
      break;
  }

  return handled;
}
