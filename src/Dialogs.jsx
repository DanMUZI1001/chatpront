import { useEffect, useState } from 'react';
import { request } from './api.js';
import Avatar from './Avatar.jsx';

function RoomForm({ onCreate }) {
  const [unlimited, setUnlimited] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [codeMode, setCodeMode] = useState('random');
  return <><h2>새 방 만들기</h2><p>대화 주제와 들어올 수 있는 인원을 정해 주세요.</p><form onSubmit={async event => { event.preventDefault(); const data = new FormData(event.currentTarget); await onCreate({ title: data.get('title'), description: data.get('description'), maxMembers: unlimited ? 0 : Number(data.get('maxMembers')), isPrivate, code: isPrivate && codeMode === 'custom' ? data.get('code') : '' }); }}><label>방 이름<input name="title" minLength="2" maxLength="40" required placeholder="예: 오늘의 자유 대화" /></label><label>설명<input name="description" maxLength="120" placeholder="어떤 이야기를 나누나요?" /></label><label>최대 인원 <small>(방장 포함, 2~100명)</small><input name="maxMembers" type="number" min="2" max="100" step="1" defaultValue="10" required={!unlimited} disabled={unlimited} /></label><label className="room-unlimited-option"><input type="checkbox" checked={unlimited} onChange={event => setUnlimited(event.target.checked)} />인원 제한 없음</label><label className="room-unlimited-option"><input type="checkbox" checked={isPrivate} onChange={event => setIsPrivate(event.target.checked)} />비공개 방으로 만들기</label>{isPrivate && <div className="private-room-options"><p>입장 코드를 아는 사람만 들어올 수 있습니다.</p><label className="room-unlimited-option"><input type="radio" name="codeMode" checked={codeMode === 'random'} onChange={() => setCodeMode('random')} />코드 자동 생성</label><label className="room-unlimited-option"><input type="radio" name="codeMode" checked={codeMode === 'custom'} onChange={() => setCodeMode('custom')} />직접 정하기</label>{codeMode === 'custom' && <label>입장 코드 <small>(영문·숫자·하이픈 4~32자, 대소문자 구분)</small><input name="code" minLength="4" maxLength="32" pattern="[A-Za-z0-9-]{4,32}" autoComplete="off" required placeholder="예: Secret-2026" /></label>}</div>}<button className="primary">방 만들기</button></form></>;
}

function PrivateJoin({ room, onJoin }) {
  const [busy, setBusy] = useState(false);
  return <><h2>비공개 방 입장</h2><p>“{room?.title}”에 들어가려면 입장 코드를 입력하세요.</p><form onSubmit={async event => { event.preventDefault(); setBusy(true); try { await onJoin(new FormData(event.currentTarget).get('code')); } finally { setBusy(false); } }}><label>입장 코드<input name="code" minLength="4" maxLength="32" autoComplete="off" required autoFocus /></label><button className="primary" disabled={busy}>{busy ? '확인 중...' : '입장하기'}</button></form></>;
}

function PrivateCode({ room, notify, onResetCode }) {
  const [busy, setBusy] = useState(false);
  if (!room) return null;
  return <><h2>{room.fromCreation ? '비공개 방을 만들었습니다' : '입장 코드'}</h2><p>{room.code ? `“${room.title}”의 입장 코드입니다. 초대할 사람에게만 공유해 주세요.` : `“${room.title}”은 이전에 만든 방이라 기존 코드를 다시 볼 수 없습니다. 새 코드를 발급하면 이전 코드는 사용할 수 없습니다.`}</p>{room.code ? <div className="private-code-display"><code>{room.code}</code><button className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(room.code); notify('입장 코드를 복사했습니다.'); } catch { notify('코드를 직접 선택해 복사해 주세요.'); } }}>복사</button></div> : <button className="primary full" disabled={busy} onClick={async () => { setBusy(true); try { await onResetCode(); } finally { setBusy(false); } }}>{busy ? '발급 중...' : '새 코드 발급'}</button>}</>;
}

