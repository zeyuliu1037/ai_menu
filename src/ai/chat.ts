import OpenAI, { APIConnectionError, APIConnectionTimeoutError } from 'openai';

export type ChatMessage = OpenAI.Chat.ChatCompletionMessageParam;

export interface JsonChatRequest {
  model: string;
  messages: ChatMessage[];
  // deepseek-flash 是推理模型：max_tokens 包含思考 token，给足余量，否则 JSON 会被截断（按实际用量计费，上限不额外花钱）
  maxTokens: number;
  timeoutMs?: number;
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

// 把 SDK 的网络/状态错误翻成中文 AiError；不认识的错误原样返回
export function mapSdkError(e: unknown): unknown {
  if (e instanceof APIConnectionTimeoutError) return new AiError('DeepSeek 响应太慢，请稍后再试');
  if (e instanceof APIConnectionError) return new AiError('连不上 DeepSeek，请检查网络后再试');
  const status = (e as { status?: number } | null)?.status;
  if (status === 401 || status === 402) return new AiError('DeepSeek API key 无效或余额不足');
  if (status === 429 || (typeof status === 'number' && status >= 500)) return new AiError('DeepSeek 暂时繁忙，请稍后再试');
  return e;
}

export function createDeepSeekChat(apiKey: string | undefined = process.env.DEEPSEEK_API_KEY): JsonChat {
  if (!apiKey) throw new AiError('还没配置 DeepSeek API key（.env.local 里的 DEEPSEEK_API_KEY）');
  const client = new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com', timeout: 60_000, maxRetries: 0 });
  return async ({ model, messages, maxTokens, timeoutMs }) => {
    try {
      const res = await client.chat.completions.create({
        model,
        messages,
        response_format: { type: 'json_object' },
        max_tokens: maxTokens,
      }, timeoutMs ? { timeout: timeoutMs } : undefined);
      return res.choices[0]?.message?.content ?? null;
    } catch (e) {
      throw mapSdkError(e);
    }
  };
}
