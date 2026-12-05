import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Bell,
  Building2,
  ClipboardList,
  GraduationCap,
  Heart,
  LayoutDashboard,
  Presentation,
  Smartphone,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfoPageLayout } from "@/components/InfoPageLayout";
import portrait from "@/assets/asraful-robin.jpg.asset.json";

export const Route = createFileRoute("/about")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "About NEUB Smart Routine — North East University Bangladesh" },
      { name: "description", content: "Meet the student developer, learn why NEUB Smart Routine was created, and explore available and planned features." },
      { property: "og:title", content: "About NEUB Smart Routine" },
      { property: "og:description", content: "An independent, student-developed academic assistance platform for North East University Bangladesh." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://neubroutine.lovable.app/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://neubroutine.lovable.app/about" }],
  }),
  component: AboutPage,
});

type Feature = { icon: LucideIcon; title: string; description: string };

const availableFeatures: Feature[] = [
  { icon: LayoutDashboard, title: "Student Dashboard", description: "A dedicated dashboard for relevant academic information and everyday platform access." },
  { icon: ClipboardList, title: "Class Test & Examination Updates", description: "Access class test and examination-related updates published for your academic group." },
  { icon: Smartphone, title: "Improved Mobile Experience", description: "A responsive interface designed for mobile devices, tablets, and desktop computers." },
];

const upcomingFeatures: Feature[] = [
  { icon: Presentation, title: "Independent Teacher Portal", description: "A planned, separate teacher system with its own backend and database, intended to connect with this platform through an appropriate integration. Potential tools include a teacher dashboard, class information, announcements, and class updates." },
  { icon: TrendingUp, title: "Academic Performance Tracking", description: "A future feature to help students monitor, understand, and track their academic progress." },
  { icon: Bell, title: "Smart Notifications", description: "A planned notification system for important academic announcements, class updates, and cancellations." },
  { icon: Sparkles, title: "AI-Powered Academic Assistant", description: "A planned assistant to help students find academic information and receive intelligent academic assistance." },
];

