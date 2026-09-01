"use client";

import type { UIMessage } from "ai";

import { Message, MessageContent } from "@/components/ui/message";

import { Bubble, BubbleContent } from "@/components/ui/bubble";

type Props = {
  message: UIMessage;
};

export function ChatMessage({ message }: Props) {
  const isUser = message.role === "user";

  return (
    <Message className={isUser ? "justify-end" : "justify-start"}>
      <MessageContent className={isUser ? "max-w-[80%]" : "max-w-[80%]"}>
        <Bubble
          variant={isUser ? "default" : "outline"}
          className={isUser ? "ml-auto" : "mr-auto"}
        >
          <BubbleContent>
            {message.parts.map((part, index) => {
              if (part.type === "text") {
                return (
                  <div key={index} className="whitespace-pre-wrap">
                    {part.text}
                  </div>
                );
              }

              return null;
            })}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}
