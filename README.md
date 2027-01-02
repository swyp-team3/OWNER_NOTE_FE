# 워크앤페이 앱

1인 사업자가 견적을 만들고 보내고, 받을 돈을 확인하는 앱입니다. Expo SDK 57, React Native, TypeScript로 만들었습니다.

최종 와이어프레임과 기능명세서(12-25)의 화면과 이동을 그대로 옮긴 화면 초안입니다. 시험용 웹: https://workandpay-test.vercel.app

- 서버와 연결하지 않았습니다. 웹은 넣은 내용이 그 브라우저에만 남고, 폰은 앱을 끄면 사라집니다.
- 로그인은 화면만 있습니다. 고객에게 보내는 글에는 링크 대신 `[견적서 링크]`가 들어갑니다.
- 'AI 정리'는 서버가 나올 때까지 간단한 규칙(`src/lib/parse`)으로 대신합니다. API가 나오면 `src/features/estimate/organize.ts`만 바꿉니다.
- 거래 데이터 모양, 상태, 금액 계산(`src/lib`, `src/store`)은 화면을 돌려 보기 위한 임시 값이며 API 명세가 나오면 그에 맞춥니다.
- 폰에서 PDF 저장, 클립보드 붙여넣기, 푸시 알림은 아직 없습니다.
- 고객센터 메뉴는 `EXPO_PUBLIC_HELP_URL`에 카카오톡 채널 주소를 넣으면 나타납니다.
- 1차 범위에서 빠진 화면(고객·단가·알림·지난 거래 복사·빠른 입력)은 파일만 남아 있고 들어가는 길이 없습니다.

iOS 번들 ID와 Android 패키지명은 `com.swyp.workand`입니다. 앱 아이콘은 임시입니다.

## 실행

음성 입력 때문에 Expo Go가 아니라 개발 빌드가 필요합니다.

```sh
npm ci
npx expo run:android          # 개발 빌드를 만들어 폰에 설치 (JDK 17, Android SDK 필요)
npx expo start --dev-client   # 다음부터는 이것만 실행
npx expo start --web          # 브라우저에서 보기
```

시험용 웹 만들기(예시 거래 버튼이 들어갑니다):

```sh
EXPO_PUBLIC_DEMO=1 npx expo export -p web   # 결과는 dist
```

## 검사

```sh
npx tsc --noEmit
# TypeScript 파일을 바로 읽으므로 Node 22.18 이상이 필요합니다.
node --test src/lib/*/*.test.mjs src/features/*/*.test.mjs src/dev/*.test.mjs
```

`expo-speech-recognition`은 58.1.2로 고정했습니다. 57 버전은 아이폰에서 온라인 인식으로 넘어갈 수 있고, 58.1.2 전에는 같은 말이 두 번 적힐 수 있으니 `expo install --fix`로 되돌리지 마세요.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `src/app` | 화면과 화면 이동(Expo Router). 파일 위쪽 주석의 번호가 와이어프레임 번호입니다 |
| `src/features` | 견적 입력, 음성 입력, 거래 부품, 보내기 |
| `src/components` | 공통 화면 부품 |
| `src/lib` | 금액·날짜 계산, 글 나누기 |
| `src/store` | 앱 안 임시 저장 |
| `src/dev` | 예시 거래(개발할 때와 시험용 웹에만 있고 출시용 번들에는 들어가지 않음) |
