const request = require('supertest');
const app = require('../src/app');

describe('Chatbot API', () => {
  let token;

  beforeAll(async () => {
    const otp = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790003001' });
    const ver = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790003001', code: otp.body.devCode });
    token = ver.body.token;
  });

  it('should reject empty message', async () => {
    const res = await request(app)
      .post('/api/v1/chatbot/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('should respond to greeting', async () => {
    const res = await request(app)
      .post('/api/v1/chatbot/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'bonjour' });
    expect(res.status).toBe(200);
    expect(res.body.data.answer).toContain('Bonjour');
    expect(res.body.data.suggestions.length).toBeGreaterThan(0);
  });

  it('should respond to pricing question', async () => {
    const res = await request(app)
      .post('/api/v1/chatbot/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'comment fonctionnent les prix ?' });
    expect(res.status).toBe(200);
    expect(res.body.data.answer).toContain('négoci');
  });

  it('should return fallback for unknown input', async () => {
    const res = await request(app)
      .post('/api/v1/chatbot/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'xyzzzz123' });
    expect(res.status).toBe(200);
    expect(res.body.data.suggestions.length).toBeGreaterThan(0);
  });

  it('should handle XSS in message', async () => {
    const res = await request(app)
      .post('/api/v1/chatbot/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: '<script>alert("xss")</script>bonjour' });
    expect(res.status).toBe(200);
    expect(res.body.data.answer).not.toContain('<script>');
  });
});
