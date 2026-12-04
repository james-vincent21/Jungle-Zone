"use client"

import { SessionProvider } from "next-auth/react"
import { AuthProvider } from "./context/AuthContext";
import { RealtimeProvider } from "./context/RealtimeContext";

export default function Providers({ children }) {
    return (
        <SessionProvider>
            <AuthProvider>
                <RealtimeProvider>{children}</RealtimeProvider>
            </AuthProvider>
        </SessionProvider>
    );
}