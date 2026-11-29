import Link from "next/link";
import { LogIn } from "lucide-react";
import { MessageSellerPanel } from "@/components/message-seller-panel";
import { Button } from "@/components/ui/button";
import type { MessageAction } from "@/lib/listings/detail";
import { cn } from "@/lib/utils";

export interface MessageSellerButtonProps {
  action: MessageAction;
  listingId: string;
  listingTitle: string;
  /** The viewer's existing conversation about this listing, if any. */
  conversationId?: string | null;
  className?: string;
}

export function MessageSellerButton({
  action,
  listingId,
  listingTitle,
  conversationId = null,
  className,
}: MessageSellerButtonProps) {
  const classes = cn("w-full", className);

  switch (action.kind) {
    case "own_listing":
      return (
        <div className="space-y-2">
          <Button variant="outline" size="lg" className={classes} disabled>
            This is your listing
          </Button>
          <Button asChild variant="link" size="sm" className="w-full">
            <Link href="/dashboard">Manage it in your garage</Link>
          </Button>
        </div>
      );
    case "sold":
      return (
        <Button variant="outline" size="lg" className={classes} disabled>
          This part has sold
        </Button>
      );
    case "sign_in":
      return (
        <Button asChild size="lg" className={classes}>
          <Link href={action.href}>
            <LogIn aria-hidden="true" />
            Sign in to message the seller
          </Link>
        </Button>
      );
    case "message":
      return (
        <MessageSellerPanel
          listingId={listingId}
          listingTitle={listingTitle}
          conversationId={conversationId}
        />
      );
  }
}
