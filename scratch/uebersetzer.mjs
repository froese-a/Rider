// Übersetzt eine kleine Teilmenge von JavaScript in Scratch-3-Blöcke und,
// zum Prüfen, in gleichbedeutendes JavaScript (gleiche Rundung, Listen ab 1).
// let = Variable, const X = [] = Liste, function = eigener Block ohne Bildschirmaktualisierung.
import * as acorn from 'acorn';

const VALUE = {
  mouseDown: ['sensing_mousedown'],
  random: ['operator_random', { FROM: 4, TO: 4 }],
  letter: ['operator_letter_of', { STRING: 10, LETTER: 6 }],
  size: ['operator_length', { STRING: 10 }],
  join: ['operator_join', { STRING1: 10, STRING2: 10 }],
  timer: ['sensing_timer'],
  answer: ['sensing_answer'],
  round: ['operator_round', { NUM: 4 }],
};
const MATH = { sin: 'sin', cos: 'cos', atan: 'atan', asin: 'asin', sqrt: 'sqrt', abs: 'abs', floor: 'floor' };
const STMT = {
  goTo: ['motion_gotoxy', { X: 4, Y: 4 }],
  point: ['motion_pointindirection', { DIRECTION: 8 }],
  setSize: ['looks_setsizeto', { SIZE: 4 }],
  show: ['looks_show'],
  hide: ['looks_hide'],
  erase: ['pen_clear'],
  penDown: ['pen_penDown'],
  penUp: ['pen_penUp'],
  stamp: ['pen_stamp'],
  penSize: ['pen_setPenSizeTo', { SIZE: 4 }],
  penColor: ['pen_setPenColorToColor', { COLOR: 9 }],
  wait: ['control_wait', { DURATION: 5 }],
  ask: ['sensing_askandwait', { QUESTION: 10 }],
  stopSounds: ['sound_stopallsounds'],
  volume: ['sound_setvolumeto', { VOLUME: 4 }],
  deleteClone: ['control_delete_this_clone'],
  clearEffects: ['looks_cleargraphiceffects'],
};

export function parse(code) {
  const comments = [];
  const ast = acorn.parse(code, { ecmaVersion: 2022, onComment: comments, locations: true });
  const vars = new Map();
  const lists = new Map();
  const funcs = new Map();
  const heads = [];
  for (const n of ast.body) {
    if (n.type === 'VariableDeclaration') {
      for (const d of n.declarations) {
        if (d.init.type === 'ArrayExpression') lists.set(d.id.name, d.init.elements.map((e) => e.value));
        else vars.set(d.id.name, d.init.type === 'UnaryExpression' ? -d.init.argument.value : d.init.value);
      }
    } else if (n.type === 'FunctionDeclaration') {
      // Kommentar direkt über der Funktion wandert mit nach Scratch
      const own = [];
      let line = n.loc.start.line - 1;
      for (;;) {
        const c = comments.find((q) => q.loc.end.line === line);
        if (!c) break;
        own.unshift(c.value.trim());
        line--;
      }
      funcs.set(n.id.name, { params: n.params.map((p) => p.name), body: n.body, note: own.join(' ') });
    } else if (n.type === 'ExpressionStatement') heads.push(n.expression);
    else throw new Error('Unbekannt: ' + n.type);
  }
  return { vars, lists, funcs, heads };
}

// ---- nach Scratch ----
let uid = 0;
const id = () => 'b' + (uid++).toString(36);
export const varId = (n) => 'v_' + n;
export const listId = (n) => 'l_' + n;
export const msgId = (n) => 'm_' + n;

