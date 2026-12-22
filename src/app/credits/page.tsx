import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import models from "@/lib/model-credits.json";

export const metadata: Metadata = {
  title: "Credits",
  description: "Where the built-in 3D models, materials and skies come from.",
};

/** Works by the same person, together. */
const makers = Object.entries(Object.groupBy(models, ([, maker]) => maker ?? ""));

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
          <h2 className="text-2xl text-white">Outdoor models and other single works</h2>
          <p>
            These {models.length} models were shared on Sketchfab by {makers.length} people and collected in the <a className={linkClass} href="https://objaverse.allenai.org/">Objaverse</a> dataset.
            They are used under <a className={linkClass} href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0</a>, or <a className={linkClass} href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a> where marked.
            We renamed, turned, resized and simplified them, made their textures smaller, and removed the ground or backdrop from some.
          </p>
          <details className="rounded-xl border border-white/15 bg-white/5 p-4">
            <summary className="min-h-8 cursor-pointer text-white">Show everyone who made them</summary>
            <ul className="mt-4 space-y-2 text-base">
              {makers.map(([maker, works]) => (
                <li key={maker} className="break-words">
                  <span className="font-medium text-white">{maker}</span>:{" "}
                  {works?.map(([title, , id, licence], index) => (
                    <span key={id}>{index > 0 && ", "}<a className={linkClass} href={`https://sketchfab.com/3d-models/${id}`}>{title}</a>{licence === "cc0" && " (CC0)"}</span>
                  ))}
                </li>
              ))}
            </ul>
          </details>
        </section>
        <section className="space-y-4">
          <h2 className="text-2xl text-white">Materials, skies and more models</h2>
          <p>
            The photographed surfaces, the skies and some furniture come from <a className={linkClass} href="https://polyhaven.com">Poly Haven</a>, whose artists share their work freely under <a className={linkClass} href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.
          </p>
          <p>Kitchen units, bathroom fittings, televisions and curtains were made for this app.</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
