import { expect, test } from "@playwright/test";
import { addShape, newProject } from "./helpers";

test("Tab moves focus on a control and toggles edit mode from the 3D view", async ({
  page,
}) => {
  await newProject(page);
  await addShape(page, "Cube");
  const leave = page.getByRole("button", { name: /Leave edit mode/ });
  const add = page.getByRole("button", { name: "Add", exact: true });

  await add.focus();
  await page.keyboard.press("Tab");
  await expect(add).not.toBeFocused();
  await expect(page.locator("body")).not.toBeFocused();
  await expect(leave).toBeHidden();

  // A click in the 3D view takes the focus off the control (the middle of the view is the cube itself)
  const view = page.locator("canvas").first();
  await view.click();
  await expect(page.locator("body")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(leave).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(leave).toBeHidden();
});
