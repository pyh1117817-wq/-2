// 탑골 장기왕 · Supabase REST + Realtime(WebSocket) 클라이언트
// 공개 anon(publishable) 키만 사용합니다. service_role/PAT는 절대 넣지 않습니다.

export const SUPABASE_URL = 'https://sxdzmuonrxeewimhdkgq.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN4ZHptdW9ucnhlZXdpbWhka2dxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyMTIyMDUsImV4cCI6MjExMzc4ODIwNX0.O2r3SUvPw4QqDokDDaxpPCO0NIsk3UTbbhxaXJ0UxmQ';
const REST = SUPABASE_URL + '/rest/v1';

function headers(extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function req(path, { method = 'GET', body, prefer, timeout = 15000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const h = headers(prefer ? { Prefer: prefer } : {});
    const res = await fetch(REST + path, {
      method,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    if (!res.ok) {
      const err = new Error((data && data.message) || `HTTP ${res.status}`);
      err.status = res.status; err.body = data;
      throw err;
    }
    return data;
  } finally { clearTimeout(timer); }
}

const enc = (v) => encodeURIComponent(v);

// ── 방(room) API ────────────────────────────────────────────────
export async function createRoom(payload) {
  const rows = await req('/janggi_rooms', { method: 'POST', body: payload, prefer: 'return=representation' });
  return Array.isArray(rows) ? rows[0] : rows;
}

export async function getRoomById(id) {
  const rows = await req(`/janggi_rooms?id=eq.${enc(id)}&select=*`);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

export async function getRoomByCode(code) {
  const rows = await req(`/janggi_rooms?room_code=eq.${enc(code)}&select=*`);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

export async function findWaitingPublicRooms() {
  return await req(`/janggi_rooms?status=eq.waiting&is_public=eq.true&order=created_at.asc&limit=20&select=*`) || [];
}

/** 대기 중인 방에 입장(한 측으로 참가). 조건부 PATCH — 먼저 들어온 사람만 성공 */
export async function joinRoom(roomId, patch) {
  const rows = await req(`/janggi_rooms?id=eq.${enc(roomId)}&status=eq.waiting`, {
    method: 'PATCH', body: patch, prefer: 'return=representation',
  });
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

/** 조건부 방 갱신: expectTurn/expectStatus/expectUpdatedAt이 현재 값과 같을 때만 적용 */
export async function updateRoom(roomId, patch, { expectTurn, expectStatus, expectUpdatedAt } = {}) {
  let q = `/janggi_rooms?id=eq.${enc(roomId)}`;
  if (expectTurn) q += `&turn=eq.${expectTurn}`;
  if (expectStatus) q += `&status=eq.${expectStatus}`;
  if (expectUpdatedAt) q += `&updated_at=eq.${enc(expectUpdatedAt)}`;
  const rows = await req(q, { method: 'PATCH', body: patch, prefer: 'return=representation' });
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

/** 오래된 대기방 만료 처리(정리) */
export async function expireRoom(roomId) {
  try {
    await updateRoom(roomId, { status: 'finished', winner: null, end_reason: 'expired', updated_at: new Date().toISOString() }, { expectStatus: 'waiting' });
  } catch { /* ignore */ }
}

export async function findPlayingRooms() {
  return (await req(`/janggi_rooms?status=eq.playing&order=updated_at.desc&limit=20&select=*`)) || [];
}

// ── 채팅 메시지 API ────────────────────────────────────────────
export async function sendMessage(msg) {
  const rows = await req('/janggi_messages', { method: 'POST', body: msg, prefer: 'return=representation' });
  return Array.isArray(rows) ? rows[0] : rows;
}

export async function getMessages(roomId, afterId = 0) {
  let q = `/janggi_messages?room_id=eq.${enc(roomId)}&order=id.asc&limit=200&select=*`;
  if (afterId) q += `&id=gt.${afterId}`;
  return (await req(q)) || [];
}

export async function getRecentHunsu(roomId, senderId) {
  return (await req(`/janggi_messages?room_id=eq.${enc(roomId)}&sender_id=eq.${enc(senderId)}&kind=eq.hunsu&order=id.desc&limit=1&select=*`)) || [];
}

// ── 닉네임 선점 API (중복 방지 + 한 번 확정하면 변경 불가) ──────
// janggi_nicknames: SELECT/INSERT 만 허용(UPDATE/DELETE 권한 없음 → 확정한 닉네임은 서버에서도 못 바꿈)
export async function findNickname(nickname) {
  const rows = await req(`/janggi_nicknames?nickname=ilike.${enc(nickname)}&select=nickname,user_token,created_at&limit=1`);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

export async function registerNickname(nickname, userToken) {
  const rows = await req('/janggi_nicknames', {
    method: 'POST', body: { nickname, user_token: userToken }, prefer: 'return=representation',
  });
  return Array.isArray(rows) ? rows[0] : rows;
}

/** fallback(테이블 사용 불가 시): 기존 대국 방(janggi_rooms)에 쓰인 닉네임 조회 */
export async function findNicknameInRooms(nickname) {
  const rows = await req(`/janggi_rooms?or=(cho_nick.ilike.${enc(nickname)},han_nick.ilike.${enc(nickname)})&select=cho_id,cho_nick,han_id,han_nick&limit=5`);
  return Array.isArray(rows) ? rows : [];
}

// ── 신고 API (INSERT 전용; 조회 불가) ───────────────────────────
export async function sendReport(rep) {
  await req('/janggi_reports', { method: 'POST', body: rep, prefer: 'return=minimal' });
  return true;
}

// ── Realtime (WebSocket, postgres_changes) ─────────────────────
export function createRealtime({ onRoomUpdate, onMessageInsert, onStatus } = {}) {
  let ws = null;
  let stopped = true;
  let refCounter = 1;
  let hbTimer = null;
  let retryTimer = null;
  let connected = false;
  let attempts = 0;

  function setConnected(v) {
    if (connected === v) return;
    connected = v;
    try { onStatus && onStatus(v); } catch { /* ignore */ }
  }

  function join(topic, table, event) {
    if (!ws || ws.readyState !== 1) return;
    const msg = {
      topic: `realtime:public:${table}`,
      event: 'phx_join',
      payload: {
        config: {
          broadcast: { ack: false },
          presence: { key: '' },
          postgres_changes: [{ event, schema: 'public', table }],
        },
      },
      ref: String(refCounter++),
    };
    try { ws.send(JSON.stringify(msg)); } catch { /* ignore */ }
  }

  function handle(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || !msg.event) return;
    if (msg.event === 'phx_reply' && msg.payload && msg.payload.status === 'ok') {
      setConnected(true);
      return;
    }
    if (msg.event === 'postgres_changes') {
      const d = msg.payload && msg.payload.data;
      if (!d) return;
      if (d.table === 'janggi_rooms' && d.record) { try { onRoomUpdate && onRoomUpdate(d.record, d.type); } catch { /* ignore */ } }
      if (d.table === 'janggi_messages' && d.record) { try { onMessageInsert && onMessageInsert(d.record); } catch { /* ignore */ } }
    }
  }

  function connect() {
    if (stopped) return;
    const url = `${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${enc(SUPABASE_ANON_KEY)}&vsn=1.0.0`;
    try { ws = new WebSocket(url); } catch { schedule(); return; }
    ws.onopen = () => {
      attempts = 0;
      join('rooms', 'janggi_rooms', 'UPDATE');
      join('msgs', 'janggi_messages', 'INSERT');
      clearInterval(hbTimer);
      hbTimer = setInterval(() => {
        if (ws && ws.readyState === 1) {
          try { ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(refCounter++) })); } catch { /* ignore */ }
        }
      }, 25000);
    };
    ws.onmessage = (ev) => handle(ev.data);
    ws.onerror = () => { /* onclose가 이어서 처리 */ };
    ws.onclose = () => {
      clearInterval(hbTimer);
      setConnected(false);
      if (!stopped) schedule();
    };
  }

  function schedule() {
    clearTimeout(retryTimer);
    attempts += 1;
    const delay = Math.min(15000, 1000 * Math.pow(1.6, Math.min(attempts, 6)));
    retryTimer = setTimeout(connect, delay);
  }

  return {
    start() {
      if (!stopped) return;
      stopped = false;
      connect();
    },
    stop() {
      stopped = true;
      clearTimeout(retryTimer);
      clearInterval(hbTimer);
      try { if (ws) ws.close(); } catch { /* ignore */ }
      ws = null;
      setConnected(false);
    },
    isConnected() { return connected && !!ws && ws.readyState === 1; },
  };
}
