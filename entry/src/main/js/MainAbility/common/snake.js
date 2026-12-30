/**
 * 贪吃蛇EX2 · 规则引擎（纯 ES5，零正则字面量，可在 Node 中直接测试）
 *
 * 规则还原自原版 Snake EX2（b.java）：
 *  - 21×18 格，边界可穿行（隧道），迷宫墙按格阻挡；初始蛇长 6、头朝右（10,9）
 *  - 每次移动间隔 66ms × moveEvery；基础 moveEvery = 10 - 难度(0..8)
 *  - 方向编码沿用原版：1=上 2=左 4=下 8=右；禁止 180° 掉头
 *  - 吃食物 +（难度+1）分并增长 1 节（下一步生效，尾部高亮）
 *  - 奖励每 2 步倒计时 1，吃下得到剩余分值并增长；极限模式会移动
 *  - 极限模式：4 个道具槽、每 2 步倒计时，吃食物后每空槽 1/16 生成随机道具，
 *    吃到后立即生效（1 加速 2 减速 3 穿墙 4 造障碍(失败变加速) 5 奖励+24 6 缩短
 *    7 增长 8 吞墙 9 食物传送 10 熄灯）；舌头可隔墙吃掉正前方一格的食物/奖励/道具
 *  - 极限模式过关：得分 > z + 难度×10 + 关卡×20 时出现出口，吃出口后逐节缩短过关，
 *    进入下一张迷宫（-1→0→1→2→3→4 循环），保留分数
 */
var COLS = 21;
var ROWS = 18;
var U = 1;
var L = 2;
var D = 4;
var R = 8;
var EXTREME_MAZES = [-1, 0, 1, 2, 3, 4];
var MAZE_NAMES = ['方盒形', '隧道形', '螺旋形', '路障形', '弯曲形'];
var EFFECT_NAMES = ['', '加速', '减速', '穿墙', '路障', '奖励加成', '缩短', '增长', '吞墙', '传送食物', '熄灯'];
var BONUS_START = [0, 43, 44, 45, 47, 49, 51, 53];
var BONUS_COUNT = [0, 1, 1, 2, 2, 2, 2, 4];
var ITEM_NAMES = ['', '加速', '减速', '穿墙', '路障', '奖励+24', '缩短', '增长', '吞墙', '食物传送', '熄灯'];

var MAZE_ROWS = [
  [
    '755555555555555555558',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '200000000000000000002',
    '95555555555555555555a'
  ],
  [
    '760000000000000000048',
    '300000000000000000003',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '000004555555555600000',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '000004555555555600000',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '100000000000000000001',
    '96000000000000000004a'
  ],
  [
    '000000000000002000000',
    '000000000000002000000',
    '000000000000002000000',
    '000000000000002000000',
    '000000000000002000000',
    '555555555600002000000',
    '000000000000002000000',
    '000000000000003000000',
    '000000000000000000000',
    '000000000000000000000',
    '000000100000000000000',
    '000000200000000000000',
    '000000200004555555555',
    '000000200000000000000',
    '000000200000000000000',
    '000000200000000000000',
    '000000200000000000000',
    '000000200000000000000'
  ],
  [
    '755555555555555555558',
    '200000000000000000002',
    '200000000000000000002',
    '200001000000000100002',
    '200002000000000200002',
    '200002045555560200002',
    '300002000000000200003',
    '000003000000000300000',
    '000000000000000000000',
    '000000000000000000000',
    '000001000000000100000',
    '100002000000000200001',
    '200002045555560200002',
    '200002000000000200002',
    '200003000000000300002',
    '200000000000000000002',
    '200000000000000000002',
    '95555555555555555555a'
  ],
  [
    '7600045b5555555555555',
    '200000020000000000000',
    '300000020000000000000',
    '000000020000000000000',
    '000000020000000000000',
    '000000020000000000000',
    '000000020000000000000',
    '5555555a0045555555555',
    '000000000000000000000',
    '000000000000000000000',
    '000000000000000000000',
    '55555555555b555555555',
    '000000000002000000000',
    '000000000002000000000',
    '000000000002000000000',
    '000000000002000000000',
    '000000000002000000000',
    '000000000002000000000'
  ]
];

/* 3×3 障碍图案（原版 ua） */
var UA = [
  [0, 0, 0, 4, 5, 6, 0, 0, 0],
  [0, 1, 0, 0, 2, 0, 0, 3, 0],
  [0, 0, 0, 0, 7, 6, 0, 3, 0],
  [0, 1, 0, 4, 10, 0, 0, 0, 0],
  [0, 1, 0, 4, 15, 6, 0, 3, 0],
  [0, 4, 8, 0, 0, 2, 0, 4, 10],
  [0, 1, 0, 0, 2, 0, 4, 12, 6],
  [1, 0, 1, 9, 5, 10, 0, 0, 0],
  [0, 7, 6, 0, 2, 0, 4, 10, 0]
];

