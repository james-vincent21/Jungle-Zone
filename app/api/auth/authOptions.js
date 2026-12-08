import { connectDB } from "@/config/db";
import parentSchema from "@/models/parentSchema";
import BabySitterRegistration from "@/models/BabySitterRegistrationSchema";
import adminSchema from "@/models/adminSchema";
import Builder from "@/models/builderSchema";
import Labourer from "@/models/labourerSchema";
import GoogleProvider from "next-auth/providers/google";
import { resolveAuthAccount } from "@/app/lib/authAccountResolver";
import { cookies } from "next/headers";

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },

  callbacks: {
    async signIn({ user, account }) {
      try {
        if (account.provider === "google") {
          await connectDB();
          const email = String(user.email || "").toLowerCase();
          const [existingParent, existingSitter, existingAdmin, existingBuilder, existingLabourer] =
            await Promise.all([
              parentSchema.findOne({ email: user.email }),
              BabySitterRegistration.findOne({ email: user.email }),
              adminSchema.findOne({ email: user.email }),
              Builder.findOne({ email }),
              Labourer.findOne({ email }),
            ]);

          if (existingBuilder?.status === "suspended" || existingLabourer?.status === "suspended") {
            return false;
          }

          // If there's already an account, allow sign-in without creating a duplicate
          if (!existingParent && !existingSitter && !existingAdmin && !existingBuilder && !existingLabourer) {
            await parentSchema.create({
              fullName: user.name,
              email: user.email,
              picture: user.image,
              password: "",
              provider: "google",
              role: "parent",
              subscription: "free",
              subscriptionStart: null,
              subscriptionExpiry: null,
            });
          }
        }
      } catch (error) {
        console.error("NextAuth signIn callback error:", error);
        return false;
      }
      return true;
    },

    async jwt({ token, user, account }) {
      if (account && user) {
        await connectDB();
        const lowerEmail = String(token.email || "").toLowerCase();
        const [dbParent, dbSitter, dbAdmin, dbBuilder, dbLabourer] = await Promise.all([
          parentSchema.findOne({ email: token.email }),
          BabySitterRegistration.findOne({ email: token.email }),
          adminSchema.findOne({ email: token.email }),
          Builder.findOne({ email: lowerEmail }),
          Labourer.findOne({ email: lowerEmail }),
        ]);
        const { account: dbUser, role } = resolveAuthAccount({
          parent: dbParent,
          sitter: dbSitter,
          admin: dbAdmin,
          builder: dbBuilder,
          labourer: dbLabourer,
          email: token.email,
        });
        token.role = role;
        token.id = dbUser?._id?.toString();
        token.name = dbUser?.fullName || token.name || user.name;
        token.picture = dbUser?.picture || token.picture || user.image;
      }
      return token;
    },

    async session({ session, token }) {
      session.user.name = token.name || session.user.name;
      session.user.email = token.email || session.user.email;
      session.user.image = token.picture || session.user.image;
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
  events: {
    // A Google sign-in replaces any older password-login cookie, so the
    // dashboard follows the account that just signed in (e.g. admin).
    async signIn() {
      try {
        const store = await cookies();
        if (store.get("token")) store.delete("token");
      } catch {}
    },
  },
};
