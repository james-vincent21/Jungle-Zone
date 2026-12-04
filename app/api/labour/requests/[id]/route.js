import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Builder from "@/models/builderSchema";
import LabourContactRequest from "@/models/labourContactRequestSchema";
import { getLabourSession } from "@/app/lib/labour/access";
import { isValidObjectId } from "@/app/lib/labour/search";
import { sendRequestAnsweredEmail } from "@/app/lib/labour/emails";
import { notifyUser, signalUser } from "@/app/lib/realtime";

export const dynamic = "force-dynamic";

// Labourer: accept / decline. Builder: cancel a pending request.
export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    if (!isValidObjectId(id)) return NextResponse.json({ message: "Not found" }, { status: 404 });
    const { user, account } = await getLabourSession();
    if (!account) return NextResponse.json({ message: "Please log in" }, { status: 401 });
    const { action } = await req.json();

    await connectDB();
    const request = await LabourContactRequest.findById(id);
    if (!request) return NextResponse.json({ message: "Request not found" }, { status: 404 });

    if (user.role === "labourer") {
      if (String(request.labourer) !== String(account._id)) return NextResponse.json({ message: "Not allowed" }, { status: 403 });
      if (!["accept", "decline"].includes(action)) return NextResponse.json({ message: "Invalid action" }, { status: 400 });
      if (request.status !== "pending") return NextResponse.json({ message: `Request is already ${request.status}` }, { status: 409 });

      request.status = action === "accept" ? "accepted" : "declined";
      request.respondedAt = new Date();
      await request.save();

      const builder = await Builder.findById(request.builder).select("fullName companyName email");
      if (builder) await sendRequestAnsweredEmail({ labourer: account, builder, accepted: action === "accept" });
      notifyUser(request.builder, action === "accept"
        ? { type: "success", title: `${account.fullName} accepted your request`, message: "Their contact details are now visible.", link: "/dashboard/builder" }
        : { title: `${account.fullName.split(" ")[0]} declined your request`, link: "/labour" });
      signalUser(request.builder, "requests:update");
      return NextResponse.json({
        message: action === "accept" ? "Accepted. The builder can now see your contact details." : "Request declined",
      });
    }

    if (user.role === "builder") {
      if (String(request.builder) !== String(account._id)) return NextResponse.json({ message: "Not allowed" }, { status: 403 });
      if (action !== "cancel" || request.status !== "pending") {
        return NextResponse.json({ message: "Only pending requests can be cancelled" }, { status: 400 });
      }
      request.status = "cancelled";
      request.respondedAt = new Date();
      await request.save();
      signalUser(request.labourer, "requests:update");
      return NextResponse.json({ message: "Request cancelled" });
    }

    return NextResponse.json({ message: "Not allowed" }, { status: 403 });
  } catch (error) {
    console.error("[labour/requests PATCH]", error);
    return NextResponse.json({ message: "Could not update the request" }, { status: 500 });
  }
}
