import { test, expect } from './helpers';

// Scenario 1: page loads.
test('page loads with header, canvas and no errors', async ({ page, errors }) => {
  await expect(page).toHaveTitle('Erd designer');
  await expect(page.getByRole('heading', { name: 'ERD designer' })).toBeVisible();
  await expect(page.getByText('Plik', { exact: true })).toBeVisible();
  await expect(page.getByText('Encje', { exact: true })).toBeVisible();
  await expect(page.getByText('Relacje', { exact: true })).toBeVisible();

  const canvas = page.getByTestId('canvas');
  await expect(canvas).toBeVisible();
  // mxgraph has rendered its SVG root into the container.
  await expect(canvas.locator('svg')).toHaveCount(1);

  // Give late errors (lazy mxgraph resources, CDN stylesheet) a moment to surface.
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});
