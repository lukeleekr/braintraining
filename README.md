# Mind Arcade

[게임 실행](https://lukeleekr.github.io/braintraining/)

카드 행렬, 사라진 진열대, 기억의 서랍, 쓸모의 재발견, 숫자 금고, 숫자 거꾸로, 도형 회전실, 사물 발명소를 제공합니다. 게임별 연구 자료와 방송에서 착안한 요소는 앱의 **연구 노트**에 있습니다.

iPhone Safari에서는 공유 메뉴의 **홈 화면에 추가**를 선택합니다. 첫 온라인 방문에서 ‘오프라인 실행 준비됨’이 뜨면 연결을 끊고도 게임을 실행할 수 있습니다. 기록은 브라우저 또는 홈 화면 앱의 해당 기기에 저장합니다.

앱으로 돌아오거나 인터넷에 다시 연결하면 새 버전을 확인합니다. 게임 목록을 보고 있을 때만 빌드별로 한 번 자동 새로고침합니다. 게임 중이거나 기록과 연구 노트를 읽는 동안에는 ‘지금 적용’으로 적용 시점을 고를 수 있습니다. 저장에 실패하면 결과와 입력은 열린 화면에 남습니다. 창을 닫기 전에 ‘저장 다시 시도’를 눌러 주세요. 저장에 성공하면 업데이트를 적용할 수 있습니다.

이 수정 전의 앱이 이미 열려 있다면 먼저 진행 상황을 저장하고 다시 여세요. 예전 화면이 계속 보일 때는 [업데이트 확인](https://lukeleekr.github.io/braintraining/update/)을 이용할 수 있습니다.

## 회귀 테스트

`node --test tests/*.test.mjs`로 저장 형식, 게임 진행, 업데이트와 복구 동작을 확인합니다. Node.js 24에서 실행할 수 있습니다. 브라우저 테스트는 Python의 Playwright와 Chromium을 사용합니다. 구버전에서 넘어오는 테스트에는 B 커밋(`ee7c383`)이 있는 Git 저장소나 `BRAINTRAINING_B_DIR`로 지정한 B 소스 폴더가 필요합니다. `python -m unittest discover -s tests -p 'browser_*.py' -v`로 실행합니다. 별도로 설치한 Chromium은 `CHROMIUM_PATH`로 지정할 수 있습니다. 같은 테스트를 WebKit으로 실행하려면 `MIND_ARCADE_BROWSER=webkit`을 설정합니다.

## 배포

정적 파일을 수정한 뒤 `node scripts/cache-version.mjs`를 실행하면 `index.html`, `sw.js`, `version.json`에 같은 빌드 표식이 기록됩니다. `node scripts/cache-version.mjs --check`로 세 파일을 검증하고 함께 배포합니다. GitHub Pages의 게시 브랜치는 `gh-pages`이며 루트 디렉터리를 배포합니다.
