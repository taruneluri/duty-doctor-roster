export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17212b",
        line: "#d9e1e8",
        hospital: {
          teal: "#0f766e",
          blue: "#2563eb",
          mint: "#d7f8ee",
          amber: "#b7791f",
          red: "#b42318"
        }
      },
      boxShadow: {
        panel: "0 14px 32px rgba(20, 31, 43, 0.08)"
      }
    }
  },
  plugins: []
};
