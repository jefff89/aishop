import type { ChatStatus as AIChatStatus } from "ai";

type Props = {
  status: AIChatStatus;
};

export function ChatStatus({ status }: Props) {
  if (status === "submitted") {
    return <p className="shimmer text-sm text-muted-foreground">Thinking...</p>;
  }

  if (status === "streaming") {
    return (
      <p className="shimmer text-sm text-muted-foreground">
        Generating response...
      </p>
    );
  }

  return null;
}
