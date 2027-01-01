// 한판 장기 · 정통 한국 장기 규칙 엔진 (9열 × 10행)
// 순수 모듈: 브라우저(ES module)와 Node 테스트에서 함께 사용합니다.

export const W = 9;
export const H = 10;

export const SETUPS = ['마상마상', '상마상마', '마상상마', '상마마상'];
export const SETUP_INFO = {
  '마상마상': { label: '마상마상', tag: '귀마', desc: '왼쪽 바깥에 마' },
  '상마상마': { label: '상마상마', tag: '귀마', desc: '오른쪽 바깥에 마' },
  '마상상마': { label: '마상상마', tag: '안상', desc: '마가 양쪽 안쪽' },
  '상마마상': { label: '상마마상', tag: '바깥상', desc: '상이 양쪽 바깥' },
};

export const PIECES = {
  k: { ko: '궁', cho: '楚', han: '漢', score: 0 },
  r: { ko: '차', hanja: '車', score: 13 },
  c: { ko: '포', hanja: '包', score: 7 },
  n: { ko: '마', hanja: '馬', score: 5 },
  e: { ko: '상', hanja: '象', score: 3 },
  a: { ko: '사', hanja: '士', score: 3 },
  p: { ko: '졸', cho: '卒', han: '兵', score: 2 },
};

export const PIECE_VALUE = { k: 0, r: 13, c: 7, n: 5, e: 3, a: 3, p: 2 };
export const HAN_BONUS = 1.5;
export const MAX_SCORE = 72;

export const other = (s) => (s === 'cho' ? 'han' : 'cho');
export const idx = (x, y) => y * W + x;
export const xy = (i) => [i % W, Math.floor(i / W)];
export const inBoard = (x, y) => x >= 0 && x < W && y >= 0 && y < H;

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT_OFF = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const ELEPHANT_OFF = [[3, 2], [3, -2], [-3, 2], [-3, -2], [2, 3], [2, -3], [-2, 3], [-2, -3]];

/** 궁성(3×3) 판별: x 3~5, y 0~2 = 한 궁성 / y 7~9 = 초 궁성 */
export function palaceOf(x, y) {
  if (x < 3 || x > 5) return null;
  if (y >= 0 && y <= 2) return 'han';
  if (y >= 7 && y <= 9) return 'cho';
  return null;
}

/** 궁성 X자 대각선 위의 5개 점(중앙 + 네 귀)인지 */
export function isDiagPoint(x, y) {
  if (x === 4 && (y === 1 || y === 8)) return true;
  if ((x === 3 || x === 5) && (y === 0 || y === 2 || y === 7 || y === 9)) return true;
  return false;
}

export function pieceChar(p) {
  if (!p) return '';
  if (p.t === 'k') return p.s === 'cho' ? '楚' : '漢';
  if (p.t === 'p') return p.s === 'cho' ? '卒' : '兵';
  return PIECES[p.t].hanja;
}

export function pieceName(p) {
  if (!p) return '';
  if (p.t === 'p') return p.s === 'cho' ? '졸' : '병';
  return PIECES[p.t].ko;
}

/** 차림(포진) 문자열을 맨 뒷줄 1,2,6,7열의 기물 배치로 변환 */
function backRankCols(side, setup) {
  const str = SETUPS.includes(setup) ? setup : '마상마상';
  const chars = str.split('');
  // 초는 화면 왼쪽→오른쪽, 한은 한의 시선(화면 오른쪽→왼쪽) 기준
  const cols = side === 'cho' ? [1, 2, 6, 7] : [7, 6, 2, 1];
  const out = [];
  for (let i = 0; i < 4; i++) out.push([cols[i], chars[i] === '마' ? 'n' : 'e']);
  return out;
}

export function createInitialState(choSetup = '마상마상', hanSetup = '마상마상') {
  const board = new Array(W * H).fill(null);
  for (const side of ['cho', 'han']) {
    const setup = side === 'cho' ? choSetup : hanSetup;
    const backY = side === 'cho' ? 9 : 0;
    const dir = side === 'cho' ? -1 : 1; // 자기 진영 안쪽(앞) 방향
    board[idx(0, backY)] = { s: side, t: 'r' };
    board[idx(8, backY)] = { s: side, t: 'r' };
    for (const [cx, ct] of backRankCols(side, setup)) board[idx(cx, backY)] = { s: side, t: ct };
    board[idx(3, backY)] = { s: side, t: 'a' };
    board[idx(5, backY)] = { s: side, t: 'a' };
    board[idx(4, backY + dir)] = { s: side, t: 'k' }; // 궁은 궁성 한가운데
    board[idx(1, backY + 2 * dir)] = { s: side, t: 'c' };
    board[idx(7, backY + 2 * dir)] = { s: side, t: 'c' };
    for (const px of [0, 2, 4, 6, 8]) board[idx(px, backY + 3 * dir)] = { s: side, t: 'p' };
  }
  return {
    board,
    turn: 'cho',
    setup: { cho: SETUPS.includes(choSetup) ? choSetup : '마상마상', han: SETUPS.includes(hanSetup) ? hanSetup : '마상마상' },
    lastMove: null,
    passCount: 0,
  };
}

