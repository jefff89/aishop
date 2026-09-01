import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { convertToModelMessages, streamText, type UIMessage } from 'ai';

import { ollama } from 'ollama-ai-provider-v2';

import { ChatRequestDto } from './dtos/chat-request-dto';

@Injectable()
export class AiService {
  async chat(request: ChatRequestDto, response: Response) {
    const messages = await convertToModelMessages(
      request.messages as UIMessage[],
    );

    const result = streamText({
      model: ollama('qwen3.5:latest'),

      system: `
        You are a helpful AI shopping assistant.

        You are currently helping users with an online shop.

        Be concise and helpful.
      `,

      messages,
    });

    const streamResponse = result.toUIMessageStreamResponse();

    response.status(streamResponse.status ?? 200);

    streamResponse.headers.forEach((value, key) => {
      response.setHeader(key, value);
    });

    if (!streamResponse.body) {
      response.end();
      return;
    }

    const reader = streamResponse.body.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        response.write(value);
      }
    } finally {
      reader.releaseLock();
      response.end();
    }
  }
}
