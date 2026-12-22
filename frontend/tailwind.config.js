/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "monospace"],
      },
      colors: {
        surface: {
          950: "#090d16",
          900: "#0f1523",
          850: "#151d2e",
          800: "#1c263b",
          700: "#28354f",
        },
      },
    },
  },
  plugins: [],
};