function clampInt(v, lo, hi, fb) {
  var n = parseInt(v, 10);
  if (isNaN(n)) {
    return fb;
  }
  if (n < lo) {
    return lo;
  }
  if (n > hi) {
    return hi;
  }
  return n;
}

function makeRng(seed) {
  if (typeof seed === 'function') {
    return seed;
  }
  var s = 123456789;
  if (typeof seed === 'number' && isFinite(seed)) {
    s = Math.floor(Math.abs(seed)) + 1;
  } else {
    s = (Date.now() % 2147483647) + 1;
  }
  return function () {
    s = (s * 1103515245 + 12345) % 2147483648;
    if (s < 0) {
      s = s + 2147483648;
    }
    return s;
  };
}

function rnd(st, n) {
  var v = Math.floor(Math.abs(st.rng()) % n);
  return v;
}

function delta(dir) {
  if (dir === U) {
    return { x: 0, y: -1 };
  }
  if (dir === D) {
    return { x: 0, y: 1 };
  }
  if (dir === L) {
    return { x: -1, y: 0 };
  }
  return { x: 1, y: 0 };
}

function opposite(dir) {
  if (dir === U) {
    return D;
  }
  if (dir === D) {
    return U;
  }
  if (dir === L) {
    return R;
  }
  return L;
}

function wrapX(x) {
  if (x < 0) {
    return x + COLS;
  }
  if (x >= COLS) {
    return x - COLS;
  }
  return x;
}

function wrapY(y) {
  if (y < 0) {
    return y + ROWS;
  }
  if (y >= ROWS) {
    return y - ROWS;
  }
  return y;
}

function buildWalls(maze) {
  var out = [];
  var y;
  var x;
  for (y = 0; y < ROWS; y += 1) {
    for (x = 0; x < COLS; x += 1) {
      out.push(0);
    }
  }
  if (maze >= 0 && maze < MAZE_ROWS.length) {
    var rows = MAZE_ROWS[maze];
    for (y = 0; y < ROWS; y += 1) {
      var row = rows[y];
      for (x = 0; x < COLS; x += 1) {
        out[y * COLS + x] = parseInt(row.charAt(x), 16);
      }
    }
  }
  return out;
}

function cellHasSnake(st, x, y) {
  var i;
  for (i = 0; i < st.snake.length; i += 1) {
    if (st.snake[i].x === x && st.snake[i].y === y) {
      return true;
    }
  }
  return false;
}

function cellHasItem(st, x, y) {
  var i;
  for (i = 0; i < st.items.length; i += 1) {
    if (st.items[i].x === x && st.items[i].y === y) {
      return true;
    }
  }
  return false;
}

/* 随机空格：优先使用原版的内圈范围 x 2..18、y 2..15，失败后再全盘扫描 */
function findFreeCell(st, avoidExit) {
  var tries;
  var x;
  var y;
  for (tries = 0; tries < 20; tries += 1) {
    x = 2 + rnd(st, 17);
    y = 2 + rnd(st, 14);
    if (isFreeCell(st, x, y, avoidExit)) {
      return { x: x, y: y };
    }
  }
  for (y = 0; y < ROWS; y += 1) {
    for (x = 0; x < COLS; x += 1) {
      if (isFreeCell(st, x, y, avoidExit)) {
        return { x: x, y: y };
      }
    }
  }
  return null;
}

function isFreeCell(st, x, y, avoidExit) {
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) {
    return false;
  }
  if (st.walls[y * COLS + x] !== 0) {
    return false;
  }
  if (cellHasSnake(st, x, y)) {
    return false;
  }
  if (st.food && st.food.x === x && st.food.y === y) {
    return false;
  }
  if (st.bonus && st.bonus.x === x && st.bonus.y === y) {
    return false;
  }
  if (cellHasItem(st, x, y)) {
    return false;
  }
  if (st.exit && st.exit.x === x && st.exit.y === y) {
    return false;
  }
  return true;
}

/* 原版食物规则：列 2..18、行 2..16，避开旧食物所在行列、奖励、出口、道具与墙，8 次失败后从 (2,2) 扫描 */
function placeFood(st, old) {
  var tries;
  var x;
  var y;
  var i;
  st.food = null;
  for (tries = 0; tries < 8; tries += 1) {
    x = 2 + rnd(st, 17);
    y = 2 + rnd(st, 15);
    if (old && (x === old.x || y === old.y)) {
      continue;
    }
    if (isFreeCell(st, x, y, false)) {
      st.food = { x: x, y: y };
      return st.food;
    }
  }
  var cols = [];
  for (i = 0; i < 17; i += 1) {
    cols.push(i + 2);
  }
  /* 先按原版从 (2,2) 起扫描；旧食物的行列约束仅用于随机阶段 */
  for (y = 2; y <= 16; y += 1) {
    for (x = 2; x <= 18; x += 1) {
      if (isFreeCell(st, x, y, false)) {
        st.food = { x: x, y: y };
        return st.food;
      }
    }
  }
  var all = findFreeCell(st, true);
  if (all) {
    st.food = all;
  }
  return st.food;
}