function PollForm({ onCreate }) {
  const [duration, setDuration] = useState({ days: 1, hours: 0, minutes: 0 });
  const [durationError, setDurationError] = useState('');

  function updateDuration(unit, raw) {
    setDuration(current => {
      if (raw === '') return { ...current, [unit]: '' };
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0) return current;
      if (unit === 'days') return { ...current, days: value };
      if (unit === 'hours') return { ...current, days: Number(current.days || 0) + Math.floor(value / 24), hours: value % 24 };
      const hours = Number(current.hours || 0) + Math.floor(value / 60);
      return { days: Number(current.days || 0) + Math.floor(hours / 24), hours: hours % 24, minutes: value % 60 };
    });
    setDurationError('');
  }

  const durationMinutes = Number(duration.days || 0) * 1440 + Number(duration.hours || 0) * 60 + Number(duration.minutes || 0);
  return <><h2>익명 투표 만들기</h2><p>투표한 사람의 이름은 표시되지 않습니다.</p><form onSubmit={async event => {
    event.preventDefault();
    if (durationMinutes < 1 || durationMinutes > 10080) { setDurationError('마감 시간은 1분부터 7일까지 설정해 주세요.'); return; }
    const data = new FormData(event.currentTarget);
    await onCreate({ question: data.get('question'), options: String(data.get('options')).split('\n'), durationMinutes });
  }}><label>질문<input name="question" maxLength="120" required placeholder="무엇을 정할까요?" /></label><label>선택지 <small>(한 줄에 하나, 2~6개)</small><textarea name="options" required placeholder={'첫 번째 선택지\n두 번째 선택지'} /></label><div className="poll-duration"><label>일<input name="days" type="number" min="0" max="7" step="1" value={duration.days} onChange={event => updateDuration('days', event.target.value)} required /></label><label>시간<input name="hours" type="number" min="0" step="1" value={duration.hours} onChange={event => updateDuration('hours', event.target.value)} required /></label><label>분<input name="minutes" type="number" min="0" step="1" value={duration.minutes} onChange={event => updateDuration('minutes', event.target.value)} required /></label></div><p className="poll-duration-hint">마감까지 {duration.days || 0}일 {String(duration.hours || 0).padStart(2, '0')}시간 {String(duration.minutes || 0).padStart(2, '0')}분 · 1분부터 7일까지 설정할 수 있습니다.</p>{durationError && <p className="poll-duration-error" role="alert">{durationError}</p>}<button className="primary">투표 만들기</button></form></>;
}

function PollVote({ poll, user, onVote, onCancelVote, onClosePoll, onDeletePoll }) {
  const [choice, setChoice] = useState(poll?.selectedOption ?? null);
  if (!poll) return <p>투표를 불러오는 중입니다.</p>;
  const closed = poll.closesAt <= Date.now();
  const total = poll.counts.reduce((sum, count) => sum + count, 0);

  return <div className="poll-detail">
    <span className="eyebrow">익명 투표 · {closed ? '마감' : '진행 중'}</span>
    <h2>{poll.question}</h2>
    <p>{total}명 참여 · {closed ? '마감된 투표입니다.' : `${new Date(poll.closesAt).toLocaleString('ko-KR')} 마감`}</p>
    <div className="poll-choices" aria-label="투표 선택지">
      {poll.options.map((option, index) => <button key={index} type="button" aria-pressed={choice === index} disabled={closed} className={`poll-choice ${choice === index ? 'selected' : ''}`} onClick={() => setChoice(index)}>
        <span className="poll-choice-top"><span className="poll-radio" aria-hidden="true" /><strong>{option}</strong><span>{poll.counts[index]}표</span></span>
        <span className="poll-result-bar"><span style={{ width: `${total ? poll.counts[index] / total * 100 : 0}%` }} /></span>
      </button>)}
    </div>
    {!closed && <div className="poll-detail-actions"><button className="primary" disabled={choice === null || choice === poll.selectedOption} onClick={() => onVote(poll.id, choice)}>{poll.voted ? '투표 변경하기' : '투표하기'}</button>{poll.voted && <button className="secondary" onClick={() => onCancelVote(poll.id).then(ok => { if (ok) setChoice(null); })}>내 투표 취소</button>}</div>}
    {poll.creatorId === user.id && <div className="poll-manage-actions">{!closed && <button type="button" className="secondary" onClick={() => onClosePoll(poll.id)}>지금 마감</button>}<button type="button" className="secondary poll-delete-button" onClick={() => onDeletePoll(poll.id)}>투표 삭제</button></div>}
    <p className="poll-privacy">누가 어떤 선택지를 골랐는지는 다른 참여자에게 표시되지 않습니다.</p>
  </div>;
}

