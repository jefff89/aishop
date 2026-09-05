import type { Response } from 'express';
import { ChatRequestDto } from './dtos/chat-request-dto';
export declare class AiService {
    private readonly aiUrl;
    private normalizeMessages;
    chat(request: ChatRequestDto, response: Response): Promise<Response<any, Record<string, any>>>;
}
