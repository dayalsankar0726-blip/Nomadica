"use client";
import { createContext, useContext } from "react";

/** True while signed in to the local "Try the demo" mode (lib/content/demo.ts). */
export const DemoContext = createContext(false);
export const useDemo = () => useContext(DemoContext);
