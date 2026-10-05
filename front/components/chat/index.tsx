"use client";

import { useChat } from "@ai-sdk/react";
import {
  ArrowUpIcon,
  GlobeIcon,
  ImageIcon,
  MessageCircleDashedIcon,
  PaperclipIcon,
  PlusIcon,
  RotateCwIcon,
  TelescopeIcon,
} from "lucide-react";

import { chatTransport } from "@/lib/ai/chat-transport";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";

import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { ChatMessage } from "./ChatMessage";
import { ChatStatus } from "./ChatStatus";
import { useState } from "react";

import type { ChatMessageType } from "@/types/chat";

export function Chat() {
  const [input, setInput] = useState("");

  const { messages, sendMessage, status, setMessages, error } =
    useChat<ChatMessageType>({
      transport: chatTransport,
    });
  // console.log("input", input);
  // console.log("messages", messages);
  // console.log("sendMessage", sendMessage);
  // console.log("status", status);
  // console.log("setMessages", setMessages);

  const isBusy = status === "submitted" || status === "streaming";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!input.trim() || isBusy) {
      return;
    }

    const text = input.trim();

    setInput("");

    await sendMessage({
      text,
    });
  }

  function resetChat() {
    setMessages([]);
    setInput("");
  }

  return (
    <MessageScrollerProvider>
      <Card className="mx-auto flex h-170 w-full max-w-3xl flex-col gap-0 mt-4">
        <CardHeader className="border-b">
          <CardTitle>AI Shopping Assistant</CardTitle>

          <CardDescription>
            Ask me about products, recommendations, orders, or anything about
            our store.
          </CardDescription>

          <CardAction>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Reset conversation"
                    onClick={resetChat}
                    disabled={isBusy}
                  >
                    <RotateCwIcon />
                  </Button>
                }
              />

              <TooltipContent>Reset conversation</TooltipContent>
            </Tooltip>
          </CardAction>
        </CardHeader>

        <CardContent className="min-h-0 flex-1 overflow-hidden p-0">
          {messages.length === 0 ? (
            <Empty className="h-full">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageCircleDashedIcon />
                </EmptyMedia>

                <EmptyTitle>How can I help you?</EmptyTitle>

                <EmptyDescription>
                  Ask me to find products, compare products, recommend
                  something, or answer questions about our store.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent
                  aria-busy={isBusy}
                  className="space-y-4 p-6"
                >
                  {messages.map((message) => (
                    <ChatMessage key={message.id} message={message} />
                  ))}

                  {isBusy && <ChatStatus status={status} />}

                  {error && (
                    <p
                      role="alert"
                      className="text-sm font-medium text-destructive"
                    >
                      The assistant is unavailable right now. Please try again.
                    </p>
                  )}
                </MessageScrollerContent>
              </MessageScrollerViewport>

              <MessageScrollerButton />
            </MessageScroller>
          )}
        </CardContent>

        <CardFooter className="border-t p-4">
          <form onSubmit={handleSubmit} className="w-full">
            <InputGroup>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about products..."
                disabled={isBusy}
                className="min-h-14 w-full resize-none border-0 bg-transparent px-3 py-3 outline-none"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();

                    event.currentTarget.form?.requestSubmit();
                  }
                }}
              />

              <InputGroupAddon align="block-end" className="pt-1">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <InputGroupButton
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        aria-label="Add files"
                      >
                        <PlusIcon />
                      </InputGroupButton>
                    }
                  />

                  <DropdownMenuContent
                    align="start"
                    side="top"
                    className="w-48"
                  >
                    <DropdownMenuItem>
                      <PaperclipIcon />
                      Add files
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem>
                      <ImageIcon />
                      Create image
                    </DropdownMenuItem>

                    <DropdownMenuItem>
                      <TelescopeIcon />
                      Deep research
                    </DropdownMenuItem>

                    <DropdownMenuItem>
                      <GlobeIcon />
                      Web search
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <InputGroupButton
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  disabled={!input.trim() || isBusy}
                  className="ml-auto"
                >
                  <ArrowUpIcon />

                  <span className="sr-only">Send</span>
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        </CardFooter>
      </Card>
    </MessageScrollerProvider>
  );
}
