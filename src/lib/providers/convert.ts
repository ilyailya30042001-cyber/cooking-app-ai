import type { JsonSchema } from '../tools';
import type { ChatMessage, ToolCall } from './types';

type UserPart =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string }
  | { type: 'result'; id: string; text: string };

/** Разбирает сообщение пользователя на текст, фото и результаты действий. */
export function userParts(message: ChatMessage): UserPart[] {
  if (typeof message.content === 'string') return [{ type: 'text', text: message.content }];
  return (message.content ?? []).flatMap((block): UserPart[] => {
    if (block.type === 'text') return [{ type: 'text', text: block.text }];
    if (block.type === 'image' && block.source.type === 'base64')
      return [{ type: 'image', url: `data:${block.source.media_type};base64,${block.source.data}` }];
    if (block.type === 'tool_result') {
      const text = typeof block.content === 'string' ? block.content : '';
      return [{ type: 'result', id: block.tool_use_id, text: block.is_error ? `Ошибка: ${text}` : text }];
    }
    return [];
  });
}

export function assistantMessage(text: string, calls: ToolCall[], native: unknown): ChatMessage {
  return {
    role: 'assistant',
    content: [
      ...(text.trim() ? [{ type: 'text' as const, text }] : []),
      ...calls.map((call) => ({ type: 'tool_use' as const, ...call })),
    ],
    native,
  };
}

/** Для «тип или null» возвращает схему без null, для остальных — undefined. */
function withoutNull(schema: JsonSchema): JsonSchema | undefined {
  if (Array.isArray(schema.type) && schema.type.includes('null')) {
    const types = schema.type.filter((type) => type !== 'null');
    return { ...schema, type: types.length === 1 ? types[0] : types };
  }
  if (!schema.anyOf?.some((s) => s.type === 'null')) return undefined;
  const { anyOf, ...rest } = schema;
  return { ...rest, ...anyOf.find((s) => s.type !== 'null') };
}

/** Упрощает схему до подмножества, которое понимают все: вместо null поле можно не передавать. */
export function simplifySchema(schema: JsonSchema): JsonSchema {
  const inner = withoutNull(schema);
  if (inner) return simplifySchema(inner);
  const { additionalProperties: _, anyOf, properties, required, items, ...rest } = schema;
  return {
    ...rest,
    ...(anyOf && { anyOf: anyOf.map(simplifySchema) }),
    ...(items && { items: simplifySchema(items) }),
    ...(properties && {
      properties: Object.fromEntries(Object.entries(properties).map(([k, v]) => [k, simplifySchema(v)])),
      required: (required ?? []).filter((key) => !withoutNull(properties[key])),
    }),
  };
}

/** Обратная операция: возвращает null в необязательные поля, которые модель пропустила. */
export function fillNulls(schema: JsonSchema | undefined, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => fillNulls(schema?.items, item));
  if (!schema?.properties || typeof value !== 'object' || value === null) return value;
  const result: Record<string, unknown> = { ...value };
  for (const [key, property] of Object.entries(schema.properties)) {
    if (key in result) result[key] = fillNulls(property, result[key]);
    else if (withoutNull(property)) result[key] = null;
  }
  return result;
}