export function cloneState(state) {
  return {
    ...state,
    board: state.board.map((p) => (p ? { s: p.s, t: p.t } : null)),
    setup: state.setup ? { ...state.setup } : { cho: '마상마상', han: '마상마상' },
    lastMove: state.lastMove ? JSON.parse(JSON.stringify(state.lastMove)) : null,
  };
}

export function findKing(board, side) {
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (p && p.s === side && p.t === 'k') return i;
  }
  return -1;
}

/** 기물 하나의 의사(擬似) 합법 이동 목록 (자기 궁 노출 여부는 검사하지 않음) */
export function pseudoTargets(board, x, y, p) {
  const out = [];
  const s = p.s;
  const t = p.t;
  const add = (nx, ny) => {
    if (!inBoard(nx, ny)) return;
    const q = board[idx(nx, ny)];
    if (q && q.s === s) return;
    out.push(idx(nx, ny));
  };

  if (t === 'r') {
    // 차: 직선 + 궁성 대각선
    for (const [dx, dy] of ORTHO) {
      let nx = x + dx, ny = y + dy;
      while (inBoard(nx, ny)) {
        const q = board[idx(nx, ny)];
        if (!q) out.push(idx(nx, ny));
        else { if (q.s !== s) out.push(idx(nx, ny)); break; }
        nx += dx; ny += dy;
      }
    }
    if (isDiagPoint(x, y)) {
      for (const [dx, dy] of DIAG) {
        let nx = x + dx, ny = y + dy;
        while (isDiagPoint(nx, ny)) {
          const q = board[idx(nx, ny)];
          if (!q) out.push(idx(nx, ny));
          else { if (q.s !== s) out.push(idx(nx, ny)); break; }
          nx += dx; ny += dy;
        }
      }
    }
  } else if (t === 'c') {
    // 포: 정확히 하나의 기물(포 제외)을 넘어서만 이동/포획, 포는 포를 넘거나 잡을 수 없음
    for (const [dx, dy] of ORTHO) {
      let nx = x + dx, ny = y + dy, screen = false;
      while (inBoard(nx, ny)) {
        const q = board[idx(nx, ny)];
        if (!screen) {
          if (q) { if (q.t === 'c') break; screen = true; }
        } else if (!q) {
          out.push(idx(nx, ny));
        } else {
          if (q.s !== s && q.t !== 'c') out.push(idx(nx, ny));
          break;
        }
        nx += dx; ny += dy;
      }
    }
    if (isDiagPoint(x, y)) {
      for (const [dx, dy] of DIAG) {
        const line = [];
        let nx = x + dx, ny = y + dy;
        while (isDiagPoint(nx, ny)) { line.push(idx(nx, ny)); nx += dx; ny += dy; }
        let screen = false;
        for (const ti of line) {
          const q = board[ti];
          if (!screen) {
            if (q) { if (q.t === 'c') break; screen = true; }
          } else if (!q) {
            out.push(ti);
          } else {
            if (q.s !== s && q.t !== 'c') out.push(ti);
            break;
          }
        }
      }
    }
  } else if (t === 'n') {
    // 마: 직선 1칸(멱) + 대각선 1칸
    for (const [dx, dy] of ORTHO) {
      const lx = x + dx, ly = y + dy;
      if (!inBoard(lx, ly) || board[idx(lx, ly)]) continue;
      const cand = dx !== 0
        ? [[x + 2 * dx, y - 1], [x + 2 * dx, y + 1]]
        : [[x - 1, y + 2 * dy], [x + 1, y + 2 * dy]];
      for (const [nx, ny] of cand) add(nx, ny);
    }
  } else if (t === 'e') {
    // 상: 직선 1칸(1차 멱) + 대각선 1칸(2차 멱) + 대각선 1칸
    for (const [dx, dy] of ORTHO) {
      const l1x = x + dx, l1y = y + dy;
      if (!inBoard(l1x, l1y) || board[idx(l1x, l1y)]) continue;
      const cand = dx !== 0
        ? [[x + 2 * dx, y - 1, x + 3 * dx, y - 2], [x + 2 * dx, y + 1, x + 3 * dx, y + 2]]
        : [[x - 1, y + 2 * dy, x - 2, y + 3 * dy], [x + 1, y + 2 * dy, x + 2, y + 3 * dy]];
      for (const [l2x, l2y, nx, ny] of cand) {
        if (inBoard(l2x, l2y) && board[idx(l2x, l2y)]) continue;
        add(nx, ny);
      }
    }
  } else if (t === 'k' || t === 'a') {
    // 궁·사: 자기 궁성 안에서 선을 따라 한 칸 (직선 + X자 대각선)
    for (const [dx, dy] of ORTHO) {
      const nx = x + dx, ny = y + dy;
      if (palaceOf(nx, ny) === s) add(nx, ny);
    }
    if (isDiagPoint(x, y)) {
      for (const [dx, dy] of DIAG) {
        const nx = x + dx, ny = y + dy;
        if (isDiagPoint(nx, ny) && palaceOf(nx, ny) === s) add(nx, ny);
      }
    }
  } else if (t === 'p') {
    // 졸/병: 앞·좌·우 1칸 + 상대 궁성 안에서는 대각선 전진
    const fwd = s === 'cho' ? -1 : 1;
    add(x, y + fwd);
    add(x - 1, y);
    add(x + 1, y);
    const opp = other(s);
    if (palaceOf(x, y) === opp && isDiagPoint(x, y)) {
      for (const dx of [-1, 1]) {
        const nx = x + dx, ny = y + fwd;
        if (palaceOf(nx, ny) === opp && isDiagPoint(nx, ny)) add(nx, ny);
      }
    }
  }
  return out;
}

