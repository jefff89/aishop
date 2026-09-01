import { DefaultChatTransport } from "ai";

export const chatTransport = new DefaultChatTransport({
  api: `${process.env.NEXT_PUBLIC_API_URL}/ai/chat`,
  credentials: "include",
});
