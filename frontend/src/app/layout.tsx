
import type { Metadata } from "next";

import "./globals.css";

import Sidebar from "@/components/Sidebar";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";

export const metadata: Metadata = {
  title: "DriveSpace Dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppRouterCacheProvider>
          <div
            style={{
              display: "flex",
            }}
          >
            <Sidebar />

            <main
              style={{
                flex: 1,
                padding: "24px",
                overflow: "auto",
                height: "100vh",
              }}
            >
              {children}
            </main>
          </div>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
