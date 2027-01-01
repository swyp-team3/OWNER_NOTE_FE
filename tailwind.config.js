/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // 피그마 DesignSystem Typography: 크기, 줄 높이, 자간(피그마 값 나누기 16). 2xs는 Caption(11).
      // 넓은 폰에서 함께 커지도록 px 대신 rem을 쓴다(src/components/scale.ts). px는 테두리에만 쓴다.
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem", letterSpacing: "-0.01375rem" }],
        xs: ["0.75rem", { lineHeight: "1.125rem", letterSpacing: "-0.015rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem", letterSpacing: "-0.0175rem" }],
        base: ["1rem", { lineHeight: "1.5rem", letterSpacing: "0rem" }],
        lg: ["1.125rem", { lineHeight: "1.75rem", letterSpacing: "0rem" }],
        xl: ["1.25rem", { lineHeight: "1.875rem", letterSpacing: "0rem" }],
        "2xl": ["1.5rem", { lineHeight: "2.25rem", letterSpacing: "0rem" }],
        "3xl": ["1.75rem", { lineHeight: "2.625rem", letterSpacing: "0rem" }],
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