function resetSnake(st) {
  var list = [];
  var i;
  for (i = 0; i < 6; i += 1) {
    list.push({ x: 10 - i, y: 9, dir: R, fresh: false });
  }
  st.snake = list;
  st.nextDir = 0;
  st.nextDir2 = 0;
  st.grow = 0;
  st.tongue = 0;
  st.eatFlash = 0;
}

function resetCommon(st) {
  st.walls = st.baseWalls.slice();
  st.obstacles = [];
  st.effect = null;
  st.dark = false;
  st.moveEvery = st.baseEvery;
  st.bonus = null;
  st.items = [];
  st.exit = null;
  st.food = null;
  st.moves = 0;
  st.ticks = 0;
  st.exitTicks = 0;
  resetSnake(st);
  placeFood(st, null);
  if (st.mode === 1 && st.level === 1 && st.score === 0) {
    /* first level starts with no exit; nothing extra */
  }
}

function create(mode, maze, speed, rng, forExtreme) {
  var st = {};
  st.mode = mode === 1 ? 1 : 0;
  st.speed = clampInt(speed, 0, 8, 0);
  st.level = 1;
  st.z = 0;
  st.score = 0;
  st.rng = makeRng(rng);
  if (st.mode === 1) {
    st.maze = -1;
  } else {
    st.maze = clampInt(maze, -1, 4, -1);
  }
  st.baseWalls = buildWalls(st.maze);
  st.baseEvery = 10 - st.speed;
  st.status = 'running';
  st.snake = [];
  st.items = [];
  st.obstacles = [];
  st.rng = st.rng;
  resetCommon(st);
  return st;
}

function cloneState(st) {
  return unpack(pack(st) || '', st && st.rng ? st.rng : 1) || st;
}

function newRun(st) {
  st.level = 1;
  st.z = 0;
  st.score = 0;
  if (st.mode === 1) {
    st.maze = -1;
  }
  st.baseWalls = buildWalls(st.maze);
  st.status = 'running';
  resetCommon(st);
  return st;
}

function spawnBonus(st, res) {
  var cell = findFreeCell(st, true);
  if (!cell) {
    return;
  }
  var b = {};
  b.x = cell.x;
  b.y = cell.y;
  b.type = 1 + rnd(st, 7);
  b.fa = 25 + rnd(st, 50);
  b.anim = 0;
  var dirs = [U, R, D, L];
  b.dir = dirs[rnd(st, 4)];
  if (st.effect && st.effect.id === 5) {
    b.fa += 24;
    st.effect.sub -= 1;
    if (st.effect.sub <= 0) {
      clearEffect(st, res);
    }
  }
  st.bonus = b;
  if (res) {
    res.events.push('bonus_spawn');
  }
}

function clearEffect(st, res) {
  var ef = st.effect;
  if (!ef) {
    return;
  }
  if (ef.id === 1 || ef.id === 2) {
    st.moveEvery = st.baseEvery;
  } else if (ef.id === 4) {
    st.walls = st.baseWalls.slice();
    st.obstacles = [];
  } else if (ef.id === 8) {
    st.walls = st.baseWalls.slice();
    if (!st.food) {
      placeFood(st, null);
    }
  } else if (ef.id === 10) {
    st.dark = false;
  }
  st.effect = null;
  if (res) {
    res.events.push('effect_end');
  }
}

