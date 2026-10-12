import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/landing/LegalPage";
import { SITE, mailto, operatorDescription } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The agreement between you and Orvix: accounts, your work, reviews, acceptable use and our responsibilities.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const email = <a href={mailto("Terms question")}>{SITE.contactEmail}</a>;
  return (
    <LegalPage
      title="Terms of Service"
      updated={SITE.legalLastUpdated}
      intro={
        <>
          These terms are the agreement between you and {operatorDescription()} (&ldquo;Orvix&rdquo;, &ldquo;we&rdquo;) for using
          useorvix.site. By creating an account you agree to them. Please read them together with our{" "}
          <Link href="/privacy" className="text-link underline underline-offset-4">Privacy Policy</Link>.
        </>
      }
    >
      <LegalSection id="service" title="What Orvix is">
        <p>
          Orvix is a learning platform where engineers practise backend engineering through realistic challenges,
          engineering decisions, code submissions, reviews and mentorship. The companies, systems, incidents and people in
          our scenarios are fictional and created for learning; any resemblance to real organisations is coincidental.
        </p>
      </LegalSection>

      <LegalSection id="account" title="Your account">
        <ul>
          <li>You must be 18 or older, or have a parent or guardian&apos;s permission.</li>
          <li>Give accurate details and keep your password secure. You are responsible for activity on your account.</li>
          <li>One person per account. Don&apos;t create accounts to review your own work or to inflate progress.</li>
          <li>Tell us straight away at {email} if you think someone else has accessed your account.</li>
        </ul>
      </LegalSection>

      <LegalSection id="your-work" title="Your work">
        <p>
          You own what you create on Orvix: submissions, decision records, postmortems, code and reviews you write. You give
          us a non-exclusive, worldwide licence to store, process and display that work as needed to run Orvix, for
          example to show your submissions to reviewers and peers for feedback, as described in our Privacy Policy. This
          licence ends when you delete the work or your account, except for copies we must keep by law.
        </p>
        <p>
          Only submit work you have the right to share. Don&apos;t include confidential material from an employer, other
          people&apos;s personal data, or secrets such as passwords and API keys.
        </p>
      </LegalSection>

      <LegalSection id="reviews" title="Reviews and mentorship">
        <p>
          Reviews, competency levels and mentor sessions are educational feedback, the opinion of the reviewer or mentor.
          They are not professional certification, and Orvix does not guarantee a job, promotion or any particular outcome.
          Mentors and reviewers are independent; we are not responsible for advice they give, though we will act on
          reports of misconduct.
        </p>
      </LegalSection>

      <LegalSection id="conduct" title="Acceptable use">
        <p>When using Orvix, including when reviewing or mentoring others, you agree not to:</p>
        <ul>
          <li>harass, discriminate against or abuse other people, or write reviews meant to demean rather than help;</li>
          <li>share someone else&apos;s work or personal data without permission;</li>
          <li>copy, scrape or resell Orvix content or scenarios;</li>
          <li>attempt to access accounts or data that aren&apos;t yours, or disrupt or probe the service without permission;</li>
          <li>use Orvix for anything unlawful.</li>
        </ul>
        <p>
          We may remove content or suspend accounts that break these terms. Found a security issue? Report it to {email}
          instead of exploiting it.
        </p>
      </LegalSection>

      <LegalSection id="pricing" title="Pricing">
        <p>
          Orvix is free during early access. If we introduce paid plans, we will tell you in advance and you will never be
          charged without agreeing to it first.
        </p>
      </LegalSection>

      <LegalSection id="ours" title="Our content">
        <p>
          The Orvix platform, scenarios, rubrics, design and brand belong to us or our licensors. You may use them to learn
          on Orvix, but not copy or redistribute them without our permission.
        </p>
      </LegalSection>

      <LegalSection id="availability" title="Availability and changes">
        <p>
          We work to keep Orvix available and your data safe, but the service is provided &ldquo;as is&rdquo; and may sometimes
          be unavailable or change, especially during early access. We may add, change or remove features.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="Liability">
        <p>
          To the extent the law allows, Orvix is not liable for indirect or consequential losses, or for decisions you make
          based on reviews, mentoring or learning content. Nothing in these terms limits liability that cannot be limited by
          law.
        </p>
      </LegalSection>

      <LegalSection id="ending" title="Ending your account">
        <p>
          You can stop using Orvix at any time and ask us to delete your account by emailing {email}. We may suspend or
          close accounts that seriously or repeatedly break these terms, and will tell you why unless the law prevents it.
        </p>
      </LegalSection>

      <LegalSection id="law" title="Governing law">
        <p>
          These terms are governed by the laws of the Federal Republic of {SITE.country}. If a dispute arises, please contact
          us first and we will try to resolve it informally.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to these terms">
        <p>
          If we make significant changes, we will notify you before they take effect. Continuing to use Orvix after that
          means you accept the updated terms.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <p>Questions about these terms? Email {email}.</p>
      </LegalSection>
    </LegalPage>
  );
}
