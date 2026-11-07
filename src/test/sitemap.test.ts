import { describe, expect, it } from "vitest";
import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

describe("public sitemap boundaries", () => {
  it("includes public pages but never authenticated descendants or recovery", () => {
    const root = createRootRoute({ staticData: { sitemap: false } });
    const home = createRoute({ getParentRoute: () => root, path: "/", staticData: { sitemap: true } });
    const install = createRoute({ getParentRoute: () => root, path: "install", staticData: { sitemap: true } });
    const recovery = createRoute({ getParentRoute: () => root, path: "reset-password", staticData: { sitemap: false } });
    const privateLayout = createRoute({ getParentRoute: () => root, id: "_authenticated", staticData: { sitemap: "exclude-subtree" } });
    const dashboard = createRoute({ getParentRoute: () => privateLayout, path: "dashboard", staticData: { sitemap: true } });
    const router = createRouter({ routeTree: root.addChildren([home, install, recovery, privateLayout.addChildren([dashboard])]) });
    expect(sitemapStaticPaths(router)).toEqual(["/", "/install"]);
  });
  it("uses the published origin without invented modification dates", () => {
    const xml = sitemapXML("https://neubroutine.lovable.app", [{ path: "/" }, { path: "/install" }]);
    expect(xml).toContain("<loc>https://neubroutine.lovable.app/</loc>");
    expect(xml).toContain("<loc>https://neubroutine.lovable.app/install</loc>");
    expect(xml).not.toContain("<lastmod>");
  });
});