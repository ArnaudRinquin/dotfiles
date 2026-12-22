// Phone flow for the same invented app: CSS size of the screen, scale 3 for a sharp picture in the phone frame.
export const config = { width: 390, height: 844, scale: 3 };

export async function setup({ page, appUrl }) {
  await page.goto(appUrl);
  await page.getByRole('heading', { name: 'Mes parcelles' }).waitFor();
  await page.waitForTimeout(500);
}

export default async function flow({ page, ui, mark }) {
  await mark('start');
  await ui.pause(400);
  await ui.click(page.getByRole('button', { name: 'Assistant' }), 'open');
  await ui.pause(700);
  await mark('panel', page.getByTestId('chat-input'));
  await ui.pause(800);
  await mark('end');
}
