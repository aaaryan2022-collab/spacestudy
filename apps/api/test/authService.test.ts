import { describe, expect, it } from "vitest";

import { AuthService } from "../src/modules/auth/authService";
import { asPrismaClient, FakePrisma } from "./fakePrisma";

function make() {
  const fake = new FakePrisma();
  const svc = new AuthService(asPrismaClient(fake));
  return { fake, svc };
}

const REGISTER = {
  email: "pilot@spacestudy.dev",
  username: "pilot",
  password: "correct-horse-battery-9",
  timezone: "Asia/Kolkata",
};

describe("AuthService.register", () => {
  it("creates the user, profile, avatar and ship, and mints a session", async () => {
    const { fake, svc } = make();
    const session = await svc.register(REGISTER);
    expect(session.user.username).toBe("pilot");
    expect(session.user.timezone).toBe("Asia/Kolkata");
    expect(session.accessToken).toBeTruthy();
    expect(session.refreshToken).toBeTruthy();

    expect(fake.data.users.length).toBe(1);
    expect(fake.data.profiles.length).toBe(1);
    expect(fake.data.astronauts.length).toBe(1);
    expect(fake.data.spaceships.length).toBe(1);
    // One refresh token in a fresh family.
    expect(fake.data.refresh.length).toBe(1);
  });

  it("rejects a duplicate email as CONFLICT", async () => {
    const { svc } = make();
    await svc.register(REGISTER);
    await expect(svc.register(REGISTER)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects a duplicate username as CONFLICT", async () => {
    const { svc } = make();
    await svc.register(REGISTER);
    await expect(
      svc.register({ ...REGISTER, email: "other@spacestudy.dev", username: "pilot" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects an unknown timezone", async () => {
    const { svc } = make();
    await expect(
      svc.register({ ...REGISTER, timezone: "Mars/Olympus_Mons" }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_TIMEZONE" });
  });
});

describe("AuthService.login", () => {
  it("accepts a correct password (by email or username) and mints a session", async () => {
    const { svc } = make();
    await svc.register(REGISTER);
    const byEmail = await svc.login({ identifier: "pilot@spacestudy.dev", password: REGISTER.password });
    expect(byEmail.user.username).toBe("pilot");
    const byUsername = await svc.login({ identifier: "pilot", password: REGISTER.password });
    expect(byUsername.user.username).toBe("pilot");
  });

  it("rejects a wrong password without leaking which identifier was wrong", async () => {
    const { svc } = make();
    await svc.register(REGISTER);
    await expect(svc.login({ identifier: "pilot", password: "nope-nope-nope-1" })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    // A non-existent identifier is rejected the same way.
    await expect(svc.login({ identifier: "ghost@spacestudy.dev", password: "nope-nope-nope-1" })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
  });
});

describe("AuthService.refresh (rotation + family reuse detection)", () => {
  it("rotates a live token: the old one is retired, a new one joins the same family", async () => {
    const { fake, svc } = make();
    const session = await svc.register(REGISTER);
    const refresh0 = fake.data.refresh[0];
    if (!refresh0) throw new Error("expected a refresh token row in the fake");
    const familyId = refresh0.family_id as string;

    const rotated = await svc.refresh(session.refreshToken);
    expect(rotated.user.username).toBe("pilot");
    expect(rotated.refreshToken).not.toBe(session.refreshToken);

    // Two tokens in the family now: the retired original + the new child.
    const family = fake.data.refresh.filter((r) => r.family_id === familyId);
    expect(family.length).toBe(2);
    // Exactly one is still live, and it is the newly-minted one.
    const live = family.filter((r) => r.revoked_at == null);
    expect(live.length).toBe(1);
  });

  it("replaying an already-rotated token revokes the whole family (theft detection)", async () => {
    const { fake, svc } = make();
    const session = await svc.register(REGISTER);
    const refresh0 = fake.data.refresh[0];
    if (!refresh0) throw new Error("expected a refresh token row in the fake");
    const familyId = refresh0.family_id as string;

    const rotated = await svc.refresh(session.refreshToken); // retires `session.refreshToken`

    // Replay the stale token: the whole family must be revoked.
    await expect(svc.refresh(session.refreshToken)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    expect(
      fake.data.refresh.filter((r) => r.family_id === familyId && r.revoked_at == null).length,
    ).toBe(0);

    // Even the most recent (legit) token is now unusable.
    await expect(svc.refresh(rotated.refreshToken)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it("rejects a refresh token that was never issued", async () => {
    const { svc } = make();
    await svc.register(REGISTER);
    await expect(svc.refresh("not-a-real-token")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });
});

describe("AuthService.logout", () => {
  it("revokes every live refresh token for the user", async () => {
    const { fake, svc } = make();
    const session = await svc.register(REGISTER);
    const userId = session.user.id;
    await svc.logout(userId);
    expect(fake.data.refresh.filter((r) => r.revoked_at == null).length).toBe(0);
  });
});
