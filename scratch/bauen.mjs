// Baut neon-stunt.sb3. Aufruf: node bauen.mjs [Ziel]
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import JSZip from 'jszip';
import { parse, toBlocks, varId, listId, msgId } from './uebersetzer.mjs';
import { bake } from './strecke.mjs';
import * as M from './medien.mjs';
import { FIGUREN } from './quelle/figuren.mjs';
import { englisch, name as en } from './englisch.mjs';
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
const game = parse(englisch(read('./quelle/spiel.js') + read('./quelle/zeichnen.js')));
const data = bake();
data.Liedlaenge = m.music.map((s) => Math.round(s.secs * 1000) / 1000);
for (const [k, v] of Object.entries(data)) game.lists.set(en(k), v);

const BIKE = ['Arrow', 'Hornet', 'Blade', 'Stingray', 'Tank', 'Scarab', 'Comet', 'Phantom'];
const TRAIL = ['Light band', 'Double beam', 'Pearls', 'Rainbow', 'Lightning', 'Aurora'];
const WORLD = ['Neon City', 'Ember Canyon', 'Crystal Cave', 'Orbit'];
const pic = (n, k = n) => png(n, T[k]);
const costumes = {
  Spiel: [...m.near.map((p, i) => png('Skyline ' + (i + 1), p)), vec('wide', M.wideSvg()), vec('saw', M.sawSvg()), vec('diamond', M.gemSvg())],
  Bike: globalThis.RiderBikes.BIKES.map((b, i) => vec(BIKE[i], M.bikeSvg(b))),
  Funken: ['#ff2f92', '#1fe5ff', '#ffc21f', '#ffe9a3'].map((c, i) => vec('Spark ' + (i + 1), M.sparkSvg(c))),
  Titel: [pic('Title', 'title')],
  Hilfe: [pic('Help', 'help')],
  Tafeln: [pic('Panels', 'panels')],
  Kacheln: [...Array.from({ length: 100 }, (_, i) => pic(String(i + 1), 't' + (i + 1))), pic('locked', 't0')],
  Namen: [...BIKE, ...TRAIL, ...WORLD].map((n) => pic(n, n.toUpperCase())),
  Ziffern: [pic('LEVEL'), ...Array.from({ length: 10 }, (_, i) => pic('z' + i)), vec('diamond', M.gemSvg())],
  Meldung: ['roof', 'saw', 'spikes', 'fell', 'slow', 'fast', 'early', 'unlocked', 'done', 'all done', 'popup1', 'popup2', 'popup3', 'popup4'].map((n) => pic(n)),
  Knoepfe: [pic('play', 'PLAY'), pic('levels', 'LEVELS'), pic('shop', 'SHOP'), pic('code', 'CODE'), vec('back', M.backSvg()), vec('left', M.arrowSvg(-1)), vec('right', M.arrowSvg(1)),
    pic('buy', 'BUY'), pic('use', 'USE'), pic('in use', 'IN USE'), pic('too expensive', 'NO')],
  Code: [vec('empty', M.sparkSvg('#ffffff'))],
  Ton: [vec('on', M.soundSvg(true)), vec('off', M.soundSvg(false))],
  Musik: [vec('empty', M.sparkSvg('#ffffff'))],
};
const locked = snd('Locked', m.fx[9]);
const sounds = {
  Musik: m.music.map((s, i) => snd('Song ' + (i + 1), s)),
  Ton: ['Landing', 'Perfect', 'Boost', 'Clack', 'Bell', 'Crash', 'Finish', 'Diamond'].map((n, i) => snd(n, m.fx[i])),
  Knoepfe: [snd('Buy', m.fx[8]), locked],
  Kacheln: [locked],
};
// Namen der Figuren, wie man sie in Scratch sieht
const SPRITE = { Spiel: 'Game', Bike: 'Bike', Funken: 'Sparks', Titel: 'Title', Hilfe: 'Help', Tafeln: 'Shop panels', Kacheln: 'Level tiles', Namen: 'Names', Ziffern: 'Numbers', Knoepfe: 'Buttons', Code: 'Save code', Ton: 'Sound', Musik: 'Music', Meldung: 'Messages' };

const shared = { vars: new Set(game.vars.keys()), lists: new Set(game.lists.keys()), msgs: new Set() };
const vars = (map) => Object.fromEntries([...map].map(([k, v]) => [varId(k), [k, v]]));
const targets = [];
const order = ['Spiel', 'Tafeln', 'Bike', 'Funken', 'Titel', 'Hilfe', 'Kacheln', 'Namen', 'Ziffern', 'Knoepfe', 'Ton', 'Musik', 'Code', 'Meldung'];
order.forEach((name, i) => {
  const prog = name === 'Spiel' ? game : parse(englisch(FIGUREN[name]));
  const { blocks, comments, locals } = toBlocks(prog, shared);
  targets.push({
    isStage: false, name: SPRITE[name], variables: vars(name === 'Spiel' ? locals : [...prog.vars, ...locals]), lists: {}, broadcasts: {},
    blocks, comments, currentCostume: name === 'Spiel' ? 4 : 0, costumes: costumes[name], sounds: sounds[name] || [],
    volume: 100, layerOrder: i + 1, visible: name === 'Titel' || name === 'Hilfe', x: 0, y: name === 'Titel' ? 112 : name === 'Hilfe' ? -165 : 0,
    size: 100, direction: 90, draggable: false, rotationStyle: 'all around',
  });
});
targets.unshift({
  isStage: true, name: 'Stage', variables: vars(game.vars),
  lists: Object.fromEntries([...game.lists].map(([k, v]) => [listId(k), [k, v]])),
  broadcasts: Object.fromEntries([...shared.msgs].map((n) => [msgId(n), n])),
  blocks: {}, comments: {
    info: { blockId: null, x: 0, y: 0, width: 420, height: 260, minimized: false,
      text: 'NEON STUNT\n\nHold = gas. Hold in the air = flip. Let go = land.\nFinish a level to unlock the next one. Collect diamonds and buy bikes and trails in the shop.\n\nScratch forgets everything when the page is reloaded. Click CODE on the home screen to save your progress.\n\nTry it yourself: tick the variables Motor, Top_speed, Gravity, Flip_speed and Flip_delay, then right-click them on the stage to turn them into sliders.' } },
  currentCostume: 0, costumes: m.stage.map((p, i) => png(WORLD[i], p)),
  sounds: [], volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null,
});
const project = { targets, monitors: [], extensions: ['pen'], meta: { semver: '3.0.0', vm: '16.1.0', agent: '' } };
const json = JSON.stringify(project);
zip.file('project.json', json);
const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(out, buf);
console.log(out, (buf.length / 1e6).toFixed(2), 'MB, project.json', (json.length / 1e6).toFixed(2), 'MB, Blöcke',
  targets.reduce((s, t) => s + Object.keys(t.blocks).length, 0), ', Punkte', data.Pkt_x.length);
