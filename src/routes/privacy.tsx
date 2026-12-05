import { createFileRoute } from "@tanstack/react-router";
import { InfoPageLayout } from "@/components/InfoPageLayout";

const updatedOn = "December 5, 2026";

export const Route = createFileRoute("/privacy")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Privacy Policy — NEUB Smart Routine" },
      { name: "description", content: "How NEUB Smart Routine handles account, academic, announcement, and visitor information." },
      { property: "og:title", content: "Privacy Policy — NEUB Smart Routine" },
      { property: "og:description", content: "A transparent overview of information handled by NEUB Smart Routine." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://neubroutine.lovable.app/privacy" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://neubroutine.lovable.app/privacy" }],
  }),
  component: PrivacyPage,
});

function PolicySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t pt-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <InfoPageLayout>
      <article className="mx-auto max-w-3xl">
        <header className="mb-8">
          <p className="text-sm font-semibold text-primary">Privacy & transparency</p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Privacy Policy</h1>
          <p className="mt-3 text-sm text-muted-foreground">Last updated: {updatedOn}</p>
        </header>

        <div className="space-y-8">
          <PolicySection title="Introduction">
            <p>NEUB Smart Routine is an independent, student-developed academic assistance platform for students of North East University Bangladesh. This policy explains what information the application handles, how it is used, and the choices available to you.</p>
          </PolicySection>

          <PolicySection title="Information We Collect">
            <p>When you create or use an account, the sign-in service processes your email address and password or the identity information made available through Google sign-in. The application profile stores your name, email, preferred language, and selected department, program, semester, and section.</p>
            <p>The application also stores or processes academic records used to provide the service: course and teacher directory entries, published routine snapshots, optional extra-semester selections, announcements and class updates. Teacher directory entries may include a teacher’s name, initials, department, designation, and contact details; teacher contact fields are limited to authorized administrators.</p>
            <p>Authorized administrators may create announcements and attach images. The app stores the image file and related details such as its filename, format, size, dimensions, and upload time. Administrator activity records may include the acting account, action, affected record, department, details, and time.</p>
            <p>The app uses browser storage for a persistent sign-in session, your light/dark theme choice, and the last time you viewed class updates. These are separate from visitor analytics.</p>
          </PolicySection>

          <PolicySection title="How We Use Information">
            <ul className="list-disc space-y-2 pl-5">
              <li>To sign you in and show your profile and academic information.</li>
              <li>To display routines, announcements, and class updates relevant to your selected academic group.</li>
              <li>To let authorized administrators manage academic records and publish student-facing information.</li>
              <li>To support service operation, diagnose application errors, and understand aggregate site use.</li>
            </ul>
          </PolicySection>

          <PolicySection title="Data Storage and Security">
            <p>Account, academic, announcement, and application records are handled through Lovable Cloud services used by this project, including its sign-in, database, and file storage features. Access to student and administrator information is controlled by account, academic group, and assigned administrator permissions.</p>
            <p>The app does not make a claim here about a particular encryption standard, independent security certification, or absolute security. Use a unique password for your account and do not share your sign-in details.</p>
          </PolicySection>

          <PolicySection title="Authentication and Account Information">
            <p>You can sign in with email and password, and Google sign-in is available through the configured authentication service. The application profile contains your name and email but not a password field. The sign-in session is kept in browser storage so you can remain signed in; signing out ends the session in the app but does not delete your account or database records.</p>
            <p>You can update your academic profile and change your password from Profile & Settings. The page does not currently provide a self-service account deletion control.</p>
          </PolicySection>

          <PolicySection title="Third-Party Services">
            <p>Lovable Cloud provides the project’s sign-in, application database, and announcement-image storage. Google sign-in is handled by the configured authentication flow. The site also loads the Manrope and Sora typefaces from Google Fonts; a browser request to Google may expose ordinary connection details to that provider. Review the <a className="font-medium text-primary underline-offset-4 hover:underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google Privacy Policy</a> for its practices.</p>
            <p>The Buy Me a Coffee page provides manual bKash and Nagad Send Money instructions. The app does not connect to a payment gateway, receive payment credentials, or automatically verify a transfer. Any transfer is completed inside the provider’s official app and is subject to that provider’s terms and privacy practices. Never share a PIN or OTP through this site.</p>
            <p>If you contact the developer by email, your message is handled by your email provider and the recipient’s provider.</p>
          </PolicySection>

          <PolicySection title="Cookies and Similar Technologies">
            <p>The app’s sign-in session, theme choice, and class-update viewing time use browser storage. Visitor analytics does not use analytics cookies and stores no analytics data on your device.</p>
            <p>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
            <p>The published site uses Lovable visitor analytics with click tracking enabled. It records pages visited, where visitors came from, their country, browser, operating system, device type, time on page, page speed, errors, and button or link clicks. Lovable’s analytics does not retain visitors’ IP addresses, identify visitors, or recognize returning visitors. Detailed data is kept for 90 days; daily summaries are kept for a year.</p>
            <p>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn’t identify you.</p>
            <p>The app’s error-reporting code may send an error report with the page path and error details when the reporting service is available. When action reporting is held back, basic errors may still be counted without the extra details attached by the app. Lovable collects this analytics data for us. <a className="font-medium text-primary underline-offset-4 hover:underline" href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer">Lovable’s privacy policy</a> explains how it handles the data.</p>
          </PolicySection>

          <PolicySection title="Data Retention and Deletion">
            <p>Class updates with an expiry time are removed by a scheduled cleanup after they expire; the cleanup runs hourly. Expired announcements are hidden from student views, but expiry alone does not delete the announcement. Published routine versions and administrator activity records may be kept to preserve operational history. The app does not publish a general retention period for other account or academic records.</p>
            <p>There is no self-service account deletion control in the app. To ask about correcting or deleting information, email <a className="font-medium text-primary underline-offset-4 hover:underline" href="mailto:sheikhasraful700@gmail.com">sheikhasraful700@gmail.com</a>. Historical routine, administrator, or other related records may require review and may not be removed by signing out.</p>
          </PolicySection>

          <PolicySection title="Children’s Privacy">
            <p>NEUB Smart Routine is designed for university students and is not intended for children under 13. If you have a concern about information relating to a child, contact the developer using the address below.</p>
          </PolicySection>

          <PolicySection title="Changes to This Privacy Policy">
            <p>This policy may be updated as the application changes. The date at the top indicates the latest revision. Please review this page again when you use new features.</p>
          </PolicySection>

          <PolicySection title="Contact Information">
            <p>Questions, corrections, or privacy requests can be sent to <a className="font-medium text-primary underline-offset-4 hover:underline" href="mailto:sheikhasraful700@gmail.com">sheikhasraful700@gmail.com</a>.</p>
          </PolicySection>
        </div>
      </article>
    </InfoPageLayout>
  );
}