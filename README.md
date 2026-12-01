# Secret Room 프론트엔드

React와 Vite로 만든 채팅 화면입니다. 비밀번호, 메일 설정, SQLite DB는 이 저장소에 없습니다.

## 로컬 실행

Node.js 22 이상에서 `npm ci` 후 `npm run dev`를 실행합니다. 개발 서버의 `/api` 요청은 로컬 백엔드(`127.0.0.1:3000`)로 전달됩니다.

## Vercel 배포

이 GitHub 저장소를 Vercel에 가져오면 `npm run build`를 실행하고 `dist`를 배포합니다. `vercel.json`은 `/api`를 기존 Ubuntu 백엔드의 HTTPS 주소로 전달합니다.

**배포 후 백엔드 설정이 한 단계 더 필요합니다.** 브라우저의 POST 요청은 Vercel 사이트의 Origin을 담으므로, Ubuntu 백엔드가 해당 Vercel 도메인을 허용해야 로그인·회원가입·채팅이 동작합니다. Vercel 배포 URL이 정해지면 그 주소를 백엔드의 허용 목록에 추가하세요. 현재 Ubuntu의 기존 화면과 DB는 유지됩니다.
