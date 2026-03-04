import { expect, test } from "@playwright/test";

test("seeded user can log in, add item, explore, and open match", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Username").fill("ada");
  await page.getByLabel("Password").fill("tastegraph123");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/u\/ada/);

  await page.goto("/me/add");
  await page.getByLabel("Search title, creator, or tag").fill("Atlas");

  const firstResult = page.locator("button").filter({ hasText: /Atlas|Memory|Night/ }).first();
  await expect(firstResult).toBeVisible();
  await firstResult.click();

  await page.getByRole("button", { name: "Add to my graph" }).click();
  await expect(page.getByText("Added to your graph.")).toBeVisible();

  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();

  const overlapLink = page.getByRole("link", { name: "View overlap story" }).first();
  await expect(overlapLink).toBeVisible();
  await overlapLink.click();

  await expect(page).toHaveURL(/\/match\//);
  await expect(page.getByRole("heading", { name: "Overlap Story" })).toBeVisible();
});
