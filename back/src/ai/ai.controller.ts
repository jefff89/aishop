import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';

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

  @Post('visual-search')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
      fileFilter: (_req, file, callback) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Only JPEG, PNG, and WebP images are allowed.',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  async visualSearch(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('An image file is required.');
    }

    return await this.aiService.visualSearch(file);
  }
}
