import * as r0 from "@/app/api/ai/bridge/result/route";
import * as r1 from "@/app/api/ai/bridge/route";
import * as r2 from "@/app/api/demo/clock/route";
import * as r3 from "@/app/api/demo/reset/route";
import * as r4 from "@/app/api/neo/chat/route";
import * as r5 from "@/app/api/profile/reset/route";
import * as r6 from "@/app/api/profile/run/route";
import * as r7 from "@/app/api/profile/start-format/route";
import * as r8 from "@/app/api/profile/trials/route";
import * as r9 from "@/app/api/settings/ai/route";
import * as r10 from "@/app/api/areas/route";
import * as r11 from "@/app/api/attempts/route";
import * as r12 from "@/app/api/dashboard/route";
import * as r13 from "@/app/api/gamification/route";
import * as r14 from "@/app/api/health/route";
import * as r15 from "@/app/api/profile/route";
import * as r16 from "@/app/api/progress/route";
import * as r17 from "@/app/api/reviews/route";
import * as r18 from "@/app/api/areas/[id]/topics/manual/route";
import * as r19 from "@/app/api/profile/run/[id]/accessibility/route";
import * as r20 from "@/app/api/profile/run/[id]/finish/route";
import * as r21 from "@/app/api/areas/[id]/coach/route";
import * as r22 from "@/app/api/areas/[id]/documents/route";
import * as r23 from "@/app/api/areas/[id]/topics/route";
import * as r24 from "@/app/api/documents/[id]/file/route";
import * as r25 from "@/app/api/profile/run/[id]/route";
import * as r26 from "@/app/api/questions/[id]/help/route";
import * as r27 from "@/app/api/sessions/[id]/format/route";
import * as r28 from "@/app/api/topics/[id]/items/route";
import * as r29 from "@/app/api/topics/[id]/sessions/route";
import * as r30 from "@/app/api/areas/[id]/route";
import * as r31 from "@/app/api/documents/[id]/route";
import * as r32 from "@/app/api/items/[id]/route";
import * as r33 from "@/app/api/reviews/[id]/route";
import * as r34 from "@/app/api/sessions/[id]/route";
import * as r35 from "@/app/api/topics/[id]/route";

export const ROUTES: { re: RegExp; keys: string[]; mod: Record<string, unknown> }[] = [
  { re: /^\/api\/ai\/bridge\/result$/, keys: [], mod: r0 as Record<string, unknown> },
  { re: /^\/api\/ai\/bridge$/, keys: [], mod: r1 as Record<string, unknown> },
  { re: /^\/api\/demo\/clock$/, keys: [], mod: r2 as Record<string, unknown> },
  { re: /^\/api\/demo\/reset$/, keys: [], mod: r3 as Record<string, unknown> },
  { re: /^\/api\/neo\/chat$/, keys: [], mod: r4 as Record<string, unknown> },
  { re: /^\/api\/profile\/reset$/, keys: [], mod: r5 as Record<string, unknown> },
  { re: /^\/api\/profile\/run$/, keys: [], mod: r6 as Record<string, unknown> },
  { re: /^\/api\/profile\/start-format$/, keys: [], mod: r7 as Record<string, unknown> },
  { re: /^\/api\/profile\/trials$/, keys: [], mod: r8 as Record<string, unknown> },
  { re: /^\/api\/settings\/ai$/, keys: [], mod: r9 as Record<string, unknown> },
  { re: /^\/api\/areas$/, keys: [], mod: r10 as Record<string, unknown> },
  { re: /^\/api\/attempts$/, keys: [], mod: r11 as Record<string, unknown> },
  { re: /^\/api\/dashboard$/, keys: [], mod: r12 as Record<string, unknown> },
  { re: /^\/api\/gamification$/, keys: [], mod: r13 as Record<string, unknown> },
  { re: /^\/api\/health$/, keys: [], mod: r14 as Record<string, unknown> },
  { re: /^\/api\/profile$/, keys: [], mod: r15 as Record<string, unknown> },
  { re: /^\/api\/progress$/, keys: [], mod: r16 as Record<string, unknown> },
  { re: /^\/api\/reviews$/, keys: [], mod: r17 as Record<string, unknown> },
  { re: /^\/api\/areas\/([^/]+)\/topics\/manual$/, keys: ["id"], mod: r18 as Record<string, unknown> },
  { re: /^\/api\/profile\/run\/([^/]+)\/accessibility$/, keys: ["id"], mod: r19 as Record<string, unknown> },
  { re: /^\/api\/profile\/run\/([^/]+)\/finish$/, keys: ["id"], mod: r20 as Record<string, unknown> },
  { re: /^\/api\/areas\/([^/]+)\/coach$/, keys: ["id"], mod: r21 as Record<string, unknown> },
  { re: /^\/api\/areas\/([^/]+)\/documents$/, keys: ["id"], mod: r22 as Record<string, unknown> },
  { re: /^\/api\/areas\/([^/]+)\/topics$/, keys: ["id"], mod: r23 as Record<string, unknown> },
  { re: /^\/api\/documents\/([^/]+)\/file$/, keys: ["id"], mod: r24 as Record<string, unknown> },
  { re: /^\/api\/profile\/run\/([^/]+)$/, keys: ["id"], mod: r25 as Record<string, unknown> },
  { re: /^\/api\/questions\/([^/]+)\/help$/, keys: ["id"], mod: r26 as Record<string, unknown> },
  { re: /^\/api\/sessions\/([^/]+)\/format$/, keys: ["id"], mod: r27 as Record<string, unknown> },
  { re: /^\/api\/topics\/([^/]+)\/items$/, keys: ["id"], mod: r28 as Record<string, unknown> },
  { re: /^\/api\/topics\/([^/]+)\/sessions$/, keys: ["id"], mod: r29 as Record<string, unknown> },
  { re: /^\/api\/areas\/([^/]+)$/, keys: ["id"], mod: r30 as Record<string, unknown> },
  { re: /^\/api\/documents\/([^/]+)$/, keys: ["id"], mod: r31 as Record<string, unknown> },
  { re: /^\/api\/items\/([^/]+)$/, keys: ["id"], mod: r32 as Record<string, unknown> },
  { re: /^\/api\/reviews\/([^/]+)$/, keys: ["id"], mod: r33 as Record<string, unknown> },
  { re: /^\/api\/sessions\/([^/]+)$/, keys: ["id"], mod: r34 as Record<string, unknown> },
  { re: /^\/api\/topics\/([^/]+)$/, keys: ["id"], mod: r35 as Record<string, unknown> },
];
