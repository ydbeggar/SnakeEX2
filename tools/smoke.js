'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const COMMON = path.join(ROOT, 'entry', 'src', 'main', 'js', 'MainAbility', 'common');
const PAGES = path.join(ROOT, 'entry', 'src', 'main', 'js', 'MainAbility', 'pages');
const storageData = {};
const routerHistory = [];
let deviceHandler = function (options) {
  options.success({ windowWidth: 408, windowHeight: 480, screenShape: 'rect', model: 'FIT 5 Pro' });
};

const mocks = {
  '@system.device': {
    getInfo(options) {
      deviceHandler(options);
    }
  },
  '@system.storage': {
    get(options) {
      const value = Object.prototype.hasOwnProperty.call(storageData, options.key)
        ? storageData[options.key] : options.default;
      if (options.success) {
        options.success(value);
      }
    },
    set(options) {
      storageData[options.key] = options.value;
      if (options.success) {
        options.success();
      }
    }
  },
  '@system.router': {
    replace(options) {
      routerHistory.push(options && options.uri);
    }
  }
};
const cache = {};

function load(file) {
  if (cache[file]) {
    return cache[file];
  }
  let source = fs.readFileSync(file, 'utf8');
  source = source.replace(/\bimport\s+([A-Za-z_$][\w$]*)\s+from\s+(['"])([^'"]+)\2\s*;?/g,
    function (match, name, quote, spec) {
      return 'var ' + name + ' = __require(' + JSON.stringify(spec) + ');';
    });
  source = source.replace(/\bexport\s+default\s+/g, 'module.exports = ');
  const moduleObj = { exports: {} };
  cache[file] = moduleObj.exports;
  const localRequire = function (spec) {
    if (Object.prototype.hasOwnProperty.call(mocks, spec)) {
      return mocks[spec];
    }
    return load(path.resolve(path.dirname(file), spec));
  };
  const result = new Function('module', 'exports', '__require', source + '\n;return module.exports;')(
    moduleObj, moduleObj.exports, localRequire
  );
  cache[file] = result;
  return result;
}

function common(name) {
  return load(path.join(COMMON, name + '.js'));
}

function instantiatePage(rel) {
  const def = load(path.join(ROOT, rel));
  const vm = Object.create(def);
  const initial = JSON.parse(JSON.stringify(def.data || {}));
  Object.keys(initial).forEach(function (key) { vm[key] = initial[key]; });
  return vm;
}

const Snake = common('snake');
const Store = common('store');
const Layout = common('layout');
const Nav = common('nav');
const Gesture = common('gesture');
const Content = common('content');

let passed = 0;
let failed = 0;
function test(name, cond) {
  if (cond) {
    passed += 1;
    console.log('PASS ' + name);
  } else {
    failed += 1;
    console.error('FAIL ' + name);
  }
}
function equal(name, actual, expected) {
  test(name + ' => ' + JSON.stringify(actual), actual === expected);
}
function step(st) {
  st.moveEvery = 1;
  st.ticks = 0;
  return Snake.tick(st);
}
function clearStorage() {
  Object.keys(storageData).forEach(function (k) { delete storageData[k]; });
}
function setFakeSnake(st, cells, nextDir) {
  st.snake = cells.map(function (c) {
    return { x: c[0], y: c[1], dir: c[2], fresh: false };
  });
  st.nextDir = nextDir || 0;
  st.grow = 0;
  st.tongue = 0;
  st.status = 'running';
}

/* ---------------- 引擎：初始状态与基础规则 ---------------- */
let st = Snake.create(0, -1, 0, 7);
equal('classic initial mode', st.mode, 0);
equal('classic initial maze', st.maze, -1);
equal('initial snake length 6', st.snake.length, 6);
equal('initial head (10,9)', st.snake[0].x + ',' + st.snake[0].y, '10,9');
equal('initial head dir R(8)', st.snake[0].dir, 8);
equal('initial tail (5,9)', st.snake[5].x + ',' + st.snake[5].y, '5,9');
equal('initial moveEvery = 10 - speed', st.moveEvery, 10);
test('initial food inside original range', st.food && st.food.x >= 2 && st.food.x <= 18 && st.food.y >= 2 && st.food.y <= 16);
test('initial food avoids snake', st.snake.every(function (s) { return !(s.x === st.food.x && s.y === st.food.y); }));
equal('direction codes U/L/D/R', [Snake.U, Snake.L, Snake.D, Snake.R].join(','), '1,2,4,8');
equal('speed 8 moveEvery 2', Snake.create(0, -1, 8, 1).moveEvery, 2);
equal('maze -1 has no walls', Snake.buildWalls(-1).reduce(function (a, b) { return a + b; }, 0), 0);
[0, 1, 2, 3, 4].forEach(function (m) {
  const w = Snake.buildWalls(m);
  test('maze ' + m + ' has walls', w.some(function (v) { return v !== 0; }));
  let ok = true;
  const cells = [[10, 9], [11, 9], [12, 9], [13, 9], [14, 9]];
  cells.forEach(function (c) { if (w[c[1] * Snake.COLS + c[0]] !== 0) { ok = false; } });
  test('maze ' + m + ' start corridor clear', ok);
});

/* 节奏：每 moveEvery 个 tick 移动一次 */
st = Snake.create(0, -1, 0, 11);
st.food = { x: 18, y: 16 };
for (let i = 0; i < 9; i += 1) { Snake.tick(st); }
equal('no move before 10th tick', st.snake[0].x, 10);
Snake.tick(st);
equal('move on 10th tick', st.snake[0].x, 11);
equal('moves counter', st.moves, 1);

/* 方向、反向保护与两步预排（四边点击允许快速连点两步） */
st = Snake.create(0, -1, 0, 12);
st.food = { x: 18, y: 16 };
equal('opposite turn rejected', Snake.turn(st, Snake.L), false);
equal('up turn accepted', Snake.turn(st, Snake.U), true);
equal('duplicate up ignored (touchstart+click dedupe)', Snake.turn(st, Snake.U), false);
equal('down opposite queued up rejected', Snake.turn(st, Snake.D), false);
equal('right queued as second turn', Snake.turn(st, Snake.R), true);
test('queue holds two turns', st.nextDir === Snake.U && st.nextDir2 === Snake.R);
equal('queue full rejects third turn', Snake.turn(st, Snake.L), false);
step(st);
equal('head moved up to (10,8)', st.snake[0].x + ',' + st.snake[0].y, '10,8');
equal('second queued turn promoted to nextDir', st.nextDir, Snake.R);
equal('promoted queue second slot cleared', st.nextDir2, 0);
step(st);
equal('head moved right to (11,8)', st.snake[0].x + ',' + st.snake[0].y, '11,8');
test('queue emptied after two steps', st.nextDir === 0 && st.nextDir2 === 0);
equal('same direction ignored after queue empty', Snake.turn(st, Snake.R), false);
equal('opposite direction rejected after queue empty', Snake.turn(st, Snake.L), false);

/* 边界隧道穿行 */
st = Snake.create(0, -1, 0, 13);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[0, 5, Snake.L], [1, 5, Snake.L], [2, 5, Snake.L]]);
step(st);
equal('left boundary wraps to x=20', st.snake[0].x, 20);
setFakeSnake(st, [[20, 5, Snake.R], [19, 5, Snake.R]]);
step(st);
equal('right boundary wraps to x=0', st.snake[0].x, 0);
setFakeSnake(st, [[10, 0, Snake.U], [10, 1, Snake.U]]);
step(st);
equal('top boundary wraps to y=17', st.snake[0].y, 17);
setFakeSnake(st, [[10, 17, Snake.D], [10, 16, Snake.D]]);
step(st);
equal('bottom boundary wraps to y=0', st.snake[0].y, 0);

