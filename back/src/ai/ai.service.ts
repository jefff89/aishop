import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import type { Response } from 'express';

import { ChatRequestDto } from './dtos/chat-request-dto';

@Injectable()
export class AiService {
  // Overridable so the API can reach the Python service off-localhost — in
  // Docker Compose it is reachable as http://ai:8000 (see docker-compose.yml).
  private readonly aiUrl = process.env.AI_SERVICE_URL ?? 'http://localhost:8000';

  private normalizeMessages(messages: unknown[]) {
    return messages.map((message) => {
      const msg = message as {
        role?: string;
        content?: string;
        parts?: Array<{
          type?: string;
          text?: string;
        }>;
      };

      let content = '';

      if (typeof msg.content === 'string') {
        content = msg.content;
      } else if (Array.isArray(msg.parts)) {
        content = msg.parts
          .filter((part) => part.type === 'text')
          .map((part) => part.text ?? '')
          .join('');
      }

      return {
        role: msg.role,
        content,
      };
    });
  }

  async chat(request: ChatRequestDto, response: Response) {
    try {
      const messages = this.normalizeMessages(request.messages);

      const aiResponse = await fetch(`${this.aiUrl}/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages,
        }),
      });

      if (!aiResponse.ok) {
        const body = await aiResponse.text();

        console.error('AI service error:', aiResponse.status, body);

        throw new ServiceUnavailableException('AI service returned an error');
      }

      if (!aiResponse.body) {
        throw new ServiceUnavailableException('AI service returned no body');
      }

      response.status(aiResponse.status);

      aiResponse.headers.forEach((value, key) => {
        response.setHeader(key, value);
      });

      const reader = aiResponse.body.getReader();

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
    } catch (error) {
      console.error('AI request failed:', error);

      if (!response.headersSent) {
        throw new ServiceUnavailableException('AI service unavailable');
      }

      response.end();
    }
  }
}
