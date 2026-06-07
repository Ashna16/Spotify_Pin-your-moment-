import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        "sp-black": "#000000",
        "sp-base": "#121212",
        "sp-card": "#181818",
        "sp-hover": "#282828",
        "sp-green": "#1DB954",
        "sp-green-hover": "#1ed760",
        "sp-text": "#FFFFFF",
        "sp-muted": "#A7A7A7",
        "sp-bar": "#181818",
        "sp-bar-border": "#282828",
        // Legacy accent kept for compatibility
        accent: "#1DB954",
        "accent-hover": "#1ed760",
      },
      animation: {
        "fade-in": "fadeIn 0.35s ease-out forwards",
        "slide-up": "slideUp 0.3s ease-out forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