function applyEffect(st, id, res) {
  if (id < 1 || id > 10) {
    return;
  }
  clearEffect(st, res);
  var ef = { id: id, steps: 0, sub: 0, tele: 0 };
  if (id === 1) {
    ef.steps = 25 + rnd(st, 50);
    st.moveEvery = st.baseEvery - 2;
    if (st.moveEvery < 1) {
      st.moveEvery = 1;
    }
  } else if (id === 2) {
    ef.steps = 25 + rnd(st, 50);
    st.moveEvery = st.baseEvery + 2;
    if (st.moveEvery > 10) {
      st.moveEvery = 10;
    }
  } else if (id === 3) {
    ef.steps = 25 + rnd(st, 50);
  } else if (id === 4) {
    var placed = false;
    var tries;
    var tx;
    var ty;
    var k;
    var dx;
    var dy;
    var ok;
    for (tries = 0; tries < 5 && !placed; tries += 1) {
      k = rnd(st, 9);
      tx = 2 + rnd(st, 16);
      ty = 2 + rnd(st, 13);
      ok = true;
      for (dy = 0; dy < 3 && ok; dy += 1) {
        for (dx = 0; dx < 3; dx += 1) {
          if (UA[k][dy * 3 + dx] !== 0) {
            var cx = tx + dx;
            var cy = ty + dy;
            if (!isFreeCell(st, cx, cy, true)) {
              ok = false;
              break;
            }
          }
        }
      }
      if (ok) {
        var cells = [];
        for (dy = 0; dy < 3; dy += 1) {
          for (dx = 0; dx < 3; dx += 1) {
            var v = UA[k][dy * 3 + dx];
            if (v !== 0) {
              st.walls[(ty + dy) * COLS + (tx + dx)] = v;
              cells.push({ x: tx + dx, y: ty + dy });
            }
          }
        }
        st.obstacles.push({ x: tx, y: ty, k: k, cells: cells });
        ef.steps = 25 + rnd(st, 50);
        ef.tx = tx;
        ef.ty = ty;
        ef.k = k;
        placed = true;
      }
    }
    if (!placed) {
      /* 原版 B() 失败时进入 case 1：变成加速效果 */
      ef.id = 1;
      ef.steps = 25 + rnd(st, 50);
      st.moveEvery = st.baseEvery - 2;
      if (st.moveEvery < 1) {
        st.moveEvery = 1;
      }
      st.effect = ef;
      if (res) {
        res.events.push('effect_start');
        res.events.push('obstacle_fail');
      }
      return;
    }
  } else if (id === 5) {
    ef.steps = 3;
    ef.sub = 3;
  } else if (id === 6) {
    ef.steps = 3;
  } else if (id === 7) {
    ef.steps = 3;
  } else if (id === 8) {
    ef.steps = 30;
    st.bonus = null;
    st.items = [];
    st.food = null;
  } else if (id === 9) {
    ef.steps = 50;
    ef.sub = 5;
    ef.tele = 10 + rnd(st, 10);
  } else if (id === 10) {
    ef.steps = 10;
    st.dark = true;
  }
  st.effect = ef;
  if (res) {
    res.events.push('effect_start');
    if (id === 4 && placed) {
      res.events.push('obstacle');
    }
  }
}

function eatFood(st, res) {
  var old = { x: st.food.x, y: st.food.y };
  st.score += st.speed + 1;
  st.grow += 1;
  st.eatFlash = 8;
  st.food = null;
  res.events.push('food');
  var ef = st.effect;
  if (ef && ef.id === 9) {
    ef.sub -= 1;
    if (ef.sub <= 0) {
      clearEffect(st, res);
    } else {
      placeFood(st, old);
      ef.tele = 10 + rnd(st, 10);
    }
  }
  if (!st.food) {
    placeFood(st, old);
  }
  if (!st.bonus && rnd(st, 4) === 0) {
    spawnBonus(st, res);
  }
  if (st.mode === 1) {
    var slot;
    for (slot = 0; slot < 4; slot += 1) {
      if (st.items.length < 4 && rnd(st, 16) === 15) {
        var cell = findFreeCell(st, true);
        if (cell) {
          st.items.push({
            x: cell.x,
            y: cell.y,
            type: 1 + rnd(st, 10),
            t: 25 + rnd(st, 50),
            anim: 0
          });
          res.events.push('item_spawn');
        }
      }
    }
  }
  checkExitSpawn(st, res);
}

function checkExitSpawn(st, res) {
  if (st.mode !== 1 || st.exit) {
    return;
  }
  if (st.effect && st.effect.id === 8) {
    return;
  }
  var need = st.z + st.speed * 10 + st.level * 20;
  if (st.score > need) {
    var cell = findFreeCell(st, false);
    if (cell) {
      st.exit = { x: cell.x, y: cell.y };
      res.events.push('exit');
    }
  }
}

function collectAt(st, x, y, res, allowExit) {
  var ef;
  if (st.food && st.food.x === x && st.food.y === y) {
    eatFood(st, res);
  }
  if (st.bonus && st.bonus.x === x && st.bonus.y === y) {
    st.score += st.bonus.fa;
    st.grow += 1;
    st.bonus = null;
    res.events.push('bonus');
  }
  var i;
  var guard = 0;
  /* 道具效果可能替换整个 items 数组（如吞墙会清空槽位），因此逐次重新查找 */
  while (guard < 8) {
    guard += 1;
    var found = null;
    var foundIdx = -1;
    for (i = 0; i < st.items.length; i += 1) {
      if (st.items[i].x === x && st.items[i].y === y) {
        found = st.items[i];
        foundIdx = i;
        break;
      }
    }
    if (!found) {
      break;
    }
    st.items.splice(foundIdx, 1);
    applyEffect(st, found.type, res);
    res.events.push('item');
  }
  if (allowExit && st.exit && st.exit.x === x && st.exit.y === y) {
    if (st.effect && st.effect.id === 8) {
      return;
    }
    st.exit = null;
    st.status = 'exiting';
    st.exitTicks = 0;
    st.nextDir = 0;
    st.nextDir2 = 0;
    res.events.push('levelclear');
  }
}

