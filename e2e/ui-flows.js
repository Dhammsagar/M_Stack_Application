// UI end-to-end test: drives a real browser through the main JobTrack workflows.
// Needs the app running (`npm run dev`) and a local Chrome or Edge.
//   npm run test:e2e                      run the checks
//   npm run test:e2e -- docs/screenshots  also save README screenshots
// Set BROWSER_PATH if Chrome/Edge is not in a standard location.
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const OUT = process.argv[2];
const URL = process.env.APP_URL || 'http://localhost:5173';
const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

let failures = 0;
const log = (ok, msg) => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (page, name) => OUT && page.screenshot({ path: path.join(OUT, name) });

const apps = [
  ['Frigga Cloud', 'Software Developer Intern', 'Interview', 'Remote', '2026-12-12', 'Technical assessment: MERN app, 72h'],
  ['Northwind Labs', 'Frontend Developer Intern', 'Applied', 'Pune', '2026-12-09', ''],
  ['Bluepeak Systems', 'Full Stack Intern', 'Offer', 'Bengaluru', '2026-11-28', 'Offer letter received, reply by Friday'],
  ['Orbit Analytics', 'Backend Intern (Node.js)', 'Rejected', 'Hyderabad', '2026-11-20', ''],
  ['Lumen Software', 'React Developer Intern', 'Applied', 'Remote', '2026-12-05', ''],
  ['Cedar Fintech', 'Software Engineer Intern', 'Wishlist', 'Mumbai', '2026-12-14', 'Referral from college senior'],
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: BROWSERS.find((p) => fs.existsSync(p)),
    headless: true,
    defaultViewport: { width: 1280, height: 800 },
  });
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('dialog', (d) => d.accept());

  const text = () => page.evaluate(() => document.body.innerText);
  const rows = () => page.$$eval('tbody tr td:first-child', (tds) => tds.map((td) => td.firstChild.textContent));
  const waitIdle = async () => {
    await page.waitForFunction(() => !document.querySelector('.card.loading'));
    await sleep(150);
  };

  // 1. Unauthenticated -> redirected to login
  await page.goto(URL, { waitUntil: 'networkidle0' });
  log(page.url().endsWith('/login'), 'unauthenticated visit redirects to /login');
  await shot(page, 'login.png');

  // 2. Register: client-side validation, then success
  await page.click('a[href="/register"]');
  await page.waitForSelector('input[name="name"]');
  await page.click('button.btn.primary');
  const errs = await page.$$eval('small.error', (e) => e.map((x) => x.textContent));
  log(errs.length === 3, `empty register shows 3 field errors (${errs.join(' | ')})`);
  const email = `demo.user${Date.now()}@example.com`;
  await page.type('input[name="name"]', 'Demo User');
  await page.type('input[name="email"]', email);
  await page.type('input[name="password"]', 'secret123');
  await page.click('button.btn.primary');
  await page.waitForSelector('.page-head');
  log((await text()).includes('Hi, Demo User'), 'register logs in and shows dashboard');

  // 3. Form validation from server/client + create applications
  await page.click('.page-head .btn.primary');
  await page.waitForSelector('.app-form');
  await page.type('input[name="jobUrl"]', 'not-a-url');
  await page.click('.app-form .btn.primary');
  const formErrs = await page.$$eval('.app-form small.error', (e) => e.map((x) => x.textContent));
  log(formErrs.length === 3, `invalid form shows errors (${formErrs.join(' | ')})`);
  await page.keyboard.press('Escape');
  await sleep(100);
  log(!(await page.$('.modal')), 'Escape closes the modal');

  for (const [i, [company, role, status, location, date, notes]] of apps.entries()) {
    await page.click('.page-head .btn.primary');
    await page.waitForSelector('.app-form');
    await page.type('input[name="company"]', company);
    await page.type('input[name="role"]', role);
    await page.select('select[name="status"]', status);
    await page.$eval('input[name="appliedDate"]', (el) => (el.value = ''));
    await page.type('input[name="appliedDate"]', date.split('-').reverse().join(''));
    await page.type('input[name="location"]', location);
    await page.type('input[name="jobUrl"]', `https://careers.example.com/jobs/${i + 1}`);
    if (notes) await page.type('textarea[name="notes"]', notes);
    if (i === 0) await shot(page, 'form.png');
    await page.click('.app-form .btn.primary');
    await page.waitForFunction(() => !document.querySelector('.modal'));
    await waitIdle();
  }
  let r = await rows();
  log(r.length === 6 && r[0] === 'Cedar Fintech', `6 applications created, newest first (${r.join(', ')})`);
  const dateCell = await page.$eval('tbody tr:first-child td:nth-child(4)', (td) => td.textContent);
  log(dateCell === '14 Dec 2026', `applied date stored and shown correctly (${dateCell})`);
  const stat = async (label) =>
    page.$$eval('.stat', (els, l) => els.find((e) => e.querySelector('span').textContent === l)?.querySelector('strong').textContent, label);
  log((await stat('Response rate')) === '60%', `response rate = 60% (3 of 5 sent replied): ${await stat('Response rate')}`);
  // 4. Filter by stat card, search, sort
  await page.$$eval('.stat', (els) => els.find((e) => e.textContent.includes('Applied')).click());
  await waitIdle();
  r = await rows();
  log(r.length === 2, `status filter "Applied" -> ${r.join(', ')}`);
  await page.$$eval('.stat', (els) => els.find((e) => e.textContent.includes('All')).click());
  await waitIdle();
  await page.type('input[type="search"]', 'intern (node');
  await sleep(600);
  await waitIdle();
  r = await rows();
  log(r.length === 1 && r[0] === 'Orbit Analytics', `search with regex chars "intern (node" -> ${r.join(', ')}`);
  await page.$eval('input[type="search"]', (el) => el.select());
  await page.keyboard.press('Backspace');
  await sleep(600);
  await waitIdle();
  await page.select('.toolbar select', 'company');
  await waitIdle();
  r = await rows();
  log(r[0] === 'Bluepeak Systems' && r[5] === 'Orbit Analytics', `sort A-Z -> ${r.join(', ')}`);

  // 5. Inline status change
  await page.select('select[aria-label="Status for Northwind Labs"]', 'Interview');
  await waitIdle();
  log((await stat('Interview')) === '2', 'inline status change updates stats (Interview = 2)');

  // 6. Edit
  const rowIdx = (await rows()).indexOf('Lumen Software') + 1;
  await page.click(`tbody tr:nth-child(${rowIdx}) .btn.ghost`);
  await page.waitForSelector('.app-form');
  const role = await page.$('input[name="role"]');
  await role.click({ clickCount: 3 });
  await role.type('React Developer Intern (Hybrid)');
  await page.click('.app-form .btn.primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  await waitIdle();
  log((await text()).includes('React Developer Intern (Hybrid)'), 'edit saves updated role');

  // 7. Delete
  const delIdx = (await rows()).indexOf('Orbit Analytics') + 1;
  await page.click(`tbody tr:nth-child(${delIdx}) .btn.danger`);
  await page
    .waitForFunction(() => ![...document.querySelectorAll('tbody td:first-child')].some((td) => td.textContent.startsWith('Orbit')), { timeout: 5000 })
    .catch(() => {});
  await waitIdle();
  r = await rows();
  log(r.length === 5 && !r.includes('Orbit Analytics'), 'delete removes the row');

  // 8. Session restore on reload
  await page.reload({ waitUntil: 'networkidle0' });
  log((await text()).includes('Hi, Demo User'), 'reload keeps the user logged in');

  // 9. Corrupt token -> redirected to login
  await page.evaluate(() => localStorage.setItem('token', 'garbage'));
  await page.reload({ waitUntil: 'networkidle0' });
  log(page.url().endsWith('/login'), 'invalid token sends user to /login');

  // 10. Login with wrong then right password
  await page.type('input[name="email"]', email);
  await page.type('input[name="password"]', 'wrongpass');
  await page.click('button.btn.primary');
  await page.waitForSelector('.alert');
  log((await page.$eval('.alert', (e) => e.textContent)) === 'Invalid email or password', 'wrong password shows error');
  const pw = await page.$('input[name="password"]');
  await pw.click({ clickCount: 3 });
  await pw.type('secret123');
  await page.click('button.btn.primary');
  await page.waitForSelector('.page-head');
  await waitIdle();
  log((await rows()).length === 5, 'login shows the 5 saved applications');
  await shot(page, 'dashboard.png');

  // 11. Logout
  await page.click('.nav-right .btn');
  await page.waitForSelector('input[name="email"]');
  log(page.url().endsWith('/login'), 'logout returns to /login');

  log(consoleErrors.filter((e) => !e.includes('401')).length === 0, `no unexpected console errors ${JSON.stringify(consoleErrors)}`);
  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll UI checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error('FAIL  crashed:', e);
  process.exit(1);
});
