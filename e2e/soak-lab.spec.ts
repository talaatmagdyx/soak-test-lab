import { expect, test } from "@playwright/test";

test("memory leak scenario exposes a slow failure", async ({ page }) => {
  await page.goto("/soak-test-lab/");

  await page.getByRole("combobox").selectOption("memory-leak");
  await page.getByRole("button", { name: "Run simulation" }).click();

  await expect(
    page.getByRole("heading", { name: "The soak test found a slow failure." }),
  ).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Problem found")).toBeVisible();
  await expect(page.getByText(/Memory reached/)).toBeVisible();
});