// scope: { vars: Set, lists: Set } aller Figuren gemeinsamen Namen; own: Programm dieser Figur
export function toBlocks(prog, shared) {
  const blocks = {};
  const comments = {};
  const locals = new Map(); // Hilfsvariablen dieser Figur
  let fn = null;

  const isList = (n) => prog.lists.has(n) || shared.lists.has(n);
  const isVar = (n) => prog.vars.has(n) || shared.vars.has(n);
  const add = (opcode, parent, extra = {}) => {
    const k = id();
    blocks[k] = { opcode, next: null, parent, inputs: {}, fields: {}, shadow: false, topLevel: false, ...extra };
    return k;
  };
  const varName = (n) => {
    if (fn && fn.locals.has(n)) return fn.name + '.' + n;
    if (isVar(n)) return n;
    throw new Error(`Variable ${n} fehlt (${fn && fn.name})`);
  };

  // setzt einen Wert-Eingang; type = Art des Schattens
  function put(k, name, e, type) {
    const v = expr(e, k);
    const empty = type === 10 ? '' : type === 9 ? '#ffffff' : type === 8 ? '90' : '0';
    if (v.lit !== undefined) blocks[k].inputs[name] = [1, [type, String(v.lit)]];
    else if (v.prim) blocks[k].inputs[name] = [3, v.prim, [type, empty]];
    else blocks[k].inputs[name] = [3, v.block, [type, empty]];
  }
  function bool(k, name, e) {
    blocks[k].inputs[name] = [2, cond(e, k)];
  }
  const op2 = (opcode, a, b, parent, names = ['NUM1', 'NUM2'], type = 4) => {
    const k = add(opcode, parent);
    put(k, names[0], a, type);
    put(k, names[1], b, type);
    return k;
  };
  function cond(e, parent) {
    if (e.type === 'LogicalExpression') {
      const k = add(e.operator === '&&' ? 'operator_and' : 'operator_or', parent);
      bool(k, 'OPERAND1', e.left);
      bool(k, 'OPERAND2', e.right);
      return k;
    }
    if (e.type === 'UnaryExpression' && e.operator === '!') {
      const k = add('operator_not', parent);
      bool(k, 'OPERAND', e.argument);
      return k;
    }
    if (e.type === 'BinaryExpression') {
      const O = ['OPERAND1', 'OPERAND2'];
      const plain = { '<': 'operator_lt', '>': 'operator_gt', '==': 'operator_equals' }[e.operator];
      if (plain) return op2(plain, e.left, e.right, parent, O, 10);
      const inv = { '<=': 'operator_gt', '>=': 'operator_lt', '!=': 'operator_equals' }[e.operator];
      if (inv) {
        const k = add('operator_not', parent);
        blocks[k].inputs.OPERAND = [2, op2(inv, e.left, e.right, k, O, 10)];
        return k;
      }
    }
    if (e.type === 'CallExpression') {
      const f = e.callee.name;
      if (f === 'mouseDown') return add('sensing_mousedown', parent);
      if (f === 'key') {
        const k = add('sensing_keypressed', parent);
        const m = add('sensing_keyoptions', k, { shadow: true, fields: { KEY_OPTION: [e.arguments[0].value, null] } });
        blocks[k].inputs.KEY_OPTION = [1, m];
        return k;
      }
    }
    throw new Error('Keine Bedingung: ' + e.type + ' ' + (e.operator || ''));
  }
  function expr(e, parent) {
    if (e.type === 'Literal') return { lit: e.value };
    if (e.type === 'UnaryExpression' && e.operator === '-') {
      if (e.argument.type === 'Literal') return { lit: -e.argument.value };
      return { block: op2('operator_subtract', { type: 'Literal', value: 0 }, e.argument, parent) };
    }
    if (e.type === 'Identifier') {
      if (fn && fn.params.includes(e.name)) {
        return { block: add('argument_reporter_string_number', parent, { fields: { VALUE: [e.name, null] } }) };
      }
      const n = varName(e.name);
      return { prim: [12, n, varId(n)] };
    }
    if (e.type === 'BinaryExpression') {
      const o = { '+': 'operator_add', '-': 'operator_subtract', '*': 'operator_multiply', '/': 'operator_divide', '%': 'operator_mod' }[e.operator];
      if (!o) throw new Error('Operator ' + e.operator);
      return { block: op2(o, e.left, e.right, parent) };
    }
    if (e.type === 'MemberExpression') {
      const l = e.object.name;
      if (!isList(l)) throw new Error('Liste fehlt: ' + l);
      if (!e.computed) return { block: add('data_lengthoflist', parent, { fields: { LIST: [l, listId(l)] } }) };
      const k = add('data_itemoflist', parent, { fields: { LIST: [l, listId(l)] } });
      put(k, 'INDEX', e.property, 7);
      return { block: k };
    }
    if (e.type === 'CallExpression') {
      const f = e.callee.name;
      if (MATH[f]) {
        const k = add('operator_mathop', parent, { fields: { OPERATOR: [MATH[f], null] } });
        put(k, 'NUM', e.arguments[0], 4);
        return { block: k };
      }
      if (f === 'find') {
        const l = e.arguments[0].name;
        const k = add('data_itemnumoflist', parent, { fields: { LIST: [l, listId(l)] } });
        put(k, 'ITEM', e.arguments[1], 10);
        return { block: k };
      }
      const d = VALUE[f];
      if (d) {
        const k = add(d[0], parent);
        Object.entries(d[1] || {}).forEach(([n, t], i) => put(k, n, e.arguments[i], t));
        return { block: k };
      }
    }
    throw new Error('Ausdruck: ' + e.type + ' ' + (e.callee ? e.callee.name : ''));
  }
  function menu(k, input, e, opcode, field) {
    const fixed = e.type === 'Literal';
    const m = add(opcode, k, { shadow: true, fields: { [field]: [fixed ? String(e.value) : 'x', null] } });
    if (fixed) blocks[k].inputs[input] = [1, m];
    else {
      const v = expr(e, k);
      blocks[k].inputs[input] = [3, v.prim || v.block, m];
    }
  }

  function chain(list, parent) {
    let first = null;
    let last = null;
    const link = (k) => {
      if (!first) first = k;
      if (last) {
        blocks[last].next = k;
        blocks[k].parent = last;
      } else blocks[k].parent = parent;
      last = k;
    };
    for (const s of list) for (const k of stmt(s)) link(k);
    return first;
  }
  const sub = (k, name, body) => {
    const b = chain(body.type === 'BlockStatement' ? body.body : [body], k);
    if (b) blocks[k].inputs[name] = [2, b];
  };
  function setVar(name, e) {
    const n = varName(name);
    const k = add('data_setvariableto', null, { fields: { VARIABLE: [n, varId(n)] } });
    put(k, 'VALUE', e, 10);
    return k;
  }
  function changeVar(name, e) {
    const n = varName(name);
    const k = add('data_changevariableby', null, { fields: { VARIABLE: [n, varId(n)] } });
    put(k, 'VALUE', e, 4);
    return k;
  }
  const neg = (e) => (e.type === 'Literal' ? { type: 'Literal', value: -e.value } : { type: 'UnaryExpression', operator: '-', argument: e });
  function assign(e) {
    const { left, right, operator } = e;
    if (left.type === 'MemberExpression') {
      const l = left.object.name;
      if (!isList(l)) throw new Error('Liste fehlt: ' + l);
      if (!left.computed) return add('data_deletealloflist', null, { fields: { LIST: [l, listId(l)] } });
      const k = add('data_replaceitemoflist', null, { fields: { LIST: [l, listId(l)] } });
      put(k, 'INDEX', left.property, 7);
      put(k, 'ITEM', operator === '=' ? right : { type: 'BinaryExpression', operator: operator[0], left, right }, 10);
      return k;
    }
    if (operator === '=') return setVar(left.name, right);
    if (operator === '+=') return changeVar(left.name, right);
    if (operator === '-=') return changeVar(left.name, neg(right));
    return setVar(left.name, { type: 'BinaryExpression', operator: operator[0], left, right });
  }
  function stmt(s) {
    switch (s.type) {
      case 'BlockStatement':
        return s.body.flatMap(stmt);
      case 'VariableDeclaration':
        return s.declarations.filter((d) => d.init).map((d) => setVar(d.id.name, d.init));
      case 'IfStatement': {
        const k = add(s.alternate ? 'control_if_else' : 'control_if', null);
        bool(k, 'CONDITION', s.test);
        sub(k, 'SUBSTACK', s.consequent);
        if (s.alternate) sub(k, 'SUBSTACK2', s.alternate);
        return [k];
      }
      case 'WhileStatement': {
        if (s.test.type === 'Literal') {
          const k = add('control_forever', null);
          sub(k, 'SUBSTACK', s.body);
          return [k];
        }
        const k = add('control_repeat_until', null);
        const flip = { '<=': '>', '>=': '<', '!=': '==' }[s.test.operator];
        bool(k, 'CONDITION', flip ? { ...s.test, operator: flip } : { type: 'UnaryExpression', operator: '!', argument: s.test });
        sub(k, 'SUBSTACK', s.body);
        return [k];
      }
      case 'ForStatement': {
        const init = stmt(s.init.type === 'VariableDeclaration' ? s.init : { type: 'ExpressionStatement', expression: s.init });
        const body = { type: 'BlockStatement', body: [s.body, { type: 'ExpressionStatement', expression: s.update }] };
        return [...init, ...stmt({ type: 'WhileStatement', test: s.test, body })];
      }
      case 'ReturnStatement':
        return [add('control_stop', null, { fields: { STOP_OPTION: ['this script', null] }, mutation: { tagName: 'mutation', children: [], hasnext: 'false' } })];
      case 'ExpressionStatement': {
        const e = s.expression;
        if (e.type === 'AssignmentExpression') return [assign(e)];
        if (e.type === 'UpdateExpression') return [changeVar(e.argument.name, { type: 'Literal', value: e.operator === '++' ? 1 : -1 })];
        return [call(e)];
      }
      default:
        throw new Error('Anweisung: ' + s.type);
    }
  }
  const mut = (name, f) => ({
    tagName: 'mutation', children: [],
    proccode: name + f.params.map((p) => ' %s').join(''),
    argumentids: JSON.stringify(f.params.map((p) => `a_${name}_${p}`)),
    warp: 'true',
  });
  function call(e) {
    if (e.callee.type === 'MemberExpression') {
      const l = e.callee.object.name;
      if (isList(l) && e.callee.property.name === 'shift') {
        const k = add('data_deleteoflist', null, { fields: { LIST: [l, listId(l)] } });
        put(k, 'INDEX', { type: 'Literal', value: 1 }, 7);
        return k;
      }
      if (!isList(l) || e.callee.property.name !== 'push') throw new Error('Aufruf ' + l);
      const k = add('data_addtolist', null, { fields: { LIST: [l, listId(l)] } });
      put(k, 'ITEM', e.arguments[0], 10);
      return k;
    }
    const f = e.callee.name;
    const a = e.arguments;
    if (prog.funcs.has(f)) {
      const d = prog.funcs.get(f);
      if (a.length !== d.params.length) throw new Error('Anzahl Eingaben: ' + f);
      const k = add('procedures_call', null, { mutation: mut(f, d) });
      d.params.forEach((p, i) => put(k, `a_${f}_${p}`, a[i], 10));
      return k;
    }
    if (STMT[f]) {
      const k = add(STMT[f][0], null);
      Object.entries(STMT[f][1] || {}).forEach(([n, t], i) => put(k, n, a[i], t));
      return k;
    }
    let k;
    switch (f) {
      case 'send':
        k = add('event_broadcast', null);
        blocks[k].inputs.BROADCAST_INPUT = [1, [11, a[0].value, msgId(a[0].value)]];
        shared.msgs.add(a[0].value);
        return k;
      case 'costume':
        k = add('looks_switchcostumeto', null);
        menu(k, 'COSTUME', a[0], 'looks_costume', 'COSTUME');
        return k;
      case 'backdrop':
        k = add('looks_switchbackdropto', null);
        menu(k, 'BACKDROP', a[0], 'looks_backdrops', 'BACKDROP');
        return k;
      case 'play':
      case 'playUntil':
        k = add(f === 'play' ? 'sound_play' : 'sound_playuntildone', null);
        menu(k, 'SOUND_MENU', a[0], 'sound_sounds_menu', 'SOUND_MENU');
        return k;
      case 'clone':
        k = add('control_create_clone_of', null);
        menu(k, 'CLONE_OPTION', { type: 'Literal', value: '_myself_' }, 'control_create_clone_of_menu', 'CLONE_OPTION');
        return k;
      case 'front':
        return add('looks_gotofrontback', null, { fields: { FRONT_BACK: ['front', null] } });
      case 'effect':
        k = add('looks_seteffectto', null, { fields: { EFFECT: [a[0].value, null] } });
        put(k, 'VALUE', a[1], 4);
        return k;
      case 'rotation':
        return add('motion_setrotationstyle', null, { fields: { STYLE: [a[0].value, null] } });
    }
    throw new Error('Unbekannter Block: ' + f);
  }

  const collect = (node, set) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) set.add(d.id.name);
    for (const v of Object.values(node)) if (v && typeof v === 'object') Array.isArray(v) ? v.forEach((q) => collect(q, set)) : collect(v, set);
  };
  const tops = [];
  const enter = (name, params, body) => {
    const set = new Set();
    collect(body, set);
    fn = { name, params, locals: set };
    for (const l of set) locals.set(name + '.' + l, 0);
  };
  let n = 0;
  for (const h of prog.heads) {
    const f = h.callee.name;
    const body = h.arguments[h.arguments.length - 1].body;
    enter('start' + ++n, [], body);
    let k;
    if (f === 'onFlag') k = add('event_whenflagclicked', null);
    else if (f === 'onClone') k = add('control_start_as_clone', null);
    else if (f === 'onClick') k = add('event_whenthisspriteclicked', null);
    else if (f === 'onKey') k = add('event_whenkeypressed', null, { fields: { KEY_OPTION: [h.arguments[0].value, null] } });
    else if (f === 'on') {
      const m = h.arguments[0].value;
      shared.msgs.add(m);
      k = add('event_whenbroadcastreceived', null, { fields: { BROADCAST_OPTION: [m, msgId(m)] } });
    } else throw new Error('Kopf ' + f);
    blocks[k].next = chain(body.body, k);
    tops.push(k);
  }
  for (const [name, f] of prog.funcs) {
    enter(name, f.params, f.body);
    const k = add('procedures_definition', null);
    const p = add('procedures_prototype', k, { shadow: true });
    blocks[p].mutation = { ...mut(name, f), argumentnames: JSON.stringify(f.params), argumentdefaults: JSON.stringify(f.params.map(() => '')) };
    for (const q of f.params) {
      blocks[p].inputs[`a_${name}_${q}`] = [1, add('argument_reporter_string_number', p, { shadow: true, fields: { VALUE: [q, null] } })];
    }
    blocks[k].inputs.custom_block = [1, p];
    blocks[k].next = chain(f.body.body, k);
    tops.push(k);
    if (f.note) {
      const c = 'c' + k;
      comments[c] = { blockId: k, x: 0, y: 0, width: 320, height: 110, minimized: false, text: f.note };
      blocks[k].comment = c;
    }
  }
  // Skripte in Spalten anordnen
  const size = (k) => {
    let h = 0;
    for (; k; k = blocks[k].next) {
      h += 60;
      for (const s of ['SUBSTACK', 'SUBSTACK2']) if (blocks[k].inputs[s]) h += 50 + size(blocks[k].inputs[s][1]);
    }
    return h;
  };
  const col = [0, 0, 0, 0];
  tops.forEach((k) => {
    const i = col.indexOf(Math.min(...col));
    Object.assign(blocks[k], { topLevel: true, x: i * 1500, y: col[i] });
    if (blocks[k].comment) Object.assign(comments[blocks[k].comment], { x: i * 1500 + 700, y: col[i] });
    col[i] += size(k) + 200;
  });
  return { blocks, comments, locals };
}

