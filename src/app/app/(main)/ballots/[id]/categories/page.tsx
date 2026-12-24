import type { Metadata } from "next";
import { Categories } from "@/components/desk/categories";
import { staffBallot } from "@/server/desk";
import { readTree } from "@/server/services/ballots";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paste?: string }> }) {
  const { id } = await params;
  const { c, ballot, phase } = await staffBallot(id);
  return <Categories id={id} tree={await readTree(c.workspace.id, id)} locked={phase !== "draft" && phase !== "soon"} nominations={ballot.rules.nominations} paste={(await searchParams).paste === "1"} />;
}
