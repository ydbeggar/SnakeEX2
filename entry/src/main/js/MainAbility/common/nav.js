import router from '@system.router';
import Layout from './layout.js';

var MAP = {
  home: { fit: 'pages/index/index', round: 'pages/index_r/index_r' },
  game: { fit: 'pages/game/game', round: 'pages/game_r/game_r' }
};

function target(kind) {
  var entry = MAP[kind];
  if (!entry) {
    return kind;
  }
  return Layout.isRound() ? entry.round : entry.fit;
}

function go(kind) {
  try {
    router.replace({ uri: target(kind) });
  } catch (err) {
    /* ignore */
  }
}

export default {
  HOME: 'home',
  GAME: 'game',
  target: target,
  go: go
};