/** target 칸이 bySide의 어떤 기물에게 공격받는지 (직접 스캔) */
export function isAttacked(b, ti, by) {
  const tx = ti % W, ty = Math.floor(ti / W);
  const targetIsCannon = !!(b[ti] && b[ti].t === 'c'); // 포는 포를 잡을 수 없다

  // 직선: 차 / 포(정확히 1개, 포가 아닌 기물을 넘어서)
  for (const [dx, dy] of ORTHO) {
    let nx = tx + dx, ny = ty + dy, first = null;
    while (inBoard(nx, ny)) {
      const q = b[idx(nx, ny)];
      if (q) {
        if (!first) {
          if (q.s === by && q.t === 'r') return true;
          first = q;
        } else {
          if (!targetIsCannon && q.s === by && q.t === 'c' && first.t !== 'c') return true;
          break;
        }
      }
      nx += dx; ny += dy;
    }
  }

  // 궁성 대각선: 차 / 포
  if (isDiagPoint(tx, ty)) {
    for (const [dx, dy] of DIAG) {
      let nx = tx + dx, ny = ty + dy, first = null;
      while (isDiagPoint(nx, ny)) {
        const q = b[idx(nx, ny)];
        if (q) {
          if (!first) {
            if (q.s === by && q.t === 'r') return true;
            first = q;
          } else {
            if (!targetIsCannon && q.s === by && q.t === 'c' && first.t !== 'c') return true;
            break;
          }
        }
        nx += dx; ny += dy;
      }
    }
  }

  // 마
  for (const [dx, dy] of KNIGHT_OFF) {
    const ax = tx + dx, ay = ty + dy;
    if (!inBoard(ax, ay)) continue;
    const q = b[idx(ax, ay)];
    if (!q || q.s !== by || q.t !== 'n') continue;
    const lx = Math.abs(dx) === 2 ? ax - Math.sign(dx) : ax;
    const ly = Math.abs(dy) === 2 ? ay - Math.sign(dy) : ay;
    if (!b[idx(lx, ly)]) return true;
  }

  // 상
  for (const [dx, dy] of ELEPHANT_OFF) {
    const ax = tx + dx, ay = ty + dy;
    if (!inBoard(ax, ay)) continue;
    const q = b[idx(ax, ay)];
    if (!q || q.s !== by || q.t !== 'e') continue;
    const sx = Math.sign(dx), sy = Math.sign(dy);
    let l1x, l1y, l2x, l2y;
    if (Math.abs(dx) === 3) {
      l1x = ax - sx; l1y = ay;
      l2x = ax - 2 * sx; l2y = ay - sy;
    } else {
      l1x = ax; l1y = ay - sy;
      l2x = ax - sx; l2y = ay - 2 * sy;
    }
    if (!b[idx(l1x, l1y)] && !b[idx(l2x, l2y)]) return true;
  }

  // 궁·사 (같은 궁성 안에서 직선/대각선 한 칸)
  const pal = palaceOf(tx, ty);
  if (pal) {
    for (const [dx, dy] of ORTHO) {
      const nx = tx + dx, ny = ty + dy;
      if (palaceOf(nx, ny) === pal) {
        const q = b[idx(nx, ny)];
        if (q && q.s === by && (q.t === 'k' || q.t === 'a')) return true;
      }
    }
    if (isDiagPoint(tx, ty)) {
      for (const [dx, dy] of DIAG) {
        const nx = tx + dx, ny = ty + dy;
        if (isDiagPoint(nx, ny)) {
          const q = b[idx(nx, ny)];
          if (q && q.s === by && (q.t === 'k' || q.t === 'a')) return true;
        }
      }
    }
  }

  // 졸/병
  const fwd = by === 'cho' ? -1 : 1;
  {
    const ay = ty - fwd;
    if (inBoard(tx, ay)) {
      const q = b[idx(tx, ay)];
      if (q && q.s === by && q.t === 'p') return true;
    }
  }
  for (const dx of [-1, 1]) {
    const ax = tx + dx;
    if (inBoard(ax, ty)) {
      const q = b[idx(ax, ty)];
      if (q && q.s === by && q.t === 'p') return true;
    }
    const ay = ty - fwd;
    if (inBoard(ax, ay) && palaceOf(ax, ay) === other(by) && isDiagPoint(ax, ay)
        && palaceOf(tx, ty) === other(by) && isDiagPoint(tx, ty)) {
      const q = b[idx(ax, ay)];
      if (q && q.s === by && q.t === 'p') return true;
    }
  }
  return false;
}

