import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { EMAIL_SERVER, sendEmail } from "@/lib/email";
import { issueCode } from "@/lib/sign-in-code";
import { signInEmail } from "@/lib/sign-in-email";
import EmailProvider from "next-auth/providers/email";
import GoogleProvider, { type GoogleProfile } from "next-auth/providers/google";
import type { NextAuthOptions } from "next-auth";
import type { Adapter, AdapterAccount } from "next-auth/adapters";

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;
export const hasGoogle = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);

const adapter: Adapter = {
  ...PrismaAdapter(prisma),
  //only which Google account it is. We never use Google's tokens, so they aren't kept
  async linkAccount({ userId, type, provider, providerAccountId }: AdapterAccount) {
    await prisma.account.create({ data: { userId, type, provider, providerAccountId } });
  },
};

export const authOptions: NextAuthOptions = {
  adapter,
  providers: [
    EmailProvider({
      from: process.env.EMAIL_FROM,
      server: EMAIL_SERVER,
      maxAge: 10 * 60, //magic links expire in 10 minutes
      generateVerificationToken: () => {
        return Array.from(crypto.getRandomValues(new Uint8Array(24)))
          .map(b => b.toString(16).padStart(2, '0'))
          .join('');
      },
      sendVerificationRequest: async ({ identifier, url }) => {
        const code = await issueCode(identifier);
        await sendEmail({ to: identifier, ...signInEmail({ code, url }) });
      },
    }),
    ...(hasGoogle
      ? [
          GoogleProvider({
            clientId: GOOGLE_CLIENT_ID!,
            clientSecret: GOOGLE_CLIENT_SECRET!,
            authorization: { params: { scope: "openid email", prompt: "select_account" } },
            profile: ({ sub, email }) => ({ id: sub, email: email.toLowerCase() }),
            //the same person as their email sign-in. signIn below checks that Google verified the email
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/sign-in",
    error: "/auth/error",
    verifyRequest: "/auth/verify-request",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },
  callbacks: {
    async signIn({ account, profile }) {
      return account?.provider !== "google" || (profile as GoogleProfile).email_verified === true;
    },
    async redirect({ url, baseUrl }) {
      try {
        if (url.startsWith("/")) return `${baseUrl}${url}`;
        const u = new URL(url);
        if (u.origin === baseUrl) return url;
      } catch {
      }
      return `${baseUrl}/dashboard`;
    },
    async session({ session, token }) {
      if (session?.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === 'production' ? '__Secure-next-auth.session-token' : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production'
      }
    },
    callbackUrl: {
      name: process.env.NODE_ENV === 'production' ? '__Secure-next-auth.callback-url' : 'next-auth.callback-url',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production'
      }
    },
    csrfToken: {
      name: process.env.NODE_ENV === 'production' ? '__Host-next-auth.csrf-token' : 'next-auth.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production'
      }
    }
  },
  debug: process.env.NODE_ENV !== "production",
};
