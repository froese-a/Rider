// Baut neon-stunt.sb3. Aufruf: node bauen.mjs [Ziel]
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import JSZip from 'jszip';
import { parse, toBlocks, varId, listId, msgId } from './uebersetzer.mjs';
import { bake } from './strecke.mjs';
import * as M from './medien.mjs';
import { FIGUREN } from './quelle/figuren.mjs';
import '../src/bikes.js';

const out = process.argv[2] || 'neon-stunt.sb3';
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const zip = new JSZip();
const asset = (data, ext) => {
  const id = createHash('md5').update(data).digest('hex');
  zip.file(`${id}.${ext}`, data);
  return { assetId: id, md5ext: `${id}.${ext}`, dataFormat: ext };
};
const png = (name, p) => ({ name, bitmapResolution: 2, ...asset(Buffer.from(p.png, 'base64'), 'png'), rotationCenterX: p.w, rotationCenterY: p.h });
const vec = (name, s) => ({ name, bitmapResolution: 1, ...asset(Buffer.from(s.svg), 'svg'), rotationCenterX: s.w / 2, rotationCenterY: s.h / 2 });
const snd = (name, s) => ({ name, ...asset(Buffer.from(s.wav, 'base64'), 'wav'), format: '', rate: s.rate, sampleCount: s.count });

const m = await M.media();
const T = m.text;
const game = parse(read('./quelle/spiel.js') + read('./quelle/zeichnen.js'));
const data = bake();
data.Liedlaenge = m.music.map((s) => Math.round(s.secs * 1000) / 1000);
for (const [k, v] of Object.entries(data)) game.lists.set(k, v);

const costumes = {
  Spiel: [...m.near.map((p, i) => png('Kulisse ' + (i + 1), p)), vec('weit', M.wideSvg()), vec('saege', M.sawSvg())],
  Bike: globalThis.RiderBikes.BIKES.map((b) => vec(b.name, M.bikeSvg(b))),
  Funken: ['#ff2f92', '#1fe5ff', '#ffc21f'].map((c, i) => vec('Funke ' + (i + 1), M.sparkSvg(c))),
  Titel: [png('Titel', T.titel)],
  Hilfe: [png('Hilfe', T.hilfe)],
  Ziffern: [png('LEVEL', T.LEVEL), ...Array.from({ length: 10 }, (_, i) => png('z' + i, T['z' + i]))],
  Meldung: [['Dach', '1'], ['Saege', '2'], ['Stacheln', '3'], ['Tiefe', '4'], ...['langsam', 'schnell', 'geschafft', 'alle', 'perfekt'].map((k) => [k, k])].map(([n, k]) => png(n, T[k])),
  Start: [vec('Start', M.startSvg())],
  Pfeile: [vec('Bike zurück', M.arrowSvg(-1)), vec('Bike vor', M.arrowSvg(1)), vec('Level -10', M.arrowSvg(-1, true)), vec('Level -1', M.arrowSvg(-1)), vec('Level +1', M.arrowSvg(1)), vec('Level +10', M.arrowSvg(1, true))],
  Menue: [vec('Menü', M.menuSvg())],
  Ton: [vec('an', M.soundSvg(true)), vec('aus', M.soundSvg(false))],
  Musik: [vec('leer', M.sparkSvg('#ffffff'))],
};
const sounds = {
  Musik: m.music.map((s, i) => snd('Lied ' + (i + 1), s)),
  Ton: ['Landung', 'Perfekt', 'Schub', 'Klappe', 'Kontrollpunkt', 'Sturz', 'Ziel'].map((n, i) => snd(n, m.fx[i])),
};

const shared = { vars: new Set(game.vars.keys()), lists: new Set(game.lists.keys()), msgs: new Set() };
const vars = (map) => Object.fromEntries([...map].map(([k, v]) => [varId(k), [k, v]]));
const targets = [];
const order = ['Spiel', 'Bike', 'Funken', 'Titel', 'Hilfe', 'Ziffern', 'Pfeile', 'Start', 'Menue', 'Ton', 'Musik', 'Meldung'];
order.forEach((name, i) => {
  const prog = name === 'Spiel' ? game : parse(FIGUREN[name]);
  const { blocks, comments, locals } = toBlocks(prog, shared);
  targets.push({
    isStage: false, name, variables: vars(name === 'Spiel' ? locals : [...prog.vars, ...locals]), lists: {}, broadcasts: {},
    blocks, comments, currentCostume: name === 'Spiel' ? 4 : 0, costumes: costumes[name], sounds: sounds[name] || [],
    volume: 100, layerOrder: i + 1, visible: name === 'Titel' || name === 'Hilfe', x: 0, y: name === 'Titel' ? 118 : name === 'Hilfe' ? -163 : 0,
    size: 100, direction: 90, draggable: false, rotationStyle: 'all around',
  });
});
targets.unshift({
  isStage: true, name: 'Stage', variables: vars(game.vars),
  lists: Object.fromEntries([...game.lists].map(([k, v]) => [listId(k), [k, v]])),
  broadcasts: Object.fromEntries([...shared.msgs].map((n) => [msgId(n), n])),
  blocks: {}, comments: {
    info: { blockId: null, x: 0, y: 0, width: 420, height: 260, minimized: false,
      text: 'NEON STUNT\n\nHalten = Gas. In der Luft halten = Salto. Loslassen = landen.\n\nEigene Level: Liste "Level_Strecke" öffnen (Variablen, Haken setzen) und Buchstaben eintragen, z. B. HGZ|LUH. | ist ein Kontrollpunkt. "Level_Schwere" geht von 0 bis 1.\n\nFahrgefühl: Bei den Variablen Motor, Tempo_max, Schwerkraft, Drehtempo und Drehpause den Haken setzen und auf der Bühne per Rechtsklick einen Regler daraus machen.' } },
  currentCostume: 0, costumes: m.stage.map((p, i) => png(['Neonstadt', 'Glutschlucht', 'Kristallhöhle', 'Orbit'][i], p)),
  sounds: [], volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null,
});
const project = { targets, monitors: [], extensions: ['pen'], meta: { semver: '3.0.0', vm: '16.1.0', agent: '' } };
const json = JSON.stringify(project);
zip.file('project.json', json);
const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(out, buf);
console.log(out, (buf.length / 1e6).toFixed(2), 'MB, project.json', (json.length / 1e6).toFixed(2), 'MB, Blöcke',
  targets.reduce((s, t) => s + Object.keys(t.blocks).length, 0), ', Punkte', data.Pkt_x.length);
