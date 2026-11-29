import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ConversationNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="font-heading text-2xl font-bold">Conversation not found</h1>
      <p className="text-muted-foreground">
        It doesn&apos;t exist, or it&apos;s between other people.
      </p>
      <Button asChild>
        <Link href="/inbox">Back to your inbox</Link>
      </Button>
    </div>
  );
}
