import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Credits",
  description: "Where the built-in 3D models, materials and skies come from.",
};

const linkClass = "underline underline-offset-4 hover:text-[#f3b5a1]";

export default function CreditsPage() {
  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main className="mx-auto max-w-3xl space-y-10 px-6 py-16 text-lg text-white/85">
        <h1 className="text-4xl text-white md:text-5xl">Credits</h1>
        <section className="space-y-4">
          <h2 className="text-2xl text-white">Furniture models</h2>
          <p>
            Most built-in furniture comes from the <a className={linkClass} href="https://amazon-berkeley-objects.s3.amazonaws.com/index.html">Amazon Berkeley Objects</a> dataset.
            The models are © Amazon.com and used under the <a className={linkClass} href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0</a> licence.
          </p>
          <p>We changed them: they were turned and resized to match the listed measurements, simplified, and their textures made smaller. Some names were shortened.</p>
          <p>The dataset was built by Jasmine Collins, Shubham Goel, Kenan Deng, Achleshwar Luthra, Leon Xu, Erhan Gundogdu, Xi Zhang, Tomas F. Yago Vicente, Thomas Dideriksen, Himanshu Arora, Matthieu Guillaumin and Jitendra Malik.</p>
        </section>
        <section className="space-y-4">
          <h2 className="text-2xl text-white">Materials, skies and more models</h2>
          <p>
            The photographed surfaces, the skies and some furniture come from <a className={linkClass} href="https://polyhaven.com">Poly Haven</a>, whose artists share their work freely under <a className={linkClass} href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.
          </p>
          <p>Kitchen units, bathroom fittings, televisions and curtains were made for this app.</p>
        </section>
      </main>
    </div>
  );
}
