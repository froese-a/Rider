// Level als Folge von Bausteinen. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  L Looping  P Bruchplatten (nur mit Vollgas)  K Klappstraße
// R Klapprampe  A Aufzug  S Gleiter  D Wender  W Wippe  T Turbosprung
// C Katapult (Salto nötig)  I Insel (vorher bremsen)
// d = Schwierigkeit (0 bis 1), flips und perfect = Ziele für Stern 2 und 3.
{
  const LEVELS = [
    { name: 'Erste Fahrt', world: 0, seed: 11, d: 0.1, track: 'HGHLH', flips: 5, perfect: 2 },
    { name: 'Über den Dächern', world: 0, seed: 23, d: 0.2, track: 'GHPGLHG', flips: 6, perfect: 3 },
    { name: 'Kopfüber', world: 0, seed: 37, d: 0.3, track: 'LGCLHCG', flips: 7, perfect: 3 },
    { name: 'Straße aus dem Nichts', world: 0, seed: 41, d: 0.35, track: 'KHGKILKCG', flips: 7, perfect: 3 },
    { name: 'Zugbrücke', world: 1, seed: 53, d: 0.4, track: 'RIHRCLRPG', flips: 8, perfect: 4 },
    { name: 'Bruchland', world: 1, seed: 67, d: 0.45, track: 'PHPGIPLPC', flips: 6, perfect: 3 },
    { name: 'Hebewerk', world: 1, seed: 71, d: 0.5, track: 'AIHACKAPR', flips: 9, perfect: 4 },
    { name: 'Vollgas', world: 1, seed: 83, d: 0.55, track: 'TCPGTIPHT', flips: 9, perfect: 4 },
    { name: 'Balanceakt', world: 2, seed: 97, d: 0.6, track: 'WCWIGPWLWI', flips: 8, perfect: 4 },
    { name: 'Treibeis', world: 2, seed: 101, d: 0.65, track: 'SISCPGSIRS', flips: 10, perfect: 5 },
    { name: 'Kehrtwende', world: 2, seed: 113, d: 0.7, track: 'DCKDILDPRDC', flips: 10, perfect: 5 },
    { name: 'Lawine', world: 2, seed: 127, d: 0.75, track: 'PWIPCAPWTPI', flips: 9, perfect: 5 },
    { name: 'Schwerelos', world: 3, seed: 131, d: 0.8, track: 'TCITDPTCGIT', flips: 13, perfect: 5 },
    { name: 'Andockmanöver', world: 3, seed: 149, d: 0.85, track: 'SACDIPSKADCSI', flips: 13, perfect: 6 },
    { name: 'Sternentor', world: 3, seed: 151, d: 0.9, track: 'LTCLIRPLTWCLG', flips: 12, perfect: 6 },
    { name: 'Ereignishorizont', world: 3, seed: 167, d: 1, track: 'KRDPCASILWTPGICDT', flips: 16, perfect: 7 },
  ];
  globalThis.RiderLevels = LEVELS;
}
