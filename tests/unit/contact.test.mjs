import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import worker from '../../workers/contact/index.mjs';

const origin = 'https://www.frc8033.com';
const schema = readFileSync(new URL('../../workers/contact/schema.sql', import.meta.url), 'utf8');
let database, env, provider, work, requests;

beforeEach(() => {
  database = new DatabaseSync(':memory:');
  database.exec(schema);
  work = [];
  requests = 0;
  env = {
    CONTACT_ORIGINS: origin,
    TURNSTILE_SECRET: 'test-secret',
    CONTACT_FROM_EMAIL: 'contact@forms.frc8033.com',
    EMAIL: { send: vi.fn(async () => ({ messageId: 'example-delivery' })) },
    CONTACT_RATE_LIMIT: { limit: vi.fn(async () => ({ success: true })) },
    AI: { run: vi.fn(async () => ({ response: 'spam' })) },
    DB: {
      prepare(sql) {
        const statement = database.prepare(sql);
        return {
          bind(...parameters) {
            return {
              run: async () => ({ meta: statement.run(...parameters) }),
              first: async () => statement.get(...parameters),
              all: async () => ({ results: statement.all(...parameters) }),
            };
          },
        };
      },
    },
  };
  provider = vi.fn(async () => Response.json({ success: true, hostname: 'www.frc8033.com', action: 'contact' }));
  vi.stubGlobal('fetch', provider);
});

afterEach(() => {
  vi.unstubAllGlobals();
  database.close();
});

async function submit(message, { headers = {}, fields = {} } = {}) {
  const body = new URLSearchParams({ name: 'Test Visitor', email: 'tester@example.org', message, token: 'test-token-' + ++requests, ...fields });
  const request = new Request('https://contact.example.org/contact', {
    method: 'POST', headers: { origin, 'cf-connecting-ip': '192.0.2.10', ...headers }, body,
  });
  return worker.fetch(request, env, { waitUntil: promise => work.push(promise) });
}

function deliveryCalls() {
  return env.EMAIL.send.mock.calls;
}

test('rejects disallowed origins, bursts and mismatched Turnstile challenges before sending', async () => {
  expect((await submit('Hello', { headers: { origin: 'https://other.example.org' } })).status).toBe(403);
  env.CONTACT_RATE_LIMIT.limit.mockResolvedValueOnce({ success: false });
  expect((await submit('Hello')).status).toBe(429);
  provider.mockResolvedValueOnce(Response.json({ success: true, hostname: 'www.frc8033.com', action: 'other' }));
  expect((await submit('Hello')).status).toBe(400);
  expect(work).toHaveLength(0);
  expect(deliveryCalls()).toHaveLength(0);
});

test('delivers ordinary inquiries once with a fixed recipient and visitor Reply-To', async () => {
  const message = 'How can I volunteer as a mentor?';
  const first = await submit(message, { fields: { to: 'other@example.org' } });
  expect(first.status).toBe(202);
  expect(first.headers.get('access-control-allow-origin')).toBe(origin);
  expect((await submit(message)).status).toBe(202);
  await Promise.all(work);

  expect(env.AI.run).not.toHaveBeenCalled();
  expect(deliveryCalls()).toHaveLength(1);
  const [delivery] = deliveryCalls()[0];
  expect(delivery).toMatchObject({
    from: { email: 'contact@forms.frc8033.com', name: 'Highlander Robotics' },
    to: 'frc8033@piedmontmakers.org',
    replyTo: 'tester@example.org',
  });
  expect(delivery.text).toContain(message);
  expect(database.prepare('SELECT status, message FROM contact_messages').get()).toMatchObject({ status: 'sent', message: '' });
});

test('emails flagged messages with legitimate or uncertain verdicts and holds other outcomes', async () => {
  env.AI.run
    .mockResolvedValueOnce({ response: 'uncertain' })
    .mockResolvedValueOnce({ response: 'legitimate' })
    .mockResolvedValueOnce({ response: 'spam' })
    .mockRejectedValueOnce(new Error('quota'))
    .mockResolvedValueOnce({ response: 'unexpected output' });

  const messages = [
    'Do you organize lead generation workshops? Test Visitor at tester@example.org.',
    'Photos of our team: https://one.example https://two.example https://three.example',
    'We sell backlinks.',
    'Here are several things: https://one.example https://two.example https://three.example',
    'Buy followers today.',
  ];
  for (const message of messages) {
    await submit(message);
    await work.at(-1);
  }

  const [, ai] = env.AI.run.mock.calls.find(([, input]) => input.messages[1].content.includes('workshops'));
  expect(ai.messages[1].content).not.toMatch(/Test Visitor|tester@example.org/);
  expect(deliveryCalls()).toHaveLength(2);
  for (const message of messages.slice(0, 2)) {
    expect(deliveryCalls()).toContainEqual([expect.objectContaining({
      to: 'frc8033@piedmontmakers.org',
      text: expect.stringContaining(message),
    })]);
  }
  expect(database.prepare('SELECT status, reason FROM contact_messages ORDER BY rowid').all()).toMatchObject([
    { status: 'sent', reason: 'spam-pattern:uncertain' },
    { status: 'sent', reason: 'multiple-links:legitimate' },
    { status: 'held', reason: 'spam-pattern:spam' },
    { status: 'held', reason: 'multiple-links:ai-unavailable' },
    { status: 'held', reason: 'spam-pattern:ai-invalid-response' },
  ]);
});

test('retries a Cloudflare rate-limit rejection on the next scheduled run', async () => {
  env.EMAIL.send.mockRejectedValueOnce(Object.assign(new Error('rate limit'), { code: 'E_RATE_LIMIT_EXCEEDED' }));
  await submit('What is the date of your next outreach event?');
  await Promise.all(work);
  database.prepare('UPDATE contact_messages SET next_attempt_at = 0').run();
  await worker.scheduled(null, env);
  const calls = deliveryCalls();
  expect(calls).toHaveLength(2);
  expect(calls[0][0]).toEqual(calls[1][0]);
  expect(database.prepare('SELECT status FROM contact_messages').get().status).toBe('sent');
});

test.each([
  ['E_RECIPIENT_PLAN_RESTRICTED', 'delivery-rejected'],
  ['E_INTERNAL_SERVER_ERROR', 'delivery-unconfirmed'],
])('holds %s without automatically resending', async (code, reason) => {
  env.EMAIL.send.mockRejectedValueOnce(Object.assign(new Error('delivery failed'), { code }));
  const message = 'What is the date of your next outreach event?';
  await submit(message);
  await Promise.all(work);

  database.prepare('UPDATE contact_messages SET next_attempt_at = 0').run();
  await worker.scheduled(null, env);
  expect(deliveryCalls()).toHaveLength(1);
  expect(database.prepare('SELECT status, reason, message FROM contact_messages').get())
    .toMatchObject({ status: 'held', reason, message });
});

test('holds an interrupted attempt already recorded in the database', async () => {
  const message = 'How can I join the team?';
  await submit(message);
  await Promise.all(work);

  database.prepare("UPDATE contact_messages SET status = 'pending', message = ?, next_attempt_at = 0").run(message);
  await worker.scheduled(null, env);
  expect(deliveryCalls()).toHaveLength(1);
  expect(database.prepare('SELECT status, reason, message FROM contact_messages').get())
    .toMatchObject({ status: 'held', reason: 'delivery-unconfirmed', message });
});
