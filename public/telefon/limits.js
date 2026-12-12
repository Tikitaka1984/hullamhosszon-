// A régi szobák azonosítóit is olvassa. Ugyanezt a formátumot ellenőrzi a rooms_mode_check.
function gameLimits(mode) {
  if (mode === 'classic') return { rounds: 0, points: 8 };
  const m = typeof mode === 'string' && /^(?:r([1-9]\d?)|p([1-9]\d?)|c([1-9]\d?)-([1-9]\d?))$/.exec(mode);
  if (!m) throw Error('Érvénytelen játékmód.');
  const rounds = Number(m[1] || m[3] || 0), points = Number(m[2] || m[4] || 0);
  if (rounds > 50 || points > 30) throw Error('A körszám 1–50, a ponthatár 1–30 lehet.');
  return { rounds, points };
}
if (typeof module !== 'undefined') module.exports = gameLimits;
