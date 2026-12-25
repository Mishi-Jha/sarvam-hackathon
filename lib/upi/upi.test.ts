import { describe, expect, it } from "vitest";
import { findContact, formatRupees, UPI_ID, upiLink } from "./upi";

const contact = (name: string) => ({ id: name, name, upiId: "a.b@okaxis" });
const names = (spoken: string, saved: string[]) => {
  const { found, sure } = findContact(spoken, saved.map(contact));
  return [found.map((c) => c.name), sure];
};

describe("findContact", () => {
  it.each([
    ["rahul", ["Rahul", "Rahul Sharma"], ["Rahul"], true],
    ["Rahul", ["Rahul Sharma", "Amit"], ["Rahul Sharma"], true],
    ["Rahul", ["Rahul Sharma", "Rahul Verma"], ["Rahul Sharma", "Rahul Verma"], false],
    ["Rahul Sharma", ["Rahul"], ["Rahul"], false],
    ["Ra", ["Rahul"], [], false],
    ["राहुल", ["Rahul", "Amit"], ["Rahul"], false],
    ["मम्मी", ["Mummy", "Rahul"], ["Mummy"], false],
    ["प्रिया", ["Priya", "Pooja"], ["Priya"], false],
    ["Shivam", ["शिवम शर्मा", "Amit"], ["शिवम शर्मा"], false],
    ["अमित", ["Rahul"], [], false],
  ])("%s in %j", (spoken, saved, found, sure) => expect(names(spoken, saved)).toEqual([found, sure]));
});

describe("upiLink", () => {
  const payment = { name: "Rahul Sharma", upiId: "a.b@okaxis", amountPaise: 50050, note: "tea & snacks" };
  it("writes the amount with two decimals and escapes text", () => {
    expect(upiLink(payment)).toBe("upi://pay?pa=a.b@okaxis&pn=Rahul%20Sharma&am=500.50&cu=INR&tn=tea%20%26%20snacks");
  });
  it("cannot be given a different payee through the name or the ID", () => {
    expect(upiLink({ ...payment, name: "x&pa=evil@upi" })).not.toContain("&pa=");
    expect(() => upiLink({ ...payment, upiId: "a@b&am=9" })).toThrow();
  });
});

it("accepts real UPI IDs only", () => {
  expect(["9876543210@ybl", "rahul.s-1@okhdfcbank"].every((id) => UPI_ID.test(id))).toBe(true);
  expect(["rahul", "rahul@", "a b@upi", "9876543210", "a@b?x"].some((id) => UPI_ID.test(id))).toBe(false);
});

it("formats rupees the Indian way", () => {
  expect([formatRupees(100000), formatRupees(99.5)]).toEqual(["₹1,00,000", "₹99.50"]);
});
