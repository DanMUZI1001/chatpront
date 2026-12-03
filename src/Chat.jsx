import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar.jsx';

const capacityText = (members, maxMembers) => maxMembers ? `${members}/${maxMembers}명` : `${members}명 · 제한 없음`;

function LevelCard({ user, onOpen }) {
  const previous = 50 * (user.level - 1);
  const next = user.nextLevelMessages;
  const progress = Math.min(100, Math.round((user.messages - previous) / (next - previous) * 100));
  return <button id="level-card" type="button" onClick={onOpen} aria-label="내 프로필과 차단 목록 보기"><div className="level-identity"><Avatar id={user.id} nickname={user.nickname} avatarUpdatedAt={user.avatarUpdatedAt} /><strong>{user.nickname}</strong><span className="level-badge">Lv.{user.level}</span></div><div className="progress"><span style={{ width: `${progress}%` }} /></div><small>다음 등급까지 {Math.max(0, next - user.messages)}회 대화</small></button>;
}

function Sidebar({ rooms, roomId, user, onJoin, onLeave, onNewRoom, onProfile, onAdmin, collapsed, onToggleCollapse }) {
  const ownedRooms = rooms.filter(room => room.ownerId === user.id);
  return <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <div className="sidebar-main">
    <div className="sidebar-head">{!collapsed && <div className="sidebar-copy"><div className="eyebrow">사건 파일 / 내 방</div><div className="sidebar-title-row"><h1>내 대화방 <span>{ownedRooms.length}</span></h1><button className="primary" onClick={onNewRoom}>＋ 방 만들기</button></div></div>}<button className="sidebar-collapse-toggle" type="button" aria-label={collapsed ? '내 대화방 펼치기' : '내 대화방 접기'} title={collapsed ? '내 대화방 펼치기' : '내 대화방 접기'} aria-expanded={!collapsed} onClick={onToggleCollapse}>{collapsed ? '›' : '‹'}</button></div>
    {!collapsed && <div className="room-list">
      {ownedRooms.length ? ownedRooms.map(room => <button key={room.id} className={`room-item ${roomId === room.id ? 'active' : ''}`} onClick={() => onJoin(room.id)}><span className="room-item-top"><strong>{room.title}</strong><span className={`room-item-tag ${room.isPrivate ? 'private' : ''}`}>{room.isPrivate ? '🔒 CODE' : '공개'}</span></span><span className="room-item-bottom"><small>{room.description || (room.isPrivate ? '비밀 대화방' : '공개 대화방')}</small><span className="room-item-count">{capacityText(room.members, room.maxMembers)}</span></span></button>) : <p className="room-empty">내가 만든 방이 없습니다.</p>}
    </div>}
    {!collapsed && <button className="sidebar-browse" type="button" onClick={onLeave}><span>다른 방 둘러보기 ({rooms.length - ownedRooms.length})</span><span aria-hidden="true">→</span></button>}
    </div>
    {!collapsed && <div className="sidebar-foot"><LevelCard user={user} onOpen={onProfile} />{user.role === 'admin' && <button className="text-button" onClick={onAdmin}>관리자 화면</button>}</div>}
    <div className="mobile-room-bar">{ownedRooms.map(room => <button key={room.id} className={`mobile-room-chip ${roomId === room.id ? 'active' : ''}`} onClick={() => onJoin(room.id)}>{Boolean(room.isPrivate) && <span className="material-symbols-outlined" aria-hidden="true">lock</span>}{room.title}</button>)}<button className="mobile-room-chip create" onClick={onNewRoom}>＋ 방 만들기</button></div>
  </aside>;
}