/* 撞墙 / 撞自己 / 尾格豁免 */
st = Snake.create(0, 0, 0, 14);
st.food = { x: 10, y: 10 };
setFakeSnake(st, [[1, 1, Snake.U], [1, 2, Snake.U], [1, 3, Snake.U]]);
let res = step(st);
test('wall collision kills', st.status === 'dead' && res.events.indexOf('dead') >= 0);
st = Snake.create(0, -1, 0, 15);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[5, 5, Snake.U], [5, 6, Snake.U], [4, 6, Snake.L], [4, 5, Snake.L], [4, 4, Snake.U]], Snake.L);
res = step(st);
equal('body collision kills', st.status, 'dead');
st = Snake.create(0, -1, 0, 16);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[5, 5, Snake.U], [5, 6, Snake.U], [4, 6, Snake.L], [4, 5, Snake.D]], Snake.L);
res = step(st);
equal('moving into vacating tail cell is safe', st.status, 'running');
equal('tail-follow head at (4,5)', st.snake[0].x + ',' + st.snake[0].y, '4,5');

/* 吃食物、增长延迟与 fresh 高亮只亮一步 */
st = Snake.create(0, -1, 2, 21);
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.food = { x: 11, y: 9 };
res = step(st);
equal('food scores speed+1', st.score, 3);
test('food event emitted', res.events.indexOf('food') >= 0);
equal('growth applied on next move (still 3 now)', st.snake.length, 3);
equal('grow pending = 1', st.grow, 1);
equal('eatFlash set', st.eatFlash > 0, true);
test('new food placed away from old row/col', st.food && (st.food.x !== 11 || st.food.y !== 9));
step(st);
equal('snake grows to 4 on next move', st.snake.length, 4);
equal('old head marked fresh', st.snake[1].fresh, true);
equal('fresh segment sprite highlighted', Snake.bodySprite(st.snake[1].dir, st.snake[0].dir, st.snake[1].fresh),
  Snake.bodySprite(st.snake[1].dir, st.snake[0].dir, false) + (Snake.bodySprite(st.snake[1].dir, st.snake[0].dir, false) === 0 ? 12 : 7));
step(st);
equal('snake length stays 4', st.snake.length, 4);
equal('fresh cleared after one move', st.snake[1].fresh, false);
test('no fresh segments remain', st.snake.every(function (s) { return !s.fresh; }));

/* 精灵索引映射 */
equal('straight right', Snake.bodySprite(8, 8, false), 0);
equal('straight left', Snake.bodySprite(2, 2, false), 1);
equal('straight up', Snake.bodySprite(1, 1, false), 2);
equal('straight down', Snake.bodySprite(4, 4, false), 5);
equal('corner U+L ahead L', Snake.bodySprite(1, 2, false), 7);
equal('corner L+U ahead U', Snake.bodySprite(2, 1, false), 8);
equal('corner U+R ahead R', Snake.bodySprite(1, 8, false), 6);
equal('corner R+U ahead U', Snake.bodySprite(8, 1, false), 9);
equal('corner L+D ahead D -> 6', Snake.bodySprite(2, 4, false), 6);
equal('corner D+L ahead L -> 9', Snake.bodySprite(4, 2, false), 9);
equal('corner D+R ahead R -> 8', Snake.bodySprite(4, 8, false), 8);
equal('corner R+D ahead D -> 7', Snake.bodySprite(8, 4, false), 7);
equal('fresh straight R -> 12', Snake.bodySprite(8, 8, true), 12);
equal('fresh straight L -> 13', Snake.bodySprite(2, 2, true), 13);
equal('fresh straight U -> 14', Snake.bodySprite(1, 1, true), 14);
equal('fresh straight D -> 17', Snake.bodySprite(4, 4, true), 17);
equal('fresh U+R (base 6) -> 18', Snake.bodySprite(1, 8, true), 18);
equal('fresh U+L (base 7) -> 19', Snake.bodySprite(1, 2, true), 19);
equal('fresh R+D (base 7) -> 19', Snake.bodySprite(8, 4, true), 19);
equal('fresh D+R (base 8) -> 20', Snake.bodySprite(4, 8, true), 20);
equal('fresh D+L (base 9) -> 21', Snake.bodySprite(4, 2, true), 21);
equal('fresh L+D (base 6) -> 18', Snake.bodySprite(2, 4, true), 18);
equal('head R', Snake.headSprite(8, 0), 30);
equal('head L', Snake.headSprite(2, 0), 31);
equal('head U normal/flash', Snake.headSprite(1, 0) + '/' + Snake.headSprite(1, 1), '33/32');
equal('head D normal/flash', Snake.headSprite(4, 0) + '/' + Snake.headSprite(4, 1), '34/35');
equal('tail U/L/D/R', [26, 25, 29, 24].join(','), [Snake.tailSprite(1), Snake.tailSprite(2), Snake.tailSprite(4), Snake.tailSprite(8)].join(','));
equal('bonus type1 static 43', Snake.bonusSprite({ type: 1, anim: 3 }), 43);
equal('bonus type2 static 44', Snake.bonusSprite({ type: 2, anim: 3 }), 44);
equal('bonus type3 frames 45/46', Snake.bonusSprite({ type: 3, anim: 0 }) + ',' + Snake.bonusSprite({ type: 3, anim: 1 }), '45,46');
equal('bonus type7 4 frames', [0, 1, 2, 3].map(function (a) { return Snake.bonusSprite({ type: 7, anim: a }); }).join(','), '53,54,55,56');
equal('effect names', Snake.EFFECT_NAMES.slice(1).join('/'), '加速/减速/穿墙/路障/奖励加成/缩短/增长/吞墙/传送食物/熄灯');

/* 穿墙效果（3）与吞墙效果（8） */
st = Snake.create(0, 0, 0, 31);
st.food = { x: 10, y: 10 };
setFakeSnake(st, [[1, 1, Snake.U], [1, 2, Snake.U], [1, 3, Snake.U]]);
st.effect = { id: 3, steps: 5, sub: 0, tele: 0 };
res = step(st);
equal('effect 3 passes wall', st.status, 'running');
equal('effect 3 stands on wall cell', st.snake[0].x + ',' + st.snake[0].y, '1,0');

