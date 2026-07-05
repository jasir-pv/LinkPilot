import { BottomNav, Sidebar } from "@/components/NavBar";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg">
      <Sidebar />
      <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 md:pl-64 md:pr-8 md:pb-10">
        <div className="md:pl-4">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