function Profile({ user, notify, onRename, onLevelDisplay, onAvatarUpload, onAvatarDelete, onClose }) {
  const [blocks, setBlocks] = useState([]);
  const [blocksLoading, setBlocksLoading] = useState(true);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [levelBusy, setLevelBusy] = useState(false);
  useEffect(() => { request('/blocks').then(data => setBlocks(data.blocks)).catch(error => notify(error.message)).finally(() => setBlocksLoading(false)); }, []);

  async function uploadPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('PNG, JPG 또는 WebP 사진을 선택해 주세요.');
      if (file.size > 8 * 1024 * 1024) throw new Error('8MB 이하의 사진을 선택해 주세요.');
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      try {
        if (image.width * image.height > 40000000) throw new Error('사진 크기가 너무 큽니다.');
        const side = Math.min(image.width, image.height);
        canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 160, 160);
      } finally { image.close(); }
      let encoded = canvas.toDataURL('image/webp', 0.82);
      if (encoded.length > 106000) encoded = canvas.toDataURL('image/jpeg', 0.72);
      if (encoded.length > 106000) throw new Error('사진을 더 작게 줄여 다시 시도해 주세요.');
      await onAvatarUpload(encoded);
    } catch (error) { notify(error.message); }
    finally { setPhotoBusy(false); }
  }

  async function unblock(id) {
    try { await onRename.unblock(id); setBlocks(current => current.filter(block => block.id !== id)); notify('차단을 해제했습니다.'); }
    catch (error) { notify(error.message); }
  }

  return <>
    <section className="profile-main-panel">
      <button className="modal-close" aria-label="닫기" onClick={onClose}>×</button>
      <h2>내 프로필</h2>
      <p>Lv. {user.level} · 대화 {user.messages}회 · 닉네임 변경권 {user.renameTokens}장</p>
      <div className="avatar-editor"><Avatar id={user.id} nickname={user.nickname} avatarUpdatedAt={user.avatarUpdatedAt} className="avatar-large" /><div><strong>프로필 사진</strong><p>같은 방의 사람들에게 표시됩니다. 얼굴 사진 대신 그림도 사용할 수 있어요.</p><label className="avatar-file-label">{photoBusy ? '사진 처리 중...' : '사진 선택'}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={photoBusy} onChange={uploadPhoto} /></label>{!!user.avatarUpdatedAt && <button type="button" className="text-button" disabled={photoBusy} onClick={onAvatarDelete}>사진 삭제</button>}</div></div>
      <div className="profile-level-display"><label htmlFor="level-display">다른 사람에게 보이는 레벨</label><select id="level-display" value={user.levelDisplay == null ? 'actual' : String(user.levelDisplay)} disabled={levelBusy} onChange={async event => { setLevelBusy(true); try { await onLevelDisplay(event.target.value === 'actual' ? null : Number(event.target.value)); } finally { setLevelBusy(false); } }}><option value="actual">실제 레벨 공개 (자동)</option><option value="0">비공개</option>{Array.from({ length: user.level }, (_, index) => <option value={index + 1} key={index + 1}>Lv. {index + 1}로 표시</option>)}</select><p>자동 공개 외의 설정에서는 대화 횟수도 다른 사람에게 숨겨집니다.</p></div>
      <form onSubmit={async event => { event.preventDefault(); await onRename.rename(new FormData(event.currentTarget).get('nickname')); }}><label>새 닉네임<input name="nickname" minLength="2" maxLength="20" placeholder="새 닉네임" disabled={user.banned || !user.renameTokens} required /></label><button className="primary" disabled={user.banned || !user.renameTokens}>변경권 사용하기</button>{user.banned && <p>영구 금지된 계정은 닉네임을 변경할 수 없습니다.</p>}</form>
    </section>
    <aside className="profile-block-panel"><h2>차단 목록</h2><p>차단한 사람을 확인하고 해제할 수 있습니다.</p><div className="profile-block-list">{blocksLoading ? <p>목록을 불러오는 중...</p> : blocks.length ? blocks.map(block => <div className="profile-block-row" key={block.id}><strong>{block.nickname}</strong><button className="secondary" onClick={() => unblock(block.id)}>차단 해제</button></div>) : <p>차단한 사람이 없습니다.</p>}</div></aside>
  </>;
}

