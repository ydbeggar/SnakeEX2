import storage from '@system.storage';

var KEY_PREFS = 'sn_prefs';
var KEY_SCORES = 'sn_scores';
var KEY_SAVE = 'sn_save';
var KEY_GO = 'sn_go';
var READ_TIMEOUT_MS = 600;

function get(key, fallback, done) {
  var finished = false;
  var timer = 0;
  function complete(value) {
    if (finished) {
      return;
    }
    finished = true;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    done(value);
  }
  try {
    storage.get({
      key: key,
      default: fallback,
      success: function (value) {
        complete(typeof value === 'string' ? value : fallback);
      },
      fail: function () {
        complete(fallback);
      }
    });
    if (!finished) {
      timer = setTimeout(function () {
        timer = 0;
        complete(fallback);
      }, READ_TIMEOUT_MS);
    }
  } catch (err) {
    complete(fallback);
  }
}

function set(key, value, done) {
  try {
    storage.set({
      key: key,
      value: value,
      success: function () {
        if (done) {
          done(true);
        }
      },
      fail: function () {
        if (done) {
          done(false);
        }
      }
    });
  } catch (err) {
    if (done) {
      done(false);
    }
  }
}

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

function parsePrefs(raw) {
  var out = { sound: true, mode: 0, maze: -1, speed: 0 };
  if (!raw || typeof raw !== 'string') {
    return out;
  }
  var p = raw.split('|');
  if (p.length < 4) {
    return out;
  }
  out.sound = p[0] !== '0';
  out.mode = clampInt(p[1], 0, 1, 0);
  out.maze = clampInt(p[2], -1, 4, -1);
  out.speed = clampInt(p[3], 0, 8, 0);
  return out;
}

function packPrefs(prefs) {
  return (prefs.sound ? '1' : '0') + '|' + prefs.mode + '|' + prefs.maze + '|' + prefs.speed;
}

function parseScores(raw) {
  var out = { bestClassic: 0, bestLen: 0, bestExtreme: 0, bestLevel: 0 };
  if (!raw || typeof raw !== 'string') {
    return out;
  }
  var p = raw.split(',');
  if (p.length >= 4) {
    out.bestClassic = clampInt(p[0], 0, 999999, 0);
    out.bestLen = clampInt(p[1], 0, 999, 0);
    out.bestExtreme = clampInt(p[2], 0, 999999, 0);
    out.bestLevel = clampInt(p[3], 0, 9999, 0);
  }
  return out;
}

function packScores(sc) {
  return sc.bestClassic + ',' + sc.bestLen + ',' + sc.bestExtreme + ',' + sc.bestLevel;
}

export default {
  parsePrefs: parsePrefs,
  packPrefs: packPrefs,
  parseScores: parseScores,
  packScores: packScores,
  loadHome: function (done) {
    get(KEY_PREFS, '1|0|-1|0', function (rawPrefs) {
      get(KEY_SCORES, '0,0,0,0', function (rawScores) {
        get(KEY_SAVE, '', function (rawSave) {
          done(parsePrefs(rawPrefs), parseScores(rawScores), typeof rawSave === 'string' ? rawSave : '');
        });
      });
    });
  },
  loadPrefs: function (done) {
    get(KEY_PREFS, '1|0|-1|0', function (raw) {
      done(parsePrefs(raw));
    });
  },
  savePrefs: function (prefs, done) {
    set(KEY_PREFS, packPrefs(prefs), done);
  },
  loadScores: function (done) {
    get(KEY_SCORES, '0,0,0,0', function (raw) {
      done(parseScores(raw));
    });
  },
  saveScores: function (scores, done) {
    set(KEY_SCORES, packScores(scores), done);
  },
  loadSave: function (done) {
    get(KEY_SAVE, '', function (raw) {
      done(typeof raw === 'string' ? raw : '');
    });
  },
  saveRun: function (str, done) {
    if (!str || str.length >= 124) {
      if (done) {
        done(false);
      }
      return;
    }
    set(KEY_SAVE, str, done);
  },
  clearSave: function (done) {
    set(KEY_SAVE, '', done);
  },
  setGo: function (value, done) {
    set(KEY_GO, value === 'resume' ? 'resume' : 'new', done);
  },
  getGo: function (done) {
    get(KEY_GO, 'new', function (raw) {
      done(raw === 'resume' ? 'resume' : 'new');
    });
  }
};
