/* Eigene, vereinfachte Zeichnungen der vier Farben (Viewbox 40x40, Mitte 0/0) und der Karten (100x156) */
const PIP = [
  // Schelle
  `<circle r="15" fill="#f2b51d" stroke="#4a2c05" stroke-width="1.8"/><path d="M-14.6-3Q0 4 14.6-3V2Q0 9-14.6 2Z" fill="#c8321f" stroke="#4a2c05" stroke-width="1.2"/><circle cy="9.5" r="2.4" fill="#4a2c05"/><path d="M0 9.500V14.500" stroke="#4a2c05" stroke-width="1.8"/><path d="M-9-7Q-6-12 0-12.500" stroke="#fff2b8" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cy="-16.500" r="2.500" fill="none" stroke="#4a2c05" stroke-width="1.600"/>`,
  // Schilten
  `<path d="M-13-15Q0-11 13-15Q15 4 0 17Q-15 4-13-15Z" fill="#f6e7b4" stroke="#1c2733" stroke-width="1.8"/><path d="M0-12.800Q7-12.600 13-15Q15 4 0 17Z" fill="#23568f"/><path d="M-13.300-4H13.300L12.300 2H-12.300Z" fill="#1c2733"/><path d="M-13-15Q0-11 13-15Q15 4 0 17Q-15 4-13-15Z" fill="none" stroke="#1c2733" stroke-width="1.800"/>`,
  // Rose
  `${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a + 36})" d="M0-9L3.500-17L0-19L-3.500-17Z" fill="#3f7d3a"/>`).join('')}${[0, 72, 144, 216, 288].map(a => `<circle transform="rotate(${a})" cy="-9" r="7.600" fill="#d02a36" stroke="#6d0f18" stroke-width="1.300"/>`).join('')}<circle r="6" fill="#f2b51d" stroke="#6d0f18" stroke-width="1.300"/>`,
  // Eichel
  `<path d="M0-13Q-1-18 4-19" stroke="#4b3413" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M-10-3Q-11 11 0 18Q11 11 10-3Z" fill="#7fa03a" stroke="#33420f" stroke-width="1.700"/><path d="M-5 1Q-5 8-1 12" stroke="#d3e58d" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M-13-2Q-13-14 0-14Q13-14 13-2Q0 2-13-2Z" fill="#a8662a" stroke="#4b3413" stroke-width="1.700"/><path d="M-9-6L-5-2M-3-10L4-1M4-12L10-4M9-9L3-1M1-12L-6-2" stroke="#4b3413" stroke-width="1"/>`];
