import { beforeEach, expect, test, vi } from 'vitest';

const disk = vi.hoisted(() => new Map<string, string>());
vi.mock('@/lib/storage', () => ({
  storage: {
    get: (k: string) => disk.get(k) ?? null,
    set: (k: string, v: string) => disk.set(k, v),
    remove: (k: string) => disk.delete(k),
  },
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('@/lib/notify', () => ({
  scheduleTimer: vi.fn(async () => 'n1'),
  cancelTimerNotification: vi.fn(async () => {}),
}));

import { type ChatMessage, createProvider, describeError, runTurn } from '@/lib/ai';
import { settingsStore, shoppingStore, timersStore } from '@/lib/kitchen';
import { joinKey, type ProviderId } from '@/lib/providers/catalog';
import { fillNulls, simplifySchema } from '@/lib/providers/convert';
import { kitchenState, runTool, toolDefinitions } from '@/lib/tools';

import { events, sse } from './sse';

function setup(replies: (string | Response | Error)[], id: ProviderId = 'anthropic', history?: ChatMessage[]) {
  const requests: any[] = [];
  const urls: string[] = [];
  const provider = createProvider(id, 'test-key', (async (url: string, init: RequestInit) => {
    urls.push(String(url));
    requests.push(JSON.parse(String(init.body)));
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    if (reply instanceof Response) return reply;
    return new Response(reply, { headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch);
  const appended: ChatMessage[] = [];
  const texts: string[] = [];
  const run = () =>
    runTurn({
      provider,
      model: 'test-model',
      history: history ?? [{ role: 'user', content: 'Привет' }],
      signal: new AbortController().signal,
      onText: (t) => texts.push(t),
      onActivity: () => {},
      onAppend: (m) => appended.push(...m),
    });
  return { urls, requests, appended, texts, run };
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
  const offline = await setup(Array.from({ length: 3 }, () => new TypeError('Network request failed'))).run().catch((e) => e);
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
  toolDefinitions.forEach((t) => check(structuredClone(t.schema)));
});

test('аллергии и список попадают в снимок кухни', async () => {
  settingsStore.set((s) => ({ ...s, allergies: 'арахис' }));
  await runTool('add_to_shopping_list', { items: [{ name: 'Мука', amount: 1, unit: 'кг' }] });
  const state = JSON.parse(kitchenState());
  expect(state.allergies).toBe('арахис');
  expect(state.shopping_list).toEqual([{ name: 'Мука', amount: '1 кг', bought: false }]);
});

const withPhoto: ChatMessage[] = [
  {
    role: 'user',
    content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } },
      { type: 'text', text: 'Засеки' },
    ],
  },
];
const timerArgs = JSON.stringify({ label: 'Рис', seconds: 60 });

test('ChatGPT: инструмент, фото и рассуждения через Responses API', async () => {
  const output = [
    { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'enc' },
    { type: 'function_call', id: 'fc_1', call_id: 'c1', name: 'start_timer', arguments: timerArgs, status: 'completed' },
  ];
  const s = setup(
    [
      events([
        { type: 'response.output_item.added', output_index: 1, item: { ...output[1], arguments: '' } },
        { type: 'response.completed', response: { status: 'completed', output } },
      ]),
      events([
        { type: 'response.output_text.delta', delta: 'Гото' },
        { type: 'response.output_text.delta', delta: 'во' },
        { type: 'response.completed', response: { status: 'completed', output: [] } },
      ]),
    ],
    'openai',
    withPhoto,
  );
  await s.run();
  expect(s.urls[0]).toBe('https://api.openai.com/v1/responses');
  expect(s.requests[0].store).toBe(false);
  expect(s.requests[0].input[0].content[0]).toMatchObject({ type: 'input_image', image_url: 'data:image/jpeg;base64,AAAA' });
  expect(s.requests[1].input.slice(1, 3)).toEqual(output);
  expect(s.requests[1].input[3]).toMatchObject({ type: 'function_call_output', call_id: 'c1' });
  expect(timersStore.get()).toMatchObject([{ label: 'Рис' }]);
  expect(s.texts.at(-1)).toBe('Готово');
});

test('ChatGPT: недописанный вызов не выполняется', async () => {
  const call = { type: 'function_call', call_id: 'c1', name: 'start_timer', arguments: '{"lab' };
  const s = setup([events([{ type: 'response.incomplete', response: { status: 'incomplete', output: [call] } }])], 'openai');
  await expect(s.run()).rejects.toThrow('оборвался');
  expect(timersStore.get()).toEqual([]);
});

const chunk = (delta: object, finish_reason: string | null = null) => ({ choices: [{ index: 0, delta, finish_reason }] });

test.each([
  ['gemini', 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'],
  ['deepseek', 'https://api.deepseek.com/chat/completions'],
] as const)('%s: вызов собирается из частей, подпись и рассуждения возвращаются', async (id, url) => {
  const extra_content = { google: { thought_signature: 'sig' } };
  const s = setup(
    [
      events([
        chunk({ role: 'assistant', reasoning_content: 'ду' }),
        chunk({ reasoning_content: 'маю' }),
        chunk({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'start_timer', arguments: timerArgs.slice(0, 9) }, extra_content }] }),
        chunk({ tool_calls: [{ index: 0, function: { arguments: timerArgs.slice(9) } }] }),
        // Второй вызов без index, как иногда делает Gemini.
        chunk({ tool_calls: [{ id: 'c2', type: 'function', function: { name: 'start_timer', arguments: timerArgs } }] }),
        chunk({}, 'tool_calls'),
      ]),
      events([chunk({ content: 'Готово' }), chunk({}, 'stop')]),
    ],
    id,
    withPhoto,
  );
  await s.run();
  expect(s.urls[0]).toBe(url);
  expect(s.requests[0].messages[1].content[0]).toEqual({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAAA' } });
  const [, , assistant, first, second] = s.requests[1].messages;
  expect(assistant.reasoning_content).toBe('думаю');
  expect(assistant.tool_calls).toHaveLength(2);
  expect(assistant.tool_calls[0]).toMatchObject({ id: 'c1', function: { arguments: timerArgs }, extra_content });
  expect([first.tool_call_id, second.tool_call_id]).toEqual(['c1', 'c2']);
  expect(timersStore.get()).toHaveLength(2);
});

test('тихий обрыв потока повторяется, а не считается ответом', async () => {
  const s = setup([events([chunk({ content: 'Поло' })]), events([chunk({ content: 'Целиком' }, 'stop')])], 'gemini');
  await s.run();
  expect(s.requests).toHaveLength(2);
  expect(s.appended).toHaveLength(1);
  expect(s.appended[0].content).toEqual([{ type: 'text', text: 'Целиком' }]);
});

test('упрощённая схема не содержит null, а пропуски восстанавливаются', () => {
  const { schema } = toolDefinitions.find((t) => t.name === 'add_to_shopping_list')!;
  const simple = simplifySchema(schema);
  expect(JSON.stringify(simple)).not.toMatch(/null"|anyOf|additionalProperties/);
  expect(simple.properties!.items.items).toMatchObject({ required: ['name', 'unit'], properties: { amount: { type: 'number' } } });
  expect(fillNulls(schema, { items: [{ name: 'Соль', unit: 'по вкусу' }] })).toEqual({
    items: [{ name: 'Соль', amount: null, unit: 'по вкусу' }],
  });
});

test('закончившиеся деньги отличаются от лимита запросов', async () => {
  const reply = (status: number, code: string) =>
    Array.from({ length: 3 }, () =>
      Response.json({ error: { message: 'x', code } }, { status, headers: { 'retry-after-ms': '1' } }),
    );
  const fail = (r: Response[], id: ProviderId) => setup(r, id).run().catch(describeError);
  expect(await fail(reply(429, 'insufficient_quota'), 'openai')).toContain('закончились деньги');
  expect(await fail(reply(402, ''), 'deepseek')).toContain('закончились деньги');
  expect(await fail(reply(429, 'rate_limit'), 'openai')).toContain('Слишком много');
});

test('Алиса: каталог и ключ попадают в запрос', async () => {
  const sent: { url: string; headers: Headers; body: any }[] = [];
  const replies = [
    () => new Response(events([chunk({ content: 'Привет' }, 'stop')]), { headers: { 'content-type': 'text/event-stream' } }),
    () => Response.json({ error: { message: 'folder' } }, { status: 403 }),
  ];
  const provider = createProvider('yandex', joinKey(' b1gfolder ', 'AQVNkey\n'), (async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) });
    return replies.shift()!();
  }) as typeof fetch);
  await provider.step({
    model: 'aliceai-llm-flash', messages: [{ role: 'user', content: 'Привет' }],
    signal: new AbortController().signal, onText: () => {}, onActivity: () => {},
  });
  expect(sent[0].url).toBe('https://ai.api.cloud.yandex.net/v1/chat/completions');
  expect(sent[0].headers.get('authorization')).toBe('Api-Key AQVNkey');
  expect(sent[0].headers.get('openai-project')).toBe('b1gfolder');
  expect(sent[0].body.model).toBe('gpt://b1gfolder/aliceai-llm-flash');
  expect(await provider.check().catch(describeError)).toContain('идентификатор каталога');
});

