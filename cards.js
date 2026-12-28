/* Karten-Spiel – Swiss Minimal Edition.
   Alle 36 Vorderseiten und die Rückseite sind eigenständige SVG-Vektorgrafiken.
   IDs, Kartenformat und suit()/rank() bleiben unverändert. */
const CREAM = '#fff7e9';
const SUIT_ACCENT = ['#92580a', '#174d78', '#ad171c', '#205536'];
const PIP = [
  // Schellen – goldene Schelle mit Schlitz
  `<circle cy="-15.6" r="3" fill="none" stroke="#b87911" stroke-width="2.4"/><circle r="14.4" fill="#e6a318"/><path d="M-13.7-3Q0-5 13.7-3V2Q0 0-13.7 2Z" fill="#a76512"/><circle cy="7.4" r="3" fill="#382818"/><path d="M0 7v7" stroke="#382818" stroke-width="2.7" stroke-linecap="round"/><path d="M-9-8Q-5-12 0-12" fill="none" stroke="#ffdc81" stroke-width="2" stroke-linecap="round"/>`,
  // Schilten – reduzierte blaue Wappenform
  `<path d="M-15-15H15V-2Q15 10 0 17Q-15 10-15-2Z" fill="#205b8b"/><path d="M-15-15H0V17Q-15 10-15-2Z" fill="#16466f"/><path d="M-12-12H12" stroke="#447aa2" stroke-width="1.2" stroke-linecap="round"/>`,
  // Rosen – fünf rote Blütenblätter, goldene Mitte
  `${[0,72,144,216,288].map(a=>`<g transform="rotate(${a+36})"><path d="M0-3L5-13L0-18L-5-13Z" fill="#285638"/></g>`).join('')}${[0,72,144,216,288].map(a=>`<path transform="rotate(${a})" d="M0-1C-13-4-12-15-5-15Q0-19 5-15C12-15 13-4 0-1Z" fill="#b92125"/>`).join('')}<circle r="5.1" fill="#f0b828"/>`,
  // Eicheln – grüne Kappe und honigfarbene Eichel
  `<path d="M0-12Q0-18 4-19" fill="none" stroke="#61492c" stroke-width="2.6" stroke-linecap="round"/><path d="M-11-4Q-12 9 0 17Q12 9 11-4Z" fill="#c48b32"/><path d="M-3 12Q4 5 4-3H11Q12 9 0 17Z" fill="#a9702b"/><path d="M-14-3Q-14-16 0-16Q14-16 14-3Q0 2-14-3Z" fill="#285538"/><path d="M-10-9Q-7-13-2-13" fill="none" stroke="#547c4d" stroke-width="1.4" stroke-linecap="round"/>`
];
const pip = (s,x,y,k,face=false,angle=0) => `<g${face?' data-face-pip="true"':''} transform="translate(${x} ${y}) rotate(${angle}) scale(${k})">${PIP[s]}</g>`;
const suitIcon = (s,z=22) => s<4
  ? `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true">${PIP[s]}</svg>`
  : `<svg class="si" width="${z}" height="${z}" viewBox="-21 -21 42 42" aria-hidden="true"><path transform="rotate(${s===4?180:0})" d="M0-17L14 0H6V16H-6V0H-14Z" fill="#f6e7b4" stroke="#1c2733" stroke-width="1.8"/></svg>`;