function FeatureCard({ feature, available }: { feature: Feature; available: boolean }) {
  const Icon = feature.icon;
  return (
    <article className="flex h-full flex-col rounded-lg border bg-card p-5 shadow-card transition-shadow hover:shadow-glow">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${available ? "bg-success/15 text-success-foreground" : "bg-muted text-muted-foreground"}`}>
          {available ? "Available" : "Coming Soon"}
        </span>
      </div>
      <h3 className="mt-4 font-semibold">{feature.title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
    </article>
  );
}

function AboutPage() {
  return (
    <InfoPageLayout>
      <div className="space-y-12 sm:space-y-16">
        <section className="overflow-hidden rounded-xl bg-hero px-6 py-10 text-navy-foreground shadow-card sm:px-10 sm:py-14">
          <p className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-cyan">
            <Building2 className="h-4 w-4" aria-hidden="true" /> North East University Bangladesh
          </p>
          <h1 className="max-w-3xl text-3xl font-semibold leading-tight sm:text-5xl">About NEUB Smart Routine</h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-navy-foreground/80 sm:text-lg">
            NEUB Smart Routine is an independent, student-developed academic assistance platform designed to make academic information more accessible, organized, and convenient for students of North East University Bangladesh. Our goal is to simplify students’ academic routines, improve access to important university updates, and make everyday academic activities easier.
          </p>
        </section>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(16rem,0.7fr)] lg:items-start">
          <div>
            <p className="text-sm font-semibold text-primary">The platform</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Academic information, in one place</h2>
            <p className="mt-4 max-w-3xl leading-7 text-muted-foreground">
              NEUB Smart Routine was created to make the information students need during a semester easier to find and follow. Students can view daily and weekly routines, read relevant announcements, and follow published class changes without replacing the university’s official academic decisions.
            </p>
          </div>
          <div className="rounded-lg border bg-card p-5 shadow-card">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground"><GraduationCap className="h-5 w-5" aria-hidden="true" /></span>
              <h3 className="font-semibold">Built for student routines</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Published class information is organized around a student’s department, program, semester, and section.</p>
          </div>
        </section>

        <section aria-labelledby="developer-heading" className="grid gap-6 overflow-hidden rounded-xl border bg-card shadow-card md:grid-cols-[minmax(15rem,0.75fr)_minmax(0,1.25fr)]">
          <div className="flex items-center justify-center bg-muted p-5 sm:p-8">
            <img src={portrait.url} alt="Sheikh Md. Asraful Islam Robin" className="aspect-square w-full max-w-[20rem] rounded-xl border object-cover object-center shadow-card" width={1024} height={1024} loading="lazy" decoding="async" />
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <p className="text-sm font-semibold text-primary">Founder & Developer</p>
            <h2 id="developer-heading" className="mt-2 text-2xl font-semibold sm:text-3xl">Sheikh Md. Asraful Islam Robin</h2>
            <p className="mt-1 text-sm font-medium text-muted-foreground">Preferred name: Asraful</p>
            <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Department</dt><dd className="mt-1 text-sm font-medium">Computer Science & Engineering (CSE)</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-muted-foreground">University</dt><dd className="mt-1 text-sm font-medium">North East University Bangladesh</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-muted-foreground">Interests</dt><dd className="mt-1 text-sm leading-6">Artificial Intelligence, Machine Learning, Deep Learning, and Software Development</dd></div>
            </dl>
            <div className="mt-6">
              <Button asChild>
                <a href="https://asraful.de5.net/" target="_blank" rel="noopener noreferrer">
                  Visit My Portfolio <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </div>
        </section>

        <section aria-labelledby="dedication-heading" className="rounded-xl border bg-secondary/60 p-6 shadow-card sm:p-8">
          <div className="flex items-start gap-4">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-background text-primary sm:flex"><Heart className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-semibold text-primary">With respect and gratitude</p>
              <h2 id="dedication-heading" className="mt-1 text-2xl font-semibold">A Special Dedication</h2>
              <p className="mt-2 font-medium">Dr. Arif Ahmad</p>
              <p className="text-sm text-muted-foreground">Associate Professor & Head · Department of Computer Science & Engineering · North East University Bangladesh</p>
              <div className="mt-5 space-y-4 leading-7 text-muted-foreground">
                <p>This project is respectfully dedicated to our respected Head of Department, Dr. Arif Ahmad.</p>
                <p>After developing the initial version of NEUB Smart Routine, I had the opportunity to present the project to him. His valuable feedback, thoughtful suggestions, and guidance helped me identify important improvements and make the platform more useful for students.</p>
                <p>His encouragement and willingness to guide students in their academic and personal development have been a meaningful source of inspiration throughout this initiative.</p>
                <p>As a student of the CSE Department at North East University Bangladesh, I sincerely hope this small contribution will make academic information more accessible and convenient for fellow students.</p>
                <p className="font-medium text-foreground">With sincere respect, gratitude, and appreciation.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border bg-card p-6 shadow-card">
            <p className="text-sm font-semibold text-primary">A note of appreciation</p>
            <h2 className="mt-2 text-xl font-semibold">Tunajjina Akter Ma’am</h2>
            <p className="mt-4 leading-7 text-muted-foreground">Some teachers make the learning journey more meaningful through their dedication, encouragement, and the positive impact they have on their students. I would like to express my sincere appreciation to Tunajjina Akter Ma’am, my favourite teacher. Her presence in my academic journey is something I genuinely value. With respect and gratitude.</p>
          </div>
          <div className="rounded-lg border bg-card p-6 shadow-card">
            <p className="text-sm font-semibold text-primary">With gratitude</p>
            <h2 className="mt-2 text-xl font-semibold">Acknowledgements</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">I would like to sincerely acknowledge and express my gratitude to the respected individuals whose guidance, encouragement, and support have been meaningful throughout the development of this initiative.</p>
            <ul className="mt-4 grid gap-2 text-sm font-medium sm:grid-cols-2">
              {["Dr. Arif Ahmad", "Rathindra Chandra Gope", "Rana M Luthfur Rahman Pir", "Tunajjina Akter"].map((name) => <li key={name} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />{name}</li>)}
            </ul>
          </div>
        </section>

        <section aria-labelledby="features-heading">
          <div className="mb-6 max-w-3xl">
            <p className="text-sm font-semibold text-primary">Current and planned development</p>
            <h2 id="features-heading" className="mt-2 text-2xl font-semibold sm:text-3xl">Platform Features & What’s Coming Next</h2>
            <p className="mt-3 leading-7 text-muted-foreground">Available capabilities are separated from ideas that remain planned. No release dates are promised.</p>
          </div>
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold"><span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />Available Features</h3>
              <div className="grid gap-3">{availableFeatures.map((feature) => <FeatureCard key={feature.title} feature={feature} available />)}</div>
            </div>
            <div>
              <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold"><span className="h-2 w-2 rounded-full bg-muted-foreground" aria-hidden="true" />Coming Soon</h3>
              <div className="grid gap-3">{upcomingFeatures.map((feature) => <FeatureCard key={feature.title} feature={feature} available={false} />)}</div>
            </div>
          </div>
        </section>
      </div>
    </InfoPageLayout>
  );
}