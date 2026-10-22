import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/landing/LegalPage";
import { SITE, mailto, operatorDescription } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What data Orvix collects, why, who can see it, and the rights you have over it.",
  alternates: { canonical: "/privacy" },
};

// Keep this page true to what the product actually does. When a feature changes what data we
// collect or share (e.g. video sessions, analytics, an AI provider), update the relevant section.
export default function PrivacyPage() {
  const email = <a href={mailto("Privacy request")}>{SITE.contactEmail}</a>;
  return (
    <LegalPage
      title="Privacy Policy"
      updated={SITE.legalLastUpdated}
      intro={
        <>
          This policy explains what {operatorDescription()} (&ldquo;Orvix&rdquo;, &ldquo;we&rdquo;) collects when you use
          useorvix.site, why, who can see it and how to control it. If anything here is unclear, email {email}.
        </>
      }
    >
      <LegalSection id="collect" title="What we collect">
        <p>We collect only what we need to run Orvix:</p>
        <ul>
          <li><strong>Account details:</strong> your name, email address and a one-way hash of your password (we never store the password itself).</li>
          <li><strong>Your engineering work:</strong> scenario submissions, reflections, architecture decision records, incident investigations (hypotheses, notes, postmortems), pull-request details and the reviews you give and receive.</li>
          <li><strong>Progress data:</strong> competency evidence, levels, recommendations and an activity timeline generated from your work.</li>
          <li><strong>GitHub (only if you connect it):</strong> your GitHub username, an access token stored encrypted, and details of the repositories and pull requests you link to Orvix.</li>
          <li><strong>Mentorship:</strong> if you book a mentor, the booking details and the topic you share. If you are a mentor, your public profile and scheduling link, and private notes you write, which only you can see.</li>
          <li><strong>Technical data:</strong> sign-in tokens stored in cookies, your theme and display name stored in your browser, and server logs (such as requested pages and IP addresses) used for security and debugging.</li>
        </ul>
        <p>We do not use advertising, sell your data, or run third-party analytics or tracking on Orvix.</p>
      </LegalSection>

      <LegalSection id="use" title="How we use it">
        <ul>
          <li>To create and secure your account, sign you in and reset your password.</li>
          <li>To run the learning experience: recommend your next challenge, track progress and record evidence.</li>
          <li>To route your work to reviewers and mentors, and to show you their feedback.</li>
          <li>To send emails you need: verification, password resets and notifications when your work is reviewed.</li>
          <li>To keep Orvix safe: rate limiting, preventing abuse and investigating problems.</li>
        </ul>
        <p>
          Our legal bases are performing our agreement with you (providing the service you signed up for), our legitimate
          interest in keeping Orvix secure and improving it, and your consent where we ask for it.
        </p>
      </LegalSection>

      <LegalSection id="visible" title="Who can see your work">
        <ul>
          <li><strong>Peer review:</strong> scenario submissions are shown to other Orvix engineers so they can review them. Your email address is never shown.</li>
          <li><strong>Reviewers:</strong> people with a reviewer role can see work you submit for review, including linked pull requests.</li>
          <li><strong>Your company in Orvix:</strong> engineers enrolled in the same simulated company can see your decision records and engineering outcomes, but never your private reflections.</li>
          <li><strong>Mentors:</strong> a mentor you book can see the work and review context you share for that session.</li>
          <li><strong>Everything else</strong> (progress, reflections, notes, account details) is visible only to you and the Orvix team when needed to support you or keep the service secure.</li>
        </ul>
      </LegalSection>

      <LegalSection id="providers" title="Service providers">
        <p>We use a small number of providers to run Orvix. They process data only on our instructions:</p>
        <ul>
          <li>Cloud hosting providers that run our website and API.</li>
          <li>Neon, which hosts our database.</li>
          <li>An email delivery provider that sends account and notification emails.</li>
          <li>GitHub, if you choose to connect your account.</li>
          <li>Calendly, when you book a session with a mentor who schedules through it.</li>
          <li>LiveKit, which carries the audio, video and chat of live mentoring sessions in Orvix Meet. Sessions are not recorded.</li>
          <li>
            An error-monitoring provider (Sentry), which receives technical details when something breaks. We configure it
            not to receive your cookies, request contents or email address.
          </li>
        </ul>
        <p>
          Some providers store data outside {SITE.country}, including in the United States and the European Union. Where
          that happens we rely on appropriate safeguards required by applicable data protection law.
        </p>
        <p>
          Orvix does not currently send your work to any third-party AI service. If that changes, we will update this
          policy before it happens.
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies and browser storage">
        <p>
          We use only what is needed to keep you signed in and remember your preferences: two sign-in cookies
          (<code>orvix_at</code> and <code>orvix_rt</code>, which page scripts cannot read), a cookie that only records that you
          are signed in (<code>orvix_session</code>), and browser storage for your theme and display name.
          There are no advertising or analytics cookies, so there is nothing to opt out of.
        </p>
      </LegalSection>

      <LegalSection id="retention" title="How long we keep data">
        <p>
          We keep your data while your account is active. If you ask us to delete your account, we delete your personal
          data within 30 days, except where we must keep something to meet a legal obligation or resolve a dispute.
          Copies in backups are removed as those backups expire. Server logs are kept only as long as needed for security
          and debugging.
        </p>
      </LegalSection>

      <LegalSection id="rights" title="Your rights">
        <p>
          Under the Nigeria Data Protection Act 2023 and, where it applies to you, the EU and UK GDPR, you can ask us to:
        </p>
        <ul>
          <li>give you a copy of your data, or send it to you in a portable format;</li>
          <li>correct data that is wrong;</li>
          <li>delete your account and data;</li>
          <li>restrict or object to certain processing;</li>
          <li>withdraw consent you have given.</li>
        </ul>
        <p>
          Email {email} from the address on your account and we will respond within 30 days. You can also complain to the
          Nigeria Data Protection Commission or your local data protection authority.
        </p>
      </LegalSection>

      <LegalSection id="security" title="Security">
        <p>
          Passwords are stored as one-way hashes, GitHub tokens are encrypted, and all traffic uses HTTPS. No system is
          perfectly secure, so if you find a vulnerability please tell us at {email} (see our <Link href="/contact">contact page</Link>).
        </p>
      </LegalSection>

      <LegalSection id="children" title="Age">
        <p>
          Orvix is meant for people aged 18 and over. If you are younger, you need a parent or guardian&apos;s permission
          to use it. If you believe a child has given us data without that permission, contact us and we will delete it.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to this policy">
        <p>
          If we make significant changes, we will tell you by email or in the app before they take effect. The date at the
          top shows when this policy last changed.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <p>For anything about your data or this policy, email {email}.</p>
      </LegalSection>
    </LegalPage>
  );
}
