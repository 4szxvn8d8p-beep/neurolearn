import { quoted, translate, INTL, type Locale } from "@/i18n";
import type { StatusIntent } from "@/domain/neo/intent";
import { dashboard } from "./dashboard";
import { gameState } from "./gamification";

/**
 * Neo's answers about the learner's own state ("Was steht heute an?", points,
 * weekly goal …). Built from the same data as the "Heute" page, never by the
 * model, so the numbers are always right – with or without a loaded model.
 */
export type NeoLink = { href: string; label: string };
export type StatusAnswer = { text: string; link?: NeoLink };

const tr = (locale: Locale, key: string, params?: Record<string, string | number>) => translate(locale, `mascot.chat.status.${key}`, params);
const date = (locale: Locale, iso: string) => new Intl.DateTimeFormat(INTL[locale], { weekday: "short", day: "numeric", month: "long" }).format(new Date(iso));

function weekLine(locale: Locale, tz: number) {
  const w = gameState(tz).week;
  return w.done ? tr(locale, "weekDone", { count: w.count, goal: w.goal }) : tr(locale, "weekOpen", { count: w.count, goal: w.goal, n: w.goal - w.count });
}

export function statusAnswer(intent: StatusIntent, locale: Locale, tzOffsetMin = 0): StatusAnswer {
  const d = dashboard();
  const link = (href: string, key: string): NeoLink => ({ href, label: tr(locale, `link.${key}`) });

  switch (intent) {
    case "today": {
      const p = d.primary;
      const lines: string[] = [];
      let action: NeoLink | undefined;
      switch (p.type) {
        case "review":
          lines.push(tr(locale, "today.review", { topic: p.topicTitle, area: p.areaTitle }));
          if (d.dueReviews.length > 1) lines.push(tr(locale, "dueMore", { n: d.dueReviews.length }));
          action = link("/", "today");
          break;
        case "continue":
          lines.push(tr(locale, "today.continue", { topic: p.topicTitle }));
          action = link(`/learn/${p.sessionId}`, "continue");
          break;
        case "start_topic":
          lines.push(tr(locale, "today.start_topic", { topic: p.topicTitle, area: p.areaTitle }));
          action = link("/", "today");
          break;
        case "next_step":
          lines.push(tr(locale, "today.next_step", { topic: p.topicTitle }));
          action = link("/", "today");
          break;
        case "confirm_topic":
          lines.push(tr(locale, "today.confirm_topic", { area: p.areaTitle }));
          action = link(`/areas/${p.areaId}?tab=topics`, "area");
          break;
        case "add_material":
          lines.push(tr(locale, "today.add_material", { area: p.areaTitle }));
          action = link(`/areas/${p.areaId}`, "area");
          break;
        default:
          lines.push(tr(locale, "today.create_area"));
          action = link("/areas", "areas");
      }
      const exam = d.exams[0];
      if (exam?.examAt) lines.push(tr(locale, "examNext", { title: exam.title, date: date(locale, exam.examAt) }));
      if (!d.hasProfileRun) lines.push(tr(locale, "noTest"));
      lines.push(weekLine(locale, tzOffsetMin));
      return { text: lines.join(" "), link: action };
    }
    case "reviews": {
      if (d.dueReviews.length) {
        const list = d.dueReviews.slice(0, 3).map((r) => quoted(locale, r.topicTitle)).join(", ");
        return { text: tr(locale, "reviewsDue", { n: d.dueReviews.length, list }), link: link("/", "today") };
      }
      const next = d.upcomingReviews[0];
      return { text: next ? tr(locale, "reviewsNext", { topic: next.topicTitle, date: date(locale, next.effectiveDueAt) }) : tr(locale, "reviewsNone") };
    }
    case "progress": {
      const g = gameState(tzOffsetMin);
      const missing = Math.max(0, g.level.to - g.xp);
      return {
        text: tr(locale, "progress", { xp: g.xp, level: g.level.level, next: g.level.level + 1, missing, badges: g.earnedCount, total: g.badges.length }),
        link: link("/profile#badges", "profile"),
      };
    }
    case "week":
      return { text: `${weekLine(locale, tzOffsetMin)} ${tr(locale, "weekHow")}` };
    case "exams": {
      if (!d.exams.length) return { text: tr(locale, "examsNone"), link: link("/areas", "areas") };
      const list = d.exams.map((e) => `${quoted(locale, e.title)} (${date(locale, e.examAt)})`).join(", ");
      return { text: tr(locale, "exams", { list }) };
    }
    case "start_format": {
      if (!d.startFormat) return { text: tr(locale, "formatNone"), link: link("/profile/test", "test") };
      return { text: tr(locale, "format", { format: translate(locale, `format.${d.startFormat}`) }), link: link("/profile", "profile") };
    }
    case "date": {
      const t = new Date(Date.parse(d.now) + tzOffsetMin * 60_000);
      const f = new Intl.DateTimeFormat(INTL[locale], { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
      return { text: tr(locale, "date", { date: f.format(t) }) };
    }
    case "upload":
      return { text: tr(locale, "upload"), link: link("/areas", "areas") };
  }
}

/** Short summary for the model's context, so it can refer to the plan in conversation. */
export function todayBriefing(locale: Locale, tzOffsetMin = 0): string {
  return statusAnswer("today", locale, tzOffsetMin).text;
}
