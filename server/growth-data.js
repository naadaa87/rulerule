// 룰룰 성장 규칙: 등급, 활동 점수, 배지
// 서버(점수 주기)와 빌드(안내 페이지, 화면용 growth.js)가 함께 써요.
// 아래 함수들은 바깥 변수를 쓰지 않아야 해요. 빌드가 함수 글자 그대로 화면용 파일에 옮겨 적어요.

export const LEVELS = [
  { lv: 1, name: '첫 판', min: 0, color: '#9AA3B2', icon: 'pawn', line: '룰룰에 처음 앉았어요. 한 판 해 볼까요?' },
  { lv: 2, name: '주사위 굴림꾼', min: 30, color: '#55B9A7', icon: 'die', line: '주사위가 손에 익기 시작했어요.' },
  { lv: 3, name: '카드 수집가', min: 90, color: '#3E9C8B', icon: 'cards', line: '해 본 게임이 차곡차곡 쌓여요.' },
  { lv: 4, name: '룰 탐험가', min: 200, color: '#E8A93A', icon: 'compass', line: '처음 보는 게임도 겁나지 않아요.' },
  { lv: 5, name: '보드게이머', min: 380, color: '#F08A3E', icon: 'meeple', line: '모임에서 게임을 고르는 사람이에요.' },
  { lv: 6, name: '전략가', min: 650, color: '#F05B48', icon: 'rook', line: '한 수 앞을 내다봐요.' },
  { lv: 7, name: '테이블 마스터', min: 1000, color: '#D9435F', icon: 'table', line: '판을 깔면 사람이 모여요.' },
  { lv: 8, name: '룰 마스터', min: 1500, color: '#7A5AC8', icon: 'book', line: '헷갈리는 규칙은 이 사람에게 물어봐요.' },
  { lv: 9, name: '보드게임 장인', min: 2200, color: '#233552', icon: 'medal', line: '룰룰을 함께 만들어 가는 사람이에요.' },
  { lv: 10, name: '룰룰 레전드', min: 3200, color: '#C99A1E', icon: 'crown', line: '룰룰의 전설로 남았어요.' },
];

// act: [점수, 하루에 점수를 받는 최대 횟수(0이면 제한 없음), 설명]
export const RULES = {
  welcome: [10, 0, '회원가입'],
  checkin: [2, 1, '출석 체크'],
  streak7: [10, 1, '7일 연속 출석 보너스'],
  rate: [5, 0, '게임 별점 남기기 (게임마다 한 번)'],
  review: [5, 0, '후기 20자 이상 쓰기 (게임마다 한 번)'],
  played: [1, 10, '해 봤어요 체크 (게임마다 한 번)'],
  post: [5, 4, '게시판 글쓰기'],
  comment: [2, 10, '댓글 쓰기'],
  vote: [1, 10, '투표 참여'],
  liked: [2, 20, '내 글이 좋아요를 받음'],
  helpful: [2, 20, '내 후기가 도움돼요를 받음'],
  adopted: [15, 0, '내 댓글이 답변으로 채택됨'],
  adopt: [2, 5, '규칙 질문에 답변 채택하기'],
  club: [10, 1, '모임 만들기'],
  event: [5, 2, '정모·번개 열기'],
  join: [3, 3, '정모·번개 참여 신청'],
  manner: [1, 10, '함께한 사람 매너 평가하기'],
  typetest: [10, 1, '보드게임 취향 테스트 하기'],
  cup: [3, 1, '보드게임 월드컵 끝까지 하기'],
  quiz: [3, 5, '이야기·상식 퀴즈 다 맞히기'],
  attend: [5, 3, '정모·번개 출석 확인'],
  host_done: [10, 2, '내가 연 일정이 2명 이상 모여 열림'],
  playlog: [3, 5, '플레이 기록 남기기'],
  quiz_day: [2, 1, '오늘의 룰 퀴즈 풀기'],
  quiz_perfect: [5, 1, '오늘의 룰 퀴즈 다 맞히기'],
  mission_day: [5, 1, '오늘의 미션 세 개 모두 완료'],
  mission_week: [20, 1, '이번 주 도전 세 개 모두 완료'],
  bingo_line: [10, 0, '이달의 빙고 한 줄 완성'],
  bingo_full: [30, 0, '이달의 빙고 아홉 칸 모두 완성'],
  store_ok: [20, 0, '등록한 매장이 승인됨'],
  invite: [20, 5, '초대한 친구가 가입함'],
  invited: [10, 1, '친구 초대로 가입'],
  admin: [0, 0, '운영팀이 준 점수'],
};

