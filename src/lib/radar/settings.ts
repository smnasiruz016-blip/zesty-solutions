import { prisma } from "@/lib/prisma";
import { DEFAULT_IT_KEYWORDS, IT_KEYWORDS_KEY, normaliseKeywords } from "./keywords";

export async function getItKeywords(): Promise<string[]> {
  const s = await prisma.setting.findUnique({ where: { key: IT_KEYWORDS_KEY } });
  return s ? normaliseKeywords(s.value) : DEFAULT_IT_KEYWORDS;
}

export async function setItKeywords(input: unknown): Promise<string[]> {
  const list = normaliseKeywords(input);
  await prisma.setting.upsert({ where: { key: IT_KEYWORDS_KEY }, create: { key: IT_KEYWORDS_KEY, value: list }, update: { value: list } });
  return list;
}
