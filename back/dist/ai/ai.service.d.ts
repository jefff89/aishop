import type { Response } from 'express';
import { ChatRequestDto } from './dtos/chat-request-dto';
export declare class AiService {
    chat(request: ChatRequestDto, response: Response): Promise<void>;
}
