import Layout from '../../common/layout.js';
import Nav from '../../common/nav.js';
import Store from '../../common/store.js';
import Snake from '../../common/snake.js';
import Gesture from '../../common/gesture.js';
import Content from '../../common/content.js';

var TICK_MS = 66;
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
    this._timer = 0;
    this._bannerTimer = 0;
    this._st = null;
    this._prefs = Store.parsePrefs('1|0|-1|0');
    this._scores = Store.parseScores('0,0,0,0');
    this._lastSavedMoves = 0;
    /* 圆屏专用游戏页：固定按 GT 圆屏（466 基准）几何渲染 */
    this._g = Layout.classify({ windowWidth: 466, windowHeight: 466, screenShape: 'circle', model: 'GT' });
    this.loadGame();
  },

  onShow() {
    this._active = true;
    if (this._st && !this.showPause && !this.showOver && !this._timer) {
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

  startTimer() {
    var that = this;
    if (this._timer) {
      return;
    }
    this._timer = setInterval(function () {
      that.onTimerTick();
    }, TICK_MS);
  },

  stopTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = 0;
    }
  },

  onTimerTick() {
    var st = this._st;
    if (!st || this.showPause || this.showOver) {
      return;
    }
    var res = Snake.tick(st);
    if (res.moved || res.dirty) {
      this.handleEvents(res.events);
      if (st.status === 'dead') {
        this.handleDead();
        return;
      }
      this.renderAll();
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

  applyHud() {
    var st = this._st;
    var best = st.mode === 1 ? this._scores.bestExtreme : this._scores.bestClassic;
    this.isExtreme = st.mode === 1;
    this.topScore = '分数 ' + st.score;
    this.scoreText = String(st.score);
    this.bestText = '最高 ' + (best > st.score ? best : st.score);
    this.bgSrc = '/common/' + this._g.prefix + (st.maze < 0 ? '_blank.png' : '_bg' + st.maze + '.png');
    this.lightsOff = !!st.dark;
    var ef = st.effect;
    if (ef && ef.id >= 1 && ef.id <= 10) {
      this.hasFx = true;
      this.fxIcon = '/common/fx_' + ef.id + '.png';
      this.fxText = Snake.EFFECT_NAMES[ef.id] + '中';
    } else {
      this.hasFx = false;
      this.fxText = '';
    }
    if (st.mode === 1) {
      if (st.exit) {
        this.modeText = '出口已出现';
      } else if (st.status === 'exiting') {
        this.modeText = '过关中…';
      } else {
        this.modeText = '极限 · 第 ' + st.level + ' 关';
      }
    } else {
      this.modeText = '经典 · 速度 ' + (st.speed + 1);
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

  buildSprites() {
    var out = [];
    var st = this._st;
    var g = this._g;
    var p = g.prefix;
    var cell = g.cell;
    var bx = g.boardX;
    var by = g.boardY;
    var list = st.snake;
    var len = list.length;
    var i;
    var srcBase = '/common/' + p + '_';
    if (len >= 2) {
      var tailDir = list[len - 2].dir;
      out.push({
        src: srcBase + 's' + pad2(Snake.tailSprite(tailDir)) + '.png',
        left: bx + list[len - 1].x * cell,
        top: by + list[len - 1].y * cell,
        size: cell
      });
    }
    for (i = len - 2; i >= 1; i -= 1) {
      var own = list[i].dir;
      var ahead = list[i - 1].dir;
      var idx = Snake.bodySprite(own, ahead, !!list[i].fresh);
      out.push({
        src: srcBase + 's' + pad2(idx) + '.png',
        left: bx + list[i].x * cell,
        top: by + list[i].y * cell,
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
      var tx = bx + head.x * cell - tc + Math.round(tdx * cell * 0.72);
      var ty = by + head.y * cell - tc + Math.round(tdy * cell * 0.72);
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
      left: bx + head.x * cell - hc,
      top: by + head.y * cell - hc,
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
    this.blocks = this.buildBlocks();
    this.sprites = this.buildSprites();
    this.applyBannerState();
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
    this.bannerText = '';
    this.hasBanner = false;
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

  toDir(name) {
    if (name === 'up') {
      return Snake.U;
    }
    if (name === 'down') {
      return Snake.D;
    }
    if (name === 'left') {
      return Snake.L;
    }
    if (name === 'right') {
      return Snake.R;
    }
    return 0;
  },

  applyDir(dir) {
    if (!dir || !this._st) {
      return;
    }
    if (this.showPause || this.showOver) {
      return;
    }
    if (Snake.turn(this._st, dir)) {
      this.renderAll();
    }
  },

  onSwipe(event) {
    this.applyDir(this.toDir(Gesture.swipeDir(event)));
  },

  onTouchStart(event) {
    Gesture.remember(this, event);
  },

  onTouchEnd(event) {
    var dir = Gesture.take(this, event);
    if (dir) {
      this.applyDir(this.toDir(dir));
    }
  },

  onTongue() {
    var st = this._st;
    if (!st || this.showPause || this.showOver || st.mode !== 1 || st.status !== 'running') {
      return;
    }
    if (Snake.useTongue(st)) {
      this.showBanner('伸出舌头！', 600);
      this.renderAll();
    }
  },

  onPauseTap() {
    var st = this._st;
    if (!st || this.showOver) {
      return;
    }
    if (this.showPause) {
      this.showPause = false;
      this.startTimer();
      return;
    }
    if (st.status !== 'running') {
      return;
    }
    this.showPause = true;
    this.stopTimer();
    this.clearBanner();
    this.saveProgress();
    if (st.mode === 1) {
      this.pauseSub = '极限 · 第 ' + st.level + ' 关 · 速度 ' + (st.speed + 1);
    } else {
      this.pauseSub = '经典 · 速度 ' + (st.speed + 1) + ' · 身体 ' + st.snake.length + ' 节';
    }
  },

  onResume() {
    this.showPause = false;
    this.startTimer();
  },

  onRestart() {
    var that = this;
    this.stopTimer();
    this.clearBanner();
    this.showPause = false;
    this.showOver = false;
    Store.clearSave();
    var st = Snake.create(this._prefs.mode, this._prefs.maze, this._prefs.speed, null, false);
    this._st = st;
    this._lastSavedMoves = 0;
    this.renderAll();
    this.showBanner('新游戏开始！', 900);
    this.startTimer();
  },

  onBackHome() {
    this.stopTimer();
    this.clearBanner();
    if (this._st && this._st.status === 'running') {
      this.saveProgress();
    }
    Nav.go(Nav.HOME);
  }
};
