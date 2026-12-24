// A listener's first evening with the app, and the next one.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { Phone } from "./phone.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

it("starts", async () => {
  await phone.start();
  await phone.pass(500);
  process.stdout.write(JSON.stringify({ page: phone.page(), screen: phone.screen(), names: phone.names(), complaints: phone.complaints }, null, 1) + "\n");
  expect(phone.page()).toBe("/");
});
