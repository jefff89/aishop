import {
  BadRequestException,
  Controller,
  Post,
  Body,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';

import { AiService } from './ai.service';
import { ChatRequestDto } from './dtos/chat-request-dto';
import { ProductsService } from 'src/products/products.service';

@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly productsService: ProductsService,
  ) {}

  @Post('chat')
  async chat(@Body() request: ChatRequestDto, @Res() response: Response) {
    return this.aiService.chat(request, response);
  }

  @Post('visual-search')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, callback) => {
        const allowedTypes = [
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/webp',
          'application/octet-stream',
        ];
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
  async visualSearch(
    @UploadedFile()
    file: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
      size: number;
    },
  ) {
    if (!file) {
      throw new BadRequestException('An image file is required.');
    }

    const result = await this.aiService.visualSearch(file);

    const rankedProductIds = result.matches.map((match) => match.product_id);

    const products =
      await this.productsService.findVisualSearchProducts(rankedProductIds);

    return {
      count: products.length,
      matches: products,
    };
  }
}
