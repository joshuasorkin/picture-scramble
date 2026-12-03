import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { mockApiRoutes } from "./helpers";

// One drag solves it: move "B" right past "A" to spell "ABCD"
const SOLVABLE_GAME = {
  scramble: "BACD",
  solutionHash: "88d4266fd4e6338d13b845fcf289579d209c897823b9217da3e161936f031589",
  compliment: "Nice!",
  contact: {},
};

const PICTURE_HOST = "https://img.pixel.test";
const PICTURE_SIZE = 64;

// A left-to-right gradient, so pixelation shows as runs of equal pixels
async function gradientPng(): Promise<Buffer> {
  const raw = Buffer.alloc(PICTURE_SIZE * PICTURE_SIZE * 3);
  for (let y = 0; y < PICTURE_SIZE; y++) {
    for (let x = 0; x < PICTURE_SIZE; x++) {
      const i = (y * PICTURE_SIZE + x) * 3;
      raw[i] = x * 4;
      raw[i + 1] = 100;
      raw[i + 2] = 200;
    }
  }
  return sharp(raw, { raw: { width: PICTURE_SIZE, height: PICTURE_SIZE, channels: 3 } })
    .png()
    .toBuffer();
}

async function mockGames(page: Page) {
  let n = 0;
  const png = await gradientPng();
  await page.route("**/api/new-game*", (route) => {
    n++;
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...SOLVABLE_GAME,
        gameId: n.toString(16).padStart(24, "0"),
        picture: `${PICTURE_HOST}/pic-${n}.png`,
      }),
    });
  });
  await page.route(`${PICTURE_HOST}/**`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: png,
    })
  );
}

// Record analytics events the page sends
async function recordEvents(page: Page): Promise<Record<string, unknown>[]> {
  const events: Record<string, unknown>[] = [];
  await page.route("**/api/game-event*", (route) => {
    events.push(route.request().postDataJSON());
    route.fulfill({ status: 204 });
  });
  return events;
}

async function solveByDragging(page: Page) {
  const tiles = page.locator("#rack-container g");
  await expect(tiles).toHaveCount(4);
  const first = (await tiles.nth(0).boundingBox())!;
  const second = (await tiles.nth(1).boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(second.x + second.width * 0.9, first.y + first.height / 2, { steps: 5 });
  await page.mouse.up();
}

// Color steps across the middle row of the pixel canvas as shown on screen.
// The canvas can't be read directly: it is drawn from an <img> loaded without
// CORS, so it is tainted. Each block edge is one step (two where scaling
// blends the edge).
async function colorSteps(page: Page): Promise<number> {
  const png = await page.locator("#pixel-canvas").screenshot();
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const row = Math.floor(info.height / 2) * info.width * info.channels;
  let steps = 0;
  for (let x = 1; x < info.width; x++) {
    const red = (i: number) => data[row + i * info.channels]!;
    if (Math.abs(red(x) - red(x - 1)) > 2) steps++;
  }
  return steps;
}

test.beforeEach(async ({ page }) => {
  await mockApiRoutes(page);
  await mockGames(page);
});

test.describe("Pixelated picture", () => {
  // Blocky pictures is off by default
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("wildwords-settings", JSON.stringify({ pixelate: true }))
    );
  });

  test("starts blocky, sharpens on each tap, and each tap costs a point", async ({ page }) => {
    const events = await recordEvents(page);
    await page.goto("/");

    const canvas = page.locator("#pixel-canvas");
    const sharpen = page.locator("#sharpen-button");
    await expect(canvas).toBeVisible();
    await expect(sharpen).toBeVisible();

    // 8 blocks across: 7 block edges
    const blocky = await colorSteps(page);
    expect(blocky).toBeGreaterThanOrEqual(7);
    expect(blocky).toBeLessThanOrEqual(14);

    // Tapping the picture itself sharpens it too: 16 blocks, 15 edges
    await page.locator("#game-image").click({ position: { x: 5, y: 5 } });
    await expect.poll(() => colorSteps(page)).toBeGreaterThanOrEqual(15);

    await sharpen.click();
    await sharpen.click();
    await sharpen.click();
    // Full resolution: canvas and button go away, the picture shows
    await expect(canvas).toBeHidden();
    await expect(sharpen).toBeHidden();
    await expect(page.locator("#game-image")).toHaveCSS("opacity", "1");

    await solveByDragging(page);
    await expect(page.locator("#victory-message")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#score")).toHaveText("6");

    await expect.poll(() => events.filter((e) => e.type === "sharpen").length).toBe(4);
    // The solve reports how long its check took
    await expect
      .poll(() => events.find((e) => e.type === "solve"))
      .toMatchObject({ type: "solve", checkMs: expect.any(Number) });
  });

  test("shows the picture sharp once solved", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#pixel-canvas")).toBeVisible();

    await solveByDragging(page);
    await expect(page.locator("#victory-message")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#pixel-canvas")).toBeHidden();
    await expect(page.locator("#game-image")).toHaveCSS("opacity", "1");
    await expect(page.locator("#score")).toHaveText("10");
  });

  test("the next game starts blocky again after click to continue", async ({ page }) => {
    await page.goto("/");
    await solveByDragging(page);
    const victory = page.locator("#victory-message");
    await expect(victory).toBeVisible({ timeout: 5000 });
    await victory.click();

    await expect(page.locator("#game-image")).toHaveAttribute("src", /pic-[2-9]\.png/);
    await expect(page.locator("#reveal-canvas")).toBeHidden({ timeout: 5000 });
    await expect(page.locator("#pixel-canvas")).toBeVisible();
    await expect(page.locator("#sharpen-button")).toBeVisible();
  });
});

