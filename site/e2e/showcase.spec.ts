import { expect, test } from "@playwright/test";

test.describe("two-column showcase, one-sided features", () => {
  test("intro first, then grouped features with CLI left / Desktop right; CI/CD band", async ({ page }) => {
    await page.goto("/");
    const intro = page.locator(".shots-intro h2");
    await expect(intro).toHaveText(/best friend/);
    await expect(page.locator(".shots-h .badge")).toHaveText(["CLI", "Desktop"]);
    await expect(page.locator(".shots-sides .shots-cli")).toBeVisible();
    await expect(page.locator(".shots-sides .shots-desk")).toBeVisible();
    // intro comes before the first feature
    const order = await page.evaluate(() => {
      const a = document.querySelector(".shots-intro")!;
      const b = document.querySelector(".shots-feat")!;
      return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    });
    expect(order).toBeTruthy();
    // each feature groups its text with one CLI and one Desktop shot
    const feats = page.locator(".shots-feat");
    await expect(feats).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      const f = feats.nth(i);
      await expect(f.locator(".shots-note h3")).toHaveCount(1);
      await expect(f.locator(".shots-cli figure.shots-item")).toHaveCount(1);
      await expect(f.locator(".shots-desk figure.shots-item")).toHaveCount(1);
    }
    await expect(page.locator(".shots-note")).toHaveCount(5);
    await expect(page.locator(".shots-note").first()).toHaveCSS("position", "static");
    // CI/CD: copy + export on the left, Actions on the right
    await expect(page.locator(".shots-ci")).toHaveCount(1);
    await expect(page.locator(".shots-ci .shots-cli .shots-note")).toContainText("CI/CD");
    await expect(page.locator(".shots-ci .shots-cli figure.shots-item")).toContainText("pakku export");
    await expect(page.locator(".shots-ci > figure.shots-item")).toContainText("GitHub Actions");
    const headless = page.locator(".shots-ci a.shots-link");
    await expect(headless).toHaveText("headlessmc");
    await expect(headless).toHaveAttribute("href", "https://github.com/headlesshq/headlessmc");
    // every pane is a real screenshot with a short caption; no command chips
    await expect(page.locator(".shots-cli img.shots-pane").first()).toBeVisible();
    await expect(page.locator("img.shots-pane")).toHaveCount(10);
    await expect(page.locator(".pane.ph")).toHaveCount(0);
    await expect(page.locator("figure.shots-item figcaption")).toHaveCount(10);
    await expect(page.locator(".shots-cmds")).toHaveCount(0);
    await expect(page.locator(".shots-num")).toHaveCount(0);
    // yeeted sections are gone
    await expect(page.locator(".sec")).toHaveCount(0);
    await expect(page.locator(".steps")).toHaveCount(0);
    await expect(page.locator(".timeline")).toHaveCount(0);
    await expect(page.locator(".card")).toHaveCount(0);
  });

  test("sticky headers are plain text: sticky, no background box, readable in both themes", async ({ page }) => {
    await page.goto("/");
    const h = page.locator(".shots-h").first();
    await expect(h).toHaveCSS("position", "sticky");
    await expect(h).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(h).toHaveCSS("border-top-width", "0px");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "pakku-yellow"));
    await expect(h).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(h.locator(".badge").first()).toHaveCSS("color", "rgb(16, 16, 16)");
  });

  test("panes do not scale on scroll; no active highlight", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".shots")).not.toHaveClass(/has-spy/);
    await expect(page.locator(".shots-item.is-active")).toHaveCount(0);

    const transformBefore = await page.evaluate(() =>
      getComputedStyle(document.querySelector("img.shots-pane")!).transform,
    );
    expect(transformBefore).toBe("none");

    await page.evaluate(() => {
      const el = document.querySelector('.shots-ci .shots-item[data-feat="4"]')!;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - innerHeight * 0.4);
    });
    await page.waitForTimeout(300);

    await expect(page.locator(".shots-item.is-active")).toHaveCount(0);
    const transformAfter = await page.evaluate(() =>
      getComputedStyle(document.querySelector("img.shots-pane")!).transform,
    );
    expect(transformAfter).toBe("none");

    const cols = await page.evaluate(
      () => getComputedStyle(document.querySelector(".shots-feat .shots-pair")!).gridTemplateColumns.split(" ").length,
    );
    expect(cols).toBe(2);
  });

  test("click opens a lightbox; backdrop and X close it", async ({ page }) => {
    await page.goto("/");
    const pane = page.locator(".shots-cli img.shots-pane").first();
    await pane.scrollIntoViewIfNeeded();
    await pane.click();
    const lb = page.locator("#lightbox");
    await expect(lb).toBeVisible();
    await expect(lb).toHaveClass(/open/); // animated open
    await expect(page.locator("#lightboxImg")).toHaveAttribute("src", /cli-ls/);
    await expect(lb).not.toHaveClass(/zoomed/);
    // backdrop fades in
    await expect.poll(async () => page.locator("#lightbox").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    // lightbox uses the largest srcset variant, not the pixelated pane thumbnail
    const natural = await page.locator("#lightboxImg").evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(natural).toBeGreaterThan(1500);
    // clicking the image itself unzooms (closes), with a zoom-out cursor
    await expect(page.locator("#lightboxImg")).toHaveCSS("cursor", "zoom-out");
    await page.locator("#lightboxImg").click();
    await expect(lb).toBeHidden();
    // click away (backdrop) closes
    await pane.click();
    await expect(lb).toBeVisible();
    await page.mouse.click(8, 8);
    await expect(lb).toBeHidden();
    // X button closes too
    await pane.click();
    await expect(lb).toBeVisible();
    await page.locator("#lightboxClose").click();
    await expect(lb).toBeHidden();
  });

  test("columns sit at the outer edges, not the center", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const s = document.querySelector(".shots")!;
      window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY + innerHeight * 0.5);
    });
    await page.waitForTimeout(300);
    const pos = await page.evaluate(() => {
      const cli = document.querySelector(".shots-cli .shots-item")!.getBoundingClientRect();
      const desk = document.querySelector(".shots-desk .shots-item")!.getBoundingClientRect();
      return { cliLeft: cli.left, deskRight: desk.right, vw: innerWidth };
    });
    expect(pos.cliLeft).toBeLessThan(pos.vw * 0.2);
    expect(pos.deskRight).toBeGreaterThan(pos.vw * 0.8);
  });

  test("dolphin is above content but under showcase with wavy water edges", async ({ page }) => {
    await page.goto("/");
    const z = await page.evaluate(() => {
      const shots = document.querySelector(".shots")!;
      const s = getComputedStyle(shots);
      return {
        gl: getComputedStyle(document.getElementById("gl")!).zIndex,
        hit: getComputedStyle(document.getElementById("dolphin-hit")!).zIndex,
        main: getComputedStyle(document.querySelector(".home-main")!).zIndex,
        shots: s.zIndex,
        shotsBgImage: s.backgroundImage,
        waves: document.querySelectorAll("canvas.shots-wave").length,
      };
    });
    expect(z.gl).toBe("30");
    expect(z.hit).toBe("33");
    expect(z.main).toBe("auto");
    expect(z.shots).toBe("34");
    expect(z.shotsBgImage).toContain("linear-gradient");
    expect(z.waves).toBe(2);
  });

  test("waves render in WebGL at texel resolution and animate while visible", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const s = document.querySelector(".shots")!;
      window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 200);
    });
    const wave = page.locator("canvas.shots-wave--top");
    const info = await wave.evaluate((c: HTMLCanvasElement) => ({
      h: c.height,
      texel: c.getBoundingClientRect().height / c.height,
      cols: c.width,
      cssW: c.getBoundingClientRect().width,
      webgl: c.getContext("webgl") !== null,
    }));
    expect(info.h).toBe(16);
    expect(info.texel).toBeGreaterThan(1);
    expect(info.cols).toBeLessThan(info.cssW / 2);
    expect(info.webgl).toBe(true);
    const snap = () => wave.evaluate((c: HTMLCanvasElement) => c.toDataURL());
    const first = await snap();
    await expect.poll(snap, { timeout: 3000 }).not.toBe(first);
  });

  test("largest srcset variants are preloaded before lightbox open", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("load");

    const expected = await page.evaluate(() => {
      const fullSrc = (img: HTMLImageElement) => {
        const ss = img.getAttribute("srcset");
        if (!ss) return img.currentSrc || img.src;
        let best = ss.split(",")[0].trim().split(/\s+/);
        for (const part of ss.split(",")) {
          const p = part.trim().split(/\s+/);
          if (parseInt(p[1] ?? "0", 10) > parseInt(best[1] ?? "0", 10)) best = p;
        }
        return new URL(best[0], location.href).href;
      };
      return [...document.querySelectorAll<HTMLImageElement>("img.shots-pane")].map(fullSrc);
    });
    expect(expected.length).toBeGreaterThan(0);

    await expect
      .poll(async () =>
        page.evaluate((urls) => {
          const loaded = new Set(
            performance.getEntriesByType("resource").map((e) => (e as PerformanceResourceTiming).name),
          );
          return urls.every((u) => loaded.has(u));
        }, expected),
      )
      .toBe(true);
  });

  test("no horizontal overflow on mobile, columns stack", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const state = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      pairDisplay: getComputedStyle(document.querySelector(".shots-feat .shots-pair")!).display,
    }));
    expect(state.overflow).toBe(false);
    expect(state.pairDisplay).toBe("flex"); // CLI and Desktop stack
  });
});
