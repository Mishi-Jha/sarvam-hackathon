import { expect, it } from "vitest";
import { isPushEndpoint } from "./send";

it.each([
  ["https://fcm.googleapis.com/fcm/send/abc", true],
  ["https://web.push.apple.com/abc", true],
  ["https://updates.push.services.mozilla.com/wpush/v2/abc", true],
  ["https://wns2-pn1p.notify.windows.com/w/?token=abc", true],
  ["http://fcm.googleapis.com/fcm/send/abc", false],
  ["https://fcm.googleapis.com:8443/x", false],
  ["https://fcm.googleapis.com.evil.example/x", false],
  ["https://evilpush.apple.com/x", false],
  ["https://169.254.169.254/latest", false],
  ["not a url", false],
])("%s is %s", (url, ok) => expect(isPushEndpoint(url)).toBe(ok));
