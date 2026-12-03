import { FILTERS } from "../medal-art";

/**
 * The filters every medal shares (William, 3 Dec 2026: aged medals), defined once on the page
 * (app.tsx) rather than in each medal: grime and blotches on the metal, verdigris on bronze and
 * the ribbon's cloth fibre.
 */
export default function MedalDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id={FILTERS.grime} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves={3}
            seed={4}
            result="n"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0.12  0 0 0 0 0.08  0 0 0 0 0.04  -2.4 0 0 0 1.45"
            result="spots"
          />
          <feComposite in="spots" in2="SourceGraphic" operator="in" result="grimy" />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.05"
            numOctaves={2}
            seed={9}
            result="m"
          />
          <feColorMatrix
            in="m"
            type="matrix"
            values="0 0 0 0 0.1  0 0 0 0 0.07  0 0 0 0 0.03  -1.8 0 0 0 1.05"
            result="blotch"
          />
          <feComposite in="blotch" in2="SourceGraphic" operator="in" result="blotchy" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="blotchy" />
            <feMergeNode in="grimy" />
          </feMerge>
        </filter>
        <filter id={FILTERS.verdigris} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.11"
            numOctaves={3}
            seed={2}
            result="n"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0.33  0 0 0 0 0.56  0 0 0 0 0.47  -3.8 0 0 0 1.45"
            result="green"
          />
          <feComposite in="green" in2="SourceGraphic" operator="in" result="patina" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="patina" />
          </feMerge>
        </filter>
        <filter id={FILTERS.cloth} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="1.4 0.08"
            numOctaves={2}
            seed={5}
            result="n"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.4 0 0 0 0.85"
            result="fibre"
          />
          <feComposite in="fibre" in2="SourceGraphic" operator="in" result="f" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="f" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
