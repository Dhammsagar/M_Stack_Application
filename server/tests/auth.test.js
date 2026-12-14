const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

const user = { name: 'Sagar', email: 'sagar@example.com', password: 'secret123' };

describe('Auth API', () => {
  test('registers a user, hashes password, returns token', async () => {
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.password).toBeUndefined();

    const saved = await User.findOne({ email: user.email }).select('+password');
    expect(saved.password).not.toBe(user.password);
  });

  test('rejects duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(user);
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(409);
  });

  test('rejects invalid input with field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'bad', password: '1' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('logs in with correct credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send(user);

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeDefined();

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrongpass' });
    expect(bad.status).toBe(401);
  });

  test('keeps dots in emails and logs in case-insensitively', async () => {
    const dotted = { name: 'Dot', email: 'First.Last@Gmail.com', password: 'secret123' };
    const reg = await request(app).post('/api/auth/register').send(dotted);
    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe('first.last@gmail.com');

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'FIRST.LAST@gmail.com', password: dotted.password });
    expect(res.status).toBe(200);
  });

  test('/me requires a valid token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', 'Bearer nope')).status
    ).toBe(401);

    const { body } = await request(app).post('/api/auth/register').send(user);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
  });
});
