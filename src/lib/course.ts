import { z } from "zod";
import raw from "../../data/curriculum.json";
const text = z.string().trim().min(1);
export function videoId(input: string) {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:") return;
    const host = url.hostname.replace(/^(www\.|m\.)/, "");
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : host === "youtube.com"
          ? url.pathname === "/watch"
            ? url.searchParams.get("v")
            : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1]
          : null;
    return id && /^[\w-]{11}$/.test(id) ? id : undefined;
  } catch {
    return;
  }
}
const video = z.object({
  videoUrl: text.refine((url) => !!videoId(url)),
  videoTitle: text,
  channel: text,
  verified: z.boolean(),
});
export const levels = ["Beginner", "Intermediate", "Advanced"] as const;
const topic = video
  .extend({
    id: text.regex(/^[a-z0-9-]+$/),
    title: text,
    summary: text,
    week: z.number().int().positive(),
    phase: z.union([z.literal(1), z.literal(2)]),
    estMinutes: z.number().int().positive(),
    backup: video,
    practiceHint: text,
    notes: z
      .array(
        z.object({
          level: z.enum(levels),
          title: text,
          body: text,
          code: text,
          task: text,
        }),
      )
      .length(3)
      .refine((a) => a.every((n, i) => n.level === levels[i])),
    problems: z
      .array(
        z.object({
          id: z.number().int().positive(),
          title: text,
          difficulty: z.enum(["Easy", "Medium", "Hard"]),
          url: text.regex(
            /^https:\/\/(leetcode\.com\/problems|www\.geeksforgeeks\.org\/problems)\/[a-z0-9-]+\/?$/,
          ),
          verified: z.boolean(),
        }),
      )
      .min(5)
      .max(10)
      .refine((a) => new Set(a.map((p) => p.id)).size === a.length),
    quiz: z
      .array(
        z.object({
          question: text,
          choices: z
            .array(text)
            .length(4)
            .refine((a) => new Set(a).size === 4),
          answer: z.number().int().min(0).max(3),
          explanation: text,
        }),
      )
      .length(5),
    locked: z.boolean().default(false),
  })
  .refine((t) => videoId(t.videoUrl) !== videoId(t.backup.videoUrl));
export const courseSchema = z
  .array(topic)
  .nonempty()
  .refine((a) => new Set(a.map((t) => t.id)).size === a.length);
export const topics = courseSchema.parse(raw);
export type Topic = z.infer<typeof topic>;
export type Video = z.infer<typeof video>;
export const phases = ["Java Core+", "Data structures & algorithms"];
export const duration = (m: number) =>
  [m >= 60 ? Math.floor(m / 60) + "h" : "", m % 60 ? (m % 60) + "m" : ""]
    .filter(Boolean)
    .join(" ");
export const number = (i: number) => String(i).padStart(2, "0");