function moveBonus(st, res) {
  var b = st.bonus;
  if (!b || b.type === 1 || b.type === 2) {
    return;
  }
  var d = delta(b.dir);
  var nx = wrapX(b.x + d.x);
  var ny = wrapY(b.y + d.y);
  var blocked = false;
  if (st.walls[ny * COLS + nx] !== 0 || cellHasSnake(st, nx, ny) || cellHasItem(st, nx, ny)) {
    blocked = true;
  }
  if (st.food && st.food.x === nx && st.food.y === ny) {
    blocked = true;
  }
  if (st.exit && st.exit.x === nx && st.exit.y === ny) {
    blocked = true;
  }
  if (blocked) {
    var dirs = [U, R, D, L];
    var idx = 0;
    var i;
    for (i = 0; i < 4; i += 1) {
      if (dirs[i] === b.dir) {
        idx = i;
      }
    }
    b.dir = dirs[(idx + 1) % 4];
    return;
  }
  b.x = nx;
  b.y = ny;
  b.anim = (b.anim + 1) % 4;
}

function handleEffectSteps(st, res) {
  var ef = st.effect;
  if (!ef) {
    return;
  }
  if (ef.id === 5) {
    return;
  }
  if (ef.id === 10) {
    ef.steps -= 1;
    if (ef.steps <= 0) {
      clearEffect(st, res);
    } else if (ef.steps % 2 === 0) {
      st.dark = !st.dark;
    }
    return;
  }
  ef.steps -= 1;
  if (ef.steps <= 0) {
    clearEffect(st, res);
  }
}

function tickExit(st) {
  var res = { moved: false, events: [], dirty: false };
  st.exitTicks += 1;
  if (st.exitTicks % 2 === 1) {
    return res;
  }
  res.moved = true;
  res.dirty = true;
  if (st.snake.length > 2) {
    st.snake.pop();
    return res;
  }
  st.level += 1;
  st.z = st.score;
  st.maze = EXTREME_MAZES[(st.level - 1) % EXTREME_MAZES.length];
  st.baseWalls = buildWalls(st.maze);
  st.status = 'running';
  resetCommon(st);
  res.events.push('levelup');
  return res;
}

