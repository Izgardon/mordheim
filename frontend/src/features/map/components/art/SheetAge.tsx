import { memo } from "react";

import { burnHoles, creases, foxing, teaMarks } from "../../art/sheet-marks";
import type { SheetEdge } from "../../art/sheet";
import { CHAR, FRAME, TEA } from "./palette";

const MARKS = { tea: teaMarks(), foxing: foxing(), creases: creases(), holes: burnHoles() };

/**
 * The sheet's age, over any drawing: its creases, tea rings and foxing, the burn eating in from the
 * torn edge with its ember line and soot, holes burned through, fibres out of the tear and the
 * corner folded over (William, 3 Dec 2026: "detail i meant the edges of the map as well").
 */
function SheetAge({ sheet }: { sheet: SheetEdge }) {
  return (
    <>
      <g clipPath="url(#map-sheet)">
        <path
          d={MARKS.creases.light}
          fill="none"
          stroke="#fff6dc"
          strokeOpacity={0.28}
          strokeWidth={1}
        />
        <path
          d={MARKS.creases.dark}
          fill="none"
          stroke="#6b4a26"
          strokeOpacity={0.13}
          strokeWidth={1.2}
        />
        {MARKS.tea.rings.map((ring, i) => (
          <g key={i}>
            <path d={ring.fill} fill={TEA} fillOpacity={0.05} />
            <path d={ring.rim} fill="none" stroke={TEA} strokeOpacity={0.42} strokeWidth={2.2} />
            <path d={ring.inner} fill="none" stroke={TEA} strokeOpacity={0.2} strokeWidth={1} />
          </g>
        ))}
        <path d={MARKS.tea.splash} fill={TEA} fillOpacity={0.22} />
        <path d={MARKS.foxing} fill="#8b5a2b" fillOpacity={0.32} />
        {sheet.bands.map((band) => (
          <path
            key={band.depth}
            d={band.d}
            fillRule="evenodd"
            fill={band.colour}
            fillOpacity={band.opacity}
            stroke={band.depth === 0.3 ? "#d0742e" : "none"}
            strokeOpacity={0.5}
            strokeWidth={1}
          />
        ))}
        <path d={sheet.soot} fill={CHAR} fillOpacity={0.6} />
        {MARKS.holes.map((hole, i) => (
          <g key={i}>
            <path d={hole.halo} fill="#4a280e" fillOpacity={0.28} />
            <path d={hole.char} fill={CHAR} fillOpacity={0.75} />
            <path d={hole.hole} fill={FRAME} stroke="#140a04" strokeWidth={0.8} />
          </g>
        ))}
        <path d={sheet.flap} transform="translate(-4 5)" fill="#140a04" fillOpacity={0.35} />
      </g>
      <path d={sheet.crust} fill="none" stroke="#140a04" strokeWidth={1.6} strokeLinejoin="round" />
      <path
        d={sheet.tornLine}
        fill="none"
        stroke="#5a3a1c"
        strokeWidth={0.6}
        strokeLinejoin="round"
      />
      <path
        d={sheet.flap}
        fill="url(#map-flap)"
        stroke="#140a04"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path
        d={sheet.flap}
        fill="none"
        stroke="#3a2010"
        strokeOpacity={0.35}
        strokeWidth={5}
        clipPath="url(#map-flap-clip)"
      />
      <clipPath id="map-flap-clip">
        <path d={sheet.flap} />
      </clipPath>
    </>
  );
}

export default memo(SheetAge);
