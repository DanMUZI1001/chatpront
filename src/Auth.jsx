import { useState } from 'react';
import { post } from './api.js';

const labels = {
  login: ['다시 만나서 반가워요', '로그인'],
  signup: ['Secret Room 첫 입장', '회원가입'],
  reset: ['비밀번호를 다시 설정해요', '비밀번호 변경'],
};

export default function Auth({ onAuthenticated, notify }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  function changeMode(next) {
    setMode(next);
    setPassword('');
    setCode('');
  }

  async function sendCode() {
    try {
      const result = await post('/email-code', { email, purpose: mode === 'signup' ? 'signup' : 'reset' });
      notify(result.devCode ? `로컬 개발용 인증 코드: ${result.devCode}` : '인증 코드를 보냈습니다. 메일함을 확인해 주세요.');
    } catch (error) { notify(error.message); }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === 'reset') {
        await post('/reset-password', { email, password, code });
        notify('비밀번호가 변경되었습니다. 로그인해 주세요.');
        changeMode('login');
      } else {
        const result = await post(mode === 'signup' ? '/signup' : '/login', {
          email, password, ...(mode === 'signup' ? { nickname, code } : {}),
        });
        onAuthenticated(result.user);
      }
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  return <main className="auth-wrap">
    <div className="auth-intro">
      <div className="eyebrow">닉네임으로 들어오는 비밀 대화실</div>
      <h1>이름은 감추고,<br /><em>말은 남기세요.</em></h1>
      <p>방을 만들고, 대화하고, 익명으로 투표하세요. 다른 사람에게는 닉네임만 보입니다.</p>
      <div className="intro-card"><span aria-hidden="true">✦</span><div><strong>여기는 Secret Room입니다</strong><small>조용히 입장해 대화하세요.</small></div></div>
    </div>
    <section className="auth-card">
      <div className="tabs">
        {[['login', '로그인'], ['signup', '회원가입'], ['reset', '비밀번호 찾기']].map(([key, text]) =>
          <button key={key} type="button" className={`tab ${mode === key ? 'active' : ''}`} onClick={() => changeMode(key)}>{text}</button>)}
      </div>
      <form onSubmit={submit}>
        <h2>{labels[mode][0]}</h2>
        <label>이메일<input type="email" autoComplete="email" required placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
        {mode === 'signup' && <label>닉네임<input minLength="2" maxLength="20" required placeholder="2~20자" value={nickname} onChange={e => setNickname(e.target.value)} /></label>}
        <label>{mode === 'reset' ? '새 비밀번호' : '비밀번호'}<input type="password" minLength={mode === 'login' ? undefined : 8} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="8자 이상" value={password} onChange={e => setPassword(e.target.value)} /></label>
        {mode !== 'login' && <div><label>이메일 인증 코드<div className="inline-input"><input inputMode="numeric" maxLength="6" required placeholder="6자리 코드" value={code} onChange={e => setCode(e.target.value)} /><button type="button" className="secondary" onClick={sendCode}>코드 보내기</button></div></label><small>메일로 받은 코드는 10분 동안 유효합니다.</small></div>}
        <button className="primary full" disabled={busy}>{labels[mode][1]}</button>
        {mode !== 'reset' && <small className="session-note">로그인 상태는 6시간 유지됩니다.</small>}
      </form>
    </section>
  </main>;
}
