import { LoginForm } from "./login-form";
import { APP_NAME } from "@/lib/constants";
import { ClipboardList } from "lucide-react";
import { Suspense } from "react";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{APP_NAME}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Gestión de conduces y raciones escolares
            </p>
          </div>
        </div>
        <Suspense fallback={<div className="h-[252px] rounded-xl border bg-card" aria-hidden="true" />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
