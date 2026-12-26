import { describe, expect, it } from "vitest";
import { beforeSend, publicAddress } from "./analytics";

const S = "https://lifafa-orcin.vercel.app";
describe("what Vercel Analytics may see", () => {
  it("only which kind of page: never the greeting, lifafa number, cover or options", () => {
    expect(publicAddress(`${S}/`)).toBe(`${S}/`);
    expect(publicAddress(`${S}/#safety`)).toBe(`${S}/`);
    expect(publicAddress(`${S}/l/11/diwali?debug=1&sponsor=off#g=Happy%20Diwali%20Nani`)).toBe(`${S}/l`);
    expect(publicAddress(`${S}/dashboard#sent`)).toBe(`${S}/dashboard`);
    expect(publicAddress(`${S}/l/11?cover=eid`)).toBe(`${S}/l`);
    expect(publicAddress(`${S}/someone@example.com?x=1`)).toBe(`${S}/other`);
  });
  it("page views only; anything else or broken is not sent", () => {
    expect(beforeSend({ type: "pageview", url: `${S}/l/7#g=x` })).toEqual({ type: "pageview", url: `${S}/l` });
    expect(beforeSend({ type: "event", url: `${S}/` })).toBeNull();
    expect(beforeSend({ type: "pageview", url: "nonsense" })).toBeNull();
  });
});
