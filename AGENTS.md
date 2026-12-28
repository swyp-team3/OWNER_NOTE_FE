This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

`expo-speech-recognition` is pinned to 58.1.2 on purpose (57 can fall back to online recognition on iOS, and before 58.1.2 iOS can write the same sentence twice). Do not let `expo install --fix` change it.

Run typecheck and tests before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project rules (워크앤페이)

- 화면은 피그마 와이어프레임을 그대로 따른다. 화면 번호는 와이어프레임 번호를 쓰고 파일 위 주석에 적는다. 새 화면 번호를 만들지 않는다.
- 공통 부품은 `src/components`에 있는 것부터 쓴다. 두 화면 이상이 쓰면 `components`, 거래·견적에 관한 것이면 `features`에 둔다.
- 서버 주소, 요청·응답 형식, 인증 방식은 백엔드 명세를 따른다. 명세에 없는 API를 만들어 쓰지 않는다. `src/lib`와 `src/store`의 타입과 계산은 임시다.
- 보낸 견적 수정(`PATCH /deals/{dealId}/estimate`)은 바뀐 칸만 보내지 않고 수정 화면의 내용을 전부 보낸다. 서버는 빠진 칸을 지운 것으로 본다. 공급자 정보(`supplier`)만 예외로, 빼면 전 견적의 값을 그대로 쓴다.
- API 키 같은 비밀 값을 앱에 넣지 않는다. `EXPO_PUBLIC_`으로 시작하는 값은 앱을 뜯으면 보인다. AI 호출은 서버에서 한다.
- 예시 거래(`src/dev`)는 개발할 때와 시험용 웹에만 넣는다. 출시 화면에 가짜 거래나 링크를 넣지 않는다.
- 금액·날짜·글 나누기 규칙을 바꾸면 같은 폴더의 `*.test.mjs`에 시험을 붙인다.
- 누르는 곳은 44 이상, 글자는 12 이상, 버튼과 아이콘에는 화면 읽기 이름을 넣는다.
- 끝내기 전에 타입 검사와 시험(README '검사')을 돌린다. 화면으로 보지 않았으면 "실행 전"이라고 알린다.
- 파일 삭제, 패키지 추가, 배포·빌드 제출은 먼저 사람에게 확인받는다.
- 커밋과 PR 제목은 `<type>: <한국어 제목>`으로 쓰고 끝에 마침표를 붙이지 않는다. type은 백엔드 저장소와 같다: feat, fix, docs, refactor, test, ci, cd, build, perf, style, revert, chore. `.env`는 올리지 않는다.
- 브랜치는 main, dev, `feat/…`를 쓰고 접두어는 type과 같게 한다. PR 글은 목적, 리뷰 요청 사항, 변경 사항, 결과 순서로 쓴다.
- 이름은 팀 용어사전(백엔드가 작성 중)에 있는 단어를 먼저 쓴다. 상태 값과 필드 이름은 API 명세의 표기를 그대로 따른다. 사전에 없는 새 업무 용어가 필요하면 먼저 팀에 알린다.
- 말하기와 붙여넣기는 글자만 서버로 보내고, 서버가 나눠 준 결과를 화면에 채운다. 앱에서 LLM을 직접 부르지 않는다.
