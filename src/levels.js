// 100 Level mit fester Auswahl an Abschnitten. Nur die Reihenfolge wird bei jedem
// Versuch neu gemischt. Ein Zeichen = ein Abschnitt aus sim.js:
// H Hügel  G Lücke  Z Stufen  L offener Looping  O Bögen in der Luft
// U Kette aus drei Halbkreisen  E drehende Schalen  Y große Schüssel
// J Kletterkurven  M Kippbalken  F Sägen-Kreisel  X Drehring  Q Sägen  V steile Kurve mit Drehbalken  N Stachelschacht
// Tempo treffen (zu langsam und zu schnell stürzt): B Stacheltor  1 Trittsteine  2 Bremsplatten  3 Stacheldecke
// K Klappstraße  T Turbosprung  C Katapult (Salto nötig)  P Bruchplatten
// R Klapprampe  A Aufzug  W Wippe  S Gleiter  D Wender  I Insel (bremsen)
// Weichen: 4 gerade  5 gebogen  6 doppelt   7 lange Kippbahn unter Sägen   8 zwei steile Bögen
// Alle anderen Zeichen stehen für die Abschnitte in drehteile.js und abschnitte.js,
// ab 가 für Ketten aus Maschinen (maschinen.js). Jedes Level hat seine eigene Dreiergruppe von Maschinen.
// Jedes Level hat einen Abschnitt mit großen Wippen, deshalb reicht Vollgas nie.
// Die Auswahl stellt test/auswahl.mjs zusammen: Jeder Abschnitt kommt in genau einem Level vor.
//
// Jeder Abschnitt beginnt und endet auf gerader Bahn, deshalb passt jeder hinter jeden.
(() => {
  const KEYS = [
    'HGK事亖가갌갘',
    'ZT亊丼갤갰갼',
    'L亞ρ걈걔걠',
    'A亢亅걬걸겄',
    'M亨乖겐겜격',
    'E亭买겴곀곌',
    'O亳乁곘곤곰',
    '4亸乎과괋섡',
    'P亾乣괠괬괸',
    'U仄乆섯섽셋',
    '5亏亂굨굴궀',
    'W于仑권궘궤',
    'V付乭궰궽귈',
    '8仞亇귔귣셙',
    'J以习그긄긐',
    'R五仫긜긨긴',
    'X仲乲김셧깘',
    '7二仸깤깰깼꺈',
    '互九仿꺔꺠꺬꺸',
    '伆a伇껄껐껜껨',
    '6伎n껴꼀꼌꼘',
    '伔众优꼤꼰꼼꽈',
    'D伜伟꽔꽠꽬꽸',
    '伣伦伧꾄꾐꾜꾨',
    '伬伳伮꾵꿁꿌꿘',
    'S云伷꿤꿰꿼뀈',
    '亐伾伿뀔뀠뀭뀼',
    '佄佊佇끄셶솄끨',
    '位住佔끴낀낌나',
    '何佘佗솑솟솭솻',
    'Q佞你냔냠냬냸',
    '佥佨佫넄널넜넨',
    '佮佯佰쇉녀쇘쇧',
    'Y佶佸녤녰논놈',
    '井佾侂놔놡놬놹',
    '來侇侈뇄뇐뇜뇩',
    'F侏侒뇴눀눌눘',
    '侘侜侞눤눰눾뉈',
    '亍価侩뉔뉠뉬뉸',
    '侪侭侬늅느늜늨',
    'C侴侷늴닂닍님',
    '侼便俀다닰닼댈',
    '俆俈俊댔댠댬댸',
    'N俏俒덆덐덜덨',
    '俘俙俞덴뎀뎌뎙',
    '信俢俣뎤뎰뎼돈',
    '亓俬俱돔돠돬돸',
    '俴俵俸됄됐됝됨',
    '3俾倁됴둂둌둘',
    '倆倇倈둦둰둼뒈',
    '倐們倓뒔뒠뒭뒸듄',
    '倚借倛듐듞듨듴딀',
    '倥倬倭쇳숁숏숝숫',
    '倯倰倳땈땔땠땬땸',
    '2债倻떄떐떜떨떴',
    '偄偉偅뗀뗌뗘뗤뗰',
    '偎ξ偏뗼똉똕똠똮',
    '偘偛偞똸뙄뙐뙜뙨',
    '偢偩健뙴뚀뚌뚘뚤',
    '偭偮偲뚰뚼뛉뛔뛠',
    'B偸偽뛬뛸뜄뜐뜜',
    '傁傃傆뜨뜴띀띌띘',
    '傌傏ζ띥띲락랈랔',
    '傖傟傗랠랭랹럄럐',
    '傡傪傫럝럨럶렀렌',
    '催傱傭렘려렰렼롈',
    '1傸傹롔론롬롸뢄',
    '僂僅僃뢑뢜뢰뢶룀',
    '僎僔僕룏룘룥룰룼',
    '僙僜僚뤈뤔뤠뤬뤸',
    '僥僧僩륆륐률륨르',
    '僰僵僱릀릌릘릤린',
    '僼儆γ립막맔맠맮',
    '儇儊儏맹먄먐먜먨',
    '儓π儔숹쉇쉕쉣쉱',
    'I儞償멳멼몉몔몠',
    '儩u優몯몺뫌뫑뫟',
    '儴儼儵뫨뫴묂묍묘',
    '兀兄克묧묰물뭉뭘',
    '兌兕兖뭠뭬뭸뮅뮐',
    '兙兛z뮞뮨뮵므믌',
    '入兮兰믠믤믳민밈',
    '兲兾关바밤밮밻뱄',
    '兿冇冀뱐뱞뱩뱴버벌',
    '册冕σ벘벤벰벼볈볔',
    '冘冟冣볡볬본봅봐봜',
    '冤冪w봫봵뵀뵍뵜뵧',
    '冰冶冱뵱뵼붉붕붠붬',
    '冽ω冾붺뷋뷐뷝뷨뷹',
    '凉凐o븄브븙븥븴븽',
    '凖β丵빈빔빡빬빹뺅',
    '凢η凤뺘뺝뺫뺵뻀뻌',
    '凯凶出뻘뻤뻰뻼뼈뼔',
    '凼刄μ뼥뼬뼺뽄뽐뽜',
    '刊刏q쉿슍슠슫슷싉',
    '刘刚刢뾰뾼뿈뿔뿠뿬',
    '別ι刦뿹쀄쀐쀜쀨쀵',
    '刳ψ券싖싡싯싽쌌쌚',
    '剀ο剃삋삔삡사삸샅',
    '剎υ剏샚샜샨샵섀섍',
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
})();