// 오늘의 미션 (하루 세 개: 출석 + 아래에서 두 개를 날짜로 골라요)
// [key, 점수 기록 이름들, 목표 횟수, 문구, 바로 가기]
export const DAY_FIXED = ['checkin', ['checkin'], 1, '출석 체크하기', '/community/missions/'];
export const DAY_POOL = [
  ['played', ['played'], 1, '해 본 게임 한 개 체크하기', '/games/'],
  ['rate', ['rate'], 1, '게임 하나에 별점 남기기', '/games/'],
  ['comment', ['comment'], 1, '댓글 한 개 남기기', '/community/board/'],
  ['vote', ['vote'], 1, '투표에 참여하기', '/community/board/?cat=poll'],
  ['quizday', ['quiz_day'], 1, '오늘의 룰 퀴즈 풀기', '/community/missions/#quiz'],
  ['squiz', ['quiz'], 1, '보드게임 이야기 퀴즈 다 맞히기', '/stories/'],
  ['playlog', ['playlog'], 1, '플레이 기록 한 개 남기기', '/community/plays/'],
];
// 이번 주 도전 (월~일, 세 개를 주마다 골라요)
export const WEEK_POOL = [
  ['checkin5', ['checkin'], 5, '닷새 출석하기', '/community/missions/'],
  ['played3', ['played'], 3, '해 본 게임 세 개 체크하기', '/games/'],
  ['comment5', ['comment'], 5, '댓글 다섯 개 남기기', '/community/board/'],
  ['review1', ['review'], 1, '후기 한 개 쓰기', '/games/'],
  ['join1', ['join'], 1, '번개·정모 한 번 참여 신청하기', '/community/events/'],
  ['playlog3', ['playlog'], 3, '플레이 기록 세 개 남기기', '/community/plays/'],
  ['post1', ['post'], 1, '게시판에 글 한 개 쓰기', '/community/write/?t=post'],
  ['quiz3', ['quiz_day'], 3, '오늘의 룰 퀴즈 사흘 풀기', '/community/missions/#quiz'],
];
// 이달의 빙고 아홉 칸 (자리는 달마다 섞여요)
export const BINGO = [
  ['checkin10', ['checkin'], 10, '출석 10일'],
  ['trad1', ['trad'], 1, '전통놀이 해 봤어요 1'],
  ['review2', ['review'], 2, '후기 2개'],
  ['join1', ['join'], 1, '번개·정모 참여'],
  ['playlog3', ['playlog'], 3, '플레이 기록 3개'],
  ['vote3', ['vote'], 3, '투표 3번'],
  ['quiz5', ['quiz_day'], 5, '오늘의 퀴즈 5일'],
  ['comment10', ['comment'], 10, '댓글 10개'],
  ['played5', ['played'], 5, '새로 해 본 게임 5개'],
];

