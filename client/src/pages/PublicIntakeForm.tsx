import { CustomerIntakeForm } from "@/components/CustomerIntakeForm";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function PublicIntakeForm() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-orange-600 flex items-center justify-center">
                <span className="text-white font-bold text-lg">PR</span>
              </div>
              <div>
                <h1 className="font-semibold text-foreground">Pepperoni Rollers</h1>
                <p className="text-xs text-muted-foreground">Fundraiser Setup Form</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CustomerIntakeForm />
      </main>

      <footer className="border-t border-border mt-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-sm text-muted-foreground">
            Pepperoni Rollers &bull; New Philadelphia, Ohio
          </p>
        </div>
      </footer>
    </div>
  );
}
