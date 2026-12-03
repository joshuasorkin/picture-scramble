import { test, expect, type Page } from "@playwright/test";
import { mockApiRoutes } from "./helpers";

// Each game's letters show which language and topic it was requested in
function scrambleFor(url: URL): string {
  const lang = url.searchParams.get("lang");
  const topic = url.searchParams.get("topic");
  if (lang === "Spanish" && topic === "space") return "SOLA";
  if (lang === "Spanish") return "HOLA";
  return "BACD";
}

async function mockGames(page: Page): Promise<URL[]> {
  const requests: URL[] = [];
  let n = 0;
  await page.route("**/api/new-game*", (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    n++;
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        gameId: n.toString(16).padStart(24, "0"),
        scramble: scrambleFor(url),
        picture: "https://placehold.co/512x512/png",
        solutionHash: "0".repeat(64),
        compliment: "Nice!",
        contact: {},
      }),
    });
  });
  return requests;
}

async function tileLetters(page: Page): Promise<string> {
  const letters = await page.locator("#rack-container g text").allTextContents();
  return letters.join("");
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Settings" }).click();
  return page.getByRole("dialog", { name: "Settings" });
}

test.beforeEach(async ({ page }) => {
  await mockApiRoutes(page);
});

test.describe("Language and topic settings", () => {
  test("start a new puzzle in the chosen language and topic, and are remembered", async ({ page }) => {
    const requests = await mockGames(page);
    await page.goto("/?utm_source=ad");
    await expect.poll(() => tileLetters(page)).toBe("BACD");

    const dialog = await openSettings(page);
    await dialog.getByLabel("Language").selectOption("Spanish");
    await dialog.getByLabel("Topic").fill("space");
    await expect(dialog).toContainText("A new puzzle starts when you close settings.");
    // Nothing changes until settings close
    expect(requests.every((u) => !u.searchParams.has("lang"))).toBe(true);
    await dialog.getByRole("button", { name: "Close" }).click();

    await expect.poll(() => tileLetters(page)).toBe("SOLA");
    const url = new URL(page.url());
    expect(url.searchParams.get("lang")).toBe("Spanish");
    expect(url.searchParams.get("topic")).toBe("space");
    expect(url.searchParams.get("utm_source")).toBe("ad");

    // Remembered on a later visit without them in the URL
    requests.length = 0;
    await page.goto("/");
    await expect.poll(() => tileLetters(page)).toBe("SOLA");
    for (const u of requests) {
      expect(u.searchParams.get("lang")).toBe("Spanish");
      expect(u.searchParams.get("topic")).toBe("space");
    }

    // The modal shows what is being played; back to English with any topic
    const again = await openSettings(page);
    await expect(again.getByLabel("Language")).toHaveValue("Spanish");
    await expect(again.getByLabel("Topic")).toHaveValue("space");
    await again.getByLabel("Language").selectOption({ label: "English" });
    await again.getByLabel("Topic").fill("");
    await again.getByLabel("Topic").press("Enter");
    await expect(again).toBeHidden();
    await expect.poll(() => tileLetters(page)).toBe("BACD");
    expect(new URL(page.url()).searchParams.has("lang")).toBe(false);
    expect(new URL(page.url()).searchParams.has("topic")).toBe(false);
  });

  test("closing without a change keeps the current puzzle", async ({ page }) => {
    const requests = await mockGames(page);
    await page.goto("/");
    await expect.poll(() => tileLetters(page)).toBe("BACD");
    await expect.poll(() => requests.length).toBe(3);

    const dialog = await openSettings(page);
    await dialog.getByLabel("Topic").fill("  ");
    await expect(dialog).not.toContainText("A new puzzle starts");
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(3);
  });

  test("a language from a link applies for the visit but isn't saved", async ({ page }) => {
    const requests = await mockGames(page);
    await page.goto("/?lang=Spanish");
    await expect.poll(() => tileLetters(page)).toBe("HOLA");
    const dialog = await openSettings(page);
    await expect(dialog.getByLabel("Language")).toHaveValue("Spanish");
    await dialog.getByRole("button", { name: "Close" }).click();

    requests.length = 0;
    await page.goto("/");
    await expect.poll(() => tileLetters(page)).toBe("BACD");
    expect(requests.every((u) => !u.searchParams.has("lang"))).toBe(true);
  });
});

test.describe("Letters in other languages", () => {
  test("a Turkish word with a dotless ı shows in capitals and can be solved", async ({ page }) => {
    // "ışık" with its first two letters swapped; one drag solves it.
    // Upper-casing and lower-casing again would turn ı into i and make it unsolvable.
    await page.route("**/api/new-game*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          gameId: "0000000000000000000000c1",
          scramble: "şıık",
          picture: "https://placehold.co/512x512/png",
          solutionHash: "d8cdbc413413f2c439c16890f631b1e88149378d6fd920eae61cd24d5f44ef07",
          compliment: "Harika!",
          contact: {},
        }),
      })
    );
    await page.goto("/?lang=Turkish");
    await expect.poll(() => tileLetters(page)).toBe("ŞIIK");

    const tiles = page.locator("#rack-container g");
    const first = (await tiles.nth(0).boundingBox())!;
    const second = (await tiles.nth(1).boundingBox())!;
    await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(second.x + second.width * 0.9, first.y + first.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator("#victory-message")).toBeVisible({ timeout: 5000 });
  });
});

test.describe("Right-to-left words", () => {
  test("a Hebrew word is solved laid out right to left", async ({ page }) => {
    // שלום: the rack is solved as ם ו ל ש (first letter on the right). The
    // tiles start as ו ם ל ש, so one drag of the first tile right solves it.
    await page.route("**/api/new-game*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          gameId: "0000000000000000000000c2",
          scramble: "וםלש",
          picture: "https://placehold.co/512x512/png",
          solutionHash: "b7ac0398ef74193ab738b21df0912329303df10d868c2bac37a84a59d12c0e2f",
          compliment: "כל הכבוד!",
          contact: {},
        }),
      })
    );
    await page.goto("/?lang=Hebrew");
    await expect.poll(() => tileLetters(page)).toBe("וםלש");

    const tiles = page.locator("#rack-container g");
    const first = (await tiles.nth(0).boundingBox())!;
    const second = (await tiles.nth(1).boundingBox())!;
    await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(second.x + second.width * 0.9, first.y + first.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator("#victory-message")).toBeVisible({ timeout: 5000 });
  });
});
