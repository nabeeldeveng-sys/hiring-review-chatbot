"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { request } from "@/components/api";
import { Logo } from "@/components/icon";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    try {
      await request("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in");
    }
  }
  return (
    <main className="grid flex-1 place-items-center p-5">
      <form onSubmit={submit} className="card w-full max-w-sm p-7 sm:p-8">
        <Logo className="size-10" />
        <h1 className="mt-6 text-2xl font-semibold leading-tight tracking-[-0.02em]">Resume review</h1>
        <p className="mt-1.5 text-[15px] text-muted">Excel &amp; Cost Accountant</p>
        <label htmlFor="password" className="mt-7 block text-sm font-medium">Password</label>
        <input id="password" name="password" type="password" required autoFocus autoComplete="current-password" className="field mt-2" />
        {error && <p role="alert" className="mt-3 text-sm font-medium text-warn">{error}. Please try again.</p>}
        <button className="btn btn-primary mt-5 w-full">Sign in</button>
      </form>
    </main>
  );
}
