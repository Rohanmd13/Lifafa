// The eight festival covers: flat shapes, copied from the approved design (design/lifafa-modern-design.html).
// Our own drawings: no pictures, fonts or links, so nothing is downloaded. Which cover a lifafa has: covers.ts.
import type { CoverId } from "./covers";

const ART: Record<CoverId, { background: string; shapes: string }> = {
  classic: {
    background: "#7A1F2B",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#912A38"/>' +
      '<path d="M80 62 H300 Q312 62 312 74 V198 Q312 210 300 210 H80 Q68 210 68 198 V74 Q68 62 80 62 Z" fill="#FFFFFF"/>' +
      '<path d="M74 64 H306 L200 146 Q190 153 180 146 Z" fill="#FFB21A"/>',
  },
  shagun: {
    background: "#C4203F",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#D93B57"/>' +
      '<path d="M190 26 L214 88 L276 62 L250 124 L312 148 L250 172 L276 234 L214 208 L190 270 L166 208 L104 234 L130 172 L68 148 L130 124 L104 62 L166 88 Z" fill="#FFD15C"/>' +
      '<path d="M190 104 C214 104 234 124 234 148 C234 172 214 192 190 192 C166 192 146 172 146 148 C146 124 166 104 190 104 Z" fill="#7A1F2B"/>',
  },
  birthday: {
    background: "#FF8FB1",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#FFA9C4"/>' +
      '<path d="M96 142 H284 Q298 142 298 156 V232 H82 V156 Q82 142 96 142 Z" fill="#FFFFFF"/>' +
      '<path d="M180 74 H200 V142 H180 Z M190 30 C204 48 204 60 190 68 C176 60 176 48 190 30 Z" fill="#7A1F2B"/>',
  },
  diwali: {
    background: "#2B1B6B",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#43309A"/>' +
      '<path d="M90 150 H290 C282 208 244 232 190 232 C136 232 98 208 90 150 Z" fill="#FFB21A"/>' +
      '<path d="M190 40 C222 82 226 108 190 138 C154 108 158 82 190 40 Z" fill="#FF7A2F"/>',
  },
  rakhi: {
    background: "#0E7C6B",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#1B9581"/>' +
      '<path d="M0 132 H380 V150 H0 Z M190 66 C231 66 265 100 265 141 C265 182 231 216 190 216 C149 216 115 182 115 141 C115 100 149 66 190 66 Z" fill="#FFD15C"/>' +
      '<path d="M190 98 C214 98 233 117 233 141 C233 165 214 184 190 184 C166 184 147 165 147 141 C147 117 166 98 190 98 Z" fill="#C4203F"/>',
  },
  holi: {
    background: "#FFD15C",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#FFE08F"/>' +
      '<path d="M150 60 C200 40 250 80 240 130 C290 150 270 220 210 210 C180 250 110 230 120 180 C70 160 90 80 150 60 Z" fill="#E0347C"/>' +
      '<path d="M206 112 C240 108 262 140 244 168 C226 196 182 186 178 154 C176 132 188 114 206 112 Z" fill="#2F6BFF"/>',
  },
  eid: {
    background: "#0F3D3A",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#17534F"/>' +
      '<path d="M214 46 C158 46 116 86 116 136 C116 186 158 226 214 226 C228 226 242 223 254 218 C212 212 180 178 180 136 C180 94 212 60 254 54 C242 49 228 46 214 46 Z" fill="#FFD15C"/>' +
      '<path d="M256 100 L265 124 L290 126 L270 142 L277 167 L256 153 L235 167 L242 142 L222 126 L247 124 Z" fill="#FFFFFF"/>',
  },
  christmas: {
    background: "#C4203F",
    shapes:
      '<circle cx="190" cy="126" r="104" fill="#D93B57"/>' +
      '<path d="M190 40 L262 132 H232 L284 212 H96 L148 132 H118 Z" fill="#0E6B4A"/>' +
      '<path d="M178 212 H202 V242 H178 Z M190 14 L197 32 L216 33 L201 45 L206 63 L190 53 L174 63 L179 45 L164 33 L183 32 Z" fill="#FFD15C"/>',
  },
};

/** Fills its box and keeps the middle, so the same drawing works wide, square and tall. */
export function coverArt(id: CoverId): string {
  const { background, shapes } = ART[id];
  return (
    `<svg class="cover-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
    `<rect width="380" height="270" fill="${background}"/>${shapes}</svg>`
  );
}

/** The cover's main colour, for the space around the drawing. */
export const coverColor = (id: CoverId): string => ART[id].background;