// 배지: key, 이름, 받는 조건, 아이콘, 색
export const BADGES = [
  { key: 'welcome', tier: 1, name: '첫 발자국', desc: '룰룰에 가입했어요', icon: 'flag', color: '#55B9A7' },
  { key: 'checkin7', tier: 2, name: '일주일 개근', desc: '7일 연속 출석했어요', icon: 'fire', color: '#F05B48' },
  { key: 'checkin30', tier: 3, name: '단골손님', desc: '출석을 30번 했어요', icon: 'cal', color: '#E8A93A' },
  { key: 'review1', tier: 1, name: '첫 후기', desc: '게임 후기를 처음 남겼어요', icon: 'pen', color: '#55B9A7' },
  { key: 'review10', tier: 3, name: '후기 장인', desc: '후기를 10개 남겼어요', icon: 'pen', color: '#7A5AC8' },
  { key: 'played10', tier: 2, name: '도감 10', desc: '해 본 게임이 10개가 됐어요', icon: 'cards', color: '#3E9C8B' },
  { key: 'played30', tier: 3, name: '도감 30', desc: '해 본 게임이 30개가 됐어요', icon: 'cards', color: '#F08A3E' },
  { key: 'playedall', tier: 4, name: '도감 완성', desc: '룰룰의 모든 게임을 해 봤어요', icon: 'crown', color: '#C99A1E' },
  { key: 'trad5', tier: 2, name: '전통놀이 지킴이', desc: '전통놀이를 5가지 해 봤어요', icon: 'yut', color: '#D9435F' },
  { key: 'solver1', tier: 2, name: '규칙 해결사', desc: '답변이 처음 채택됐어요', icon: 'check', color: '#55B9A7' },
  { key: 'solver5', tier: 3, name: '룰 박사', desc: '답변이 5번 채택됐어요', icon: 'book', color: '#233552' },
  { key: 'vote1', tier: 1, name: '한 표', desc: '투표에 처음 참여했어요', icon: 'vote', color: '#E8A93A' },
  { key: 'post10', tier: 2, name: '이야기꾼', desc: '게시판에 글을 10개 썼어요', icon: 'chat', color: '#F08A3E' },
  { key: 'star50', tier: 3, name: '인기쟁이', desc: '받은 별이 50개가 됐어요', icon: 'star', color: '#F05B48' },
  { key: 'host', tier: 2, name: '모임장', desc: '보드게임 모임을 만들었어요', icon: 'people', color: '#233552' },
  { key: 'meet5', tier: 2, name: '모임 단골', desc: '정모·번개에 5번 참여했어요', icon: 'meeple', color: '#3E9C8B' },
  { key: 'manner', tier: 3, name: '매너 플레이어', desc: '매너 별점 4.5 이상 (평가 5개 이상)', icon: 'heart', color: '#D9435F' },
  { key: 'taste', tier: 1, name: '취향 발견', desc: '보드게임 취향 테스트를 해 봤어요', icon: 'compass', color: '#7A5AC8' },
  { key: 'cup1', tier: 1, name: '월드컵 심판', desc: '보드게임 월드컵에서 우승 게임을 골랐어요', icon: 'medal', color: '#E8A93A' },
  { key: 'story10', tier: 3, name: '이야기 박사', desc: '보드게임 이야기 퀴즈 10개를 다 맞혔어요', icon: 'book', color: '#3E9C8B' },
  { key: 'checkin100', tier: 4, name: '룰룰 지박령', desc: '출석을 100번 했어요', icon: 'cal', color: '#C99A1E' },
  { key: 'attend1', tier: 1, name: '첫 출석', desc: '정모·번개에서 처음 출석 확인을 받았어요', icon: 'check', color: '#55B9A7' },
  { key: 'attend10', tier: 3, name: '모임 개근러', desc: '정모·번개 출석 확인을 10번 받았어요', icon: 'people', color: '#F05B48' },
  { key: 'host1', tier: 2, name: '번개 개시', desc: '내가 연 일정이 처음으로 열렸어요', icon: 'fire', color: '#F08A3E' },
  { key: 'host10', tier: 4, name: '든든한 모임장', desc: '내가 연 일정이 10번 열렸어요', icon: 'crown', color: '#233552' },
  { key: 'guide1', tier: 2, name: '첫 판 안내자', desc: '‘처음이어도 괜찮아요’ 일정을 열어 성사시켰어요', icon: 'heart', color: '#55B9A7' },
  { key: 'log1', tier: 1, name: '첫 기록', desc: '플레이 기록을 처음 남겼어요', icon: 'pen', color: '#E8A93A' },
  { key: 'log30', tier: 3, name: '기록광', desc: '플레이 기록을 30개 남겼어요', icon: 'book', color: '#7A5AC8' },
  { key: 'party10', tier: 2, name: '파티의 주인공', desc: '파티 게임을 10가지 해 봤어요', icon: 'chat', color: '#F05B48' },
  { key: 'strategy10', tier: 3, name: '전략가의 길', desc: '전략 게임을 10가지 해 봤어요', icon: 'rook', color: '#233552' },
  { key: 'family10', tier: 2, name: '온 가족 플레이어', desc: '가족 게임을 10가지 해 봤어요', icon: 'people', color: '#3E9C8B' },
  { key: 'mission7', tier: 2, name: '미션 수집가', desc: '오늘의 미션을 일곱 번 모두 끝냈어요', icon: 'check', color: '#F08A3E' },
  { key: 'week1', tier: 2, name: '주간 도전자', desc: '이번 주 도전을 처음 모두 끝냈어요', icon: 'medal', color: '#E8A93A' },
  { key: 'bingo1', tier: 2, name: '빙고!', desc: '이달의 빙고 한 줄을 처음 완성했어요', icon: 'star', color: '#55B9A7' },
  { key: 'bingoall', tier: 4, name: '빙고 마스터', desc: '이달의 빙고 아홉 칸을 모두 채웠어요', icon: 'crown', color: '#C99A1E' },
  { key: 'quiz7', tier: 3, name: '룰 퀴즈왕', desc: '오늘의 룰 퀴즈를 일곱 번 다 맞혔어요', icon: 'compass', color: '#7A5AC8' },
  { key: 'comment50', tier: 3, name: '수다쟁이', desc: '댓글을 50개 남겼어요', icon: 'chat', color: '#3E9C8B' },
  { key: 'invite1', tier: 2, name: '첫 초대', desc: '초대한 친구가 처음으로 룰룰에 가입했어요', icon: 'heart', color: '#F05B48' },
  { key: 'invite5', tier: 4, name: '룰룰 홍보대사', desc: '초대한 친구 다섯 명이 룰룰에 가입했어요', icon: 'crown', color: '#F05B48' },
  { key: 'daily7', tier: 3, name: '7일 연속 퀴즈', desc: '오늘의 룰 퀴즈를 7일 연속으로 풀었어요', icon: 'fire', color: '#E8A93A' },
  { key: 'store1', tier: 3, name: '매장 파트너', desc: '룰룰에 매장을 등록하고 승인받았어요', icon: 'table', color: '#D9435F' },
];
export const TIERS = { 1: '브론즈', 2: '실버', 3: '골드', 4: '레전드' };