function tick(st) {
  var res = { moved: false, events: [], dirty: false };
  if (!st) {
    return res;
  }
  if (st.status === 'exiting') {
    return tickExit(st);
  }
  if (st.status !== 'running') {
    return res;
  }
  st.ticks += 1;
  if (st.ticks % st.moveEvery !== 0) {
    return res;
  }
  res.moved = true;
  res.dirty = true;
  st.moves += 1;

  var ef = st.effect;
  var head = st.snake[0];
  var dir = head.dir;
  var q1 = st.nextDir;
  var q2 = st.nextDir2;
  st.nextDir = 0;
  st.nextDir2 = 0;
  if (q1 && q1 !== opposite(dir)) {
    dir = q1;
    if (q2 && q2 !== opposite(dir)) {
      st.nextDir = q2;
    }
  } else if (q2 && q2 !== opposite(dir)) {
    dir = q2;
  }

  /* 效果 6：每步缩短 1 节（原版最多缩到 3 节；若本步同时增长会抵消） */
  if (ef && ef.id === 6 && st.snake.length > 3) {
    st.snake.pop();
  }
  /* 效果 7：每步强制增长 1 节 */
  if (ef && ef.id === 7) {
    st.grow += 1;
  }

  var d = delta(dir);
  var nx = wrapX(head.x + d.x);
  var ny = wrapY(head.y + d.y);

  /* 舌头：出手一次，吃掉正前方一格（可隔墙）上的食物/奖励/道具 */
  if (st.tongue > 0) {
    collectAt(st, nx, ny, res, false);
    st.tongue = 0;
    ef = st.effect;
  }

  var wallVal = st.walls[ny * COLS + nx];
  var passWall = ef && (ef.id === 3 || ef.id === 8);
  var hit = false;
  if (wallVal !== 0 && !passWall) {
    hit = true;
  }
  if (!hit) {
    var i;
    var len = st.snake.length;
    for (i = 0; i < len; i += 1) {
      if (i === len - 1 && st.grow === 0) {
        continue; /* 尾格本步会让出，不算撞到自己 */
      }
      if (st.snake[i].x === nx && st.snake[i].y === ny) {
        hit = true;
        break;
      }
    }
  }
  if (hit) {
    st.status = 'dead';
    res.events.push('dead');
    return res;
  }

  /* 推进身体：增长在吃到的下一步生效，旧头标 fresh 高亮条纹（只亮一步） */
  var ci;
  for (ci = 0; ci < st.snake.length; ci += 1) {
    st.snake[ci].fresh = false;
  }
  if (st.grow > 0) {
    st.grow -= 1;
    st.snake[0].fresh = true;
    st.snake.unshift({ x: nx, y: ny, dir: dir, fresh: false });
  } else {
    st.snake.pop();
    st.snake.unshift({ x: nx, y: ny, dir: dir, fresh: false });
  }
  if (st.eatFlash > 0) {
    st.eatFlash -= 1;
  }

  /* 吞墙状态穿过墙格：每穿一格 +1 分 */
  if (ef && ef.id === 8 && wallVal !== 0) {
    st.score += 1;
    res.events.push('wallbite');
  }

  collectAt(st, nx, ny, res, true);
  if (st.status !== 'running') {
    return res;
  }

  handleEffectSteps(st, res);

  /* 奖励与道具倒计时：每 2 步减 1 */
  if (st.moves % 2 === 0) {
    if (st.bonus) {
      st.bonus.fa -= 1;
      if (st.bonus.fa <= 0) {
        st.bonus = null;
        res.events.push('bonus_expire');
      }
    }
    var j;
    for (j = st.items.length - 1; j >= 0; j -= 1) {
      st.items[j].t -= 1;
      if (st.items[j].t <= 0) {
        st.items.splice(j, 1);
        res.events.push('item_expire');
      }
    }
    if (st.effect && st.effect.id === 9) {
      st.effect.tele -= 1;
      if (st.effect.tele <= 0) {
        placeFood(st, st.food);
        st.effect.tele = 10 + rnd(st, 10);
        res.events.push('teleport');
      }
    }
  }

  /* 极限模式奖励每 3 步移动 1 格（类型 1/2 静止） */
  if (st.mode === 1 && st.moves % 3 === 0) {
    moveBonus(st, res);
  }

  if (st.mode === 1) {
    checkExitSpawn(st, res);
  }
  return res;
}

function turn(st, dir) {
  if (!st || st.status !== 'running') {
    return false;
  }
  if (dir !== U && dir !== L && dir !== D && dir !== R) {
    return false;
  }
  /* 以“当前方向 + 已排队方向”的末态为基准：同向忽略、反向拒绝 */
  var last = st.snake[0].dir;
  if (st.nextDir) {
    last = st.nextDir;
  }
  if (st.nextDir2) {
    last = st.nextDir2;
  }
  if (dir === last || dir === opposite(last)) {
    return false;
  }
  /* 每个移动节拍最多预排两步转向，连点不丢；同一次点击的 touchstart/click 由同向忽略去重 */
  if (!st.nextDir) {
    st.nextDir = dir;
    return true;
  }
  if (!st.nextDir2) {
    st.nextDir2 = dir;
    return true;
  }
  return false;
}

function useTongue(st) {
  if (!st || st.status !== 'running' || st.mode !== 1) {
    return false;
  }
  if (st.tongue > 0) {
    return false;
  }
  st.tongue = 1;
  return true;
}

/* ---------- 原版精灵索引还原 ---------- */

var STRAIGHT_IDX = { 1: 2, 2: 1, 4: 5, 8: 0 };

function bodySprite(ownDir, aheadDir, fresh) {
  var idx = 0;
  var pair = ownDir | aheadDir;
  if ((ownDir & 15) === (aheadDir & 15)) {
    idx = STRAIGHT_IDX[ownDir & 15];
    if (idx === undefined) {
      idx = 0;
    }
  } else if (pair === 3) {
    idx = aheadDir === L ? 7 : 8;
  } else if (pair === 9) {
    idx = aheadDir === R ? 6 : 9;
  } else if (pair === 6) {
    idx = aheadDir === L ? 9 : 6;
  } else if (pair === 12) {
    idx = aheadDir === R ? 8 : 7;
  }
  if (fresh) {
    if (idx === 7) {
      idx = 19;
    } else if (idx === 6) {
      idx = 18;
    } else if (idx === 9) {
      idx = 21;
    } else if (idx === 8) {
      idx = 20;
    } else if (idx === 2) {
      idx = 14;
    } else if (idx === 5) {
      idx = 17;
    } else if (idx === 1) {
      idx = 13;
    } else if (idx === 0) {
      idx = 12;
    }
  }
  return idx;
}

