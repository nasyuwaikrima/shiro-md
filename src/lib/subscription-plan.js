// Katalog paket SHIRO (M1 Plan Catalog) — definisi produk yang dijual.
//
// Harga/benefit di sini CONTOH struktur, bukan keputusan komersial final.
// Perubahan katalog TIDAK otomatis mengubah subscription pelanggan aktif
// (yang tersimpan di subscriptions.json — M7 yang mengatur migrasi).
//
// Validasi schema dipakai saat katalog dinamis (M1 lanjutan) & test.

export const PLAN_TARGETS = ['user', 'group'];

// Entitlement yang dikenal sistem — paket tidak boleh memberi fitur
// yang tidak dikenal (fail-closed; fitur baru = tambah di sini dulu).
export const KNOWN_ENTITLEMENTS = new Set([
  'premiumFeatures',
  'dailyLimit',
  'groupPremium',
  'customWelcome',
  'quietHours',
  'orgAccess',
  'groupManageQuota',
  'joinQuota',
  'fullControl',
]);

export const PLANS = {
  trial_3day: {
    id: 'trial_3day',
    name: 'SHIRO Trial',
    target: 'user',
    durationDays: 3,
    price: 0,
    graceDays: 0,
    // Trial hanya untuk pengguna yang BELUM PERNAH punya subscription
    // (dicek claimTrial) — aktif langsung, tanpa verifikasi owner.
    trial: true,
    entitlements: {
      premiumFeatures: true,
      dailyLimit: 30,
      orgAccess: true,
      groupManageQuota: 50,
      joinQuota: 1,
    },
  },
  weekly: {
    id: 'weekly',
    name: 'SHIRO Mingguan',
    target: 'user',
    durationDays: 7,
    price: 6000,
    graceDays: 1,
    entitlements: {
      premiumFeatures: true,
      dailyLimit: 100,
      orgAccess: true,
      groupManageQuota: 200,
      joinQuota: 2,
    },
  },
  individual_monthly: {
    id: 'individual_monthly',
    name: 'SHIRO Bulanan',
    target: 'user',
    durationDays: 30,
    price: 15000,
    graceDays: 3,
    entitlements: {
      premiumFeatures: true,
      dailyLimit: 100,
      orgAccess: true,
      groupManageQuota: 200,
      joinQuota: 2,
    },
  },
  group_monthly: {
    id: 'group_monthly',
    name: 'SHIRO Group Pro',
    target: 'group',
    durationDays: 30,
    price: 25000,
    graceDays: 3,
    entitlements: {
      groupPremium: true,
      customWelcome: true,
      quietHours: true,
      fullControl: true,
    },
  },
  group_trial: {
    id: 'group_trial',
    name: 'SHIRO Group Trial',
    target: 'group',
    durationDays: 7,
    price: 0,
    graceDays: 0,
    // Trial Group Pro 7 hari — klaim lewat .claim di dalam grup, batas
    // 3 grup per pengguna (dicek claimGroupTrial, anti-farming per grup).
    trial: true,
    entitlements: {
      groupPremium: true,
      customWelcome: true,
      quietHours: true,
      fullControl: true,
    },
  },
};

export function getPlan(id) {
  return PLANS[id] || null;
}

export function listPlans() {
  return Object.values(PLANS);
}

/**
 * Validasi struktur paket. Return { ok, errors[] } — dipakai katalog
 * dinamis (file/panel) dan test; katalog statis di atas divalidasi test.
 */
export function validatePlan(plan) {
  const errors = [];
  if (!plan || typeof plan !== 'object') return { ok: false, errors: ['bukan objek'] };

  if (!plan.id || typeof plan.id !== 'string') errors.push('id wajib string');
  if (!plan.name || typeof plan.name !== 'string') errors.push('name wajib string');
  if (!PLAN_TARGETS.includes(plan.target)) errors.push('target harus user|group');
  if (!Number.isInteger(plan.durationDays) || plan.durationDays < 1) {
    errors.push('durationDays harus integer >= 1');
  }
  if (!Number.isInteger(plan.price) || plan.price < 0) errors.push('price harus integer >= 0');
  if (!Number.isInteger(plan.graceDays) || plan.graceDays < 0) {
    errors.push('graceDays harus integer >= 0');
  }

  if (plan.trial != null && typeof plan.trial !== 'boolean') {
    errors.push('trial harus boolean');
  }
  if (plan.trial === true && plan.price !== 0) {
    errors.push('trial harus gratis (price 0)');
  }

  const ent = plan.entitlements || {};
  if (typeof ent !== 'object' || Array.isArray(ent)) {
    errors.push('entitlements wajib objek');
  } else {
    for (const key of Object.keys(ent)) {
      if (!KNOWN_ENTITLEMENTS.has(key)) errors.push(`entitlement tidak dikenal: ${key}`);
    }
  }
  return { ok: errors.length === 0, errors };
}