// ---- nach JavaScript, zum Prüfen ----
export function toJS(prog) {
  const names = [];
  let fn = null;
  const v = (n) => (fn.params.includes(n) ? n : fn.locals.has(n) ? `S.${fn.name}_${n}` : prog.vars.has(n) ? `S.${n}` : (() => { throw new Error('JS: ' + n); })());
  const ex = (e) => {
    switch (e.type) {
      case 'Literal': return JSON.stringify(e.value);
      case 'UnaryExpression': return e.operator === '!' ? `!(${ex(e.argument)})` : `(0-${ex(e.argument)})`;
      case 'Identifier': return v(e.name);
      case 'LogicalExpression': return `(${ex(e.left)}${e.operator}${ex(e.right)})`;
      case 'BinaryExpression':
        if (e.operator === '%') return `mod(${ex(e.left)},${ex(e.right)})`;
        return `(${ex(e.left)}${e.operator}${ex(e.right)})`;
      case 'MemberExpression': return e.computed ? `S.${e.object.name}[${ex(e.property)}]` : `(S.${e.object.name}.length-1)`;
      case 'CallExpression': return `F.${e.callee.name}(${e.arguments.map((a) => (a.type === 'Identifier' && prog.lists.has(a.name) ? `S.${a.name}` : ex(a))).join(',')})`;
    }
    throw new Error(e.type);
  };
  const st = (s) => {
    switch (s.type) {
      case 'BlockStatement': return `{${s.body.map(st).join('')}}`;
      case 'VariableDeclaration': return s.declarations.filter((d) => d.init).map((d) => `${v(d.id.name)}=${ex(d.init)};`).join('');
      case 'IfStatement': return `if(${ex(s.test)})${st(s.consequent)}${s.alternate ? 'else ' + st(s.alternate) : ''}`;
      case 'WhileStatement': return `while(${ex(s.test)})${st(s.body)}`;
      case 'ForStatement': return `${st({ type: 'ExpressionStatement', expression: s.init })}while(${ex(s.test)}){${st(s.body)}${st({ type: 'ExpressionStatement', expression: s.update })}}`;
      case 'ReturnStatement': return 'return;';
      case 'ExpressionStatement': {
        const e = s.expression;
        if (e.type === 'UpdateExpression') return `${v(e.argument.name)}${e.operator};`;
        if (e.type === 'AssignmentExpression') {
          if (e.left.type === 'MemberExpression' && !e.left.computed) return `S.${e.left.object.name}=[null];`;
          return `${e.left.type === 'Identifier' ? v(e.left.name) : ex(e.left)}${e.operator}${ex(e.right)};`;
        }
        if (e.callee.type === 'MemberExpression' && e.callee.property.name === 'shift') return `S.${e.callee.object.name}.splice(1,1);`;
        if (e.callee.type === 'MemberExpression') return `S.${e.callee.object.name}.push(${ex(e.arguments[0])});`;
        const f = e.callee.name;
        return prog.funcs.has(f) ? `${f}(${e.arguments.map(ex).join(',')});` : '';
      }
    }
    throw new Error(s.type);
  };
  const collect = (n, set) => {
    if (!n || typeof n !== 'object') return set;
    if (n.type === 'VariableDeclaration') for (const d of n.declarations) set.add(d.id.name);
    for (const q of Object.values(n)) if (q && typeof q === 'object') collect(q, set);
    return set;
  };
  let out = '';
  for (const [name, f] of prog.funcs) {
    fn = { name, params: f.params, locals: collect(f.body, new Set()) };
    out += `function ${name}(${f.params.join(',')})${st(f.body)}\n`;
    names.push(name);
  }
  const R = Math.PI / 180;
  const F = {
    sin: (a) => parseFloat(Math.sin(R * a).toFixed(10)), cos: (a) => parseFloat(Math.cos(R * a).toFixed(10)),
    atan: (a) => (Math.atan(a) * 180) / Math.PI, asin: (a) => (Math.asin(a) * 180) / Math.PI,
    sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, round: Math.round,
    letter: (s, i) => String(s)[i - 1] ?? '', size: (s) => String(s).length, join: (a, b) => `${a}${b}`,
    find: (l, x) => Math.max(0, l.findIndex((q, i) => i && String(q).toLowerCase() === String(x).toLowerCase())),
    random: () => 0, timer: () => 0, mouseDown: () => false, key: () => false,
  };
  const mod = (a, b) => { const r = a % b; return r / b < 0 ? r + b : r; };
  const S = {};
  for (const [k, q] of prog.vars) S[k] = q;
  for (const [k, q] of prog.lists) S[k] = [null, ...q];
  const make = new Function('S', 'F', 'mod', `"use strict";let S_=S;${out.replace(/\bS\./g, 'S_.')}return {${names.join(',')},get S(){return S_},set S(v){S_=v}};`);
  return make(S, F, mod);
}
