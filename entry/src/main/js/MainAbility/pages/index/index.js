import Layout from '../../common/layout.js';
import Nav from '../../common/nav.js';
import Store from '../../common/store.js';
import Snake from '../../common/snake.js';
import Gesture from '../../common/gesture.js';
import Content from '../../common/content.js';

function makeCards(hasSave) {
  if (hasSave) {
    return [
      { key: 'scores', label: '最高分', icon: '/common/trophy.png', x: 28, w: 82, ix: 25 },
      { key: 'help', label: '玩法', icon: '/common/ic_star.png', x: 118, w: 82, ix: 25 },
      { key: 'settings', label: '设置', icon: '/common/ic_gear.png', x: 208, w: 82, ix: 25 },
      { key: 'new', label: '新游戏', icon: '/common/ic_play.png', x: 298, w: 82, ix: 25 }
    ];
  }
  return [
    { key: 'scores', label: '最高分', icon: '/common/trophy.png', x: 28, w: 112, ix: 40 },
    { key: 'help', label: '玩法', icon: '/common/ic_star.png', x: 148, w: 112, ix: 40 },
    { key: 'settings', label: '设置', icon: '/common/ic_gear.png', x: 268, w: 112, ix: 40 }
  ];
}

export default {
  data: {
    ready: false,
    showHome: true,
    showSettings: false,
    showScores: false,
    showHelp: false,
    startLabel: '开始游戏',
    startSub: '经典 · 无迷宫 · 速度 1',
    cards: makeCards(false),
    setMode: '经典',
    setMaze: '无迷宫',
    setSpeed: '1',
    setSound: '开',
    scClassic: '0',
    scLen: '0',
    scExtreme: '0',
    scLevel: '0',
    helpTitle: '',
    helpImg: '',
    helpRows: [],
    helpPageText: '1 / 8',
    helpPrevLabel: '返回',
    helpNextLabel: '下一页',
    tipText: ''
  },

  onInit() {
    var that = this;
    this._prefs = Store.parsePrefs('1|0|-1|0');
    this._scores = Store.parseScores('0,0,0,0');
    this._hasSave = false;
    this._helpIdx = 0;
    this._tipTimer = 0;
    this._ready = false;
    Layout.init(function (profile) {
      if (profile.round) {
        Nav.go(Nav.HOME);
        return;
      }
      that._ready = true;
      that.ready = true;
    });
    this.reloadHome();
  },

  onShow() {
    if (this._ready) {
      this.reloadHome();
    }
  },

  onHide() {
    this.clearTip();
  },

  onDestroy() {
    this.clearTip();
  },

  reloadHome() {
    var that = this;
    Store.loadHome(function (prefs, scores, save) {
      that.applyHome(prefs, scores, save);
    });
  },

  applyHome(prefs, scores, save) {
    this._prefs = prefs;
    this._scores = scores;
    var meta = save ? Snake.peek(save) : null;
    this._hasSave = !!meta;
    var hasSave = !!meta;
    this.cards = makeCards(hasSave);
    this.startLabel = hasSave ? '继续游戏' : '开始游戏';
    if (hasSave) {
      this.startSub = '已存档 · ' + meta.score + ' 分 · ' + Content.modeName(meta.mode) + ' · 速度 ' + (meta.speed + 1);
    } else {
      var mazeTxt = prefs.mode === 1 ? '迷宫随关卡轮换' : Content.mazeName(prefs.maze);
      this.startSub = Content.modeName(prefs.mode) + ' · ' + mazeTxt + ' · 速度 ' + (prefs.speed + 1);
    }
    this.refreshPrefsLabels();
    this.refreshScores();
  },

  refreshPrefsLabels() {
    var p = this._prefs;
    this.setMode = Content.modeName(p.mode);
    this.setMaze = p.mode === 1 ? '随关卡轮换' : Content.mazeName(p.maze);
    this.setSpeed = String(p.speed + 1);
    this.setSound = p.sound ? '开' : '关';
  },

  refreshScores() {
    var s = this._scores;
    this.scClassic = String(s.bestClassic);
    this.scLen = String(s.bestLen);
    this.scExtreme = String(s.bestExtreme);
    this.scLevel = String(s.bestLevel);
  },

  savePrefsNow() {
    Store.savePrefs(this._prefs);
    var prefs = this._prefs;
    if (!this._hasSave) {
      var mazeTxt = prefs.mode === 1 ? '迷宫随关卡轮换' : Content.mazeName(prefs.maze);
      this.startSub = Content.modeName(prefs.mode) + ' · ' + mazeTxt + ' · 速度 ' + (prefs.speed + 1);
    }
    this.refreshPrefsLabels();
  },

  showTip(text) {
    var that = this;
    this.clearTip();
    this.tipText = text;
    this._tipTimer = setTimeout(function () {
      that._tipTimer = 0;
      that.tipText = '';
    }, 1200);
  },

  clearTip() {
    if (this._tipTimer) {
      clearTimeout(this._tipTimer);
      this._tipTimer = 0;
    }
    this.tipText = '';
  },

  setView(name) {
    this.clearTip();
    this.showHome = name === 'home';
    this.showSettings = name === 'settings';
    this.showScores = name === 'scores';
    this.showHelp = name === 'help';
  },

  onPrimary() {
    if (this._hasSave) {
      Store.setGo('resume', function () {
        Nav.go(Nav.GAME);
      });
    } else {
      this.startNew();
    }
  },

  startNew() {
    Store.clearSave();
    Store.setGo('new', function () {
      Nav.go(Nav.GAME);
    });
  },

  onCard(index) {
    var card = this.cards[index];
    if (!card) {
      return;
    }
    if (card.key === 'scores') {
      this.setView('scores');
    } else if (card.key === 'help') {
      this.openHelp(0);
    } else if (card.key === 'settings') {
      this.refreshPrefsLabels();
      this.setView('settings');
    } else if (card.key === 'new') {
      this.startNew();
    }
  },

  backToHome() {
    this.setView('home');
    this.reloadHome();
  },

  onMode() {
    this._prefs.mode = this._prefs.mode === 1 ? 0 : 1;
    this.savePrefsNow();
  },

  onMaze() {
    if (this._prefs.mode === 1) {
      this.showTip('极限模式迷宫随关卡轮换');
      return;
    }
    this._prefs.maze = this._prefs.maze >= 4 ? -1 : this._prefs.maze + 1;
    this.savePrefsNow();
  },

  onSpeed() {
    this._prefs.speed = (this._prefs.speed + 1) % 9;
    this.savePrefsNow();
  },

  onSound() {
    this._prefs.sound = !this._prefs.sound;
    this.savePrefsNow();
  },

  onClearRecords() {
    this._scores = { bestClassic: 0, bestLen: 0, bestExtreme: 0, bestLevel: 0 };
    Store.saveScores(this._scores);
    Store.clearSave();
    this._hasSave = false;
    this.cards = makeCards(false);
    this.startLabel = '开始游戏';
    var p = this._prefs;
    var mazeTxt = p.mode === 1 ? '迷宫随关卡轮换' : Content.mazeName(p.maze);
    this.startSub = Content.modeName(p.mode) + ' · ' + mazeTxt + ' · 速度 ' + (p.speed + 1);
    this.refreshPrefsLabels();
    this.refreshScores();
    this.showTip('已清除记录与存档');
  },

  onHelpFromSettings() {
    this.openHelp(0);
  },

  openHelp(index) {
    if (index < 0) {
      index = 0;
    }
    if (index > Content.HELP.length - 1) {
      index = Content.HELP.length - 1;
    }
    this._helpIdx = index;
    var page = Content.HELP[index];
    this.helpTitle = page.title;
    this.helpImg = page.img;
    var rows = [];
    for (var i = 0; i < page.lines.length; i += 1) {
      rows.push({ text: page.lines[i], top: 212 + i * 30 });
    }
    this.helpRows = rows;
    this.helpPageText = String(index + 1) + ' / ' + String(Content.HELP.length);
    this.helpPrevLabel = index === 0 ? '返回' : '上一页';
    this.helpNextLabel = index === Content.HELP.length - 1 ? '完成' : '下一页';
    this.setView('help');
  },

  onHelpPrev() {
    if (this._helpIdx > 0) {
      this.openHelp(this._helpIdx - 1);
    } else {
      this.backToHome();
    }
  },

  onHelpNext() {
    if (this._helpIdx < Content.HELP.length - 1) {
      this.openHelp(this._helpIdx + 1);
    } else {
      this.backToHome();
    }
  },

  onSwipe(event) {
    var dir = Gesture.swipeDir(event);
    if (dir) {
      this.handleDir(dir);
    }
  },

  onTouchStart(event) {
    Gesture.remember(this, event);
  },

  onTouchEnd(event) {
    var dir = Gesture.take(this, event);
    if (dir) {
      this.handleDir(dir);
    }
  },

  handleDir(dir) {
    if (this.showHelp) {
      if (dir === 'left') {
        this.onHelpNext();
      } else if (dir === 'right') {
        this.onHelpPrev();
      }
    } else if (this.showSettings || this.showScores) {
      if (dir === 'right') {
        this.backToHome();
      }
    }
  }
};
