import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Auth from './Auth.jsx';
import Chat from './Chat.jsx';
import Dialogs from './Dialogs.jsx';
import { post, request } from './api.js';
import './style.css';
import './theme.css';

function App() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [modal, setModal] = useState(null);
  const [selectedPollId, setSelectedPollId] = useState(null);
  const [context, setContext] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const notify = useCallback(message => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }, []);
  const refreshRooms = useCallback(async () => { const data = await request('/rooms'); setRooms(data.rooms); }, []);
  const refreshRoom = useCallback(async id => { const data = await request(`/rooms/${id}/state`); setRoomState(data); }, []);

  useEffect(() => {
    request('/me').then(data => setUser(data.user)).catch(error => notify(error.message)).finally(() => setLoading(false));
    return () => clearTimeout(toastTimer.current);
  }, [notify]);
  useEffect(() => { if (user) refreshRooms().catch(error => notify(error.message)); }, [user?.id, refreshRooms, notify]);
  useEffect(() => {
    if (!user || roomId) return;
    const timer = setInterval(() => refreshRooms().catch(error => notify(error.message)), 12000);
    return () => clearInterval(timer);
  }, [user?.id, roomId, refreshRooms, notify]);
  useEffect(() => {
    if (!roomId) return;
    const timer = setInterval(async () => {
      try { await refreshRoom(roomId); await refreshRooms(); }
      catch (error) { notify(error.message); setRoomId(null); setRoomState(null); await refreshRooms().catch(() => {}); }
    }, 12000);
    return () => clearInterval(timer);
  }, [roomId, refreshRoom, refreshRooms, notify]);
  useEffect(() => {
    const close = event => { if (event.key === 'Escape') { setModal(null); setContext(null); } };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);

  async function join(id) {
    try {
      if (roomId && roomId !== id) { await post(`/rooms/${roomId}/leave`); setRoomId(null); setRoomState(null); }
      await post(`/rooms/${id}/join`);
      setRoomId(id);
      await Promise.all([refreshRoom(id), refreshRooms()]);
    } catch (error) { notify(error.message); }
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
      const me = await request('/me');
      setUser(me.user);
      await refreshRoom(roomId);
      return true;
    } catch (error) { notify(error.message); return false; }
  }

  async function vote(pollId, option) {
    try { await post(`/polls/${pollId}/vote`, { option }); notify('투표를 저장했습니다.'); await refreshRoom(roomId); return true; }
    catch (error) { notify(error.message); return false; }
  }

  async function cancelVote(pollId) {
    try { await request(`/polls/${pollId}/vote`, { method: 'DELETE' }); notify('투표를 취소했습니다.'); await refreshRoom(roomId); return true; }
    catch (error) { notify(error.message); return false; }
  }

  async function createRoom(data) {
    try { const result = await post('/rooms', data); setModal(null); await join(result.id); }
    catch (error) { notify(error.message); }
  }

  async function createPoll(data) {
    try { await post(`/rooms/${roomId}/polls`, data); setModal(null); await refreshRoom(roomId); }
    catch (error) { notify(error.message); }
  }

  async function report(targetId) {
    try { await post('/report', { targetId, roomId }); notify('신고가 접수되었습니다.'); setModal(null); setContext(null); }
    catch (error) { notify(error.message); }
  }

  async function block(targetId) {
    try { await post('/block', { targetId }); notify('차단했습니다.'); setModal(null); setContext(null); await leave(false); }
    catch (error) { notify(error.message); }
  }

  async function rename(nickname) {
    try { await post('/rename', { nickname }); setUser((await request('/me')).user); setModal(null); notify('닉네임을 변경했습니다.'); }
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

  async function logout() {
    try { if (roomId) await post(`/rooms/${roomId}/leave`).catch(() => {}); await post('/logout'); setUser(null); setRooms([]); setRoomId(null); setRoomState(null); setModal(null); }
    catch (error) { notify(error.message); }
  }

  function showContext(event, person) {
    if (person.id === user.id) return;
    event.preventDefault();
    setContext({ person, x: Math.min(event.clientX, window.innerWidth - 155), y: Math.min(event.clientY, window.innerHeight - 100) });
  }

  return <div className={`shell ${user ? 'chat-shell' : ''}`} onClick={() => context && setContext(null)}>
    <header className="topbar"><div className="brand"><span className="brand-mark" aria-hidden="true">SR</span><span className="brand-name">Secret Room</span><span className="brand-sub">PRIVATE CHAT</span></div>{user && <button className="top-user" aria-label="계정 메뉴" onClick={() => setModal('account')}>{user.nickname} · Lv. {user.level}</button>}</header>
    {loading ? <main className="empty-room loading-screen">Secret Room을 여는 중...</main> : user ? <Chat rooms={rooms} roomId={roomId} roomState={roomState} user={user} onJoin={join} onNewRoom={() => setModal('room')} onProfile={() => setModal('profile')} onAdmin={() => setModal('admin')} onLogout={logout} onLeave={() => leave()} onDeleteRoom={deleteRoom} onNewPoll={() => setModal('poll')} onPeople={() => setModal('people')} onMessage={submitMessage} onOpenPoll={id => { setSelectedPollId(id); setModal('vote'); }} onContextMenu={showContext} /> : <Auth onAuthenticated={setUser} notify={notify} />}
    {user && <Dialogs type={modal} onClose={() => setModal(null)} setModal={setModal} user={user} people={roomState?.people || []} poll={roomState?.polls.find(poll => poll.id === selectedPollId)} onVote={vote} onCancelVote={cancelVote} notify={notify} onRoom={createRoom} onPoll={createPoll} onAvatarUpload={uploadAvatar} onAvatarDelete={deleteAvatar} profileActions={{ rename, unblock: id => post('/unblock', { targetId: id }) }} onAdminAction={adminAction} onReport={report} onBlock={block} onLogout={logout} />}
    {context && <div className="context-menu" style={{ left: context.x, top: context.y }} onClick={event => event.stopPropagation()}><button onClick={() => report(context.person.id)}>신고하기</button><button onClick={() => block(context.person.id)}>차단하기</button></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
