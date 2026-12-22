import Anthropic from '@anthropic-ai/sdk';

import { SYSTEM } from '../prompt';
import { type ToolDefinition, toolDefinitions } from '../tools';
import type { Provider } from './types';

const toTool = ({ name, description, schema }: ToolDefinition): Anthropic.Beta.BetaTool => ({
  name,
  description,
  input_schema: schema as Anthropic.Beta.BetaTool.InputSchema,
  strict: true,
  eager_input_streaming: true,
});

export function anthropicProvider(apiKey: string, fetchImpl?: typeof fetch): Provider {
  // Ключ принадлежит владельцу телефона и введён им самим, поэтому прямой вызов допустим.
  const client = new Anthropic({ apiKey, fetch: fetchImpl, dangerouslyAllowBrowser: true });
  return {
    async check() {
      await client.models.list({ limit: 1 });
    },
    async step({ model, messages, signal, system = SYSTEM, tools = toolDefinitions, onText, onActivity }) {
      let text = '';
      const stream = client.beta.messages.stream(
        {
          model,
          max_tokens: 32_000,
          system,
          tools: tools.map(toTool),
          messages,
          cache_control: { type: 'ephemeral' },
          output_config: { effort: 'medium' },
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        },
        { signal },
      );
      for await (const event of stream) {
        if (event.type === 'content_block_start') {
          if (event.content_block.type === 'tool_use') onActivity({ tool: event.content_block.name });
          else if (event.content_block.type === 'text' && text) text += '\n\n';
        } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          text += event.delta.text;
          onActivity('writing');
          onText(text);
        }
      }
      const { content, stop_reason } = await stream.finalMessage();
      const calls = content.filter((block) => block.type === 'tool_use');
      return {
        message: { role: 'assistant', content },
        calls,
        status:
          stop_reason === 'refusal'
            ? 'refused'
            : calls.length > 0 && stop_reason !== 'tool_use'
              ? 'truncated'
              : stop_reason === 'pause_turn'
                ? 'paused'
                : 'complete',
      };
    },
  };
}
