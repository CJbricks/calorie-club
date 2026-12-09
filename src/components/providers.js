/**
 * providers.js
 * Wraps the app in Chakra, auth (optional Supabase), and the Calorie Club
 * data store. Client-only because these use React context.
 */

"use client";

import { ChakraProvider } from "@chakra-ui/react";
import { AuthProvider } from "@/components/AuthProvider";
import { DataProvider } from "@/components/DataProvider";
import { system } from "@/lib/theme";

export function Providers({ children }) {
  return (
    <ChakraProvider value={system}>
      <AuthProvider>
        <DataProvider>{children}</DataProvider>
      </AuthProvider>
    </ChakraProvider>
  );
}
