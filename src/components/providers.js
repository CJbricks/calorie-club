/**
 * providers.js
 * Wraps the app in Chakra + the Calorie Club data store. Client-only
 * because both providers use React context.
 */

"use client";

import { ChakraProvider } from "@chakra-ui/react";
import { system } from "@/lib/theme";
import { DataProvider } from "@/components/DataProvider";

export function Providers({ children }) {
  return (
    <ChakraProvider value={system}>
      <DataProvider>{children}</DataProvider>
    </ChakraProvider>
  );
}
