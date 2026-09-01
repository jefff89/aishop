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
const ai_1 = require("ai");
const ollama_ai_provider_v2_1 = require("ollama-ai-provider-v2");
let AiService = class AiService {
    async chat(request, response) {
        const messages = await (0, ai_1.convertToModelMessages)(request.messages);
        const result = (0, ai_1.streamText)({
            model: (0, ollama_ai_provider_v2_1.ollama)('qwen3.5:latest'),
            system: `
        You are a helpful AI shopping assistant.

        You are currently helping users with an online shop.

        Be concise and helpful.
      `,
            messages,
        });
        const streamResponse = result.toUIMessageStreamResponse();
        response.status(streamResponse.status ?? 200);
        streamResponse.headers.forEach((value, key) => {
            response.setHeader(key, value);
        });
        if (!streamResponse.body) {
            response.end();
            return;
        }
        const reader = streamResponse.body.getReader();
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    break;
                }
                response.write(value);
            }
        }
        finally {
            reader.releaseLock();
            response.end();
        }
    }
};
exports.AiService = AiService;
exports.AiService = AiService = __decorate([
    (0, common_1.Injectable)()
], AiService);
//# sourceMappingURL=ai.service.js.map