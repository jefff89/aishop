"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractMessageText = extractMessageText;
function extractMessageText(message) {
    return message.parts
        .filter((part) => part.type === 'text')
        .map((part) => part.text + ', ')
        .join('');
}
//# sourceMappingURL=extract-message-text.js.map