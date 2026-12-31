// 100 Level mit fester Auswahl an Abschnitten. Nur die Reihenfolge wird bei jedem
// Versuch neu gemischt. Ein Zeichen = ein Abschnitt aus sim.js:
// H Hügel  G Lücke  Z Stufen  L offener Looping  O Bögen in der Luft
// U Kette aus drei Halbkreisen  E drehende Schalen  Y große Schüssel
// J Kletterkurven  M Kippbalken  F Sägen-Kreisel  X Drehring  Q Sägen  V steile Kurve mit Drehbalken  N Stachelschacht
// Tempo treffen (zu langsam und zu schnell stürzt): B Stacheltor  1 Trittsteine  2 Bremsplatten  3 Stacheldecke
// K Klappstraße  T Turbosprung  C Katapult (Salto nötig)  P Bruchplatten
// R Klapprampe  A Aufzug  W Wippe  S Gleiter  D Wender  I Insel (bremsen)
// Weichen: 4 gerade  5 gebogen  6 doppelt   7 lange Kippbahn unter Sägen   8 zwei steile Bögen
// Alle anderen Zeichen stehen für die Abschnitte in drehteile.js und abschnitte.js.
// Jedes Level hat einen Abschnitt mit großen Wippen, deshalb reicht Vollgas nie.
// Die Auswahl stellt test/auswahl.mjs zusammen: Jeder Abschnitt kommt in genau einem Level vor.
//
// Jeder Abschnitt beginnt und endet auf gerader Bahn, deshalb passt jeder hinter jeden.
(() => {
  const KEYS = [
    'HGK事亖亗亘亙',
    'ZT亊丼亚些亜亝',
    'L乸义ρ亞亟亠亡',
    'A亅亢亣交亥亦产',
    'M乖临亨亩亪享京',
    'E买亭亮亯亰亱亲',
    'O乁乽亳亴亵亶亷',
    '4乎亸亹人亻亼亽',
    'P乣乵亾亿什仁仂仃',
    'U乆仄仅仆仇仈仉今',
    '5亂亏介仌仍从仏仐',
    'W于仑仒仓仔仕他仗',
    'V乭乺付仙仚仛仜仝',
    '8亇仞仟仠仡仢代令',
    'J习乨以仦仧仨仩仪',
    'R五仫们仭仮仯仰仱',
    'X乲乿仲仳仴仵件价',
    '7二仸仹仺任仼份仾',
    '九互仿伀企伂伃伄伅',
    'a伆伇伈伉伊伋伌伍',
    '6乪n伎伏伐休伒伓',
    '主伔伕伖众优伙会伛',
    'D乷么伜伝伞伟传伡伢',
    '亄伣伤伥伦伧伨伩伪伫',
    '乕乥伬伭伮伯估伱伲伳',
    'S云伴伵伶伷伸伹伺伻',
    '亐f似伽伾伿佀佁佂佃',
    '乯佄佅但佇佈佉佊佋佌',
    's乀位低住佐佑佒体佔',
    '乼何佖佗佘余佚佛作佝',
    'Q乍乛佞佟你佡佢佣佤',
    '争佥佦佧佨佩佪佫佬佭',
    '乚乢佮佯佰佱佲佳佴併',
    'Y丹佶佷佸佹佺佻佼佽',
    '井k佾使侀侁侂侃侄侅',
    '乴來侇侈侉侊例侌侍侎',
    'Fx侏侐侑侒侓侔侕侖侗',
    '乓亁侘侙侚供侜依侞侟侠',
    '乒亍価侢侣侤侥侦侧侨侩',
    'c侪侫侬侭侮侯侰侱侲侳',
    'C举乬侴侵侶侷侸侹侺侻',
    'p侼侽侾便俀俁係促俄俅',
    '之乹俆俇俈俉俊俋俌俍俎',
    'N乘俏俐俑俒俓俔俕俖俗',
    '了乗俘俙俚俛俜保俞俟俠',
    '也信俢俣俤俥俦俧俨俩俪',
    '乧亓俫俬俭修俯俰俱俲俳',
    '丶俴俵俶俷俸俹俺俻俼俽',
    '3h乃俾俿倀倁倂倃倄倅',
    '乱倆倇倈倉倊個倌倍倎倏',
    '乂乐倐們倒倓倔倕倖倗倘候',
    '乾倚倛倜倝倞借倠倡倢倣値',
    '乏乜倥倦倧倨倩倪倫倬倭倮',
    '乩倯倰倱倲倳倴倵倶倷倸倹',
    '2α债倻值倽倾倿偀偁偂偃',
    '为乶偄偅偆假偈偉偊偋偌偍',
    'ξ乇偎偏偐偑偒偓偔偕偖偗',
    '亃乤偘偙做偛停偝偞偟偠偡',
    '丳偢偣偤健偦偧偨偩偪偫偬',
    'e偭偮偯偰偱偲偳側偵偶偷',
    'B串乮偸偹偺偻偼偽偾偿傀',
    'r傁傂傃傄傅傆傇傈傉傊傋',
    'ζ乻傌傍傎傏傐傑傒傓傔傕',
    'ε傖傗傘備傚傛傜傝傞傟傠',
    'τ予傡傢傣傤傥傦傧储傩傪傫',
    '乡催傭傮傯傰傱傲傳傴債傶傷',
    '1丸j傸傹傺傻傼傽傾傿僀僁',
    '久僂僃僄僅僆僇僈僉僊僋僌働',
    '乳λ僎像僐僑僒僓僔僕僖僗僘',
    '亀僙僚僛僜僝僞僟僠僡僢僣僤',
    '乑b僥僦僧僨僩僪僫僬僭僮僯',
    '丽僰僱僲僳僴僵僶僷僸價僺僻',
    '乫γ僼僽僾僿儀儁儂儃億儅儆',
    '乊儇儈儉儊儋儌儍儎儏儐儑儒',
    'π乞儓儔儕儖儗儘儙儚儛儜儝',
    'I书儞償儠儡儢儣儤儥儦儧儨',
    'gu儩優儫儬儭儮儯儰儱儲儳',
    't儴儵儶儷儸儹儺儻儼儽儾儿',
    'θφ兀允兂元兄充兆兇先光兊克',
    'm兌免兎兏児兑兒兓兔兕兖兗兘',
    'zν兙党兛兜兝兞兟兠兡兢兣兤',
    '乔入兦內全兩兪八公六兮兯兰共',
    'd兲关兴兵其具典兹兺养兼兽兾',
    '丿兿冀冁冂冃冄内円冇冈冉冊冋',
    '乌σ册再冎冏冐冑冒冓冔冕冖冗',
    '乙丷冘写冚军农冝冞冟冠冡冢冣',
    'iw冤冥冦冧冨冩冪冫冬冭冮冯',
    '乄冰冱冲决冴况冶冷冸冹冺冻冼',
    'κω冽冾冿净凁凂凃凄凅准凇凈',
    'o凉凊凋凌凍凎减凐凑凒凓凔凕',
    'β丵凖凗凘凙凚凛凜凝凞凟几凡',
    'η凢凣凤凥処凧凨凩凪凫凬凭凮',
    'ly凯凰凱凲凳凴凵凶凷凸凹出击',
    'μ凼函凾凿刀刁刂刃刄刅分切刈刉',
    'q刊刋刌刍刎刏刐刑划刓刔刕刖列',
    'δv刘则刚创刜初刞刟删刡刢刣判',
    'ι別刦刧刨利刪别刬刭刮刯到刱刲',
    'ψχ刳刴刵制刷券刹刺刻刼刽刾刿',
    'ο剀剁剂剃剄剅剆則剈剉削剋剌前',
    'υ剎剏剐剑剒剓剔剕剖剗剘剙剚剛',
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