/* 通过吃道具触发吞墙（效果 8）：应清空奖励/道具/食物 */
st = Snake.create(0, -1, 0, 32);
st.food = { x: 18, y: 16 };
st.bonus = { x: 3, y: 3, type: 1, fa: 20, anim: 0, dir: Snake.R };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.items = [{ x: 6, y: 6, type: 2, t: 20, anim: 0 }, { x: 11, y: 9, type: 8, t: 20, anim: 0 }];
res = step(st);
equal('item type 8 starts swallow-wall effect', st.effect && st.effect.id, 8);
equal('effect 8 clears bonus/items/food', (st.bonus === null && st.items.length === 0 && st.food === null), true);
for (let i = 0; i < 29; i += 1) { step(st); }
equal('effect 8 ends after 30 steps', st.effect, null);
test('effect 8 places fresh food when finished', !!st.food);

/* 吞墙期间可穿墙格并 +1 分 */
st = Snake.create(0, 0, 0, 32);
st.food = { x: 10, y: 10 };
st.effect = { id: 8, steps: 30, sub: 0, tele: 0 };
setFakeSnake(st, [[1, 1, Snake.U], [1, 2, Snake.U], [1, 3, Snake.U]]);
res = step(st);
equal('effect 8 passes wall', st.status, 'running');
equal('effect 8 wall bite +1 score', st.score, 1);
test('wallbite event emitted', res.events.indexOf('wallbite') >= 0);

/* 效果 1/2 速度变化、6 缩短、7 增长、10 熄灯 */
st = Snake.create(0, -1, 0, 33);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.items = [{ x: 11, y: 9, type: 1, t: 30, anim: 0 }];
res = step(st);
equal('item effect 1 starts', st.effect && st.effect.id, 1);
equal('speed up moveEvery 8', st.moveEvery, 8);
test('item event emitted', res.events.indexOf('item') >= 0);
st.effect = { id: 2, steps: 5, sub: 0, tele: 0 };
st.moveEvery = 12;
// 直接通过吃道具触发减速
st = Snake.create(0, -1, 2, 34);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.items = [{ x: 11, y: 9, type: 2, t: 30, anim: 0 }];
step(st);
equal('speed down moveEvery = base+2 (10 cap)', st.moveEvery, 10);

st = Snake.create(0, -1, 0, 35);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R], [7, 9, Snake.R], [6, 9, Snake.R], [5, 9, Snake.R], [4, 9, Snake.R], [3, 9, Snake.R]]);
st.effect = { id: 6, steps: 3, sub: 0, tele: 0 };
step(st);
equal('effect 6 shrinks 8 -> 7 after one move', st.snake.length, 7);
step(st); step(st);
equal('effect 6 ends after 3 steps', st.effect, null);

st = Snake.create(0, -1, 0, 36);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.effect = { id: 7, steps: 3, sub: 0, tele: 0 };
step(st); step(st); step(st);
equal('effect 7 grows every step (3 -> 6)', st.snake.length, 6);
equal('effect 7 ends', st.effect, null);

st = Snake.create(0, -1, 0, 37);
st.food = { x: 18, y: 16 };
st.effect = { id: 10, steps: 10, sub: 0, tele: 0 };
st.dark = true;
step(st);
equal('effect 10 keeps dark until even tick', st.dark, true);
step(st);
equal('effect 10 toggles dark on even tick', st.dark, false);
for (let i = 0; i < 8; i += 1) { step(st); }
equal('effect 10 cleared after 10 steps', st.effect, null);
equal('effect 10 restores light at end', st.dark, false);

/* 效果 4 路障（放下成功，结束时恢复墙） */
st = Snake.create(0, -1, 0, 41);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.items = [{ x: 11, y: 9, type: 4, t: 30, anim: 0 }];
res = step(st);
test('effect 4 obstacle placed or fallback speed-up', (st.effect && st.effect.id === 4 && st.obstacles.length === 1) ||
  (st.effect && st.effect.id === 1 && res.events.indexOf('obstacle_fail') >= 0));
if (st.effect && st.effect.id === 4) {
  const o = st.obstacles[0];
  equal('obstacle is 3x3 pattern origin in range', (o.x >= 2 && o.x <= 17 && o.y >= 2 && o.y <= 14), true);
  test('obstacle marked cells are walls', o.cells.every(function (c) { return st.walls[c.y * Snake.COLS + c.x] !== 0; }));
  // 把蛇移到障碍不会出现的最顶行（障碍中心行 2..14，图案覆盖 2..16），验证计时结束恢复
  setFakeSnake(st, [[17, 1, Snake.R], [16, 1, Snake.R], [15, 1, Snake.R]]);
  st.effect.steps = 2;
  step(st);
  equal('effect 4 still active before timer end', st.effect && st.effect.id, 4);
  step(st);
  equal('effect 4 clears after timer', st.effect, null);
  equal('effect 4 restores walls', st.walls.reduce(function (a, b) { return a + b; }, 0), 0);
  equal('effect 4 clears obstacles', st.obstacles.length, 0);
}

/* 奖励：吃下加分增长、每2步递减、过期 */
st = Snake.create(0, -1, 0, 42);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
st.bonus = { x: 11, y: 9, type: 1, fa: 30, anim: 0, dir: Snake.R };
res = step(st);
equal('bonus adds remaining fa score', st.score, 30);
test('bonus event emitted', res.events.indexOf('bonus') >= 0);
equal('bonus cleared after eaten', st.bonus, null);
step(st);
equal('bonus growth applied next move (3 -> 4)', st.snake.length, 4);

st = Snake.create(0, -1, 0, 43);
st.food = { x: 18, y: 16 };
st.bonus = { x: 3, y: 3, type: 5, fa: 2, anim: 0, dir: Snake.R };
step(st);
equal('bonus not decremented on odd move', st.bonus.fa, 2);
step(st);
equal('bonus decremented on 2nd move', st.bonus.fa, 1);
step(st); step(st);
equal('bonus expires at 0', st.bonus, null);

/* 极限模式：舌头 / 出口 / 过关 / 道具计时 */
st = Snake.create(1, 3, 0, 51);
equal('extreme ignores menu maze and starts -1', st.maze, -1);
equal('extreme level 1 / score 0', st.level + '/' + st.score, '1/0');
st.food = { x: 11, y: 9 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
equal('useTongue accepted in extreme', Snake.useTongue(st), true);
equal('tongue pending', st.tongue, 1);
res = step(st);
equal('tongue eats one cell ahead', st.score, 1);
equal('tongue consumed', st.tongue, 0);
test('tongue eat emits food event', res.events.indexOf('food') >= 0);
st = Snake.create(0, -1, 0, 52);
equal('useTongue rejected in classic', Snake.useTongue(st), false);
st = Snake.create(1, -1, 0, 53);
st.items = [{ x: 3, y: 3, type: 1, t: 2, anim: 0 }];
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R]]);
step(st); step(st);
equal('item timer decremented after 2 moves', st.items[0].t, 1);
step(st); step(st);
equal('item expires at 0', st.items.length, 0);

