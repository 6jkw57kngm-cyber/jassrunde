/* Kartenbilder: Deutschschweizer Blatt aus Hasle b. Burgdorf, 1850 (gemeinfrei, siehe karten/QUELLE.md).
   Farbzeichen für Ecken und Knöpfe: eigene Zeichnungen (Viewbox 40x40, Mitte 0/0) */
const PIP = [
  // Schelle
  `<circle r="15" fill="#f2b51d" stroke="#4a2c05" stroke-width="1.8"/><path d="M-14.6-3Q0 4 14.6-3V2Q0 9-14.6 2Z" fill="#c8321f" stroke="#4a2c05" stroke-width="1.2"/><circle cy="9.5" r="2.4" fill="#4a2c05"/><path d="M0 9.500V14.500" stroke="#4a2c05" stroke-width="1.8"/><path d="M-9-7Q-6-12 0-12.500" stroke="#fff2b8" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cy="-16.500" r="2.500" fill="none" stroke="#4a2c05" stroke-width="1.600"/>`,
  // Schilten
  `<path d="M-13-15Q0-11 13-15Q15 4 0 17Q-15 4-13-15Z" fill="#f6e7b4" stroke="#1c2733" stroke-width="1.8"/><path d="M0-12.800Q7-12.600 13-15Q15 4 0 17Z" fill="#23568f"/><path d="M-13.300-4H13.300L12.300 2H-12.300Z" fill="#1c2733"/><path d="M-13-15Q0-11 13-15Q15 4 0 17Q-15 4-13-15Z" fill="none" stroke="#1c2733" stroke-width="1.800"/>`,
  // Rose
  `${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a + 36})" d="M0-9L3.500-17L0-19L-3.500-17Z" fill="#3f7d3a"/>`).join('')}${[0, 72, 144, 216, 288].map(a => `<circle transform="rotate(${a})" cy="-9" r="7.600" fill="#f3c93a" stroke="#2a1c14" stroke-width="1.300"/>`).join('')}<circle r="6" fill="#d8472f" stroke="#2a1c14" stroke-width="1.300"/>`,
  // Eichel
  `<path d="M0-13Q-1-18 4-19" stroke="#4b3413" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M-10-3Q-11 11 0 18Q11 11 10-3Z" fill="#7fa03a" stroke="#33420f" stroke-width="1.700"/><path d="M-5 1Q-5 8-1 12" stroke="#d3e58d" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M-13-2Q-13-14 0-14Q13-14 13-2Q0 2-13-2Z" fill="#a8662a" stroke="#4b3413" stroke-width="1.700"/><path d="M-9-6L-5-2M-3-10L4-1M4-12L10-4M9-9L3-1M1-12L-6-2" stroke="#4b3413" stroke-width="1"/>`];
const pip = (s, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${PIP[s]}</g>`;
const suitIcon = (s, z = 22) => s < 4 ? `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true">${PIP[s]}</svg>`
  : `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true"><path transform="rotate(${s === 5 ? 180 : 0})" d="M0-17L14 0H6V16H-6V0H-14Z" fill="#f6e7b4" stroke="#1c2733" stroke-width="1.800"/></svg>`;
const IDX = ['6', '7', '8', '9', 'B', 'U', 'O', 'K', 'A'];
const IMG = [...Array(37).keys()].map(c => { const m = new Image(); m.src = `karten/${String(c).padStart(2, '0')}.webp`; m.decode && m.decode().catch(() => { }); return m; });
const EDGE = '<rect x="1" y="1" width="98" height="154" rx="9" fill="#fffaf0" stroke="#b9a98a" stroke-width="1.500"/>';
function cardSVG(c) {
  const s = suit(c), r = rank(c);
  return `<svg data-f="${c}" viewBox="0 0 100 156" aria-hidden="true">${EDGE}<image href="${IMG[c].src}" x="11" y="10" width="87" height="135.500"/><path d="M3 6H20V41Q20 44 17 44H3Z" fill="#fffaf0"/><text x="11.500" y="22" text-anchor="middle" font-size="${r === 4 || r === 7 || r === 8 ? 19 : 20}" font-weight="800" fill="#2a1c14">${IDX[r]}</text>${pip(s, 11.500, 34, .4)}</svg>`;
}
const backSVG = `<svg data-f="36" viewBox="0 0 100 156" aria-hidden="true">${EDGE}<image href="${IMG[36].src}" x="5" y="5" width="90" height="146" preserveAspectRatio="xMidYMid slice"/></svg>`;
