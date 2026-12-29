// Level als Folge von Bausteinen. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  L Looping  P Bruchplatten (nur mit Vollgas)  K Klappstraße
// R Klapprampe  A Aufzug  S Gleiter  D Wender  W Wippe  T Turbosprung
// C Katapult (Salto nötig)  I Insel (vorher bremsen)  | Kontrollpunkt
// d = Schwierigkeit zu Beginn (0 bis 1), sie steigt im Lauf des Levels leicht an.
{
  const LEVELS = [
    { name: 'Erste Fahrt', world: 0, seed: 11, d: 0.05, track: 'HGHLG|HKGHL|HPGHLH' },
    { name: 'Über den Dächern', world: 0, seed: 23, d: 0.1, track: 'GHPGL|HKGPH|RGHPKG|LGH' },
    { name: 'Kopfüber', world: 0, seed: 37, d: 0.2, track: 'LGCLH|CGLHC|LPCGL|CHLCG' },
    { name: 'Straße aus dem Nichts', world: 0, seed: 41, d: 0.25, track: 'KHGKI|LKCGK|RKHIK|GKLCK' },
    { name: 'Zugbrücke', world: 1, seed: 53, d: 0.3, track: 'RIHRC|LRPGR|KRIHR|CRLPR|GRIR' },
    { name: 'Bruchland', world: 1, seed: 67, d: 0.35, track: 'PHPGI|PLPCP|GPHPI|PKPCP|LPGP' },
    { name: 'Hebewerk', world: 1, seed: 71, d: 0.4, track: 'AIHAC|KAPRA|GALAI|CAHPA|KARAI' },
    { name: 'Vollgas', world: 1, seed: 83, d: 0.45, track: 'TCPGT|IPHTL|CTPIT|GTCPT|HTIPT' },
    { name: 'Balanceakt', world: 2, seed: 97, d: 0.5, track: 'WCWIG|PWLWI|KWCWA|RWPWI|LWCWG|WIW' },
    { name: 'Treibeis', world: 2, seed: 101, d: 0.55, track: 'SISCP|GSIRS|ASLSC|PSKSI|TSCSG|SIS' },
    { name: 'Kehrtwende', world: 2, seed: 113, d: 0.6, track: 'DCKDI|LDPRD|CDSDI|KDADC|PDLDI|TDCD' },
    { name: 'Lawine', world: 2, seed: 127, d: 0.65, track: 'PWIPC|APWTP|IPSPK|CPRPI|DPLPC|PTPI|PWP' },
    { name: 'Schwerelos', world: 3, seed: 131, d: 0.7, track: 'TCITD|PTCGI|TSTAT|ICTPT|RTDTI|CTLTP|TCIT' },
    { name: 'Andockmanöver', world: 3, seed: 149, d: 0.75, track: 'SACDI|PSKAD|CSIAS|DPACD|ISTAD|CWSDI|ASDC' },
    { name: 'Sternentor', world: 3, seed: 151, d: 0.8, track: 'LTCLI|RPLTW|CLGIL|PLDCL|TLISL|ALCLP|WLIL' },
    { name: 'Ereignishorizont', world: 3, seed: 167, d: 0.85, track: 'KRDPC|ASILW|TPGIC|DTSAP|LCIWR|KPDSI|TACPL|IDCT' },
  ];
  globalThis.RiderLevels = LEVELS;
}
