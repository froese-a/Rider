// 100 Level mit fester Auswahl an Abschnitten. Nur die Reihenfolge wird bei jedem
// Öffnen neu gemischt. Ein Zeichen = ein Abschnitt aus sim.js:
// H Hügel  G Lücke  Z Stufen  L offener Looping  O Bögen in der Luft
// U Kette aus drei Halbkreisen  E drehende Schalen  Y große Schüssel
// J Kletterkurven  M Kippbalken  F Sägen-Kreisel  X Drehring  Q Sägen  V steile Kurve mit Drehbalken  N Stachelschacht
// Tempo treffen (zu langsam und zu schnell stürzt): B Stacheltor  1 Trittsteine  2 Bremsplatten  3 Stacheldecke
// K Klappstraße  T Turbosprung  C Katapult (Salto nötig)  P Bruchplatten
// R Klapprampe  A Aufzug  W Wippe  S Gleiter  D Wender  I Insel (bremsen)
// Weichen: 4 gerade  5 gebogen  6 doppelt   7 lange Kippbahn unter Sägen   8 zwei steile Bögen
// Alle anderen Zeichen stehen für die Abschnitte in drehteile.js.
// Die Auswahl stellt test/auswahl.mjs zusammen: Ein Abschnitt kommt meist frühestens zehn Level später wieder.
//
// Jeder Abschnitt beginnt und endet auf gerader Bahn, deshalb passt jeder hinter jeden.
{
  const KEYS = [
    '乁乯乎买乶乏争为',
    'K7乩A亂H4亄',
    '临主乽R亇VU乜',
    'dij乪乱Z九丿',
    '乭丳乺Wf乿乾Y',
    '举乻nD乞乬乇T',
    'hS乷丷乐b丽义',
    's乛乂丹αwo乚',
    '乡乲乧F乃θσ串x',
    'a乘亁乀c乕κ久乨',
    'XJω5δ乓E乴ε',
    '乢φQ乊亅乩乤Lt',
    'g2γ乮丼乳乸l1',
    '亀π买乍G么βρ也',
    'POkψ乒乫ζ亄乆',
    '乄λpι6之乼乔ξ',
    'N临m乧习乖丽χY',
    '亃乙uy丵8M乣乽',
    'q乚nv丸乹η主乵',
    '丶νUμBCτ举乌',
    '3丹乪乥乾乜X乓υ',
    'zοe乺乶ε乤丳7',
    '乲亇κSθ乸予了亂乡',
    '乑h乘乮乏δ丿GJ乐',
    'V书串乳乇丼aFl乆',
    'Q乱xξ乬乗为iA乃',
    'IχbNL丷m61W',
    '乊HD乔α乕fr争λ',
    'ρ习kP乹yBγvφ',
    '乛sE乽亃ζ乌亅乤乷',
    '乜乧q主2丽n乯乙乪',
    '乭乥π乍也ο久临ωτ',
    '丵乂乨jwY了乴书乾',
    '予K乎t举ZIG乻亀',
    '乲乵亄乓3乫lS之乳',
    'Q亂乞oιξ乣乖乿乀',
    'R么U7九C乐Tm亇乏',
    'κ乑乒乇串u丹a丶z争',
    'p乃乹γυ乢rk乄乊M',
    'μeθν5αN乌乥gc',
    'ρψd乜nO丸DIB乛',
    'Jο乼丼qv丽F乔σ乬',
    'wY3乴乙了8V乺乷η',
    'fω丿φ乪乘亅ζj书亁',
    '乶乧乚E乎stiZ义乲',
    '4H丳乣亄ξ乱oP乨Q',
    'ε乏也m乥乍乸2S乻U',
    'β亀lh争W乫乤BI亂',
    '丶1临予乑λk乆rκC',
    'L3N乊乌aα举c乿u',
    '7乗Ap乵书e么乐γK乡',
    'ο乹ψvμ乖亇乔习M乮乧',
    'YV乷丹乜乭丽乴ρ乨亃乙',
    '串乪乁ω久乛乺乥χζ丿φ',
    '丵乳υ乲tiθ丸IGw6',
    'BgQJZ乇九yξ了δE',
    'S也乶bUO乣乍q亄乯乤',
    '乩σn丼买丳书义乎之乏m',
    '乑乄r乧ιlo乬1k乫乃',
    '亂κα乞乌乊λ2T乱4乒',
    '乨Rp乥a乗η争乡乵8u',
    'jeοIAd乂乔Cπ习M',
    '3乜丽举乹z乴Yx乢丹h',
    '么乙丿乚ζ亇φPγ予B乺',
    'τG乘丸ωμ书s乛乲7亁临',
    'DLυθZ乽QHg乤乧yξ',
    'ρvE亄U1乸丵亅5乭乳乮',
    '乏q主为丳t乪丶乐J乥ψm',
    '乑I乬乨b乍k乆6乫βl乶',
    '乌Vλι乖δ久K乃亂乇3义',
    '丷B乡rαν九乊争W乣pσ',
    '丼乱乓C乗乩a买书οuAe',
    'M也乜o丽z乁乧乀cχYκ',
    'RX2乙丹乺ζ亇SOγNφ',
    '临T乛j乴丿乥乲τi乘ω乢',
    '乻乤Z么GI7ξ4y乨εQ',
    'DυE3乸vπ乕ρ丵U5亁',
    '乮F乵乼丶m乄举θBq1丳',
    '乏μ乹w书乂x主乽乍k乫予丸',
    '乳之n乌亅乧乃dβλbδι乖',
    'hp2f乡乞乇乷乊争r乒乐了',
    '乣ο乥αl亃u乪tH乱乚J乔',
    'YIνzκKχ也买丽义MPC',
    'φXγζ乎W乨亂乾eSAN亄',
    'η乴BO乲乬ωj3为丷临乁丿',
    'GZQξ乢乓乤乙R8书么τL',
    'g丵4υ乆E乧7o丹cUVρ',
    '乮亀乭丶1乛θ乀久mv乩乜乺',
    '乫乍乑x乵乏乕ak乶乥丸σ6',
    'qδ习ι乂乯乌λ乿乃I乸D举',
    '5乞r乡丳乐πw争乨snF乊',
    'ο乣B之乇乱fα3乗乼t乔u',
    'YMχ九乖κ主丽J书乳予νP亅',
    'ψζ乧亂γφ乻亇μ乹d丼Np乚',
    '1T也乁亁SXηA丿ω乴乲乾e',
    '乥么ι7丷乮乃οBGξR乊Z乤',
    'I亅乙τ乌ρQEqk5乕争αY',
    'NUl乏乩hrmvγa乱乨κ乧',
    'ωλn乡χζ乴书V亁M乍丿乫d',
    'Bιοeu乭乊w乲ξ义乥乇D3',
  ];
  const LEVELS = KEYS.map((keys, n) => {
    const t = n / (KEYS.length - 1);
    return {
      name: ['Neonstadt', 'Glutschlucht', 'Kristallhöhle', 'Orbit'][Math.floor(n / 25)],
      world: Math.floor(n / 25),
      d: Math.min(1, 0.04 + 0.92 * t ** 0.5 + 0.6 * Math.max(0, t - 0.65)), // steigt früh und wird dann flacher
      seed: 1000 + n, // bestimmt die feste Gestalt der Abschnitte
      keys,
    };
  });

  // Mischt die Reihenfolge der Abschnitte von Level i.
  LEVELS.draw = (i, seed) => {
    const keys = [...LEVELS[i].keys];
    let b = (seed >>> 0) % 2147483646 + 1;
    const next = () => (b = (b * 48271) % 2147483647) / 2147483647;
    next();
    for (let k = keys.length - 1; k > 0; k--) {
      const m = Math.floor(next() * (k + 1));
      [keys[k], keys[m]] = [keys[m], keys[k]];
    }
    return { ...LEVELS[i], track: keys.join('') };
  };
  globalThis.RiderLevels = LEVELS;
}
