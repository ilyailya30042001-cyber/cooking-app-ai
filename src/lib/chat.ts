import { fetch as expoFetch } from 'expo/fetch';
import { useSyncExternalStore } from 'react';

import { type Activity, type ChatMessage, createProvider, describeError, runTurn } from './ai';
import { settingsStore } from './kitchen';
import { PROVIDERS } from './providers/catalog';
import { loadApiKey } from './secret';
import { storage } from './storage';
import { createStore, newId } from './store';
import { kitchenState } from './tools';

/** Обычный fetch в React Native не умеет потоковые ответы, expo/fetch умеет. */
export const streamingFetch = expoFetch as unknown as typeof fetch;

export const STATE_TAG = '<kitchen_state>';
const IMAGE_REF = 'ref:';

export const messagesStore = createStore<ChatMessage[]>('chat', []);

type Live = { busy: boolean; text: string; activity: Activity; error: string | null };
const IDLE: Live = { busy: false, text: '', activity: 'thinking', error: null };
let live = IDLE;
let controller: AbortController | null = null;
const listeners = new Set<() => void>();

function setLive(change: Partial<Live>) {
  live = { ...live, ...change };
  listeners.forEach((listener) => listener());
}

const getLive = () => live;
export const useLive = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getLive,
    getLive,
  );

// Фото хранятся отдельно, чтобы не переписывать мегабайты при каждом сообщении.
const images = new Map<string, string>();
export function imageData(ref: string): string {
  if (!ref.startsWith(IMAGE_REF)) return ref;
  const cached = images.get(ref);
  if (cached !== undefined) return cached;
  const data = storage.get(ref) ?? '';
  images.set(ref, data);
  return data;
}

function withImages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) =>
    message.role !== 'user' || typeof message.content === 'string'
      ? message
      : {
          ...message,
          content: message.content.map((block) =>
            block.type === 'image' && block.source.type === 'base64'
              ? { ...block, source: { ...block.source, data: imageData(block.source.data) } }
              : block,
          ),
        },
  );
}

const stateBlock = () => ({ type: 'text' as const, text: `${STATE_TAG}${kitchenState()}</kitchen_state>` });

/**
 * Перед повтором обновляет снимок в сообщении без ответа: после неудачной отправки
 * человек мог, например, вписать аллергии. Сообщения, на которые ответ уже был, не меняются.
 */
function refreshUnansweredState() {
  const last = messagesStore.get().at(-1);
  if (last?.role !== 'user' || typeof last.content === 'string') return;
  const [first, ...rest] = last.content;
  if (first?.type !== 'text' || !first.text.startsWith(STATE_TAG)) return;
  messagesStore.set((list) => [...list.slice(0, -1), { ...last, content: [stateBlock(), ...rest] }]);
}

/** Возвращает false, если сообщение не отправлено. */
export function sendMessage(text: string, photos: string[]): boolean {
  if (live.busy || (!text.trim() && photos.length === 0)) return false;
  const refs = photos.map((data) => {
    const ref = IMAGE_REF + newId();
    images.set(ref, data);
    storage.set(ref, data);
    return ref;
  });
  const message: ChatMessage = {
    role: 'user',
    content: [
      stateBlock(),
      ...refs.map((data) => ({
        type: 'image' as const,
        source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data },
      })),
      { type: 'text', text: text.trim() || 'Посмотри на фото и скажи, что думаешь.' },
    ],
  };
  messagesStore.set((list) => [...list, message]);
  void requestReply();
  return true;
}

export async function requestReply(): Promise<void> {
  if (live.busy) return;
  const current = new AbortController();
  controller = current;
  setLive({ ...IDLE, busy: true });
  // После «Стоп» или «Новый чат» запоздавшие события этого хода не должны менять экран.
  const active = () => controller === current;
  try {
    const { provider, models } = settingsStore.get();
    const key = await loadApiKey(provider);
    if (!active()) return;
    if (!key) {
      setLive({ ...IDLE, error: `Добавьте ключ ${PROVIDERS[provider].name} в разделе «Профиль», чтобы помощник мог отвечать.` });
      return;
    }
    refreshUnansweredState();
    await runTurn({
      provider: createProvider(provider, key, streamingFetch),
      model: models[provider],
      history: withImages(messagesStore.get()),
      signal: current.signal,
      onText: (text) => active() && setLive({ text }),
      onActivity: (activity) => active() && setLive({ activity }),
      onAppend: (added) => {
        if (!active()) return;
        messagesStore.set((list) => [...list, ...added]);
        setLive({ text: '' });
      },
    });
    if (active()) setLive(IDLE);
  } catch (error) {
    if (active()) setLive({ ...IDLE, error: describeError(error) });
  }
}

export function stopReply() {
  controller?.abort();
  controller = null;
  setLive(IDLE);
}

/** Есть ли ответы, привязанные к выбранной модели: их подписи другая модель не примет. */
export const hasReplies = () => messagesStore.get().some((m) => m.role === 'assistant');

export function newChat() {
  stopReply();
  for (const message of messagesStore.get()) {
    if (message.role !== 'user' || typeof message.content === 'string') continue;
    for (const block of message.content) {
      if (block.type === 'image' && block.source.type === 'base64') storage.remove(block.source.data);
    }
  }
  images.clear();
  messagesStore.set([]);
}
