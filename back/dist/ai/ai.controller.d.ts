import type { Response } from 'express';
import { AiService } from './ai.service';
import { ChatRequestDto } from './dtos/chat-request-dto';
export declare class AiController {
    private readonly aiService;
    constructor(aiService: AiService);
    chat(request: ChatRequestDto, response: Response): Promise<Response<any, Record<string, any>>>;
}
