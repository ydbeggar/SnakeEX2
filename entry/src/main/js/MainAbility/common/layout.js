/**
 * 屏幕形态判定：FIT 5 Pro 408×480 方屏 / GT 圆屏 466×466。
 * 纯 ES5、零正则字面量；结果缓存到 globalThis，跨页同步复用。
 */
import device from '@system.device';

var CACHE_KEY = '__snLayoutProfile';
var FIT = {
  round: false, shape: 'rect', cls: 'fit', w: 408, h: 480,
  cell: 18, boardX: 15, boardY: 64, boardW: 378, boardH: 324,
  head: 27, item: 24, portal: 30, tongue: 33, obstacle: 54, prefix: 'f'
};
var ROUND = {
  round: true, shape: 'circle', cls: 'round', w: 466, h: 466,
  cell: 16, boardX: 65, boardY: 82, boardW: 336, boardH: 288,
  head: 24, item: 21, portal: 27, tongue: 29, obstacle: 48, prefix: 'r'
};

var current = null;
var started = false;
var listeners = [];
var watchdog = 0;

function root() {
  try {
    if (typeof globalThis === 'object' && globalThis) {
      return globalThis;
    }
  } catch (err) {
    /* ignore */
  }
  return null;
}

function readCache() {
  var g = root();
  if (g && g[CACHE_KEY]) {
    return g[CACHE_KEY];
  }
  return null;
}

function writeCache(profile) {
  var g = root();
  if (g) {
    g[CACHE_KEY] = profile;
  }
}

function copy(source) {
  return {
    round: source.round, shape: source.shape, cls: source.cls, w: source.w, h: source.h,
    cell: source.cell, boardX: source.boardX, boardY: source.boardY,
    boardW: source.boardW, boardH: source.boardH,
    head: source.head, item: source.item, portal: source.portal,
    tongue: source.tongue, obstacle: source.obstacle, prefix: source.prefix
  };
}

function toNumber(value, fallback) {
  var n = Number(value);
  return isFinite(n) && n > 0 ? n : fallback;
}

function classify(info) {
  var shape = info && info.screenShape ? String(info.screenShape).toLowerCase() : '';
  var w = info ? toNumber(info.windowWidth, 0) : 0;
  var h = info ? toNumber(info.windowHeight, 0) : 0;
  var model = info ? String(info.model || info.product || '').toUpperCase() : '';
  var round = false;
  if (w > 0 && h > 0 && Math.abs(w - h) <= 2) {
    round = true;
  } else if (shape === 'circle') {
    round = true;
  } else if (shape === 'rect') {
    round = false;
  } else if (model.indexOf('GT') >= 0) {
    round = true;
  } else if (model.indexOf('FIT') >= 0) {
    round = false;
  }
  var profile = copy(round ? ROUND : FIT);
  profile.model = model;
  profile.source = shape || (w > 0 ? String(Math.round(w)) + 'x' + String(Math.round(h)) : (round ? 'circle' : 'fallback'));
  writeCache(profile);
  return profile;
}

function notify(profile) {
  var queue = listeners;
  listeners = [];
  for (var i = 0; i < queue.length; i += 1) {
    try {
      queue[i](profile);
    } catch (err) {
      /* ignore */
    }
  }
}

function finish(profile) {
  if (current) {
    return;
  }
  if (watchdog) {
    clearTimeout(watchdog);
    watchdog = 0;
  }
  current = profile;
  writeCache(profile);
  notify(profile);
}

function init(cb, waitMs) {
  if (!current) {
    var cached = readCache();
    if (cached) {
      current = cached;
    }
  }
  if (current) {
    if (typeof cb === 'function') {
      cb(current);
    }
    return;
  }
  if (typeof cb === 'function') {
    listeners.push(cb);
  }
  if (started) {
    return;
  }
  started = true;
  var limit = typeof waitMs === 'number' && waitMs > 0 ? waitMs : 600;
  watchdog = setTimeout(function () {
    finish(classify(null));
  }, limit);
  try {
    if (!device || typeof device.getInfo !== 'function') {
      finish(classify(null));
      return;
    }
    device.getInfo({
      success: function (info) {
        finish(classify(info));
      },
      fail: function () {
        finish(classify(null));
      }
    });
  } catch (err) {
    finish(classify(null));
  }
}

function resetForTest() {
  current = null;
  started = false;
  listeners = [];
  if (watchdog) {
    clearTimeout(watchdog);
    watchdog = 0;
  }
  var g = root();
  if (g) {
    g[CACHE_KEY] = null;
  }
}

export default {
  init: init,
  get: function () {
    return current || readCache() || copy(FIT);
  },
  classify: classify,
  isRound: function () {
    var p = current || readCache();
    return !!(p && p.round);
  },
  _reset: resetForTest
};
