import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import type { Response } from 'express';

import { ChatRequestDto } from './dtos/chat-request-dto';

@Injectable()
export class AiService {
  private readonly aiUrl = 'http://localhost:8000';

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

      const aiResponse = await fetch(`${this.aiUrl}/chat`, {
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

      const result = await aiResponse.json();

      return response.json(result);
    } catch (error) {
      console.error('Failed to communicate with AI service:', error);

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      throw new ServiceUnavailableException('AI service is unavailable');
    }
  }
}
