"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiService = void 0;
const common_1 = require("@nestjs/common");
let AiService = class AiService {
    aiUrl = 'http://localhost:8000';
    normalizeMessages(messages) {
        return messages.map((message) => {
            const msg = message;
            let content = '';
            if (typeof msg.content === 'string') {
                content = msg.content;
            }
            else if (Array.isArray(msg.parts)) {
                content = msg.parts
                    .filter((part) => part.type === 'text')
                    .map((part) => part.text ?? '')
                    .join('');
            }
            return {
                role: msg.role,
                content,
            };
        });
    }
    async chat(request, response) {
        try {
            const messages = this.normalizeMessages(request.messages);
            const aiResponse = await fetch(`${this.aiUrl}/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    messages,
                }),
            });
            if (!aiResponse.ok) {
                const body = await aiResponse.text();
                console.error('AI service error:', aiResponse.status, body);
                throw new common_1.ServiceUnavailableException('AI service returned an error');
            }
            const result = await aiResponse.json();
            return response.json(result);
        }
        catch (error) {
            console.error('Failed to communicate with AI service:', error);
            if (error instanceof common_1.ServiceUnavailableException) {
                throw error;
            }
            throw new common_1.ServiceUnavailableException('AI service is unavailable');
        }
    }
};
exports.AiService = AiService;
exports.AiService = AiService = __decorate([
    (0, common_1.Injectable)()
], AiService);
//# sourceMappingURL=ai.service.js.map