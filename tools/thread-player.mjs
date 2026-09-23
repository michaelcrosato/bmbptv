// Gives functions an explicit acting-player parameter instead of reading the global world.p (S2-P8b).
// Usage: node tools/thread-player.mjs [--dry] <fn...>
//        node tools/thread-player.mjs [--dry] --roots
//   --roots: inside every `coopWith(q, () => ...)` callback, world.p reads become q and calls to functions that
//   already take a player parameter pass q explicitly (the swap itself stays until it is removed by hand).
// For each function: a parameter already defaulting to world.p (e.g. `q = world.p`) becomes its player parameter;
// otherwise `pl = world.p` is appended. Every `world.p` in its body (closures included) then reads that parameter,
// and every direct call it makes to another listed function passes it along (padding skipped optional arguments
// with `undefined`). Callers outside the list are untouched, so the default keeps today's behavior.
// Refuses (and names the place) when a rewrite would not be exact: the name shadowed inside the body, world.p
// assigned, a rest parameter, or a spread argument. Also lists places where a listed function is used as a value.
import { pathToFileURL } from 'node:url';
import { analyze, applyAll } from './scope.mjs';

const ASYNC_CALLS = /^(setTimeout|setInterval|requestAnimationFrame|addEventListener|then|catch|finally|queueMicrotask)$/;

export function threadPlayer(names, { dry = false } = {}) {
  const a = analyze();
  const worldRefs = new Set(a.top.set.get('world').references.map((r) => r.identifier));
  const isWorldP = (n) =>
    n.type === 'MemberExpression' && !n.computed && n.property.name === 'p' && worldRefs.has(n.object);
  const worldP = [];
  const calls = [];
  for (const [node] of a.parents) {
    if (isWorldP(node)) worldP.push(node);
    else if (node.type === 'CallExpression' && node.callee.type === 'Identifier') calls.push(node);
  }
  const topRefs = new Set(a.top.references.concat(...a.top.variables.map((v) => v.references)).map((r) => r.identifier));
  // A closure handed to a timer, listener or promise runs later, when world.p may be another player (or a new run's).
  const deferred = (n, fn) => {
    for (let x = a.parents.get(n); x && x !== fn; x = a.parents.get(x)) {
      const parent = a.parents.get(x);
      if (/Function/.test(x.type) && parent?.type === 'CallExpression' && parent.arguments.includes(x)) {
        const callee = parent.callee.type === 'MemberExpression' ? parent.callee.property.name : parent.callee.name;
        if (ASYNC_CALLS.test(callee || '')) return true;
      }
    }
    return false;
  };
  // Inside `coopWith(q, () => ...)` the player is q, not the function's own player.
  const playerAt = (n, fn, param) => {
    for (let x = a.parents.get(n); x && x !== fn; x = a.parents.get(x)) {
      const parent = a.parents.get(x);
      if (/Function/.test(x.type) && parent?.type === 'CallExpression' && parent.callee.name === 'coopWith' && parent.arguments[1] === x)
        return parent.arguments[0].type === 'Identifier' ? parent.arguments[0].name : null;
    }
    return param;
  };
  const body = a.ast.body[0].expression.callee.body.body;
  const fns = new Map();
  for (const st of body) {
    if (st.type === 'FunctionDeclaration' && names.includes(st.id.name)) fns.set(st.id.name, st);
    if (st.type === 'VariableDeclaration')
      for (const d of st.declarations) if (names.includes(d.id.name) && d.init && /Function/.test(d.init.type)) fns.set(d.id.name, d.init);
  }
  const missing = names.filter((n) => !fns.has(n));
  if (missing.length) throw new Error(`not top-level functions: ${missing.join(', ')}`);
  const problems = [];
  const info = new Map(); // name -> { param, index, added }
  for (const [name, fn] of fns) {
    const i = fn.params.findIndex((p) => p.type === 'AssignmentPattern' && p.left.type === 'Identifier' && isWorldP(p.right));
    if (i >= 0) info.set(name, { param: fn.params[i].left.name, index: i, added: false });
    else if (fn.params.at(-1)?.type === 'RestElement') problems.push(`${name}: rest parameter (${a.line(fn.range[0])})`);
    else info.set(name, { param: 'pl', index: fn.params.length, added: true });
  }
  const edits = [];
  const valueUses = [];
  const inside = (n, fn) => n.range[0] >= fn.body.range[0] && n.range[1] <= fn.body.range[1];
  for (const [name, fn] of fns) {
    const me = info.get(name);
    if (!me) continue;
    const fnScope = a.sm.acquire(fn);
    // The parameter name must mean the parameter everywhere in the body.
    const clash = [];
    (function scan(s) {
      for (const c of s.childScopes) {
        if (c.set.has(me.param)) clash.push(a.line(c.block.range[0]));
        scan(c);
      }
    })(fnScope);
    if (me.added && fnScope.set.has('pl')) clash.push(a.line(fn.range[0]));
    for (const node of calls)
      if (inside(node, fn) && node.callee.name === 'coopSwitch') problems.push(`${name}: switches players itself at ${a.line(node.range[0])}`);
    const sites = [];
    for (const node of worldP) if (inside(node, fn)) sites.push(node);
    if (sites.length && clash.length) {
      problems.push(`${name}: '${me.param}' is also declared inside it at ${clash.join(', ')}`);
      continue;
    }
    for (const n of sites) {
      const parent = a.parents.get(n);
      if ((parent.type === 'AssignmentExpression' && parent.left === n) || parent.type === 'UpdateExpression')
        problems.push(`${name}: assigns world.p at ${a.line(n.range[0])}`);
      else if (deferred(n, fn)) problems.push(`${name}: reads world.p in a deferred callback at ${a.line(n.range[0])}`);
      else if (!playerAt(n, fn, me.param)) problems.push(`${name}: coopWith with a computed player around ${a.line(n.range[0])}`);
      else edits.push([n.range[0], n.range[1], playerAt(n, fn, me.param)]);
    }
    // Calls to other listed functions pass the player along.
    for (const node of calls) {
      if (!inside(node, fn)) continue;
      const target = info.get(node.callee.name);
      if (!target || !topRefs.has(node.callee)) continue;
      if (node.arguments.some((x) => x.type === 'SpreadElement')) {
        problems.push(`${name}: spread call to ${node.callee.name} at ${a.line(node.range[0])}`);
        continue;
      }
      if (node.arguments.length > target.index) continue;
      const who = playerAt(node, fn, me.param);
      if (!who) {
        problems.push(`${name}: coopWith with a computed player around ${a.line(node.range[0])}`);
        continue;
      }
      const pad = Array(target.index - node.arguments.length).fill('undefined');
      const text = [...pad, who].join(', ');
      // After the last argument (a trailing comma may follow it), or inside the empty parentheses.
      const at = node.arguments.length ? node.arguments.at(-1).range[1] : node.range[1] - 1;
      edits.push([at, at, (node.arguments.length ? ', ' : '') + text]);
    }
    if (me.added) {
      if (fn.params.length) edits.push([fn.params.at(-1).range[1], fn.params.at(-1).range[1], ', pl = world.p']);
      else {
        const open = a.code.indexOf('(', fn.id ? fn.id.range[1] : fn.range[0]);
        edits.push([open + 1, open + 1, 'pl = world.p']);
      }
      if (fn.type === 'ArrowFunctionExpression' && fn.params.length === 1 && a.code[fn.params[0].range[0] - 1] !== '(')
        problems.push(`${name}: arrow parameter without parentheses at ${a.line(fn.range[0])}`);
    }
  }
  for (const name of info.keys())
    for (const r of a.top.set.get(name).references) {
      const parent = a.parents.get(r.identifier);
      if (!(parent.type === 'CallExpression' && parent.callee === r.identifier)) valueUses.push(`${name} used as a value at ${a.line(r.identifier.range[0])}`);
    }
  if (problems.length) {
    console.error(problems.join('\n'));
    throw new Error(`${problems.length} problem(s); nothing written`);
  }
  if (!dry) applyAll(a, edits);
  return { edits: edits.length, info, valueUses };
}

