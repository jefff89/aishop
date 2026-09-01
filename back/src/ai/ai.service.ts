import { Injectable } from '@nestjs/common';
import { ChatRequestDto } from './dtos/chat-request-dto';
import { extractMessageText } from './utils/extract-message-text';

@Injectable()
export class AiService {
  async chat(dto: ChatRequestDto) {
    const messagesText = dto.messages.map(extractMessageText).join('');
    // const lastMessage = dto.messages.at(-1);

    // const textPart = lastMessage?.parts.find((part) => part.type === 'text');

    // const userMessage = textPart?.text ?? '';

    console.log('User message:', messagesText);

    return {
      message: 'Hello from the NestJS AI backend!',
    };
  }
}