st = Snake.create(1, -1, 0, 54);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R], [7, 9, Snake.R], [6, 9, Snake.R], [5, 9, Snake.R]]);
st.score = 21;
st.score = 21;
res = step(st);
// 上一行 score=21 后走一步，score 未变，检查出口生成条件 21 > 0+0+20
equal('extreme exit spawns when score > z + speed*10 + level*20', !!st.exit, true);
test('exit event emitted', res.events.indexOf('exit') >= 0);
st.bonus = null;
st.items = [];
st.exit = { x: st.snake[0].x + 1, y: st.snake[0].y };
res = step(st);
equal('collecting exit enters exiting status', st.status, 'exiting');
test('levelclear event emitted', res.events.indexOf('levelclear') >= 0);
let guard = 0;
let levelup = false;
while (guard < 20) {
  guard += 1;
  const r = Snake.tick(st);
  if (r.events.indexOf('levelup') >= 0) { levelup = true; break; }
}
test('exiting shrinks then levelup event fires', levelup);
equal('levelup advances to level 2', st.level, 2);
equal('levelup z locked to cleared score', st.z, st.score);
equal('levelup maze loop enters maze 0', st.maze, 0);
equal('levelup resets snake to 6 starting cells', st.snake.length, 6);
equal('levelup status back to running', st.status, 'running');
test('levelup resets food', !!st.food);

/* 存档序列化 */
st = Snake.create(0, 2, 3, 61);
st.food = { x: 18, y: 16 };
setFakeSnake(st, [[10, 9, Snake.R], [9, 9, Snake.R], [8, 9, Snake.R], [7, 9, Snake.R], [6, 9, Snake.R], [5, 9, Snake.R]]);
step(st); Snake.turn(st, Snake.U); step(st); Snake.turn(st, Snake.L); step(st); Snake.turn(st, Snake.D); step(st); Snake.turn(st, Snake.R); step(st);
const packed = Snake.pack(st);
test('pack returns non-empty compact string', typeof packed === 'string' && packed.length > 0 && packed.length < 124);
const un = Snake.unpack(packed, 99);
test('unpack succeeds', !!un);
equal('unpack snake length', un.snake.length, st.snake.length);
equal('unpack head pos/dir', un.snake[0].x + ',' + un.snake[0].y + ',' + un.snake[0].dir, st.snake[0].x + ',' + st.snake[0].y + ',' + st.snake[0].dir);
equal('unpack body dirs preserved', un.snake.map(function (s) { return s.dir; }).join(','), st.snake.map(function (s) { return s.dir; }).join(','));
equal('unpack body positions preserved', un.snake.map(function (s) { return s.x + '.' + s.y; }).join(','), st.snake.map(function (s) { return s.x + '.' + s.y; }).join(','));
equal('unpack mode/maze/speed/score', [un.mode, un.maze, un.speed, un.score].join('|'), '0|2|3|0');
equal('unpack food', un.food.x + ',' + un.food.y, st.food.x + ',' + st.food.y);
const pk = Snake.peek(packed);
equal('peek summary', [pk.mode, pk.maze, pk.speed, pk.level].join('|'), '0|2|3|1');
equal('peek invalid returns null', Snake.peek('bad'), null);
equal('unpack invalid returns null', Snake.unpack('S1|bad'), null);
st = Snake.create(0, -1, 0, 62);
st.snake = [];
for (let i = 0; i < 120; i += 1) { st.snake.push({ x: i % 21, y: Math.floor(i / 21), dir: (i % 2 === 0 ? 8 : 2), fresh: false }); }
equal('over-long snake pack returns empty string', Snake.pack(st), '');

/* ---------------- 公共模块：布局 / 存储 / 导航 / 文案 / 手势 ---------------- */
Layout._reset();
deviceHandler = function (options) { options.success({ windowWidth: 408, windowHeight: 480, screenShape: 'rect', model: 'FIT 5 Pro' }); };
let layoutProfile = null;
Layout.init(function (p) { layoutProfile = p; });
equal('FIT classified as rect', layoutProfile.round, false);
equal('FIT geometry cell/prefix', layoutProfile.cell + '/' + layoutProfile.prefix, '18/f');
equal('FIT board geometry', [layoutProfile.boardX, layoutProfile.boardY, layoutProfile.boardW, layoutProfile.boardH].join(','), '15,64,378,324');
equal('FIT sprite sizes', [layoutProfile.head, layoutProfile.item, layoutProfile.portal, layoutProfile.tongue, layoutProfile.obstacle].join(','), '27,24,30,33,54');
equal('FIT nav target game', Nav.target(Nav.GAME), 'pages/game/game');
Layout._reset();
deviceHandler = function (options) { options.success({ windowWidth: 466, windowHeight: 466, screenShape: 'circle', model: 'GT 4' }); };
layoutProfile = null;
Layout.init(function (p) { layoutProfile = p; });
equal('GT 466 classified as circle', layoutProfile.round, true);
equal('ROUND geometry', [layoutProfile.cell, layoutProfile.boardX, layoutProfile.boardY, layoutProfile.boardW, layoutProfile.boardH].join(','), '16,65,82,336,288');
equal('ROUND sprite sizes', [layoutProfile.head, layoutProfile.item, layoutProfile.portal, layoutProfile.tongue, layoutProfile.obstacle].join(','), '24,21,27,29,48');
equal('ROUND prefix r', layoutProfile.prefix, 'r');
equal('ROUND nav target home/game', Nav.target(Nav.HOME) + ',' + Nav.target(Nav.GAME), 'pages/index_r/index_r,pages/game_r/game_r');
equal('square-ish size without shape still round', Layout.classify({ windowWidth: 454, windowHeight: 454 }).round, true);
equal('model GT fallback round', Layout.classify({ model: 'GT 5' }).round, true);
equal('model FIT fallback rect', Layout.classify({ model: 'FIT 5 Pro' }).round, false);
equal('default fallback FIT', Layout.classify(null).round, false);
Layout._reset();

equal('prefs default', Store.packPrefs(Store.parsePrefs('')), '1|0|-1|0');
equal('prefs roundtrip', Store.packPrefs(Store.parsePrefs('0|1|3|8')), '0|1|3|8');
equal('prefs clamp', Store.packPrefs(Store.parsePrefs('x|9|99|-9')), '1|1|4|0');
equal('scores default', Store.packScores(Store.parseScores('')), '0,0,0,0');
equal('scores roundtrip', Store.packScores(Store.parseScores('12,8,34,3')), '12,8,34,3');
clearStorage();
let savedFlag = false;
Store.saveRun('short', function (ok) { savedFlag = ok; });
equal('saveRun accepts short string', savedFlag, true);
equal('sn_save stored', storageData.sn_save, 'short');
savedFlag = true;
Store.saveRun(new Array(125).join('x'), function (ok) { savedFlag = ok; });
equal('saveRun rejects >=124 chars', savedFlag, false);
equal('sn_save unchanged after reject', storageData.sn_save, 'short');
Store.setGo('resume');
let gotGo = '';
Store.getGo(function (v) { gotGo = v; });
equal('getGo resume', gotGo, 'resume');
Store.setGo('new');
Store.getGo(function (v) { gotGo = v; });
equal('getGo new', gotGo, 'new');
Store.savePrefs({ sound: false, mode: 1, maze: 2, speed: 4 });
let homeArgs = null;
Store.loadHome(function (p, s, save) { homeArgs = { p: p, s: s, save: save }; });
equal('loadHome reads prefs', Store.packPrefs(homeArgs.p), '0|1|2|4');
equal('loadHome reads save', homeArgs.save, 'short');