const COL = [['#c8321f', '#f2b51d'], ['#23568f', '#f6e7b4'], ['#d02a36', '#3f7d3a'], ['#a8662a', '#7fa03a']];
const pip = (s, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${PIP[s]}</g>`;
const suitIcon = (s, z = 22) => s < 4 ? `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true">${PIP[s]}</svg>`
  : `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true"><path transform="rotate(${s === 5 ? 180 : 0})" d="M0-17L14 0H6V16H-6V0H-14Z" fill="#f6e7b4" stroke="#1c2733" stroke-width="1.800"/></svg>`;
const POS = { 0: [[32, 42], [68, 42], [32, 78], [68, 78], [32, 114], [68, 114]], 1: [[32, 42], [68, 42], [50, 60], [32, 78], [68, 78], [32, 114], [68, 114]], 2: [[32, 42], [68, 42], [50, 60], [32, 78], [68, 78], [50, 96], [32, 114], [68, 114]], 3: [[32, 36], [68, 36], [32, 64], [68, 64], [50, 78], [32, 92], [68, 92], [32, 120], [68, 120]] };
function figure(s, r) {
  const [a, b] = COL[s], skin = '#f1c9a0', ink = '#2a1c14';
  const hat = r === 7 ? `<path d="M32 46L30 26L40 35L50 21L60 35L70 26L68 46Z" fill="#f2b51d" stroke="${ink}" stroke-width="1.800" stroke-linejoin="round"/><circle cx="50" cy="38" r="3" fill="${a}"/>`
    : r === 6 ? `<path d="M30 46Q30 28 50 28Q70 28 70 46Z" fill="${a}" stroke="${ink}" stroke-width="1.800"/><path d="M66 38Q82 30 79 17Q66 22 62 32Z" fill="${b}" stroke="${ink}" stroke-width="1.500"/>`
      : `<path d="M31 47Q24 30 20 40Q24 22 44 28Q60 16 78 32Q82 40 78 44Q70 34 69 47Z" fill="${b}" stroke="${ink}" stroke-width="1.800" stroke-linejoin="round"/><circle cx="20" cy="41" r="3.600" fill="${a}" stroke="${ink}"/><circle cx="79" cy="45" r="3.600" fill="${a}" stroke="${ink}"/>`;
  const face = r === 7 ? `<path d="M34 58Q34 88 50 90Q66 88 66 58Q58 68 50 66Q42 68 34 58Z" fill="#e9dcc4" stroke="${ink}" stroke-width="1.400"/><path d="M45 71Q50 74 55 71" stroke="${ink}" stroke-width="1.600" fill="none"/>`
    : r === 6 ? `<path d="M40 65Q45 60 50 64Q55 60 60 65Q55 69 50 66Q45 69 40 65Z" fill="#6b3d1c"/><path d="M46 71Q50 73 54 71" stroke="${ink}" stroke-width="1.500" fill="none"/>`
      : `<path d="M42 66Q50 75 58 66" stroke="${ink}" stroke-width="1.800" fill="none" stroke-linecap="round"/><circle cx="39" cy="62" r="3" fill="#e79a7c"/><circle cx="61" cy="62" r="3" fill="#e79a7c"/>`;
  const px = r === 5 ? [78, 126] : [80, r === 7 ? 58 : 60];
  return `<path d="M14 150V120Q18 88 50 86Q82 88 86 120V150Z" fill="${a}" stroke="${ink}" stroke-width="1.800"/><path d="M50 86V150H72Q72 104 50 86Z" fill="${b}"/><path d="M50 88V150" stroke="${ink}" stroke-width="1.400"/>${[104, 118, 132].map(y => `<circle cx="50" cy="${y}" r="2.600" fill="#fff8e6" stroke="${ink}"/>`).join('')}
  <path d="M33 44Q32 80 50 80Q68 80 67 44Z" fill="${skin}" stroke="${ink}" stroke-width="1.800"/><circle cx="43" cy="55" r="1.900" fill="${ink}"/><circle cx="57" cy="55" r="1.900" fill="${ink}"/><path d="M50 56Q53 62 49 62" stroke="${ink}" stroke-width="1.200" fill="none"/>${face}${hat}${pip(s, px[0], px[1], .72)}`;
}
const IDX = ['6', '7', '8', '9', 'B', 'U', 'O', 'K', 'A'];
function cardSVG(c) {
  const s = suit(c), r = rank(c); let art;
  if (r < 4) art = POS[r].map(([x, y]) => pip(s, x + 4, y, .74)).join('');
  else if (r === 4) art = `<path d="M30 18V148" stroke="#6b4a22" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="16" r="4.500" fill="#f2b51d" stroke="#2a1c14"/><path d="M32 26Q50 16 66 26T92 26V96Q78 106 66 96T32 96Z" fill="${COL[s][1]}" stroke="#2a1c14" stroke-width="1.800"/><path d="M32 26Q50 16 66 26T92 26V38Q78 48 66 38T32 38ZM32 84Q50 74 66 84T92 84V96Q78 106 66 96T32 96Z" fill="${COL[s][0]}"/><circle cx="63" cy="61" r="21" fill="#fff8e6"/>${pip(s, 63, 61, .95)}`;
  else if (r === 8) art = `<path d="M16 100Q50 146 84 100" fill="none" stroke="${COL[s][1]}" stroke-width="7" stroke-linecap="round"/><path d="M16 100Q50 146 84 100" fill="none" stroke="#2a1c14" stroke-width="1.200" stroke-dasharray="3 5"/>${pip(s, 52, 74, 1.85)}`;
  else art = figure(s, r);
  return `<svg viewBox="0 0 100 156" aria-hidden="true"><rect x="1" y="1" width="98" height="154" rx="9" fill="#fffaf0" stroke="#b9a98a" stroke-width="1.500"/>${art}<rect x="4" y="4" width="21" height="45" rx="6" fill="#fffaf0"/><text x="14.500" y="24" text-anchor="middle" font-size="22" font-weight="800" fill="#2a1c14">${IDX[r]}</text>${pip(s, 14.5, 38, .46)}</svg>`;
}
const backSVG = `<svg viewBox="0 0 100 156" aria-hidden="true"><rect x="1" y="1" width="98" height="154" rx="9" fill="#fffaf0" stroke="#b9a98a" stroke-width="1.500"/><rect x="7" y="7" width="86" height="142" rx="5" fill="#b3202c"/><path d="${[...Array(12)].map((_, i) => `M7 ${7 + i * 24 - 90}L93 ${7 + i * 24 - 4}M93 ${7 + i * 24 - 90}L7 ${7 + i * 24 - 4}`).join('')}" stroke="#f3c9a8" stroke-width="2.500" clip-path="inset(0)"/><rect x="7" y="7" width="86" height="142" rx="5" fill="none" stroke="#fffaf0" stroke-width="3"/><rect x="0" y="-100" width="100" height="100" fill="none"/></svg>`;
