// Level als Folge von Bausteinen. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  L Looping  P Bruchplatten (nur mit Vollgas)  K Klappstraße
// R Klapprampe  A Aufzug  S Gleiter  D Wender  W Wippe  T Turbosprung
// C Katapult (Salto nötig)  I Insel (vorher bremsen)  | Kontrollpunkt
// Z Stufen  O Bögen in der Luft  Q Sägen  V steile Röhre mit Drehbalken  X Drehring
// d = Schwierigkeit zu Beginn (0 bis 1), sie steigt im Lauf des Levels leicht an.
{
  const LEVELS = [
    { name: 'Erste Fahrt', world: 0, seed: 11, d: 0.05, track: 'ZHOG|XHZO|HQOZ' },
    { name: 'Über den Dächern', world: 0, seed: 23, d: 0.1, track: 'OGZX|HOKZ|QOHX|ZO' },
    { name: 'Kopfüber', world: 0, seed: 37, d: 0.2, track: 'ZOCX|OQZI|XZCO|QOZC' },
    { name: 'Straße aus dem Nichts', world: 0, seed: 41, d: 0.25, track: 'OKZI|XOKQ|ZCOK|XKZO' },
    { name: 'Zugbrücke', world: 1, seed: 53, d: 0.3, track: 'VOZI|RXOC|ZVQR|OIXV|ZO' },
    { name: 'Bruchland', world: 1, seed: 67, d: 0.35, track: 'PZOI|XPOC|QZVP|OPXI|ZVO' },
    { name: 'Hebewerk', world: 1, seed: 71, d: 0.4, track: 'AOZI|VXAC|OQAZ|IOXV|ZAO' },
    { name: 'Vollgas', world: 1, seed: 83, d: 0.45, track: 'TOCX|QZTI|OVXP|TOQC|ZXT' },
    { name: 'Balanceakt', world: 2, seed: 97, d: 0.5, track: 'WOZC|XWOI|QVZW|OXCW|ZOVI' },
    { name: 'Treibeis', world: 2, seed: 101, d: 0.55, track: 'SOXI|ZVSC|QOZX|SIOV|XZSO|QC' },
    { name: 'Kehrtwende', world: 2, seed: 113, d: 0.6, track: 'DOZC|XVDI|OQZD|COXV|DZOI|QX' },
    { name: 'Lawine', world: 2, seed: 127, d: 0.65, track: 'QOZI|XPVC|OZQX|IVOP|ZXQC|OZV' },
    { name: 'Schwerelos', world: 3, seed: 131, d: 0.7, track: 'OTXC|VZOI|QXTO|ZDVC|OXZQ|TOI' },
    { name: 'Andockmanöver', world: 3, seed: 149, d: 0.75, track: 'ASOC|XZDI|VOQA|SXZC|ODVI|ZQXO' },
    { name: 'Sternentor', world: 3, seed: 151, d: 0.8, track: 'XOLC|OZVX|IQOX|LOZC|XVOI|ZOXQ|OX' },
    { name: 'Ereignishorizont', world: 3, seed: 167, d: 0.85, track: 'OXVC|ZQOI|DXZT|VOSC|QXOZ|WIVO|XZQO' },
  ];
  globalThis.RiderLevels = LEVELS;
}
