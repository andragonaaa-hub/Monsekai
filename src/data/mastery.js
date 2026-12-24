// Pemahaman Skill (tersembunyi): 4 tier, naik hanya bila jurus terus dipakai.
// Memberi +0..6% damage untuk jurus serangan, atau +0..6% defend & speed untuk jurus penunjang.
export const MASTERY_TIERS = [
  { tier: 1, name: 'Kilas',     uses: 0,   bonus: 0, flame: '',          flameClass: 'flame-0', aura: '#9aa4b8', loyal: false },
  { tier: 2, name: 'Menyala',   uses: 12,  bonus: 2, flame: '✦',         flameClass: 'flame-1', aura: '#ffc857', loyal: false },
  { tier: 3, name: 'Berbara',   uses: 40,  bonus: 4, flame: '🔥',         flameClass: 'flame-2', aura: '#ff8a3d', loyal: true },
  { tier: 4, name: 'Api Abadi', uses: 100, bonus: 6, flame: '🔥🔥🔥',     flameClass: 'flame-3', aura: '#ff4d6d', loyal: true },
];

export const MASTERY_MAX_USES = MASTERY_TIERS[3].uses;

export function initMastery(uses = 0) {
  const tierInfo = tierForUses(uses);
  return { uses, tier: tierInfo.tier, swaps: 0 };
}

export function tierForUses(uses) {
  let out = MASTERY_TIERS[0];
  for (const t of MASTERY_TIERS) if (uses >= t.uses) out = t;
  return out;
}

// Dipanggil setiap kali jurus dipakai dalam battle.
export function recordMasteryUse(moveState) {
  const prev = moveState.mastery?.tier || 1;
  const uses = (moveState.mastery?.uses || 0) + 1;
  const info = tierForUses(uses);
  moveState.mastery = {
    uses,
    tier: info.tier,
    swaps: moveState.mastery?.swaps || 0,
  };
  return { ...info, leveledUp: info.tier > prev };
}

// Dipanggil bila pemain mengganti jurus ini dari slots aktif.
export function recordMasterySwap(moveState) {
  if (!moveState.mastery) moveState.mastery = initMastery();
  moveState.mastery.swaps = (moveState.mastery.swaps || 0) + 1;
  return moveState.mastery;
}

// Bonus efektif: 0-6% sesuai tier.
export function masteryBonus(moveState, kind = 'damage') {
  const info = MASTERY_TIERS[(moveState?.mastery?.tier || 1) - 1];
  if (kind === 'damage') return info.bonus;
  // Jurus non-damage (status / penunjang) memberi defend & speed.
  return { defend: info.bonus, speed: info.bonus };
}

// "Ikon pembuka mata" bagi pemain setia yang jarang mengganti jurus lama.
export function masteryEmblem(moveState, isDamaging = true) {
  const info = MASTERY_TIERS[(moveState?.mastery?.tier || 1) - 1];
  const loyal = info.loyal && (moveState?.mastery?.swaps || 0) === 0;
  const flame = isDamaging ? info.flame : (info.tier >= 2 ? '✦'.repeat(Math.min(3, info.tier - 1)) : '');
  return {
    tier: info.tier,
    name: info.name,
    bonus: info.bonus,
    percent: Math.min(100, Math.round(((moveState?.mastery?.uses || 0) / MASTERY_MAX_USES) * 100)),
    flame,
    flameClass: info.flameClass,
    aura: info.aura,
    loyal,
    eye: loyal ? '👁' : '',
    label: loyal ? `${flame} ${info.name} +${info.bonus}% · 👁 Setia` : `${flame} ${info.name}${info.bonus ? ` +${info.bonus}%` : ''}`,
  };
}
