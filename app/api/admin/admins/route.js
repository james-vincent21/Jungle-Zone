import { connectDB } from "@/config/db";
import adminSchema from "@/models/adminSchema";
import { verifyAdmin } from "../auth";
import { isSuperAdminEmail } from "@/app/lib/superAdmin";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const viewer = await verifyAdmin();
    await connectDB();

    const admins = await adminSchema
      .find()
      .select("-password")
      .sort({ createdAt: 1 });

    const adminsWithRole = admins.map((a) => {
      const obj = a.toObject();
      obj.isSuperAdmin = isSuperAdminEmail(obj.email);
      return obj;
    });

    return Response.json(
      { admins: adminsWithRole, viewerIsSuperAdmin: isSuperAdminEmail(viewer.email) },
      {
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      },
    );
  } catch (error) {
    return Response.json(
      { error: error.message || "Server error" },
      { status: error.message?.includes("Unauthorized") ? 403 : 500 },
    );
  }
}

export async function DELETE(req) {
  try {
    const admin = await verifyAdmin();
    if (!isSuperAdminEmail(admin.email)) {
      return Response.json({ error: "Only the super admin can remove admins" }, { status: 403 });
    }
    await connectDB();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return Response.json({ error: "Admin id is required" }, { status: 400 });
    }

    const target = await adminSchema.findById(id);
    if (!target) {
      return Response.json({ error: "Admin not found" }, { status: 404 });
    }

    if (isSuperAdminEmail(target.email)) {
      return Response.json(
        { error: "The super admin cannot be removed" },
        { status: 403 },
      );
    }

    if (target.email.trim().toLowerCase() === admin.email?.trim().toLowerCase()) {
      return Response.json(
        { error: "You cannot remove your own admin account" },
        { status: 403 },
      );
    }

    await adminSchema.findByIdAndDelete(id);

    return Response.json(
      { message: "Admin removed successfully" },
      {
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      },
    );
  } catch (error) {
    return Response.json(
      { error: error.message || "Server error" },
      { status: error.message?.includes("Unauthorized") ? 403 : 500 },
    );
  }
}
