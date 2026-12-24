import { picture } from "@/server/picture";

const WORDS: Record<string, string> = {
  home: "The best-of ballot that comes with the proof",
  tools: "Free tools for best-of ballots",
};
/** The picture that other sites show when somebody shares one of our own pages. */
export const GET = (request: Request) => picture({ shape: "wide", colour: "#1b3fc4", top: "Fairest", big: WORDS[new URL(request.url).searchParams.get("p") ?? ""] ?? WORDS.home!, small: "For local papers and magazines", foot: "Every vote confirmed, every decision on record" });