function Polls({ polls, onOpenPoll }) {
  const [active, setActive] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  if (!polls.length) return null;
  const index = active % polls.length;
  const poll = polls[index];
  const closed = poll.closesAt <= now;
  const remaining = Math.max(0, Math.floor((poll.closesAt - now) / 1000));
  const countdown = `${String(Math.floor(remaining / 3600)).padStart(2, '0')}:${String(Math.floor(remaining % 3600 / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  const total = poll.counts.reduce((sum, count) => sum + count, 0);
  return <section className={`poll-strip ${collapsed ? 'poll-collapsed' : ''}`} aria-label="익명 투표">
    <div className="poll-card-heading"><div className="poll-title"><span className="poll-symbol material-symbols-outlined" aria-hidden="true">ballot</span><span className="poll-label">익명 투표</span><strong>{poll.question}</strong></div><div className="poll-controls"><span className="poll-deadline">{closed ? '마감' : `마감 ${countdown}`}</span><button className="poll-desktop-vote" onClick={() => onOpenPoll(poll.id)}>{closed ? '결과 보기' : poll.voted ? '투표 변경' : '투표하기'}</button>{polls.length > 1 && <><button aria-label="이전 투표" onClick={() => setActive((index - 1 + polls.length) % polls.length)}>‹</button><button aria-label="다음 투표" onClick={() => setActive((index + 1) % polls.length)}>›</button></>}<button aria-label={collapsed ? '투표 펼치기' : '투표 접기'} onClick={() => setCollapsed(value => !value)}>{collapsed ? '⌄' : '⌃'}</button></div></div>
    {!collapsed && <><div className="poll-preview-options">{poll.options.map((option, optionIndex) => <button className="poll-preview-option" key={optionIndex} onClick={() => onOpenPoll(poll.id)}><span className="poll-preview-fill" style={{ width: `${total ? poll.counts[optionIndex] / total * 100 : 0}%` }} /><span className="poll-preview-label"><span>{optionIndex + 1}. {option}</span><span>{poll.counts[optionIndex]}표</span></span><span className="poll-preview-track"><span style={{ width: `${total ? poll.counts[optionIndex] / total * 100 : 0}%` }} /></span></button>)}</div><div className="poll-footer"><div className="poll-pages"><span className="poll-dots">{polls.map((item, dotIndex) => <button key={item.id} className={dotIndex === index ? 'active' : ''} aria-label={`${dotIndex + 1}번째 투표` } onClick={() => setActive(dotIndex)} />)}</span><span>{index + 1} / {polls.length}</span></div><button className="poll-mobile-vote" onClick={() => onOpenPoll(poll.id)}>{closed ? '결과 보기' : poll.voted ? '투표 변경' : '투표하기'}</button></div></>}
  </section>;
}

function Conversation({ rooms, roomId, roomState, user, onJoin, onLeave, onDeleteRoom, onNewPoll, onViewCode, onPeople, onMessage, onOpenPoll, onContextMenu }) {
  const [draft, setDraft] = useState('');
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const messagesRef = useRef(null);
  useEffect(() => { setDraft(''); }, [roomId]);
  useEffect(() => { if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight; }, [roomId, roomState?.messages?.length]);

  async function submit(event) {
    event.preventDefault();
    const value = draft.trim();
    if (!value) return;
    if (await onMessage(value)) setDraft('');
  }

  function renderMessage(message) {
    const time = new Date(message.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    if (message.pollId) return <article key={message.id} className="poll-result-message" aria-label="투표 결과"><strong>투표 결과</strong><div>{message.body}</div><time>{time}</time></article>;
    const mine = message.userId === user.id;
    const person = roomState?.people?.find(member => member.id === message.userId);
    return <article key={message.id} className={`message ${mine ? 'mine' : ''}`}>
      {!mine && <Avatar id={message.userId} nickname={message.nickname} avatarUpdatedAt={message.avatarUpdatedAt} />}
      <div className="message-main">{!mine && <div className="message-meta"><strong onClick={event => onContextMenu(event, { id: message.userId, nickname: message.nickname })} onContextMenu={event => onContextMenu(event, { id: message.userId, nickname: message.nickname })}>{message.nickname}</strong>{person?.level != null && <span className="message-level">Lv.{person.level}</span>}</div>}<div className="message-content">{mine && <time className="message-time">{time}</time>}<div className="bubble">{message.body}</div>{!mine && <time className="message-time">{time}</time>}</div></div>
    </article>;
  }

  if (!roomId) {
    const otherRooms = rooms.filter(room => room.ownerId !== user.id);
    return <section className="conversation"><div className="room-browser">
      <div className="room-browser-heading"><span className="eyebrow">공간 둘러보기</span><h2>대화할 방을 골라 주세요</h2><p>다른 사람이 만든 방에 참가해 대화를 시작하세요.</p></div>
      <div className="room-browser-list"><div className="room-browser-label">참가할 수 있는 방 <span>{otherRooms.length}</span></div>
        {otherRooms.length ? <div className="room-browser-grid">{otherRooms.map(room => <button key={room.id} className="room-browser-card" onClick={() => onJoin(room.id)}><span className="room-browser-symbol" aria-hidden="true">{room.isPrivate ? '◆' : '✦'}</span><span className="room-browser-copy"><strong>{room.title}</strong><small>{room.description || '새로운 대화방'}</small><span>{room.isPrivate ? '비공개 · ' : ''}{room.owner} · {capacityText(room.members, room.maxMembers)}{room.isFull ? ' · 정원 마감' : ''}</span></span><span className="room-browser-arrow" aria-hidden="true">↗</span></button>)}</div> : <div className="room-browser-empty"><span aria-hidden="true">✦</span><p>아직 다른 사람이 만든 방이 없습니다.</p></div>}
      </div>
    </div></section>;
  }
  return <section className="conversation"><div className="room-view">
    <div className={`room-header-motion ${headerCollapsed ? 'is-collapsed' : ''}`}>
      <div className="room-top-track"><div className="room-header-inner" inert={headerCollapsed} aria-hidden={headerCollapsed}>
        <div className="room-top"><div className="room-head"><span className="room-seal material-symbols-outlined" aria-hidden="true">{roomState?.room.isPrivate ? 'lock' : 'forum'}</span><div className="room-heading"><div className="room-title-line"><h2>{roomState?.room.title || '방을 여는 중...'}</h2>{roomState && <span className="room-capacity">{capacityText(roomState.people.length, roomState.room.maxMembers)}</span>}{Boolean(roomState?.room.isPrivate) && (roomState.room.ownerId === user.id ? <button className="room-private-badge" type="button" onClick={onViewCode}>⌑ 비공개 코드</button> : <span className="room-private-badge">비공개 방</span>)}</div><p>{roomState?.room.description || '닉네임으로 편하게 대화해 보세요.'}{Boolean(roomState?.room.isPrivate) && ' · 비공개 대화방'}</p></div><div className="room-actions"><button className="secondary" onClick={onNewPoll}><span className="material-symbols-outlined" aria-hidden="true">how_to_vote</span>익명 투표</button><button id="show-people" className="secondary" onClick={onPeople}><span className="material-symbols-outlined" aria-hidden="true">group</span>참여자</button>{Boolean(roomState?.room.isPrivate) && roomState.room.ownerId === user.id && <button className="secondary room-code-action" onClick={onViewCode}><span className="material-symbols-outlined" aria-hidden="true">key</span>코드 보기</button>}<button className="secondary room-leave" onClick={onLeave}><span className="material-symbols-outlined" aria-hidden="true">logout</span>나가기</button>{roomState?.room.ownerId === user.id && <button className="secondary room-delete-button" onClick={onDeleteRoom}><span className="material-symbols-outlined" aria-hidden="true">delete</span>방 삭제</button>}<button className="room-collapse-button" type="button" aria-expanded="true" onClick={() => setHeaderCollapsed(true)} aria-label="방 정보 접기">⌃</button></div><details className="room-extra-menu"><summary aria-label="방 추가 메뉴">⋮</summary><div>{roomState?.room.ownerId === user.id && <button type="button" onClick={onDeleteRoom}>방 삭제</button>}<button type="button" onClick={() => setHeaderCollapsed(true)}>방 정보 접기</button></div></details></div></div>
      </div></div>
      <div className="room-summary-track"><div className="room-header-inner" inert={!headerCollapsed} aria-hidden={!headerCollapsed}>
        <div className="room-summary"><div className="room-summary-info"><strong>{roomState?.room.title || '방을 여는 중...'}</strong>{roomState && <span>{capacityText(roomState.people.length, roomState.room.maxMembers)}</span>}{!!roomState?.polls?.length && <span>투표 {roomState.polls.length}</span>}</div><button className="room-collapse-button" type="button" aria-expanded="false" onClick={() => setHeaderCollapsed(false)}>⌄ <span>펼치기</span></button></div>
      </div></div>
    </div>
    <Polls polls={roomState?.polls || []} onOpenPoll={onOpenPoll} />
    <div className="messages" ref={messagesRef}>{roomState?.messages?.length ? roomState.messages.map(renderMessage) : <p className="messages-empty">첫 메시지를 보내 보세요.</p>}</div>
    <form className="message-form" onSubmit={submit}><input maxLength="1000" autoComplete="off" placeholder="메시지를 입력하세요..." aria-label="메시지" value={draft} onChange={e => setDraft(e.target.value)} /><span className="composer-hint">Enter로 전송</span><button className="primary" disabled={!roomState}>전송</button></form>
  </div></section>;
}

function PeoplePanel({ people, user, roomOwnerId, onContextMenu }) {
  return <aside className="people-panel"><div className="people-title"><h2>참여자 명단 · {people.length}</h2><span>● 온라인 {people.length}</span></div><div className="people-list">{people.map(person => <button key={person.id} className="person" onClick={event => onContextMenu(event, person)} onContextMenu={event => onContextMenu(event, person)}><Avatar id={person.id} nickname={person.nickname} avatarUpdatedAt={person.avatarUpdatedAt} /><span className="person-copy"><strong>{person.nickname}{person.id === roomOwnerId && <em>방장</em>}{person.id === user.id && person.id !== roomOwnerId && ' · 나'}</strong><small>{person.level == null ? '레벨 비공개' : `Lv.${person.level}`}</small></span>{person.id !== user.id && <span className="person-more" aria-hidden="true">⋮</span>}</button>)}</div></aside>;
}

export default function Chat(props) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  return <main className={`app ${sidebarCollapsed ? 'app-sidebar-collapsed' : ''}`}><Sidebar {...props} collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(value => !value)} /><Conversation {...props} /><PeoplePanel people={props.roomState?.people || []} roomOwnerId={props.roomState?.room?.ownerId} user={props.user} onContextMenu={props.onContextMenu} /></main>;
}
