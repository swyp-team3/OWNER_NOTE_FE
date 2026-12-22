# 워크앤페이 앱

1인 사업자가 견적을 만들고 보내고, 받을 돈을 확인하는 앱입니다. Expo SDK 57, React Native, TypeScript로 만들었습니다.

지금은 화면 초안입니다. 갤럭시 폰에서 실행해 봤고, 아이폰에서는 아직 실행해 보지 않았습니다. 서버와 연결하지 않았고, 넣은 내용은 앱을 끄면 사라집니다.
`src/lib`와 `src/store`의 거래 데이터 모양, 상태, 금액 계산은 화면을 돌려 보기 위한 임시 값이며 API 명세가 나오면 그에 맞춥니다.

앱 식별자 `com.swyp.workandpay`와 아이콘은 임시입니다.

## 실행

음성 입력 때문에 Expo Go가 아니라 개발 빌드가 필요합니다.

```sh
npm ci
npx expo run:android          # 개발 빌드를 만들어 폰에 설치 (JDK 17, Android SDK 필요)
npx expo start --dev-client   # 다음부터는 이것만 실행
```

## 검사

```sh
npx tsc --noEmit
# TypeScript 파일을 바로 읽으므로 Node 22.18 이상이 필요합니다.
node --test src/features/estimate/*.test.mjs src/lib/*/*.test.mjs src/dev/*.test.mjs
```

`expo-speech-recognition`은 58.0.2로 고정했습니다. 57 버전은 아이폰에서 온라인 인식으로 넘어갈 수 있으니 `expo install --fix`로 되돌리지 마세요.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `src/app` | 화면과 화면 이동(Expo Router) |
| `src/features` | 견적 입력, 음성 입력 |
| `src/components` | 공통 화면 부품 |
| `src/lib` | 금액·날짜 계산 |
| `src/store` | 앱 안 임시 저장 |
| `src/dev` | 개발용 테스트 거래(출시용 번들(안드로이드·아이폰)에는 들어가지 않음) |
