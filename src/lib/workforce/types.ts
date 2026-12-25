export type RoleCode =
  | "vp"
  | "national_ops_manager"
  | "regional_ops_manager"
  | "patrol_manager"
  | "patrol_officer"
  | "control_room";

export type Portal = "management" | "employee" | "control_room";

export type ComplianceStatus = "BLOCK" | "WARNING" | "APPROVAL" | "PASS";

export type ShiftType = "morning" | "afternoon" | "night";

export type SessionUser = {
  userId: string;
  displayName: string;
  role: RoleCode;
  organizationIds: string[];
  unitIds: string[];
  employeeId: string | null;
  portal: Portal;
  mustChangePassword: boolean;
  capabilities: string[];
};

export type EmployeeRecord = {
  id: string;
  organizationId: string;
  fullName: string;
  employeeNumber: string | null;
  personalPhone: string | null;
  operationalPhone: string | null;
  operationalPhoneApproved: boolean;
  nationalIdPresent: boolean;
  roleTitle: string | null;
  homeUnitId: string | null;
  employmentStatus: string | null;
  startDate: string | null;
  employmentScope: string | null;
  employmentType: string | null;
  weeklyRestDay: number | null;
  userId: string | null;
  personnelCode: string;
  homeAddress: string | null;
  emergencyContact: string | null;
  directManagerId: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  nationalId: string | null;
  email: string | null;
  birthDate: string | null;
  managementRole: boolean;
  dispatcher: boolean;
  primaryUnit: string | null;
  additionalUnits: string[];
  qualifications: string[];
  authorizedVehicles: string[];
  seniorityYears: number | null;
  minShifts: number | null;
  minWeekendShifts: number | null;
  targetShifts: number | null;
  maxShifts: number | null;
  maxHours: number | null;
  blockedWeekdays: number[];
  canWorkNights: boolean;
  canWorkWeekends: boolean;
  sabbathObserver: boolean;
  laborLawExempt: boolean;
  managerNotes: string | null;
};

export type EmploymentStatusCode = "ACTIVE" | "INACTIVE" | "ON_LEAVE" | "SUSPENDED" | "TERMINATED";

export type OperationalStatusCode = "AVAILABLE" | "ASSIGNED" | "ON_DUTY" | "UNAVAILABLE" | "UNKNOWN";

export type UnitRecord = {
  id: string;
  organizationId: string;
  nameHe: string;
  sortOrder: number;
  operationalAddress: string | null;
};

export type ShiftTemplate = {
  id: string;
  unitId: string;
  weekday: number;
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
};

export type ShiftRecord = {
  id: string;
  organizationId: string;
  unitId: string;
  weekStart: string;
  startDate: string;
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
  requiredHeadcount: number;
  cancelled: boolean;
  published: boolean;
};

export type AssignmentRecord = {
  id: string;
  shiftId: string;
  employeeId: string;
  state: "draft" | "published";
};

export type AvailabilityWindow = {
  id: string;
  employeeId: string;
  workDate: string;
  startTime: string;
  endTime: string;
  status: "available" | "preferred" | "unavailable" | "approved_constraint";
  note: string | null;
};

export type AvailabilityCellStatus = "unset" | "available" | "unavailable";
export type AvailabilitySubmissionStatus = "draft" | "submitted" | "locked" | "late";
export type AvailabilitySubmissionType = "self_submitted" | "manager_submitted" | "manager_modified";

export type AvailabilityCycleRecord = {
  id: string;
  organizationId: string;
  weekStart: string;
  weekEnd: string;
  deadlineAt: string;
  opensAt: string;
  timezone: "Asia/Jerusalem";
  status: "open" | "locked";
  createdAt: string;
};

export type AvailabilitySubmissionRecord = {
  id: string;
  organizationId: string;
  cycleId: string;
  employeeId: string;
  submittedBy: string | null;
  submissionType: AvailabilitySubmissionType | null;
  status: AvailabilitySubmissionStatus;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  cells: Array<{ workDate: string; shiftType: ShiftType; status: AvailabilityCellStatus }>;
};

