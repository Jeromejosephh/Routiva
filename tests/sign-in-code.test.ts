import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = {
  email: string;
  codeHash: string;
  expires: Date;
  triesLeft: number;
  dayTries: number;
  dayStart: Date;
};
const db = vi.hoisted(() => ({ rows: new Map<string, unknown>(), tokens: [] as unknown[] }));
const rows = db.rows as Map<string, Row>;

vi.mock("@/lib/db", () => {
  type Where = {
    email?: string;
    codeHash?: string;
    expires?: { gt: Date };
    triesLeft?: { gt: number };
    dayTries?: { lt: number };
    dayStart?: { lt: Date };
  };
  const matches = (where: Where) =>
    ([...db.rows.values()] as Row[]).filter(
      (r) =>
        (!where.email || r.email === where.email) &&
        (!where.codeHash || r.codeHash === where.codeHash) &&
        (!where.expires || r.expires > where.expires.gt) &&
        (!where.triesLeft || r.triesLeft > where.triesLeft.gt) &&
        (!where.dayTries || r.dayTries < where.dayTries.lt) &&
        (!where.dayStart || r.dayStart < where.dayStart.lt)
    );
  return {
    prisma: {
      signInCode: {
        deleteMany: async ({ where }: { where: Where }) => {
          const found = matches(where);
          found.forEach((r) => db.rows.delete(r.email));
          return { count: found.length };
        },
        updateMany: async ({ where }: { where: Where }) => {
          const found = matches(where);
          found.forEach((r) => {
            r.triesLeft--;
            r.dayTries++;
          });
          return { count: found.length };
        },
        upsert: async ({ where, create, update }: { where: Where; create: Row; update: Row }) => {
          const old = db.rows.get(where.email!) as Row | undefined;
          const fresh = { triesLeft: 5, dayTries: 0, dayStart: new Date() };
          db.rows.set(where.email!, old ? { ...old, ...update } : { ...fresh, ...create });
        },
      },
      verificationToken: {
        deleteMany: async () => void (db.tokens.length = 0),
        create: async ({ data }: { data: unknown }) => void db.tokens.push(data),
      },
      $transaction: (all: Promise<unknown>[]) => Promise.all(all),
    },
  };
});

process.env.AUTH_SECRET = "test-secret";
const { createSignInLink, issueCode, redeemCode } = await import("@/lib/sign-in-code");
const { signInWithCode } = await import("@/app/sign-in/actions");
const { signInEmail } = await import("@/lib/sign-in-email");

const email = "someone@example.test";
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

beforeEach(() => {
  rows.clear();
  db.tokens.length = 0;
  vi.useRealTimers();
});

describe("sign-in code", () => {
  it("is 6 digits and never stored as typed", async () => {
    const code = await issueCode(email);
    expect(code).toMatch(/^\d{6}$/);
    expect(JSON.stringify([...rows.values()])).not.toContain(code);
  });

  it("works once", async () => {
    const code = await issueCode(email);
    expect(await redeemCode(email, code)).toBe(true);
    expect(await redeemCode(email, code)).toBe(false);
  });

  it("only works for the email it was sent to", async () => {
    const code = await issueCode(email);
    await issueCode("other@example.test");
    rows.get("other@example.test")!.codeHash = rows.get(email)!.codeHash;
    expect(await redeemCode("other@example.test", code)).toBe(false);
  });

  it("stops working after 10 minutes", async () => {
    vi.useFakeTimers();
    const code = await issueCode(email);
    vi.advanceTimersByTime(10 * 60 * 1000 + 1);
    expect(await redeemCode(email, code)).toBe(false);
  });

  it("stops working after 5 wrong tries", async () => {
    const code = await issueCode(email);
    for (let i = 0; i < 5; i++) await redeemCode(email, wrong(code));
    expect(await redeemCode(email, code)).toBe(false);
  });

  it("can't be guessed by asking for new codes all day", async () => {
    vi.useFakeTimers();
    for (let round = 0; round < 4; round++) {
      const code = await issueCode(email);
      for (let i = 0; i < 5; i++) await redeemCode(email, wrong(code));
    }
    expect(await redeemCode(email, await issueCode(email))).toBe(false);
    vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1);
    expect(await redeemCode(email, await issueCode(email))).toBe(true);
  });

  it("replaces the older code", async () => {
    const first = await issueCode(email);
    let second = await issueCode(email);
    while (second === first) second = await issueCode(email);
    expect(await redeemCode(email, first)).toBe(false);
    expect(await redeemCode(email, second)).toBe(true);
  });
});

describe("signInWithCode", () => {
  it("hands over to the normal sign-in, however the email was typed", async () => {
    const code = await issueCode(email);
    const { url } = await signInWithCode(" Someone@Example.test ", `${code.slice(0, 3)} ${code.slice(3)}`);
    const link = new URL(url!, "http://localhost");
    expect(link.pathname).toBe("/api/auth/callback/email");
    expect(link.searchParams.get("email")).toBe(email);
    expect(db.tokens).toHaveLength(1);
    expect(JSON.stringify(db.tokens)).not.toContain(link.searchParams.get("token"));
  });

  it("gives the same answer for a wrong code and an unknown email", async () => {
    const code = await issueCode(email);
    const bad = await signInWithCode(email, wrong(code));
    expect(bad.url).toBeUndefined();
    expect(bad.error).toBeTruthy();
    expect(await signInWithCode("nobody@example.test", "123456")).toEqual(bad);
    expect((await signInWithCode(null, { a: 1 })).error).toBeTruthy();
    expect(db.tokens).toHaveLength(0);
  });

  it("cancels the emailed link once the code is used", async () => {
    db.tokens.push({ token: "from the email" });
    await createSignInLink(email);
    expect(JSON.stringify(db.tokens)).not.toContain("from the email");
  });
});

it("puts the code and the link in the email", () => {
  const mail = signInEmail({ code: "012345", url: "https://routiva.app/x?a=1&b=2" });
  expect(mail.subject).toContain("012345");
  expect(mail.text).toContain("https://routiva.app/x?a=1&b=2");
  expect(mail.html).toContain("012345");
  expect(mail.html).toContain('href="https://routiva.app/x?a=1&amp;b=2"');
});
