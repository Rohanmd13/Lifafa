import { describe, expect, it } from "vitest";
import { claimPath, parseRoute, shareLink } from "./router";

describe("parseRoute", () => {
  it("shows the create page at /", () => {
    expect(parseRoute("/")).toEqual({ page: "create" });
    expect(parseRoute("/index.html")).toEqual({ page: "create" });
  });

  it("shows the dashboard at /dashboard", () => {
    expect(parseRoute("/dashboard")).toEqual({ page: "dashboard" });
    expect(parseRoute("/dashboard/")).toEqual({ page: "dashboard" });
    expect(parseRoute("/dashboard/x")).toEqual({ page: "notFound" });
  });

  it("shows the claim page at /l/<id>", () => {
    expect(parseRoute("/l/0")).toEqual({ page: "claim", lifafaId: 0n });
    expect(parseRoute("/l/42")).toEqual({ page: "claim", lifafaId: 42n });
    expect(parseRoute("/l/42/")).toEqual({ page: "claim", lifafaId: 42n });
  });

  it("rejects bad ids", () => {
    expect(parseRoute("/l/")).toEqual({ page: "notFound" });
    expect(parseRoute("/l/abc")).toEqual({ page: "notFound" });
    expect(parseRoute("/l/-1")).toEqual({ page: "notFound" });
    expect(parseRoute("/l/1.5")).toEqual({ page: "notFound" });
    expect(parseRoute("/l/18446744073709551616")).toEqual({ page: "notFound" }); // > u64
  });

  it("shows not found for other paths", () => {
    expect(parseRoute("/hello")).toEqual({ page: "notFound" });
  });
});

describe("claimPath", () => {
  it("builds the share path", () => {
    expect(claimPath(7)).toBe("/l/7");
    expect(claimPath(7n)).toBe("/l/7");
  });
});

describe("shareLink", () => {
  it("uses the address of the site the page runs on", () => {
    expect(shareLink(7, "https://lifafa.vercel.app")).toBe("https://lifafa.vercel.app/l/7");
    expect(shareLink(7n, "https://lifafa.vercel.app/")).toBe("https://lifafa.vercel.app/l/7");
    expect(shareLink(0, "http://localhost:5173")).toBe("http://localhost:5173/l/0");
  });
});