export type AvailabilityAuditRecord = {
  id: string;
  organizationId: string;
  availabilityId: string;
  actorId: string;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
};

export type LeaveRecord = {
  id: string;
  organizationId: string;
  employeeId: string;
  kind: "annual" | "sick" | "reserve" | "holiday" | "other";
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  status: "pending" | "approved" | "rejected";
  decidedBy: string | null;
  decidedAt: string | null;
};

export type SwapRecord = {
  id: string;
  organizationId: string;
  fromAssignmentId: string;
  toEmployeeId: string;
  requestedBy: string;
  peerAccepted: boolean;
  status: "pending_peer" | "pending_manager" | "approved" | "rejected";
  decidedBy: string | null;
};

export type AttendanceRecord = {
  id: string;
  employeeId: string;
  shiftId: string;
  actualStart: string | null;
  actualEnd: string | null;
  overtimeMinutes: number;
  lateMinutes: number;
  absent: boolean;
};

export type NotificationRecord = {
  id: string;
  userId: string;
  at: string;
  title: string;
  body: string;
  read: boolean;
};

export type ComplianceCheckRecord = {
  id: string;
  at: string;
  actorUserId: string;
  action: string;
  employeeId: string | null;
  shiftId: string | null;
  ruleVersion: string;
  findings: ComplianceFinding[];
  outcome: ComplianceStatus;
};

export type LaborRuleVersion = {
  version: string;
  effectiveFrom: string;
  approvedBy: string;
  weeklyHours: number;
  dailyHoursMax: number;
  minRestHours: number;
  weeklyRestHours: number;
  patrolShiftHours: number;
  handoverMinutes: number;
  weeklyOvertimeCap: number;
};

export type DayStructureRecord = {
  unitId: string;
  date: string;
  structure: "three-eight" | "two-twelve";
};

export type LeaveBalanceView = {
  employeeId: string;
  computable: boolean;
  reason: string | null;
};

export type ScheduleVersion = {
  id: string;
  weekStart: string;
  versionNumber: number;
  publishedBy: string;
  publishedAt: string;
  assignmentSnapshot: AssignmentRecord[];
};

export type AuditEntry = {
  id: string;
  at: string;
  actorUserId: string;
  action: string;
  detail: string;
};

export type ComplianceFinding = {
  ruleId: string;
  status: ComplianceStatus;
  message: string;
};

export type AuthAccount = {
  userId: string;
  organizationCode: string;
  nationalIdHmac: string;
  passwordHash: string;
  displayName: string;
  role: RoleCode;
  organizationIds: string[];
  unitIds: string[];
  employeeId: string | null;
  mustChangePassword: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  capabilities: string[];
};

export type WorkforceState = {
  version: 1;
  employees: EmployeeRecord[];
  units: UnitRecord[];
  templates: ShiftTemplate[];
  shifts: ShiftRecord[];
  assignments: AssignmentRecord[];
  availability: AvailabilityWindow[];
  availabilityCycles: AvailabilityCycleRecord[];
  availabilitySubmissions: AvailabilitySubmissionRecord[];
  availabilityAudit: AvailabilityAuditRecord[];
  availabilityReminderKeys: string[];
  leave: LeaveRecord[];
  swaps: SwapRecord[];
  attendance: AttendanceRecord[];
  versions: ScheduleVersion[];
  audit: AuditEntry[];
  accounts: AuthAccount[];
  notifications: NotificationRecord[];
  complianceChecks: ComplianceCheckRecord[];
  laborRuleVersions: LaborRuleVersion[];
  dayStructures: DayStructureRecord[];
  laborRules: {
    version: string;
    weeklyHours: number;
    dailyHoursMax: number;
    minRestHours: number;
    weeklyRestHours: number;
    patrolShiftHours: number;
    handoverMinutes: number;
    weeklyOvertimeCap: number;
  };
};
