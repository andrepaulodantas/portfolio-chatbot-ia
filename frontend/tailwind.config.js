/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Liberation Sans", "Arial", "sans-serif"],
        serif: ["Liberation Serif", "Georgia", "serif"],
        mono: ["JetBrains Mono", "Liberation Mono", "monospace"],
      },
      colors: {
        desk: "#e4dcd0",
        card: "#fbf8f3",
        ink: "#1e1a16",
        muted: "#6a645b",
        line: "#e0d7c8",
        indigo: "#1d2944",
        copper: "#b8613a",
        moss: "#1f6b4a",
        cream: "#f7f2ea",
        side: "#f3eee6",
      },
      boxShadow: {
        desk: "0 24px 60px rgba(70, 48, 24, 0.08)",
      },
    },
  },
  plugins: [],
};
