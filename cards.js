/* Jassrunde: eigenständiges klassisch-modernes Kartendesign.
   Hoffiguren: eigenes Illustrationsraster, Zahlen, Banner, Asse und Rückseite als Vektorgrafiken.
   Karten-ID und Format bleiben exakt kompatibel mit der Spiellogik. */
const CREAM = '#fff8e8', INK = '#211c16';
const SUIT_ACCENT = ['#c83524', '#1b568a', '#9c302e', '#285c3c'];
const PIP = [
  // Schellen
  `<circle cy="-16" r="3.1" fill="#fac145" stroke="${INK}" stroke-width="1.8"/><circle r="15" fill="#f5b71d" stroke="${INK}" stroke-width="2"/><path d="M-14.8-3Q0-8 14.8-3V3Q0-1-14.8 3Z" fill="#c83524" stroke="${INK}" stroke-width="1.6"/><circle cy="8.6" r="2.4" fill="${INK}"/><path d="M0 8.6V14.8M-10-8Q-8-12-3-13" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M-10-7Q-8-11-4-12" stroke="#fff1b0" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  // Schilten: geviertelter Wappenschild
  `<path d="M-15-16H15V-1Q14 11 0 18Q-14 11-15-1Z" fill="#f7e8bc" stroke="${INK}" stroke-width="2"/><path d="M-14-15H0V0H-14ZM0 0H14Q13 10 0 17Z" fill="#175794"/><path d="M0-15V17M-14 0H14" stroke="${INK}" stroke-width="1.2" fill="none"/>`,
  // Rosen: fünf goldgelbe Blütenblätter und rotes Herz
  `${[0,72,144,216,288].map(a=>`<path transform="rotate(${a+36})" d="M0-8L5-15L0-19L-5-15Z" fill="#387749" stroke="${INK}" stroke-width="1.1"/>`).join('')}${[0,72,144,216,288].map(a=>`<circle transform="rotate(${a})" cy="-8.8" r="7.7" fill="#f5c32b" stroke="${INK}" stroke-width="1.6"/>`).join('')}<circle r="6" fill="#c53226" stroke="${INK}" stroke-width="1.6"/>`,
  // Eicheln: braune Kappe, grüner Fruchtkörper
  `<path d="M0-13Q0-18 4-19" stroke="${INK}" stroke-width="2.1" fill="none" stroke-linecap="round"/><path d="M-11-4Q-12 10 0 18Q12 10 11-4Z" fill="#438a44" stroke="${INK}" stroke-width="2"/><path d="M-13-3Q-14-14 0-14Q14-14 13-3Q0 1-13-3Z" fill="#c18a3e" stroke="${INK}" stroke-width="1.8"/><path d="M-9-8L-5-5M-2-11L2-7M5-10L9-6M-6 3Q-6 8-2 12" stroke="#754b22" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
];
const pip = (s,x,y,k,face=false,angle=0) => `<g${face?' data-face-pip="true"':''} transform="translate(${x} ${y}) rotate(${angle}) scale(${k})">${PIP[s]}</g>`;
const suitIcon = (s,z=22) => s<4
  ? `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true">${PIP[s]}</svg>`
  : `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true"><path transform="rotate(${s===5?180:0})" d="M0-17L14 0H6V16H-6V0H-14Z" fill="#f6e7b4" stroke="#1c2733" stroke-width="1.8"/></svg>`;
