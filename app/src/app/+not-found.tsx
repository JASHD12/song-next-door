import { Redirect } from "expo-router";

/** An address that no page has leads to Home */
export default function NotFound() {
  return <Redirect href="/" />;
}
