import { describe, expect, it } from "vitest";
import { canAccessOrganization, canAccessUnit, canDecideLeave, canEditSchedule } from "../rbac";
import type { SessionUser } from "../types";

const patrol: SessionUser = {
  userId: "user-patrol",
  displayName: "מנהל סיור",
  role: "patrol_manager",
  organizationIds: ["45"],
  unitIds: ["shefela-2"],
  employeeId: null,
  portal: "management",
  mustChangePassword: false,
  capabilities: ["capability.scheduler"],
};

const regional: SessionUser = {
  ...patrol,
  userId: "user-regional",
  role: "regional_ops_manager",
  unitIds: [],
};

describe("rbac", () => {
  it("keeps patrol manager inside assigned units", () => {
    expect(canAccessUnit(patrol, "45", "shefela-2")).toBe(true);
    expect(canEditSchedule(patrol, "45", "gad-1")).toBe(false);
    expect(canDecideLeave(patrol, "45", "shefela-2")).toBe(true);
    expect(canDecideLeave(patrol, "45", "gad-1")).toBe(false);
  });

  it("blocks regional manager from another organization", () => {
    expect(canAccessOrganization(regional, "45")).toBe(true);
    expect(canAccessOrganization(regional, "47")).toBe(false);
  });
});
