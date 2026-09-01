declare class ChatMessagePartDto {
    type: 'text';
    text: string;
}
export declare class ChatMessageDto {
    id: string;
    role: 'user' | 'assistant' | 'system';
    parts: ChatMessagePartDto[];
}
export declare class ChatRequestDto {
    id?: string;
    messages: ChatMessageDto[];
    trigger?: 'submit-message';
}
export {};
