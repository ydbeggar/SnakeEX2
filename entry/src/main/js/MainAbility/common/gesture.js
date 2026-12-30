/**
 * 手势事件解析（滑动转向 / 翻页 / 右滑返回）。
 * 首页帮助翻页使用：swipe 与 touchstart/touchend 双通道并用（游戏内转向已改为四边点击，不再走手势）。
 * 游戏转向需要更灵敏，横向阈值降到 36px。
 */
var MIN_DY = 24;
var MIN_DX = 36;

function lower(value) {
  return value === null || value === undefined ? '' : String(value).toLowerCase();
}

function toNumber(value) {
  if (value === null || value === undefined) {
    return -1;
  }
  var n = Number(value);
  if (isNaN(n)) {
    return -1;
  }
  return Math.floor(n);
}

function dirOf(event) {
  if (!event) {
    return '';
  }
  var raw = event.direction;
  if (raw === null || raw === undefined) {
    raw = event.dir;
  }
  var dir = lower(raw);
  if (dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right') {
    return dir;
  }
  if (raw === 0 || raw === '0') {
    return 'up';
  }
  if (raw === 1 || raw === '1') {
    return 'down';
  }
  if (raw === 2 || raw === '2') {
    return 'left';
  }
  if (raw === 3 || raw === '3') {
    return 'right';
  }
  return '';
}

function swipeDir(event) {
  if (!event) {
    return '';
  }
  var raw = event.direction;
  if (raw === null || raw === undefined) {
    raw = event.dir;
  }
  var dir = lower(raw);
  if (dir !== 'up' && dir !== 'down' && dir !== 'left' && dir !== 'right') {
    var n = toNumber(raw);
    if (n === 0) {
      dir = 'up';
    } else if (n === 1) {
      dir = 'down';
    } else if (n === 2) {
      dir = 'left';
    } else if (n === 3) {
      dir = 'right';
    } else {
      return '';
    }
  }
  if (typeof event.distance === 'number' && !isNaN(event.distance)) {
    var need = dir === 'left' || dir === 'right' ? MIN_DX : MIN_DY;
    if (event.distance < need) {
      return '';
    }
  }
  return dir;
}

function pointOf(event) {
  if (!event) {
    return null;
  }
  var list = event.touches;
  if (!list || !list.length) {
    list = event.changedTouches;
  }
  var p = list && typeof list.length === 'number' && list.length > 0 ? list[0] : event;
  if (!p) {
    return null;
  }
  var x = toNumber(p.clientX);
  if (x < 0) {
    x = toNumber(p.x);
  }
  var y = toNumber(p.clientY);
  if (y < 0) {
    y = toNumber(p.y);
  }
  if (x < 0 && y < 0) {
    return null;
  }
  return { x: x < 0 ? 0 : x, y: y < 0 ? 0 : y };
}

function swipeFromDelta(start, end) {
  if (!start || !end) {
    return '';
  }
  var dx = end.x - start.x;
  var dy = end.y - start.y;
  var ax = dx < 0 ? -dx : dx;
  var ay = dy < 0 ? -dy : dy;
  if (ay >= MIN_DY && ay > ax) {
    return dy < 0 ? 'up' : 'down';
  }
  if (ax >= MIN_DX && ax > ay) {
    return dx < 0 ? 'left' : 'right';
  }
  return '';
}

function remember(vm, event) {
  if (!vm) {
    return;
  }
  vm.gestureOrigin = pointOf(event);
}

function take(vm, event) {
  if (!vm) {
    return '';
  }
  var start = vm.gestureOrigin;
  vm.gestureOrigin = null;
  return swipeFromDelta(start, pointOf(event));
}

export default {
  swipeDir: swipeDir,
  dirOf: dirOf,
  pointOf: pointOf,
  swipeFromDelta: swipeFromDelta,
  remember: remember,
  take: take
};
