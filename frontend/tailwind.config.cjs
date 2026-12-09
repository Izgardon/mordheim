module.exports = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    borderRadius: {
      none: "0px",
      sm: "0px",
      DEFAULT: "0px",
      md: "0px",
      lg: "0px",
      xl: "0px",
      "2xl": "0px",
      "3xl": "0px",
      full: "0px",
    },
    extend: {
      // Forge (William, 6 Dec 2026): the book serif for text and every number, Cinzel's carved
      // capitals for titles; `mono` is the serif too, its figures lining and tabular (index.css).
      fontFamily: {
        sans: ["var(--font-body)"],
        display: ["var(--font-heading)"],
        mono: ["var(--font-mono)"],
      },
      // Tailwind's sizes with lines set for the serif: the body's x-height adjustment draws EB
      // Garamond about a quarter larger than its size, so a size's own line height is relative and
      // roomier than Tailwind's fixed one (index.css: --text-adjust)
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1.6" }],
        sm: ["0.875rem", { lineHeight: "1.6" }],
        base: ["1rem", { lineHeight: "1.6" }],
        lg: ["1.125rem", { lineHeight: "1.55" }],
        xl: ["1.25rem", { lineHeight: "1.5" }],
        "2xl": ["1.5rem", { lineHeight: "1.4" }],
        "3xl": ["1.875rem", { lineHeight: "1.3" }],
      },
      // The fills and shadows of the metal (index.css's tokens): `bg-fill-plate`, `shadow-key`...
      backgroundImage: {
        "fill-plate": "var(--fill-plate)",
        "fill-raised": "var(--fill-raised)",
        "fill-open": "var(--fill-open)",
        "fill-iron": "var(--fill-iron)",
        "fill-iron-hover": "var(--fill-iron-hover)",
        "fill-brass": "var(--fill-brass)",
        "fill-ember": "var(--fill-ember)",
        "fill-ember-hover": "var(--fill-ember-hover)",
        "fill-ember-press": "var(--fill-ember-press)",
        "fill-key": "var(--fill-key)",
        "fill-key-hover": "var(--fill-key-hover)",
        "fill-key-press": "var(--fill-key-press)",
        "fill-danger-key": "var(--fill-danger-key)",
        "fill-danger-key-hover": "var(--fill-danger-key-hover)",
        "fill-cold": "var(--fill-cold)",
        "fill-brass-band": "var(--fill-brass-band)",
        "fill-well": "var(--fill-well)",
        "fill-band": "var(--fill-band)",
        "fill-tab": "var(--fill-tab)",
        "fill-tab-on": "var(--fill-tab-on)",
        "fill-warning": "var(--fill-warning)",
      },
      // the iron plate's motion (styles/motion.css): a key's press sinks it `translate-y-plate-sink`
      translate: {
        "plate-sink": "var(--plate-sink)",
      },
      boxShadow: {
        bevel: "var(--shadow-bevel)",
        lift: "var(--shadow-lift)",
        plate: "var(--shadow-plate)",
        raised: "var(--shadow-raised)",
        key: "var(--shadow-key)",
        forged: "var(--shadow-forged)",
        "forged-press": "var(--shadow-forged-press)",
        "forged-cold": "var(--shadow-forged-cold)",
        "ember-key": "var(--shadow-ember-key)",
        "ember-press": "var(--shadow-ember-press)",
        well: "var(--shadow-well)",
        float: "var(--shadow-float)",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          text: "var(--color-accent-text)",
          soft: "var(--color-accent-soft)",
          line: "var(--color-accent-line)",
          hi: "var(--color-accent-hi)",
        },
        brass: {
          DEFAULT: "var(--brass)",
          hi: "var(--brass-hi)",
          dim: "var(--brass-dim)",
          deep: "var(--brass-deep)",
        },
        // the forge's ember: the primary key and the few hot trims (index.css)
        ember: {
          DEFAULT: "var(--ember)",
          hi: "var(--ember-hi)",
          deep: "var(--ember-deep)",
          tint: "var(--ember-tint)",
          line: "var(--ember-line)",
        },
        "on-ember": "var(--color-on-ember)",
        iron: {
          DEFAULT: "var(--iron)",
          hi: "var(--iron-hi)",
          dark: "var(--iron-dark)",
        },
        // the theme's tokens (src/index.css)
        page: "var(--color-page)",
        rail: "var(--color-rail)",
        bar: "var(--color-bar)",
        panel: "var(--color-panel)",
        surface: "var(--color-surface)",
        raised: "var(--color-raised)",
        line: "var(--color-line)",
        strong: "var(--color-strong)",
        ink: "var(--color-ink)",
        head: "var(--color-head)",
        text2: "var(--color-text2)",
        faint: "var(--color-faint)",
        title: "var(--color-title)",
        subtitle: "var(--color-subtitle)",
        prose: "var(--color-prose)",
        "on-accent": "var(--color-on-accent)",
        danger: {
          DEFAULT: "var(--color-danger)",
          bg: "var(--color-danger-bg)",
          line: "var(--color-danger-line)",
        },
        kind: {
          item: "var(--color-kind-item)",
          skill: "var(--color-kind-skill)",
          special: "var(--color-kind-special)",
          spell: "var(--color-kind-spell)",
        },
        boon: "var(--color-boon)",
        // a roster card's metal by unit kind (index.css)
        metal: {
          brass: "var(--color-metal-brass)",
          steel: "var(--color-metal-steel)",
          copper: "var(--color-metal-copper)",
          silver: "var(--color-metal-silver)",
        },
        edge: {
          brass: "var(--color-edge-brass)",
          steel: "var(--color-edge-steel)",
          copper: "var(--color-edge-copper)",
          silver: "var(--color-edge-silver)",
          blood: "var(--color-edge-blood)",
        },
        rim: {
          brass: "var(--color-rim-brass)",
          steel: "var(--color-rim-steel)",
          copper: "var(--color-rim-copper)",
          silver: "var(--color-rim-silver)",
        },
        good: {
          DEFAULT: "var(--color-good)",
          bg: "var(--color-good-bg)",
          line: "var(--color-good-line)",
        },
        well: "var(--color-well)",
        scrim: "var(--color-scrim)",
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
        },
      },
    },
  },
  // Forge's small capitals are Cinzel's carved ones: `uppercase` sets the face as well as the case,
  // so every label in capitals is carved alike (the core plugin is replaced below).
  corePlugins: { textTransform: false },
  plugins: [
    require("tailwindcss-animate"),
    function ({ addUtilities }) {
      addUtilities({
        ".uppercase": {
          "text-transform": "uppercase",
          "font-family": "var(--font-heading)",
          "font-size-adjust": "none",
        },
        // the carved face keeps its own size: the body's x-height adjustment is for the serif
        ".font-display": { "font-size-adjust": "none" },
        ".lowercase": { "text-transform": "lowercase" },
        ".capitalize": { "text-transform": "capitalize" },
        ".normal-case": { "text-transform": "none" },
      });
    },
  ],
};