export function levelOf(xp, LEVELS) {
  let cur = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.min) cur = l;
  const next = LEVELS.find((l) => l.min > xp) || null;
  const pct = next ? Math.max(0, Math.min(100, Math.round(((xp - cur.min) / (next.min - cur.min)) * 100))) : 100;
  return { lv: cur.lv, name: cur.name, color: cur.color, icon: cur.icon, line: cur.line, min: cur.min, next: next ? next.min : null, nextName: next ? next.name : '', pct, need: next ? next.min - xp : 0 };
}

// 그림 조각 (24×24 안에 그리는 간단한 선 그림)
export function glyph(name) {
  const s = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const f = 'fill="currentColor"';
  const G = {
    pawn: `<circle cx="12" cy="7" r="3.2" ${s}/><path d="M8.5 19.5c.3-3.5 1.5-6 3.5-7.5 2 1.5 3.2 4 3.5 7.5z" ${s}/><path d="M7 19.5h10" ${s}/>`,
    die: `<rect x="4" y="4" width="16" height="16" rx="4" ${s}/><circle cx="9" cy="9" r="1.4" ${f}/><circle cx="15" cy="15" r="1.4" ${f}/><circle cx="12" cy="12" r="1.4" ${f}/>`,
    cards: `<rect x="3.5" y="6" width="10" height="13.5" rx="2" transform="rotate(-10 8.5 12.7)" ${s}/><rect x="10" y="4.5" width="10" height="13.5" rx="2" transform="rotate(8 15 11.2)" ${s}/>`,
    compass: `<circle cx="12" cy="12" r="8.5" ${s}/><path d="m15.5 8.5-2 5-5 2 2-5z" ${s}/>`,
    meeple: `<path d="M12 4a2.6 2.6 0 0 1 2.6 2.6c0 1 .5 1.7 1.4 2.1l3.3 1.4c.9.4.7 1.8-.3 1.9l-2.4.3 2.2 6.2c.2.6-.2 1.2-.9 1.2h-3l-2.9-4-2.9 4h-3c-.7 0-1.1-.6-.9-1.2l2.2-6.2-2.4-.3c-1-.1-1.2-1.5-.3-1.9L8 8.7c.9-.4 1.4-1.1 1.4-2.1A2.6 2.6 0 0 1 12 4z" ${s}/>`,
    rook: `<path d="M6.5 20h11M8 20l1-8h6l1 8M7 7V4h2v1.5h2V4h2v1.5h2V4h2v3l-2 2H9z" ${s}/>`,
    table: `<ellipse cx="12" cy="10" rx="8.5" ry="3.5" ${s}/><path d="M7 12.5V19M17 12.5V19M12 13.5v6" ${s}/>`,
    book: `<path d="M4 5.5C6.5 4.3 9.5 4.3 12 6c2.5-1.7 5.5-1.7 8-.5v13c-2.5-1.2-5.5-1.2-8 .5-2.5-1.7-5.5-1.7-8-.5z" ${s}/><path d="M12 6v13" ${s}/>`,
    medal: `<path d="M8 3.5h8l-2 6h-4z" ${s}/><circle cx="12" cy="15" r="5" ${s}/><path d="m12 12.5.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2z" ${f}/>`,
    crown: `<path d="M4 8l4 4 4-6 4 6 4-4-1.5 10.5h-13z" ${s}/><path d="M5.5 20.5h13" ${s}/>`,
    flag: `<path d="M6 21V4M6 4.5c3-1.5 5 1.5 8 0s4-.5 4-.5v8s-1-1-4 .5-5-1.5-8 0" ${s}/>`,
    fire: `<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.3-5.2 3.6-7.6.4 1.5 1.2 2.6 2.4 3.2C11.6 7.4 13 5 15 3.5c-.3 3 1.3 4.5 2.4 6.2.8 1.3 1.1 2.6 1.1 4.1 0 4-2.7 7.2-6.5 7.2z" ${s}/>`,
    cal: `<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" ${s}/><path d="M3.5 10h17M8 3v4M16 3v4" ${s}/><path d="m9 15 2 2 4-4" ${s}/>`,
    pen: `<path d="M5 19l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3L9 18z" ${s}/><path d="M13.5 7.5l3 3" ${s}/>`,
    yut: `<rect x="3" y="5" width="4" height="14" rx="2" ${s}/><rect x="10" y="5" width="4" height="14" rx="2" ${s}/><rect x="17" y="5" width="4" height="14" rx="2" ${s}/>`,
    check: `<circle cx="12" cy="12" r="8.5" ${s}/><path d="m8 12.5 2.7 2.7L16.5 9" ${s}/>`,
    vote: `<path d="M4 13h16v7H4z" ${s}/><path d="M8 13V6.5A1.5 1.5 0 0 1 9.5 5h5A1.5 1.5 0 0 1 16 6.5V13" ${s}/><path d="m9.8 9 1.6 1.6L14.4 7.6" ${s}/>`,
    chat: `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z" ${s}/>`,
    star: `<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" ${s}/>`,
    people: `<circle cx="9" cy="8" r="3.2" ${s}/><path d="M3 19.5c.5-3.4 2.9-5.5 6-5.5s5.5 2.1 6 5.5" ${s}/><circle cx="16.5" cy="9" r="2.6" ${s}/><path d="M16 14c2.6.1 4.4 1.9 5 5" ${s}/>`,
    heart: `<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" ${s}/>`,
    lock: `<rect x="5" y="10.5" width="14" height="10" rx="2.5" ${s}/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" ${s}/>`,
  };
  return G[name] || G.star;
}