export function isKingInCheck(board, side) {
  const k = findKing(board, side);
  if (k < 0) return false;
  return isAttacked(board, k, other(side));
}

/** 빅장: 두 궁이 같은 열에서 사이에 아무 기물 없이 마주 보는 상태 */
export function kingFacing(board) {
  const ck = findKing(board, 'cho'), hk = findKing(board, 'han');
  if (ck < 0 || hk < 0) return false;
  const cx = ck % W, cy = Math.floor(ck / W);
  const hx = hk % W, hy = Math.floor(hk / W);
  if (cx !== hx) return false;
  const y0 = Math.min(cy, hy) + 1, y1 = Math.max(cy, hy);
  for (let y = y0; y < y1; y++) if (board[idx(cx, y)]) return false;
  return true;
}

/** 의사 합법 수 전체 */
export function generateMoves(state, side = state.turn) {
  const b = state.board;
  const moves = [];
  for (let i = 0; i < W * H; i++) {
    const p = b[i];
    if (!p || p.s !== side) continue;
    const x = i % W, y = Math.floor(i / W);
    for (const to of pseudoTargets(b, x, y, p)) {
      moves.push({ from: i, to, piece: p, capture: b[to] || null });
    }
  }
  return moves;
}

/** 합법 수: 자기 궁이 장군에 걸리거나 빅장을 만들지 않는 수 */
export function legalMoves(state, side = state.turn) {
  const b = state.board;
  const opp = other(side);
  const kingIdx = findKing(b, side);
  const sim = b.slice();
  const res = [];
  for (let i = 0; i < W * H; i++) {
    const p = b[i];
    if (!p || p.s !== side) continue;
    const x = i % W, y = Math.floor(i / W);
    const targets = pseudoTargets(b, x, y, p);
    for (const to of targets) {
      const cap = sim[to];
      sim[i] = null;
      sim[to] = p;
      const kIdx = i === kingIdx ? to : kingIdx;
      let ok = true;
      if (kIdx >= 0 && isAttacked(sim, kIdx, opp)) ok = false;
      if (ok && kingFacing(sim)) ok = false;
      sim[i] = p;
      sim[to] = cap || null;
      if (ok) res.push({ from: i, to, piece: p, capture: cap || null });
    }
  }
  return res;
}

export function applyMove(state, move) {
  const board = state.board.slice();
  const p = board[move.from];
  const cap = board[move.to] || null;
  board[move.from] = null;
  board[move.to] = p ? { s: p.s, t: p.t } : null;
  const turn = other(state.turn);
  const ns = {
    ...state,
    board,
    turn,
    passCount: 0,
    lastMove: {
      from: move.from,
      to: move.to,
      piece: p ? { s: p.s, t: p.t } : null,
      capture: cap ? { s: cap.s, t: cap.t } : null,
      pass: false,
    },
  };
  const oppKing = findKing(board, turn);
  ns.lastMove.check = p && oppKing >= 0 ? isAttacked(board, oppKing, p.s) : false;
  ns.lastMove.bigjang = kingFacing(board);
  return ns;
}

