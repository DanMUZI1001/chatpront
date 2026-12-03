import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar.jsx';

const capacityText = (members, maxMembers) => maxMembers ? `${members}/${maxMembers}명` : `${members}명 · 제한 없음`;

function LevelCard({ user, onOpen }) {
  const previous = 50 * (user.level - 1);
  const next = user.nextLevelMessages;
  const progress = Math.min(100, Math.round((user.messages - previous) / (next - previous) * 100));
  return <button id="level-card" type="button" onClick={onOpen} aria-label="내 프로필과 차단 목록 보기"><div className="level-identity"><Avatar id={user.id} nickname={user.nickname} avatarUpdatedAt={user.avatarUpdatedAt} /><strong>Lv. {user.level} · {user.nickname}</strong></div><div style={{ marginTop: 5 }}>대화 {user.messages} / {next} · 변경권 {user.renameTokens}장</div><div className="progress"><span style={{ width: `${progress}%` }} /></div></button>;
}

function Sidebar({ rooms, roomId, user, onJoin, onLeave, onNewRoom, onProfile, onAdmin, collapsed, onToggleCollapse }) {
  const ownedRooms = rooms.filter(room => room.ownerId === user.id);
  return <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <div className="sidebar-head">{!collapsed && <div className="sidebar-copy"><div className="eyebrow">사건 파일 / 내 방</div><div className="sidebar-title-row"><h1>내 대화방 <span>{ownedRooms.length}</span></h1><button className="primary" onClick={onNewRoom}>＋ 방 만들기</button></div></div>}<button className="sidebar-collapse-toggle" type="button" aria-label={collapsed ? '내 대화방 펼치기' : '내 대화방 접기'} title={collapsed ? '내 대화방 펼치기' : '내 대화방 접기'} aria-expanded={!collapsed} onClick={onToggleCollapse}>{collapsed ? '›' : '‹'}</button></div>
    {!collapsed && <div className="room-list">
      {ownedRooms.length ? ownedRooms.map(room => <button key={room.id} className={`room-item ${roomId === room.id ? 'active' : ''}`} onClick={() => onJoin(room.id)}><span className="room-item-top"><strong>{room.title}</strong><span className="room-item-count">{capacityText(room.members, room.maxMembers)}</span></span><small>{room.description || '새로운 대화방'}</small><span className="room-item-tag">{room.isPrivate ? '◆ 비공개' : '◇ 공개'}</span></button>) : <p className="room-empty">내가 만든 방이 없습니다.</p>}
    </div>}
    {!collapsed && <button className="sidebar-browse" type="button" onClick={onLeave}><span>전체 대화방 둘러보기</span><span aria-hidden="true">→</span></button>}
    {!collapsed && <div className="sidebar-foot"><LevelCard user={user} onOpen={onProfile} />{user.role === 'admin' && <button className="text-button" onClick={onAdmin}>관리자 화면</button>}</div>}
  </aside>;
}

