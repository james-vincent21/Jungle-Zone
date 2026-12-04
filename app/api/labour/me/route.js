import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import LabourContactRequest from "@/models/labourContactRequestSchema";
import LabourReport from "@/models/labourReportSchema";
import Conversation from "@/models/conversationSchema";
import Message from "@/models/messageSchema";
import {
  builderCanContact,
  builderHasActiveSubscription,
  getLabourSession,
  isBuilderSubscriptionRequired,
} from "@/app/lib/labour/access";
import { BUILDER_TRADES, normalisePostcode, slugify, UK_POSTCODE_RE } from "@/app/lib/labour/constants";
import { parseWorkerFields } from "@/app/lib/labour/workerFields";
import { geocodeUk, toPoint } from "@/app/lib/labour/geo";
import { saveProfilePhoto } from "@/app/lib/imageUpload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const unauthorised = () => NextResponse.json({ message: "Please log in as a builder or labourer" }, { status: 401 });

const serialise = (account, role) => {
  const data = account.toObject();
  data._id = String(data._id);
  data.role = role;
  if (data.documents) {
    data.documents = data.documents.map(({ location, storage, ...doc }) => ({ ...doc, _id: String(doc._id) }));
  }
  if (role === "builder") {
    data.subscriptionRequired = isBuilderSubscriptionRequired();
    data.subscriptionActive = builderHasActiveSubscription(account);
    data.canContact = builderCanContact(account);
    data.shortlist = (data.shortlist || []).map(String);
  }
  return data;
};

export async function GET() {
  const { user, account } = await getLabourSession();
  if (!account) return unauthorised();
  return NextResponse.json({ account: serialise(account, user.role) });
}

const readBody = async (req) => {
  const type = req.headers.get("content-type") || "";
  if (!type.includes("multipart/form-data")) return { body: await req.json(), photo: null };
  const form = await req.formData();
  // Multipart requests carry the fields as one JSON string in "data" plus an optional photo.
  let body = {};
  try {
    body = JSON.parse(String(form.get("data") || "{}"));
  } catch {
    body = {};
  }
  const photo = form.get("photo");
  return { body, photo: photo && typeof photo === "object" && photo.size > 0 ? photo : null };
};

export async function PATCH(req) {
  try {
    const { user, account } = await getLabourSession();
    if (!account) return unauthorised();
    const { body, photo } = await readBody(req);
    const errors = [];

    const setText = (key, max = 120) => {
      if (body[key] !== undefined) account[key] = String(body[key] ?? "").trim().slice(0, max);
    };

    setText("fullName");
    if (account.fullName.length < 2) errors.push("Full name");
    setText("phone", 30);
    if (body.city !== undefined) {
      setText("city");
      account.citySlug = slugify(account.city);
      if (!account.city) errors.push("City");
    }

    let postcodeChanged = false;
    if (body.postcode !== undefined) {
      const pc = normalisePostcode(body.postcode);
      if (!UK_POSTCODE_RE.test(pc.replace(/\s/g, ""))) errors.push("Valid UK postcode");
      else if (pc !== account.postcode) {
        account.postcode = pc;
        postcodeChanged = true;
      }
    }

    if (user.role === "builder") {
      setText("companyName");
      if (body.trade !== undefined) {
        if (!BUILDER_TRADES.includes(body.trade)) errors.push("Trade");
        else account.trade = body.trade;
      }
    } else {
      const { values, errors: workerErrors } = parseWorkerFields(body, { partial: true });
      errors.push(...workerErrors);
      Object.assign(account, values);
      if (postcodeChanged) {
        const geo = await geocodeUk(account.postcode);
        account.location = toPoint(geo);
      }
      account.lastActiveAt = new Date();
    }

    if (photo) {
      if (!String(photo.type).startsWith("image/") || photo.size > 5 * 1024 * 1024) {
        errors.push("Photo must be an image under 5 MB");
      } else {
        account.picture = await saveProfilePhoto(
          { buffer: Buffer.from(await photo.arrayBuffer()), originalname: photo.name || "photo.jpg" },
          "labour",
        );
      }
    }

    if (errors.length) {
      return NextResponse.json({ message: `Please check: ${errors.join(", ")}` }, { status: 400 });
    }
    await account.save();
    return NextResponse.json({ message: "Profile updated", account: serialise(account, user.role) });
  } catch (error) {
    console.error("[labour/me PATCH]", error);
    return NextResponse.json({ message: "Could not update profile" }, { status: 500 });
  }
}

// UK GDPR: account deletion. Removes the account and its contact requests.
export async function DELETE(req) {
  try {
    const { user, account } = await getLabourSession();
    if (!account) return unauthorised();
    const { password } = await req.json().catch(() => ({}));
    const full = await (user.role === "builder" ? Builder : Labourer).findById(account._id).select("+password");
    if (full.password && !(await bcrypt.compare(String(password || ""), full.password))) {
      return NextResponse.json({ message: "Password is incorrect" }, { status: 400 });
    }

    await connectDB();
    const id = account._id;
    if (user.role === "builder") {
      await LabourContactRequest.deleteMany({ builder: id });
      await Builder.deleteOne({ _id: id });
    } else {
      await LabourContactRequest.deleteMany({ labourer: id });
      await Builder.updateMany({ shortlist: id }, { $pull: { shortlist: id } });
      await Labourer.deleteOne({ _id: id });
    }
    await LabourReport.updateMany({ reporterId: id }, { $set: { reporterId: null, reporterEmail: "" } });
    await LabourReport.deleteMany({ target: id });
    const myKey = `${user.role}:${id}`;
    const convIds = await Conversation.find({ keys: myKey }).distinct("_id");
    await Message.deleteMany({ conversation: { $in: convIds } });
    await Conversation.deleteMany({ _id: { $in: convIds } });

    const res = NextResponse.json({ message: "Your account and data have been deleted" });
    res.cookies.set("token", "", { path: "/", maxAge: 0 });
    return res;
  } catch (error) {
    console.error("[labour/me DELETE]", error);
    return NextResponse.json({ message: "Could not delete the account" }, { status: 500 });
  }
}