export function applyPass(state) {
  const turn = other(state.turn);
  return {
    ...state,
    turn,
    passCount: (state.passCount || 0) + 1,
    lastMove: { from: -1, to: -1, piece: null, capture: null, pass: true, check: false, bigjang: false },
  };
}

export function canPass(state) {
  const side = state.turn;
  if (isKingInCheck(state.board, side)) return false;
  if (kingFacing(state.board)) return false;
  return legalMoves(state, side).length > 0;
}

/** 현재 국면 상태: 종료 여부·승자·사유·장군 여부 */
export function getStatus(state) {
  const side = state.turn;
  const opp = other(side);
  if (findKing(state.board, side) < 0) {
    return { over: true, winner: opp, reason: 'king_captured', inCheck: false, moves: [] };
  }
  const inCheck = isKingInCheck(state.board, side);
  const moves = legalMoves(state, side);
  if (moves.length === 0) {
    return { over: true, winner: opp, reason: inCheck ? 'checkmate' : 'stalemate', inCheck, moves };
  }
  if (kingFacing(state.board)) {
    return { over: true, winner: null, reason: 'bigjang', inCheck, moves };
  }
  if ((state.passCount || 0) >= 2) {
    return { over: true, winner: null, reason: 'draw_pass', inCheck, moves };
  }
  return { over: false, winner: null, reason: null, inCheck, moves };
}

/** 점수제 계산: 차13·포7·마5·상3·사3·졸/병2 (+ 한 덤 1.5), 한쪽 만점 72점 */
export function calcScore(board) {
  let cho = 0, han = 0;
  for (const p of board) {
    if (!p || p.t === 'k') continue;
    const v = PIECE_VALUE[p.t] || 0;
    if (p.s === 'cho') cho += v; else han += v;
  }
  return { cho, han: han + HAN_BONUS, choRaw: cho, hanRaw: han, hanBonus: HAN_BONUS, max: MAX_SCORE };
}

export function decideByScore(board) {
  const s = calcScore(board);
  let winner = null;
  if (s.cho > s.han) winner = 'cho';
  else if (s.han > s.cho) winner = 'han';
  return { winner, score: s };
}

const FILES = 'abcdefghi';
export function sqName(i) {
  if (i < 0) return '';
  const x = i % W, y = Math.floor(i / W);
  return FILES[x] + (y + 1);
}

/** 기보용 간단 표기: "車 b10→b8" / "卒 e7→e6" 등 */
export function moveNotation(move, side) {
  if (move.pass) return `${side === 'cho' ? '楚' : '漢'} · 한수 쉼`;
  const p = move.piece ? { s: side, t: move.piece.t } : null;
  const ch = pieceChar(p);
  const cap = move.capture ? ' ✕' : '';
  return `${side === 'cho' ? '楚' : '漢'} · ${ch} ${sqName(move.from)}→${sqName(move.to)}${cap}`;
}

// ───────────────────────── AI 엔진 ─────────────────────────
const AI_VAL = { k: 100000, r: 130, c: 70, n: 50, e: 30, a: 30, p: 20 };
const AI_HAN_BONUS = 15;
const MATE = 60000;

/** 기물별 위치 보너스. adv = 자기 뒷줄에서 상대쪽으로 전진한 정도(9=자기 뒷줄, 0=상대 뒷줄), center = 0..4 */
function aiPosBonus(p, x, y) {
  const adv = p.s === 'cho' ? y : 9 - y;
  const center = 4 - Math.abs(x - 4);
  switch (p.t) {
    case 'p': // 졸/병: 전진 + 중앙 선호
      return (6 - adv) * 3 + center;
    case 'n': // 마: 전개·중앙, 양끝(0/8열) 감점, 강 건너면 가점
      return center * 2 + (adv <= 8 ? 4 : 0) + (adv <= 4 ? 6 : 0) - ((x === 0 || x === 8) ? 6 : 0);
    case 'e': // 상: 자기 진영 수비(강 건너면 감점), 전개 가점
      return center + (adv >= 5 ? 2 : -5) + (adv <= 8 ? 1 : 0);
    case 'c': // 포: 중앙 파일 선호
      return center * 2 + (x === 4 ? 4 : 0);
    case 'r': // 차: 중앙 파일(열린 줄 가점은 evaluateBoard에서)
      return x === 4 ? 3 : 0;
    default:
      return 0;
  }
}