function Polls({ polls, onOpenPoll }) {
  return <div className="poll-strip">
    {polls.map(poll => {
      const closed = poll.closesAt <= Date.now();
      const total = poll.counts.reduce((sum, count) => sum + count, 0);
      return <button className="poll-card" key={poll.id} onClick={() => onOpenPoll(poll.id)} aria-label={`${poll.question} 투표 열기`}><span className="poll-card-heading"><span className="poll-card-icon" aria-hidden="true">✦</span><span className="poll-card-copy"><small>익명 투표 / {closed ? '마감' : poll.voted ? '참여 완료' : '진행 중'}</small><strong>{poll.question}</strong></span><span className="poll-card-arrow" aria-hidden="true">투표 보기 ↗</span></span><span className="poll-preview-options">{poll.options.map((option, index) => <span className="poll-preview-option" key={index}><span className="poll-preview-label"><span>{option}</span><span>{poll.counts[index]}표</span></span><span className="poll-preview-track"><span style={{ width: `${total ? poll.counts[index] / total * 100 : 0}%` }} /></span></span>)}</span><span className="poll-card-foot">{total}명 참여 <span>·</span> {closed ? '투표 마감' : `${new Date(poll.closesAt).toLocaleString('ko-KR')} 마감`}</span></button>;
    })}
  </div>;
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
        <div className="room-top"><div className="room-head"><span className="room-seal" aria-hidden="true">SR</span><div className="room-heading"><span className="eyebrow">밀담 진행 중 / ACTIVE ROOM</span><h2>{roomState?.room.title || '방을 여는 중...'}</h2><p>{roomState?.room.description || '닉네임으로 편하게 대화해 보세요.'}</p><div className="room-facts">{roomState && <span>◉ {capacityText(roomState.people.length, roomState.room.maxMembers)}</span>}{Boolean(roomState?.room.isPrivate) && <span>◆ 비공개 대화방</span>}</div></div><div className="room-actions"><button className="secondary" onClick={onNewPoll}><span aria-hidden="true">✦</span> 익명 투표</button><button id="show-people" className="secondary" onClick={onPeople}><span aria-hidden="true">♟</span> 참여자</button>{Boolean(roomState?.room.isPrivate) && roomState.room.ownerId === user.id && <button className="secondary" onClick={onViewCode}><span aria-hidden="true">◆</span> 코드 보기</button>}<button className="secondary" onClick={onLeave}><span aria-hidden="true">↗</span> 나가기</button>{roomState?.room.ownerId === user.id && <button className="secondary room-delete-button" onClick={onDeleteRoom}>방 삭제</button>}<button className="room-collapse-button" type="button" aria-expanded="true" onClick={() => setHeaderCollapsed(true)}>⌃ <span>접기</span></button></div></div><Polls polls={roomState?.polls || []} onOpenPoll={onOpenPoll} /></div>
      </div></div>
      <div className="room-summary-track"><div className="room-header-inner" inert={!headerCollapsed} aria-hidden={!headerCollapsed}>
        <div className="room-summary"><div className="room-summary-info"><strong>{roomState?.room.title || '방을 여는 중...'}</strong>{roomState && <span>{capacityText(roomState.people.length, roomState.room.maxMembers)}</span>}{!!roomState?.polls?.length && <span>투표 {roomState.polls.length}</span>}</div><button className="room-collapse-button" type="button" aria-expanded="false" onClick={() => setHeaderCollapsed(false)}>⌄ <span>펼치기</span></button></div>
      </div></div>
    </div>
    <div className="messages" ref={messagesRef}>{roomState?.messages?.length ? roomState.messages.map(message => message.pollId ? <article key={message.id} className="poll-result-message" aria-label="투표 결과"><strong>투표 결과</strong><div>{message.body}</div><time>{new Date(message.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</time></article> : <div key={message.id} className={`message ${message.userId === user.id ? 'mine' : ''}`}><Avatar id={message.userId} nickname={message.nickname} avatarUpdatedAt={message.avatarUpdatedAt} /><div className="message-main"><div className="message-meta"><strong onContextMenu={event => onContextMenu(event, { id: message.userId, nickname: message.nickname })}>{message.nickname}</strong>{new Date(message.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</div><div className="bubble">{message.body}</div></div></div>) : <p className="messages-empty">첫 메시지를 보내 보세요.</p>}</div>
    <form className="message-form" onSubmit={submit}><input maxLength="1000" autoComplete="off" placeholder="메시지를 입력하세요" aria-label="메시지" value={draft} onChange={e => setDraft(e.target.value)} /><button className="primary" disabled={!roomState}>보내기</button></form>
  </div></section>;
}

function PeoplePanel({ people, user, onContextMenu }) {
  return <aside className="people-panel"><div className="people-title"><span className="eyebrow">이 방의 사람들</span><h2>참여자 <span>{people.length}</span></h2></div><div className="people-list">{people.map(person => <button key={person.id} className="person" onClick={event => onContextMenu(event, person)} onContextMenu={event => onContextMenu(event, person)}><Avatar id={person.id} nickname={person.nickname} avatarUpdatedAt={person.avatarUpdatedAt} /><span className="person-copy"><strong>{person.nickname}{person.id === user.id ? ' · 나' : ''}</strong><small>{person.level == null ? '레벨 비공개' : `Lv. ${person.level}`}</small></span>{person.id !== user.id && <span className="person-more" aria-hidden="true">⋮</span>}</button>)}</div><p className="people-hint">이름을 누르면 프로필·신고·차단 메뉴가 열립니다.</p></aside>;
}

export default function Chat(props) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  return <main className={`app ${sidebarCollapsed ? 'app-sidebar-collapsed' : ''}`}><Sidebar {...props} collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(value => !value)} /><Conversation {...props} /><PeoplePanel people={props.roomState?.people || []} user={props.user} onContextMenu={props.onContextMenu} /></main>;
}