function headSprite(dir, eatFlash) {
  if (dir === U) {
    return eatFlash > 0 ? 32 : 33;
  }
  if (dir === D) {
    return eatFlash > 0 ? 35 : 34;
  }
  if (dir === L) {
    return 31;
  }
  return 30;
}

function tailSprite(dir) {
  if (dir === U) {
    return 26;
  }
  if (dir === D) {
    return 29;
  }
  if (dir === L) {
    return 25;
  }
  return 24;
}

function bonusSprite(b) {
  if (!b) {
    return 42;
  }
  var t = b.type;
  if (t < 1) {
    t = 1;
  }
  if (t > 7) {
    t = 7;
  }
  var cnt = BONUS_COUNT[t];
  var frame = 0;
  if (cnt > 1) {
    frame = (b.anim + (b.frame || 0)) % cnt;
  }
  return BONUS_START[t] + frame;
}

/* ---------- 存档序列化（紧凑、<124 字节） ---------- */

function toB36(n) {
  if (n < 0) {
    n = 0;
  }
  var digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  return digits.charAt(n % 36);
}

function encCell(c) {
  if (!c) {
    return '-';
  }
  return toB36(c.x) + toB36(c.y);
}

function hexDir(dir) {
  if (dir === U) {
    return '1';
  }
  if (dir === L) {
    return '2';
  }
  if (dir === D) {
    return '4';
  }
  return '8';
}

function parseHexDir(ch) {
  if (ch === '1') {
    return U;
  }
  if (ch === '2') {
    return L;
  }
  if (ch === '4') {
    return D;
  }
  return R;
}

function encodeSnake(st) {
  var list = st.snake;
  var out = toB36(list[0].x) + toB36(list[0].y) + hexDir(list[0].dir) + ':';
  if (list.length === 1) {
    return out;
  }
  /* 第 i 步（list[i-1] → list[i]）的方向是 list[i-1].dir */
  var cur = list[0].dir;
  var cnt = 1;
  var i;
  var runs = [];
  for (i = 1; i < list.length - 1; i += 1) {
    var d = list[i].dir;
    if (d === cur) {
      cnt += 1;
    } else {
      runs.push(String(cnt) + hexDir(cur));
      cur = d;
      cnt = 1;
    }
  }
  runs.push(String(cnt) + hexDir(cur));
  return out + runs.join(',');
}

function decodeSnake(str) {
  if (!str || str.length < 4) {
    return null;
  }
  var pos = 0;
  while (pos < str.length && str.charAt(pos) !== ':') {
    pos += 1;
  }
  if (pos < 3 || pos >= str.length) {
    return null;
  }
  var digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  var x = digits.indexOf(str.charAt(0));
  var y = digits.indexOf(str.charAt(1));
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) {
    return null;
  }
  var headDir = parseHexDir(str.charAt(2));
  var list = [{ x: x, y: y, dir: headDir, fresh: false }];
  var tailStr = str.substring(pos + 1);
  if (!tailStr) {
    return list;
  }
  var runs = tailStr.split(',');
  var steps = [];
  var curX = x;
  var curY = y;
  var r;
  var k;
  for (r = 0; r < runs.length; r += 1) {
    var run = runs[r];
    if (run.length < 2) {
      return null;
    }
    var d = parseHexDir(run.charAt(run.length - 1));
    var count = parseInt(run.substring(0, run.length - 1), 10);
    if (isNaN(count) || count < 1 || count > 378) {
      return null;
    }
    var move = delta(d);
    for (k = 0; k < count; k += 1) {
      curX = wrapX(curX - move.x);
      curY = wrapY(curY - move.y);
      list.push({ x: curX, y: curY, dir: d, fresh: false });
      steps.push(d);
      if (list.length > 378) {
        return null;
      }
    }
  }
  /* 还原每节自身的行进方向：list[i].dir = 第 i+1 步（list[i]→list[i-1]）的方向 */
  var i;
  for (i = 0; i < steps.length; i += 1) {
    list[i].dir = steps[i];
  }
  if (list.length > 1) {
    list[list.length - 1].dir = steps[steps.length - 1];
  }
  return list;
}

function pack(st) {
  if (!st || !st.snake || !st.snake.length) {
    return '';
  }
  var parts = [];
  parts.push('S1');
  parts.push(String(st.mode));
  parts.push(String(st.maze));
  parts.push(String(st.speed));
  parts.push(String(st.score));
  parts.push(String(st.z));
  parts.push(String(st.level));
  parts.push(encCell(st.food));
  if (st.bonus) {
    parts.push(String(st.bonus.type) + ',' + String(st.bonus.fa) + ',' + encCell(st.bonus));
  } else {
    parts.push('-');
  }
  parts.push(encCell(st.exit));
  if (st.items && st.items.length) {
    var its = [];
    var i;
    for (i = 0; i < st.items.length; i += 1) {
      var it = st.items[i];
      its.push(String(it.type) + ',' + String(it.t) + ',' + encCell(it));
    }
    parts.push(its.join(';'));
  } else {
    parts.push('-');
  }
  parts.push(encodeSnake(st));
  var out = parts.join('|');
  if (out.length >= 124) {
    return '';
  }
  return out;
}

