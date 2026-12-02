import { describe, expect, it } from 'vitest';
import { APIConnectionError, APIConnectionTimeoutError, APIError } from 'openai';
import { AiError, mapSdkError } from '@/ai/chat';

const apiErr = (status: number) => APIError.generate(status, { message: 'x' }, 'x', new Headers());

describe('mapSdkError', () => {
  it('timeout', () => {
    const e = mapSdkError(new APIConnectionTimeoutError());
    expect(e).toBeInstanceOf(AiError);
    expect((e as AiError).message).toBe('DeepSeek 响应太慢，请稍后再试');
  });
  it('connection', () => {
    expect((mapSdkError(new APIConnectionError({ message: 'x' })) as AiError).message).toBe('连不上 DeepSeek，请检查网络后再试');
  });
  it('429 and 5xx', () => {
    expect((mapSdkError(apiErr(429)) as AiError).message).toBe('DeepSeek 暂时繁忙，请稍后再试');
    expect((mapSdkError(apiErr(500)) as AiError).message).toBe('DeepSeek 暂时繁忙，请稍后再试');
    expect((mapSdkError(apiErr(503)) as AiError).message).toBe('DeepSeek 暂时繁忙，请稍后再试');
  });
  it('401/402', () => {
    expect((mapSdkError(apiErr(401)) as AiError).message).toBe('DeepSeek API key 无效或余额不足');
    expect((mapSdkError(apiErr(402)) as AiError).message).toBe('DeepSeek API key 无效或余额不足');
  });
  it('unknown passes through unchanged', () => {
    const e = new Error('boom');
    expect(mapSdkError(e)).toBe(e);
    const e400 = apiErr(400);
    expect(mapSdkError(e400)).toBe(e400);
  });
});