// 등급 엠블럼: 둥근 육각형 안에 그림과 숫자
export function emblemSVG(info, size, glyphFn) {
  const c = info.color;
  const hex = 'M24 3.5c1.4 0 2.8.4 4 1.1l12.6 7.3c2.5 1.4 4 4.1 4 6.9v14.4c0 2.9-1.5 5.5-4 6.9L28 47.4c-2.5 1.4-5.5 1.4-8 0L7.4 40.1c-2.5-1.4-4-4.1-4-6.9V18.8c0-2.9 1.5-5.5 4-6.9L20 4.6c1.2-.7 2.6-1.1 4-1.1z';
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 48 52" aria-hidden="true"><path d="${hex}" transform="translate(0 2)" fill="#233552" opacity=".18"/><path d="${hex}" fill="${c}"/><path d="${hex}" fill="none" stroke="#233552" stroke-width="2.4"/><g transform="translate(12 9) scale(1)" color="#fff">${glyphFn(info.icon)}</g><rect x="14" y="34" width="20" height="11" rx="5.5" fill="#fff" stroke="#233552" stroke-width="1.8"/><text x="24" y="42.6" text-anchor="middle" font-size="9" font-weight="800" fill="#233552" font-family="Pretendard, sans-serif">${info.lv}</text></svg>`;
}

// 배지 그림: 동그란 메달
export function badgeSVG(b, size, locked, glyphFn) {
  const c = locked ? '#C9CDD6' : b.color;
  const ring = locked ? '#C9CDD6' : ({ 1: '#B9814E', 2: '#8C99AD', 3: '#D9A21E', 4: '#7A5AC8' })[b.tier || 1];
  return `<svg class="badge-ico${locked ? ' locked' : ''}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="26" r="20" fill="#233552" opacity="${locked ? 0.08 : 0.16}"/><circle cx="24" cy="24" r="20" fill="${locked ? '#F1F2F5' : '#FFF9EF'}" stroke="${ring}" stroke-width="3"/><circle cx="24" cy="24" r="14.5" fill="${c}"/><g transform="translate(12 12)" color="#fff">${glyphFn(locked ? 'lock' : b.icon)}</g></svg>`;
}
