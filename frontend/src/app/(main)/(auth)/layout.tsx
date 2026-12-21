import AuthShell from "@/components/layout/main/authShell/AuthShell";
import { storeContent } from "@/constants/storeContent";

export default function AuthLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <main className="flex min-h-[calc(100svh-76px)] flex-col">
            <AuthShell pageData={storeContent.auth.signIn}>{children}</AuthShell>
        </main>
    );
}
