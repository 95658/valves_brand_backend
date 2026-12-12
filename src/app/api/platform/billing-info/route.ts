import { NextResponse } from "next/server";
import { getPlatformConfig } from "@/lib/platformBilling";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = await getPlatformConfig();
  return NextResponse.json({
    instapayLink: config.instapayLink,
    instapayHandle: config.instapayHandle,
    starterPriceEgp: config.starterPriceEgp,
    proPriceEgp: config.proPriceEgp,
  });
}
