import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import logger from "@calcom/lib/logger";
import prisma from "@calcom/prisma";
import { MembershipRole } from "@calcom/prisma/enums";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";
import { cookies, headers } from "next/headers";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

const log = logger.getSubLogger({ prefix: ["sdr-team-create"] });

const bodySchema = z.object({
  name: z.string().min(1).max(64),
  slug: z.string().min(1).max(32).optional(),
});

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: NextRequest) {
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json();
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name } = parsed.data;
  const slug = parsed.data.slug ?? slugify(name);

  const existing = await prisma.team.findFirst({ where: { slug } });
  if (existing) {
    return NextResponse.json({ error: "A team with that slug already exists" }, { status: 409 });
  }

  try {
    const team = await prisma.team.create({
      data: {
        name,
        slug,
        members: {
          create: {
            userId: session.user.id,
            role: MembershipRole.OWNER,
            accepted: true,
          },
        },
      },
      select: { id: true, slug: true, name: true },
    });

    log.info("SDR team created", { teamId: team.id, slug: team.slug, by: session.user.id });
    return NextResponse.json({ teamId: team.id, slug: team.slug, name: team.name });
  } catch (err) {
    log.error("Team creation failed", { err });
    return NextResponse.json({ error: "Failed to create team" }, { status: 500 });
  }
}
