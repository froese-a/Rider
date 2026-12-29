// Level als Folge von Bausteinen. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  L Looping  P Bruchplatten  K Klappstraße  R Klapprampe
// A Aufzug  S Gleiter  D Wender  W Wippe  T Turbosprung
// d = Schwierigkeit (0 bis 1), flips und perfect = Ziele für Stern 2 und 3.
{
  const LEVELS = [
    { name: 'Erste Fahrt', world: 0, seed: 11, d: 0, track: 'HGHH', flips: 2, perfect: 1 },
    { name: 'Über den Dächern', world: 0, seed: 23, d: 0.1, track: 'HGHGLH', flips: 3, perfect: 2 },
    { name: 'Kopfüber', world: 0, seed: 37, d: 0.2, track: 'GLHLGLH', flips: 4, perfect: 2 },
    { name: 'Straße aus dem Nichts', world: 0, seed: 41, d: 0.2, track: 'KHGKLHKG', flips: 4, perfect: 2 },
    { name: 'Zugbrücke', world: 1, seed: 53, d: 0.3, track: 'RHKRLHRG', flips: 5, perfect: 3 },
    { name: 'Bruchland', world: 1, seed: 67, d: 0.3, track: 'PHPGHPLP', flips: 4, perfect: 3 },
    { name: 'Hebewerk', world: 1, seed: 71, d: 0.4, track: 'AHGAKHAR', flips: 6, perfect: 3 },
    { name: 'Vollgas', world: 1, seed: 83, d: 0.4, track: 'THGTLHT', flips: 7, perfect: 3 },
    { name: 'Balanceakt', world: 2, seed: 97, d: 0.5, track: 'WHWGKWHLW', flips: 5, perfect: 3 },
    { name: 'Treibeis', world: 2, seed: 101, d: 0.5, track: 'SHSGPSHRS', flips: 7, perfect: 4 },
    { name: 'Kehrtwende', world: 2, seed: 113, d: 0.6, track: 'DHKDGLDRHD', flips: 8, perfect: 4 },
    { name: 'Lawine', world: 2, seed: 127, d: 0.6, track: 'PWKPHAPWTP', flips: 7, perfect: 4 },
    { name: 'Schwerelos', world: 3, seed: 131, d: 0.7, track: 'THTDHTGT', flips: 10, perfect: 4 },
    { name: 'Andockmanöver', world: 3, seed: 149, d: 0.8, track: 'SAHDSKADHSA', flips: 9, perfect: 4 },
    { name: 'Sternentor', world: 3, seed: 151, d: 0.9, track: 'LTLRHLTWLG', flips: 8, perfect: 4 },
    { name: 'Ereignishorizont', world: 3, seed: 167, d: 1, track: 'KRDPASLWTGHDT', flips: 12, perfect: 5 },
  ];
  globalThis.RiderLevels = LEVELS;
}
