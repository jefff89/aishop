import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import type { Response } from 'express';

import { ChatRequestDto } from './dtos/chat-request-dto';

@Injectable()
export class AiService {
  // Overridable so the API can reach the Python service off-localhost — in
  // Docker Compose it is reachable as http://ai:8000 (see docker-compose.yml).
  private readonly aiUrl = process.env.AI_SERVICE_URL ?? 'http://localhost:8000';

  // Upper bound on *connecting* to the AI service and getting its response
  // headers back. Without it a wedged AI service (e.g. a dev worker stuck
  // mid-reload) left /ai/chat hanging forever, so the chat widget sat on
  // "Thinking..." indefinitely. It deliberately does NOT cap how long a
  // generation may run — the timer is cleared the instant the stream opens.
  private readonly aiConnectTimeoutMs = Number(
    process.env.AI_SERVICE_TIMEOUT_MS ?? 10_000,
  );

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

      // Bounds only the connect + headers step: a hung AI service must fail
      // fast (503) instead of holding /ai/chat open forever. The timer is
      // cleared as soon as the service answers, so a long generation is never
      // truncated mid-stream.
      const controller = new AbortController();
      const connectTimer = setTimeout(
        () => controller.abort(),
        this.aiConnectTimeoutMs,
      );

      // NB: `Response` in this file is Express's (see the import above), so the
      // fetch result must NOT be annotated with it — doing so rewrites `.status`
      // into Express's status() method and drops `.ok/.text/.body/.headers`,
      // which fails the build. Derive the WHATWG Response type from fetch itself.
      let aiResponse: Awaited<ReturnType<typeof fetch>>;

      try {
        aiResponse = await fetch(`${this.aiUrl}/chat/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(connectTimer);
      }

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
