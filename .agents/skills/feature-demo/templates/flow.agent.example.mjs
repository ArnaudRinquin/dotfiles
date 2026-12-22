// Chat-agent flow for the same invented app. The answer changes on every take, so wait for elements, never for wording.

// The model sometimes asks first: answer with its first suggestion until the awaited element shows.
async function until(page, ui, target, tries = 3) {
  const chip = page.getByTestId('suggestion').first();
  for (let i = 0; i < tries; i++) {
    await Promise.race([
      target.waitFor({ timeout: 240000 }),
      chip.waitFor({ timeout: 240000 }),
    ]);
    await page.waitForTimeout(1500);
    if (await target.isVisible()) return;
    await ui.click(chip);
  }
  await target.waitFor({ timeout: 120000 });
}

export const config = { width: 1440, height: 900 };

export async function setup({ page, appUrl }) {
  await page.goto(appUrl);
  await page.getByRole('heading', { name: 'Mes parcelles' }).waitFor();
  await page.waitForTimeout(500);
}

export default async function flow({ page, ui, mark }) {
  const card = page.getByTestId('result-card').first();

  await mark('start');
  await ui.pause(500);
  await ui.click(page.getByRole('button', { name: 'Assistant' }), 'open');
  await ui.pause(500);
  // Unambiguous prompt: quantity, place and date, or the model asks first.
  await ui.type(page.getByTestId('chat-input'), 'Ajoute 6 plants de tomates parcelle B, samedi', { delay: 35 });
  await ui.pause(300);
  await page.keyboard.press('Enter');
  await mark('ask');

  await until(page, ui, card);
  await mark('card', card);
  await ui.move(card);
  await ui.pause(800);
  await mark('end');
}