/** 초 기준 평가 점수 (양수 = 초 유리) */
export function evaluateBoard(board) {
  let score = -AI_HAN_BONUS;
  const pawnCol = { cho: new Array(W).fill(0), han: new Array(W).fill(0) };
  const rooks = [];
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (!p) continue;
    const x = i % W, y = (i / W) | 0;
    let v = AI_VAL[p.t] || 0;
    if (p.t !== 'k') v += aiPosBonus(p, x, y);
    if (p.t === 'p') pawnCol[p.s][x]++;
    else if (p.t === 'r') rooks.push([p.s, x, y]);
    score += p.s === 'cho' ? v : -v;
  }
  // 차: 열린 줄(양쪽 졸 없음) +8 · 반열린 줄(상대 졸만) +4 · 강 건너 진입 +3
  for (const [s, x, y] of rooks) {
    const opp = s === 'cho' ? 'han' : 'cho';
    let b = 0;
    if (!pawnCol[s][x]) b += pawnCol[opp][x] ? 4 : 8;
    if ((s === 'cho' ? y : 9 - y) <= 4) b += 3;
    score += s === 'cho' ? b : -b;
  }
  return score;
}

function evalForSide(state, side) {
  const e = evaluateBoard(state.board);
  return side === 'cho' ? e : -e;
}

function orderMoves(moves) {
  for (const m of moves) {
    let s = 0;
    if (m.capture) s += 10000 + (AI_VAL[m.capture.t] || 0) * 10 - (AI_VAL[m.piece.t] || 0);
    const fy = Math.floor(m.from / W), ty = Math.floor(m.to / W);
    s += aiPosBonus(m.piece, m.to % W, ty) - aiPosBonus(m.piece, m.from % W, fy);
    m._s = s;
  }
  moves.sort((a, b) => b._s - a._s);
  return moves;
}

function negamax(state, depth, alpha, beta, ctx) {
  ctx.nodes++;
  const side = state.turn;
  if (ctx.abort) return evalForSide(state, side);
  if ((ctx.nodes & 255) === 0 && Date.now() - ctx.start > ctx.budget) { ctx.abort = true; return evalForSide(state, side); }
  if (findKing(state.board, side) < 0) return -MATE + (10 - depth);
  const moves = legalMoves(state, side);
  if (moves.length === 0) return -MATE + (10 - depth);
  if (depth <= 0) return evalForSide(state, side);
  orderMoves(moves);
  let best = -Infinity;
  for (const m of moves) {
    const ns = applyMove(state, m);
    const sc = -negamax(ns, depth - 1, -beta, -alpha, ctx);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
    if (ctx.abort) break;
  }
  return best;
}