equal('content has 8 help pages', Content.HELP.length, 8);
let helpOk = true;
Content.HELP.forEach(function (page, idx) {
  if (!page.title || !page.img || !Array.isArray(page.lines) || page.lines.length !== 6) { helpOk = false; }
  page.lines.forEach(function (line) { if (line.length > 15) { helpOk = false; } });
  if (page.img !== '/common/help_' + idx + '.png') { helpOk = false; }
});
test('help pages: 6 lines each, <=15 chars, localized images', helpOk);
equal('maze names', [-1, 0, 1, 2, 3, 4].map(Content.mazeName).join('/'), '无迷宫/方盒形/隧道形/螺旋形/路障形/弯曲形');
equal('mode names', Content.modeName(0) + '/' + Content.modeName(1), '经典/极限');

equal('swipe string dirs', ['up', 'down', 'left', 'right'].map(function (d) { return Gesture.swipeDir({ direction: d }); }).join(','), 'up,down,left,right');
equal('swipe numeric dirs', [0, 1, 2, 3].map(function (d) { return Gesture.swipeDir({ direction: d }); }).join(','), 'up,down,left,right');
equal('swipe distance threshold rejects tiny vertical', Gesture.swipeDir({ direction: 'up', distance: 10 }), '');
equal('swipe distance threshold accepts vertical', Gesture.swipeDir({ direction: 'down', distance: 30 }), 'down');
equal('swipe distance threshold rejects tiny horizontal', Gesture.swipeDir({ direction: 'left', distance: 30 }), '');
equal('swipe distance threshold accepts horizontal', Gesture.swipeDir({ direction: 'right', distance: 40 }), 'right');
equal('touch delta horizontal', Gesture.swipeFromDelta({ x: 100, y: 100 }, { x: 150, y: 106 }), 'right');
equal('touch delta vertical', Gesture.swipeFromDelta({ x: 100, y: 100 }, { x: 106, y: 60 }), 'up');
equal('touch delta too short', Gesture.swipeFromDelta({ x: 100, y: 100 }, { x: 110, y: 105 }), '');
const gestureVm = {};
Gesture.remember(gestureVm, { touches: [{ clientX: 200, clientY: 200 }] });
equal('gesture remember/take', Gesture.take(gestureVm, { changedTouches: [{ clientX: 200, clientY: 140 }] }), 'up');

/* ---------------- 页面：FIT / ROUND 首页 ---------------- */
clearStorage();
Layout._reset();
deviceHandler = function (options) { options.success({ windowWidth: 408, windowHeight: 480, screenShape: 'rect', model: 'FIT 5 Pro' }); };
let home = instantiatePage('entry/src/main/js/MainAbility/pages/index/index.js');
home.onInit();
equal('FIT home ready', home.ready, true);
equal('FIT home start label', home.startLabel, '开始游戏');
equal('FIT home start sub', home.startSub, '经典 · 无迷宫 · 速度 1');
equal('FIT home 3 cards without save', home.cards.length, 3);
equal('FIT home card geometry 3', home.cards.map(function (c) { return c.x + ':' + c.w + ':' + c.ix; }).join(','), '28:112:40,148:112:40,268:112:40');
home.onCard(2);
equal('FIT home settings view shown', home.showSettings && !home.showHome, true);
home.onMode();
equal('mode toggles to extreme', home.setMode, '极限');
home.onMaze();
test('extreme maze tap shows tip', home.tipText.length > 0);
home.onSpeed();
equal('speed cycles 1 -> 2', home.setSpeed, '2');
home.onSound();
equal('sound toggles off', home.setSound, '关');
equal('prefs persisted', storageData.sn_prefs, '0|1|-1|1');
home.onCard(1);
equal('FIT home help opens page 1', home.showHelp && home.helpPageText, '1 / 8');
equal('FIT home help rows positioned', home.helpRows[0].top + ',' + home.helpRows[5].top, '212,362');
home.onSwipe({ direction: 'left' });
equal('help left swipe -> page 2', home.helpPageText, '2 / 8');
home.onSwipe({ direction: 'right' });
equal('help right swipe -> page 1', home.helpPageText, '1 / 8');
home.onHelpPrev();
equal('help prev on first returns home', home.showHome, true);
home.onCard(0);
equal('scores view shown', home.showScores, true);
home.onSwipe({ direction: 'right' });
equal('scores right swipe returns home', home.showHome, true);
home.setView('home');
home.startNew();
equal('startNew navigates to FIT game', routerHistory[routerHistory.length - 1], 'pages/game/game');
equal('startNew sets go=new and clears save', storageData.sn_go + '/' + storageData.sn_save, 'new/');
home.clearTip();

/* 圆屏首页 */
clearStorage();
Layout._reset();
Layout.classify({ windowWidth: 466, windowHeight: 466, screenShape: 'circle', model: 'GT 4' });
let roundHome = instantiatePage('entry/src/main/js/MainAbility/pages/index_r/index_r.js');
roundHome.onInit();
equal('ROUND home ready', roundHome.ready, true);
equal('ROUND home 3 cards geometry', roundHome.cards.map(function (c) { return c.x + ':' + c.w + ':' + c.ix; }).join(','), '87:92:33,187:92:33,287:92:33');
roundHome.openHelp(0);
equal('ROUND home help rows top', roundHome.helpRows[0].top + ',' + roundHome.helpRows[5].top, '214,354');
roundHome.clearTip();
storageData.sn_save = 'S1|0|-1|0|7|0|1|-|-|-|-|a9:2x8';
roundHome.reloadHome();
equal('ROUND home saved: label', roundHome.startLabel, '继续游戏');
test('ROUND home saved: subtitle', roundHome.startSub.indexOf('已存档') === 0 && roundHome.startSub.indexOf('7 分') >= 0);
equal('ROUND home 4 cards geometry', roundHome.cards.map(function (c) { return c.x + ':' + c.w + ':' + c.ix; }).join(','), '88:68:21,162:68:21,236:68:21,310:68:21');
equal('ROUND home 4 cards keys', roundHome.cards.map(function (c) { return c.key; }).join(','), 'scores,help,settings,new');
roundHome.clearTip();

/* ---------------- 页面：FIT 游戏页 ---------------- */
clearStorage();
Layout._reset();
deviceHandler = function (options) { options.success({ windowWidth: 408, windowHeight: 480, screenShape: 'rect', model: 'FIT 5 Pro' }); };
Layout.init(function () {});
storageData.sn_prefs = '1|0|-1|0';
storageData.sn_go = 'new';
let game = instantiatePage('entry/src/main/js/MainAbility/pages/game/game.js');
game.onInit();
equal('FIT game ready', game.ready, true);
equal('FIT game bg plain board', game.bgSrc, '/common/f_blank.png');
equal('FIT game initial HUD', game.scoreText + '|' + game.topScore + '|' + game.bestText, '0|分数 0|最高 0');
equal('FIT game classic mode text', game.modeText, '经典 · 速度 1');
test('FIT game initial sprites: 6 snake + food', game.sprites.length === 7);
equal('FIT game head sprite last', game.sprites[game.sprites.length - 1].src, '/common/f_s30.png');
equal('FIT game head sprite size 27', game.sprites[game.sprites.length - 1].size, 27);
const fitFood = game.sprites.filter(function (s) { return s.src === '/common/f_i42.png'; })[0];
equal('FIT game food sprite', fitFood && fitFood.src, '/common/f_i42.png');
equal('FIT game food size 24', fitFood && fitFood.size, 24);
equal('FIT game no tongue button in classic', game.isExtreme, false);

