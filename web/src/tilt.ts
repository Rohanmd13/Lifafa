// The hero picture leans towards the mouse. Only for a real mouse, and only when the person hasn't asked for
// less movement. style.css turns --x and --y (from -0.5 to 0.5) into the lean.
export function tiltHero(hero: HTMLElement): void {
  const allowed = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const lean = (x: number, y: number) => {
    hero.style.setProperty("--x", x.toFixed(3));
    hero.style.setProperty("--y", y.toFixed(3));
  };
  hero.addEventListener("pointermove", (e) => {
    if (!allowed.matches || e.pointerType !== "mouse") return;
    const r = hero.getBoundingClientRect();
    lean((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });
  hero.addEventListener("pointerleave", () => lean(0, 0));
}
