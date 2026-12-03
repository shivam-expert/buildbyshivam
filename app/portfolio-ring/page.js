import { Instrument_Serif, Inter_Tight } from "next/font/google";
import PortfolioRing from "@/components/PortfolioRing";

const sans = Inter_Tight({ variable: "--font-pring-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"] });
const serif = Instrument_Serif({ variable: "--font-pring-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export const metadata = {
  title: "Portfolio Ring 3D — Shivam, frontend developer",
  description: "A 3D intro: scroll down into a ring of work cards around a rock plinth, then drag to spin the wall.",
};

export default function PortfolioRingPage() {
  return (
    <div className={`${sans.variable} ${serif.variable}`}>
      <PortfolioRing />
    </div>
  );
}
