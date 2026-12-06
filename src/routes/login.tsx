import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, ShieldCheck, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEMO_PASSWORD } from "@/lib/data/seed";
import { api } from "@/lib/data/store";
import type { Role } from "@/lib/data/types";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Masuk — UMKM Fund Trace" },
      { name: "description", content: "Masuk dengan akun demo Admin, UMKM, atau Auditor." },
      { property: "og:title", content: "Masuk — UMKM Fund Trace" },
      { property: "og:description", content: "Akun demo untuk mencoba alur pelacakan dana UMKM." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

const quick: { role: Role; email: string; label: string; icon: typeof Store }[] = [
  { role: "admin", email: "admin@demo.id", label: "Admin / Penyalur", icon: Building2 },
  { role: "umkm", email: "umkm1@demo.id", label: "UMKM (Kopi Nusantara Demo)", icon: Store },
  { role: "auditor", email: "auditor@demo.id", label: "Auditor", icon: ShieldCheck },
];

function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const go = (e: string, p: string) => {
    const r = api.login(e, p);
    if (!r.ok) {
      setErr(r.error);
      toast.error(r.error);
      return;
    }
    const role = r.id === "ACC-ADMIN" ? "admin" : r.id === "ACC-AUDIT" ? "auditor" : "umkm";
    toast.success("Berhasil masuk");
    nav({
      to: role === "admin" ? "/app/admin" : role === "auditor" ? "/app/auditor" : "/app/umkm",
    });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-4">
      <Logo />
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Masuk ke dashboard</CardTitle>
          <CardDescription>Gunakan akun demo. Tidak perlu wallet atau kripto.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              go(email, password);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@demo.id"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw">Password</Label>
              <Input
                id="pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={DEMO_PASSWORD}
              />
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <Button type="submit" className="w-full">
              Masuk
            </Button>
          </form>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Login cepat
            </p>
            {quick.map((q) => (
              <Button
                key={q.role}
                variant="outline"
                className="w-full justify-start"
                onClick={() => go(q.email, DEMO_PASSWORD)}
              >
                <q.icon className="h-4 w-4 text-success" /> {q.label}
              </Button>
            ))}
            <p className="text-xs text-muted-foreground">
              Akun UMKM lain: umkm1@demo.id s.d. umkm8@demo.id — password{" "}
              <span className="font-mono">{DEMO_PASSWORD}</span>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
