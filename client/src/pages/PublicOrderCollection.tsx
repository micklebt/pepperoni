import { useParams, Link } from "wouter";
import { OrderCollectionForm } from "@/components/OrderCollectionForm";
import { Button } from "@/components/ui/button";
import { X, Home } from "lucide-react";

export default function PublicOrderCollection() {
  const { campaignId } = useParams<{ campaignId: string }>();
  
  const handleClose = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close();
    }
  };
  
  if (!campaignId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Invalid Link</h1>
          <p className="text-muted-foreground">
            This order collection link appears to be invalid or expired.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2" data-testid="link-return-dashboard">
              <Home className="h-4 w-4" />
              Return to Dashboard
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleClose}
            data-testid="button-close-form"
            aria-label="Close form"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <OrderCollectionForm campaignId={campaignId} />
      </div>
    </div>
  );
}
