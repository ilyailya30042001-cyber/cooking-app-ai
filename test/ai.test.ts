import { beforeEach, expect, test, vi } from 'vitest';

const disk = vi.hoisted(() => new Map<string, string>());
vi.mock('@/lib/storage', () => ({
  storage: {
    get: (k: string) => disk.get(k) ?? null,
    set: (k: string, v: string) => disk.set(k, v),
    remove: (k: string) => disk.delete(k),
  },
}));
vi.mock('@/lib/notify', () => ({
  scheduleTimer: vi.fn(async () => 'n1'),
  cancelTimerNotification: vi.fn(async () => {}),
}));

import { type ChatMessage, createClient, describeError, runTurn } from '@/lib/ai';
import { settingsStore, shoppingStore, timersStore } from '@/lib/kitchen';
import { kitchenState, runTool, toolDefinitions } from '@/lib/tools';

import { sse } from './sse';

function setup(replies: (string | Response | Error)[]) {
  const requests: any[] = [];
  const client = createClient('test-key', (async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    if (reply instanceof Response) return reply;
    return new Response(reply, { headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch);
  client.maxRetries = 0;
  const appended: ChatMessage[] = [];
  const texts: string[] = [];
  const run = () =>
    runTurn({
      client,
      model: 'claude-opus-5-6',
      history: [{ role: 'user', content: 'Привет' }],
      signal: new AbortController().signal,
      onText: (t) => texts.push(t),
      onActivity: () => {},
      onAppend: (m) => appended.push(...m),
    });
  return { requests, appended, texts, run };
}

beforeEach(() => {
  shoppingStore.set([]);
  timersStore.set([]);
});

test('инструмент выполняется, результат уходит модели, thinking возвращается без изменений', async () => {
  const thinking = { type: 'thinking', thinking: '', signature: 'sig' };
  const s = setup([
    sse([thinking, { type: 'tool_use', id: 't1', name: 'start_timer', input: { label: 'Паста', seconds: 600 } }], 'tool_use'),
    sse([{ type: 'text', text: 'Таймер на 10 минут запущен.' }], 'end_turn'),
  ]);
  await s.run();
  expect(timersStore.get()).toMatchObject([{ label: 'Паста', notificationId: 'n1' }]);
  expect(s.requests).toHaveLength(2);
  const [user, assistant, results] = s.requests[1].messages;
  expect(user).toEqual(s.requests[0].messages[0]);
  expect(assistant.content[0]).toEqual(thinking);
  expect(results.content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1', is_error: false });
  expect(s.appended.map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
  expect(s.texts.at(-1)).toBe('Таймер на 10 минут запущен.');
});

test('оборванный вызов инструмента не выполняется', async () => {
  const s = setup([sse([{ type: 'tool_use', id: 't1', name: 'start_timer', input: { label: 'x', seconds: 5 } }], 'max_tokens')]);
  await expect(s.run()).rejects.toThrow('оборвался');
  expect(timersStore.get()).toEqual([]);
  expect(s.appended).toEqual([]);
});

test('отказ модели и неверный ключ объясняются по-русски', async () => {
  await expect(setup([sse([], 'refusal')]).run()).rejects.toThrow('не может ответить');
  const unauthorized = new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'x' } }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  });
  const error = await setup([unauthorized]).run().catch((e) => e);
  expect(describeError(error)).toContain('Ключ не принят');
  const offline = await setup([new TypeError('Network request failed')]).run().catch((e) => e);
  expect(describeError(offline)).toContain('Нет связи');
});

test('неверные параметры не доходят до устройства', async () => {
  expect(await runTool('start_timer', { label: 'x', seconds: 'пять' })).toMatchObject({ isError: true });
  expect(await runTool('start_timer', { label: 'x', seconds: -5 })).toMatchObject({ isError: true });
  expect(await runTool('toString', {})).toMatchObject({ isError: true });
  expect(timersStore.get()).toEqual([]);
});

test('схемы подходят для strict-режима', () => {
  const check = (schema: any) => {
    if (schema.type === 'object') {
      expect(schema.additionalProperties).toBe(false);
      expect(schema.required.sort()).toEqual(Object.keys(schema.properties).sort());
      Object.values(schema.properties).forEach(check);
    }
    if (schema.items) check(schema.items);
    for (const key of ['minimum', 'maximum', 'minItems', 'nullable']) expect(schema).not.toHaveProperty(key);
  };
  toolDefinitions.forEach((t) => check(t.input_schema));
});

test('аллергии и список попадают в снимок кухни', async () => {
  settingsStore.set((s) => ({ ...s, allergies: 'арахис' }));
  await runTool('add_to_shopping_list', { items: [{ name: 'Мука', amount: 1, unit: 'кг' }] });
  const state = JSON.parse(kitchenState());
  expect(state.allergies).toBe('арахис');
  expect(state.shopping_list).toEqual([{ name: 'Мука', amount: '1 кг', bought: false }]);
});