function Admin({ notify, onAdmin }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { request('/admin/users').then(data => setUsers(data.users)).catch(error => notify(error.message)).finally(() => setLoading(false)); }, []);

  async function action(id, kind) {
    if (!window.confirm(kind === 'delete' ? '계정을 삭제하시겠습니까?' : '이 계정의 채팅을 영구 금지하시겠습니까?')) return;
    if (await onAdmin(id, kind)) {
      const data = await request('/admin/users');
      setUsers(data.users);
    }
  }

  return <><h2>관리자 화면</h2><p>신고 횟수는 서로 다른 신고자의 수입니다.</p>{loading ? <p>목록을 불러오는 중...</p> : <div>{users.map(target => <div className="row" key={target.id}><span><strong>{target.nickname} ({target.email})</strong><br /><small>신고 {target.reports}회 · {target.banned ? '영구 금지' : '활성'}</small></span>{target.role !== 'admin' && <span><button className="secondary" disabled={!!target.banned} onClick={() => action(target.id, 'ban')}>영구 금지</button> <button className="secondary danger" onClick={() => action(target.id, 'delete')}>삭제</button></span>}</div>)}</div>}</>;
}

function People({ people, user, onReport, onBlock }) {
  const [selected, setSelected] = useState(null);
  return <><h2>참여자</h2><p>이 방에 있는 사람을 신고하거나 차단할 수 있습니다.</p><div>{people.map(person => <button key={person.id} className="person" onClick={() => person.id !== user.id && setSelected(person)}><Avatar id={person.id} nickname={person.nickname} avatarUpdatedAt={person.avatarUpdatedAt} /><span>{person.nickname} <small>{person.level == null ? '레벨 비공개' : `Lv.${person.level}`}</small>{person.id === user.id ? ' · 나' : ''}</span></button>)}</div>{selected && <div className="person-actions"><p>{selected.nickname} 님</p><button className="secondary" onClick={() => onReport(selected.id)}>신고하기</button> <button className="secondary" onClick={() => onBlock(selected.id)}>차단하기</button></div>}</>;
}

function Directory({ user, notify, onContextMenu }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ users: [], total: 0 });
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      request(`/users?search=${encodeURIComponent(search)}&page=${page}`, { signal: controller.signal })
        .then(setResult)
        .catch(error => { if (error.name !== 'AbortError') notify(error.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, page, notify]);

  return <><h2>사람들</h2><p>사용자를 누르면 프로필·신고·차단 메뉴가 열립니다.</p><label>닉네임 검색<input value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} maxLength="40" placeholder="닉네임을 입력하세요" /></label><p className="directory-count">{loading ? '목록을 불러오는 중...' : `${result.total}명`}</p><div className="directory-list">{!loading && result.users.length === 0 ? <p>찾은 사람이 없습니다.</p> : result.users.map(person => person.banned ? <div className="directory-person directory-person--banned" key={person.id}><strong>차단됨</strong></div> : <div className={`directory-person ${person.id !== user.id ? 'directory-person--interactive' : ''}`} key={person.id} role={person.id !== user.id ? 'button' : undefined} tabIndex={person.id !== user.id ? 0 : undefined} onClick={event => person.id !== user.id && onContextMenu(event, person)} onKeyDown={event => { if (person.id !== user.id && (event.key === 'Enter' || event.key === ' ')) { const rect = event.currentTarget.getBoundingClientRect(); onContextMenu({ preventDefault: () => event.preventDefault(), clientX: rect.right, clientY: rect.bottom }, person); } }} onContextMenu={event => person.id !== user.id && onContextMenu(event, person)}><Avatar id={person.id} nickname={person.nickname} avatarUpdatedAt={person.avatarUpdatedAt} /><div><strong>{person.nickname}{person.id === user.id ? ' · 나' : ''}</strong><span>{person.level == null ? '레벨 비공개' : `Lv. ${person.level}`}{person.messages == null ? '' : ` · 대화 ${person.messages}회`}</span></div></div>)}</div><div className="directory-pages"><button className="secondary" disabled={loading || page === 0} onClick={() => setPage(current => current - 1)}>이전</button><span>{page + 1} / {Math.max(1, Math.ceil(result.total / 50))}</span><button className="secondary" disabled={loading || (page + 1) * 50 >= result.total} onClick={() => setPage(current => current + 1)}>다음</button></div></>;
}

