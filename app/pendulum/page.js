import PendulumHero from "@/components/PendulumHero";

// Archivo (with the wdth axis) is already loaded by the root layout as --font-archivo.
export const metadata = {
  title: "Pendulum Hero — Grab the tag. Throw it.",
  description: "A playful hero: a key-tag swinging on a rope wipes one message into the next, re-skinned for eight industries.",
};

export default function PendulumPage() {
  return <PendulumHero />;
}
