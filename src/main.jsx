import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Auth from './Auth.jsx';
import Avatar from './Avatar.jsx';
import Chat from './Chat.jsx';
import Dialogs from './Dialogs.jsx';
import { post, request } from './api.js';
import './style.css';
import './theme.css';
import './refinement.css';
import './red-seal.css';
import './dossier-layout.css';
import './stitch-fidelity.css';

function App() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [modal, setModal] = useState(null);
  const [privateJoinRoom, setPrivateJoinRoom] = useState(null);
  const [createdPrivateCode, setCreatedPrivateCode] = useState(null);
  const [selectedPollId, setSelectedPollId] = useState(null);
  const [context, setContext] = useState(null);
  const [selectedProfileId, setSelectedProfileId] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const localChange = useRef(0);
  const roomListChange = useRef(0);

  const notify = useCallback(message => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }, []);
  const refreshRooms = useCallback(async (options = {}) => { const version = roomListChange.current; const data = await request('/rooms', options); if (version === roomListChange.current) setRooms(data.rooms); return data; }, []);
  const refreshRoom = useCallback(async id => { const data = await request(`/rooms/${id}/state`); setRoomState(data); }, []);

  useEffect(() => {
    request('/me').then(data => setUser(data.user)).catch(error => notify(error.message)).finally(() => setLoading(false));
    return () => clearTimeout(toastTimer.current);
  }, [notify]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const controller = new AbortController();
    async function listen() {
      while (active) {
        try {
          let data = await refreshRooms({ signal: controller.signal });
          let revision = data.revision;
          while (active) {
            const change = await request(`/rooms/changes?since=${revision}`, { signal: controller.signal });
            if (!active) return;
            if (change.revision !== revision) {
              data = await refreshRooms({ signal: controller.signal });
              revision = data.revision;
            }
          }
        } catch (error) {
          if (!active) return;
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
    }
    listen();
    return () => { active = false; controller.abort(); };
  }, [user?.id, refreshRooms, notify]);
  useEffect(() => {
    if (!roomId || roomState?.room.id !== roomId) return;
    let active = true;
    const controller = new AbortController();
    let revision = roomState.revision;
    async function listen() {
      while (active) {
        try {
          const change = await request(`/rooms/${roomId}/changes?since=${revision}`, { signal: controller.signal });
          if (!active || change.revision === revision) continue;
          let version = localChange.current;
          let data = await request(`/rooms/${roomId}/state`, { signal: controller.signal });
          while (active && version !== localChange.current) {
            version = localChange.current;
            data = await request(`/rooms/${roomId}/state`, { signal: controller.signal });
          }
          if (active) { revision = data.revision; setRoomState(data); }
        } catch (error) {
          if (!active) return;
          if (['차단되었습니다.', '방을 찾을 수 없습니다.', '먼저 방에 참가해 주세요.'].includes(error.message)) {
            notify(error.message);
            setRoomId(null);
            setRoomState(null);
            await refreshRooms().catch(() => {});
            return;
          }
          try {
            const data = await request(`/rooms/${roomId}/state`, { signal: controller.signal });
            if (active) { revision = data.revision; setRoomState(data); }
          } catch { /* Try again after a brief connection delay. */ }
          await new Promise(resolve => setTimeout(resolve, 1200));
        }
      }
    }
    listen();
    return () => { active = false; controller.abort(); };
  }, [roomId, roomState?.room.id, refreshRooms, notify]);
  useEffect(() => {
    const close = event => { if (event.key === 'Escape') { setModal(null); setPrivateJoinRoom(null); setCreatedPrivateCode(null); setContext(null); } };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);

  async function join(id, code) {
    const target = rooms.find(room => room.id === id);
    if (target?.isPrivate && target.ownerId !== user.id && code === undefined) {
      setPrivateJoinRoom(target);
      setModal('join-private');
      return false;
    }
    try {
      await post(`/rooms/${id}/join`, code === undefined ? {} : { code });
      if (roomId && roomId !== id) await post(`/rooms/${roomId}/leave`).catch(() => {});
      if (roomId !== id) setRoomState(null);
      setRoomId(id);
      await Promise.all([refreshRoom(id), refreshRooms()]);
      return true;
    } catch (error) { notify(error.message); return false; }
  }

  async function joinPrivate(code) {
    if (!privateJoinRoom) return false;
    const joined = await join(privateJoinRoom.id, String(code).trim());
    if (joined) { setModal(null); setPrivateJoinRoom(null); }
    return joined;
  }

  async function leave(send = true) {
    if (send && roomId) await post(`/rooms/${roomId}/leave`).catch(() => {});
    setRoomId(null);
    setRoomState(null);
    setModal(null);
    setSelectedPollId(null);
    await refreshRooms().catch(() => {});
  }

  async function deleteRoom() {
    if (!roomId || roomState?.room.ownerId !== user.id) return;
    if (!window.confirm(`“${roomState.room.title}” 방을 삭제할까요? 이 방의 채팅과 투표도 함께 삭제되며 되돌릴 수 없습니다.`)) return;
    try {
      const deletedId = roomId;
      await request(`/rooms/${deletedId}`, { method: 'DELETE' });
      setRoomId(null);
      setRoomState(null);
      setRooms(current => current.filter(room => room.id !== deletedId));
      setModal(null);
      setSelectedPollId(null);
      await refreshRooms().catch(() => {});
      notify('방을 삭제했습니다.');
    } catch (error) { notify(error.message); }
  }

  async function submitMessage(body) {
    try {
      const result = await post(`/rooms/${roomId}/messages`, { body });
      if (result.leveledUp) notify(`레벨 ${result.level}! 닉네임 변경권 1장을 받았습니다.`);
      localChange.current++;
      setUser(current => current ? { ...current, messages: current.messages + 1, level: result.level, renameTokens: result.renameTokens, nextLevelMessages: 50 * result.level } : current);
      setRoomState(current => current && current.room.id === roomId && !current.messages.some(message => message.id === result.message.id) ? { ...current, messages: [...current.messages, result.message].slice(-100) } : current);
      return true;
    } catch (error) { notify(error.message); return false; }
  }

  async function vote(pollId, option) {
    try {
      await post(`/polls/${pollId}/vote`, { option });
      localChange.current++;
      setRoomState(current => current ? { ...current, polls: current.polls.map(poll => {
        if (poll.id !== pollId) return poll;
        const counts = [...poll.counts];
        if (poll.selectedOption !== null) counts[poll.selectedOption]--;
        counts[option]++;
        return { ...poll, counts, voted: true, selectedOption: option };
      }) } : current);
      notify('투표를 저장했습니다.');
      return true;
    }
    catch (error) { notify(error.message); return false; }
  }

  async function cancelVote(pollId) {
    try {
      await request(`/polls/${pollId}/vote`, { method: 'DELETE' });
      localChange.current++;
      setRoomState(current => current ? { ...current, polls: current.polls.map(poll => {
        if (poll.id !== pollId) return poll;
        const counts = [...poll.counts];
        if (poll.selectedOption !== null) counts[poll.selectedOption]--;
        return { ...poll, counts, voted: false, selectedOption: null };
      }) } : current);
      notify('투표를 취소했습니다.');
      return true;
    }
    catch (error) { notify(error.message); return false; }
  }

  async function closePoll(pollId) {
    if (!window.confirm('이 투표를 지금 마감하고 결과를 채팅에 올릴까요?')) return;
    try { await post(`/polls/${pollId}/close`); localChange.current++; await refreshRoom(roomId); notify('투표를 마감했습니다.'); }
    catch (error) { notify(error.message); }
  }

  async function deletePoll(pollId) {
    if (!window.confirm('투표를 종료하고 목록에서 삭제할까요? 결과는 채팅에 남습니다.')) return;
    try { await request(`/polls/${pollId}`, { method: 'DELETE' }); localChange.current++; setSelectedPollId(null); setModal(null); await refreshRoom(roomId); notify('투표를 삭제했습니다.'); }
    catch (error) { notify(error.message); }
  }

  async function createRoom(data) {
    try {
      const result = await post('/rooms', data);
      roomListChange.current++;
      setRooms(current => [{ id: result.id, title: data.title.trim(), description: data.description.trim(), ownerId: user.id, owner: user.nickname, maxMembers: data.maxMembers, isPrivate: data.isPrivate ? 1 : 0, members: 0, isFull: 0 }, ...current.filter(room => room.id !== result.id)]);
      setModal(null);
      await join(result.id);
      if (result.code) { setCreatedPrivateCode({ roomId: result.id, title: data.title.trim(), code: result.code, fromCreation: true }); setModal('private-code'); }
    }
    catch (error) { notify(error.message); }
  }

  async function viewRoomCode() {
    if (!roomId || roomState?.room.ownerId !== user.id || !roomState.room.isPrivate) return;
    try {
      const result = await request(`/rooms/${roomId}/code`);
      setCreatedPrivateCode({ roomId, title: roomState.room.title, code: result.code, fromCreation: false });
      setModal('private-code');
    } catch (error) { notify(error.message); }
  }

  async function resetRoomCode() {
    if (!createdPrivateCode || !window.confirm('새 입장 코드를 발급할까요? 이전 코드는 더 이상 사용할 수 없습니다.')) return;
    try {
      const result = await post(`/rooms/${createdPrivateCode.roomId}/code`);
      setCreatedPrivateCode(current => current ? { ...current, code: result.code } : current);
      notify('새 입장 코드를 발급했습니다.');
    } catch (error) { notify(error.message); }
  }

  async function createPoll(data) {
    try { const result = await post(`/rooms/${roomId}/polls`, data); localChange.current++; setModal(null); setRoomState(current => current && current.room.id === roomId ? { ...current, polls: [result.poll, ...current.polls].slice(0, 20) } : current); }
    catch (error) { notify(error.message); }
  }

  async function report(targetId, reportRoomId = roomId) {
    try { await post('/report', { targetId, roomId: reportRoomId }); notify('신고가 접수되었습니다.'); setModal(null); setContext(null); }
    catch (error) { notify(error.message); }
  }

  async function block(targetId) {
    try { await post('/block', { targetId }); notify('차단했습니다.'); setModal(null); setContext(null); if (roomId && targetId === roomState?.room.ownerId) await leave(false); else if (roomId) await refreshRoom(roomId); }
    catch (error) { notify(error.message); }
  }

  async function rename(nickname) {
    try { await post('/rename', { nickname }); setUser((await request('/me')).user); setModal(null); notify('닉네임을 변경했습니다.'); }
    catch (error) { notify(error.message); }
  }

  async function updateLevelDisplay(displayLevel) {
    try { await post('/level-display', { displayLevel }); setUser(current => current ? { ...current, levelDisplay: displayLevel } : current); notify('레벨 표시를 변경했습니다.'); }
    catch (error) { notify(error.message); }
  }

  async function uploadAvatar(image) {
    try { await post('/avatar', { image }); setUser((await request('/me')).user); if (roomId) await refreshRoom(roomId); notify('프로필 사진을 저장했습니다.'); return true; }
    catch (error) { notify(error.message); return false; }
  }

  async function deleteAvatar() {
    try { await request('/avatar', { method: 'DELETE' }); setUser((await request('/me')).user); if (roomId) await refreshRoom(roomId); notify('프로필 사진을 삭제했습니다.'); return true; }
    catch (error) { notify(error.message); return false; }
  }

  async function adminAction(id, kind) {
    try { await post(`/admin/users/${id}/${kind}`); notify(kind === 'delete' ? '계정을 삭제했습니다.' : '채팅을 영구 금지했습니다.'); return true; }
    catch (error) { notify(error.message); return false; }
  }

  async function deleteOwnAccount(password) {
    try {
      await request('/account', { method: 'DELETE', body: JSON.stringify({ password }) });
      setUser(null); setRooms([]); setRoomId(null); setRoomState(null); setModal(null); setContext(null);
      notify('계정이 삭제되었습니다.');
      return true;
    } catch (error) { notify(error.message); return false; }
  }

  async function logout() {
    try { if (roomId) await post(`/rooms/${roomId}/leave`).catch(() => {}); await post('/logout'); setUser(null); setRooms([]); setRoomId(null); setRoomState(null); setModal(null); }
    catch (error) { notify(error.message); }
  }

  function showContext(event, person, source = 'room') {
    if (person.id === user.id) return;
    event.preventDefault();
    setContext({ person, source, x: Math.max(8, Math.min(event.clientX, window.innerWidth - 165)), y: Math.max(8, Math.min(event.clientY, window.innerHeight - 145)) });
  }

  return <div className={`shell ${user ? 'chat-shell' : ''}`} onClick={() => context && setContext(null)}>
    <header className="topbar"><div className="top-left"><div className="brand"><span className="brand-mark material-symbols-outlined" aria-hidden="true">verified</span><span className="brand-name">Secret Room</span></div>{user && <nav className="top-nav" aria-label="주 메뉴"><button className="top-directory" onClick={() => setModal('directory')}>사람들</button><button className="top-rooms" onClick={() => leave()}>대화방</button></nav>}</div>{user && <><div className="top-mobile-room"><button type="button" aria-label="대화방 목록으로" onClick={() => leave()}><span className="material-symbols-outlined" aria-hidden="true">arrow_back_ios_new</span></button><span>{roomId ? 'ACTIVE CHAT ROOM' : 'CHAT ROOMS'}</span></div><button className="top-user" aria-label="계정 메뉴" onClick={() => setModal('account')}><span className="top-level">Lv.{user.level}</span><span className="top-nickname">{user.nickname}</span><Avatar id={user.id} nickname={user.nickname} avatarUpdatedAt={user.avatarUpdatedAt} /></button></>}</header>
    {loading ? <main className="empty-room loading-screen">Secret Room을 여는 중...</main> : user ? <Chat rooms={rooms} roomId={roomId} roomState={roomState} user={user} onJoin={join} onNewRoom={() => setModal('room')} onProfile={() => setModal('profile')} onAdmin={() => setModal('admin')} onLogout={logout} onLeave={() => leave()} onDeleteRoom={deleteRoom} onNewPoll={() => setModal('poll')} onViewCode={viewRoomCode} onPeople={() => setModal('people')} onMessage={submitMessage} onOpenPoll={id => { setSelectedPollId(id); setModal('vote'); }} onContextMenu={showContext} /> : <Auth onAuthenticated={setUser} notify={notify} />}
    {user && <Dialogs type={modal} onClose={() => { setModal(null); setSelectedProfileId(null); setPrivateJoinRoom(null); setCreatedPrivateCode(null); }} setModal={setModal} user={user} profileId={selectedProfileId} people={roomState?.people || []} poll={roomState?.polls.find(poll => poll.id === selectedPollId)} privateJoinRoom={privateJoinRoom} createdPrivateCode={createdPrivateCode} onJoinPrivate={joinPrivate} onResetCode={resetRoomCode} onVote={vote} onCancelVote={cancelVote} onClosePoll={closePoll} onDeletePoll={deletePoll} onDeleteAccount={deleteOwnAccount} notify={notify} onRoom={createRoom} onPoll={createPoll} onAvatarUpload={uploadAvatar} onAvatarDelete={deleteAvatar} onLevelDisplay={updateLevelDisplay} profileActions={{ rename, unblock: id => post('/unblock', { targetId: id }) }} onAdminAction={adminAction} onReport={report} onBlock={block} onDirectoryContextMenu={(event, person) => showContext(event, person, 'directory')} onLogout={logout} />}
    {context && <div className="context-menu" style={{ left: context.x, top: context.y }} onClick={event => event.stopPropagation()}><button onClick={() => { setSelectedProfileId(context.person.id); setModal('member-profile'); setContext(null); }}>프로필 보기</button><button onClick={() => report(context.person.id, context.source === 'directory' ? null : roomId)}>신고하기</button><button onClick={() => block(context.person.id)}>차단하기</button></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
