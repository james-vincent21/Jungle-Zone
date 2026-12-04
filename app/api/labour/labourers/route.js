import { NextResponse } from "next/server";
import { searchLabourers } from "@/app/lib/labour/search";

export const dynamic = "force-dynamic";

// Public labourer search. Never returns phone or email.
export async function GET(req) {
  try {
    const params = Object.fromEntries(new URL(req.url).searchParams.entries());
    const result = await searchLabourers(params);
    return NextResponse.json(result, { headers: { "X-Robots-Tag": "noindex" } });
  } catch (error) {
    console.error("[labour/labourers]", error);
    return NextResponse.json({ message: "Search failed. Please try again." }, { status: 500 });
  }
}
