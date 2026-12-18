import React from "react";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { LandingHero } from "@/components/landing/LandingHero";
import { FeatureGrid } from "@/components/landing/FeatureGrid";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { FacultyShowcase } from "@/components/landing/FacultyShowcase";
import { LandingFooter } from "@/components/landing/LandingFooter";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#0A192F]">
      <LandingNavbar />
      <main>
        <LandingHero />
        <FeatureGrid />
        <HowItWorks />
        <FacultyShowcase />
      </main>
      <LandingFooter />
    </div>
  );
}
