/* 圆屏专用游戏页：由 game.js 同步生成，仅 onInit 几何固定为 GT 466 圆屏 */
import Layout from '../../common/layout.js';
import Nav from '../../common/nav.js';
import Store from '../../common/store.js';
import Snake from '../../common/snake.js';
import Content from '../../common/content.js';

var TICK_MS = 66;
var LOOP_STEP = 33;
var LOOP_GATE = LOOP_STEP - 4;
var SAVE_EVERY_MOVES = 40;

function pad2(n) {
  return n < 10 ? '0' + String(n) : String(n);
}

function hasEvent(events, name) {
  var i;
  for (i = 0; i < events.length; i += 1) {
    if (events[i] === name) {
      return true;
    }
  }
  return false;
}

export default {
  data: {
    ready: false,
    bgSrc: '/common/f_blank.png',
    blocks: [],
    sprites: [],
    lightsOff: false,
    bannerText: '',
    hasBanner: false,
    topScore: '分数 0',
    scoreText: '0',
    bestText: '最高 0',
    modeText: '经典 · 速度 1',
    hasFx: false,
    fxIcon: '/common/fx_1.png',
    fxText: '',
    isExtreme: false,
    showPause: false,
    showOver: false,
    overNewRecord: false,
    overSub: '',
    pauseSub: '',
    overLevelText: ''
  },

  onInit() {
    var that = this;
    this._active = false;
    this._gone = false;
    this._loop = 0;
    this._tk = 0;
    this._last = 0;
    this._acc = 0;
    this._bannerTimer = 0;
    this._st = null;
    this._anim = null;
    this._shadow = {};
    this._cachedSprites = null;
    this._cachedBlocks = null;
    this._prefs = Store.parsePrefs('1|0|-1|0');
    this._scores = Store.parseScores('0,0,0,0');
    this._lastSavedMoves = 0;
    /* 圆屏专用游戏页：固定按 GT 圆屏（466 基准）几何渲染 */
    this._g = Layout.classify({ windowWidth: 466, windowHeight: 466, screenShape: 'circle', model: 'GT' });
    this.loadGame();
  },

  onShow() {
    this._active = true;
    this._gone = false;
    if (this._st && !this.showPause && !this.showOver && !this._loop) {
      this._anim = null;
      this.renderAll();
      this.startTimer();
    }
  },

  onHide() {
    this._active = false;
    this.stopTimer();
    this.saveProgress();
  },

  onDestroy() {
    this._active = false;
    this._gone = true;
    this.stopTimer();
    this.clearBanner();
  },

  loadGame() {
    var that = this;
    Store.getGo(function (go) {
      Store.loadPrefs(function (prefs) {
        Store.loadScores(function (scores) {
          Store.loadSave(function (save) {
            that._prefs = prefs;
            that._scores = scores;
            var st = null;
            if (go === 'resume' && save) {
              st = Snake.unpack(save, null);
            }
            if (!st) {
              st = Snake.create(prefs.mode, prefs.maze, prefs.speed, null, false);
            }
            that._st = st;
            that._lastSavedMoves = 0;
            that._anim = null;
            that.showPause = false;
            that.showOver = false;
            that.ready = true;
            that.renderAll();
            if (that._active) {
              that.startTimer();
            }
          });
        });
      });
    });
  },

  /* ---------- 自调度帧循环：33ms 目标，补偿已耗时，单帧异常不打断链 ---------- */

  startTimer() {
    if (this._loop) {
      return;
    }
    this._gone = false;
    this._tk = 0;
    this._last = Date.now();
    this._acc = 0;
    this._arm(this._wait());
  },

  stopTimer() {
    if (this._loop) {
      clearTimeout(this._loop);
      this._loop = 0;
    }
    this._tk = 0;
  },

  _arm(ms) {
    var that = this;
    this._loop = setTimeout(function () {
      that._onFrame();
    }, ms);
  },

  _wait() {
    var el = Date.now() - this._tk;
    var w = LOOP_STEP - (el < 0 ? 0 : el);
    return w < 0 ? 0 : w;
  },

  _onFrame() {
    var t = this;
    t._loop = 0;
    if (t._gone || !t._active || !t._st || t.showPause || t.showOver) {
      return;
    }
    var now = Date.now();
    if (t._tk && now - t._tk < LOOP_GATE) {
      t._arm(t._wait());
      return;
    }
    t._tk = now;
    try {
      t.onFrame(now);
    } catch (err) {
      /* 单帧异常不能带走整条循环链 */
    }
    if (t._gone || !t._active || !t._st || t.showPause || t.showOver) {
      return;
    }
    t._arm(t._wait());
  },

  onFrame(now) {
    if (!this._last) {
      this._last = now;
    }
    var dt = now - this._last;
    this._last = now;
    if (dt < 0 || dt > 250) {
      dt = TICK_MS;
    }
    this._acc += dt;
    var guard = 0;
    while (this._acc >= TICK_MS && guard < 3) {
      this._acc -= TICK_MS;
      guard += 1;
      this.onTimerTick(now, true);
      if (!this._st || this.showPause || this.showOver || this._st.status === 'dead') {
        break;
      }
    }
    if (this._acc > TICK_MS * 3) {
      this._acc = 0;
    }
    if (this._anim && this._st && !this.showPause && !this.showOver) {
      this.renderSpritesAt(now);
    }
  },

  _willMove(st) {
    if (!st) {
      return false;
    }
    if (st.status === 'exiting') {
      return true;
    }
    if (st.status !== 'running') {
      return false;
    }
    return ((st.ticks + 1) % st.moveEvery) === 0;
  },

  snapshotSnake(st) {
    var out = [];
    var s = st.snake;
    var i;
    for (i = 0; i < s.length; i += 1) {
      out.push({ x: s[i].x, y: s[i].y });
    }
    return out;
  },

  startMoveAnim(prev, now, st) {
    var from = [];
    var s = st.snake;
    var n = s.length;
    var m = prev ? prev.length : 0;
    var lim = m < n ? m : n;
    var i;
    for (i = 0; i < lim; i += 1) {
      var a = prev[i];
      var b = s[i];
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      if (dx < 0) {
        dx = -dx;
      }
      if (dy < 0) {
        dy = -dy;
      }
      from.push(dx > 1 || dy > 1 ? null : { x: a.x, y: a.y });
    }
    for (; i < n; i += 1) {
      from.push(null);
    }
    var dur = st.status === 'exiting' ? TICK_MS * 2 : st.moveEvery * TICK_MS;
    if (dur < TICK_MS) {
      dur = TICK_MS;
    }
    this._anim = { from: from, start: now, dur: dur };
  },

  onTimerTick(now, animate) {
    var st = this._st;
    if (!st || this.showPause || this.showOver) {
      return;
    }
    var t = typeof now === 'number' ? now : Date.now();
    var prev = null;
    if (animate && this._willMove(st)) {
      prev = this.snapshotSnake(st);
    }
    var res = Snake.tick(st);
    if (res.moved || res.dirty) {
      this.handleEvents(res.events);
      if (st.status === 'dead') {
        this.handleDead();
        return;
      }
      if (animate && res.moved && prev && !hasEvent(res.events, 'levelup')) {
        this.startMoveAnim(prev, t, st);
        this.renderDynamic(t);
      } else {
        this._anim = null;
        this.renderAll();
      }
      if (st.moves - this._lastSavedMoves >= SAVE_EVERY_MOVES && st.status === 'running') {
        this.saveProgress();
      }
    }
  },

  handleEvents(events) {
    if (!events || !events.length) {
      return;
    }
    var st = this._st;
    var i;
    var ev;
    for (i = 0; i < events.length; i += 1) {
      ev = events[i];
      if (ev === 'food') {
        if (st.status === 'running') {
          this.showBanner('吃掉种子 +' + (st.speed + 1) + ' 分', 700);
        }
      } else if (ev === 'bonus') {
        this.showBanner('吃到奖励，身体增长！', 1000);
      } else if (ev === 'item') {
        if (st.effect) {
          this.showBanner('道具：' + Snake.EFFECT_NAMES[st.effect.id], 1200);
        }
      } else if (ev === 'obstacle_fail') {
        this.showBanner('路障没放下，变成加速！', 1200);
      } else if (ev === 'obstacle') {
        this.showBanner('路障出现，小心绕开！', 1200);
      } else if (ev === 'exit') {
        this.showBanner('蓝色出口出现！', 1400);
      } else if (ev === 'levelclear') {
        this.showBanner('过关！', 1200);
        this.saveProgress();
      } else if (ev === 'levelup') {
        this.showBanner('进入下一关：' + Content.mazeName(st.maze), 1400);
        this.saveProgress();
      } else if (ev === 'bonus_spawn') {
        this.showBanner('奖励出现，趁新鲜吃掉！', 900);
      } else if (ev === 'teleport') {
        this.showBanner('食物被传送走了！', 900);
      }
    }
  },

  handleDead() {
    var st = this._st;
    this.stopTimer();
    this._anim = null;
    this.clearBanner();
    var sc = {
      bestClassic: this._scores.bestClassic,
      bestLen: this._scores.bestLen,
      bestExtreme: this._scores.bestExtreme,
      bestLevel: this._scores.bestLevel
    };
    var isNew = false;
    if (st.mode === 1) {
      if (st.score > sc.bestExtreme) {
        sc.bestExtreme = st.score;
        isNew = true;
      }
      if (st.level > sc.bestLevel) {
        sc.bestLevel = st.level;
        isNew = true;
      }
    } else {
      if (st.score > sc.bestClassic) {
        sc.bestClassic = st.score;
        isNew = true;
      }
      if (st.snake.length > sc.bestLen) {
        sc.bestLen = st.snake.length;
        isNew = true;
      }
    }
    this._scores = sc;
    Store.saveScores(sc);
    Store.clearSave();
    this.showOver = true;
    this.overNewRecord = isNew;
    if (st.mode === 1) {
      this.overSub = '得分 ' + st.score + ' · 到达第 ' + st.level + ' 关';
      this.pauseSub = '极限 · 第 ' + st.level + ' 关 · 速度 ' + (st.speed + 1);
    } else {
      this.overSub = '得分 ' + st.score + ' · 身体 ' + st.snake.length + ' 节';
      this.pauseSub = '经典 · 速度 ' + (st.speed + 1) + ' · 身体 ' + st.snake.length + ' 节';
    }
    this.topScore = '分数 ' + st.score;
    this.bestText = '最高 ' + (st.mode === 1 ? sc.bestExtreme : sc.bestClassic);
    this.applyBannerState();
    this.renderAll();
  },

  /* ---------- 属性影子缓存：值没变就不写页面属性 ---------- */

  _set(k, v) {
    var s = this._shadow;
    if (!s) {
      s = {};
      this._shadow = s;
    }
    if (s[k] === v) {
      return;
    }
    s[k] = v;
    this[k] = v;
  },

  _applyList(name, out, cacheKey) {
    var old = this[cacheKey];
    if (old && old.length === out.length) {
      var same = true;
      var i;
      for (i = 0; i < out.length; i += 1) {
        var a = old[i];
        var b = out[i];
        if (a.src !== b.src || a.left !== b.left || a.top !== b.top || a.size !== b.size) {
          same = false;
          break;
        }
      }
      if (same) {
        return;
      }
    }
    this[cacheKey] = out;
    this[name] = out;
  },

  applyHud() {
    var st = this._st;
    var best = st.mode === 1 ? this._scores.bestExtreme : this._scores.bestClassic;
    this._set('isExtreme', st.mode === 1);
    this._set('topScore', '分数 ' + st.score);
    this._set('scoreText', String(st.score));
    this._set('bestText', '最高 ' + (best > st.score ? best : st.score));
    this._set('bgSrc', '/common/' + this._g.prefix + (st.maze < 0 ? '_blank.png' : '_bg' + st.maze + '.png'));
    this._set('lightsOff', !!st.dark);
    var ef = st.effect;
    if (ef && ef.id >= 1 && ef.id <= 10) {
      this._set('hasFx', true);
      this._set('fxIcon', '/common/fx_' + ef.id + '.png');
      this._set('fxText', Snake.EFFECT_NAMES[ef.id] + '中');
    } else {
      this._set('hasFx', false);
      this._set('fxText', '');
    }
    if (st.mode === 1) {
      if (st.exit) {
        this._set('modeText', '出口已出现');
      } else if (st.status === 'exiting') {
        this._set('modeText', '过关中…');
      } else {
        this._set('modeText', '极限 · 第 ' + st.level + ' 关');
      }
    } else {
      this._set('modeText', '经典 · 速度 ' + (st.speed + 1));
    }
  },

  buildBlocks() {
    var out = [];
    var st = this._st;
    var g = this._g;
    var p = g.prefix;
    var i;
    for (i = 0; i < st.obstacles.length; i += 1) {
      var o = st.obstacles[i];
      out.push({
        src: '/common/' + p + '_k' + o.k + '.png',
        left: g.boardX + o.x * g.cell,
        top: g.boardY + o.y * g.cell,
        size: g.obstacle
      });
    }
    return out;
  },

  /* p=1 为最终格点位置；0<=p<1 时按 from 做格间平滑移动 */
  buildSprites(p, from) {
    var out = [];
    var st = this._st;
    var g = this._g;
    var prefix = g.prefix;
    var cell = g.cell;
    var bx = g.boardX;
    var by = g.boardY;
    var list = st.snake;
    var len = list.length;
    var i;
    var anim = p < 1 && from;
    var srcBase = '/common/' + prefix + '_';
    var ax;
    var ay;
    var f;
    if (len >= 2) {
      var tail = list[len - 1];
      ax = tail.x;
      ay = tail.y;
      f = anim ? from[len - 1] : null;
      if (f) {
        ax = f.x + (tail.x - f.x) * p;
        ay = f.y + (tail.y - f.y) * p;
      }
      out.push({
        src: srcBase + 's' + pad2(Snake.tailSprite(list[len - 2].dir)) + '.png',
        left: bx + Math.round(ax * cell),
        top: by + Math.round(ay * cell),
        size: cell
      });
    }
    for (i = len - 2; i >= 1; i -= 1) {
      var own = list[i].dir;
      var ahead = list[i - 1].dir;
      var idx = Snake.bodySprite(own, ahead, !!list[i].fresh);
      ax = list[i].x;
      ay = list[i].y;
      f = anim ? from[i] : null;
      if (f) {
        ax = f.x + (list[i].x - f.x) * p;
        ay = f.y + (list[i].y - f.y) * p;
      }
      out.push({
        src: srcBase + 's' + pad2(idx) + '.png',
        left: bx + Math.round(ax * cell),
        top: by + Math.round(ay * cell),
        size: cell
      });
    }
    var center = Math.floor((cell - g.item) / 2);
    for (i = 0; i < st.items.length; i += 1) {
      var it = st.items[i];
      out.push({
        src: srcBase + 'i58.png',
        left: bx + it.x * cell + center,
        top: by + it.y * cell + center,
        size: g.item
      });
    }
    if (st.exit) {
      var ec = Math.floor((cell - g.portal) / 2);
      out.push({
        src: srcBase + 'i57.png',
        left: bx + st.exit.x * cell + ec,
        top: by + st.exit.y * cell + ec,
        size: g.portal
      });
    }
    if (st.food) {
      out.push({
        src: srcBase + 'i42.png',
        left: bx + st.food.x * cell + center,
        top: by + st.food.y * cell + center,
        size: g.item
      });
    }
    if (st.bonus) {
      st.bonus.frame = Math.floor(st.moves / 2) % 4;
      out.push({
        src: srcBase + 'i' + Snake.bonusSprite(st.bonus) + '.png',
        left: bx + st.bonus.x * cell + center,
        top: by + st.bonus.y * cell + center,
        size: g.item
      });
    }
    var head = list[0];
    var hx = head.x;
    var hy = head.y;
    f = anim ? from[0] : null;
    if (f) {
      hx = f.x + (head.x - f.x) * p;
      hy = f.y + (head.y - f.y) * p;
    }
    /* 舌头待发：在头前方显示舌头贴图 */
    if (st.tongue > 0) {
      var dir = head.dir;
      var tdx = 0;
      var tdy = 0;
      if (dir === Snake.U) {
        tdy = -1;
      } else if (dir === Snake.D) {
        tdy = 1;
      } else if (dir === Snake.L) {
        tdx = -1;
      } else {
        tdx = 1;
      }
      var tc = Math.floor((g.tongue - cell) / 2);
      var tx = bx + Math.round(hx * cell) - tc + Math.round(tdx * cell * 0.72);
      var ty = by + Math.round(hy * cell) - tc + Math.round(tdy * cell * 0.72);
      out.push({
        src: '/common/tongue_' + (dir === Snake.U ? 'u' : (dir === Snake.D ? 'd' : (dir === Snake.L ? 'l' : 'r'))) + '.png',
        left: tx,
        top: ty,
        size: g.tongue
      });
    }
    var hc = Math.floor((g.head - cell) / 2);
    out.push({
      src: srcBase + 's' + pad2(Snake.headSprite(head.dir, st.eatFlash)) + '.png',
      left: bx + Math.round(hx * cell) - hc,
      top: by + Math.round(hy * cell) - hc,
      size: g.head
    });
    return out;
  },

  renderAll() {
    var st = this._st;
    if (!st) {
      return;
    }
    this.applyHud();
    this._applyList('blocks', this.buildBlocks(), '_cachedBlocks');
    this._applyList('sprites', this.buildSprites(1, null), '_cachedSprites');
    this.applyBannerState();
  },

  renderDynamic(now) {
    if (!this._st) {
      return;
    }
    this.applyHud();
    this._applyList('blocks', this.buildBlocks(), '_cachedBlocks');
    this.renderSpritesAt(now);
    this.applyBannerState();
  },

  renderSpritesAt(now) {
    var p = 1;
    var from = null;
    if (this._anim) {
      p = (now - this._anim.start) / this._anim.dur;
      if (p < 0) {
        p = 0;
      }
      if (p > 1) {
        p = 1;
      }
      from = this._anim.from;
      if (p >= 1) {
        this._anim = null;
      }
    }
    this._applyList('sprites', this.buildSprites(p, from), '_cachedSprites');
  },

  showBanner(text, ms) {
    var that = this;
    this.clearBanner();
    this.bannerText = text;
    this.hasBanner = true;
    this._bannerTimer = setTimeout(function () {
      that._bannerTimer = 0;
      that.bannerText = '';
      that.hasBanner = false;
    }, ms || 1000);
  },

  clearBanner() {
    if (this._bannerTimer) {
      clearTimeout(this._bannerTimer);
      this._bannerTimer = 0;
    }
    if (this.hasBanner) {
      this.bannerText = '';
      this.hasBanner = false;
    } else if (this.bannerText) {
      this.bannerText = '';
    }
  },

  applyBannerState() {
    /* banner 字段本身由 showBanner 维护；覆盖层显示时清掉残留提示 */
    if (this.showPause || this.showOver) {
      this.clearBanner();
    }
  },

  saveProgress() {
    var st = this._st;
    if (!st || st.status !== 'running') {
      return;
    }
    if (st.effect && st.effect.id === 8) {
      /* 吞墙期间食物隐藏；存档不保留活动效果，避开中途存档以免读档后没有食物 */
      return;
    }
    var str = Snake.pack(st);
    if (str) {
      this._lastSavedMoves = st.moves;
      Store.saveRun(str);
    }
  },

  /* ---------- 四边点击转向：touchstart 立即响应，click 兜底，同向重复由引擎忽略 ---------- */

  applyDir(dir) {
    if (!dir || !this._st) {
      return;
    }
    if (this.showPause || this.showOver) {
      return;
    }
    Snake.turn(this._st, dir);
  },

  onTapUp() {
    this.applyDir(Snake.U);
  },

  onTapDown() {
    this.applyDir(Snake.D);
  },

  onTapLeft() {
    this.applyDir(Snake.L);
  },

  onTapRight() {
    this.applyDir(Snake.R);
  },

  onTongue() {
    var st = this._st;
    if (!st || this.showPause || this.showOver || st.mode !== 1 || st.status !== 'running') {
      return;
    }
    if (Snake.useTongue(st)) {
      this.showBanner('伸出舌头！', 600);
      this.renderSpritesAt(Date.now());
    }
  },

  onPauseTap() {
    var st = this._st;
    if (!st || this.showOver) {
      return;
    }
    if (this.showPause) {
      this.showPause = false;
      this._anim = null;
      this._tk = 0;
      this._last = Date.now();
      this._acc = 0;
      this.startTimer();
      return;
    }
    if (st.status !== 'running') {
      return;
    }
    this.showPause = true;
    this.stopTimer();
    this._anim = null;
    this.clearBanner();
    this.saveProgress();
    if (st.mode === 1) {
      this.pauseSub = '极限 · 第 ' + st.level + ' 关 · 速度 ' + (st.speed + 1);
    } else {
      this.pauseSub = '经典 · 速度 ' + (st.speed + 1) + ' · 身体 ' + st.snake.length + ' 节';
    }
    this.renderAll();
  },

  onResume() {
    this.showPause = false;
    this._anim = null;
    this._tk = 0;
    this._last = Date.now();
    this._acc = 0;
    this.startTimer();
  },

  onRestart() {
    this.stopTimer();
    this.clearBanner();
    this.showPause = false;
    this.showOver = false;
    Store.clearSave();
    var st = Snake.create(this._prefs.mode, this._prefs.maze, this._prefs.speed, null, false);
    this._st = st;
    this._lastSavedMoves = 0;
    this._anim = null;
    this.renderAll();
    this.showBanner('新游戏开始！', 900);
    this._tk = 0;
    this._last = Date.now();
    this._acc = 0;
    this.startTimer();
  },

  onBackHome() {
    this.stopTimer();
    this._anim = null;
    this.clearBanner();
    if (this._st && this._st.status === 'running') {
      this.saveProgress();
    }
    Nav.go(Nav.HOME);
  }
};