/** 레벨: '초급' | '중급' | '고급' (또는 1|2|3) */
export function chooseAIMove(state, level = '중급') {
  const side = state.turn;
  const moves = legalMoves(state, side);
  if (!moves.length) return null;
  const lv = level === 1 || level === '초급' ? 1 : level === 3 || level === '고급' ? 3 : 2;

  if (lv === 1) {
    // 초급: 랜덤 + 기물 획득 우선
    const caps = moves.filter((m) => m.capture);
    if (caps.length && Math.random() < 0.7) {
      // 가끔은 아무 기물이나, 대체로 높은 점수 기물을 노림
      caps.sort((a, b) => (PIECE_VALUE[b.capture.t] || 0) - (PIECE_VALUE[a.capture.t] || 0));
      const pick = Math.random() < 0.6 ? 0 : Math.floor(Math.random() * caps.length);
      return caps[pick];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = lv === 3 ? 3 : 2;
  const ctx = { start: Date.now(), budget: lv === 3 ? 2600 : 900, nodes: 0, abort: false };

  // 반복 심화 + 루트 무브 오더링(이전 결과 우선)
  orderMoves(moves);
  let ordered = moves;
  let bestMove = ordered[0];
  for (let d = 1; d <= depth; d++) {
    let alpha = -Infinity;
    let localBest = null;
    let localBestScore = -Infinity;
    for (const m of ordered) {
      const ns = applyMove(state, m);
      const sc = -negamax(ns, d - 1, -Infinity, -alpha, ctx);
      // 아주 작은 난수로 같은 국면의 단조로움 방지
      const jitter = Math.random() * 0.01;
      if (sc + jitter > localBestScore) {
        localBestScore = sc + jitter;
        localBest = m;
        alpha = Math.max(alpha, sc);
      }
      if (ctx.abort) break;
    }
    if (localBest) {
      bestMove = localBest;
      // 이번 깊이에서 좋았던 수를 앞으로
      ordered = [bestMove, ...ordered.filter((m) => m !== bestMove)];
    }
    if (ctx.abort) break;
    if (Math.abs(localBestScore) > MATE - 100) break; // 외통수 확인 시 조기 종료
  }
  return bestMove;
}

/**
 * 빠른 매칭 폴백용 '사람 같은' 봇 (17~18급 상대)
 * - 기본기: 3-ply(내 수 → 상대 최선 응수 → 내 만회 수) α-β 탐색 + 기물 보호·전개·궁 수비 평가
 *   → 차/포/마/상을 공짜로 바치는 블런더 제거, 1~2수 위협 대응
 * - 인간미: 대부분(약 80%)은 최선/차선 수, 가끔(약 10~22%)만 깊이 3에서도 손실 8~38cp 이내인
 *   '자연스러운 작은 실수'(포진 헛수·졸/상/사 손해·수비 늦음)를 둠. 마(50) 이상 헌납은 후보에서 제외.
 * - 이미 크게 뒤지면 실수 확률을 낮춰 끝까지 적당히 저항.
 * @param {object} state 봇 차례의 상태
 * @param {number} moveNo 현재까지 진행된 수(플라이)
 * @param {object} [trace] 검증용 선택 추적(선택): { decision, mistakeProb, bestScore }
 */
export function chooseSmartLoseMove(state, moveNo = 0, trace = null) {
  const side = state.turn;
  const moves = legalMoves(state, side);
  if (!moves.length) return null;
  if (moves.length === 1) { if (trace) { trace.decision = 'only'; } return moves[0]; }
  orderMoves(moves);
  // 동점 수는 난수로 섞어 매 판·매 국면 같은 수만 반복하지 않게
  for (const m of moves) m._s += Math.random() * 0.9;
  moves.sort((a, b) => b._s - a._s);
  const ctx = { start: Date.now(), budget: 800, nodes: 0, abort: false };

  // ① 깊이 2 정밀 스캔: 모든 루트 수의 정확한 점수(상대 최선 응수 + 평가)
  //    → 자연스러운 실수 후보 분류용 + 깊이 3가 시간 초과로 중단됐을 때의 폴백
  const scored = [];
  for (const m of moves) {
    const ns = applyMove(state, m);
    const sc = -negamax(ns, 1, -Infinity, Infinity, ctx);
    scored.push({ m, sc });
    if (ctx.abort) break;
  }
  const fullScan = scored.length === moves.length;
  if (!fullScan) ctx.abort = false; // 부분 결과라도 폴백으로는 쓸 수 있게
  const sorted2 = scored.slice().sort((a, b) => b.sc - a.sc);
  let best = sorted2[0].m;
  let bestScore = sorted2[0].sc;
  if (bestScore > MATE - 2000) { if (trace) { trace.decision = 'mate'; trace.bestScore = bestScore; } return best; } // 즉시 외통수/대형 포획은 놓치지 않음

  // ② 깊이 3 PVS(주 수 → 상대 응수 → 내 만회 수). 예산이 남아 있을 때만
  if (Date.now() - ctx.start < ctx.budget * 0.5) {
    const ordered = [sorted2[0].m, ...moves.filter((m) => m !== sorted2[0].m)];
    const r3 = pvsRoot(state, ordered, 3, ctx);
    if (r3.best && (!ctx.abort || r3.processed > 0)) { best = r3.best; bestScore = r3.bestScore; }
  }
  if (bestScore > MATE - 2000) { if (trace) { trace.decision = 'mate'; trace.bestScore = bestScore; } return best; }

  // ③ 가끔만 '아~ 그거 못 봤네' 수준의 작은 실수
  const q = botMistakeProb(moveNo, bestScore);
  if (trace) { trace.decision = 'best'; trace.mistakeProb = q; trace.bestScore = bestScore; }
  if (fullScan && Math.random() < q) {
    const mm = pickNaturalMistake(state, scored, best, bestScore, ctx, trace);
    if (mm) { if (trace) trace.decision = 'mistake'; return mm; }
  }
  return best;
}

/** 루트 α-β(PVS). 첫 수는 정밀 탐색, 나머지는 null-window 프로브 후 필요 시 재탐색 */
function pvsRoot(state, ordered, depth, ctx) {
  let alpha = -Infinity;
  let best = null, bestScore = -Infinity, processed = 0;
  for (let i = 0; i < ordered.length; i++) {
    const m = ordered[i];
    const ns = applyMove(state, m);
    let sc = -negamax(ns, depth - 1, i === 0 ? -Infinity : -alpha - 1, i === 0 ? Infinity : -alpha, ctx);
    if (ctx.abort) break;
    if (i > 0 && sc > alpha) {
      sc = -negamax(ns, depth - 1, -Infinity, -alpha, ctx);
      if (ctx.abort) break;
    }
    processed++;
    if (sc > bestScore) { bestScore = sc; best = m; }
    if (sc > alpha) alpha = sc;
    if (bestScore > MATE - 100) break;
  }
  return { best, bestScore, processed };
}

/** 이 수의 (봇 관점) 점수가 X보다 큰가 — 깊이 depth null-window 프로브 */
function scoreAbove(state, m, depth, X, ctx) {
  const ns = applyMove(state, m);
  const v = -negamax(ns, depth - 1, -X - 1, -X, ctx);
  return v > X;
}

/** 턴별 실수 확률: 초반 16% · 중반 35% · 종반 24%, 크게 뒤지면 더 줄여 끝까지 저항 */
function botMistakeProb(moveNo, score) {
  let q;
  if (moveNo < 10) q = 0.16;
  else if (moveNo < 44) q = 0.35;
  else q = 0.24;
  if (score < -120) q *= 0.45;
  else if (score < -40) q *= 0.7;
  return q;
}

/** 이 수 직후 상대가 바로 벌 수 있는 순기물 손익 (AI_VAL 단위, 음수 = 손해). 실수 후보의 안전장치용 */
function immediateMaterialLoss(state, move) {
  const side = state.turn;
  const opp = other(side);
  const ns0 = applyMove(state, move);
  let oppBest = 0;
  for (const om of legalMoves(ns0, opp)) {
    if (!om.capture) continue;
    const ns = applyMove(ns0, om);
    let recover = 0;
    for (const r of legalMoves(ns, side)) if (r.capture) recover = Math.max(recover, AI_VAL[r.capture.t] || 0);
    const gain = (AI_VAL[om.capture.t] || 0) - recover;
    if (gain > oppBest) oppBest = gain;
  }
  const took = move.capture ? (AI_VAL[move.capture.t] || 0) : 0;
  return took - oppBest;
}

/**
 * 자연스러운 작은 실수 하나 고르기.
 * 깊이 2 손실이 밴드에 들고, 깊이 3에서도 손실이 [MIN_LOSS, maxLoss] 안인 수만 채택.
 * → 마(50)·포(70)·차(130) 헌납이나 외통수 방치는 어떤 경우에도 나오지 않음.
 */
function pickNaturalMistake(state, scored, bestMove, bestScore, ctx, trace = null) {
  const MIN_LOSS = 8;
  const maxLoss = bestScore < -120 ? 22 : 38;
  const best2 = Math.max(...scored.map((x) => x.sc));
  const cands = [];
  for (const x of scored) {
    if (x.m === bestMove) continue;
    if (x.sc < -MATE + 3000) continue; // 외통/대참사 제외
    const loss2 = best2 - x.sc;
    if (loss2 < MIN_LOSS - 2 || loss2 > maxLoss + 14) continue;
    cands.push({ m: x.m, loss2 });
  }
  if (trace) trace.cands = cands.length;
  if (!cands.length) return null;
  // '작은 실수' 느낌: 손실이 10~30cp 근처인 수를 우선, 약간의 난수로 매번 다르게
  for (const c of cands) c.r = Math.abs(c.loss2 - 20) + Math.random() * 10;
  cands.sort((a, b) => a.r - b.r);
  for (const c of cands.slice(0, 10)) {
    if (trace) trace.tried = (trace.tried || 0) + 1;
    if (ctx.abort || Date.now() - ctx.start > ctx.budget) return null;
    // 안전장치: 상대가 바로 마(50) 이상을 공짜로 가져가는 수는 절대 실수 후보로 안 씀 (상·사 30cp까지 허용)
    if (immediateMaterialLoss(state, c.m) < -35) continue;
    // 깊이 3에서도 손실 ≤ maxLoss 인가?
    if (!scoreAbove(state, c.m, 3, bestScore - maxLoss - 1, ctx)) continue;
    // 정말 '실수'인가(손실 ≥ MIN_LOSS)? — 최선급 수면 실수 후보로 안 씀
    if (scoreAbove(state, c.m, 3, bestScore - MIN_LOSS, ctx)) continue;
    if (ctx.abort) return null;
    return c.m;
  }
  return null;
}

/** 수순 검증용: 상태를 사람이 읽기 쉬운 문자열로 (디버그) */
export function boardToString(board) {
  let s = '';
  for (let y = 0; y < H; y++) {
    let line = '';
    for (let x = 0; x < W; x++) {
      const p = board[idx(x, y)];
      line += p ? pieceChar(p) : '·';
    }
    s += line + '\n';
  }
  return s;
}
