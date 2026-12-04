import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import { getAuthenticatedUser } from "@/middleware/auth";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";

// GET — fetch profile
export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user || !user.id) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        const id = user.id;
        if (!id) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

        await connectDB();
        const sitter = await BabySitterRegistration.findById(id).select("-password");
        if (!sitter) return NextResponse.json({ message: "User not found" }, { status: 404 });

        return NextResponse.json({ sitter }, { status: 200 });
    } catch (err) {
        return NextResponse.json({ message: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req) {
    try {
        const user = await getAuthenticatedUser();
        if (!user || !user.id) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        const id = user.id;

        const body = await req.json();

        if (body.teamSize !== undefined && body.teamSize !== null && body.teamSize !== "") {
            const teamSize = Number(body.teamSize);
            if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 500) return NextResponse.json({ message: "Team size must be between 1 and 500" }, { status: 400 });
            body.teamSize = teamSize;
        }
        if (body.teamSize === "") body.teamSize = null;
        if (body.serviceRadiusMiles !== undefined && body.serviceRadiusMiles !== null && body.serviceRadiusMiles !== "") {
            const radius = Number(body.serviceRadiusMiles);
            if (!Number.isFinite(radius) || radius < 0 || radius > 200) return NextResponse.json({ message: "Service radius must be between 0 and 200 miles" }, { status: 400 });
            body.serviceRadiusMiles = radius;
        }
        if (body.serviceRadiusMiles === "") body.serviceRadiusMiles = null;

        if (body.hourlyRate === "") body.hourlyRate = null;
        if (body.hourlyRate !== undefined && body.hourlyRate !== null) {
            const rate = Number(body.hourlyRate);
            if (!Number.isFinite(rate) || rate <= 0) {
                return NextResponse.json({ message: "Hourly rate must be a positive amount" }, { status: 400 });
            }
            body.hourlyRate = rate;
        }

        const allowed = ["fullName", "companyName", "teamSize", "serviceRadiusMiles", "phoneNumber", "age", "location", "zipCode", "hourlyRate", "description", "certifications", "educationLevel", "languages", "yearsOfExperience", "comfortableWith", "comfortableWithAgeGroup", "preferences", "skills", "availability", "workPhotos"];
        const updates = {};
        for (const key of allowed) {
            if (body[key] !== undefined) updates[key] = body[key];
        }

        await connectDB();
        const account = await BabySitterRegistration.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true }
        ).select("-password");

        return NextResponse.json({ success: true, message: "Profile updated successfully", account }, { status: 200 });
    } catch (err) {
        return NextResponse.json({ message: err.message || "Server error" }, { status: 500 });
    }
}