test('перегруженный Gemini заменяется другой моделью', async () => {
  const busy = () => Response.json([{ error: { message: 'high demand' } }], { status: 503 });
  const ok = () => events([chunk({ content: 'Привет' }, 'stop')]);
  const s = setup([busy(), ok(), ok()], 'gemini');
  await s.run();
  expect(s.requests.map((r) => r.model)).toEqual(['test-model', 'gemini-3.5-flash-lite']);
  expect(s.requests[0].reasoning_effort).toBe('low');
  // Перегруженную модель некоторое время не трогаем.
  await s.run();
  expect(s.requests[2].model).toBe('gemini-3.5-flash-lite');
});

test('ошибка внутри потока не выдаётся за отсутствие интернета', async () => {
  const s = setup([events([{ error: { message: 'overloaded', code: 503 } }])], 'deepseek');
  const text = await s.run().catch(describeError);
  expect(text).toContain('перегружена');
});

test('карточка рецепта завершает ответ без второго запроса', async () => {
  const recipe = {
    title: 'Омлет', description: '', servings: 1, time_minutes: 10, calories_per_serving: null,
    ingredients: [{ name: 'Яйца', amount: 2, unit: 'шт' }], steps: [{ text: 'Пожарить', timer_minutes: null }],
  };
  const s = setup([sse([{ type: 'tool_use', id: 'r1', name: 'show_recipe', input: recipe }], 'tool_use')]);
  await s.run();
  expect(s.requests).toHaveLength(1);
  expect(s.appended).toHaveLength(2);
});
