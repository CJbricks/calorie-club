/**
 * householdApi.test.js
 * Client-side ensureHousehold dedupe and RPC create path.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/cloudSync", () => ({
  fetchMyHousehold: vi.fn(),
}));

import { fetchMyHousehold } from "@/lib/cloudSync";
import { createHousehold, ensureHousehold } from "@/lib/householdApi";

function mockSupabase({ user, rpcData, rpcError = null }) {
  return {
    auth: {
      getUser: vi.fn(async () => ({ data: { user }, error: null })),
    },
    rpc: vi.fn(async () => ({ data: rpcData, error: rpcError })),
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("createHousehold", () => {
  it("creates via create_household RPC (no direct table inserts)", async () => {
    const supabase = mockSupabase({
      user: { id: "u1", email: "a@example.com" },
      rpcData: [
        {
          id: "h1",
          name: "Our kitchen",
          invite_code: "KITCHEN-AB12",
          created_at: "2026-12-09T00:00:00.000Z",
        },
      ],
    });

    const household = await createHousehold(supabase);

    expect(supabase.rpc).toHaveBeenCalledWith("create_household", {
      p_name: "Our kitchen",
    });
    expect(household).toEqual({
      id: "h1",
      name: "Our kitchen",
      inviteCode: "KITCHEN-AB12",
      createdAt: "2026-12-09T00:00:00.000Z",
    });
  });
});

describe("ensureHousehold", () => {
  it("dedupes concurrent callers for the same user", async () => {
    const user = { id: "u-dedupe", email: "b@example.com" };
    const supabase = mockSupabase({
      user,
      rpcData: [
        {
          id: "h2",
          name: "Our kitchen",
          invite_code: "KITCHEN-ZZ99",
          created_at: "2026-12-09T00:00:00.000Z",
        },
      ],
    });

    let fetchCalls = 0;
    fetchMyHousehold.mockImplementation(async () => {
      fetchCalls += 1;
      if (fetchCalls === 1) {
        // Shared in-flight ensure sees no household yet.
        await new Promise((r) => setTimeout(r, 20));
        return { user, household: null, membership: null, members: [] };
      }
      return {
        user,
        household: {
          id: "h2",
          name: "Our kitchen",
          inviteCode: "KITCHEN-ZZ99",
          createdAt: "2026-12-09T00:00:00.000Z",
        },
        membership: { householdId: "h2", role: "owner" },
        members: [],
      };
    });

    const [a, b] = await Promise.all([
      ensureHousehold(supabase),
      ensureHousehold(supabase),
    ]);

    expect(a.household.id).toBe("h2");
    expect(b.household.id).toBe("h2");
    expect(a).toBe(b);
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it("returns existing household without calling create RPC", async () => {
    const user = { id: "u-existing", email: "c@example.com" };
    const supabase = mockSupabase({ user, rpcData: [] });
    fetchMyHousehold.mockResolvedValue({
      user,
      household: { id: "h3", name: "Home", inviteCode: "KITCHEN-HOME", createdAt: "x" },
      membership: { householdId: "h3", role: "owner" },
      members: [],
    });

    const info = await ensureHousehold(supabase);
    expect(info.household.id).toBe("h3");
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
});
