import { Big_Shoulders, Manrope } from "next/font/google";
import Live3D from "@/components/Live3D";

const disp = Big_Shoulders({ variable: "--font-l3d-disp", subsets: ["latin"], weight: ["700", "800"] });
const sans = Manrope({ variable: "--font-l3d-sans", subsets: ["latin"], weight: ["500", "700", "800"] });

export const metadata = {
  title: "BuildByShivam Live 3D",
  description: "A 3D arena seat map: the camera flies from the stage into the exact seat you'd buy.",
};

export default function LivePage() {
  return <Live3D className={`${disp.variable} ${sans.variable}`} />;
}
