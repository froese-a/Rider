// 100 Level mit fester Auswahl an Abschnitten. Nur die Reihenfolge wird bei jedem
// Versuch neu gemischt. Ein Zeichen = ein Abschnitt aus sim.js:
// H Hügel  G Lücke  Z Stufen  L offener Looping  O Bögen in der Luft
// U Kette aus drei Halbkreisen  E drehende Schalen  Y große Schüssel
// J Kletterkurven  M Kippbalken  F Sägen-Kreisel  X Drehring  Q Sägen  V steile Kurve mit Drehbalken  N Stachelschacht
// Tempo treffen (zu langsam und zu schnell stürzt): B Stacheltor  1 Trittsteine  2 Bremsplatten  3 Stacheldecke
// K Klappstraße  T Turbosprung  C Katapult (Salto nötig)  P Bruchplatten
// R Klapprampe  A Aufzug  W Wippe  S Gleiter  D Wender  I Insel (bremsen)
// Weichen: 4 gerade  5 gebogen  6 doppelt   7 lange Kippbahn unter Sägen   8 zwei steile Bögen
// Alle anderen Zeichen stehen für die Abschnitte in drehteile.js.
// Jedes Level hat einen Abschnitt mit Balkenwaagen (亊事二亍于亏亐云互亓五井).
// Die Auswahl stellt test/auswahl.mjs zusammen: Ein Abschnitt kommt meist frühestens zehn Level später wieder.
//
// Jeder Abschnitt beginnt und endet auf gerader Bahn, deshalb passt jeder hinter jeden.
{
  const KEYS = [
    '乁乯乎买乶亊争为',
    'K事乩A亂H4亄',
    '临主乽R亇V亍乜',
    'dij乪乱Z九于',
    '乭丳乺Wf乿乾二',
    '举乻亏D乞乬乇T',
    'hS乷丷乐b互义',
    's乛乂丹亐wo乚',
    '乡乲五F乃θσ串x',
    'a乘亁乀c乕κ久亓',
    'XJ云5δ乓E乴ε',
    '乢φQ井亅乩乤Lt',
    'g2亊乮丼乳乸l1',
    '亀π买事G么βρ也',
    'PO亍ψ乒乫ζ亄乆',
    '乄λpι6之乼乔于',
    'N临m二习乖丽χY',
    '亃亏uy丵8M乣乽',
    '互乚nv丸乹η主乵',
    '丶νUμ亐Cτ举乌',
    '3丹乪五乾乜X乓υ',
    'z亓e乺乶ε乤丳7',
    '云亇κSθ乸予了亂乡',
    '乑h乘乮井δ丿GJ乐',
    'V亊串乳乇丼aFl乆',
    '事乱xξ乬乗为iA乃',
    '亍χbNL丷m61W',
    '于HD乔α乕fr争λ',
    'ρ习kP乹y二γvφ',
    '乛sE乽亃亏乌亅乤乷',
    '乜互q主2丽n乯乙乪',
    '乭亐π乍也ο久临ωτ',
    '丵乂乨jwY了乴五乾',
    '予K乎t举Z亓G乻亀',
    '乲乵亄乓云乫lS之乳',
    'Q亂乞oι井乣乖乿乀',
    'R么U7九C乐T亊亇乏',
    '事乑乒乇串u丹a丶z争',
    'p亍乹γυ乢rk乄乊M',
    'μeθν5αN乌于gc',
    'ρψd乜nO丸DI二乛',
    'Jο乼丼q亏丽F乔σ乬',
    'wY互乴乙了8V乺乷η',
    'fω丿φ乪乘亅ζj亐亁',
    '乶乧乚E乎stiZ义五',
    '4H丳乣亄ξ乱oP亓Q',
    'ε乏也m乥乍乸2云乻U',
    'β亀lh争W乫井BI亂',
    '丶亊临予乑λk乆rκC',
    'L3N乊事aα举c乿u',
    '7乗Ap乵书亍么乐γK乡',
    'ο乹ψvμ乖亇乔习M乮于',
    'YV乷丹乜乭丽二ρ乨亃乙',
    '串乪乁ω久乛乺乥χ亏丿φ',
    '丵乳υ乲tiθ丸I互w6',
    '亐gQJZ乇九yξ了δE',
    'S也乶bUO乣乍q亄乯五',
    '乩σn丼买丳亓义乎之乏m',
    '乑乄r乧ι云o乬1k乫乃',
    '井κα乞乌乊λ2T乱4乒',
    '乨Rp乥a乗η亊乡乵8u',
    'jeοIAd乂乔Cπ习事',
    '亍乜丽举乹z乴Yx乢丹h',
    '么乙于乚ζ亇φPγ予B乺',
    'τG乘丸ωμ书s乛二7亁临',
    'DLυθ亏乽QHg乤乧yξ',
    '互vE亄U1乸丵亅5乭乳乮',
    '乏q主为丳t乪丶乐J亐ψm',
    '乑I乬五b乍k乆6乫βl乶',
    '乌Vλι乖δ久K乃亂亓3义',
    '丷B云rαν九乊争W乣pσ',
    '丼井乓C乗乩a买书οuAe',
    'M也亊o丽z乁乧乀cχYκ',
    'RX2乙丹乺ζ亇SOγN事',
    '临T乛j亍丿乥乲τi乘ω乢',
    '乻乤Z么G于7ξ4y乨εQ',
    'DυE3乸vπ乕ρ丵二5亁',
    '亏F乵乼丶m乄举θBq1丳',
    '乏μ乹w书乂x主乽乍k互予丸',
    '乳之n乌亅乧乃dβ亐bδι乖',
    'hp2f乡乞乇乷乊争五乒乐了',
    '乣ο乥αl亃亓乪tH乱乚J乔',
    'YIνz云Kχ也买丽义MPC',
    'φXγζ乎W乨亂乾eSA井亄',
    'η乴BO乲乬ωj3为丷亊乁丿',
    '事ZQξ乢乓乤乙R8书么τL',
    'g丵4υ乆E乧7o丹cU亍ρ',
    '乮亀乭丶于乛θ乀久mv乩乜乺',
    '乫乍乑x乵乏乕二k乶乥丸σ6',
    'qδ习ι乂乯亏λ乿乃I乸D举',
    '5乞r乡丳乐π互争乨snF乊',
    'ο乣B之乇乱f亐3乗乼t乔u',
    'YMχ九乖κ主五J书乳予νP亅',
    'ψζ乧亂γφ乻亓μ乹d丼Np乚',
    '1T也乁亁SXη云丿ω乴乲乾e',
    '乥么ι7丷乮乃ο井GξR乊Z乤',
    'I亅乙τ乌ρQEq亊5乕争αY',
    'NUl乏乩hr事vγa乱乨κ乧',
    'ωλ亍乡χζ乴书V亁M乍丿乫d',
    'Bιοeu乭于w乲ξ义乥乇D3',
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
