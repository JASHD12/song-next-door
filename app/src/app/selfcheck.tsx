import { Redirect } from "expo-router";
import type { ComponentType } from "react";

// Spelled out here, not taken from settings.ts: only so does a normal build leave the page and its examples out.
const Page = process.env.EXPO_PUBLIC_TEST === "1" ? (require("../selfcheck/page.tsx") as { default: ComponentType }).default : null;

export default function SelfCheckPage() {
  return Page ? <Page /> : <Redirect href="/" />;
}
