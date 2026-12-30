/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // 피그마 DesignSystem Typography: 크기, 줄 높이, 자간. 2xs는 Caption(11)
      fontSize: {
        "2xs": ["11px", { lineHeight: "16px", letterSpacing: "-0.22px" }],
        xs: ["12px", { lineHeight: "18px", letterSpacing: "-0.24px" }],
        sm: ["14px", { lineHeight: "20px", letterSpacing: "-0.28px" }],
        base: ["16px", { lineHeight: "24px", letterSpacing: "0px" }],
        lg: ["18px", { lineHeight: "28px", letterSpacing: "0px" }],
        xl: ["20px", { lineHeight: "30px", letterSpacing: "0px" }],
        "2xl": ["24px", { lineHeight: "36px", letterSpacing: "0px" }],
        "3xl": ["28px", { lineHeight: "42px", letterSpacing: "0px" }],
      },
      // 피그마 파일의 색 값 그대로(2026-12-28 API). 색은 여기와 components/icon.tsx의 COLOR에서만 고친다.
      colors: {
        // 순서대로 primary/default, pressed, 글자용 짙은 보라, subtle, 칩, disabled, 지금 단계 테두리, 지난 단계 선
        main: { DEFAULT: "#4f42ff", pressed: "#412edf", deep: "#28228e", ink: "#29238f", strong: "#3527b7", past: "#7e8bcf", soft: "#f2f5ff", tint: "#e6eafe", line: "#ccd5ff", halo: "#c2cdff", mid: "#a7b5ff" },
        danger: { DEFAULT: "#ff6363", soft: "#fffbfb" },
        neutral: {
          50: "#f9fafb", // surface/weak
          100: "#f3f4f6", // surface/subtle
          200: "#e5e7eb", // border/default
          300: "#d1d5db", // border/strong
          400: "#a4a8af", // text/disable
          500: "#6f737c", // text/assistive
          600: "#505761", // text/alternative
          700: "#3e444e", // text/neutral
          800: "#222832", // surface/strong
          900: "#171c29", // text/normal
          950: "#040811", // 견적서 쓰기 화면의 글자
        },
      },
    },
  },
  plugins: [],
};
