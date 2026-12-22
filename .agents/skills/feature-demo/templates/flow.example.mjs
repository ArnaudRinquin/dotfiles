// Desktop flow for an invented app (« Potager », a garden planner): a form, a file import with a refusal, a long wait.
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('./plan.csv', import.meta.url));

export const config = { width: 1440, height: 900 }; // ripple: 'r,g,b' for the project's colour

// Not recorded: sign in, dismiss banners, reset state.
export async function setup({ page, appUrl }) {
  await page.goto(appUrl);
  await page.getByRole('button', { name: 'Fermer le bandeau' }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole('heading', { name: 'Mes parcelles' }).waitFor();
  await page.waitForTimeout(500);
}

export default async function flow({ page, ui, mark }) {
  const rows = page.getByTestId('row-count');

  await mark('start');
  await ui.pause(500);
  await ui.click(page.getByRole('button', { name: 'Importer un plan' }), 'open');
  await ui.pause(400);
  await ui.choose(page.getByRole('button', { name: 'Choisir un fichier' }), FILE, 'upload');
  await ui.pause(500);

  // An edge case first: the refusal, then the fix.
  await ui.type(rows, '80', { delay: 120 });
  await ui.click(page.getByRole('button', { name: 'Valider' }));
  await page.getByRole('alert').waitFor();
  await mark('refused', rows);
  await ui.pause(800);
  await ui.type(rows, '12', { delay: 120, clear: true });

  // Mark both ends of a long wait: edit.py speeds up what is between them.
  await ui.click(page.getByRole('button', { name: 'Valider' }), 'import-start');
  await page.getByTestId('parcel').first().waitFor({ timeout: 120000 });
  await mark('import-done', page.getByTestId('parcel').first());
  await ui.move({ x: 760, y: 500 }, { ms: 900 });
  await ui.pause(800);
  await mark('end');
}
