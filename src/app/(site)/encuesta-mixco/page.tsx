import type { Metadata } from "next";
import { surveyAvailable } from "@/lib/survey/config";
import { Survey } from "@/components/survey/Survey";

export const metadata: Metadata = {
  title: "Encuesta Ciudadana de Mixco",
  description: "Tu opinión importa. Construyamos el futuro de nuestro municipio. Encuesta para residentes de Mixco, de 5 a 8 minutos.",
};

export default async function EncuestaMixco() {
  return <Survey open={await surveyAvailable()} seed={Math.floor(Math.random() * 2 ** 31)} />;
}