const IDX = ['6','7','8','9','B','U','O','K','A'];
const EDGE = `<rect x=".8" y=".8" width="98.4" height="154.4" rx="7.5" fill="${CREAM}" stroke="#d9ccba" stroke-width="1.1"/>`;
const NUM_LAYOUT = [
  [[33,43],[67,43],[33,78],[67,78],[33,113],[67,113]],
  [[34,43],[66,43],[25,78],[50,78],[75,78],[34,113],[66,113]],
  [[33,35],[67,35],[33,64],[67,64],[33,92],[67,92],[33,121],[67,121]],
  [[28,43],[50,43],[72,43],[28,78],[50,78],[72,78],[28,113],[50,113],[72,113]]
];
function corner(s,r,flip=false){
  return `<g transform="${flip?'rotate(180 50 78)':'translate(0 0)'}"><text x="14" y="23" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="21" font-weight="bold" fill="${SUIT_ACCENT[s]}">${IDX[r]}</text>${r===0||r===3?`<path d="M8.5 26.6h11" stroke="${SUIT_ACCENT[s]}" stroke-width="2" stroke-linecap="round"/>`:''}${pip(s,14,r===0||r===3?36:33,.37)}</g>`;
}
function numbers(s,r){
  const k=[.74,.66,.65,.57][r];
  return NUM_LAYOUT[r].map(([x,y])=>pip(s,x,y,k,true,y>78?180:0)).join('');
}
function banner(s){
  const a=SUIT_ACCENT[s];
  const flag=`<g><path d="M-24-40V4" stroke="#a16a25" stroke-width="2.2" stroke-linecap="round"/><circle cx="-24" cy="-41" r="2.7" fill="#d89a28"/><path d="M-23-36H23L15-21L23-6H-23Z" fill="${a}"/><path d="M-19-32H16L10-21L16-10H-19Z" fill="${CREAM}"/>${pip(s,-4,-21,.69)}</g>`;
  return `<g transform="translate(50 78)">${flag}<g transform="rotate(180)">${flag}</g></g>`;
}
const COURT_PALETTE = [
  { cloth:'#174a76', dark:'#103552', accent:'#e4a01c', cap:'#e5a21c', trim:'#ffcf65'},
  { cloth:'#184e7b', dark:'#123750', accent:'#e1a21f', cap:'#194f7b', trim:'#f4c764'},
  { cloth:'#b82027', dark:'#86181d', accent:'#e4a42a', cap:'#bb242a', trim:'#f7cc76'},
  { cloth:'#275538', dark:'#173d2b', accent:'#d7a127', cap:'#275538', trim:'#f3c773'}
];
function oakLeaf(x,y,a){
  return `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 10V-12" stroke="#dfaa39" stroke-width="1.1" stroke-linecap="round"/><path d="M0 1C-9 1-10-4-5-4C-13-9-8-12-4-10C-7-17 1-18 2-11C6-16 12-10 6-6C12-7 13-2 6 1C10 4 5 7 0 5Z" fill="#dfaa39"/></g>`;
}
function court(s,r){
  const {cloth,dark,accent,cap,trim}=COURT_PALETTE[s];
  const skin='#eac095', shade='#cf976d', hair='#593b29', outline='#523825', king=r===7, ober=r===6;
  const head=`<g>
    <path d="M46 33Q43 24 47 17Q51 11 62 12Q70 13 70 24L68 35L58 44L45 41Z" fill="${hair}"/>
    <path d="M52 34L58 34L60 43L48 47L48 39Z" fill="${shade}"/>
    <path d="M53 18Q62 14 68 20L69 27L74 32L69 34L69 39Q66 43 59 42L54 38Q52 38 51 31L48 29Q46 26 50 25L52 27Z" fill="${skin}" stroke="${outline}" stroke-width=".55" stroke-linejoin="round"/>
    <path d="M48 28Q48 18 54 15Q63 12 68 19L62 19Q58 25 54 28L52 31L50 26Z" fill="${hair}"/>
    <path d="M63 27Q65 26 67 27M66 36L69 36" fill="none" stroke="${outline}" stroke-width=".7" stroke-linecap="round"/>
    <circle cx="65.7" cy="28.1" r=".7" fill="${outline}"/>
    ${king?`<path d="M53 33Q58 34 61 37Q65 37 69 34L70 40Q69 46 60 46Q54 44 53 39Z" fill="${hair}"/><path d="M62 36Q65 34 69 35" stroke="${outline}" stroke-width=".6" fill="none"/>`:''}
  </g>`;
  const hat=king
    ? `<path d="M44 16L40 6L48 9L51 3L59 9L66 3L71 10L79 6L74 19Z" fill="#e9ac25"/><path d="M44 16L74 16L74 20L45 20Z" fill="#bf8118"/><path d="M45 15H74" stroke="#f8d779" stroke-width="1.2"/>`
    : `<path d="M43 18Q40 13 50 8Q66 2 77 8Q83 12 72 17L51 22Q45 23 43 18Z" fill="${cap}"/><path d="M43 18Q55 17 72 11L77 13Q62 21 47 22Z" fill="${dark}"/><path d="M45 17Q58 9 73 9" fill="none" stroke="${trim}" stroke-width="1.05" stroke-linecap="round"/>${ober?`<path d="M51 10Q39-1 24 9Q32 9 31 19Q37 17 40 11L47 11Z" fill="#fff2d6" stroke="#cda365" stroke-width=".8"/><path d="M27 10Q39 5 51 10" stroke="#cda365" stroke-width=".6" fill="none"/>`:''}`;
  const sleevePattern=s===3
    ? `${oakLeaf(38,57,-25)}${oakLeaf(58,69,32)}`
    : `<path d="M29 57Q35 47 42 46L45 49Q36 54 34 68L30 74L26 68Z" fill="${accent}"/><path d="M43 48Q49 46 52 49L49 78H43Z" fill="${accent}"/><path d="M62 48Q67 48 70 55L65 72L61 73Z" fill="${accent}"/>`;
  // Jede Figur ist eine eigene, vektorisierte Halbfigur mit 180°-Spiegelung.
  // Hut, Halsbesatz, Hände, Farben und das eigene Farbzeichen unterscheiden die Ränge und Farben.
  const half=`<g>
    <path d="M47 41Q59 40 67 48Q77 55 76 67L80 74L75 78H23L23 66Q23 51 38 45Z" fill="${cloth}"/>
    <path d="M23 66Q22 74 31 78H43L38 69L39 49Q24 53 23 66Z" fill="${dark}"/>
    <path d="M54 47L58 49L56 78H51Z" fill="${accent}"/>
    ${sleevePattern}
    ${king?`<path d="M42 41Q53 47 63 43L68 48Q53 54 40 46Z" fill="#fff0d5"/><path d="M44 45l1 2m8 1 1 2m8-3 1 1" stroke="#704c31" stroke-width=".8" stroke-linecap="round"/>`:ober?`<path d="M42 42Q53 48 63 44L66 48Q59 52 55 49Q51 53 47 49Q42 51 39 46Z" fill="#fff2d9"/>`:`<path d="M44 42L53 47L60 43L62 46L53 51L42 45Z" fill="${accent}"/>`}
    <path d="M72 53L78 48L80 43Q82 42 84 45L82 52L77 59Z" fill="${skin}" stroke="${outline}" stroke-width=".6" stroke-linejoin="round"/>
    <path d="M75 53L78 55L74 62L70 59Z" fill="#fff0d5"/>
    <path d="M81 42L83 30" stroke="${s===2?'#31613e':'#79522a'}" stroke-width="1.45" stroke-linecap="round"/>
    ${pip(s,83,30,.61)}
    <path d="M27 70Q32 62 38 66L45 70L40 75L32 72Z" fill="${skin}" stroke="${outline}" stroke-width=".6"/>
    <path d="M39 69L77 62L78 65L42 74Z" fill="#fff0d5"/>
    ${head}${hat}
  </g>`;
  return `<g class="court-art" data-court="${s}-${r}">${half}<g transform="rotate(180 50 78)">${half}</g></g>`;
}
function cardSVG(c){
  const s=suit(c), r=rank(c);
  const art=r<4?numbers(s,r):r===4?banner(s):r===8?pip(s,50,52,1.18,true)+pip(s,50,104,1.18,true,180):court(s,r);
  return `<svg data-f="${c}" viewBox="0 0 100 156" aria-hidden="true" focusable="false">${EDGE}${art}${corner(s,r)}${corner(s,r,true)}</svg>`;
}
const backSVG = `<svg data-f="36" viewBox="0 0 100 156" aria-hidden="true" focusable="false">${EDGE}<rect x="5.5" y="5.5" width="89" height="145" rx="5" fill="#183e35"/><rect x="9.5" y="9.5" width="81" height="137" rx="3" fill="none" stroke="#c1aa75" stroke-width=".8"/><g transform="translate(50 78)"><path d="M0-43L32 0 0 43-32 0Z" fill="none" stroke="#c1aa75" stroke-width=".8"/><path d="M0-37L27 0 0 37-27 0Z" fill="#244c3e"/><g transform="translate(0 -20) scale(.63)">${PIP[0]}</g><g transform="translate(15 0) scale(.54)">${PIP[1]}</g><g transform="translate(0 20) rotate(180) scale(.63)">${PIP[2]}</g><g transform="translate(-15 0) rotate(180) scale(.54)">${PIP[3]}</g></g><path d="M14 14L25 14M14 14V25M86 142H75M86 142V131M86 14H75M86 14V25M14 142H25M14 142V131" stroke="#c1aa75" stroke-width=".8" fill="none" stroke-linecap="round"/></svg>`;
