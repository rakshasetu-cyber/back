import { NextRequest, NextResponse } from "next/server";
import { scoreFromSimulatorInput, SimulatorInput } from "@/lib/scoring";

// POST /api/simulator — Simulate VPN configuration scoring
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const input: SimulatorInput = {
      vpnMode: body.vpnMode || "Tunnel",
      aesKeyLength: body.aesKeyLength || "128",
      cipherMode: body.cipherMode || "CBC",
      pfs: body.pfs || "Off",
      dhGroup: body.dhGroup || "Group 2",
    };

    // Validate inputs
    const validModes = ["Tunnel", "Transport"];
    const validKeyLengths = ["128", "256"];
    const validCipherModes = ["GCM", "CBC"];
    const validPfs = ["On", "Off"];
    const validDhGroups = ["Group 2", "Group 14", "Group 19"];

    if (!validModes.includes(input.vpnMode) ||
        !validKeyLengths.includes(input.aesKeyLength) ||
        !validCipherModes.includes(input.cipherMode) ||
        !validPfs.includes(input.pfs) ||
        !validDhGroups.includes(input.dhGroup)) {
      return NextResponse.json({ error: "Invalid configuration values" }, { status: 400 });
    }

    const result = scoreFromSimulatorInput(input);

    return NextResponse.json({
      input,
      prediction: {
        score: result.score,
        riskLevel: result.riskLevel,
        outcomes: result.outcomes,
      },
    });
  } catch (error) {
    console.error("POST /api/simulator error:", error);
    return NextResponse.json({ error: "Failed to simulate configuration" }, { status: 500 });
  }
}
