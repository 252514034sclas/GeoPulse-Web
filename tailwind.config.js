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
        surfacebg: "#F8F9F5",
        surfaceborder: "#E2E7DF",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
