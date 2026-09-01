import { AiService } from './ai.service';
import { ChatRequestDto } from './dtos/chat-request-dto';
export declare class AiController {
    private readonly aiService;
    constructor(aiService: AiService);
    chat(dto: ChatRequestDto): Promise<{
        message: string;
    }>;
}
