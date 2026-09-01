import { ChatRequestDto } from './dtos/chat-request-dto';
export declare class AiService {
    chat(dto: ChatRequestDto): Promise<{
        message: string;
    }>;
}