export function threadRoots({ dry = false } = {}) {
  const a = analyze();
  const worldRefs = new Set(a.top.set.get('world').references.map((r) => r.identifier));
  const isWorldP = (n) =>
    n.type === 'MemberExpression' && !n.computed && n.property.name === 'p' && worldRefs.has(n.object);
  const topRefs = new Set(a.top.variables.flatMap((v) => v.references).map((r) => r.identifier));
  // Functions that already take a player: name -> index of the parameter defaulting to world.p.
  const takes = new Map();
  for (const st of a.ast.body[0].expression.callee.body.body) {
    const list =
      st.type === 'FunctionDeclaration'
        ? [[st.id.name, st]]
        : st.type === 'VariableDeclaration'
          ? st.declarations.filter((d) => d.init && /Function/.test(d.init.type)).map((d) => [d.id.name, d.init])
          : [];
    for (const [name, fn] of list) {
      const i = fn.params.findIndex((p) => p.type === 'AssignmentPattern' && isWorldP(p.right));
      if (i >= 0) takes.set(name, i);
    }
  }
  const pure = (n) => n.type === 'Identifier' || (n.type === 'MemberExpression' && pure(n.object) && (!n.computed || n.property.type === 'Identifier' || n.property.type === 'Literal'));
  const problems = [];
  const edits = [];
  // The nearest enclosing coopWith callback of a node, as [callExpression] or null.
  const around = (n) => {
    for (let x = a.parents.get(n); x; x = a.parents.get(x)) {
      const parent = a.parents.get(x);
      if (/Function/.test(x.type) && parent?.type === 'CallExpression' && parent.callee.name === 'coopWith' && parent.arguments[1] === x) return parent;
    }
    return null;
  };
  for (const [node] of a.parents) {
    const cw = isWorldP(node) || (node.type === 'CallExpression' && node.callee.type === 'Identifier') ? around(node) : null;
    if (!cw) continue;
    const who = a.code.slice(...cw.arguments[0].range);
    if (!pure(cw.arguments[0])) {
      problems.push(`coopWith(${who}, ...) at ${a.line(cw.range[0])}: the player is computed; name it first`);
      continue;
    }
    if (isWorldP(node)) {
      const parent = a.parents.get(node);
      if (parent.type === 'AssignmentExpression' && parent.left === node) problems.push(`assigns world.p at ${a.line(node.range[0])}`);
      else edits.push([node.range[0], node.range[1], who]);
      continue;
    }
    const index = takes.get(node.callee.name);
    if (index === undefined || !topRefs.has(node.callee) || node.arguments.length > index) continue;
    if (node.arguments.some((x) => x.type === 'SpreadElement')) {
      problems.push(`spread call at ${a.line(node.range[0])}`);
      continue;
    }
    const text = [...Array(index - node.arguments.length).fill('undefined'), who].join(', ');
    const at = node.arguments.length ? node.arguments.at(-1).range[1] : node.range[1] - 1;
    edits.push([at, at, (node.arguments.length ? ', ' : '') + text]);
  }
  if (problems.length) console.error(problems.join(String.fromCharCode(10)));
  if (!dry) applyAll(a, edits);
  return { edits: edits.length, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const dry = args[0] === '--dry';
  if (args[0] === '--unthread') {
    console.log(`made ${unthreadPlayer(args.slice(1))} edits`);
    process.exit(0);
  }
  if (args.includes('--roots')) {
    const { edits } = threadRoots({ dry });
    console.log(`${dry ? 'would make' : 'made'} ${edits} edits`);
    process.exit(0);
  }
  const { edits, info, valueUses } = threadPlayer(dry ? args.slice(1) : args, { dry });
  for (const [n, i] of info) console.log(`${n}: player parameter ${i.param} at position ${i.index}${i.added ? ' (added)' : ''}`);
  if (valueUses.length) console.log('Used as values (check these by hand):\n  ' + valueUses.join('\n  '));
  console.log(`${dry ? 'would make' : 'made'} ${edits} edits`);
}

// The reverse, for code that must always show this browser's player (the HUD): drops the player parameter, reads
// world.p again, and removes the argument (and any `undefined` padding before it) from every call.
// Usage: node tools/thread-player.mjs --unthread <fn...>
export function unthreadPlayer(names, { dry = false } = {}) {
  const a = analyze();
  const worldRefs = new Set(a.top.set.get('world').references.map((r) => r.identifier));
  const isWorldP = (n) => n.type === 'MemberExpression' && !n.computed && n.property.name === 'p' && worldRefs.has(n.object);
  const fns = new Map();
  for (const st of a.ast.body[0].expression.callee.body.body)
    if (st.type === 'FunctionDeclaration' && names.includes(st.id.name)) fns.set(st.id.name, st);
  const edits = [];
  const index = new Map();
  for (const [name, fn] of fns) {
    const i = fn.params.findIndex((p) => p.type === 'AssignmentPattern' && isWorldP(p.right));
    if (i !== fn.params.length - 1) throw new Error(`${name}: the player parameter is not the last one`);
    index.set(name, i);
    const param = fn.params[i];
    const v = a.sm.acquire(fn).set.get(param.left.name);
    for (const r of v.references) if (r.identifier !== param.left) edits.push([r.identifier.range[0], r.identifier.range[1], 'world.p']);
    const start = i ? fn.params[i - 1].range[1] : param.range[0];
    edits.push([start, param.range[1], '']);
  }
  const topRefs = new Set(a.top.variables.flatMap((v) => v.references).map((r) => r.identifier));
  for (const [node] of a.parents) {
    if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier' || !index.has(node.callee.name) || !topRefs.has(node.callee)) continue;
    const i = index.get(node.callee.name);
    if (node.arguments.length <= i) continue;
    let k = i;
    while (k > 0 && node.arguments[k - 1].type === 'Identifier' && node.arguments[k - 1].name === 'undefined') k--;
    const start = k ? node.arguments[k - 1].range[1] : node.arguments[0].range[0];
    edits.push([start, node.arguments.at(-1).range[1], '']);
  }
  // A reference inside a removed argument goes with the argument.
  const removed = edits.filter((e) => e[2] === '' && e[1] > e[0]);
  const kept = edits.filter((e) => !(e[2] === 'world.p' && removed.some((r) => r !== e && r[0] <= e[0] && e[1] <= r[1])));
  if (!dry) applyAll(a, kept);
  return kept.length;
}
