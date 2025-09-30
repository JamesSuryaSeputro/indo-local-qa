export function genMobile(): { mobile: string; normalized: string } {
  // Indo numbers: start with 08, 10–13 digits; avoid 080,084 etc. Use 11 digits by default
  const first = randomChoice('12356789');
  const rest = randomSample('0123456789', 8).join('');
  const mobile = `08${first}${rest}`;
  const normalized = `+628${mobile.slice(2)}`;
  return { mobile, normalized };
}

function randomChoice(s: string): string {
  const i = Math.floor(Math.random() * s.length);
  return s[i];
}

function randomSample(s: string, n: number): string[] {
  const arr = s.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, n);
}