test.describe("Settings", () => {
  test("blocky pictures are off by default, can be turned on, and stay on after a reload", async ({ page }) => {
    const events = await recordEvents(page);
    await page.goto("/");
    const canvas = page.locator("#pixel-canvas");
    const image = page.locator("#game-image");
    await expect(page.locator("#rack-container g")).toHaveCount(4);
    await expect(image).toHaveCSS("opacity", "1");
    await expect(canvas).toBeHidden();
    await expect(page.locator("#sharpen-button")).toBeHidden();
    await expect
      .poll(() => events.find((e) => e.type === "start"))
      .toMatchObject({ pixelated: false });

    // Tapping the sharp picture doesn't sharpen or cost a point
    await image.click({ position: { x: 5, y: 5 } });
    expect(events.filter((e) => e.type === "sharpen")).toHaveLength(0);

    await page.getByRole("button", { name: "Settings" }).click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    const blocky = dialog.getByRole("switch", { name: "Blocky pictures" });
    await expect(blocky).toHaveAttribute("aria-checked", "false");
    await blocky.click();
    await expect(blocky).toHaveAttribute("aria-checked", "true");
    // Turning it on makes the current picture blocky at once
    await expect(canvas).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("#sharpen-button")).toBeVisible();

    events.length = 0;
    await page.reload();
    await expect(canvas).toBeVisible();
    await expect
      .poll(() => events.find((e) => e.type === "start"))
      .toMatchObject({ pixelated: true });

    // And off again: the picture sharpens at once, for free
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("switch", { name: "Blocky pictures" }).click();
    await expect(canvas).toBeHidden();
    await page.getByRole("button", { name: "Close" }).click();
    await solveByDragging(page);
    await expect(page.locator("#victory-message")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#score")).toHaveText("10");
  });
});

test.describe("Report a problem", () => {
  test("sends each reason once for the current puzzle", async ({ page }) => {
    const events = await recordEvents(page);
    await page.goto("/");
    await expect(page.locator("#rack-container g")).toHaveCount(4);

    await page.getByRole("button", { name: "Report a problem with this puzzle" }).click();
    const dialog = page.getByRole("dialog", { name: "What's wrong with this puzzle?" });
    await expect(dialog).toBeVisible();

    const notAWord = dialog.getByRole("button", { name: "Not a real word" });
    await notAWord.click();
    await expect(notAWord).toBeDisabled();
    await expect(notAWord).toHaveText("✓ Not a real word");
    await expect(dialog).toContainText("Thanks!");

    await expect
      .poll(() => events.filter((e) => e.type === "feedback"))
      .toEqual([{ type: "feedback", gameId: "000000000000000000000001", reason: "not-a-word" }]);

    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  });
});
