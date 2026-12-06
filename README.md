# Mind Arcade

[게임 실행](https://lukeleekr.github.io/braintraining/)

카드 행렬, 사라진 진열대, 기억의 서랍, 쓸모의 재발견, 숫자 금고, 숫자 거꾸로, 도형 회전실, 사물 발명소를 제공합니다. 게임별 연구 자료와 방송에서 착안한 요소는 앱의 **연구 노트**에 있습니다.

iPhone Safari에서는 공유 메뉴의 **홈 화면에 추가**를 선택합니다. 첫 온라인 방문에서 ‘오프라인 실행 준비됨’이 뜨면 연결을 끊고도 게임을 실행할 수 있습니다. 기록은 브라우저 또는 홈 화면 앱의 해당 기기에 저장합니다.

예전 화면이 보이면 [업데이트 확인](https://lukeleekr.github.io/braintraining/update/)을 엽니다. 현재 버전에서는 앱으로 돌아오거나 인터넷에 다시 연결하면 새 버전을 확인합니다. 게임 목록에서는 자동으로 적용하고, 게임 중에는 직접 적용 시점을 선택할 수 있습니다.

## 배포

정적 파일을 수정한 뒤 `node scripts/cache-version.mjs`를 실행해 배포 파일들의 해시를 서비스 워커에 반영합니다. `node scripts/cache-version.mjs --check`로 검증합니다. GitHub Pages의 게시 브랜치는 `gh-pages`이며 루트 디렉터리를 배포합니다.
