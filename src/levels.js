// Level als Folge von Bausteinen. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  L Looping  P Bruchplatten (nur mit Vollgas)  K Klappstraße
// R Klapprampe  A Aufzug  S Gleiter  D Wender  W Wippe  T Turbosprung
// C Katapult (Salto nötig)  I Insel (vorher bremsen)  | Kontrollpunkt
// Z Stufen  O Bögen in der Luft  Q Sägen  V steile Röhre mit Drehbalken  X Drehring  N Stachelschacht
// d = Schwierigkeit zu Beginn (0 bis 1), sie steigt im Lauf des Levels leicht an.
{
  const LEVELS = [
    { name: 'Erste Fahrt', world: 0, seed: 11, d: 0.05, track: 'ZHOG|XHZO|HQOZ' },
    { name: 'Über den Dächern', world: 0, seed: 23, d: 0.1, track: 'OGZX|HNOKZ|QOHX|ZO' },
    { name: 'Kopfüber', world: 0, seed: 37, d: 0.2, track: 'ZOCX|ONQZI|XZCO|QOZC' },
    { name: 'Straße aus dem Nichts', world: 0, seed: 41, d: 0.25, track: 'OKZI|XNOKQ|ZCOK|XKZO' },
    { name: 'Zugbrücke', world: 1, seed: 53, d: 0.3, track: 'VOZI|RNXOC|ZVQR|ONIXV|ZO' },
    { name: 'Bruchland', world: 1, seed: 67, d: 0.35, track: 'PZOI|XNPOC|QZVP|ONPXI|ZVO' },
    { name: 'Hebewerk', world: 1, seed: 71, d: 0.4, track: 'AOZI|VNXAC|OQAZ|INOXV|ZAO' },
    { name: 'Vollgas', world: 1, seed: 83, d: 0.45, track: 'TOCX|QNZTI|OVXP|TNOQC|ZXT' },
    { name: 'Balanceakt', world: 2, seed: 97, d: 0.5, track: 'WOZC|XNWOI|QVZW|ONXCW|ZOVI' },
    { name: 'Treibeis', world: 2, seed: 101, d: 0.55, track: 'SOXI|ZNVSC|QOZX|SNIOV|XZSO|QNC' },
    { name: 'Kehrtwende', world: 2, seed: 113, d: 0.6, track: 'DOZC|XNVDI|OQZD|CNOXV|DZOI|QNX' },
    { name: 'Lawine', world: 2, seed: 127, d: 0.65, track: 'QOZI|XNPVC|OZQX|INVOP|ZXQC|ONZV' },
    { name: 'Schwerelos', world: 3, seed: 131, d: 0.7, track: 'OTXC|VNZOI|QXTO|ZNDVC|OXZQ|TNOI' },
    { name: 'Andockmanöver', world: 3, seed: 149, d: 0.75, track: 'ASOC|XNZDI|VOQA|SNXZC|ODVI|ZNQXO' },
    { name: 'Sternentor', world: 3, seed: 151, d: 0.8, track: 'XOLC|ONZVX|IQOX|LNOZC|XVOI|ZNOXQ|OX' },
    { name: 'Ereignishorizont', world: 3, seed: 167, d: 0.85, track: 'OXVC|ZNQOI|DXZT|VNOSC|QXOZ|WNIVO|XZQO' },
  ];
  globalThis.RiderLevels = LEVELS;
}