const IDX = ['6','7','8','9','B','U','O','K','A'];
const COURT_ATLAS = 'karten/jassrunde-hofkarten.png';
const EDGE = `<rect x="1" y="1" width="98" height="154" rx="8" fill="${CREAM}" stroke="#ad9d80" stroke-width="1.2"/><rect x="4.5" y="4.5" width="91" height="147" rx="5.5" fill="none" stroke="#33291e" stroke-width=".9"/>`;
const NUM_LAYOUT = [
  [[33,43],[67,43],[33,78],[67,78],[33,113],[67,113]],
  [[34,43],[66,43],[25,78],[50,78],[75,78],[34,113],[66,113]],
  [[33,35],[67,35],[33,64],[67,64],[33,92],[67,92],[33,121],[67,121]],
  [[28,43],[50,43],[72,43],[28,78],[50,78],[72,78],[28,113],[50,113],[72,113]]
];
function corner(s,r,flip=false){
  return `<g transform="${flip?'rotate(180 50 78)':'translate(0 0)'}"><rect x="6" y="7" width="17" height="32" rx="3" fill="${CREAM}"/><text x="14.5" y="22" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${r===4?18:20}" font-weight="bold" fill="${INK}">${IDX[r]}</text>${pip(s,14.5,32,.38)}</g>`;
}
function numbers(s,r){
  const k=[.68,.61,.59,.55][r];
  return NUM_LAYOUT[r].map(([x,y])=>pip(s,x,y,k,true,y>78?180:0)).join('');
}
function banner(s){
  const a=SUIT_ACCENT[s];
  return `<g transform="translate(50 78)"><g><path d="M-25-43L-25 6M25-6V43" stroke="#936525" stroke-width="2.5" stroke-linecap="round"/><circle cx="-25" cy="-43" r="3" fill="#edc24b" stroke="${INK}" stroke-width="1"/><circle cx="25" cy="43" r="3" fill="#edc24b" stroke="${INK}" stroke-width="1"/><path d="M-24-40H23L17-22L23-4H-24Z" fill="${a}" stroke="${INK}" stroke-width="1.3"/><path d="M-20-36H17L12-22L17-8H-20Z" fill="${CREAM}" stroke="#d5a640" stroke-width="1.4"/>${pip(s,-3,-22,.77)}</g><g transform="rotate(180)"><path d="M-24-40H23L17-22L23-4H-24Z" fill="${a}" stroke="${INK}" stroke-width="1.3"/><path d="M-20-36H17L12-22L17-8H-20Z" fill="${CREAM}" stroke="#d5a640" stroke-width="1.4"/>${pip(s,-3,-22,.77)}</g></g>`;
}
function court(s,r){
  // Raster: 4 Spalten (Farben) × 3 Zeilen (Under/Ober/König), 1254 × 1254 Pixel.
  const x=s*313.5+18, y=(r-5)*418+7;
  return `<svg class="court-art" x="7.5" y="15" width="85" height="126" viewBox="${x} ${y} 277.5 411" preserveAspectRatio="none" overflow="hidden"><image href="${COURT_ATLAS}" x="0" y="0" width="1254" height="1254" preserveAspectRatio="none"/></svg>`;
}
function cardSVG(c){
  const s=suit(c), r=rank(c);
  const art=r<4?numbers(s,r):r===4?banner(s):r===8?pip(s,50,52,1.12,true)+pip(s,50,104,1.12,true,180):court(s,r);
  return `<svg data-f="${c}" viewBox="0 0 100 156" aria-hidden="true" focusable="false">${EDGE}${art}${corner(s,r)}${corner(s,r,true)}</svg>`;
}
const backPattern = Array.from({length:7},(_,j)=>Array.from({length:4},(_,i)=>{
  const x=20+i*20,y=18+j*20;
  return `<path d="M${x} ${y-7}l7 7-7 7-7-7Z" fill="none" stroke="#e8d8a6" stroke-width=".6" opacity=".68"/><circle cx="${x}" cy="${y}" r="1.6" fill="#d5b85e" opacity=".8"/>`;
}).join('')).join('');
const backSVG = `<svg data-f="36" viewBox="0 0 100 156" aria-hidden="true" focusable="false"><rect x="1" y="1" width="98" height="154" rx="8" fill="${CREAM}" stroke="#ad9d80" stroke-width="1.2"/><rect x="5" y="5" width="90" height="146" rx="5" fill="#164e47" stroke="#24352b" stroke-width="1"/><rect x="9" y="9" width="82" height="138" rx="3" fill="none" stroke="#e2c77b" stroke-width="1.2"/>${backPattern}<path d="M50 42L81 78 50 114 19 78Z" fill="#0d3b35" stroke="#e2c77b" stroke-width="1.6"/><path d="M50 47L76 78 50 109 24 78Z" fill="none" stroke="#e2c77b" stroke-width=".7"/><g>${pip(0,50,61,.48)}${pip(1,65,78,.42)}${pip(2,50,95,.48,false,180)}${pip(3,35,78,.42,false,180)}</g><circle cx="50" cy="78" r="2.5" fill="#e2c77b"/></svg>`;
