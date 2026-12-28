/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // 디자인 시스템 Typography 표에 적힌 크기와 줄 높이
      fontSize: {
        xs: ["12px", "18px"],
        sm: ["14px", "20px"],
        base: ["16px", "24px"],
        lg: ["18px", "28px"],
        xl: ["20px", "30px"],
        "2xl": ["24px", "36px"],
        "3xl": ["28px", "42px"],
      },
      // 피그마 DesignSystem과 Mobile Design_시안 캡처(12-28 밤)에서 읽은 값. 색은 모두 여기서만 고친다.
      colors: {
        main: { DEFAULT: "#4e41ff", pressed: "#412edf", deep: "#2f2594", soft: "#f2f4ff", tint: "#e5eafe", line: "#cbd3f7" },
        danger: "#ff5a52",
        neutral: {
          50: "#f9fafb",
          100: "#f3f4f6",
          200: "#e6e7eb",
          300: "#d3d6dc",
          400: "#a3a8b0",
          500: "#7b828d",
          600: "#626a76",
          700: "#4a525e",
          800: "#333b47",
          900: "#212832",
        },
      },
    },
  },
  plugins: [],
};
