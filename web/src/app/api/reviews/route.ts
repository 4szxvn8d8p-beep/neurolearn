import { route } from "@/server/http";
import { listReviews } from "@/server/services/reviews";

export const GET = route(async () => Response.json({ reviews: listReviews() }));
