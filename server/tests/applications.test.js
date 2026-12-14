const request = require('supertest');
const app = require('../src/app');
const Application = require('../src/models/Application');

async function signup(email = 'a@example.com') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Tester', email, password: 'secret123' });
  return `Bearer ${res.body.token}`;
}

const sample = { company: 'Frigga Cloud', role: 'Software Developer Intern', status: 'Applied' };

describe('Applications API', () => {
  let auth;
  beforeEach(async () => {
    auth = await signup();
  });

  test('blocks unauthenticated access', async () => {
    expect((await request(app).get('/api/applications')).status).toBe(401);
  });

  test('creates an application and persists it to MongoDB', async () => {
    const res = await request(app).post('/api/applications').set('Authorization', auth).send(sample);
    expect(res.status).toBe(201);
    expect(res.body.company).toBe(sample.company);
    expect(await Application.countDocuments()).toBe(1);
  });

  test('validates required fields, status enum and URL', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', auth)
      .send({ status: 'Ghosted', jobUrl: 'not-a-url' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['company', 'role', 'status', 'jobUrl']));
  });

  test('lists with status filter, search and pagination', async () => {
    const docs = [
      { ...sample, company: 'Alpha', status: 'Applied' },
      { ...sample, company: 'Beta', status: 'Interview' },
      { ...sample, company: 'Gamma', status: 'Interview' },
    ];
    for (const d of docs) {
      await request(app).post('/api/applications').set('Authorization', auth).send(d);
    }

    const filtered = await request(app)
      .get('/api/applications?status=Interview')
      .set('Authorization', auth);
    expect(filtered.body.total).toBe(2);

    const searched = await request(app).get('/api/applications?search=gam').set('Authorization', auth);
    expect(searched.body.items.map((i) => i.company)).toEqual(['Gamma']);

    const paged = await request(app)
      .get('/api/applications?limit=2&page=2&sort=company')
      .set('Authorization', auth);
    expect(paged.body.pages).toBe(2);
    expect(paged.body.items.map((i) => i.company)).toEqual(['Gamma']);
  });

  test('search input is treated literally (regex characters escaped)', async () => {
    const res = await request(app).get('/api/applications?search=(.*').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  test('rejects repeated query params instead of crashing', async () => {
    const res = await request(app)
      .get('/api/applications?search=a&search=b')
      .set('Authorization', auth);
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toContain('search');
  });

  test('updates and deletes an application', async () => {
    const { body: created } = await request(app)
      .post('/api/applications')
      .set('Authorization', auth)
      .send(sample);

    const upd = await request(app)
      .patch(`/api/applications/${created._id}`)
      .set('Authorization', auth)
      .send({ status: 'Offer' });
    expect(upd.status).toBe(200);
    expect(upd.body.status).toBe('Offer');
    expect(upd.body.company).toBe(sample.company);

    const del = await request(app).delete(`/api/applications/${created._id}`).set('Authorization', auth);
    expect(del.status).toBe(204);
    expect(await Application.countDocuments()).toBe(0);
  });

  test('cannot read, edit or delete another user’s application', async () => {
    const { body: created } = await request(app)
      .post('/api/applications')
      .set('Authorization', auth)
      .send(sample);
    const other = await signup('b@example.com');

    for (const [method, payload] of [['get'], ['patch', { status: 'Offer' }], ['delete']]) {
      const req = request(app)[method](`/api/applications/${created._id}`).set('Authorization', other);
      const res = payload ? await req.send(payload) : await req;
      expect(res.status).toBe(404);
    }
    expect((await Application.findById(created._id)).status).toBe('Applied');
  });

  test('returns 400 for a malformed id and 404 for an unknown one', async () => {
    expect(
      (await request(app).get('/api/applications/123').set('Authorization', auth)).status
    ).toBe(400);
    expect(
      (await request(app).get('/api/applications/507f1f77bcf86cd799439011').set('Authorization', auth))
        .status
    ).toBe(404);
  });

  test('stats aggregate counts per status and response rate', async () => {
    for (const status of ['Wishlist', 'Applied', 'Applied', 'Interview', 'Rejected']) {
      await request(app).post('/api/applications').set('Authorization', auth).send({ ...sample, status });
    }
    const res = await request(app).get('/api/applications/stats').set('Authorization', auth);
    expect(res.body.total).toBe(5);
    expect(res.body.byStatus).toMatchObject({ Wishlist: 1, Applied: 2, Interview: 1, Rejected: 1, Offer: 0 });
    // 4 sent (excl. Wishlist), 2 responded -> 50%
    expect(res.body.responseRate).toBe(50);
  });

  test('returns 400 for malformed JSON and 404 for unknown routes', async () => {
    const bad = await request(app)
      .post('/api/applications')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send('{"company":');
    expect(bad.status).toBe(400);
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });
});
