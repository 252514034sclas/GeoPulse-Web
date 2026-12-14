/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        pine: "#101510",
        forest: "#152618",
        evergreen: "#1E3A24",
        emeraldgp: "#2E7D32",
        limegp: "#4CAF50",
        mist: "#E8F5E9",
        surfacebg: "#F5F8F4",
        surfaceborder: "#DCE5DA",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        "gp-card":
          "0 1px 2px rgba(16, 21, 16, 0.04), 0 8px 24px -10px rgba(21, 38, 24, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
        "gp-card-hover":
          "0 4px 12px rgba(16, 21, 16, 0.06), 0 16px 32px -12px rgba(46, 125, 50, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
        "gp-hero":
          "0 18px 40px -18px rgba(18, 52, 24, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.24)",
        "gp-glow": "0 8px 20px -6px rgba(46, 125, 50, 0.42)",
      },
    },
  },
  plugins: [],
};
