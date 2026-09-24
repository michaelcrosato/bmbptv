// Text formatting that gives the same result in every locale.

// $1,234,567 (whole dollars, rounded down).
export function money(n: number): string {
  const whole = Math.floor(Math.max(0, n));
  return '$' + String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// MM:SS from seconds.
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function pad2(n: number): string { return String(Math.floor(n)).padStart(2, '0'); }

// 1,234 (whole numbers with separators).
export function count(n: number): string { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
