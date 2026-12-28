/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // 피그마 DesignSystem 캡처(12-28 밤)에서 읽은 임시 값. 전달본이 오면 여기만 맞춘다.
      colors: { main: { DEFAULT: "#4e41ff", pressed: "#412edf" } },
    },
  },
  plugins: [],
};
