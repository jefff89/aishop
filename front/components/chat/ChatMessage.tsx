"use client";

import type { ChatMessageType, Product } from "@/types/chat";

import { Message, MessageContent } from "@/components/ui/message";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import AddToCartButton from "@/components/cart/AddToCartButton";

type Props = {
  message: ChatMessageType;
};

type ProductDataPart = {
  type: "data-products";
  data: Product[];
};

export function ChatMessage({ message }: Props) {
  const isUser = message.role === "user";

  return (
    <Message className={isUser ? "justify-end" : "justify-start"}>
      <MessageContent className="max-w-[80%]">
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

              if (part.type === "data-products") {
                const productPart = part as unknown as ProductDataPart;

                return (
                  <div key={index} className="mt-4 grid gap-4">
                    {productPart.data.map((product) => (
                      <div
                        key={product.id}
                        className="overflow-hidden rounded-xl border bg-background"
                      >
                        <img
                          src={product.primaryImageUrl}
                          alt={product.name}
                          className="h-48 w-full object-cover"
                        />

                        <div className="p-4">
                          <h3 className="font-semibold">{product.name}</h3>

                          <p className="mt-1 text-sm text-muted-foreground">
                            {product.description}
                          </p>

                          <div className="mt-3 flex items-center justify-between">
                            <span className="font-semibold">
                              ${Number(product.price).toFixed(2)}
                            </span>

                            <span className="text-sm">
                              ⭐ {Number(product.rating).toFixed(1)}
                            </span>
                          </div>

                          {product.attributes.weight && (
                            <div className="mt-2 text-sm text-muted-foreground">
                              Weight: {product.attributes.weight}
                            </div>
                          )}

                          {/* Same control as the catalog cards: requires a
                              session, runs addToCartItem and syncs the header
                              cart badge via the shared ['cart'] cache entry. */}
                          <div className="mt-3">
                            <AddToCartButton productId={product.id} />
                          </div>
                        </div>
                      </div>
                    ))}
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