/* 四边点击转向：touchstart + click 双通道去重、两步预排、不触发整页重绘 */
const fitInitialSprites = game.sprites;
test('FIT game exposes four edge tap handlers', ['onTapUp', 'onTapDown', 'onTapLeft', 'onTapRight'].every(function (k) { return typeof game[k] === 'function'; }));
game.onTapUp();
test('FIT tap up queues up turn', game._st.nextDir === Snake.U && game._st.nextDir2 === 0);
test('FIT tap turn does not rebuild sprites (fast response)', game.sprites === fitInitialSprites);
game.onTapUp();
test('FIT duplicate tap ignored (touchstart+click dedupe)', game._st.nextDir === Snake.U && game._st.nextDir2 === 0);
game.onTapRight();
test('FIT second quick tap queued', game._st.nextDir === Snake.U && game._st.nextDir2 === Snake.R);
game.onTapDown();
test('FIT third tap rejected while queue full', game._st.nextDir === Snake.U && game._st.nextDir2 === Snake.R);
game._st.nextDir = 0;
game._st.nextDir2 = 0;

for (let i = 0; i < 10; i += 1) { game.onTimerTick(); }
equal('FIT game after 10 ticks: head moved', game._st.snake[0].x, 11);
equal('FIT game head sprite position after move', game.sprites[game.sprites.length - 1].left, 15 + 11 * 18 - 4);
equal('FIT game HUD score unchanged', game.scoreText, '0');
game.onPauseTap();
equal('FIT game pause overlay visible', game.showPause, true);
test('FIT game pause writes save', typeof storageData.sn_save === 'string' && storageData.sn_save.length > 0 && storageData.sn_save.length < 124);
test('FIT game pause subtitle', game.pauseSub.indexOf('经典 · 速度 1') === 0);
equal('FIT game paused tick is ignored', (function () { const x = game._st.snake[0].x; game.onTimerTick(); return game._st.snake[0].x === x; })(), true);
game.onTapLeft();
test('FIT game paused tap turn ignored', game._st.nextDir === 0 && game._st.nextDir2 === 0);
game.onResume();
equal('FIT game resume hides overlay', game.showPause, false);
game.stopTimer();
game.onBackHome();
equal('FIT game back home navigates', routerHistory[routerHistory.length - 1], 'pages/index/index');
test('FIT game back home keeps save for resume', storageData.sn_save.indexOf('S1|') === 0);

/* 继续存档进入 */
storageData.sn_go = 'resume';
game = instantiatePage('entry/src/main/js/MainAbility/pages/game/game.js');
game.onInit();
equal('resume restores head x=11', game._st.snake[0].x, 11);
equal('resume status running', game._st.status, 'running');

/* 游戏结束 / 新纪录 / 重开 */
game._st.score = 5;
setFakeSnake(game._st, [[5, 5, Snake.U], [5, 6, Snake.U], [4, 6, Snake.L], [4, 5, Snake.L], [4, 4, Snake.U]], Snake.L);
game._st.moveEvery = 1;
game._st.ticks = 0;
game.onTimerTick();
equal('FIT game dead shows over overlay', game.showOver, true);
test('FIT game over subtitle mentions score', game.overSub.indexOf('得分 5') === 0);
equal('FIT game new record flag', game.overNewRecord, true);
equal('FIT game scores persisted classic/len', storageData.sn_scores, '5,5,0,0');
equal('FIT game dead clears save', storageData.sn_save, '');
equal('FIT game best HUD updated', game.bestText, '最高 5');
game.onRestart();
equal('FIT game restart resets overlay/status/score', game.showOver + '|' + game._st.status + '|' + game._st.score, 'false|running|0');
game.stopTimer();
game.onCardBack = null;
game.onBackHome();
game.clearBanner();

/* FIT 极限 + 舌头 */
storageData.sn_prefs = '1|1|-1|3';
storageData.sn_go = 'new';
storageData.sn_save = '';
game = instantiatePage('entry/src/main/js/MainAbility/pages/game/game.js');
game.onInit();
equal('extreme game flag + bg', game.isExtreme + '|' + game.bgSrc, 'true|/common/f_blank.png');
equal('extreme game HUD mode text', game.modeText, '极限 · 第 1 关');
equal('extreme tongue button shown', game.isExtreme, true);
game.onTongue();
test('tongue tap emits banner', game.bannerText.indexOf('伸出舌头') >= 0);
equal('banner visibility flag set', game.hasBanner, true);
const tongueSprite = game.sprites.filter(function (s) { return s.src.indexOf('tongue_') >= 0; })[0];
test('tongue sprite rendered in front of head', !!tongueSprite && tongueSprite.size === 33 && tongueSprite.src === '/common/tongue_r.png');
game.clearBanner();
equal('banner visibility flag cleared', game.hasBanner, false);
game.stopTimer();

/* FIT 道具/效果 HUD/背景/障碍渲染（直接注入状态避免依赖随机） */
game._st.maze = 2;
game._st.effect = { id: 4, steps: 30, sub: 0, tele: 0 };
game._st.obstacles = [{ x: 2, y: 2, k: 3, cells: [] }];
game.renderAll();
equal('maze 2 background', game.bgSrc, '/common/f_bg2.png');
equal('effect 4 HUD icon/text', game.hasFx + '|' + game.fxIcon + '|' + game.fxText, 'true|/common/fx_4.png|路障中');
equal('obstacle block rendered', game.blocks.length + '|' + game.blocks[0].src + '|' + game.blocks[0].left + ',' + game.blocks[0].top + '|' + game.blocks[0].size,
  '1|/common/f_k3.png|51,100|54');
game._st.effect = { id: 10, steps: 5, sub: 0, tele: 0 };
game._st.dark = true;
game.renderAll();
equal('lights off flag', game.lightsOff, true);
game._st.effect = null;
game._st.dark = false;
game._st.bonus = { x: 3, y: 3, type: 7, fa: 30, anim: 1 };
game._st.exit = { x: 5, y: 5 };
game._st.items = [{ x: 6, y: 6, type: 2, t: 20, anim: 0 }];
game.renderAll();
test('item bonus exit sprites rendered',
  game.sprites.some(function (s) { return s.src === '/common/f_i58.png' && s.size === 24; }) &&
  game.sprites.some(function (s) { return s.src === '/common/f_i57.png' && s.size === 30; }) &&
  game.sprites.some(function (s) { return /f_i5[3-6]\.png$/.test(s.src) && s.size === 24; }));
equal('cleanup storage', true, true);

