import OpenAI from 'openai';

export type ChatMessage = OpenAI.Chat.ChatCompletionMessageParam;

export interface JsonChatRequest {
  model: string;
  messages: ChatMessage[];
  maxTokens: number;
}

// 返回 choices[0].message.content，可能为 null
export type JsonChat = (req: JsonChatRequest) => Promise<string | null>;

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiError';
  }
}

export function modelFor(kind: 'vision' | 'recommend'): string {
  const override = kind === 'vision' ? process.env.DEEPSEEK_MODEL : process.env.DEEPSEEK_RECOMMEND_MODEL;
  return override || 'deepseek-flash';
}

export function createDeepSeekChat(apiKey: string | undefined = process.env.DEEPSEEK_API_KEY): JsonChat {
  if (!apiKey) throw new AiError('还没配置 DeepSeek API key（.env.local 里的 DEEPSEEK_API_KEY）');
  const client = new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com' });
  return async ({ model, messages, maxTokens }) => {
    try {
      const res = await client.chat.completions.create({
        model,
        messages,
        response_format: { type: 'json_object' },
        max_tokens: maxTokens,
      });
      return res.choices[0]?.message?.content ?? null;
    } catch (e) {
      const status = (e as { status?: number } | null)?.status;
      if (status === 401 || status === 402) throw new AiError('DeepSeek API key 无效或余额不足');
      throw e;
    }
  };
}
