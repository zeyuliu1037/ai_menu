import { AiError, type JsonChat, type JsonChatRequest } from './chat';

const MAX_ATTEMPTS = 2;

// 空白内容、JSON 解析失败、校验失败、普通错误都重试；AiError 直接抛出
export async function callJson<T>(chat: JsonChat, req: JsonChatRequest, parse: (raw: unknown) => T): Promise<T> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const content = await chat(req);
      if (content === null || content.trim() === '') continue;
      return parse(JSON.parse(content));
    } catch (e) {
      if (e instanceof AiError) throw e;
    }
  }
  throw new AiError('AI 返回的内容无法识别，请再试一次');
}