function parseCell(s) {
  if (!s || s.length !== 2 || s === '-') {
    return null;
  }
  var digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  var x = digits.indexOf(s.charAt(0));
  var y = digits.indexOf(s.charAt(1));
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) {
    return null;
  }
  return { x: x, y: y };
}

function peek(str) {
  if (!str || typeof str !== 'string') {
    return null;
  }
  var parts = str.split('|');
  if (parts.length < 12 || parts[0] !== 'S1') {
    return null;
  }
  var mode = clampInt(parts[1], 0, 1, 0);
  var maze = clampInt(parts[2], -1, 4, -1);
  var speed = clampInt(parts[3], 0,8, 0);
  var score = clampInt(parts[4], 0, 999999, 0);
  var level = clampInt(parts[6], 1, 9999, 1);
  return { mode: mode, maze: maze, speed: speed, score: score, z: clampInt(parts[5], 0, 999999, 0), level: level };
}

function unpack(str, rng) {
  var info = peek(str);
  if (!info) {
    return null;
  }
  var parts = str.split('|');
  var snake = decodeSnake(parts[11]);
  if (!snake || !snake.length) {
    return null;
  }
  var st = create(info.mode, info.maze, info.speed, rng, false);
  st.maze = info.maze;
  st.baseWalls = buildWalls(st.maze);
  st.walls = st.baseWalls.slice();
  st.score = info.score;
  st.z = info.z;
  st.level = info.level;
  st.status = 'running';
  st.snake = snake;
  st.nextDir = 0;
  st.nextDir2 = 0;
  st.grow = 0;
  st.tongue = 0;
  st.eatFlash = 0;
  st.effect = null;
  st.dark = false;
  st.moveEvery = st.baseEvery;
  st.obstacles = [];
  st.bonus = null;
  st.items = [];
  st.exit = null;
  st.food = parseCell(parts[7]);
  var bp = parts[8];
  if (bp && bp !== '-') {
    var b = bp.split(',');
    if (b.length === 3) {
      var bc = parseCell(b[2]);
      if (bc) {
        st.bonus = {
          x: bc.x,
          y: bc.y,
          type: clampInt(b[0], 1, 7, 1),
          fa: clampInt(b[1], 1, 100, 25),
          anim: 0,
          dir: R
        };
      }
    }
  }
  var ex = parseCell(parts[9]);
  if (ex) {
    st.exit = { x: ex.x, y: ex.y };
  }
  if (parts[10] && parts[10] !== '-') {
    var list = parts[10].split(';');
    var i;
    for (i = 0; i < list.length && st.items.length < 4; i += 1) {
      var seg = list[i].split(',');
      if (seg.length === 3) {
        var c = parseCell(seg[2]);
        if (c) {
          st.items.push({
            x: c.x,
            y: c.y,
            type: clampInt(seg[0], 1, 10, 1),
            t: clampInt(seg[1], 1, 99, 25),
            anim: 0
          });
        }
      }
    }
  }
  /* 存档不含活动效果：若食物、奖励或出口与身体重叠则丢弃，食物缺失时补一个 */
  if (st.food && cellHasSnake(st, st.food.x, st.food.y)) {
    st.food = null;
  }
  if (st.bonus && (cellHasSnake(st, st.bonus.x, st.bonus.y) || st.walls[st.bonus.y * COLS + st.bonus.x] !== 0)) {
    st.bonus = null;
  }
  if (st.exit && cellHasSnake(st, st.exit.x, st.exit.y)) {
    st.exit = null;
  }
  if (!st.food) {
    placeFood(st, null);
  }
  st.moves = 0;
  st.ticks = 0;
  return st;
}

export default {
  COLS: COLS,
  ROWS: ROWS,
  U: U,
  L: L,
  D: D,
  R: R,
  EXTREME_MAZES: EXTREME_MAZES,
  MAZE_NAMES: MAZE_NAMES,
  EFFECT_NAMES: EFFECT_NAMES,
  ITEM_NAMES: ITEM_NAMES,
  create: create,
  newRun: newRun,
  tick: tick,
  turn: turn,
  useTongue: useTongue,
  pack: pack,
  unpack: unpack,
  peek: peek,
  cloneState: cloneState,
  bodySprite: bodySprite,
  headSprite: headSprite,
  tailSprite: tailSprite,
  bonusSprite: bonusSprite,
  buildWalls: buildWalls,
  _rng: makeRng
};
