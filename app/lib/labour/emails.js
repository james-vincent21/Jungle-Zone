import { sendEmail } from "@/app/lib/mailer";
import { SITE_URL } from "./constants";

const esc = (value = "") =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const layout = (title, body, cta) => `<!DOCTYPE html><html lang="en"><body style="margin:0;background:#f3f6f1;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:16px;overflow:hidden;">
<tr><td style="background:#629d2f;padding:20px 28px;color:#fff;font-size:20px;font-weight:800;">JungleZone Labour</td></tr>
<tr><td style="padding:28px;color:#334155;font-size:15px;line-height:1.6;">
<h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">${esc(title)}</h2>${body}
${cta ? `<p style="margin:24px 0 0;"><a href="${cta.href}" style="background:#629d2f;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;">${esc(cta.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 28px 24px;color:#94a3b8;font-size:12px;line-height:1.5;">JungleZone is an introduction platform only. We do not verify users or take responsibility for any hire. Builders must check right to work, insurance and cards.</td></tr>
</table></td></tr></table></body></html>`;

const safeSend = async (payload) => {
  try {
    await sendEmail(payload);
  } catch (error) {
    console.error("[labour-email] failed:", error?.message || error);
  }
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");

export const sendNewRequestEmail = ({ labourer, builder, request }) =>
  safeSend({
    to: labourer.email,
    subject: `New contact request from ${builder.companyName || builder.fullName}`,
    html: layout(
      "You have a new contact request",
      `<p>Hi ${esc(labourer.fullName.split(" ")[0])},</p>
       <p><strong>${esc(builder.companyName || builder.fullName)}</strong>${builder.trade ? ` (${esc(builder.trade)})` : ""}${builder.city ? `, ${esc(builder.city)}` : ""} would like to contact you about work.</p>
       ${request.workDate ? `<p><strong>Work date:</strong> ${fmtDate(request.workDate)}</p>` : ""}
       ${request.message ? `<p style="background:#f8fafc;border-radius:10px;padding:12px;">${esc(request.message)}</p>` : ""}
       <p>Your phone and email stay hidden until you accept.</p>`,
      { href: `${SITE_URL}/dashboard/labourer`, label: "Accept or decline" },
    ),
  });

export const sendApprovalEmail = ({ account, role, approved, reason = "" }) =>
  safeSend({
    to: account.email,
    subject: approved ? "Your JungleZone account is approved" : "Update on your JungleZone account",
    html: layout(
      approved ? "Your account is approved" : "Your account was not approved",
      approved
        ? `<p>Hi ${esc(account.fullName.split(" ")[0])},</p><p>${
            role === "builder"
              ? "You can now send contact requests to labourers."
              : "Your profile is now visible to builders searching for labour."
          }</p>`
        : `<p>Hi ${esc(account.fullName.split(" ")[0])},</p><p>We could not approve your account at this time.</p>${reason ? `<p><strong>Reason:</strong> ${esc(reason)}</p>` : ""}<p>You can update your profile or reply to this email.</p>`,
      { href: `${SITE_URL}/dashboard/${role}`, label: "Go to dashboard" },
    ),
  });

export const sendRequestAnsweredEmail = ({ labourer, builder, accepted }) =>
  safeSend({
    to: builder.email,
    subject: accepted
      ? `${labourer.fullName} accepted your contact request`
      : `${labourer.fullName.split(" ")[0]} declined your contact request`,
    html: layout(
      accepted ? "Your request was accepted" : "Your request was declined",
      accepted
        ? `<p>${esc(labourer.fullName)} accepted your request. Their contact details are now visible in your dashboard.</p>
           <p>Remember: you are responsible for right to work, insurance and CSCS card checks before work starts.</p>`
        : `<p>${esc(labourer.fullName.split(" ")[0])} is not able to take this one. You can search for other labourers near you.</p>`,
      accepted
        ? { href: `${SITE_URL}/dashboard/builder`, label: "View contact details" }
        : { href: `${SITE_URL}/labour`, label: "Search labourers" },
    ),
  });
