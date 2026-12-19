import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('TaskFlow API source defines the expected health and authentication routes', () => {
  const routes = read('server/routes.ts');
  assert.match(routes, /\.get\(\s*['"]\/health['"]/);
  assert.match(routes, /\/auth\/register/);
  assert.match(routes, /\/auth\/login/);
  assert.match(routes, /\/tasks/);
});

test('TaskFlow server exposes the API router and listens on the configured port', () => {
  const server = read('server.ts');
  assert.match(server, /app\.use\(['"]\/api['"], apiRouter\)/);
  assert.match(server, /app\.listen\(PORT/);
});

test('Docker Compose defines the application and monitoring services', () => {
  const compose = read('docker-compose.yml');
  for (const service of ['mongodb:', 'backend:', 'frontend:', 'uptime-kuma:']) {
    assert.ok(compose.includes(service), `Missing Compose service: ${service}`);
  }
});

test('Dockerfiles and Nginx configuration required by the pipeline exist', () => {
  for (const file of [
    'devops/Dockerfile.backend',
    'devops/Dockerfile.frontend',
    'devops/nginx.conf',
  ]) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing ${file}`);
  }
});

test('Environment template documents required deployment settings', () => {
  const env = read('.env.example');
  for (const key of ['MONGODB_URI=', 'MONGO_ROOT_USERNAME=', 'MONGO_ROOT_PASSWORD=', 'JWT_SECRET=', 'DOCKER_HUB_NAMESPACE=']) {
    assert.ok(env.includes(key), `Missing environment setting ${key}`);
  }
});