function MemberProfile({ id }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setProfile(null);
    setError('');
    setExpanded(false);
    request(`/users/${id}`, { signal: controller.signal })
      .then(data => setProfile(data.user))
      .catch(failure => { if (failure.name !== 'AbortError') setError(failure.message); });
    return () => controller.abort();
  }, [id]);

  if (!profile) return <><h2>상대방 프로필</h2><p>{error || '프로필을 불러오는 중...'}</p></>;
  if (profile.banned) return <><h2>상대방 프로필</h2><p>차단됨</p></>;
  return <div className="member-profile"><span className="eyebrow">공개 프로필</span><h2>{profile.nickname}</h2><button type="button" className={`member-photo-button ${expanded ? 'expanded' : ''}`} disabled={!profile.avatarUpdatedAt} aria-label={expanded ? '프로필 사진 작게 보기' : '프로필 사진 크게 보기'} onClick={() => setExpanded(value => !value)}><Avatar id={profile.id} nickname={profile.nickname} avatarUpdatedAt={profile.avatarUpdatedAt} /><span>{profile.avatarUpdatedAt ? expanded ? '사진 작게 보기' : '사진 클릭해서 크게 보기' : '등록한 프로필 사진이 없습니다.'}</span></button>{!expanded && <div className="member-profile-stats"><div><small>레벨</small><strong>{profile.level == null ? '비공개' : `Lv. ${profile.level}`}</strong></div><div><small>대화</small><strong>{profile.messages == null ? '비공개' : `${profile.messages}회`}</strong></div></div>}</div>;
}

function Account({ user, onProfile, onAdmin, onLogout, onOpenDelete }) {
  return <><h2>내 계정</h2><div className="account-identity"><Avatar id={user.id} nickname={user.nickname} avatarUpdatedAt={user.avatarUpdatedAt} /><p>{user.nickname} · Lv. {user.level}</p></div><button className="secondary full" onClick={onProfile}>프로필과 차단 목록</button>{user.role === 'admin' && <button className="secondary full" onClick={onAdmin}>관리자 화면</button>}<button className="secondary full" onClick={onLogout}>로그아웃</button>{user.role !== 'admin' && <button className="secondary danger full" onClick={onOpenDelete}>계정 삭제</button>}</>;
}

function DeleteAccount({ onDeleteAccount }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  return <><h2>계정 삭제</h2><p>계정과 작성한 메시지, 만든 방과 그 안의 채팅·투표가 삭제됩니다. 이 작업은 되돌릴 수 없습니다.</p><form onSubmit={async event => { event.preventDefault(); setBusy(true); try { await onDeleteAccount(password); } finally { setBusy(false); } }}><label>현재 비밀번호<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label><button className="secondary danger full" disabled={busy}>{busy ? '삭제 중...' : '계정 영구 삭제'}</button></form></>;
}

function Content({ type, ...props }) {
  if (type === 'room') return <RoomForm onCreate={props.onRoom} />;
  if (type === 'join-private') return <PrivateJoin room={props.privateJoinRoom} onJoin={props.onJoinPrivate} />;
  if (type === 'private-code') return <PrivateCode room={props.createdPrivateCode} notify={props.notify} onResetCode={props.onResetCode} />;
  if (type === 'poll') return <PollForm onCreate={props.onPoll} />;
  if (type === 'vote') return <PollVote poll={props.poll} user={props.user} onVote={props.onVote} onCancelVote={props.onCancelVote} onClosePoll={props.onClosePoll} onDeletePoll={props.onDeletePoll} />;
  if (type === 'profile') return <Profile user={props.user} notify={props.notify} onRename={props.profileActions} onLevelDisplay={props.onLevelDisplay} onAvatarUpload={props.onAvatarUpload} onAvatarDelete={props.onAvatarDelete} onClose={props.onClose} />;
  if (type === 'admin') return <Admin notify={props.notify} onAdmin={props.onAdminAction} />;
  if (type === 'people') return <People people={props.people} user={props.user} onReport={props.onReport} onBlock={props.onBlock} />;
  if (type === 'directory') return <Directory user={props.user} notify={props.notify} onContextMenu={props.onDirectoryContextMenu} />;
  if (type === 'member-profile') return <MemberProfile id={props.profileId} />;
  if (type === 'account') return <Account user={props.user} onProfile={() => props.setModal('profile')} onAdmin={() => props.setModal('admin')} onLogout={props.onLogout} onOpenDelete={() => props.setModal('delete-account')} />;
  if (type === 'delete-account') return <DeleteAccount onDeleteAccount={props.onDeleteAccount} />;
  return null;
}

export default function Dialogs({ type, onClose, ...props }) {
  if (!type) return null;
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><div className={`modal ${type === 'vote' ? 'poll-modal' : type === 'directory' ? 'directory-modal' : type === 'member-profile' ? 'member-profile-modal' : type === 'profile' ? 'profile-modal' : ''}`} role="dialog" aria-modal="true">{type !== 'profile' && <button className="modal-close" aria-label="닫기" onClick={onClose}>×</button>}<Content key={type === 'vote' ? props.poll?.id : type} type={type} onClose={onClose} {...props} /></div></div>;
}
