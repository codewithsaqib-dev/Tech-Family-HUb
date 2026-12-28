import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", sm: "1.5rem" },
      screens: { "2xl": "1088px" },
    },
    extend: {
      // #5 light mode (Fix List 2): every colour is a theme variable (see globals.css), one dark set and one
      // light set. `white` is the "strongest text" colour, so it turns dark in the light theme; `snow` and
      // `night` stay fixed for text on coloured buttons and for paper (resume, invoice, certificate, QR codes).
      colors: {
        white: "rgb(var(--c-white) / <alpha-value>)",
        snow: "#FFFFFF",
        night: "#0B1120",
        midnight: { DEFAULT: "rgb(var(--c-midnight) / <alpha-value>)", deep: "rgb(var(--c-midnight-deep) / <alpha-value>)" },
        card: { DEFAULT: "rgb(var(--c-card) / <alpha-value>)", hi: "rgb(var(--c-card-hi) / <alpha-value>)" },
        electric: { DEFAULT: "rgb(var(--c-electric) / <alpha-value>)", soft: "rgb(var(--c-electric) / 0.14)" },
        primary: { DEFAULT: "#2563EB", hover: "#1D4ED8" },
        sunset: {
          DEFAULT: "rgb(var(--c-sunset) / <alpha-value>)",
          hover: "rgb(var(--c-sunset-hover) / <alpha-value>)",
          soft: "rgb(var(--c-sunset) / 0.14)",
        },
        ink: "rgb(var(--c-ink) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        line: {
          DEFAULT: "rgb(var(--c-line) / calc(0.10 * <alpha-value>))",
          strong: "rgb(var(--c-line) / calc(0.18 * <alpha-value>))",
        },
        success: "rgb(var(--c-success) / <alpha-value>)",
        danger: "rgb(var(--c-danger) / <alpha-value>)",
      },
      fontFamily: {
        heading: ["var(--font-poppins)", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "20px",
        tile: "10px",
      },
      boxShadow: {
        card: "var(--sh-card)",
        "card-hover": "var(--sh-card-hover)",
        "glow-blue": "0 8px 24px -6px rgba(37,99,235,0.55)",
        "glow-orange": "0 8px 24px -6px rgba(255,122,61,0.55)",
      },
      backgroundImage: {
        "glass": "var(--g-glass)",
        "cta": "var(--g-cta)",
        "warn": "var(--g-warn)",
        "orb": "var(--g-orb)",
      },
      keyframes: {
        bob: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "0.85", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.04)" },
        },
      },
      animation: {
        bob: "bob 6s ease-in-out infinite",
        "bob-slow": "bob 7.5s ease-in-out infinite",
        "pulse-soft": "pulseSoft 5s ease-in-out infinite",
      },
      maxWidth: {
        prose: "40rem",
      },
    },
  },
  plugins: [],
};

export default config;
