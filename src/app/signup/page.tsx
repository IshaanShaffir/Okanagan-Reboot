import { Suspense } from "react";
import Image from "next/image";
import { PHOTOS } from "@/lib/landing/photos";
import { AuthForm } from "@/components/auth-form";

export default function SignupPage() {
  return (
    <div className="relative isolate flex w-full flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <Image src={PHOTOS.hero.src} alt="" fill sizes="100vw" className="animate-ken-burns -z-30 object-cover object-[center_65%] opacity-40" />
      <div className="absolute inset-0 -z-20 bg-gradient-to-t from-background via-background/70 to-background/40" aria-hidden="true" />
      <div className="bg-noise pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      <Suspense fallback={null}>
        <AuthForm mode="signup" />
      </Suspense>
    </div>
  );
}