/* ---------------- 页面：ROUND 游戏页 ---------------- */
clearStorage();
Layout._reset();
storageData.sn_prefs = '1|0|4|2';
storageData.sn_go = 'new';
let gameR = instantiatePage('entry/src/main/js/MainAbility/pages/game_r/game_r.js');
gameR.onInit();
equal('ROUND game ready', gameR.ready, true);
equal('ROUND game geometry prefix', gameR._g.round + '|' + gameR._g.prefix, 'true|r');
equal('ROUND game head sprite', gameR.sprites[gameR.sprites.length - 1].src + '|' + gameR.sprites[gameR.sprites.length - 1].size, '/common/r_s30.png|24');
const roundFood = gameR.sprites.filter(function (s) { return s.src === '/common/r_i42.png'; })[0];
equal('ROUND game food sprite', roundFood && (roundFood.src + '|' + roundFood.size), '/common/r_i42.png|21');
equal('ROUND game bg maze 4', gameR.bgSrc, '/common/r_bg4.png');
for (let i = 0; i < 16; i += 1) { gameR.onTimerTick(); }
equal('ROUND game speed2 (moveEvery8) moved twice after 16 ticks', gameR._st.snake[0].x, 12);
equal('ROUND game head sprite position', gameR.sprites[gameR.sprites.length - 1].left, 65 + 12 * 16 - 4);
gameR.stopTimer();
test('ROUND game exposes four edge tap handlers', ['onTapUp', 'onTapDown', 'onTapLeft', 'onTapRight'].every(function (k) { return typeof gameR[k] === 'function'; }));
gameR.onTapDown();
test('ROUND tap down queues down turn', gameR._st.nextDir === Snake.D && gameR._st.nextDir2 === 0);
gameR._st.nextDir = 0;
gameR.onBackHome();
equal('ROUND game back home targets round home', routerHistory[routerHistory.length - 1], 'pages/index_r/index_r');
gameR.clearBanner();
clearStorage();

/* ---------------- 自调度循环 / 平滑插值 / 影子缓存 ---------------- */
clearStorage();
Layout._reset();
deviceHandler = function (options) { options.success({ windowWidth: 408, windowHeight: 480, screenShape: 'rect', model: 'FIT 5 Pro' }); };
Layout.init(function () {});
storageData.sn_prefs = '1|0|-1|0';
storageData.sn_go = 'new';
const perfGame = instantiatePage('entry/src/main/js/MainAbility/pages/game/game.js');
perfGame.onInit();
const perfHeadStart = 15 + 10 * 18 - 4;
const perfHeadEnd = 15 + 11 * 18 - 4;
perfGame.onFrame(1000);
test('first frame primes clock without moving', perfGame._st.snake[0].x === 10 && perfGame._anim === null);
for (let i = 1; i <= 10; i += 1) { perfGame.onFrame(1000 + 66 * i); }
equal('framed ticks move snake after 10 ticks', perfGame._st.snake[0].x, 11);
test('move starts animation snapshot from previous head',
  !!perfGame._anim && perfGame._anim.from[0].x === 10 && perfGame._anim.start === 1660 && perfGame._anim.dur === 660);
equal('animation p=0 keeps head at old cell', perfGame.sprites[perfGame.sprites.length - 1].left, perfHeadStart);
perfGame.onFrame(1693);
equal('animation mid-frame head interpolated 1px', perfGame.sprites[perfGame.sprites.length - 1].left, perfHeadStart + 1);
equal('logical head already at new cell', perfGame._st.snake[0].x, 11);
test('animation still active mid-move', !!perfGame._anim && perfGame._anim.from[0].x === 10);
perfGame.renderSpritesAt(1660 + 660);
equal('animation end reaches final cell', perfGame.sprites[perfGame.sprites.length - 1].left, perfHeadEnd);
equal('animation cleared when finished', perfGame._anim, null);
const perfSpritesRef = perfGame.sprites;
perfGame.renderAll();
test('unchanged renderAll reuses sprite array (shadow cache)', perfGame.sprites === perfSpritesRef);
perfGame._set('scoreText', perfGame.scoreText);
test('shadow cache records scalar value', perfGame._shadow.scoreText === perfGame.scoreText);
perfGame._tk = Date.now() - 10;
const waitShort = perfGame._wait();
test('wait compensates elapsed work toward 33ms step', waitShort >= 18 && waitShort <= 27);
perfGame._tk = Date.now() - 100;
equal('wait clamps to zero when frame overran', perfGame._wait(), 0);
perfGame._active = true;
perfGame._gone = false;
perfGame.startTimer();
test('startTimer schedules self-driven loop', !!perfGame._loop);
perfGame.stopTimer();
equal('stopTimer clears pending loop', perfGame._loop, 0);
perfGame._active = true;
perfGame._loop = 999999;
perfGame.onHide();
test('onHide stops loop and clears active flag', perfGame._loop === 0 && perfGame._active === false);
perfGame._active = true;
perfGame.onDestroy();
test('onDestroy marks gone and stops loop', perfGame._gone === true && perfGame._loop === 0);
perfGame.clearBanner();
clearStorage();

