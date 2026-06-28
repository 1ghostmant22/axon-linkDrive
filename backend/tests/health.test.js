const request = require('supertest');
const app = require('../src/app');

describe('Health Check', () => {
  it('GET /health should return OK', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body.service).toContain('Axon Link Drive');
  });
});
