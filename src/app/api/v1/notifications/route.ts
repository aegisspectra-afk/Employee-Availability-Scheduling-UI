import { NextResponse } from "next/server";
import { isResponse, requireApiUser } from "@/lib/workforce/api";
import { getState, updateState } from "@/lib/workforce/store";

export async function GET() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  return NextResponse.json({
    notifications: getState().notifications.filter((item) => item.userId === user.userId).slice(0, 50),
  });
}

export async function PATCH() {
  const user = await requireApiUser();
  if (isResponse(user)) return user;
  updateState((state) => {
    for (const item of state.notifications) {
      if (item.userId === user.userId) item.read = true;
    }
  });
  return NextResponse.json({ ok: true });
}