/* ---------------- HML / CSS / 资源完整性 ---------------- */
function readText(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
['pages/index/index', 'pages/index_r/index_r', 'pages/game/game', 'pages/game_r/game_r'].forEach(function (p) {
  ['.js', '.hml', '.css'].forEach(function (ext) {
    test('page file exists ' + p + ext, fs.existsSync(path.join(ROOT, 'entry/src/main/js/MainAbility', p + ext)));
  });
});
const homeHml = readText('entry/src/main/js/MainAbility/pages/index/index.hml');
test('home HML has hero title 贪吃蛇EX2', homeHml.indexOf('贪吃蛇EX2') >= 0 && homeHml.indexOf('轻鸿贪吃蛇') < 0);
test('home HML has four view states', ['showHome', 'showSettings', 'showScores', 'showHelp'].every(function (k) { return homeHml.indexOf('{{' + k + '}}') >= 0; }));
test('home HML binds computed card geometry', homeHml.indexOf('left: {{item.x}}px; width: {{item.w}}px;') >= 0);
const roundHomeHml = readText('entry/src/main/js/MainAbility/pages/index_r/index_r.hml');
test('round home HML has hero title 贪吃蛇EX2', roundHomeHml.indexOf('贪吃蛇EX2') >= 0 && roundHomeHml.indexOf('轻鸿贪吃蛇') < 0);
const gameHml = readText('entry/src/main/js/MainAbility/pages/game/game.hml');
test('game HML has board/blocks/sprites/dark', ['board-bg', 'blocks', 'sprites', 'dark-cover'].every(function (k) { return gameHml.indexOf(k) >= 0; }));
test('game HML title is 贪吃蛇EX2', gameHml.indexOf('贪吃蛇EX2') >= 0 && gameHml.indexOf('轻鸿') < 0);
test('game HML has pause and over overlays', ['showPause', 'showOver', 'onResume', 'onRestart', 'onBackHome', 'onPauseTap', 'onTongue'].every(function (k) { return gameHml.indexOf(k) >= 0; }));
test('game HML banner switched by boolean flag', gameHml.indexOf('if="{{hasBanner}}"') >= 0 && gameHml.indexOf('{{bannerText}}') >= 0 && gameHml.indexOf('if="{{bannerText}}"') < 0);
test('game HML removed legacy swipe/touch gesture handlers',
  gameHml.indexOf('onswipe') < 0 && gameHml.indexOf('onSwipe') < 0 && gameHml.indexOf('onTouchStart') < 0 && gameHml.indexOf('onTouchEnd') < 0);
const edgeDefs = [
  ['edge-top', 'onTapUp'],
  ['edge-bottom', 'onTapDown'],
  ['edge-left', 'onTapLeft'],
  ['edge-right', 'onTapRight']
];
test('game HML has four edge tap zones with touchstart+click',
  edgeDefs.every(function (e) {
    return gameHml.indexOf('<div class="edge ' + e[0] + '" ontouchstart="' + e[1] + '" onclick="' + e[1] + '"></div>') >= 0;
  }));
test('game HML edge zones sit above sprites and below buttons/overlays',
  gameHml.indexOf('edge edge-top') > gameHml.indexOf('class="sprites"') &&
  gameHml.indexOf('edge edge-top') < gameHml.indexOf('class="pause-btn"') &&
  gameHml.indexOf('edge edge-top') < gameHml.indexOf('class="tongue-btn"') &&
  gameHml.indexOf('class="pause-btn"') < gameHml.indexOf('if="{{showPause}}"') &&
  gameHml.indexOf('class="tongue-btn"') < gameHml.indexOf('if="{{showPause}}"'));
test('round game HML identical structure', readText('entry/src/main/js/MainAbility/pages/game_r/game_r.hml') === gameHml);
const fitCss = readText('entry/src/main/js/MainAbility/pages/game/game.css');
test('FIT CSS board at 15,64 378x324', fitCss.indexOf('left: 15px; top: 64px; width: 378px; height: 324px;') >= 0);
test('FIT CSS four edge tap zones geometry',
  fitCss.indexOf('.edge-top { left: 0px; top: 0px; width: 408px; height: 64px; }') >= 0 &&
  fitCss.indexOf('.edge-bottom { left: 0px; top: 388px; width: 408px; height: 92px; }') >= 0 &&
  fitCss.indexOf('.edge-left { left: 0px; top: 64px; width: 64px; height: 324px; }') >= 0 &&
  fitCss.indexOf('.edge-right { left: 344px; top: 64px; width: 64px; height: 324px; }') >= 0);
const roundCss = readText('entry/src/main/js/MainAbility/pages/game_r/game_r.css');
test('ROUND CSS board at 65,82 336x288', roundCss.indexOf('left: 65px; top: 82px; width: 336px; height: 288px;') >= 0);
test('ROUND CSS four edge tap zones geometry',
  roundCss.indexOf('.edge-top { left: 0px; top: 0px; width: 466px; height: 82px; }') >= 0 &&
  roundCss.indexOf('.edge-bottom { left: 0px; top: 370px; width: 466px; height: 96px; }') >= 0 &&
  roundCss.indexOf('.edge-left { left: 0px; top: 82px; width: 90px; height: 288px; }') >= 0 &&
  roundCss.indexOf('.edge-right { left: 376px; top: 82px; width: 90px; height: 288px; }') >= 0);
equal('help page 2 renamed to edge tap control', Content.HELP[1].title, '边缘点击');
test('help page 2 describes four-edge tapping and no swipe text',
  Content.HELP[1].lines.join('').indexOf('四边区域点击') >= 0 &&
  Content.HELP[1].lines.join('').indexOf('快速连点两下') >= 0 &&
  Content.HELP[1].lines.join('').indexOf('滑动') < 0);

/* 独立品牌与包信息 */
const appMeta = readText('AppScope/app.json5');
test('app metadata is independent 贪吃蛇EX2 1.1.0(1100)',
  appMeta.indexOf('"bundleName": "com.tunshu.snakeex2"') >= 0 &&
  appMeta.indexOf('"vendor": "tunshu"') >= 0 &&
  appMeta.indexOf('"versionCode": 1100') >= 0 &&
  appMeta.indexOf('"versionName": "1.1.0"') >= 0);
const cfgText = readText('entry/src/main/config.json');
test('config bundle/vendor/version align without liteharmony',
  cfgText.indexOf('"bundleName": "com.tunshu.snakeex2"') >= 0 &&
  cfgText.indexOf('"vendor": "tunshu"') >= 0 &&
  cfgText.indexOf('"code": 1100') >= 0 &&
  cfgText.indexOf('"name": "1.1.0"') >= 0 &&
  cfgText.indexOf('liteharmony') < 0);
const entryStrings = readText('entry/src/main/resources/base/element/string.json');
const appStrings = readText('AppScope/res/element/string.json');
test('entry labels are 贪吃蛇EX2 with no old brand',
  entryStrings.indexOf('"value": "贪吃蛇EX2"') >= 0 &&
  entryStrings.indexOf('轻鸿') < 0);
test('app scope label is 贪吃蛇EX2', appStrings.indexOf('"value": "贪吃蛇EX2"') >= 0 && appStrings.indexOf('轻鸿') < 0);
const fitHomeCss = readText('entry/src/main/js/MainAbility/pages/index/index.css');
test('FIT home CSS 408x480', fitHomeCss.indexOf('width: 408px; height: 480px;') >= 0);
const roundHomeCss = readText('entry/src/main/js/MainAbility/pages/index_r/index_r.css');
test('ROUND home CSS 466x466', roundHomeCss.indexOf('width: 466px; height: 466px;') >= 0);

const requiredAssets = ['hero.png', 'trophy.png', 'ic_star.png', 'ic_seed.png', 'ic_gear.png', 'ic_back.png', 'ic_pause.png', 'ic_play.png', 'ic_leaf.png', 'tongue_r.png', 'tongue_d.png', 'tongue_l.png', 'tongue_u.png'];
for (let i = 0; i < 8; i += 1) { requiredAssets.push('help_' + i + '.png'); }
for (let i = 1; i <= 10; i += 1) { requiredAssets.push('fx_' + i + '.png'); }
['f', 'r'].forEach(function (p) {
  requiredAssets.push(p + '_bgm.png', p + '_blank.png');
  for (let i = 0; i <= 4; i += 1) { requiredAssets.push(p + '_bg' + i + '.png', p + '_k' + i + '.png'); }
  for (let i = 5; i <= 8; i += 1) { requiredAssets.push(p + '_k' + i + '.png'); }
  for (let i = 0; i <= 35; i += 1) { requiredAssets.push(p + '_s' + (i < 10 ? '0' + i : i) + '.png'); }
  for (let i = 42; i <= 58; i += 1) { requiredAssets.push(p + '_i' + i + '.png'); }
});
const missingAssets = requiredAssets.filter(function (n) { return !fs.existsSync(path.join(COMMON, n)); });
test('all required assets present (' + requiredAssets.length + ')', missingAssets.length === 0);
if (missingAssets.length) { console.error('missing: ' + missingAssets.join(',')); }

console.log('\nSMOKE RESULT: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) {
  process.exit(1);
}
