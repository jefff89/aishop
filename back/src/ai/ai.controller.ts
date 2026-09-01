import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';

import { AiService } from './ai.service';
import { ChatRequestDto } from './dtos/chat-request-dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  async chat(@Body() request: ChatRequestDto, @Res() response: Response) {
    return this.aiService.chat(request, response);
  }
}
